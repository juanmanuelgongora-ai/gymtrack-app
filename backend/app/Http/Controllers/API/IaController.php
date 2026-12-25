<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\IaMensaje;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class IaController extends Controller
{
    /**
     * Return the conversation history for the authenticated user.
     */
    public function getHistory(Request $request)
    {
        $userId = $request->user()->id;

        $mensajes = IaMensaje::where('user_id', $userId)
            ->orderBy('created_at', 'asc')
            ->get(['role', 'content', 'created_at']);

        return response()->json($mensajes);
    }

    /**
     * Send a user message and get an AI reply.
     */
    public function sendMessage(Request $request)
    {
        $request->validate([
            'message' => 'required|string|max:2000',
            'meals' => 'nullable|array',
        ]);

        $user = $request->user();
        $userId = $user->id;

        $apiKey = \App\Services\GeminiService::apiKey();
        if (empty($apiKey)) {
            return response()->json(['error' => 'Clave de API de IA no configurada en el servidor.'], 500);
        }

        // Fetch active routine and format it as text context
        $routineText = "El usuario no tiene una rutina activa registrada de entrenamiento en el sistema.";
        try {
            $rutina = \App\Models\Rutina::where('user_id', $userId)
                ->where('activa', true)
                ->orderBy('created_at', 'desc')
                ->first();
            if ($rutina && isset($rutina->plan_semanal['dias'])) {
                $routineText = "Rutina activa del usuario:\n";
                foreach ($rutina->plan_semanal['dias'] as $dia) {
                    $routineText .= "- " . ($dia['dia'] ?? 'Día') . " (Grupo muscular: " . ($dia['grupo_muscular'] ?? 'Varios') . "): ";
                    $ejList = [];
                    if (isset($dia['ejercicios']) && is_array($dia['ejercicios'])) {
                        foreach ($dia['ejercicios'] as $ej) {
                            $ejList[] = ($ej['nombre'] ?? 'Ejercicio') . " (" . ($ej['series'] ?? 3) . "x" . ($ej['repeticiones'] ?? 10) . ")";
                        }
                    }
                    $routineText .= implode(', ', $ejList) . "\n";
                }
            }
        } catch (\Exception $e) {
            Log::warning('Could not fetch active routine for AI context', ['error' => $e->getMessage()]);
        }

        // Format daily meals content
        $mealsText = "El usuario no ha registrado ninguna comida el día de hoy.";
        if ($request->has('meals') && is_array($request->meals)) {
            $mealsText = "Comidas de hoy (con estado de consumo):\n";
            foreach ($request->meals as $meal) {
                $estado = ($meal['done'] ?? false) ? 'Completado / Consumido' : 'Pendiente / No consumido';
                $mealsText .= "- " . ($meal['name'] ?? 'Comida') . " a las " . ($meal['time'] ?? '--:--')
                    . ": " . ($meal['kcal'] ?? 0) . " kcal (Proteínas: " . ($meal['p'] ?? 0) . "g, Carbohidratos: "
                    . ($meal['c'] ?? 0) . "g, Grasas: " . ($meal['g'] ?? 0) . "g) -> Estado: " . $estado . "\n";
            }
        }

        // Save the user message
        $mensajeUsuario = IaMensaje::create([
            'user_id' => $userId,
            'role' => 'user',
            'content' => $request->message,
        ]);

        // Build the conversation context (ÚLTIMOS 20 mensajes, en orden cronológico).
        // Antes se tomaban los 20 PRIMEROS, así que tras 20 mensajes la IA ya no veía la pregunta nueva.
        $history = IaMensaje::where('user_id', $userId)
            ->orderBy('id', 'desc')
            ->limit(20)
            ->get()
            ->reverse()
            ->values();

        // Build Gemini-compatible contents array
        $contents = [];

        $systemPrompt = "Eres FitBot, un asistente de fitness personal especializado de GymTrack. " .
            "Ayudas a los usuarios con rutinas de entrenamiento, nutrición, dietas, técnicas de ejercicio y hábitos saludables. " .
            "Siempre respondes en español de forma amigable, motivadora y profesional. " .
            "Tus respuestas son concretas, prácticas y adaptadas al usuario. " .
            "El usuario se llama: {$user->nombre}.\n\n" .
            "--- INFORMACIÓN EN TIEMPO REAL SOBRE EL USUARIO ---\n" .
            $routineText . "\n" .
            $mealsText . "\n\n" .
            "Importante: Si el usuario te hace preguntas que implican saber su rutina o lo que ha comido hoy (ej. '¿qué opinas de mi rutina?', '¿cómo voy con mi alimentación hoy?', etc.), utiliza única y detalladamente los datos de arriba para responder de forma concisa y amigable.\n\n" .
            "REGLA DE FORMATO OBLIGATORIA: Responde SIEMPRE en texto plano y natural, como si fueras una persona hablando. NUNCA uses simbolos Markdown: sin asteriscos (*), sin almohadillas (#), sin guiones bajos (_), sin comillas invertidas (`). Usa saltos de linea simples para separar ideas si es necesario, pero sin listas con simbolos.";

        $contents[] = ['role' => 'user', 'parts' => [['text' => $systemPrompt]]];
        $contents[] = ['role' => 'model', 'parts' => [['text' => "¡Entendido! Soy FitBot, tu asistente de fitness personal. ¿En qué puedo ayudarte?"]]];

        foreach ($history as $msg) {
            $role = $msg->role === 'model' ? 'model' : 'user';
            $last = count($contents) - 1;
            // Gemini espera turnos alternados: si hay dos seguidos del mismo rol se unen
            if ($contents[$last]['role'] === $role) {
                $contents[$last]['parts'][0]['text'] .= "\n\n" . $msg->content;
                continue;
            }
            $contents[] = [
                'role' => $role,
                'parts' => [['text' => $msg->content]],
            ];
        }

        $result = \App\Services\GeminiService::generate(['contents' => $contents], 30);
        if (!$result['ok']) {
            Log::error('Gemini API error', ['error' => $result['error']]);
            // Se borra la pregunta sin respuesta para no ensuciar el historial
            $mensajeUsuario->delete();
            return response()->json(['error' => $result['error']], 503);
        }
        $aiReply = $result['text'];

        // Save the AI reply
        IaMensaje::create([
            'user_id' => $userId,
            'role' => 'model',
            'content' => $aiReply,
        ]);

        return response()->json([
            'reply' => $aiReply,
            'created_at' => now()->toISOString(),
        ]);
    }

    /**
     * Clear conversation history for the authenticated user.
     */
    public function clearHistory(Request $request)
    {
        IaMensaje::where('user_id', $request->user()->id)->delete();
        return response()->json(['message' => 'Conversación reiniciada.']);
    }

    /**
     * POST /api/ia/mejorar-alimentacion
     * Uses Gemini to improve the user's meal plan and saves it directly to the DB.
     */
    public function mejorarAlimentacion(Request $request)
    {
        $request->validate([
            'instruccion' => 'required|string|max:1000',
        ]);

        $user = $request->user();
        $userId = $user->id;

        $apiKey = \App\Services\GeminiService::apiKey();
        if (empty($apiKey)) {
            return response()->json(['error' => 'Clave de API no configurada.'], 500);
        }

        // Load current plan for context
        $planActual = \App\Models\PlanAlimentacion::where('user_id', $userId)
            ->where('activo', true)->orderBy('created_at', 'desc')->first();

        $planContext = $planActual ? json_encode($planActual->plan_json, JSON_UNESCAPED_UNICODE) : 'Sin plan actual';

        $prompt = "Eres un nutricionista experto. Tienes el siguiente plan de alimentación semanal de un usuario:\n"
            . $planContext . "\n\n"
            . "El usuario solicita: \"{$request->instruccion}\"\n\n"
            . "Genera un NUEVO plan de alimentación de 7 días (Lunes a Domingo) aplicando los cambios solicitados.\n"
            . "REGLA CRÍTICA: Devuelve ÚNICAMENTE el JSON puro, sin markdown ni texto adicional.\n"
            . "Mantén exactamente la misma estructura: "
            . '{"dias":[{"dia":"Lunes","comidas":[{"id":1,"hora":"07:00","nombre":"Desayuno","descripcion":"...","kcal":450,"p":30,"c":55,"g":10,"img_query":"food keywords"},...]},...]}';

        try {
            $result = \App\Services\GeminiService::generate([
                'contents' => [['parts' => [['text' => $prompt]]]],
                'generationConfig' => ['responseMimeType' => 'application/json'],
            ], 60);

            if (!$result['ok']) {
                return response()->json(['error' => $result['error']], 503);
            }

            $parsed = \App\Services\GeminiService::decodeJson($result['text']);

            if (!$parsed || !isset($parsed['dias'])) {
                return response()->json(['error' => 'No se pudo interpretar el plan generado por la IA.'], 500);
            }

            // Save improved plan
            \App\Models\PlanAlimentacion::where('user_id', $userId)->update(['activo' => false]);
            \App\Models\PlanAlimentacion::create([
                'user_id' => $userId,
                'plan_json' => $parsed,
                'activo' => true,
            ]);

            return response()->json([
                'message' => 'Plan de alimentación mejorado y guardado.',
                'plan' => $parsed,
            ]);
        } catch (\Exception $e) {
            Log::error('Error mejorando alimentacion', ['error' => $e->getMessage()]);
            return response()->json(['error' => 'Error interno al mejorar el plan.'], 500);
        }
    }
}
