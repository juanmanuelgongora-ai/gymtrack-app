<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Clase;
use App\Models\PlanAlimentacion;
use App\Models\SesionEntrenamiento;
use App\Models\Transaccion;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Endpoints del panel de entrenador.
 * Antes estaban como closures en routes/api.php y devolvían valores aleatorios (rand());
 * ahora se calculan con datos reales de la base de datos.
 */
class EntrenadorController extends Controller
{
    /** GET /api/entrenador/dashboard */
    public function dashboard(Request $request)
    {
        $trainer = $request->user();
        $inicioMes = Carbon::now()->startOfMonth();
        Clase::limpiarVencidas();

        $clientes = User::where('rol', 'cliente')->where('activo', 1)->with('cliente')->get();
        $clienteIds = $clientes->pluck('cliente.id')->filter()->values();

        $ingresosMes = (float) Transaccion::reales()->where('estado', 'completado')
            ->where('created_at', '>=', $inicioMes)
            ->sum('monto');

        // Desglose por plan real de la tienda (antes "básica/premium" y el plan trimestral no aparecía)
        $ingresosPorTipo = ['mensual' => 0.0, 'trimestral' => 0.0, 'anual' => 0.0, 'otros' => 0.0];
        Transaccion::reales()->where('estado', 'completado')->where('created_at', '>=', $inicioMes)->get(['concepto', 'monto'])
            ->each(function ($tx) use (&$ingresosPorTipo) {
                $c = mb_strtolower($tx->concepto ?? '');
                if (str_contains($c, 'trimestral')) {
                    $ingresosPorTipo['trimestral'] += (float) $tx->monto;
                } elseif (str_contains($c, 'anual') || str_contains($c, 'premium')) {
                    $ingresosPorTipo['anual'] += (float) $tx->monto;
                } elseif (str_contains($c, 'mensual') || str_contains($c, 'básic') || str_contains($c, 'basic')) {
                    $ingresosPorTipo['mensual'] += (float) $tx->monto;
                } else {
                    $ingresosPorTipo['otros'] += (float) $tx->monto;
                }
            });

        $clasesPendientes = Clase::where('instructor_id', $trainer->id)
            ->whereIn('estado', ['programada', 'en progreso'])
            ->count();

        // Retención: % de clientes con membresía vigente
        $vigentes = $clientes->filter(fn($u) => $u->cliente && $u->cliente->vencimiento_membresia && $u->cliente->vencimiento_membresia->isFuture())->count();
        $retencion = $clientes->count() > 0 ? round(($vigentes / $clientes->count()) * 100) : 0;

        // Sesiones de entrenamiento de los clientes en los últimos 7 días (para la gráfica semanal)
        $actividad = [];
        $labels = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
        $inicioSemana = Carbon::now()->startOfWeek();
        for ($i = 0; $i < 7; $i++) {
            $dia = $inicioSemana->copy()->addDays($i);
            $actividad[] = [
                'd' => $labels[$i],
                'sesiones' => SesionEntrenamiento::whereDate('created_at', $dia->toDateString())->count(),
            ];
        }

        // Fecha en que cada cliente terminó su último entrenamiento de rutina.
        // Se usa updated_at porque, si el cliente repite el mismo día de rutina en la semana,
        // la sesión existente se "toca" en vez de duplicarse (ver EntrenamientoController::registrar).
        $ultimoEntrenoPorUsuario = SesionEntrenamiento::whereIn('user_id', $clientes->pluck('id'))
            ->selectRaw('user_id, MAX(COALESCE(updated_at, created_at)) as ultimo')
            ->groupBy('user_id')
            ->pluck('ultimo', 'user_id');

        return response()->json([
            'ingresos_mes' => $ingresosMes,
            'ingresos_por_tipo' => $ingresosPorTipo,
            'clientes_activos' => $clientes->count(),
            'clases_pendientes' => $clasesPendientes,
            'retencion' => $retencion,
            'actividad_semanal' => $actividad,
            // Valoración real que le dan sus clientes (pestaña Clases del cliente)
            'valoracion' => ValoracionController::resumen($trainer->id, 3),
            'nuevos_clientes' => $clientes->sortByDesc('created_at')->take(5)->map(function ($c) use ($ultimoEntrenoPorUsuario) {
                $ultimo = $ultimoEntrenoPorUsuario[$c->id] ?? null;
                return [
                    'id' => $c->id,
                    'name' => trim($c->nombre . ' ' . $c->apellido),
                    'goal' => $c->cliente->objetivo_principal ?? 'Sin objetivo registrado',
                    'joined' => $c->created_at ? Carbon::parse($c->created_at)->diffForHumans() : '',
                    // ISO 8601 en UTC (o null si nunca ha entrenado); el frontend calcula el tiempo transcurrido
                    'ultimo_entrenamiento' => $ultimo ? Carbon::parse($ultimo, 'UTC')->toIso8601String() : null,
                ];
            })->values(),
        ]);
    }

