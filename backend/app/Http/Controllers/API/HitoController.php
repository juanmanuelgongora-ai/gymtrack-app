<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\Hito;
use App\Models\HitoRegistro;
use App\Models\SesionEntrenamiento;
use App\Services\AchievementService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;

class HitoController extends Controller
{
    /**
     * Listar hitos del cliente autenticado con filtros opcionales.
     */
    public function index(Request $request)
    {
        $cliente = Cliente::where('user_id', $request->user()->id)->first();

        if (!$cliente) {
            return response()->json(['message' => 'Perfil de cliente no encontrado.'], 404);
        }

        $query = Hito::where('cliente_id', $cliente->id);

        if ($request->filled('tipo')) {
            $query->where('tipo', $request->tipo);
        }

        if ($request->filled('estado')) {
            $query->where('estado', $request->estado);
        }

        $hitos = $query->orderBy('created_at', 'desc')->get();

        // GT-55: cuántas sesiones de entrenamiento (desde que se creó el objetivo)
        // tienen peso anotado para el ejercicio del objetivo.
        $sesiones = SesionEntrenamiento::where('user_id', $request->user()->id)->get();

        foreach ($hitos as $hito) {
            $hito->sincroniza_entrenamientos = $hito->seSincronizaConEntrenamientos();
            $hito->registros_count = 0;

            if (!$hito->sincroniza_entrenamientos) {
                continue;
            }

            $hito->registros_count = $sesiones
                ->filter(fn ($s) => $s->created_at >= $hito->created_at && $hito->mejorPesoEnSesion($s->detalles_sesion) > 0)
                ->count();
        }

        return response()->json($hitos);
    }

    /**
     * Crear un nuevo hito.
     */
    public function store(Request $request)
    {
        $request->validate([
            'titulo' => 'required|string|max:150',
            'descripcion' => 'nullable|string|max:500',
            'tipo' => ['required', 'string', Rule::in(Hito::TIPOS)],
            'meta_valor' => 'required|numeric',
            'valor_inicial' => 'required|numeric',
            'valor_actual' => 'nullable|numeric',
            'unidad' => 'required|string|max:30',
            'fecha_limite' => 'nullable|date',
        ]);

        $cliente = Cliente::where('user_id', $request->user()->id)->first();

        if (!$cliente) {
            return response()->json(['message' => 'Perfil de cliente no encontrado.'], 404);
        }

        // Límite de objetivos activos según el plan (null = ilimitados)
        $limite = \App\Services\PlanMembresia::beneficio($cliente, 'objetivos_activos');
        if ($limite !== null && \App\Services\PlanMembresia::objetivosActivos($cliente) >= $limite) {
            $plan = \App\Services\PlanMembresia::delCliente($cliente);
            return \App\Services\PlanMembresia::respuestaSinBeneficio(
                $cliente,
                'objetivos_activos',
                "Tu {$plan['nombre']} permite hasta {$limite} objetivos activos. Completa o elimina uno, o mejora tu plan para tener más."
            );
        }

        $valorInicial = (float) $request->valor_inicial;
        $metaValor = (float) $request->meta_valor;
        $valorActual = $request->filled('valor_actual') ? (float) $request->valor_actual : $valorInicial;

        if ($metaValor == $valorInicial) {
            return response()->json([
                'message' => 'La meta debe ser distinta al valor inicial.',
                'errors' => ['meta_valor' => ['La meta debe ser distinta al valor inicial.']],
            ], 422);
        }

        $hito = new Hito([
            'cliente_id' => $cliente->id,
            'titulo' => $request->titulo,
            'descripcion' => $request->descripcion,
            'tipo' => $request->tipo,
            'valor_inicial' => $valorInicial,
            'meta_valor' => $metaValor,
            'valor_actual' => $valorActual,
            'unidad' => $request->unidad,
            'estado' => 'en_progreso',
            'fecha_limite' => $request->fecha_limite,
        ]);
        $hito->recalcularProgreso();
        $hito->save();

        // Punto de partida de la gráfica (y el valor actual si ya es distinto)
        HitoRegistro::create(['hito_id' => $hito->id, 'valor' => $valorInicial, 'fuente' => 'inicial']);
        if ($valorActual != $valorInicial) {
            HitoRegistro::create(['hito_id' => $hito->id, 'valor' => $valorActual, 'fuente' => 'manual']);
        }

        $logros = $hito->estado === 'completado'
            ? AchievementService::checkHitoAchievements($request->user())
            : [];

        return response()->json(array_merge($hito->toArray(), ['logros_desbloqueados' => $logros]), 201);
    }

