<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Valoraciones que los clientes dan a los entrenadores (1 a 5 estrellas + comentario).
 * Un cliente tiene una sola valoración por entrenador; si vuelve a valorar, se actualiza.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('valoraciones_entrenador')) {
            return;
        }

        Schema::create('valoraciones_entrenador', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('entrenador_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignUuid('cliente_user_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedTinyInteger('puntuacion');
            $table->text('comentario')->nullable();
            $table->timestamps();
            $table->unique(['entrenador_user_id', 'cliente_user_id'], 'valoraciones_entrenador_unica');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('valoraciones_entrenador');
    }
};
