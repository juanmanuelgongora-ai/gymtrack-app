<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/**
 * Pasarela de pagos Mercado Pago (Checkout Pro, API de Orders).
 *
 * Con las "credenciales de prueba" de tu aplicación los pagos son de prueba: no se mueve dinero real
 * y se paga con las tarjetas de prueba de Mercado Pago (sin iniciar sesión, en ventana de incógnito).
 * Documentación: https://www.mercadopago.com.co/developers/es/docs/checkout-pro-orders/create-order
 */
class MercadoPagoService
{
    public const API = 'https://api.mercadopago.com';

    /** Catálogo oficial de planes (precio, meses y beneficios): ver PlanMembresia. */
    public const PLANES = PlanMembresia::PLANES;

    public static function configurado(): bool
    {
        return filled(config('services.mercadopago.access_token'));
    }

    /** Busca un plan por su código (MENSUAL) o por su nombre visible (Plan Mensual). */
    public static function plan(?string $codigoONombre): ?array
    {
        return PlanMembresia::plan($codigoONombre);
    }

    /**
     * Referencia externa del pago (máx. 64 caracteres: letras, números, - y _).
     * <PREFIJO>-<PLAN>-<id sin guiones>-<AñoMesDíaHoraMinSeg>
     *   GT = renovación de un cliente existente (id = cliente)
     *   GR = registro nuevo pendiente de pago (id = registro pendiente)
     */
    public static function crearReferencia(string $codigoPlan, string $id, string $prefijo = 'GT'): string
    {
        return $prefijo . '-' . $codigoPlan . '-' . str_replace('-', '', $id) . '-' . now()->format('YmdHis');
    }

    /** @return array{tipo: string, plan: array, id: string, cliente_id: ?string}|null */
    public static function leerReferencia(?string $referencia): ?array
    {
        if (!$referencia || !preg_match('/^(GT|GR)-([A-Z]+)-([0-9a-fA-F]{32})-\d{14}$/', $referencia, $m)) {
            return null;
        }
        $plan = self::plan($m[2]);
        if (!$plan) {
            return null;
        }
        $h = strtolower($m[3]);
        $uuid = substr($h, 0, 8) . '-' . substr($h, 8, 4) . '-' . substr($h, 12, 4) . '-' . substr($h, 16, 4) . '-' . substr($h, 20);
        return [
            'tipo' => $m[1],
            'plan' => $plan,
            'id' => $uuid,
            'cliente_id' => $m[1] === 'GT' ? $uuid : null,
        ];
    }

    private static function http()
    {
        return Http::timeout(20)
            ->acceptJson()
            ->withToken(config('services.mercadopago.access_token'));
    }

    /**
     * Crea la orden de Checkout Pro. Devuelve la respuesta de Mercado Pago (id, checkout_url, ...).
     * @throws \RuntimeException con el mensaje de Mercado Pago si falla
     */
    public static function crearOrden(array $plan, string $referencia, string $email, string $nombre, string $origen): array
    {
        $monto = (string) $plan['precio'];

        // En pruebas, comprador y vendedor deben ser cuentas de prueba: si se configura el correo del
        // comprador de prueba, se usa ese en vez del correo real del cliente (evita el error
        // "Una de las partes con la que intentas hacer el pago es de prueba").
        $correoPrueba = config('services.mercadopago.test_payer_email');
        if (filled($correoPrueba)) {
            $email = $correoPrueba;
        }

        $cuerpo = [
            'type' => 'online',
            'processing_mode' => 'manual',
            'total_amount' => $monto,
            'external_reference' => $referencia,
            'description' => 'GymTrack - ' . $plan['nombre'],
            'payer' => ['email' => $email, 'first_name' => $nombre],
            'items' => [[
                'title' => 'Membresía GymTrack - ' . $plan['nombre'],
                'unit_price' => $monto,
                'quantity' => 1,
            ]],
            'config' => [
                'online' => [
                    'success_url' => $origen . '/?pago=mp&resultado=aprobado',
                    'pending_url' => $origen . '/?pago=mp&resultado=pendiente',
                    'failure_url' => $origen . '/?pago=mp&resultado=fallido',
                    'auto_return' => 'all',
                ],
            ],
        ];

        $respuesta = self::http()
            ->withHeaders(['X-Idempotency-Key' => (string) Str::uuid()])
            ->post(self::API . '/v1/orders', $cuerpo);

        // Algunas cuentas no aceptan el regreso automático a direcciones http://localhost:
        // en ese caso se crea sin auto_return (el comprador vuelve con el botón "Volver al sitio").
        if ($respuesta->status() === 400 && str_contains(strtolower($respuesta->body()), 'url')) {
            unset($cuerpo['config']['online']['auto_return']);
            $respuesta = self::http()
                ->withHeaders(['X-Idempotency-Key' => (string) Str::uuid()])
                ->post(self::API . '/v1/orders', $cuerpo);
        }

        if (!$respuesta->successful()) {
            $mensaje = $respuesta->json('message') ?? $respuesta->json('errors.0.message') ?? $respuesta->body();
            throw new \RuntimeException('Mercado Pago respondió ' . $respuesta->status() . ': ' . Str::limit((string) $mensaje, 300));
        }

        return $respuesta->json();
    }

    /** Consulta la orden directamente en Mercado Pago (la fuente de verdad del pago). */
    public static function obtenerOrden(string $ordenId): ?array
    {
        $respuesta = self::http()->get(self::API . '/v1/orders/' . urlencode($ordenId));
        return $respuesta->successful() ? $respuesta->json() : null;
    }

    /**
     * Estado de la orden → estado local, o null si aún no se ha pagado (el comprador no terminó).
     * processed = pagada · action_required/processing = en proceso · failed/canceled/expired = rechazada
     */
    public static function estadoLocal(array $orden): ?string
    {
        return match ($orden['status'] ?? '') {
            'processed' => 'completado',
            'action_required', 'processing' => 'pendiente',
            'failed', 'canceled', 'expired' => 'rechazado',
            default => null, // created: todavía sin pago
        };
    }

    /** Medio de pago usado (credit_card, debit_card, pse...) según la primera transacción de la orden. */
    public static function medioDePago(array $orden): string
    {
        $pago = $orden['transactions']['payments'][0] ?? [];
        return $pago['payment_method']['type'] ?? $pago['payment_method']['id'] ?? 'pago';
    }
}
