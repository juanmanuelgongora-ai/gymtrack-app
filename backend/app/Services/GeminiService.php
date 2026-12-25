<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Cliente único para la API de Google Gemini.
 * - Lee la clave desde config/env (o directamente del .env como respaldo).
 * - Prueba varios modelos en orden: si uno está saturado (503/429), retirado (404)
 *   o falla, reintenta una vez y luego pasa al siguiente.
 */
class GeminiService
{
    /**
     * Modelos por defecto (verificados en dic-2026).
     * Nota: gemini-2.5-flash ya NO está disponible para claves nuevas (devuelve 404),
     * y los modelos "flash" grandes suelen devolver 503 por alta demanda,
     * por eso se incluyen variantes "lite" como respaldo.
     */
    public const DEFAULT_MODELS = 'gemini-3.5-flash,gemini-3.5-flash-lite,gemini-flash-latest,gemini-3.1-flash-lite,gemini-flash-lite-latest,gemini-3-flash-preview';

    /** Tiempo máximo total (segundos) para todos los intentos de una petición */
    private const TIME_BUDGET = 120;

    public static function apiKey(): ?string
    {
        $key = config('services.gemini.key') ?: env('GEMINI_API_KEY');

        if (empty($key)) {
            $envPath = base_path('.env');
            if (file_exists($envPath)) {
                foreach (file($envPath) as $line) {
                    $line = trim($line);
                    if (str_starts_with($line, 'GEMINI_API_KEY=')) {
                        $key = trim(substr($line, strlen('GEMINI_API_KEY=')), " \"'");
                        break;
                    }
                }
            }
        }

        $key = is_string($key) ? trim($key, " \"'\r\n") : $key;
        return $key ?: null;
    }

    public static function models(): array
    {
        $raw = config('services.gemini.models') ?: self::DEFAULT_MODELS;
        $models = array_values(array_filter(array_map('trim', explode(',', $raw))));

        // Si en el .env se dejó una lista vieja, se añaden los modelos por defecto como respaldo
        foreach (explode(',', self::DEFAULT_MODELS) as $m) {
            if (!in_array($m, $models, true)) {
                $models[] = $m;
            }
        }
        return $models;
    }

    /**
     * Envía un cuerpo generateContent y devuelve
     * ['ok' => bool, 'text' => ?string, 'error' => ?string, 'model' => ?string].
     */
    public static function generate(array $body, int $timeout = 40): array
    {
        $apiKey = self::apiKey();
        if (!$apiKey) {
            return ['ok' => false, 'text' => null, 'error' => 'Clave de API de IA (GEMINI_API_KEY) no configurada en el servidor.', 'model' => null];
        }

        @set_time_limit(self::TIME_BUDGET + 30);
        $start = microtime(true);
        $lastError = 'No se pudo conectar con la API de IA.';
        $errores = [];

        foreach (self::models() as $model) {
            // Hasta 2 intentos por modelo si está saturado (503/429)
            for ($intento = 1; $intento <= 2; $intento++) {
                $restante = self::TIME_BUDGET - (microtime(true) - $start);
                if ($restante < 5) {
                    break 2;
                }

                try {
                    $response = Http::timeout((int) min($timeout, $restante))
                        ->connectTimeout(10)
                        ->withHeaders(['x-goog-api-key' => $apiKey])
                        ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", $body);

                    if ($response->successful()) {
                        $text = self::extractText($response->json());
                        if ($text !== null && $text !== '') {
                            return ['ok' => true, 'text' => $text, 'error' => null, 'model' => $model];
                        }
                        $reason = $response->json('promptFeedback.blockReason')
                            ?? $response->json('candidates.0.finishReason');
                        $lastError = 'La IA no devolvió respuesta' . ($reason ? " ({$reason})" : '') . '.';
                        $errores[$model] = $lastError;
                        break; // probar el siguiente modelo
                    }

                    $status = $response->status();
                    $lastError = $response->json('error.message') ?? ('HTTP ' . $status);
                    $errores[$model] = "HTTP {$status}";
                    Log::warning("Gemini {$model} falló", ['status' => $status, 'intento' => $intento, 'error' => $lastError]);

                    // Clave inválida / sin permisos: no tiene sentido probar otros modelos
                    if ($status === 401 || $status === 403 || ($status === 400 && str_contains(strtolower($lastError), 'api key'))) {
                        return ['ok' => false, 'text' => null, 'error' => 'La clave GEMINI_API_KEY no es válida o no tiene permisos: ' . $lastError, 'model' => null];
                    }

                    // Saturado o límite de cuota: esperar un poco y reintentar el mismo modelo
                    if (in_array($status, [429, 500, 503], true) && $intento === 1) {
                        usleep(1500000);
                        continue;
                    }
                    break; // 404 (modelo retirado), 400, etc. → siguiente modelo
                } catch (\Throwable $e) {
                    $lastError = $e->getMessage();
                    $errores[$model] = 'excepción';
                    Log::warning("Gemini {$model} excepción", ['error' => $lastError]);
                    break;
                }
            }
        }

        Log::error('Gemini: ningún modelo respondió', ['modelos' => $errores, 'ultimo_error' => $lastError]);
        return [
            'ok' => false,
            'text' => null,
            'error' => 'La IA está saturada o no disponible en este momento. Intenta de nuevo en unos segundos. (' . $lastError . ')',
            'model' => null,
        ];
    }

    /** Une todas las partes de texto de la respuesta (ignora las partes de "pensamiento") */
    private static function extractText(?array $json): ?string
    {
        $parts = $json['candidates'][0]['content']['parts'] ?? [];
        $text = '';
        foreach ($parts as $part) {
            if (!empty($part['thought'])) {
                continue;
            }
            $text .= $part['text'] ?? '';
        }
        $text = trim($text);
        return $text === '' ? null : $text;
    }

    /** Extrae y decodifica un JSON aunque venga envuelto en ```json ... ``` */
    public static function decodeJson(?string $text): ?array
    {
        if (!$text) {
            return null;
        }
        $clean = preg_replace('/```(?:json)?\s*(.*?)\s*```/s', '$1', trim($text));
        $decoded = json_decode(trim($clean), true);
        if (is_array($decoded)) {
            return $decoded;
        }
        // Último intento: tomar desde la primera { hasta la última }
        $start = strpos($clean, '{');
        $end = strrpos($clean, '}');
        if ($start !== false && $end !== false && $end > $start) {
            $decoded = json_decode(substr($clean, $start, $end - $start + 1), true);
            return is_array($decoded) ? $decoded : null;
        }
        return null;
    }
}
