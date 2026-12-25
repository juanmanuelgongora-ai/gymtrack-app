<?php

namespace App\Services;

use App\Models\SesionEntrenamiento;
use App\Models\Rutina;
use Carbon\Carbon;

/**
 * Racha de entrenamiento del cliente.
 *
 * Reglas:
 *  - Cuenta los DÍAS ENTRENADOS (no días de calendario). Varios entrenamientos
 *    el mismo día cuentan como un solo día.
 *  - Los días se calculan en la hora local del gimnasio (America/Bogota por defecto),
 *    aunque las fechas se guarden en UTC en la base de datos.
 *  - Los fines de semana nunca rompen la racha.
 *  - Entre semana se permiten tantos días de descanso como deje la rutina activa:
 *      5 o más días por semana -> 0 días de descanso (faltar un día la reinicia)
 *      4 días -> 1, 3 días -> 2, 2 días -> 3, 1 día -> 4
 *  - El día de hoy todavía no cuenta como falta: la racha se mantiene hasta que
 *    termine el día aunque aún no se haya entrenado.
 */
class StreakService
{
    /**
     * Zona horaria en la que se cuentan los días del cliente.
     */
    public static function timezone(): string
    {
        return config('app.local_timezone') ?: 'America/Bogota';
    }

    /**
     * Convierte un created_at (Carbon, o string guardado en la zona de la app) a fecha local 'Y-m-d'.
     */
    public static function toLocalDate($value): string
    {
        $tz = self::timezone();

        if ($value instanceof \DateTimeInterface) {
            return Carbon::instance($value)->setTimezone($tz)->toDateString();
        }

        return Carbon::parse((string) $value, config('app.timezone') ?: 'UTC')
            ->setTimezone($tz)
            ->toDateString();
    }

    /**
     * Calcula la racha actual de un usuario.
     */
    public static function calculateForUser($user, ?Carbon $now = null): int
    {
        $dates = SesionEntrenamiento::where('user_id', $user->id)
            ->whereNotNull('created_at')
            ->orderBy('created_at', 'desc')
            ->limit(1000)
            ->pluck('created_at')
            ->map(fn ($createdAt) => self::toLocalDate($createdAt));

        return self::calculate($dates, self::getRoutineFrequency($user), $now);
    }

    /**
     * Lógica pura de cálculo (sin base de datos, para poder probarla).
     *
     * @param iterable    $dates     Fechas locales 'Y-m-d' (o Carbon) de las sesiones, en cualquier orden y con repetidos.
     * @param int         $frequency Días de entrenamiento por semana de la rutina activa.
     * @param Carbon|null $now       Momento actual (por defecto, ahora).
     */
    public static function calculate($dates, $frequency = 3, ?Carbon $now = null): int
    {
        $tz = self::timezone();

        $days = collect($dates)
            ->map(function ($d) {
                if ($d instanceof \DateTimeInterface) {
                    return self::toLocalDate($d);
                }
                if (is_object($d) && isset($d->date)) {
                    return substr((string) $d->date, 0, 10);
                }
                return substr((string) $d, 0, 10);
            })
            ->filter()
            ->unique()
            ->sortDesc()
            ->values();

        if ($days->isEmpty()) {
            return 0;
        }

        $maxGap = self::maxRestDays($frequency);
        $today = ($now ? $now->copy() : Carbon::now())->setTimezone($tz)->startOfDay();

        // Ignorar fechas futuras (no debería pasar, pero no deben inflar la racha)
        $days = $days
            ->filter(fn ($d) => Carbon::createFromFormat('Y-m-d', $d, $tz)->startOfDay()->lte($today))
            ->values();
        if ($days->isEmpty()) {
            return 0;
        }

        $lastDay = Carbon::createFromFormat('Y-m-d', $days[0], $tz)->startOfDay();

        // 1. ¿Se perdió la racha entre el último entrenamiento y hoy? (hoy no cuenta como falta)
        if (!self::isGapAllowed($lastDay, $today, $maxGap)) {
            return 0;
        }

        // 2. Contar hacia atrás los días entrenados mientras los huecos estén permitidos
        $streak = 1;
        $prevDay = $lastDay;

        for ($i = 1; $i < $days->count(); $i++) {
            $currentDay = Carbon::createFromFormat('Y-m-d', $days[$i], $tz)->startOfDay();

            if (!self::isGapAllowed($currentDay, $prevDay, $maxGap)) {
                break; // Hueco demasiado grande: aquí empezó la racha actual
            }

            $streak++;
            $prevDay = $currentDay;
        }

        return $streak;
    }

    /**
     * Días de descanso entre semana permitidos según los días de entrenamiento por semana.
     */
    public static function maxRestDays($frequency): int
    {
        $frequency = max(1, min(7, (int) $frequency));

        return max(0, 5 - min($frequency, 5));
    }

    /**
     * Cuántos días a la semana entrena el usuario según su rutina activa.
     */
    private static function getRoutineFrequency($user): int
    {
        $rutina = Rutina::where('user_id', $user->id)
            ->where('activa', true)
            ->orderBy('created_at', 'desc')
            ->first();

        $dias = $rutina ? ($rutina->plan_semanal['dias'] ?? null) : null;
        if (!is_array($dias) || empty($dias)) {
            return 3; // Frecuencia por defecto si no hay rutina
        }

        // Solo días con ejercicios (un "día de descanso" dentro del plan no cuenta)
        $diasConEjercicios = array_values(array_filter($dias, function ($dia) {
            return !is_array($dia) || !array_key_exists('ejercicios', $dia) || !empty($dia['ejercicios']);
        }));
        if (empty($diasConEjercicios)) {
            return 3;
        }

        // Si el plan trae varias semanas (semana_plan), contar solo una semana
        $semanas = array_map(fn ($dia) => is_array($dia) ? (int) ($dia['semana_plan'] ?? 1) : 1, $diasConEjercicios);
        $primeraSemana = min($semanas);
        $frecuencia = count(array_filter($semanas, fn ($s) => $s === $primeraSemana));

        return max(1, min(7, $frecuencia));
    }

    /**
     * ¿El hueco entre dos días (sin contarlos a ellos) es aceptable?
     * Los sábados y domingos nunca cuentan como falta.
     */
    private static function isGapAllowed(Carbon $startDay, Carbon $endDay, int $maxGap): bool
    {
        $day = $startDay->copy()->addDay();
        $missedWeekdays = 0;

        while ($day->lt($endDay)) {
            if (!$day->isWeekend()) {
                $missedWeekdays++;
                if ($missedWeekdays > $maxGap) {
                    return false;
                }
            }
            $day->addDay();
        }

        return true;
    }
}
