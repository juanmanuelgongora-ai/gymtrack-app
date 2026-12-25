<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Cliente;
use App\Models\Entrenador;
use App\Services\PlanMembresia;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Carbon\Carbon;

class AdminUserController extends Controller
{
    /**
     * List all users with their associated profiles.
     */
    public function index()
    {
        // Promedio de estrellas que los clientes dan a cada entrenador
        \App\Models\ValoracionEntrenador::asegurarTabla();
        $valoraciones = \App\Models\ValoracionEntrenador::selectRaw('entrenador_user_id, AVG(puntuacion) as promedio, COUNT(*) as total')
            ->groupBy('entrenador_user_id')
            ->get()
            ->keyBy('entrenador_user_id');

        $users = User::with(['cliente', 'entrenador'])
            ->whereIn('rol', ['cliente', 'entrenador'])
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($u) use ($valoraciones) {
                $data = $u->toArray();
                $v = $valoraciones[$u->id] ?? null;
                $data['valoracion_promedio'] = $u->rol === 'entrenador' && $v ? round((float) $v->promedio, 1) : null;
                $data['valoraciones_total'] = $u->rol === 'entrenador' ? (int) ($v->total ?? 0) : null;
                $vence = $u->cliente?->vencimiento_membresia;
                $data['membresia_vence'] = $vence ? $vence->toDateString() : null;
                $data['membresia_activa'] = $u->rol === 'cliente' ? ($vence ? $vence->isFuture() : false) : null;
                $data['plan_membresia'] = $u->rol === 'cliente' ? PlanMembresia::delCliente($u->cliente)['codigo'] : null;
                $data['plan_nombre'] = $u->rol === 'cliente' ? PlanMembresia::delCliente($u->cliente)['nombre'] : null;
                $data['estado_entrenador'] = $u->entrenador?->estado;
                return $data;
            });
        return response()->json($users);
    }

    /**
     * Create a new user (Client or Trainer) from the admin panel.
     */
    public function store(Request $request)
    {
        $request->validate([
            'nombre' => 'required|string|max:255',
            'apellido' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:6',
            'rol' => 'required|in:entrenador,cliente',
            'meses_membresia' => 'nullable|integer|min:0|max:24',
            'plan_membresia' => 'nullable|in:' . implode(',', array_keys(PlanMembresia::PLANES)),
        ]);

        return DB::transaction(function () use ($request) {
            $user = User::create([
                'id' => (string) Str::uuid(),
                'nombre' => $request->nombre,
                'apellido' => $request->apellido,
                'email' => $request->email,
                'password_hash' => Hash::make($request->password),
                'rol' => $request->rol,
                'activo' => true
            ]);

            if ($request->rol === 'cliente') {
                // Antes el cliente quedaba sin fecha de vencimiento y al iniciar sesión
                // se le mostraba "membresía vencida".
                $meses = (int) $request->input('meses_membresia', 1);
                // Plan elegido por el admin o, si no lo indica, el que corresponde a los meses
                $plan = $request->input('plan_membresia')
                    ?? ($meses >= 12 ? 'ANUAL' : ($meses >= 3 ? 'TRIMESTRAL' : 'MENSUAL'));
                Cliente::create([
                    'id' => (string) Str::uuid(),
                    'user_id' => $user->id,
                    'vencimiento_membresia' => $meses > 0 ? Carbon::now()->addMonths($meses) : null,
                    'plan_membresia' => $plan,
                    'activo' => true,
                ]);
            } else if ($request->rol === 'entrenador') {
                Entrenador::create([
                    'id' => (string) Str::uuid(),
                    'user_id' => $user->id,
                    'especialidad' => 'General',
                    'experiencia_anios' => 0,
                    // Creado por el admin: queda aprobado (si no, aparecía como solicitud pendiente)
                    'estado' => 'aprobado',
                ]);
            }

            // Llamar al microservicio de notificaciones (Registro por Administrador)
            try {
                Http::timeout(5)->post(rtrim(config('services.microservicios.notificaciones'), '/') . '/api/notificar-registro', [
                    'email' => $user->email,
                    'nombre' => $user->nombre,
                    'rol' => $user->rol
                ]);
            } catch (\Exception $e) {
                \Log::error("Error llamando al microservicio de notificaciones: " . $e->getMessage());
            }

            return response()->json($user->load(['cliente', 'entrenador']), 201);
        });
    }

    /**
     * PUT /api/admin/users/{id} — editar datos básicos, contraseña o extender membresía.
     */
    public function update(Request $request, $id)
    {
        $user = User::with(['cliente', 'entrenador'])->whereIn('rol', ['cliente', 'entrenador'])->findOrFail($id);

        $data = $request->validate([
            'nombre' => 'sometimes|required|string|max:255',
            'apellido' => 'sometimes|nullable|string|max:255',
            'email' => 'sometimes|required|email|max:255|unique:users,email,' . $user->id . ',id',
            'password' => 'nullable|string|min:6',
            'extender_meses' => 'nullable|integer|min:1|max:24',
            'plan_membresia' => 'nullable|in:' . implode(',', array_keys(PlanMembresia::PLANES)),
        ]);

        foreach (['nombre', 'apellido', 'email'] as $campo) {
            if (array_key_exists($campo, $data)) {
                $user->{$campo} = $data[$campo] ?? '';
            }
        }
        if (!empty($data['password'])) {
            $user->password_hash = Hash::make($data['password']);
        }
        $user->save();

        if (!empty($data['extender_meses']) && $user->rol === 'cliente') {
            $cliente = $user->cliente ?: Cliente::create(['user_id' => $user->id, 'activo' => true]);
            $base = ($cliente->vencimiento_membresia && $cliente->vencimiento_membresia->isFuture())
                ? $cliente->vencimiento_membresia
                : Carbon::now();
            $cliente->vencimiento_membresia = $base->copy()->addMonths((int) $data['extender_meses']);
            $cliente->save();
        }

        // El admin puede cambiar el plan (y con él los beneficios) del cliente
        if (!empty($data['plan_membresia']) && $user->rol === 'cliente') {
            $cliente = $user->cliente ?: Cliente::create(['user_id' => $user->id, 'activo' => true]);
            $cliente->plan_membresia = $data['plan_membresia'];
            $cliente->save();
        }

        return response()->json([
            'message' => 'Usuario actualizado correctamente.',
            'user' => $user->fresh(['cliente', 'entrenador']),
        ]);
    }

    /**
     * Toggle user active status (Deactivate/Activate).
     */
    public function toggleStatus($id)
    {
        $user = User::findOrFail($id);

        if ($user->id === request()->user()->id || $user->rol === 'admin') {
            return response()->json(['message' => 'No puedes desactivar una cuenta de administrador.'], 422);
        }

        $user->activo = !$user->activo;
        $user->save();

        // Al desactivar, se cierran sus sesiones abiertas
        if (!$user->activo) {
            $user->tokens()->delete();
        }

        return response()->json([
            'message' => $user->activo ? 'Usuario activado exitosamente' : 'Usuario desactivado exitosamente',
            'user' => $user
        ]);
    }
}
