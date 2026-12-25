<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'gemini' => [
        'key' => env('GEMINI_API_KEY'),
        // Lista separada por comas; se prueban en orden si alguno no existe.
        // (gemini-2.5-flash fue retirado para claves nuevas: devuelve 404)
        'models' => env('GEMINI_MODEL', 'gemini-3.5-flash,gemini-3.5-flash-lite,gemini-flash-latest,gemini-3.1-flash-lite,gemini-flash-lite-latest,gemini-3-flash-preview'),
    ],

    // Pasarela de pagos Mercado Pago (Checkout Pro).
    // Access Token en https://www.mercadopago.com.co/developers/panel/app → tu aplicación → Credenciales de prueba.
    // Con las credenciales de PRUEBA no se mueve dinero real.
    'mercadopago' => [
        'access_token' => env('MERCADOPAGO_ACCESS_TOKEN'),
        // Solo en pruebas: correo del usuario de prueba COMPRADOR (Tus integraciones → Cuentas de prueba)
        'test_payer_email' => env('MERCADOPAGO_TEST_PAYER_EMAIL'),
    ],

    'microservicios' => [
        'notificaciones' => env('MICROSERVICIO_NOTIFICACIONES_URL', 'http://localhost:3005'),
        // Microservicio de chat (Socket.IO): también reparte los avisos en tiempo real de los paneles
        'chat' => env('MICROSERVICIO_CHAT_URL', 'http://localhost:3006'),
        'eventos_key' => env('EVENTOS_INTERNAL_KEY', 'gymtrack-interno'),
    ],

];
