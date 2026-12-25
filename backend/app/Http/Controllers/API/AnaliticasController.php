<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Hito;
use App\Models\SesionEntrenamiento;
use Carbon\Carbon;
use Illuminate\Http\Request;

/**
 * Estadísticas de entrenamiento del cliente (Perfil > Estadísticas).
 * Se calculan solo con los entrenamientos registrados al terminar una rutina,
 * sin depender de los objetivos que haya creado el cliente.
 */
class AnaliticasController extends Controller
{
    /**
     * Ejercicios en los que el cliente ha anotado peso en al menos una sesión.
     */
    public function getEjerciciosConProgreso(Request $request)
    {
        $sesiones = SesionEntrenamiento::where('user_id', $request->user()->id)
            ->orderBy('created_at', 'asc')
            ->get();

        $ejercicios = [];

        foreach ($sesiones as $sesion) {
            foreach ($this->pesosPorEjercicio($sesion->detalles_sesion) as $nombre => $peso) {
                $clave = Hito::normalizar($nombre);
                if (!isset($ejercicios[$clave])) {
                    $ejercicios[$clave] = [
                        'id' => $nombre,
                        'titulo' => $nombre,
                        'registros_count' => 0,
                        'mejor' => 0,
                        'ultima_fecha' => null,
                    ];
                }
                $ejercicios[$clave]['registros_count']++;
                $ejercicios[$clave]['mejor'] = max($ejercicios[$clave]['mejor'], $peso);
                $ejercicios[$clave]['ultima_fecha'] = Carbon::parse($sesion->created_at)->toIso8601String();
            }
        }

        // Los más entrenados primero
        $resultado = array_values($ejercicios);
        usort($resultado, fn ($a, $b) => $b['registros_count'] <=> $a['registros_count']);

        return response()->json($resultado);
    }

    /**
     * Historial del peso máximo por sesión de un ejercicio.
     */
    public function getHistorialEjercicio(Request $request)
    {
        $request->validate(['ejercicio' => 'required|string']);
        $buscado = Hito::normalizar($request->ejercicio);
        $tz = config('app.local_timezone', 'UTC');

        $sesiones = SesionEntrenamiento::where('user_id', $request->user()->id)
            ->orderBy('created_at', 'asc')
            ->get();

        $historico = [];
        $ultimaSesion = null;

        foreach ($sesiones as $sesion) {
            $maxPeso = 0;
            foreach ($this->pesosPorEjercicio($sesion->detalles_sesion) as $nombre => $peso) {
                if (Hito::normalizar($nombre) === $buscado) {
                    $maxPeso = max($maxPeso, $peso);
                }
            }

            if ($maxPeso > 0) {
                $fecha = Carbon::parse($sesion->created_at)->setTimezone($tz);
                $historico[] = [
                    'label' => $fecha->format('d/m'),
                    'fecha' => $fecha->toIso8601String(),
                    'peso' => $maxPeso,
                    'variacion' => empty($historico) ? 0 : round($maxPeso - end($historico)['peso'], 1),
                ];
                $ultimaSesion = $fecha;
            }
        }

        if (empty($historico)) {
            return response()->json(['message' => 'No hay historial para este ejercicio'], 404);
        }

        $primero = $historico[0]['peso'];

        return response()->json([
            'ejercicio' => $request->ejercicio,
            'inicial' => $primero,
            'actual' => end($historico)['peso'],
            'maximo' => max(array_column($historico, 'peso')),
            'sesiones_registradas' => count($historico),
            'sesiones' => $historico,
            'ultima_actualizacion' => $ultimaSesion?->toIso8601String(),
        ]);
    }

    /**
     * Devuelve [nombre del ejercicio => mayor peso anotado] de una sesión.
     */
    private function pesosPorEjercicio($detalles): array
    {
        if (!is_array($detalles)) {
            return [];
        }

        $resultado = [];
        foreach ($detalles as $nombre => $progreso) {
            if (!is_string($nombre) || !isset($progreso['completedSets']) || !is_array($progreso['completedSets'])) {
                continue;
            }
            $max = 0;
            foreach ($progreso['completedSets'] as $set) {
                $max = max($max, (float) ($set['peso'] ?? 0));
            }
            if ($max > 0) {
                $resultado[$nombre] = $max;
            }
        }

        return $resultado;
    }
}
