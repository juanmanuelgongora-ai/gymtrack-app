<?php

namespace App\Services;

use App\Models\Cliente;
use App\Models\ClaseReserva;
use App\Models\Hito;

/**
 * Catálogo oficial de planes de membresía y de los beneficios de cada uno.
 *
 * Todos los planes incluyen la IA (FitBot, rutina IA y plan de alimentación IA).
 * Los planes superiores suman beneficios: más clases grupales a la vez, más objetivos,
 * estadísticas avanzadas, revisión de rutina y seguimiento nutricional con entrenador.
 *
 * El precio, los meses y los beneficios los decide SIEMPRE el servidor.
 * null en un límite numérico = ilimitado.
 */
class PlanMembresia
{
    /** Plan que se asume si un cliente con membresía no tiene plan guardado (datos antiguos). */
    public const PLAN_POR_DEFECTO = 'MENSUAL';

    public const PLANES = [
        'MENSUAL' => [
            'nombre' => 'Plan Mensual',
            'precio' => 180000,
            'meses' => 1,
            'nivel' => 1,
            'beneficios' => [
                'ia' => true,
                'clases_simultaneas' => 2,
                'objetivos_activos' => 3,
                'estadisticas_avanzadas' => false,
                'revision_entrenador' => false,
                'nutricion_entrenador' => false,
            ],
        ],
        'TRIMESTRAL' => [
            'nombre' => 'Plan Trimestral',
            'precio' => 480000,
            'meses' => 3,
            'nivel' => 2,
            'beneficios' => [
                'ia' => true,
                'clases_simultaneas' => 5,
                'objetivos_activos' => 10,
                'estadisticas_avanzadas' => true,
                'revision_entrenador' => true,
                'nutricion_entrenador' => false,
            ],
        ],
        'ANUAL' => [
            'nombre' => 'Plan Anual',
            'precio' => 1680000,
            'meses' => 12,
            'nivel' => 3,
            'beneficios' => [
                'ia' => true,
                'clases_simultaneas' => null,
                'objetivos_activos' => null,
                'estadisticas_avanzadas' => true,
                'revision_entrenador' => true,
                'nutricion_entrenador' => true,
            ],
        ],
    ];

    /** Nombre visible de cada beneficio (para mensajes de error y la pasarela). */
    public const NOMBRES_BENEFICIOS = [
        'ia' => 'Asistente IA (FitBot, rutina y alimentación)',
        'clases_simultaneas' => 'Reservas de clases grupales',
        'objetivos_activos' => 'Objetivos activos',
        'estadisticas_avanzadas' => 'Estadísticas avanzadas de progreso',
        'revision_entrenador' => 'Revisión de rutina por un entrenador',
        'nutricion_entrenador' => 'Seguimiento nutricional con entrenador',
    ];

    /** Busca un plan por código (MENSUAL) o nombre visible (Plan Mensual). Devuelve el plan + 'codigo'. */
    public static function plan(?string $codigoONombre): ?array
    {
        if (!$codigoONombre) {
            return null;
        }
        $buscado = mb_strtolower(trim($codigoONombre));
        foreach (self::PLANES as $codigo => $plan) {
            if (mb_strtolower($codigo) === $buscado || mb_strtolower($plan['nombre']) === $buscado) {
                return $plan + ['codigo' => $codigo];
            }
        }
        return null;
    }

    /** Código del plan a partir del concepto de una transacción ("Renovación: Plan Anual"). */
    public static function codigoDesdeConcepto(?string $concepto): ?string
    {
        $texto = mb_strtolower((string) $concepto);
        foreach (self::PLANES as $codigo => $plan) {
            if (str_contains($texto, mb_strtolower($plan['nombre'])) || str_contains($texto, mb_strtolower($codigo))) {
                return $codigo;
            }
        }
        return null;
    }

    /** Plan vigente del cliente (siempre devuelve uno: el guardado o el plan por defecto). */
    public static function delCliente(?Cliente $cliente): array
    {
        $codigo = $cliente?->plan_membresia;
        return self::plan($codigo) ?? self::plan(self::PLAN_POR_DEFECTO);
    }

    public static function beneficio(?Cliente $cliente, string $clave): mixed
    {
        return self::delCliente($cliente)['beneficios'][$clave] ?? null;
    }

    public static function tiene(?Cliente $cliente, string $clave): bool
    {
        return (bool) self::beneficio($cliente, $clave);
    }

