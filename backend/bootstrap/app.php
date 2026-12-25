<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__ . '/../routes/web.php',
        api: __DIR__ . '/../routes/api.php',
        commands: __DIR__ . '/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        // La app usa tokens Bearer de Sanctum (no cookies de sesión).
        // Se quitó statefulApi(): con él, las peticiones del navegador desde
        // un dominio "stateful" (p. ej. localhost:8080 en Docker) exigían token CSRF
        // y el login respondía 419.
        $middleware->redirectGuestsTo(fn ($request) => $request->is('api/*') ? null : '/');
        $middleware->alias([
            'role' => \App\Http\Middleware\EnsureRole::class,
            'plan' => \App\Http\Middleware\EnsurePlanBenefit::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Las rutas /api siempre responden JSON. Sin esto, una petición sin token y sin
        // cabecera "Accept: application/json" intentaba redirigir a la ruta "login"
        // (que no existe) y devolvía un error 500 en lugar de 401.
        $exceptions->shouldRenderJsonWhen(fn ($request, $e) => $request->is('api/*') || $request->expectsJson());
    })->create();
