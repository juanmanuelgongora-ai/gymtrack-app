<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Support\Str;

class Hito extends Model
{
    use HasFactory, HasUuids;

    /** Tipos de objetivo que acepta la app. */
    public const TIPOS = ['peso', 'fuerza', 'hipertrofia', 'habito', 'resistencia', 'composicion'];

    /** Tipos que se pueden actualizar solos con el peso levantado en los entrenamientos. */
    public const TIPOS_DE_EJERCICIO = ['fuerza', 'hipertrofia'];

    protected $fillable = [
        'id',
        'cliente_id',
        'titulo',
        'descripcion',
        'tipo',
        'valor_inicial',
        'meta_valor',
        'valor_actual',
        'unidad',
        'progreso_porcentaje',
        'estado',
        'fecha_limite'
    ];

    protected $casts = [
        'fecha_limite' => 'date',
        'valor_inicial' => 'float',
        'meta_valor' => 'float',
        'valor_actual' => 'float',
        'progreso_porcentaje' => 'integer',
    ];

    public function cliente()
    {
        return $this->belongsTo(Cliente::class);
    }

    public function registros()
    {
        return $this->hasMany(HitoRegistro::class)->orderBy('created_at');
    }

    /**
     * Porcentaje de avance desde el valor inicial hasta la meta.
     * Sirve para metas que suben (press de 60 a 80 kg) y para metas que bajan
     * (peso corporal de 80 a 75 kg).
     */
    public static function calcularProgreso(float $inicial, float $meta, float $actual): int
    {
        $recorrido = $meta - $inicial;

        if ($recorrido == 0) {
            return $actual == $meta ? 100 : 0;
        }

        return (int) min(100, max(0, round((($actual - $inicial) / $recorrido) * 100)));
    }

    /**
     * Recalcula el porcentaje y marca el objetivo como completado al llegar al 100 %.
     * Devuelve true si el objetivo se acaba de completar.
     */
    public function recalcularProgreso(): bool
    {
        $this->progreso_porcentaje = self::calcularProgreso(
            (float) $this->valor_inicial,
            (float) $this->meta_valor,
            (float) $this->valor_actual
        );

        if ($this->progreso_porcentaje >= 100 && $this->estado === 'en_progreso') {
            $this->estado = 'completado';
            return true;
        }

        return false;
    }

    /** true si la meta es bajar el valor (ej. peso corporal). */
    public function esMetaDescendente(): bool
    {
        return (float) $this->meta_valor < (float) $this->valor_inicial;
    }

    /**
     * Un objetivo se sincroniza con los entrenamientos cuando es de fuerza o
     * hipertrofia y se mide en kg (lo mismo que se anota en cada serie).
     */
    public function seSincronizaConEntrenamientos(): bool
    {
        return in_array($this->tipo, self::TIPOS_DE_EJERCICIO, true)
            && str_contains(self::normalizar($this->unidad ?? ''), 'kg');
    }

    /**
     * Compara el título del objetivo con el nombre de un ejercicio de la rutina,
     * sin importar mayúsculas ni tildes. "Press de banca" coincide con
     * "Press de Banca con barra".
     */
    public function coincideConEjercicio(string $nombreEjercicio): bool
    {
        $titulo = self::normalizar($this->titulo ?? '');
        $ejercicio = self::normalizar($nombreEjercicio);

        if ($titulo === '' || $ejercicio === '') {
            return false;
        }

        return str_contains($ejercicio, $titulo)
            || (mb_strlen($ejercicio) >= 4 && str_contains($titulo, $ejercicio));
    }

    public static function normalizar(string $texto): string
    {
        return trim(preg_replace('/\s+/', ' ', Str::lower(Str::ascii($texto))));
    }

    /** Mayor peso (kg) anotado para este ejercicio en el detalle de una sesión, o 0. */
    public function mejorPesoEnSesion($detalles): float
    {
        if (!is_array($detalles)) {
            return 0;
        }

        $mejor = 0;
        foreach ($detalles as $nombre => $progreso) {
            if (!is_string($nombre) || !$this->coincideConEjercicio($nombre)) {
                continue;
            }
            foreach (($progreso['completedSets'] ?? []) as $set) {
                $mejor = max($mejor, (float) ($set['peso'] ?? 0));
            }
        }

        return $mejor;
    }
}
