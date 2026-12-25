<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Historial de avances de cada objetivo (hito).
 * Cada vez que el cliente crea un objetivo o actualiza su avance se guarda un
 * registro, para que la gráfica de "Mis Objetivos" muestre datos reales
 * en lugar de semanas inventadas.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('hito_registros')) {
            return;
        }

        Schema::create('hito_registros', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('hito_id')->constrained('hitos')->cascadeOnDelete();
            $table->float('valor');
            $table->string('fuente', 20)->default('manual'); // inicial | manual
            $table->timestamps();

            $table->index(['hito_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('hito_registros');
    }
};