    /** GET /api/entrenador/clientes */
    public function clientes(Request $request)
    {
        $clientes = User::where('rol', 'cliente')->where('activo', 1)
            ->with(['cliente.metricas', 'cliente.hitos'])
            ->get();

        $sesionesPorUsuario = SesionEntrenamiento::whereIn('user_id', $clientes->pluck('id'))
            ->orderBy('created_at', 'desc')
            ->get()
            ->groupBy('user_id');

        $diasPorUsuario = \App\Models\Rutina::whereIn('user_id', $clientes->pluck('id'))
            ->where('activa', true)
            ->orderBy('created_at', 'desc')
            ->get()
            ->unique('user_id')
            ->mapWithKeys(fn($r) => [$r->user_id => count($r->plan_semanal['dias'] ?? [])]);

        $ultimaTxPorCliente = Transaccion::reales()->where('estado', 'completado')
            ->whereIn('cliente_id', $clientes->pluck('cliente.id')->filter())
            ->orderBy('created_at', 'desc')
            ->get()
            ->unique('cliente_id')
            ->keyBy('cliente_id');

        return response()->json($clientes->map(function ($user) use ($sesionesPorUsuario, $ultimaTxPorCliente, $diasPorUsuario) {
            $clienteInfo = $user->cliente;
            $healthInfo = [];
            if ($clienteInfo && $clienteInfo->condicion_medica) {
                $decoded = json_decode($clienteInfo->condicion_medica, true);
                $healthInfo = is_array($decoded) ? $decoded : ['estado_general' => $clienteInfo->condicion_medica];
            }

            // Si el cliente se registró con el formulario, la info viene en otras claves
            $condiciones = $healthInfo['estado_general']
                ?? (isset($healthInfo['condiciones']) && is_array($healthInfo['condiciones']) && count($healthInfo['condiciones'])
                    ? implode(', ', $healthInfo['condiciones']) : null)
                ?? ($healthInfo['salud'] ?? null);
            $lesiones = $healthInfo['lesiones'] ?? ($healthInfo['lesion'] ?? null);

            $tx = $clienteInfo ? ($ultimaTxPorCliente[$clienteInfo->id] ?? null) : null;
            $planInfo = \App\Services\PlanMembresia::delCliente($clienteInfo);
            $plan = ($clienteInfo?->plan_membresia || $tx) ? $planInfo['nombre'] : 'Sin plan pagado';

            $vence = $clienteInfo?->vencimiento_membresia;

            return [
                'id' => $user->id,
                'name' => trim($user->nombre . ' ' . $user->apellido) ?: 'Usuario sin nombre',
                'email' => $user->email,
                'foto_url' => $user->foto_url,
                'age' => $clienteInfo && $clienteInfo->fecha_nacimiento ? Carbon::parse($clienteInfo->fecha_nacimiento)->age : '--',
                'plan' => $plan,
                'plan_codigo' => $planInfo['codigo'],
                'beneficios' => $planInfo['beneficios'],
                'membresia_vence' => $vence ? $vence->toDateString() : null,
                'membresia_activa' => $vence ? $vence->isFuture() : false,
                'dias_planificados' => $diasPorUsuario[$user->id] ?? 3,
                'healthInfo' => [
                    'condiciones_medicas' => $condiciones ?: 'Ninguna registrada',
                    'lesiones_activas' => $lesiones ?: 'Ninguna registrada',
                    'restricciones_movimiento' => $healthInfo['restricciones_movimiento'] ?? 'Ninguna registrada',
                    'objetivos_acordados' => $clienteInfo->objetivo_principal ?? 'Ninguno registrado',
                ],
                'metricas' => $clienteInfo && $clienteInfo->metricas ? $clienteInfo->metricas->sortByDesc('fecha')->values()->all() : [],
                'objetivos' => $clienteInfo && $clienteInfo->hitos ? $clienteInfo->hitos->all() : [],
                'sesiones' => ($sesionesPorUsuario[$user->id] ?? collect())->values()->all(),
            ];
        }));
    }

