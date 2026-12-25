<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\SesionEntrenamiento;
use App\Models\Cliente;
use App\Models\MetricaCorporal;
use App\Models\Hito;
use App\Services\StreakService;
use Illuminate\Http\Request;

class EntrenamientoController extends Controller
{
    /**
     * Registra una sesión de entrenamiento finalizada
     */
    public function registrar(Request $request)
    {
        $data = $request->validate([
            'rutina_id' => 'nullable|uuid',
            'dia_rutina' => 'required|string',
            'duracion_minutos' => 'required|integer',
            'detalles_sesion' => 'required|array'
        ]);

        $user = $request->user();

        // VALIDACIÓN GT-77: Evitar duplicados en la misma semana
        // Si el usuario ya entrenó este día de la rutina esta semana, no creamos nuevo registro.
        // La semana (lunes 00:00) se calcula en la hora local del gimnasio y se pasa a la zona de la BD.
        $inicioSemana = $this->inicioLocal('week');
        $yaExiste = SesionEntrenamiento::where('user_id', $user->id)
            ->where('rutina_id', $data['rutina_id'] ?? null)
            ->where('dia_rutina', $data['dia_rutina'])
            ->where('created_at', '>=', $inicioSemana)
            ->first();

        if ($yaExiste) {
            // El cliente volvió a completar la rutina: se renueva la fecha de su último entrenamiento
            // (el panel del entrenador muestra el tiempo transcurrido desde aquí).
            $yaExiste->touch();

            return response()->json([
                'message' => 'Este día ya fue completado y registrado esta semana.',
                'sesion' => $yaExiste,
                'logros_desbloqueados' => []
            ], 200); // Retornamos 200 OK pero con el registro anterior
        }

        $sesion = SesionEntrenamiento::create([
            'user_id' => $user->id,
            'rutina_id' => $data['rutina_id'] ?? null,
            'dia_rutina' => $data['dia_rutina'],
            'duracion_minutos' => $data['duracion_minutos'],
            'detalles_sesion' => $data['detalles_sesion']
        ]);

        // Verificar logros
        $unlocked = array_merge(
            \App\Services\AchievementService::checkStreakAchievements($user),
            \App\Services\AchievementService::checkTrainingCountAchievements($user)
        );

        // ---- AUTOMATIZACIÓN GT-54: Actualizar Hitos con PRs reales ----
        $unlocked = array_merge($unlocked, $this->actualizarHitosDesdeSesion($user, $data['detalles_sesion']));
        // -----------------------------------------------------------

        return response()->json([
            'message' => 'Sesión guardada correctamente',
            'sesion' => $sesion,
            'logros_desbloqueados' => $unlocked
        ], 201);
    }

