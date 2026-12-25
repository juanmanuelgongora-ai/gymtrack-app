<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Transaccion;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class TransaccionController extends Controller
{
    public function index(Request $request)
    {
        // Solo pagos de clientes reales (se excluyen los registros de ejemplo sin cliente)
        $query = Transaccion::reales()->with(['cliente.user'])
            ->orderBy('created_at', 'desc');

        if ($request->has('estado') && in_array($request->estado, ['completado', 'pendiente', 'rechazado'])) {
            $query->where('estado', $request->estado);
        }

        // Antes solo se devolvían 10, y los totales del panel de ingresos salían incompletos.
        $limite = min(max((int) $request->input('limite', 500), 1), 2000);

        $transacciones = $query->take($limite)->get()->map(function ($tx) {
            return [
                'id' => $tx->id,
                'cliente_id' => $tx->cliente_id,
                'name' => trim($tx->cliente->user->nombre . ' ' . $tx->cliente->user->apellido),
                'email' => $tx->cliente->user->email,
                'concepto' => $tx->concepto,
                'monto' => (float) $tx->monto,
                'metodo' => $tx->metodo_pago,
                'fecha' => $tx->created_at ? $tx->created_at->format('d/m/Y') : null,
                'fecha_iso' => $tx->created_at ? $tx->created_at->toIso8601String() : null,
                'estado' => ucfirst($tx->estado),
                'initial' => mb_strtoupper(mb_substr($tx->cliente->user->nombre, 0, 1) . mb_substr($tx->cliente->user->apellido ?? '', 0, 1))
            ];
        });

        return response()->json($transacciones);
    }

    public function aprobar($id)
    {
        $tx = Transaccion::with('cliente')->find($id);

        if (!$tx) {
            return response()->json(['message' => 'Transacción no encontrada.'], 404);
        }

        if ($tx->estado === 'completado') {
            return response()->json(['message' => 'La transacción ya ha sido completada.'], 400);
        }

        $tx->estado = 'completado';
        $tx->save();

        if ($tx->cliente && strpos($tx->concepto, 'Renovación:') !== false) {
            $meses = 1;
            if (strpos(strtolower($tx->concepto), 'trimestral') !== false) {
                $meses = 3;
            } elseif (strpos(strtolower($tx->concepto), 'semestral') !== false) {
                $meses = 6;
            } elseif (strpos(strtolower($tx->concepto), 'anual') !== false) {
                $meses = 12;
            }

            $cliente = $tx->cliente;
            $fechaBase = ($cliente->vencimiento_membresia && $cliente->vencimiento_membresia->isFuture())
                ? $cliente->vencimiento_membresia
                : \Carbon\Carbon::now();

            $cliente->vencimiento_membresia = $fechaBase->addMonths($meses);
            // El plan pagado define los beneficios del cliente
            \App\Services\PlanMembresia::asignar($cliente, $tx->concepto);
            $cliente->save();
        }

        Log::info("[AUDITORÍA] Transacción pendiente aprobada manualmente: ID {$tx->id} | Nuevo estado: completado");

        return response()->json([
            'message' => 'Transacción aprobada y membresía actualizada.',
            'transaccion' => $tx
        ]);
    }

    /** PUT /api/transacciones/{id}/rechazar — el admin rechaza una transferencia pendiente */
    public function rechazar($id)
    {
        $tx = Transaccion::find($id);

        if (!$tx) {
            return response()->json(['message' => 'Transacción no encontrada.'], 404);
        }

        if ($tx->estado !== 'pendiente') {
            return response()->json(['message' => 'Solo se pueden rechazar transacciones pendientes.'], 400);
        }

        $tx->estado = 'rechazado';
        $tx->save();

        Log::info("[AUDITORÍA] Transacción pendiente rechazada manualmente: ID {$tx->id}");

        return response()->json([
            'message' => 'Transacción rechazada.',
            'transaccion' => $tx
        ]);
    }
}