    /** PUT /api/entrenador/clientes/{id}/health */
    public function updateHealth(Request $request, $id)
    {
        $request->validate([
            'condiciones_medicas' => 'nullable|string|max:2000',
            'lesiones_activas' => 'nullable|string|max:2000',
            'restricciones_movimiento' => 'nullable|string|max:2000',
            'objetivos_acordados' => 'nullable|string|max:255',
        ]);

        $user = User::where('rol', 'cliente')->findOrFail($id);
        $cliente = $user->cliente;
        if (!$cliente) {
            return response()->json(['message' => 'El usuario no tiene perfil de cliente.'], 404);
        }

        $currentHealth = $cliente->condicion_medica ? (json_decode($cliente->condicion_medica, true) ?: []) : [];
        $currentHealth['estado_general'] = $request->input('condiciones_medicas');
        $currentHealth['lesiones'] = $request->input('lesiones_activas');
        $currentHealth['restricciones_movimiento'] = $request->input('restricciones_movimiento');

        $cliente->condicion_medica = json_encode($currentHealth, JSON_UNESCAPED_UNICODE);
        $cliente->objetivo_principal = $request->input('objetivos_acordados');
        $cliente->save();

        return response()->json(['success' => true, 'message' => 'Información de salud actualizada.']);
    }

    /** GET /api/entrenador/clientes/{id}/alimentacion — plan nutricional activo del cliente */
    public function alimentacionCliente($id)
    {
        $user = User::where('rol', 'cliente')->with('cliente')->findOrFail($id);

        // El seguimiento nutricional con entrenador es un beneficio del Plan Anual
        if (!\App\Services\PlanMembresia::tiene($user->cliente, 'nutricion_entrenador')) {
            $planCliente = \App\Services\PlanMembresia::delCliente($user->cliente);
            return \App\Services\PlanMembresia::respuestaSinBeneficio(
                $user->cliente,
                'nutricion_entrenador',
                "El {$planCliente['nombre']} de este cliente no incluye seguimiento nutricional con entrenador (solo Plan Anual)."
            );
        }

        $plan = PlanAlimentacion::where('user_id', $user->id)
            ->where('activo', true)
            ->orderBy('created_at', 'desc')
            ->first();

        return response()->json([
            'cliente' => [
                'id' => $user->id,
                'name' => trim($user->nombre . ' ' . $user->apellido),
                'objetivo' => $user->cliente->objetivo_principal ?? null,
                'peso_kg' => $user->cliente->peso_kg ?? null,
            ],
            'plan' => $plan?->plan_json,
            'actualizado' => $plan?->created_at,
            'agua' => [
                'meta_ml' => AguaController::metaMl($user->id),
                'historial' => AguaController::historial($user->id),
            ],
        ]);
    }

    /** POST /api/entrenador/invitar — envía un correo de invitación usando el microservicio de notificaciones */
    public function invitar(Request $request)
    {
        $data = $request->validate([
            'nombre' => 'required|string|max:150',
            'email' => 'required|email|max:150',
            'objetivo' => 'nullable|string|max:255',
        ]);

        if (User::where('email', $data['email'])->exists()) {
            return response()->json(['message' => 'Ese correo ya está registrado en GymTrack.'], 422);
        }

        $trainer = $request->user();
        try {
            $res = Http::timeout(15)->post(rtrim(config('services.microservicios.notificaciones'), '/') . '/api/notificaciones/invitacion', [
                'email' => $data['email'],
                'nombre' => $data['nombre'],
                'objetivo' => $data['objetivo'] ?? null,
                'entrenador' => trim($trainer->nombre . ' ' . $trainer->apellido),
            ]);
            if (!$res->successful()) {
                return response()->json(['message' => 'El servicio de notificaciones no pudo enviar la invitación.'], 502);
            }
        } catch (\Throwable $e) {
            Log::error('Error enviando invitación: ' . $e->getMessage());
            return response()->json(['message' => 'No se pudo contactar el microservicio de notificaciones.'], 502);
        }

        return response()->json(['message' => "Invitación enviada a {$data['nombre']} ({$data['email']})."]);
    }

