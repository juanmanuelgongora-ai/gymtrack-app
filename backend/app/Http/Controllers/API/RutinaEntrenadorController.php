<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Rutina;
use App\Models\User;
use App\Services\EventosTiempoReal;
use App\Services\PlanMembresia;
use Illuminate\Http\Request;

/**
 * El entrenador revisa y ajusta la rutina generada por la IA (Gemini) para un cliente.
 * Se edita la misma rutina activa (el progreso del cliente se conserva) y se deja
 * constancia de la revisión en plan_semanal.revision_entrenador.
 */
class RutinaEntrenadorController extends Controller
{
    private function rutinaActiva(string $userId): ?Rutina
    {
        return Rutina::where('user_id', $userId)
            ->where('activa', true)
            ->orderBy('created_at', 'desc')
            ->first();
    }

    /** GET /api/entrenador/clientes/{id}/rutina */
    public function show($id)
    {
        $cliente = User::where('rol', 'cliente')->with('cliente')->findOrFail($id);
        $rutina = $this->rutinaActiva($cliente->id);

        return response()->json([
            'cliente' => [
                'id' => $cliente->id,
                'name' => trim($cliente->nombre . ' ' . $cliente->apellido),
                'objetivo' => $cliente->cliente->objetivo_principal ?? null,
                'nivel' => $cliente->cliente->nivel_actividad ?? null,
                'plan' => PlanMembresia::delCliente($cliente->cliente)['nombre'],
                'puede_revisar' => PlanMembresia::tiene($cliente->cliente, 'revision_entrenador'),
            ],
            'rutina' => $rutina ? [
                'id' => $rutina->id,
                'creada' => $rutina->created_at?->toDateString(),
                'descripcion' => $rutina->plan_semanal['descripcion'] ?? null,
                'dias' => $rutina->plan_semanal['dias'] ?? [],
                'revision_entrenador' => $rutina->plan_semanal['revision_entrenador'] ?? null,
            ] : null,
        ]);
    }

    /** PUT /api/entrenador/clientes/{id}/rutina */
    public function update(Request $request, $id)
    {
        $data = $request->validate([
            'nota' => 'nullable|string|max:1000',
            'dias' => 'required|array|min:1|max:7',
            'dias.*.dia' => 'nullable|string|max:40',
            'dias.*.grupo_muscular' => 'required|string|max:120',
            'dias.*.duracion_estimada' => 'nullable|string|max:30',
            'dias.*.intensidad' => 'nullable|string|max:30',
            'dias.*.ejercicios' => 'required|array|min:1|max:15',
            'dias.*.ejercicios.*.nombre' => 'required|string|max:120',
            'dias.*.ejercicios.*.series' => 'required|integer|min:1|max:10',
            'dias.*.ejercicios.*.repeticiones' => 'required|string|max:20',
            'dias.*.ejercicios.*.descanso' => 'nullable|string|max:20',
        ], [
            'dias.*.ejercicios.required' => 'Cada día debe tener al menos un ejercicio.',
            'dias.*.ejercicios.min' => 'Cada día debe tener al menos un ejercicio.',
            'dias.*.ejercicios.*.nombre.required' => 'Todos los ejercicios necesitan un nombre.',
            'dias.*.grupo_muscular.required' => 'Indica el grupo muscular de cada día.',
        ]);

        $cliente = User::where('rol', 'cliente')->with('cliente')->findOrFail($id);

        // La revisión de la rutina por un entrenador es un beneficio del Plan Trimestral en adelante
        if (!PlanMembresia::tiene($cliente->cliente, 'revision_entrenador')) {
            $plan = PlanMembresia::delCliente($cliente->cliente);
            return PlanMembresia::respuestaSinBeneficio(
                $cliente->cliente,
                'revision_entrenador',
                "El {$plan['nombre']} de este cliente no incluye la revisión de rutina por entrenador (disponible desde el Plan Trimestral)."
            );
        }

        $rutina = $this->rutinaActiva($cliente->id);
        if (!$rutina) {
            return response()->json(['message' => 'El cliente aún no tiene una rutina activa. Debe generarla primero desde su panel.'], 404);
        }

        // Solo se guardan los campos conocidos de cada día/ejercicio
        $dias = [];
        foreach (array_values($data['dias']) as $i => $dia) {
            $dias[] = [
                'dia' => $dia['dia'] ?? ('Día ' . ($i + 1)),
                'grupo_muscular' => $dia['grupo_muscular'],
                'duracion_estimada' => $dia['duracion_estimada'] ?? null,
                'intensidad' => $dia['intensidad'] ?? null,
                'semana_plan' => 1,
                'ejercicios' => array_map(fn($e) => [
                    'nombre' => $e['nombre'],
                    'series' => (int) $e['series'],
                    'repeticiones' => $e['repeticiones'],
                    'descanso' => $e['descanso'] ?? '60s',
                ], array_values($dia['ejercicios'])),
            ];
        }

        $entrenador = $request->user();
        $plan = $rutina->plan_semanal ?? [];
        $plan['dias'] = $dias;
        $plan['revision_entrenador'] = [
            'entrenador_id' => $entrenador->id,
            'entrenador_nombre' => trim($entrenador->nombre . ' ' . $entrenador->apellido),
            'nota' => $data['nota'] ?? null,
            'fecha' => now()->toIso8601String(),
        ];
        $rutina->plan_semanal = $plan;
        $rutina->save();

        // Aviso en tiempo real al cliente (si tiene su panel abierto)
        EventosTiempoReal::emitir(
            'rutina_revisada',
            'Tu entrenador revisó tu rutina',
            $plan['revision_entrenador']['entrenador_nombre'] . ' ajustó tu rutina semanal.',
            ['rutina_id' => $rutina->id],
            'usuario:' . $cliente->id
        );

        return response()->json([
            'message' => 'Rutina actualizada. El cliente ya ve los cambios en su panel.',
            'rutina' => [
                'id' => $rutina->id,
                'dias' => $dias,
                'revision_entrenador' => $plan['revision_entrenador'],
            ],
        ]);
    }
}
