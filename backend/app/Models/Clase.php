<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class Clase extends Model
{
    use HasFactory;

    protected $fillable = [
        'nombre',
        'instructor_id',
        'sala',
        'fecha',
        'horario_inicio',
        'horario_fin',
        'capacidad_max',
        'color',
        'estado',
    ];

    protected $casts = [
        'fecha' => 'date:Y-m-d',
    ];

    /**
     * Get the instructor that owns the class.
     */
    public function instructor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'instructor_id');
    }

    public function reservas()
    {
        return $this->hasMany(ClaseReserva::class);
    }

    /**
     * Scope to get classes for a specific day/time if needed.
     */
    public function scopeHoy($query)
    {
        return $query->whereDate('created_at', now()->toDateString());
    }

    /**
     * Agrega la columna "fecha" si la base de datos aún no la tiene
     * (por ejemplo, al arrancar con start.bat sin ejecutar las migraciones).
     */
    public static function asegurarColumnaFecha(): void
    {
        static $verificada = false;
        if ($verificada) {
            return;
        }

        try {
            if (Cache::get('gymtrack_clases_fecha') && Schema::hasColumn('clases', 'fecha')) {
                $verificada = true;
                return;
            }
        } catch (\Throwable $e) {
        }

        try {
            if (!Schema::hasColumn('clases', 'fecha')) {
                Schema::table('clases', function (Blueprint $table) {
                    $table->date('fecha')->nullable()->after('sala');
                });
            }
            $verificada = true;
            try {
                Cache::forever('gymtrack_clases_fecha', true);
            } catch (\Throwable $e) {
            }
        } catch (\Throwable $e) {
            Log::error('No se pudo agregar la columna fecha a clases: ' . $e->getMessage());
        }
    }

    /**
     * Elimina las clases cuya hora de fin ya pasó (fecha + horario_fin <= ahora).
     * Las clases antiguas sin fecha usan el día en que se crearon.
     * Las reservas se borran en cascada (clave foránea de clase_reservas).
     */
    public static function limpiarVencidas(): int
    {
        self::asegurarColumnaFecha();

        try {
            $borradas = static::whereRaw(
                'TIMESTAMP(COALESCE(fecha, DATE(created_at)), horario_fin) <= ?',
                [now()->format('Y-m-d H:i:s')]
            )->delete();

            if ($borradas > 0) {
                Log::info("[Clases] Se eliminaron {$borradas} clase(s) que ya terminaron.");
            }
            return $borradas;
        } catch (\Throwable $e) {
            Log::error('No se pudieron limpiar las clases vencidas: ' . $e->getMessage());
            return 0;
        }
    }
}
