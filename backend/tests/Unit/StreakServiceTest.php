<?php

namespace Tests\Unit;

use App\Services\StreakService;
use Carbon\Carbon;
use Tests\TestCase;

/**
 * Pruebas de la racha de días entrenados.
 * Ejecutar: php artisan test --filter=StreakServiceTest
 * (16/12/2026 es miércoles)
 */
class StreakServiceTest extends TestCase
{
    private function ahora(): Carbon
    {
        return Carbon::parse('2026-12-16 21:00', 'America/Bogota');
    }

    public function test_sin_sesiones_la_racha_es_cero(): void
    {
        $this->assertSame(0, StreakService::calculate([], 5, $this->ahora()));
    }

    public function test_varios_entrenos_el_mismo_dia_cuentan_como_uno(): void
    {
        $this->assertSame(1, StreakService::calculate(['2026-12-16', '2026-12-16'], 5, $this->ahora()));
    }

    public function test_dias_consecutivos(): void
    {
        $this->assertSame(3, StreakService::calculate(['2026-12-14', '2026-12-15', '2026-12-16'], 5, $this->ahora()));
    }

    public function test_hoy_sin_entrenar_todavia_no_rompe_la_racha(): void
    {
        $this->assertSame(2, StreakService::calculate(['2026-12-14', '2026-12-15'], 5, $this->ahora()));
    }

    public function test_faltar_un_dia_reinicia_la_racha_con_rutina_de_5_dias(): void
    {
        $this->assertSame(0, StreakService::calculate(['2026-12-14'], 5, $this->ahora()));
        $this->assertSame(4, StreakService::calculate(
            ['2026-12-09', '2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16'], 5, $this->ahora()
        ));
    }

    public function test_el_fin_de_semana_no_rompe_la_racha(): void
    {
        $this->assertSame(4, StreakService::calculate(['2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16'], 5, $this->ahora()));
    }

    public function test_rutina_de_3_dias_permite_descansos_y_cuenta_solo_dias_entrenados(): void
    {
        $this->assertSame(5, StreakService::calculate(
            ['2026-12-07', '2026-12-09', '2026-12-11', '2026-12-14', '2026-12-16'], 3, $this->ahora()
        ));
        $this->assertSame(1, StreakService::calculate(['2026-12-11'], 3, $this->ahora()));
    }

    public function test_entreno_de_noche_en_bogota_cuenta_para_hoy(): void
    {
        // 20:30 en Bogotá = 01:30 UTC del día siguiente
        $this->assertSame('2026-12-16', StreakService::toLocalDate(Carbon::parse('2026-12-17 01:30:00', 'UTC')));
        $this->assertSame(2, StreakService::calculate(
            [StreakService::toLocalDate(Carbon::parse('2026-12-17 01:30:00', 'UTC')), '2026-12-15'], 5, $this->ahora()
        ));
    }
}
