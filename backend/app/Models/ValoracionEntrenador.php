<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

/**
 * Valoración (1-5 estrellas + comentario) que un cliente da a un entrenador.
 */
class ValoracionEntrenador extends Model
{
    protected $table = 'valoraciones_entrenador';

    protected $fillable = ['entrenador_user_id', 'cliente_user_id', 'puntuacion', 'comentario'];

    protected $casts = ['puntuacion' => 'integer'];

    public function entrenador()
    {
        return $this->belongsTo(User::class, 'entrenador_user_id');
    }

    public function cliente()
    {
        return $this->belongsTo(User::class, 'cliente_user_id');
    }

    /**
     * Crea la tabla si no existe (igual que ClaseReserva), por si se arranca con start.bat
     * sobre una base de datos en la que aún no se ejecutaron las migraciones.
     */
    public static function asegurarTabla(): void
    {
        static $verificada = false;
        if ($verificada) {
            return;
        }

        try {
            if (Cache::get('gymtrack_tabla_valoraciones') && Schema::hasTable('valoraciones_entrenador')) {
                $verificada = true;
                return;
            }
        } catch (\Throwable $e) {
        }

        try {
            if (!Schema::hasTable('valoraciones_entrenador')) {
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
            $verificada = true;
            try {
                Cache::forever('gymtrack_tabla_valoraciones', true);
            } catch (\Throwable $e) {
            }
        } catch (\Throwable $e) {
            Log::error('No se pudo crear la tabla valoraciones_entrenador: ' . $e->getMessage());
        }
    }
}