    /**
     * Actualizar progreso de un hito.
     */
    public function update(Request $request, $id)
    {
        $cliente = Cliente::where('user_id', $request->user()->id)->first();

        if (!$cliente) {
            return response()->json(['message' => 'Perfil de cliente no encontrado.'], 404);
        }

        $hito = Hito::where('id', $id)->where('cliente_id', $cliente->id)->first();

        if (!$hito) {
            return response()->json(['message' => 'Hito no encontrado.'], 404);
        }

        $request->validate([
            'titulo' => 'nullable|string|max:150',
            'descripcion' => 'nullable|string|max:500',
            'valor_actual' => 'nullable|numeric',
            'meta_valor' => 'nullable|numeric',
            'estado' => 'nullable|in:en_progreso,completado,abandonado',
            'fecha_limite' => 'nullable|date',
        ]);

        if ($request->has('titulo'))
            $hito->titulo = $request->titulo;
        if ($request->has('descripcion'))
            $hito->descripcion = $request->descripcion;
        if ($request->has('fecha_limite'))
            $hito->fecha_limite = $request->fecha_limite;
        if ($request->filled('meta_valor'))
            $hito->meta_valor = (float) $request->meta_valor;

        $nuevoValor = $request->filled('valor_actual') ? (float) $request->valor_actual : null;
        if ($nuevoValor !== null) {
            $hito->valor_actual = $nuevoValor;
        }

        if ($hito->recalcularProgreso()) {
            Log::info("Hito completado automáticamente: {$hito->id} - {$hito->titulo}");
        }

        if ($request->filled('estado')) {
            $hito->estado = $request->estado;
        }

        $hito->save();

        if ($nuevoValor !== null) {
            HitoRegistro::create(['hito_id' => $hito->id, 'valor' => $nuevoValor, 'fuente' => 'manual']);
        }

        $logrosDesbloqueados = [];
        if ($hito->estado === 'completado') {
            $logrosDesbloqueados = AchievementService::checkHitoAchievements($request->user());
        }

        return response()->json([
            'hito' => $hito,
            'logros_desbloqueados' => $logrosDesbloqueados
        ]);
    }

    /**
     * Eliminar un hito.
     */
    public function destroy(Request $request, $id)
    {
        $cliente = Cliente::where('user_id', $request->user()->id)->first();

        if (!$cliente) {
            return response()->json(['message' => 'Perfil de cliente no encontrado.'], 404);
        }

        $hito = Hito::where('id', $id)->where('cliente_id', $cliente->id)->first();

        if (!$hito) {
            return response()->json(['message' => 'Hito no encontrado.'], 404);
        }

        $hito->delete();

        return response()->json(['message' => 'Hito eliminado correctamente.']);
    }

