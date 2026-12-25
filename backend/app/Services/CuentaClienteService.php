<?php

namespace App\Services;

use App\Models\Cliente;
use App\Models\RegistroPendiente;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Crea la cuenta real de un cliente (users + clientes) a partir de su registro pendiente.
 * Se llama únicamente cuando la pasarela de pagos aprobó el pago del plan.
 */
class CuentaClienteService
{
    /** Datos del formulario que se guardan en el registro pendiente. */
    public static function datosDesdeFormulario(array $f): array
    {
        $imc = null;
        if (!empty($f['peso_kg']) && !empty($f['altura_cm']) && (float) $f['altura_cm'] > 0) {
            $m = (float) $f['altura_cm'] / 100;
            $imc = round((float) $f['peso_kg'] / ($m * $m), 2);
        }

        $nivel = 'Principiante';
        if (($f['frecuencia'] ?? null) === '3-4 veces') {
            $nivel = 'Intermedio';
        } elseif (($f['frecuencia'] ?? null) === '5 o más') {
            $nivel = 'Avanzado';
        }

        return [
            'nombre' => $f['nombre'],
            'apellido' => $f['apellido'],
            'email' => $f['email'],
            'password_hash' => \Illuminate\Support\Facades\Hash::make($f['password']),
            'cliente' => [
                'fecha_nacimiento' => $f['fecha_nacimiento'] ?? null,
                'genero' => $f['genero'] ?? null,
                'peso_kg' => $f['peso_kg'] ?? null,
                'altura_cm' => $f['altura_cm'] ?? null,
                'imc' => $imc,
                'objetivo_principal' => $f['objetivo_principal'] ?? null,
                'nivel_actividad' => $nivel,
                'condicion_medica' => $f['condicion_medica'] ?? null,
            ],
        ];
    }

    /**
     * Crea el usuario y su perfil de cliente (sin membresía: la suma el pago aprobado).
     * Debe llamarse dentro de una transacción de base de datos.
     */
    public static function crearDesdeRegistro(RegistroPendiente $registro): User
    {
        $d = $registro->datos;

        $user = User::create([
            'nombre' => $d['nombre'],
            'apellido' => $d['apellido'],
            'email' => $d['email'],
            'password_hash' => $d['password_hash'], // ya viene cifrada con bcrypt
            'rol' => 'cliente',
            'activo' => true,
        ]);

        Cliente::create(array_merge($d['cliente'] ?? [], [
            'user_id' => $user->id,
            'vencimiento_membresia' => null,
            'activo' => true,
        ]));

        $registro->user_id = $user->id;
        $registro->save();

        return $user;
    }

    /** Avisos que antes se enviaban al registrarse: correo de bienvenida y aviso al administrador. */
    public static function avisarCuentaCreada(User $user): void
    {
        try {
            Http::timeout(5)->post(rtrim(config('services.microservicios.notificaciones'), '/') . '/api/notificar-registro', [
                'email' => $user->email,
                'nombre' => $user->nombre,
                'rol' => $user->rol,
            ]);
        } catch (\Throwable $e) {
            Log::error('Error llamando al microservicio de notificaciones: ' . $e->getMessage());
        }

        try {
            EventosTiempoReal::emitir(
                'nuevo_cliente',
                'Nuevo cliente registrado',
                trim($user->nombre . ' ' . $user->apellido) . ' creó su cuenta y pagó su plan.',
                ['user_id' => $user->id]
            );
        } catch (\Throwable $e) {
            Log::warning('No se pudo emitir el aviso de nuevo cliente: ' . $e->getMessage());
        }
    }
}
