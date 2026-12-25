<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\RegistroPendiente;
use App\Models\Transaccion;
use App\Models\User;
use App\Services\CuentaClienteService;
use App\Services\MercadoPagoService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Pago de membresías con Mercado Pago (Checkout Pro).
 *
 * Flujo:
 *  1. POST /api/pagos/mercadopago/iniciar   → el servidor crea la orden con el precio oficial del plan
 *     y devuelve la URL del checkout de Mercado Pago.
 *  2. El cliente paga en Mercado Pago y vuelve a GymTrack (?pago=mp&...).
 *  3. POST /api/pagos/mercadopago/confirmar → el servidor consulta la orden en Mercado Pago y, si está
 *     pagada, extiende la membresía. Nunca se confía en lo que diga el navegador.
 */
class MercadoPagoController extends Controller
{
    public function iniciar(Request $request)
    {
        $request->validate([
            'plan' => 'required|string',
            'origen' => 'required|url|max:255',
        ]);

        if (!MercadoPagoService::configurado()) {
            return response()->json([
                'message' => 'La pasarela de pagos no está configurada. Agrega MERCADOPAGO_ACCESS_TOKEN en backend/.env y reinicia el backend.',
            ], 503);
        }

        $origen = rtrim($request->origen, '/');
        if (!preg_match('#^https?://#i', $origen)) {
            return response()->json(['message' => 'Origen inválido.'], 422);
        }

        $plan = MercadoPagoService::plan($request->plan);
        if (!$plan) {
            return response()->json(['message' => 'El plan seleccionado no existe.'], 422);
        }

        $user = $request->user();
        $cliente = $user->cliente ?: Cliente::create(['user_id' => $user->id, 'activo' => true]);
        $referencia = MercadoPagoService::crearReferencia($plan['codigo'], $cliente->id);

        try {
            $orden = MercadoPagoService::crearOrden($plan, $referencia, $user->email, (string) $user->nombre, $origen);
        } catch (\Throwable $e) {
            Log::error('[MercadoPago] No se pudo crear la orden: ' . $e->getMessage());
            return response()->json(['message' => 'No se pudo iniciar el pago con Mercado Pago. ' . $e->getMessage()], 502);
        }

        if (empty($orden['checkout_url']) || empty($orden['id'])) {
            return response()->json(['message' => 'Mercado Pago no devolvió el enlace de pago.'], 502);
        }

        // Para encontrar la orden al volver aunque Mercado Pago solo envíe la referencia
        Cache::put('mp_orden_' . $referencia, $orden['id'], now()->addDays(3));

        return response()->json([
            'checkout_url' => $orden['checkout_url'],
            'orden_id' => $orden['id'],
            'referencia' => $referencia,
            'plan' => $plan,
        ]);
    }

    public function confirmar(Request $request)
    {
        $request->validate([
            'orden_id' => 'nullable|string|max:80',
            'external_reference' => 'nullable|string|max:64',
        ]);

        if (!MercadoPagoService::configurado()) {
            return response()->json(['message' => 'La pasarela de pagos no está configurada.'], 503);
        }

        $ordenId = $request->orden_id
            ?: ($request->external_reference ? Cache::get('mp_orden_' . $request->external_reference) : null);
        if (!$ordenId) {
            return response()->json(['message' => 'No se encontró la orden de pago.'], 404);
        }

        try {
            $orden = MercadoPagoService::obtenerOrden($ordenId);
        } catch (\Throwable $e) {
            Log::error('[MercadoPago] Error consultando la orden: ' . $e->getMessage());
            return response()->json(['message' => 'No se pudo comunicar con Mercado Pago. Intenta de nuevo en unos segundos.'], 502);
        }
        if (!$orden) {
            return response()->json(['message' => 'Mercado Pago no encontró esa orden.'], 404);
        }

        $datos = MercadoPagoService::leerReferencia($orden['external_reference'] ?? null);
        $user = $request->user();
        if (!$datos || !$user->cliente || $datos['cliente_id'] !== $user->cliente->id) {
            return response()->json(['message' => 'El pago no corresponde a tu cuenta.'], 403);
        }

        $estado = MercadoPagoService::estadoLocal($orden);
        if ($estado === null) {
            return response()->json(['message' => 'El pago no se completó en Mercado Pago. Puedes intentarlo de nuevo.'], 409);
        }

        $resultado = $this->aplicar($orden, $datos, $estado);
        if (isset($resultado['error'])) {
            return response()->json(['message' => $resultado['error']], 422);
        }

        $transaccion = $resultado['transaccion'];
        $mensajes = [
            'completado' => '¡Pago aprobado! Tu membresía está activa.',
            'pendiente' => 'Tu pago está en proceso. La membresía se activará cuando Mercado Pago lo apruebe.',
            'rechazado' => 'Mercado Pago rechazó el pago' . (!empty($orden['status_detail']) ? ' (' . $orden['status_detail'] . ')' : '') . '. Intenta de nuevo o con otro medio de pago.',
        ];

        return response()->json([
            'message' => $mensajes[$transaccion->estado],
            'vencimiento_membresia' => $user->cliente->fresh()->vencimiento_membresia,
            'user' => $user->fresh()->load('cliente'),
            'transaccion' => $this->formato($transaccion),
        ], $transaccion->estado === 'rechazado' ? 400 : 200);
    }

