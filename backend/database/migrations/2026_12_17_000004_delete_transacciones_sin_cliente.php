<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Borra definitivamente las transacciones que no pertenecen a un cliente registrado:
 * las de ejemplo (TransaccionSeeder, cliente_id NULL) y las de clientes que ya no existen.
 * Es el mismo criterio que Transaccion::reales(), así que en Ingresos no cambia nada visible.
 */
return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('transacciones')) {
            return;
        }

        $borradas = DB::table('transacciones')
            ->whereNull('cliente_id')
            ->orWhereNotExists(function ($q) {
                $q->select(DB::raw(1))
                    ->from('clientes')
                    ->join('users', 'users.id', '=', 'clientes.user_id')
                    ->whereColumn('clientes.id', 'transacciones.cliente_id');
            })
            ->delete();

        echo "  Transacciones sin cliente real eliminadas: {$borradas}" . PHP_EOL;
    }

    public function down(): void
    {
        // Irreversible: los datos de ejemplo no se restauran.
    }
};