    /**
     * Datos de la gráfica de un objetivo. Solo usa datos reales:
     *  - el valor inicial y cada "Actualizar avance" que hizo el cliente;
     *  - si es de fuerza/hipertrofia en kg, el peso máximo de cada entrenamiento
     *    registrado desde que se creó el objetivo.
     */
    public function historial(Request $request, $id)
    {
        $cliente = Cliente::where('user_id', $request->user()->id)->first();

        if (!$cliente) {
            return response()->json(['message' => 'Perfil de cliente no encontrado.'], 404);
        }

        $hito = Hito::where('id', $id)->where('cliente_id', $cliente->id)->first();

        if (!$hito) {
            return response()->json(['message' => 'Hito no encontrado.'], 404);
        }

        $tz = config('app.local_timezone', 'UTC');
        $inicial = (float) $hito->valor_inicial;
        $meta = (float) $hito->meta_valor;

        $crudos = [];

        // 1. Registros guardados (inicio + actualizaciones manuales)
        $registros = HitoRegistro::where('hito_id', $hito->id)->orderBy('created_at')->get();
        foreach ($registros as $r) {
            $crudos[] = ['fecha' => $r->created_at, 'valor' => (float) $r->valor, 'fuente' => $r->fuente];
        }

        // Objetivos creados antes de existir el historial: usamos el inicio real
        if ($registros->isEmpty()) {
            $crudos[] = ['fecha' => $hito->created_at, 'valor' => $inicial, 'fuente' => 'inicial'];
        }

        // 2. Entrenamientos registrados con este ejercicio
        $sesionesConEjercicio = 0;
        if ($hito->seSincronizaConEntrenamientos()) {
            $sesiones = SesionEntrenamiento::where('user_id', $request->user()->id)
                ->where('created_at', '>=', $hito->created_at)
                ->orderBy('created_at')
                ->get();

            foreach ($sesiones as $sesion) {
                $peso = $hito->mejorPesoEnSesion($sesion->detalles_sesion);
                if ($peso > 0) {
                    $sesionesConEjercicio++;
                    $crudos[] = ['fecha' => $sesion->created_at, 'valor' => $peso, 'fuente' => 'entrenamiento'];
                }
            }
        }

        usort($crudos, fn ($a, $b) => $a['fecha'] <=> $b['fecha']);

        // Objetivos antiguos sin registros: añadimos el valor actual como último punto
        if ($registros->isEmpty() && $sesionesConEjercicio === 0 && (float) $hito->valor_actual != $inicial) {
            $crudos[] = ['fecha' => $hito->updated_at, 'valor' => (float) $hito->valor_actual, 'fuente' => 'manual'];
        }

        $puntos = [];
        $anterior = null;
        $etiquetas = ['inicial' => 'Inicio', 'manual' => 'Actualización', 'entrenamiento' => 'Entrenamiento'];
        foreach ($crudos as $i => $p) {
            $fecha = Carbon::parse($p['fecha'])->setTimezone($tz);
            $puntos[] = [
                'label' => $fecha->format('d/m'),
                'fecha' => $fecha->toIso8601String(),
                'valor' => round($p['valor'], 2),
                'variacion' => $anterior === null ? 0 : round($p['valor'] - $anterior, 2),
                'progreso' => Hito::calcularProgreso($inicial, $meta, $p['valor']),
                'fuente' => $p['fuente'],
                'fuente_texto' => $etiquetas[$p['fuente']] ?? 'Registro',
            ];
            $anterior = $p['valor'];
        }

        $valores = array_column($puntos, 'valor');
        $descendente = $hito->esMetaDescendente();
        $mejor = empty($valores) ? (float) $hito->valor_actual : ($descendente ? min($valores) : max($valores));
        $ultimaFecha = empty($puntos) ? $hito->updated_at : end($puntos)['fecha'];

        return response()->json([
            'hito' => $hito,
            'ejercicio' => $hito->titulo,
            'unidad' => $hito->unidad,
            'inicial' => $inicial,
            'objetivo' => $meta,
            'actual' => (float) $hito->valor_actual,
            'progreso' => (int) $hito->progreso_porcentaje,
            'mejor' => $mejor,
            'direccion' => $descendente ? 'bajar' : 'subir',
            'sincroniza_entrenamientos' => $hito->seSincronizaConEntrenamientos(),
            'sesiones_registradas' => $sesionesConEjercicio,
            'actualizaciones' => $registros->where('fuente', 'manual')->count(),
            'ultima_actualizacion' => Carbon::parse($ultimaFecha)->toIso8601String(),
            'puntos' => $puntos,
        ]);
    }
}
