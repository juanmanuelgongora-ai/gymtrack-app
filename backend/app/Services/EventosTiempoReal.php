<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Envía avisos en tiempo real a los paneles a través del microservicio de chat (Socket.IO).
 * Laravel hace un POST interno a /api/eventos y el microservicio lo emite a la sala indicada
 * (por defecto "admins", a la que solo entran administradores con token válido).
 * Si el microservicio no está disponible, el aviso se pierde sin afectar la petición original.
 */
class EventosTiempoReal
{
    public static function emitir(string $tipo, string $titulo, string $mensaje, array $datos = [], string $sala = 'admins'): void
    {
        $url = rtrim((string) config('services.microservicios.chat'), '/');
        if ($url === '') {
            return;
        }

        try {
            Http::connectTimeout(1)->timeout(2)
                ->withHeaders(['X-Internal-Key' => (string) config('services.microservicios.eventos_key')])
                ->post($url . '/api/eventos', [
                    'tipo' => $tipo,
                    'titulo' => $titulo,
                    'mensaje' => $mensaje,
                    'datos' => $datos,
                    'sala' => $sala,
                ]);
        } catch (\Throwable $e) {
            Log::warning('[Tiempo real] No se pudo emitir el evento ' . $tipo . ': ' . $e->getMessage());
        }
    }
}
