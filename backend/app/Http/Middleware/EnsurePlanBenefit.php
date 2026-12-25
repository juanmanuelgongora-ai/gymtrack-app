<?php

namespace App\Http\Middleware;

use App\Services\PlanMembresia;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Restringe una ruta de cliente a los planes que incluyen un beneficio.
 * Uso: ->middleware('plan:estadisticas_avanzadas')
 */
class EnsurePlanBenefit
{
    public function handle(Request $request, Closure $next, string $beneficio): Response
    {
        $user = $request->user();
        if ($user && $user->rol === 'cliente') {
            $cliente = $user->cliente;
            if (!PlanMembresia::tiene($cliente, $beneficio)) {
                return PlanMembresia::respuestaSinBeneficio($cliente, $beneficio);
            }
        }

        return $next($request);
    }
}