    // =====================================================================
    // REGISTRO NUEVO: la cuenta se crea solo cuando el pago queda aprobado
    // =====================================================================

    /** POST /api/registro/pago/iniciar — sin sesión: el navegador presenta el token del registro pendiente. */
    public function iniciarRegistro(Request $request)
    {
        $request->validate([
            'registro_token' => 'required|string|max:100',
            'plan' => 'required|string',
            'origen' => 'required|url|max:255',
        ]);

        if (!MercadoPagoService::configurado()) {
            return response()->json([
                'message' => 'La pasarela de pagos no está configurada. Agrega MERCADOPAGO_ACCESS_TOKEN en backend/.env y reinicia el backend.',
            ], 503);
        }

        $registro = RegistroPendiente::porToken($request->registro_token);
        if (!$registro || $registro->user_id) {
            return response()->json(['message' => 'Tu registro venció o ya fue completado. Llena el formulario de nuevo.', 'registro_invalido' => true], 410);
        }
        if (User::where('email', $registro->email)->exists()) {
            return response()->json(['message' => 'Ya existe una cuenta con ese correo. Inicia sesión.', 'registro_invalido' => true], 409);
        }

        $origen = rtrim($request->origen, '/');
        $plan = MercadoPagoService::plan($request->plan);
        if (!$plan || !preg_match('#^https?://#i', $origen)) {
            return response()->json(['message' => 'El plan seleccionado no existe.'], 422);
        }

        $referencia = MercadoPagoService::crearReferencia($plan['codigo'], $registro->id, 'GR');
        try {
            $orden = MercadoPagoService::crearOrden($plan, $referencia, $registro->email, (string) ($registro->datos['nombre'] ?? ''), $origen);
        } catch (\Throwable $e) {
            Log::error('[MercadoPago] No se pudo crear la orden del registro: ' . $e->getMessage());
            return response()->json(['message' => 'No se pudo iniciar el pago con Mercado Pago. ' . $e->getMessage()], 502);
        }

        if (empty($orden['checkout_url']) || empty($orden['id'])) {
            return response()->json(['message' => 'Mercado Pago no devolvió el enlace de pago.'], 502);
        }

        Cache::put('mp_orden_' . $referencia, $orden['id'], now()->addDays(3));

        return response()->json([
            'checkout_url' => $orden['checkout_url'],
            'orden_id' => $orden['id'],
            'referencia' => $referencia,
            'plan' => $plan,
        ]);
    }

