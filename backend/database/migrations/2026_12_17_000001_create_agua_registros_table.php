<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Agua consumida por el cliente: un registro por usuario y por día.
 * Lo usa la tarjeta "Nutrición de Hoy" del panel del cliente.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('agua_registros')) {
            return;
        }

        Schema::create('agua_registros', function (Blueprint $table) {
            $table->id();
            $table->uuid('user_id');
            $table->date('fecha');
            $table->unsignedInteger('ml')->default(0);      // agua consumida ese día
            $table->unsignedInteger('meta_ml')->default(2500); // meta calculada ese día
            $table->timestamps();

            $table->unique(['user_id', 'fecha']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('agua_registros');
    }
};
