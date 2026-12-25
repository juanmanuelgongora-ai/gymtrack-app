<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\API\AuthController;
use App\Http\Controllers\API\MetricaController;
use App\Http\Controllers\API\HitoController;
use App\Http\Controllers\API\RutinaController;
use App\Http\Controllers\API\EjercicioController;
use App\Http\Controllers\API\EntrenamientoController;
use App\Http\Controllers\API\AnaliticasController;

use App\Http\Controllers\API\LogroController;
use App\Http\Controllers\API\AdminUserController;
use App\Http\Controllers\API\AdminEntrenadorController;
use App\Http\Controllers\API\TransaccionController;
use App\Http\Controllers\API\AdminAnaliticasController;
use App\Http\Controllers\API\ClaseController;
use App\Http\Controllers\API\EntrenadorCertificadoController;
use App\Http\Controllers\API\IaController;
use App\Http\Controllers\API\PlanAlimentacionController;
use App\Http\Controllers\API\EntrenadorController;
use App\Http\Controllers\API\ProfileController;
use App\Http\Controllers\API\PagoController;
use App\Http\Controllers\API\MercadoPagoController;
use App\Http\Controllers\API\AguaController;
use App\Http\Controllers\API\ValoracionController;
use App\Http\Controllers\API\RutinaEntrenadorController;

Route::post('/register', [AuthController::class, 'register']);

// Catálogo público de planes con sus beneficios (pasarela de pagos)
Route::get('/planes', [PagoController::class, 'planes']);
Route::post('/login', [AuthController::class, 'login']);

