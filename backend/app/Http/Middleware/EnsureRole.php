<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Restringe una ruta a uno o varios roles.
 * Uso: ->middleware('role:admin') o ->middleware('role:admin,entrenador')
 */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json(['message' => 'No autenticado.'], 401);
        }

        // Un usuario desactivado por el admin no puede seguir usando un token antiguo
        if (!$user->activo && $user->rol !== 'admin') {
            return response()->json(['message' => 'Tu cuenta está inactiva. Contacta al administrador.'], 403);
        }

        if (!in_array($user->rol, $roles, true)) {
            return response()->json([
                'message' => 'No tienes permisos para realizar esta acción.',
            ], 403);
        }

        return $next($request);
    }
}
