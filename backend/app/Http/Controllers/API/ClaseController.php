<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Clase;
use App\Models\ClaseReserva;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class ClaseController extends Controller
{
    public function __construct()
    {
        // Garantiza que exista la tabla de reservas (nueva) antes de usar las clases
        ClaseReserva::asegurarTabla();
    }

    /**
     * Listado de clases.
     * - Entrenador: solo sus clases.
     * - Cliente: todas las clases, indicando si ya reservó.
     * - Admin: todas.
     * Siempre incluye el número de inscritos.
     */
    public function index(Request $request)
    {
        // Las clases cuya hora de fin ya pasó se eliminan para no generar confusiones
        Clase::limpiarVencidas();

        $user = Auth::user();

        $query = Clase::with('instructor:id,nombre,apellido')
            ->withCount('reservas')
            ->orderByRaw('COALESCE(fecha, DATE(created_at))')
            ->orderBy('horario_inicio');

        if ($user->rol === 'entrenador') {
            $query->where('instructor_id', $user->id);
        }

        $clases = $query->get();

        $misReservas = $user->rol === 'cliente'
            ? ClaseReserva::where('user_id', $user->id)->pluck('clase_id')->map(fn($v) => (int) $v)->all()
            : [];

        return response()->json($clases->map(function ($clase) use ($misReservas) {
            $data = $clase->toArray();
            $data['inscritos'] = $clase->reservas_count;
            $data['cupos_disponibles'] = max(0, $clase->capacidad_max - $clase->reservas_count);
            $data['reservado'] = in_array((int) $clase->id, $misReservas, true);
            return $data;
        }));
    }

    public function show($id)
    {
        Clase::limpiarVencidas();

        $clase = Clase::with(['instructor:id,nombre,apellido', 'reservas.user:id,nombre,apellido,email'])
            ->withCount('reservas')
            ->findOrFail($id);

        $user = Auth::user();
        if ($user->rol === 'entrenador' && $clase->instructor_id !== $user->id) {
            return response()->json(['message' => 'No autorizado'], 403);
        }

        return response()->json($clase);
    }

    public function store(Request $request)
    {
        if (Auth::user()->rol !== 'admin') {
            return response()->json(['message' => 'No autorizado'], 403);
        }

        $validated = $this->validar($request);
        $validated['fecha'] = $validated['fecha'] ?? now()->toDateString();
        $this->validarNoTerminada($validated['fecha'], $validated['horario_fin']);

        $clase = Clase::create($validated);

        return response()->json($clase->load('instructor:id,nombre,apellido'), 201);
    }

    public function update(Request $request, $id)
    {
        $clase = Clase::findOrFail($id);

        if (Auth::user()->rol !== 'admin' && Auth::id() !== $clase->instructor_id) {
            return response()->json(['message' => 'No autorizado'], 403);
        }

        // Antes se usaba $request->all(): cualquiera podía cambiar campos arbitrarios.
        $validated = $this->validar($request, true);
        if (Auth::user()->rol !== 'admin') {
            unset($validated['instructor_id']); // el entrenador no puede reasignar la clase
        }

        if (array_key_exists('fecha', $validated) || array_key_exists('horario_fin', $validated)) {
            $fecha = $validated['fecha'] ?? ($clase->fecha?->toDateString() ?? $clase->created_at?->toDateString() ?? now()->toDateString());
            $this->validarNoTerminada($fecha, $validated['horario_fin'] ?? $clase->horario_fin);
            $validated['fecha'] = $fecha;
        }

        $clase->update($validated);

        return response()->json($clase->load('instructor:id,nombre,apellido'));
    }

    /** PATCH /api/clases/{id}/status — check-in del entrenador */
    public function updateStatus(Request $request, $id)
    {
        $clase = Clase::findOrFail($id);

        if (Auth::id() !== $clase->instructor_id && Auth::user()->rol !== 'admin') {
            return response()->json(['message' => 'No autorizado'], 403);
        }

        $validated = $request->validate([
            'estado' => 'required|in:programada,en progreso,completa'
        ]);

        $clase->update(['estado' => $validated['estado']]);

        return response()->json($clase);
    }

    public function destroy($id)
    {
        if (Auth::user()->rol !== 'admin') {
            return response()->json(['message' => 'No autorizado'], 403);
        }

        $clase = Clase::findOrFail($id);
        $clase->delete();

        return response()->json(['message' => 'Clase eliminada correctamente']);
    }

    /** POST /api/clases/{id}/reservar — el cliente reserva un cupo */
    public function reservar($id)
    {
        $user = Auth::user();
        $clase = Clase::withCount('reservas')->findOrFail($id);

        if ($clase->estado === 'completa') {
            return response()->json(['message' => 'Esta clase ya finalizó.'], 422);
        }

        if (ClaseReserva::where('clase_id', $clase->id)->where('user_id', $user->id)->exists()) {
            return response()->json(['message' => 'Ya tienes un cupo reservado en esta clase.'], 422);
        }

        if ($clase->reservas_count >= $clase->capacidad_max) {
            return response()->json(['message' => 'La clase no tiene cupos disponibles.'], 422);
        }

        // Límite de clases reservadas a la vez según el plan (null = ilimitadas)
        $cliente = $user->cliente;
        $limite = \App\Services\PlanMembresia::beneficio($cliente, 'clases_simultaneas');
        if ($limite !== null && \App\Services\PlanMembresia::reservasActivas($user->id) >= $limite) {
            $plan = \App\Services\PlanMembresia::delCliente($cliente);
            return \App\Services\PlanMembresia::respuestaSinBeneficio(
                $cliente,
                'clases_simultaneas',
                "Tu {$plan['nombre']} permite hasta {$limite} clases reservadas a la vez. Cancela una reserva o mejora tu plan para reservar más."
            );
        }

        ClaseReserva::create(['clase_id' => $clase->id, 'user_id' => $user->id]);

        return response()->json(['message' => "Cupo reservado en {$clase->nombre}."], 201);
    }

    /** DELETE /api/clases/{id}/reservar — el cliente cancela su reserva */
    public function cancelarReserva($id)
    {
        $deleted = ClaseReserva::where('clase_id', $id)->where('user_id', Auth::id())->delete();

        if (!$deleted) {
            return response()->json(['message' => 'No tenías reserva en esta clase.'], 404);
        }

        return response()->json(['message' => 'Reserva cancelada.']);
    }

    /** Evita crear o mover una clase a un horario que ya terminó (se borraría al instante) */
    private function validarNoTerminada(string $fecha, string $horarioFin): void
    {
        $fin = \Carbon\Carbon::parse($fecha . ' ' . substr($horarioFin, 0, 5));
        if ($fin->lessThanOrEqualTo(now())) {
            abort(response()->json([
                'message' => 'Ese horario ya terminó. Elige una hora de fin posterior a la actual u otra fecha.',
                'errors' => ['horario_fin' => ['El horario ya terminó.']],
            ], 422));
        }
    }

    private function validar(Request $request, bool $parcial = false): array
    {
        $req = $parcial ? 'sometimes' : 'required';

        $validated = $request->validate([
            'nombre' => "$req|string|max:255",
            'instructor_id' => "$req|exists:users,id",
            'sala' => "$req|string|max:255",
            'horario_inicio' => "$req|date_format:H:i,H:i:s",
            'horario_fin' => "$req|date_format:H:i,H:i:s",
            'capacidad_max' => "$req|integer|min:1|max:500",
            'color' => 'nullable|string|max:20',
            'fecha' => 'nullable|date_format:Y-m-d|after_or_equal:today',
            'estado' => 'sometimes|in:programada,en progreso,completa',
        ]);

        if (isset($validated['instructor_id'])) {
            $instructor = User::find($validated['instructor_id']);
            if (!$instructor || $instructor->rol !== 'entrenador') {
                abort(response()->json(['message' => 'El instructor seleccionado debe ser un entrenador.', 'errors' => ['instructor_id' => ['Debe ser un entrenador.']]], 422));
            }
        }

        $inicio = $validated['horario_inicio'] ?? null;
        $fin = $validated['horario_fin'] ?? null;
        if ($inicio && $fin && substr($fin, 0, 5) <= substr($inicio, 0, 5)) {
            abort(response()->json(['message' => 'La hora de fin debe ser posterior a la hora de inicio.', 'errors' => ['horario_fin' => ['Debe ser posterior al inicio.']]], 422));
        }

        return $validated;
    }
}