    /**
     * POST /api/registro/pago/confirmar — consulta la orden en Mercado Pago y, si está pagada,
     * crea la cuenta del cliente, aplica el pago y devuelve la sesión iniciada.
     */
    public function confirmarRegistro(Request $request)
    {
        $request->validate([
            'registro_token' => 'required|string|max:100',
            'orden_id' => 'nullable|string|max:80',
            'external_reference' => 'nullable|string|max:64',
        ]);

        $registro = RegistroPendiente::where('token_hash', RegistroPendiente::hashToken($request->registro_token))->first();
        if (!$registro) {
            return response()->json(['message' => 'Tu registro venció. Llena el formulario de nuevo.', 'registro_invalido' => true], 410);
        }

        $ordenId = $request->orden_id
            ?: ($request->external_reference ? Cache::get('mp_orden_' . $request->external_reference) : null);
        if (!$ordenId) {
            return response()->json(['message' => 'No se encontró la orden de pago.'], 404);
        }

        try {
            $orden = MercadoPagoService::obtenerOrden($ordenId);
        } catch (\Throwable $e) {
            Log::error('[MercadoPago] Error consultando la orden del registro: ' . $e->getMessage());
            return response()->json(['message' => 'No se pudo comunicar con Mercado Pago. Intenta de nuevo en unos segundos.'], 502);
        }
        if (!$orden) {
            return response()->json(['message' => 'Mercado Pago no encontró esa orden.'], 404);
        }

        $datos = MercadoPagoService::leerReferencia($orden['external_reference'] ?? null);
        if (!$datos || $datos['tipo'] !== 'GR' || $datos['id'] !== $registro->id) {
            return response()->json(['message' => 'El pago no corresponde a este registro.'], 403);
        }

        $estado = MercadoPagoService::estadoLocal($orden);
        if ($estado === null) {
            return response()->json(['message' => 'El pago no se completó en Mercado Pago. Tu cuenta aún no se ha creado; elige tu plan e inténtalo de nuevo.'], 409);
        }
        if ($estado === 'rechazado') {
            return response()->json(['message' => 'Mercado Pago rechazó el pago' . (!empty($orden['status_detail']) ? ' (' . $orden['status_detail'] . ')' : '') . '. Tu cuenta aún no se ha creado; intenta de nuevo.'], 400);
        }
        if ($estado === 'pendiente') {
            return response()->json(['message' => 'Tu pago está en proceso en Mercado Pago. Tu cuenta se creará cuando el pago sea aprobado; vuelve a verificarlo en unos minutos.', 'pago_en_proceso' => true], 202);
        }

        // Pago aprobado: crear la cuenta (una sola vez) y aplicar el pago, todo o nada
        try {
            $resultado = DB::transaction(function () use ($registro, $orden, $datos) {
            $registro = RegistroPendiente::whereKey($registro->id)->lockForUpdate()->first();
            $nueva = false;

            if ($registro->user_id) {
                $user = User::find($registro->user_id);
            } else {
                if (User::where('email', $registro->email)->exists()) {
                    return ['error' => 'Ya existe una cuenta con ese correo. Inicia sesión.'];
                }
                $user = CuentaClienteService::crearDesdeRegistro($registro);
                $nueva = true;
            }

            $user->load('cliente');
            $aplicado = $this->aplicar($orden, ['plan' => $datos['plan'], 'cliente_id' => $user->cliente->id], 'completado');
            if (isset($aplicado['error'])) {
                throw new \RuntimeException($aplicado['error']);
            }

            return ['user' => $user, 'transaccion' => $aplicado['transaccion'], 'nueva' => $nueva];
            });
        } catch (\RuntimeException $e) {
            Log::warning('[MercadoPago] No se pudo completar el registro pagado: ' . $e->getMessage());
            return response()->json(['message' => $e->getMessage()], 422);
        }

        if (isset($resultado['error'])) {
            return response()->json(['message' => $resultado['error']], 409);
        }

        $user = $resultado['user']->fresh()->load('cliente');
        if ($resultado['nueva']) {
            CuentaClienteService::avisarCuentaCreada($user);
        }

        return response()->json([
            'message' => '¡Pago aprobado! Tu cuenta fue creada y tu membresía está activa.',
            'access_token' => $user->createToken('auth_token')->plainTextToken,
            'token_type' => 'Bearer',
            'user' => $user,
            'membresia_activa' => true,
            'transaccion' => $this->formato($resultado['transaccion']),
        ]);
    }

