<?php

use App\Services\PlanMembresia;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Plan de membresía vigente del cliente (MENSUAL, TRIMESTRAL o ANUAL).
 * Define qué beneficios tiene (ver App\Services\PlanMembresia).
 * A los clientes existentes se les asigna el plan de su último pago aprobado.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('clientes', 'plan_membresia')) {
            Schema::table('clientes', function (Blueprint $table) {
                $table->string('plan_membresia', 20)->nullable()->after('vencimiento_membresia');
            });
        }

        // Rellenar con el plan del último pago completado de cada cliente
        $ultimos = DB::table('transacciones')
            ->where('estado', 'completado')
            ->whereNotNull('cliente_id')
            ->orderBy('created_at')
            ->get(['cliente_id', 'concepto']);

        $planPorCliente = [];
        foreach ($ultimos as $tx) {
            $codigo = PlanMembresia::codigoDesdeConcepto($tx->concepto);
            if ($codigo) {
                $planPorCliente[$tx->cliente_id] = $codigo; // el último sobrescribe a los anteriores
            }
        }

        foreach ($planPorCliente as $clienteId => $codigo) {
            DB::table('clientes')->where('id', $clienteId)->whereNull('plan_membresia')->update(['plan_membresia' => $codigo]);
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('clientes', 'plan_membresia')) {
            Schema::table('clientes', function (Blueprint $table) {
                $table->dropColumn('plan_membresia');
            });
        }
    }
};