    /** GET /api/entrenador/estadisticas */
    public function estadisticas(Request $request)
    {
        $trainer = $request->user();
        $ahora = Carbon::now();
        $inicioMes = $ahora->copy()->startOfMonth();

        $clientes = User::where('rol', 'cliente')->where('activo', 1)->get();
        $nuevosClientes = User::where('rol', 'cliente')->where('activo', 1)
            ->where('created_at', '>=', $inicioMes)
            ->count();

        // Clases del entrenador
        $clasesCompletadasMes = Clase::where('instructor_id', $trainer->id)
            ->where('estado', 'completa')
            ->where('updated_at', '>=', $inicioMes)
            ->count();

        $horasClases = Clase::where('instructor_id', $trainer->id)->where('estado', 'completa')->get()
            ->sum(function ($c) {
                $ini = Carbon::parse($c->horario_inicio);
                $fin = Carbon::parse($c->horario_fin);
                return max(0, $ini->diffInMinutes($fin, false)) / 60;
            });

        // Sesiones de los clientes este mes
        $sesionesMes = SesionEntrenamiento::where('created_at', '>=', $inicioMes)->get();
        $minutosClientes = $sesionesMes->sum('duracion_minutos');

        // Racha: días consecutivos (hasta hoy) con al menos una sesión de algún cliente o clase completada
        $racha = 0;
        $dia = $ahora->copy()->startOfDay();
        for ($i = 0; $i < 60; $i++) {
            $hay = SesionEntrenamiento::whereDate('created_at', $dia->toDateString())->exists()
                || Clase::where('instructor_id', $trainer->id)->where('estado', 'completa')->whereDate('updated_at', $dia->toDateString())->exists();
            if (!$hay) {
                if ($i === 0) { // hoy aún puede no haber actividad
                    $dia->subDay();
                    continue;
                }
                break;
            }
            $racha++;
            $dia->subDay();
        }

        // Actividad semanal (% relativo al día con más sesiones)
        $labels = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
        $inicioSemana = $ahora->copy()->startOfWeek();
        $conteos = [];
        for ($i = 0; $i < 7; $i++) {
            $conteos[] = SesionEntrenamiento::whereDate('created_at', $inicioSemana->copy()->addDays($i)->toDateString())->count();
        }
        $max = max(1, max($conteos));
        $actividad = [];
        foreach ($conteos as $i => $n) {
            $actividad[] = ['d' => $labels[$i], 'h' => (int) round(($n / $max) * 100), 'sesiones' => $n];
        }

        // Tipos de entrenamiento según el grupo muscular registrado en cada sesión del mes
        $tipos = ['Fuerza' => 0, 'Cardio' => 0, 'Funcional' => 0, 'Movilidad' => 0, 'Otros' => 0];
        foreach ($sesionesMes as $s) {
            $d = mb_strtolower($s->dia_rutina ?? '');
            if (preg_match('/cardio|hiit|resistencia|aer[oó]bic/u', $d)) {
                $tipos['Cardio']++;
            } elseif (preg_match('/funcional|full|circuito|cuerpo completo/u', $d)) {
                $tipos['Funcional']++;
            } elseif (preg_match('/movilidad|yoga|estiramiento|flexibilidad/u', $d)) {
                $tipos['Movilidad']++;
            } elseif (preg_match('/pecho|espalda|pierna|hombro|brazo|b[ií]ceps|tr[ií]ceps|gl[uú]teo|fuerza|torso|tren/u', $d)) {
                $tipos['Fuerza']++;
            } else {
                $tipos['Otros']++;
            }
        }
        $totalTipos = array_sum($tipos);
        $colores = ['Fuerza' => '#ff4d4d', 'Cardio' => '#22c55e', 'Funcional' => '#3b82f6', 'Movilidad' => '#a855f7', 'Otros' => '#64748b'];
        $tiposOut = [];
        $acumulado = 0;
        $keys = array_keys($tipos);
        foreach ($keys as $idx => $k) {
            if ($totalTipos === 0) {
                $pct = $k === 'Otros' ? 100 : 0;
            } elseif ($idx === count($keys) - 1) {
                $pct = 100 - $acumulado; // que siempre sume 100
            } else {
                $pct = (int) round(($tipos[$k] / $totalTipos) * 100);
            }
            $acumulado += $pct;
            $tiposOut[] = ['nombre' => $k, 'porcentaje' => $pct, 'color' => $colores[$k]];
        }

        // Satisfacción: valoraciones reales que los clientes dejan desde su panel (pestaña Clases)
        $satisfaccion = ValoracionController::resumen($trainer->id);

        return response()->json([
            'racha_dias' => $racha,
            'sesiones_mes' => $sesionesMes->count() + $clasesCompletadasMes,
            'nuevos_clientes' => $nuevosClientes,
            'horas_totales' => round($horasClases + $minutosClientes / 60, 1),
            'satisfaccion' => $satisfaccion,
            'actividad_semanal' => $actividad,
            'tipos_entrenamiento' => $tiposOut,
        ]);
    }
}