    /**
     * Registra (o actualiza) la transacción local y, si quedó pagada por primera vez,
     * extiende la membresía. Es idempotente: el mismo pago nunca suma meses dos veces.
     */
    private function aplicar(array $orden, array $datos, string $estado): array
    {
        $plan = $datos['plan'];
        $referencia = $orden['external_reference'];
        $monto = (float) ($orden['total_amount'] ?? 0);
        $moneda = $orden['currency'] ?? 'COP';

        if (abs($monto - $plan['precio']) > 0.01 || $moneda !== 'COP') {
            Log::warning("[MercadoPago] Monto o moneda no coinciden para {$referencia}: {$monto} {$moneda}");
            return ['error' => 'El monto de la orden no coincide con el precio del plan.'];
        }

        $metodo = 'mercadopago_' . strtolower(preg_replace('/[^A-Za-z0-9]+/', '', MercadoPagoService::medioDePago($orden)) ?: 'pago');

        $resultado = DB::transaction(function () use ($orden, $datos, $plan, $estado, $referencia, $metodo) {
            $cliente = Cliente::whereKey($datos['cliente_id'])->lockForUpdate()->first();
            if (!$cliente) {
                return ['error' => 'El cliente del pago no existe.'];
            }

            $transaccion = Transaccion::where('pasarela_referencia', $referencia)->lockForUpdate()->first();
            $estadoAnterior = $transaccion?->estado;

            if ($estadoAnterior === 'completado') {
                return ['transaccion' => $transaccion, 'nuevo' => false]; // ya aplicada antes
            }

            if (!$transaccion) {
                $transaccion = new Transaccion();
                $transaccion->cliente_id = $cliente->id;
                $transaccion->concepto = 'Renovación: ' . $plan['nombre'];
                $transaccion->monto = $plan['precio'];
                $transaccion->pasarela_referencia = $referencia;
            }
            $transaccion->metodo_pago = $metodo;
            $transaccion->estado = $estado;
            $transaccion->pasarela_id = $orden['id'] ?? null;
            $transaccion->save();

            if ($estado === 'completado') {
                $base = ($cliente->vencimiento_membresia && $cliente->vencimiento_membresia->isFuture())
                    ? $cliente->vencimiento_membresia->copy()
                    : Carbon::now();
                $cliente->vencimiento_membresia = $base->addMonths($plan['meses']);
                // El plan pagado define los beneficios del cliente
                \App\Services\PlanMembresia::asignar($cliente, $plan['codigo']);
                $cliente->save();
            }

            return ['transaccion' => $transaccion, 'nuevo' => $estadoAnterior !== $estado];
        });

        if (isset($resultado['transaccion']) && $resultado['nuevo']) {
            $t = $resultado['transaccion'];
            Log::info("[AUDITORÍA] Pago Mercado Pago {$t->estado}: ref {$t->pasarela_referencia} | Orden {$t->pasarela_id} | Cliente {$t->cliente_id} | Monto {$t->monto}");

            if (in_array($t->estado, ['completado', 'pendiente'], true)) {
                $user = $t->cliente?->user;
                $nombre = $user ? trim($user->nombre . ' ' . $user->apellido) : 'Cliente';
                try {
                    \App\Services\EventosTiempoReal::emitir(
                        $t->estado === 'completado' ? 'pago_completado' : 'pago_pendiente',
                        $t->estado === 'completado' ? 'Nuevo pago recibido' : 'Pago en proceso (Mercado Pago)',
                        "{$nombre} · {$plan['nombre']} · $" . number_format((float) $t->monto, 0, ',', '.') . ' (Mercado Pago)',
                        ['transaccion_id' => $t->id]
                    );
                } catch (\Throwable $e) {
                    Log::warning('[MercadoPago] No se pudo emitir el aviso en tiempo real: ' . $e->getMessage());
                }
            }
        }

        return $resultado;
    }

    private function formato(Transaccion $t): array
    {
        return [
            'id' => $t->id,
            'concepto' => $t->concepto,
            'monto' => (float) $t->monto,
            'metodo_pago' => $t->metodo_pago,
            'estado' => $t->estado,
            'referencia' => $t->pasarela_referencia,
            'pasarela_id' => $t->pasarela_id,
            'fecha' => ($t->created_at ?? now())->toIso8601String(),
        ];
    }
}