    /**
     * Obtiene métricas e historial de los entrenamientos del usuario
     */
    public function stats(Request $request)
    {
        $user = $request->user();

        // Mes y semana en la hora local del gimnasio (las fechas en BD están en UTC)
        $inicioMes = $this->inicioLocal('month');
        $inicioSemana = $this->inicioLocal('week');

        $entrenamientos_mes = SesionEntrenamiento::where('user_id', $user->id)
            ->where('created_at', '>=', $inicioMes)
            ->count();

        // Racha de días entrenados (hora local, varios entrenos el mismo día = 1 día)
        $racha = StreakService::calculateForUser($user);

        // Calcular progreso de objetivos (Simulado basado en actividad real)
        $total_minutos = SesionEntrenamiento::where('user_id', $user->id)
            ->where('created_at', '>=', $inicioMes)
            ->sum('duracion_minutos');

        // Calcular días planificados de la rutina activa
        $rutinaActiva = \App\Models\Rutina::where('user_id', $user->id)
            ->where('activa', true)
            ->first();
        $dias_planificados = 3; // fallback estándar
        if ($rutinaActiva && isset($rutinaActiva->plan_semanal['dias'])) {
            $dias_planificados = count($rutinaActiva->plan_semanal['dias']);
        }

        // Obtener días entrenados en la semana actual (Lunes a Domingo)
        $sesionesEstaSemana = SesionEntrenamiento::where('user_id', $user->id)
            ->where('created_at', '>=', $inicioSemana)
            ->get();

        $dias_entrenados_semana = array_fill(0, 7, false);
        foreach ($sesionesEstaSemana as $sesion) {
            if (!$sesion->created_at) {
                continue;
            }
            // Día de la semana en hora local: 1 (lunes) -> 0 ... 7 (domingo) -> 6
            $dayIndex = $sesion->created_at->copy()->setTimezone(StreakService::timezone())->dayOfWeekIso - 1;
            if ($dayIndex >= 0 && $dayIndex < 7) {
                $dias_entrenados_semana[$dayIndex] = true;
            }
        }

        $dias_activos = count(array_filter($dias_entrenados_semana));
        $porcentaje_asistencia = $dias_planificados > 0 ? min(100, round(($dias_activos / $dias_planificados) * 100)) : 0;

        $progreso_fuerza = min(100, round(($entrenamientos_mes / 12) * 100));
        $progreso_peso = min(100, round(($total_minutos / 240) * 100));

        // Calcular variación de peso
        $cliente = Cliente::where('user_id', $user->id)->first();
        $variacion_peso = 0;
        if ($cliente) {
            $primera_metrica = MetricaCorporal::where('cliente_id', $cliente->id)->orderBy('fecha', 'asc')->first();
            $ultima_metrica = MetricaCorporal::where('cliente_id', $cliente->id)->orderBy('created_at', 'desc')->first();
            if ($primera_metrica && $ultima_metrica && $primera_metrica->id !== $ultima_metrica->id) {
                $variacion_peso = round($ultima_metrica->peso_kg - $primera_metrica->peso_kg, 1);
            }
        }

        return response()->json([
            'entrenamientos_mes' => $entrenamientos_mes,
            'racha_dias' => $racha,
            'progreso_fuerza' => $progreso_fuerza,
            'progreso_peso' => $progreso_peso,
            'variacion_peso' => $variacion_peso,
            'dias_entrenados_semana' => $dias_entrenados_semana,
            'dias_planificados' => $dias_planificados,
            'dias_entrenados' => $dias_activos,
            'porcentaje_asistencia' => $porcentaje_asistencia,
            'minutos_totales' => $total_minutos,
            'historial' => SesionEntrenamiento::where('user_id', $user->id)->orderBy('created_at', 'desc')->take(10)->get()
        ]);
    }

    /**
     * Inicio de la semana (lunes) o del mes actual en la hora local del gimnasio,
     * convertido a la zona en la que se guardan las fechas (config app.timezone),
     * para poder compararlo con created_at.
     */
    private function inicioLocal(string $periodo)
    {
        $ahoraLocal = now(StreakService::timezone());
        $inicio = $periodo === 'month' ? $ahoraLocal->startOfMonth() : $ahoraLocal->startOfWeek();

        return $inicio->setTimezone(config('app.timezone') ?: 'UTC');
    }

    /**
     * Actualiza automáticamente los objetivos de fuerza/hipertrofia (en kg) cuyo
     * título coincide con un ejercicio de la sesión, si el cliente levantó más
     * peso que su valor actual. Devuelve los logros desbloqueados.
     */
    private function actualizarHitosDesdeSesion($user, $detalles): array
    {
        $cliente = Cliente::where('user_id', $user->id)->first();
        if (!$cliente || !$detalles)
            return [];

        $hitos = Hito::where('cliente_id', $cliente->id)
            ->where('estado', 'en_progreso')
            ->whereIn('tipo', Hito::TIPOS_DE_EJERCICIO)
            ->get();

        $algunoCompletado = false;

        foreach ($hitos as $hito) {
            if (!$hito->seSincronizaConEntrenamientos())
                continue;

            $mejorPeso = $hito->mejorPesoEnSesion($detalles);
            if ($mejorPeso <= 0)
                continue;

            // Meta de subir peso: solo cuenta si supera la marca actual
            $mejora = $hito->esMetaDescendente()
                ? $mejorPeso < $hito->valor_actual
                : $mejorPeso > $hito->valor_actual;

            if (!$mejora)
                continue;

            $hito->valor_actual = $mejorPeso;
            if ($hito->recalcularProgreso())
                $algunoCompletado = true;
            $hito->save();
        }

        return $algunoCompletado
            ? \App\Services\AchievementService::checkHitoAchievements($user)
            : [];
    }
}
