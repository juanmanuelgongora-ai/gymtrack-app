<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class ClaseReserva extends Model
{
    protected $table = 'clase_reservas';

    protected $fillable = ['clase_id', 'user_id'];

    public function clase()
    {
        return $this->belongsTo(Clase::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Crea la tabla clase_reservas si todavía no existe.
     * Así las clases funcionan aunque no se haya ejecutado "php artisan migrate"
     * (por ejemplo, al arrancar con start.bat sobre una base de datos ya existente).
     * El resultado se guarda en caché para no consultar el esquema en cada petición.
     */
    public static function asegurarTabla(): void
    {
        static $verificada = false;
        if ($verificada) {
            return;
        }

        try {
            if (Cache::get('gymtrack_tabla_clase_reservas') && Schema::hasTable('clase_reservas')) {
                $verificada = true;
                return;
            }
        } catch (\Throwable $e) {
            // Si la caché no está disponible, se sigue con la verificación normal
        }

        try {
            if (!Schema::hasTable('clase_reservas')) {
                Schema::create('clase_reservas', function (Blueprint $table) {
                    $table->id();
                    $table->foreignId('clase_id')->constrained('clases')->cascadeOnDelete();
                    $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
                    $table->timestamps();
                    $table->unique(['clase_id', 'user_id']);
                });
            }
            $verificada = true;
            try {
                Cache::forever('gymtrack_tabla_clase_reservas', true);
            } catch (\Throwable $e) {
            }
        } catch (\Throwable $e) {
            Log::error('No se pudo crear la tabla clase_reservas: ' . $e->getMessage());
        }
    }
}