// Pago del plan de un registro nuevo (sin sesión: el navegador presenta el token del registro pendiente).
// La cuenta del cliente se crea únicamente cuando Mercado Pago aprueba el pago.
Route::middleware('throttle:30,1')->group(function () {
    Route::post('/registro/pago/iniciar', [MercadoPagoController::class, 'iniciarRegistro']);
    Route::post('/registro/pago/confirmar', [MercadoPagoController::class, 'confirmarRegistro']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::get('/user', function (Request $request) {
        $user = $request->user();
        return $user->rol === 'entrenador' ? $user->load('entrenador') : $user->load('cliente');
    });

    // Perfil completo: usuario + datos de cliente/entrenador (todos los roles)
    Route::get('/me/perfil', [ProfileController::class, 'show']);
    Route::put('/me/perfil', [ProfileController::class, 'update']);
    Route::post('/me/perfil/foto', [ProfileController::class, 'updatePhoto']);

    // Clases: listado según rol (los permisos finos están en el controlador)
    Route::get('/clases', [ClaseController::class, 'index']);
    Route::get('/clases/{id}', [ClaseController::class, 'show']);
    Route::patch('/clases/{id}/status', [ClaseController::class, 'updateStatus'])->middleware('role:admin,entrenador');

    // Ejercicios (catálogo)
    Route::get('/ejercicios', [EjercicioController::class, 'index']);

    // =========================================================
    // CLIENTE
    // =========================================================
    Route::middleware('role:cliente')->group(function () {
        // --- IA Fitness Assistant (GT-61) ---
        Route::get('/ia/chat', [IaController::class, 'getHistory']);
        Route::post('/ia/chat', [IaController::class, 'sendMessage']);
        Route::delete('/ia/chat/clear', [IaController::class, 'clearHistory']);
        Route::post('/ia/mejorar-alimentacion', [IaController::class, 'mejorarAlimentacion']);

        // --- Planes de Alimentación IA ---
        Route::get('/alimentacion', [PlanAlimentacionController::class, 'getActivePlan']);
        Route::post('/alimentacion/generar', [PlanAlimentacionController::class, 'generarPlan']);
        Route::put('/alimentacion', [PlanAlimentacionController::class, 'updatePlan']);

        // --- Agua consumida (tarjeta "Nutrición de Hoy") ---
        Route::get('/agua', [AguaController::class, 'index']);
        Route::post('/agua', [AguaController::class, 'sumar']);
        Route::put('/agua', [AguaController::class, 'actualizar']);

        // Logros
        Route::get('/logros', [LogroController::class, 'index']);
        Route::get('/logros/recientes', [LogroController::class, 'recentlyUnlocked']);

        // Métricas corporales
        Route::get('/metricas', [MetricaController::class, 'index']);
        Route::get('/metricas/latest', [MetricaController::class, 'latest']);
        Route::post('/metricas', [MetricaController::class, 'store']);

        // Hitos físicos
        Route::get('/hitos', [HitoController::class, 'index']);
        Route::post('/hitos', [HitoController::class, 'store']);
        Route::put('/hitos/{id}', [HitoController::class, 'update']);
        Route::get('/hitos/{id}/historial', [HitoController::class, 'historial']);
        Route::delete('/hitos/{id}', [HitoController::class, 'destroy']);

        // Rutinas IA
        Route::post('/rutinas/generar', [RutinaController::class, 'generarRutinaInicial']);
        Route::get('/rutinas/latest', [RutinaController::class, 'getLatestRoutine']);
        Route::post('/rutinas/sync-progress', [RutinaController::class, 'syncProgress']);
        Route::get('/rutinas/{rutinaId}/progress', [RutinaController::class, 'getProgress']);
        Route::put('/rutinas/custom', [RutinaController::class, 'guardarRutinaPersonalizada']);

        // Entrenamientos (sesiones reales)
        Route::post('/entrenamientos/registrar', [EntrenamientoController::class, 'registrar']);
        Route::get('/entrenamientos/stats', [EntrenamientoController::class, 'stats']);

        // Analíticas (GT-54/55): estadísticas avanzadas, desde el Plan Trimestral
        Route::middleware('plan:estadisticas_avanzadas')->group(function () {
            Route::get('/analiticas/ejercicios', [AnaliticasController::class, 'getEjerciciosConProgreso']);
            Route::get('/analiticas/historial', [AnaliticasController::class, 'getHistorialEjercicio']);
        });

        // Ejercicios favoritos
        Route::post('/ejercicios/{ejercicio}/toggle-favorito', [EjercicioController::class, 'toggleFavorito']);

        // Membresía
        Route::post('/membresia/renovar', [PagoController::class, 'renovarMembresia']);
        Route::get('/membresia/historial', [PagoController::class, 'historial']);
        Route::get('/membresia/beneficios', [PagoController::class, 'beneficios']);

        // Pasarela de pagos Mercado Pago (Checkout Pro)
        Route::post('/pagos/mercadopago/iniciar', [MercadoPagoController::class, 'iniciar']);
        Route::post('/pagos/mercadopago/confirmar', [MercadoPagoController::class, 'confirmar']);

        // Reservas de clases
        Route::post('/clases/{id}/reservar', [ClaseController::class, 'reservar']);
        Route::delete('/clases/{id}/reservar', [ClaseController::class, 'cancelarReserva']);

        // Valoración de entrenadores (de las clases reservadas)
        Route::get('/valoraciones/entrenadores', [ValoracionController::class, 'entrenadoresParaValorar']);
        Route::post('/valoraciones/entrenadores/{id}', [ValoracionController::class, 'valorar']);
    });

    // =========================================================
    // ENTRENADOR
    // =========================================================
    Route::middleware('role:entrenador')->group(function () {
        Route::get('/entrenador/certificados', [EntrenadorCertificadoController::class, 'index']);
        Route::post('/entrenador/certificados', [EntrenadorCertificadoController::class, 'store']);
        Route::delete('/entrenador/certificados/{id}', [EntrenadorCertificadoController::class, 'destroy']);
        Route::get('/entrenador/certificados/{id}/download', [EntrenadorCertificadoController::class, 'download']);

        Route::get('/entrenador/dashboard', [EntrenadorController::class, 'dashboard']);
        Route::get('/entrenador/clientes', [EntrenadorController::class, 'clientes']);
        Route::put('/entrenador/clientes/{id}/health', [EntrenadorController::class, 'updateHealth']);
        Route::get('/entrenador/clientes/{id}/alimentacion', [EntrenadorController::class, 'alimentacionCliente']);
        Route::post('/entrenador/invitar', [EntrenadorController::class, 'invitar']);
        Route::get('/entrenador/estadisticas', [EntrenadorController::class, 'estadisticas']);

        // Revisión de la rutina IA del cliente
        Route::get('/entrenador/clientes/{id}/rutina', [RutinaEntrenadorController::class, 'show']);
        Route::put('/entrenador/clientes/{id}/rutina', [RutinaEntrenadorController::class, 'update']);
    });

    // =========================================================
    // ADMINISTRADOR
    // =========================================================
    Route::middleware('role:admin')->group(function () {
        // Usuarios
        Route::get('/admin/users', [AdminUserController::class, 'index']);
        Route::post('/admin/users', [AdminUserController::class, 'store']);
        Route::put('/admin/users/{id}', [AdminUserController::class, 'update']);
        Route::patch('/admin/users/{id}/toggle-status', [AdminUserController::class, 'toggleStatus']);

        // Solicitudes de entrenadores
        Route::get('/admin/entrenadores/pendientes', [AdminEntrenadorController::class, 'getPending']);
        Route::post('/admin/entrenadores/{id}/aprobar', [AdminEntrenadorController::class, 'approve']);
        Route::post('/admin/entrenadores/{id}/rechazar', [AdminEntrenadorController::class, 'reject']);
        Route::get('/admin/entrenadores/{id}/certificado', [AdminEntrenadorController::class, 'downloadCertificado']);

        // Transacciones (GT-59)
        Route::get('/admin/transacciones', [TransaccionController::class, 'index']);
        Route::get('/transacciones', [TransaccionController::class, 'index']);
        Route::put('/transacciones/{id}/aprobar', [TransaccionController::class, 'aprobar']);
        Route::put('/transacciones/{id}/rechazar', [TransaccionController::class, 'rechazar']);

        // Analíticas (GT-60)
        Route::get('/admin/estadisticas', [AdminAnaliticasController::class, 'index']);

        // Gestión de clases
        Route::post('/clases', [ClaseController::class, 'store']);
        Route::delete('/clases/{id}', [ClaseController::class, 'destroy']);
    });

    // Editar clase: admin o el entrenador dueño (se valida en el controlador)
    Route::match(['put', 'patch'], '/clases/{id}', [ClaseController::class, 'update'])->middleware('role:admin,entrenador');
});
