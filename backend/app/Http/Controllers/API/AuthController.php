<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Cliente;
use App\Models\Entrenador;
use App\Models\EntrenadorCertificado;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Illuminate\Support\Facades\Http;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $request->validate([
            'nombre' => 'required|string|max:100',
            'apellido' => 'required|string|max:100',
            'email' => 'required|string|email|max:150|unique:users',
            'password' => 'required|string|min:6',
            // Por seguridad, el registro público NO permite crear administradores
            'rol' => 'nullable|in:entrenador,cliente',
        ]);

        // CLIENTE: la cuenta NO se crea todavía. Se guarda un registro pendiente y la cuenta
        // (usuario + perfil) se crea solo cuando la pasarela aprueba el pago del plan.
        if (($request->rol ?? 'cliente') === 'cliente') {
            return $this->registrarClientePendiente($request);
        }

        $user = User::create([
            'nombre' => $request->nombre,
            'apellido' => $request->apellido,
            'email' => $request->email,
            'password_hash' => Hash::make($request->password),
            'rol' => $request->rol ?? 'cliente',
            'activo' => ($request->rol === 'entrenador') ? false : true,
        ]);

        if ($user->rol === 'cliente') {
            // Receive birth date directly
            $fechaNacimiento = $request->fecha_nacimiento;

            // Calculate basic IMC if peso and estatura are present
            $imc = null;
            if ($request->filled('peso_kg') && $request->filled('altura_cm')) {
                $alturaMetros = $request->altura_cm / 100;
                if ($alturaMetros > 0) {
                    $imc = round($request->peso_kg / ($alturaMetros * $alturaMetros), 2);
                }
            }

            $nivelActividad = 'Principiante';
            if (in_array($request->frecuencia, ['3-4 veces'])) {
                $nivelActividad = 'Intermedio';
            } elseif (in_array($request->frecuencia, ['5 o más'])) {
                $nivelActividad = 'Avanzado';
            }

            Cliente::create([
                'user_id' => $user->id,
                'fecha_nacimiento' => $fechaNacimiento,
                'genero' => $request->genero,
                'peso_kg' => $request->peso_kg,
                'altura_cm' => $request->altura_cm,
                'imc' => $imc,
                'objetivo_principal' => $request->objetivo_principal,
                'nivel_actividad' => $nivelActividad,
                'condicion_medica' => $request->condicion_medica,
                // Sin membresía hasta que el cliente pague su plan en la pasarela de pagos
                'vencimiento_membresia' => null,
                'activo' => true
            ]);
        } else if ($user->rol === 'entrenador') {
            $certificadoPath = null;
            if ($request->hasFile('certificacion_archivo')) {
                $file = $request->file('certificacion_archivo');
                $filename = time() . '_' . $file->getClientOriginalName();
                $certificadoPath = $file->storeAs('certificados', $filename, 'public');
            }

            $entrenador = Entrenador::create([
                'user_id' => $user->id,
                'especialidad' => $request->especialidad,
                'experiencia_anios' => $request->experiencia,
                'certificacion' => $request->certificacion,
                'certificado_path' => $certificadoPath,
                'horarios' => is_string($request->horarios) ? json_decode($request->horarios, true) : $request->horarios,
                'tipos_entrenamiento' => is_string($request->tipos_entrenamiento) ? json_decode($request->tipos_entrenamiento, true) : $request->tipos_entrenamiento,
                'capacidad_maxima' => $request->capacidad_maxima,
                'objetivos_profesionales' => $request->objetivos,
                'estado' => 'pendiente',
                'fecha_nacimiento' => $request->fecha_nacimiento,
                'genero' => $request->genero,
                'contacto' => $request->contacto,
                'direccion' => $request->direccion,
                'emergencia' => $request->emergencia
            ]);

            if ($certificadoPath) {
                EntrenadorCertificado::create([
                    'entrenador_id' => $entrenador->id,
                    'titulo' => $request->certificacion ?? 'Certificado inicial',
                    'path' => $certificadoPath,
                    'emisor' => 'Pendiente', // Could be added to registration form later
                    'fecha_obtencion' => now()
                ]);
            }
        }

        // Llamar al microservicio de notificaciones (Registro Público)
        try {
            \Illuminate\Support\Facades\Http::timeout(5)->post(rtrim(config('services.microservicios.notificaciones'), '/') . '/api/notificar-registro', [
                'email' => $user->email,
                'nombre' => $user->nombre,
                'rol' => $user->rol
            ]);
        } catch (\Exception $e) {
            \Log::error("Error llamando al microservicio de notificaciones: " . $e->getMessage());
        }

        // Aviso en tiempo real al panel del administrador
        if ($user->rol === 'entrenador') {
            \App\Services\EventosTiempoReal::emitir(
                'solicitud_entrenador',
                'Nueva solicitud de entrenador',
                trim($user->nombre . ' ' . $user->apellido) . ' quiere unirse al equipo' . ($request->especialidad ? " ({$request->especialidad})" : '') . '.',
                ['user_id' => $user->id]
            );
        } else {
            \App\Services\EventosTiempoReal::emitir(
                'nuevo_cliente',
                'Nuevo cliente registrado',
                trim($user->nombre . ' ' . $user->apellido) . ' creó su cuenta.',
                ['user_id' => $user->id]
            );
        }

        if ($user->rol === 'cliente') {
            $user->load('cliente');
        } elseif ($user->rol === 'entrenador') {
            $user->load('entrenador');
        }
        // El entrenador queda pendiente de aprobación: no se le entrega token hasta que el admin lo apruebe
        $token = $user->activo ? $user->createToken('auth_token')->plainTextToken : null;

        return response()->json([
            'access_token' => $token,
            'token_type' => 'Bearer',
            'user' => $user,
            'pendiente_aprobacion' => !$user->activo,
            'membresia_activa' => false,
        ], 201);
    }

    /**
     * Guarda el formulario del cliente como registro pendiente de pago y devuelve un token
     * para que el navegador pueda pagar el plan. Si el cliente vuelve al formulario y lo envía
     * de nuevo, el registro anterior del mismo correo se reemplaza.
     */
    private function registrarClientePendiente(Request $request)
    {
        // Limpieza: registros vencidos que nunca se pagaron
        \App\Models\RegistroPendiente::whereNull('user_id')->where('expira_en', '<', now())->delete();
        \App\Models\RegistroPendiente::whereNull('user_id')->where('email', $request->email)->delete();

        $token = \Illuminate\Support\Str::random(48);
        $registro = \App\Models\RegistroPendiente::create([
            'email' => $request->email,
            'token_hash' => \App\Models\RegistroPendiente::hashToken($token),
            'datos' => \App\Services\CuentaClienteService::datosDesdeFormulario($request->only([
                'nombre', 'apellido', 'email', 'password', 'fecha_nacimiento', 'genero', 'peso_kg',
                'altura_cm', 'objetivo_principal', 'frecuencia', 'condicion_medica',
            ])),
            'expira_en' => now()->addDays(2),
        ]);

        return response()->json([
            'registro_pendiente' => true,
            'registro_token' => $token,
            'nombre' => $request->nombre,
            'email' => $request->email,
            'expira_en' => $registro->expira_en,
            'message' => 'Elige tu plan y completa el pago para crear tu cuenta.',
        ], 201);
    }

    public function login(Request $request)
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required'
        ]);

        $user = User::where('email', $request->email)->first();

        if (!$user || !Hash::check($request->password, $user->password_hash)) {
            throw ValidationException::withMessages([
                'email' => ['Las credenciales proporcionadas son incorrectas.'],
            ]);
        }

        // Verificamos si el usuario no ha sido aprobado (inactivo), 
        // pero permitimos que los administradores entren siempre
        if (!$user->activo && $user->rol === 'entrenador' && $user->entrenador?->estado === 'rechazado') {
            $motivo = $user->entrenador->motivo_rechazo ? ' Motivo: ' . $user->entrenador->motivo_rechazo : '';
            throw ValidationException::withMessages([
                'email' => ['Tu solicitud como entrenador fue rechazada.' . $motivo],
            ]);
        }

        if (!$user->activo && $user->rol !== 'admin') {
            throw ValidationException::withMessages([
                'email' => ['Tu cuenta no está activa. Si eres entrenador, espera a que el administrador apruebe tu solicitud.'],
            ]);
        }

        if ($user->rol === 'cliente') {
            $user->load('cliente');
            $vence = $user->cliente?->vencimiento_membresia;
            $user->membresia_activa = $vence ? $vence->isFuture() : false;
        } elseif ($user->rol === 'entrenador') {
            $user->load('entrenador');
        }
        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'access_token' => $token,
            'token_type' => 'Bearer',
            'user' => $user,
            'membresia_activa' => $user->rol === 'cliente' ? (bool) $user->membresia_activa : true
        ]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'message' => 'Sesión cerrada exitosamente.'
        ]);
    }
}