    /** Primer plan (el más barato) que incluye el beneficio, para sugerir la mejora. */
    public static function planMinimoPara(string $clave): ?array
    {
        foreach (self::PLANES as $codigo => $plan) {
            if (!empty($plan['beneficios'][$clave])) {
                return $plan + ['codigo' => $codigo];
            }
        }
        return null;
    }

    /** Respuesta 403 uniforme cuando el plan no incluye un beneficio. */
    public static function respuestaSinBeneficio(?Cliente $cliente, string $clave, ?string $mensaje = null)
    {
        $actual = self::delCliente($cliente);
        $minimo = self::planMinimoPara($clave);
        $nombre = self::NOMBRES_BENEFICIOS[$clave] ?? $clave;

        return response()->json([
            'message' => $mensaje ?? "Tu {$actual['nombre']} no incluye «{$nombre}». Está disponible desde el {$minimo['nombre']}.",
            'codigo' => 'plan_sin_beneficio',
            'beneficio' => $clave,
            'plan_actual' => $actual['codigo'],
            'plan_requerido' => $minimo['codigo'] ?? null,
        ], 403);
    }

    /** Lista de textos de beneficios de un plan, para mostrar en la pasarela. */
    public static function textos(array $plan): array
    {
        $b = $plan['beneficios'];
        $clases = $b['clases_simultaneas'] === null ? 'Clases grupales ilimitadas' : "Hasta {$b['clases_simultaneas']} clases grupales reservadas a la vez";
        $objetivos = $b['objetivos_activos'] === null ? 'Objetivos ilimitados' : "Hasta {$b['objetivos_activos']} objetivos activos";

        return [
            ['texto' => 'Asistente IA: FitBot, rutina y plan de alimentación', 'incluido' => true],
            ['texto' => 'Acceso al gimnasio, métricas, logros y racha', 'incluido' => true],
            ['texto' => $clases, 'incluido' => true],
            ['texto' => $objetivos, 'incluido' => true],
            ['texto' => 'Estadísticas avanzadas de progreso por ejercicio', 'incluido' => (bool) $b['estadisticas_avanzadas']],
            ['texto' => 'Revisión de tu rutina por un entrenador', 'incluido' => (bool) $b['revision_entrenador']],
            ['texto' => 'Seguimiento nutricional con entrenador', 'incluido' => (bool) $b['nutricion_entrenador']],
        ];
    }

    /** Catálogo público (pasarela). */
    public static function catalogo(): array
    {
        $precioMensual = self::PLANES['MENSUAL']['precio'];
        $lista = [];
        foreach (self::PLANES as $codigo => $plan) {
            $porMes = (int) round($plan['precio'] / $plan['meses']);
            $ahorro = (int) round((1 - $porMes / $precioMensual) * 100);
            $lista[] = [
                'codigo' => $codigo,
                'nombre' => $plan['nombre'],
                'precio' => $plan['precio'],
                'meses' => $plan['meses'],
                'nivel' => $plan['nivel'],
                'precio_por_mes' => $porMes,
                'ahorro_porcentaje' => max(0, $ahorro),
                'popular' => $codigo === 'TRIMESTRAL',
                'beneficios' => $plan['beneficios'],
                'beneficios_texto' => self::textos($plan),
            ];
        }
        return $lista;
    }

    /** Plan del cliente con su uso actual de los beneficios con límite. */
    public static function resumen(?Cliente $cliente): array
    {
        $plan = self::delCliente($cliente);
        $userId = $cliente?->user_id;

        return [
            'codigo' => $plan['codigo'],
            'nombre' => $plan['nombre'],
            'nivel' => $plan['nivel'],
            'beneficios' => $plan['beneficios'],
            'beneficios_texto' => self::textos($plan),
            'uso' => [
                'clases_reservadas' => $userId ? self::reservasActivas($userId) : 0,
                'objetivos_activos' => $cliente ? self::objetivosActivos($cliente) : 0,
            ],
        ];
    }

    public static function reservasActivas(string $userId): int
    {
        // Las clases que ya terminaron se eliminan (y sus reservas con ellas): las que quedan son futuras
        return ClaseReserva::where('user_id', $userId)->count();
    }

    public static function objetivosActivos(Cliente $cliente): int
    {
        return Hito::where('cliente_id', $cliente->id)->whereNotIn('estado', ['completado', 'abandonado'])->count();
    }

    /** Guarda en el cliente el plan que acaba de pagar (sin guardar). */
    public static function asignar(Cliente $cliente, ?string $codigoONombre): void
    {
        $plan = self::plan($codigoONombre) ?? self::plan(self::codigoDesdeConcepto($codigoONombre));
        if ($plan) {
            $cliente->plan_membresia = $plan['codigo'];
        }
    }
}
