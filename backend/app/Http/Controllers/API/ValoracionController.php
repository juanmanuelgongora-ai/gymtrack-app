<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\ClaseReserva;
use App\Models\User;
use App\Models\ValoracionEntrenador;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Valoración de entrenadores por parte de los clientes.
 * El cliente puede valorar a cualquier entrenador activo; los de sus clases reservadas aparecen primero.
 */
class ValoracionController extends Controller
{
    public function __construct()
    {
        ValoracionEntrenador::asegurarTabla();
    }

    /** IDs (user_id) de los entrenadores con los que el cliente ha reservado alguna clase */
    private function entrenadoresDelCliente(string $clienteUserId)
    {
        ClaseReserva::asegurarTabla();

        return DB::table('clase_reservas')
            ->join('clases', 'clases.id', '=', 'clase_reservas.clase_id')
            ->where('clase_reservas.user_id', $clienteUserId)
            ->select('clases.instructor_id', 'clases.nombre')
            ->get()
            ->groupBy('instructor_id')
            ->map(fn($filas) => $filas->pluck('nombre')->unique()->values());
    }

    /** Entrenadores activos y aprobados del gimnasio */
    private function entrenadoresActivos()
    {
        return User::with('entrenador')
            ->where('rol', 'entrenador')
            ->where('activo', 1)
            ->whereHas('entrenador', fn($q) => $q->where('estado', 'aprobado'))
            ->get();
    }

    /**
     * GET /api/valoraciones/entrenadores
     * Todos los entrenadores activos del gimnasio; primero aquellos con los que el cliente reservó clase.
     */
    public function entrenadoresParaValorar(Request $request)
    {
        $cliente = $request->user();
        $clasesPorEntrenador = $this->entrenadoresDelCliente($cliente->id);
        $entrenadores = $this->entrenadoresActivos();

        if ($entrenadores->isEmpty()) {
            return response()->json([]);
        }

        $mias = ValoracionEntrenador::where('cliente_user_id', $cliente->id)->get()->keyBy('entrenador_user_id');

        $lista = $entrenadores->map(function ($u) use ($clasesPorEntrenador, $mias) {
            $resumen = self::resumen($u->id, 0);
            $mia = $mias[$u->id] ?? null;
            $clases = $clasesPorEntrenador[$u->id] ?? collect();
            return [
                'id' => $u->id,
                'nombre' => trim($u->nombre . ' ' . $u->apellido),
                'especialidad' => $u->entrenador->especialidad ?? 'Entrenador',
                'experiencia_anios' => $u->entrenador->experiencia_anios ?? null,
                'foto_url' => $u->foto_url,
                'clases' => $clases->values(),
                'es_mi_entrenador' => $clases->isNotEmpty(),
                'promedio' => $resumen['promedio'],
                'total_valoraciones' => $resumen['total_valoraciones'],
                'mi_valoracion' => $mia ? ['puntuacion' => $mia->puntuacion, 'comentario' => $mia->comentario] : null,
            ];
        })
            ->sortBy([['es_mi_entrenador', 'desc'], ['nombre', 'asc']])
            ->values();

        return response()->json($lista);
    }

    /** POST /api/valoraciones/entrenadores/{id} — crea o actualiza la valoración del cliente */
    public function valorar(Request $request, $id)
    {
        $data = $request->validate([
            'puntuacion' => 'required|integer|min:1|max:5',
            'comentario' => 'nullable|string|max:500',
        ]);

        $entrenador = User::with('entrenador')->where('rol', 'entrenador')->find($id);
        if (!$entrenador) {
            return response()->json(['message' => 'Entrenador no encontrado.'], 404);
        }

        $cliente = $request->user();
        // Se puede valorar a cualquier entrenador activo y aprobado del gimnasio
        if (!$entrenador->activo || ($entrenador->entrenador->estado ?? null) !== 'aprobado') {
            return response()->json(['message' => 'Este entrenador no está activo en el gimnasio.'], 422);
        }

        $valoracion = ValoracionEntrenador::updateOrCreate(
            ['entrenador_user_id' => $entrenador->id, 'cliente_user_id' => $cliente->id],
            ['puntuacion' => $data['puntuacion'], 'comentario' => $data['comentario'] ?? null]
        );

        return response()->json([
            'message' => $valoracion->wasRecentlyCreated ? '¡Gracias por valorar a tu entrenador!' : 'Valoración actualizada.',
            'valoracion' => $valoracion,
            'resumen' => self::resumen($entrenador->id, 0),
        ], $valoracion->wasRecentlyCreated ? 201 : 200);
    }

    /**
     * Resumen de valoraciones de un entrenador (lo usan el panel del entrenador y el del admin).
     * Desglose: excelente = 5, bueno = 4, regular = 1 a 3 estrellas.
     */
    public static function resumen(string $entrenadorUserId, int $recientes = 5): array
    {
        ValoracionEntrenador::asegurarTabla();
        $query = ValoracionEntrenador::where('entrenador_user_id', $entrenadorUserId);
        $todas = (clone $query)->get(['puntuacion']);
        $total = $todas->count();

        $resultado = [
            'promedio' => $total > 0 ? round($todas->avg('puntuacion'), 1) : 0,
            'total_valoraciones' => $total,
            'desglose' => [
                'excelente' => $todas->where('puntuacion', 5)->count(),
                'bueno' => $todas->where('puntuacion', 4)->count(),
                'regular' => $todas->where('puntuacion', '<=', 3)->count(),
            ],
        ];

        if ($recientes > 0) {
            $resultado['comentarios'] = (clone $query)->with('cliente:id,nombre,apellido')
                ->orderBy('updated_at', 'desc')
                ->take($recientes)
                ->get()
                ->map(fn($v) => [
                    'cliente' => $v->cliente ? trim($v->cliente->nombre . ' ' . mb_substr($v->cliente->apellido ?? '', 0, 1) . '.') : 'Cliente',
                    'puntuacion' => $v->puntuacion,
                    'comentario' => $v->comentario,
                    'fecha' => $v->updated_at?->toDateString(),
                ])->values();
        }

        return $resultado;
    }
}
