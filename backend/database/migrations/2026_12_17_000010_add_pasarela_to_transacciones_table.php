<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Datos de la pasarela de pagos (Mercado Pago) en cada transacción:
 * - pasarela_referencia: referencia única que enviamos a la pasarela (GT-PLAN-cliente-...)
 * - pasarela_id: id de la transacción en la pasarela, para no aplicar dos veces el mismo pago
 */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('transacciones', function (Blueprint $table) {
            if (!Schema::hasColumn('transacciones', 'pasarela_referencia')) {
                $table->string('pasarela_referencia', 120)->nullable()->unique()->after('estado');
            }
            if (!Schema::hasColumn('transacciones', 'pasarela_id')) {
                $table->string('pasarela_id', 80)->nullable()->index()->after('pasarela_referencia');
            }
        });
    }

    public function down(): void
    {
        Schema::table('transacciones', function (Blueprint $table) {
            if (Schema::hasColumn('transacciones', 'pasarela_id')) {
                $table->dropIndex(['pasarela_id']);
                $table->dropColumn('pasarela_id');
            }
            if (Schema::hasColumn('transacciones', 'pasarela_referencia')) {
                $table->dropUnique(['pasarela_referencia']);
                $table->dropColumn('pasarela_referencia');
            }
        });
    }
};
