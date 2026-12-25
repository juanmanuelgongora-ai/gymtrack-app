<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Transaccion;
use App\Models\SesionEntrenamiento;
use Illuminate\Http\Request;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class AdminAnaliticasController extends Controller
{
    public function index(Request $request)
    {
        // 1. KPIs
        $totalUsers = User::where('rol', 'cliente')->where('activo', 1)->count();

        $newRegistrations = User::where('rol', 'cliente')
            ->whereMonth('created_at', Carbon::now()->month)
            ->whereYear('created_at', Carbon::now()->year)
            ->count();

        $incomeThisMonth = Transaccion::reales()->where('estado', 'completado')
            ->whereMonth('created_at', Carbon::now()->month)
            ->whereYear('created_at', Carbon::now()->year)
            ->sum('monto');

        // Simular tendencia de usuarios (ej: +12% vs mes anterior)
        $mesAnterior = Carbon::now()->startOfMonth()->subMonth();
        $pastMonthUsers = User::where('rol', 'cliente')
            ->whereMonth('created_at', $mesAnterior->month)
            ->whereYear('created_at', $mesAnterior->year)
            ->count();
        // Variación % de registros vs. el mes anterior (antes se dividía sin restar y daba valores inflados)
        $userTrend = $pastMonthUsers > 0
            ? round((($newRegistrations - $pastMonthUsers) / $pastMonthUsers) * 100)
            : ($newRegistrations > 0 ? 100 : 0);

        // 2. Gráfica: Ingresos Mensuales (últimos 6 meses)
        $monthlyIncome = [];
        for ($i = 5; $i >= 0; $i--) {
            $month = Carbon::now()->startOfMonth()->subMonths($i); // sin desbordes en días 29-31
            $amount = Transaccion::reales()->where('estado', 'completado')
                ->whereMonth('created_at', $month->month)
                ->whereYear('created_at', $month->year)
                ->sum('monto');

            $monthlyIncome[] = [
                'month' => ucfirst($month->copy()->locale('es')->translatedFormat('M')),
                'amount' => (float) $amount
            ];
        }

        // 3. Gráfica: Crecimiento de Usuarios (últimos 6 meses acumulado)
        $userGrowth = [];
        $runningTotal = User::where('rol', 'cliente')
            ->where('created_at', '<', Carbon::now()->startOfMonth()->subMonths(5))
            ->count();

        for ($i = 5; $i >= 0; $i--) {
            $month = Carbon::now()->startOfMonth()->subMonths($i); // sin desbordes en días 29-31
            $newInMonth = User::where('rol', 'cliente')
                ->whereMonth('created_at', $month->month)
                ->whereYear('created_at', $month->year)
                ->count();

            $runningTotal += $newInMonth;
            $userGrowth[] = [
                'month' => ucfirst($month->copy()->locale('es')->translatedFormat('M')),
                'count' => $runningTotal
            ];
        }

        // 4. Gráfica: Actividad Semanal (Sesiones de los últimos 7 días)
        $weeklyActivity = [];
        for ($i = 6; $i >= 0; $i--) {
            $day = Carbon::now()->subDays($i);
            $count = SesionEntrenamiento::whereDate('created_at', $day->toDateString())->count();
            $weeklyActivity[] = [
                'day' => ucfirst($day->copy()->locale('es')->translatedFormat('D')),
                'count' => $count
            ];
        }

        // 5. Distribución de tipos según el grupo trabajado en cada sesión registrada
        $totalSessions = SesionEntrenamiento::count();
        $conteo = ['Fuerza' => 0, 'Cardio' => 0, 'Funcional' => 0, 'Otros' => 0];
        SesionEntrenamiento::select('dia_rutina')->chunk(500, function ($sesiones) use (&$conteo) {
            foreach ($sesiones as $s) {
                $d = mb_strtolower($s->dia_rutina ?? '');
                if (preg_match('/cardio|hiit|resistencia|aer[oó]bic/u', $d)) {
                    $conteo['Cardio']++;
                } elseif (preg_match('/funcional|full|circuito|cuerpo completo/u', $d)) {
                    $conteo['Funcional']++;
                } elseif (preg_match('/pecho|espalda|pierna|hombro|brazo|b[ií]ceps|tr[ií]ceps|gl[uú]teo|fuerza|torso|tren/u', $d)) {
                    $conteo['Fuerza']++;
                } else {
                    $conteo['Otros']++;
                }
            }
        });
        $types = [];
        foreach ($conteo as $name => $value) {
            $types[] = ['name' => $name, 'value' => $value];
        }

        $sesionesMes = SesionEntrenamiento::whereMonth('created_at', Carbon::now()->month)
            ->whereYear('created_at', Carbon::now()->year)
            ->count();

        return response()->json([
            'kpis' => [
                'active_users' => $totalUsers,
                'new_registrations' => $newRegistrations,
                'income_month' => $incomeThisMonth,
                // Promedio de sesiones por cliente activo en el mes
                'attendance_avg' => $totalUsers > 0 ? round($sesionesMes / $totalUsers, 1) : 0,
                'total_sessions' => $totalSessions,
                'user_trend' => $userTrend
            ],
            'charts' => [
                'monthly_income' => $monthlyIncome,
                'user_growth' => $userGrowth,
                'weekly_activity' => $weeklyActivity,
                'types' => $types
            ]
        ]);
    }
}
