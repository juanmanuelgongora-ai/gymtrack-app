<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\AguaRegistro;
use App\Models\Cliente;
use App\Models\MetricaCorporal;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Registro de agua consumida del cliente.
 *  GET  /api/agua        -> agua de hoy, meta y últimos 7 días
 *  POST /api/agua        -> suma o resta mililitros al día de hoy  { delta_ml: 250 | -250 }
 *  PUT  /api/agua        -> fija el total de hoy                  { ml: 1500 }
 */
class AguaController extends Controller
{
    public const ML_POR_VASO = 250;
    private const MAX_ML_DIA = 10000;

    public function index(Request $request)
    {
        $userId = $request->user()->id;
        $hoy = $this->hoy();
        $meta = $this->metaMl($userId);

        $registro = AguaRegistro::where('user_id', $userId)->whereDate('fecha', $hoy)->first();

        return response()->json($this->respuesta($userId, $hoy, $registro?->ml ?? 0, $meta));
    }

    public function sumar(Request $request)
    {
        $data = $request->validate([
            'delta_ml' => 'required|integer|between:-' . self::MAX_ML_DIA . ',' . self::MAX_ML_DIA,
        ]);

        return $this->guardar($request->user()->id, fn (int $actual) => $actual + $data['delta_ml']);
    }

    public function actualizar(Request $request)
    {
        $data = $request->validate([
            'ml' => 'required|integer|min:0|max:' . self::MAX_ML_DIA,
        ]);

        return $this->guardar($request->user()->id, fn () => $data['ml']);
    }

    private function guardar(string $userId, callable $calcular)
    {
        $hoy = $this->hoy();
        $meta = $this->metaMl($userId);

        $ml = DB::transaction(function () use ($userId, $hoy, $meta, $calcular) {
            $registro = AguaRegistro::where('user_id', $userId)
                ->whereDate('fecha', $hoy)
                ->lockForUpdate()
                ->first();

            if (!$registro) {
                $registro = new AguaRegistro(['user_id' => $userId, 'fecha' => $hoy, 'ml' => 0]);
            }

            $registro->ml = max(0, min(self::MAX_ML_DIA, (int) $calcular((int) $registro->ml)));
            $registro->meta_ml = $meta;
            $registro->save();

            return $registro->ml;
        });

        return response()->json($this->respuesta($userId, $hoy, $ml, $meta));
    }

    /** Historial de los últimos 7 días (incluye hoy), con 0 en los días sin registro. */
    public static function historial(string $userId, int $dias = 7): array
    {
        $hoy = Carbon::now(config('app.local_timezone', config('app.timezone')))->startOfDay();
        $desde = $hoy->copy()->subDays($dias - 1);

        $registros = AguaRegistro::where('user_id', $userId)
            ->whereDate('fecha', '>=', $desde->toDateString())
            ->get()
            ->keyBy(fn ($r) => $r->fecha->toDateString());

        $out = [];
        for ($d = $desde->copy(); $d->lte($hoy); $d->addDay()) {
            $key = $d->toDateString();
            $out[] = [
                'fecha' => $key,
                'ml' => $registros[$key]->ml ?? 0,
                'meta_ml' => $registros[$key]->meta_ml ?? null,
            ];
        }

        return $out;
    }

    /** Meta diaria: 35 ml por kg de peso (entre 1.5 L y 4 L). Sin peso registrado: 2.5 L. */
    public static function metaMl(string $userId): int
    {
        $cliente = Cliente::where('user_id', $userId)->first();
        $peso = null;

        if ($cliente) {
            $ultima = MetricaCorporal::where('cliente_id', $cliente->id)
                ->whereNotNull('peso_kg')
                ->orderBy('fecha', 'desc')
                ->first();
            $peso = $ultima->peso_kg ?? $cliente->peso_kg;
        }

        $peso = (float) $peso;
        if ($peso <= 0) {
            return 2500;
        }

        return (int) min(4000, max(1500, round(($peso * 35) / 50) * 50));
    }

    private function hoy(): string
    {
        return Carbon::now(config('app.local_timezone', config('app.timezone')))->toDateString();
    }

    private function respuesta(string $userId, string $hoy, int $ml, int $meta): array
    {
        return [
            'fecha' => $hoy,
            'ml' => $ml,
            'meta_ml' => $meta,
            'ml_por_vaso' => self::ML_POR_VASO,
            'progreso' => $meta > 0 ? min(100, (int) round($ml / $meta * 100)) : 0,
            'historial' => self::historial($userId),
        ];
    }
}
