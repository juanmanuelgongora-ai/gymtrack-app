<?php

namespace Database\Seeders;

use App\Models\Clase;
use App\Models\Cliente;
use App\Models\Entrenador;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Cuentas de demostración con contraseña conocida (password123), una por rol.
 * Es idempotente: si la cuenta ya existe no la modifica.
 *
 *   php artisan db:seed --class=DemoUsersSeeder
 */
class DemoUsersSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::firstOrCreate(
            ['email' => 'demo.admin@gymtrack.com'],
            [
                'nombre' => 'Admin',
                'apellido' => 'Demo',
                'password_hash' => Hash::make('password123'),
                'rol' => 'admin',
                'activo' => true,
            ]
        );

        $trainer = User::firstOrCreate(
            ['email' => 'demo.entrenador@gymtrack.com'],
            [
                'nombre' => 'Carlos',
                'apellido' => 'Entrenador',
                'password_hash' => Hash::make('password123'),
                'rol' => 'entrenador',
                'activo' => true,
            ]
        );
        if (!$trainer->entrenador) {
            Entrenador::create([
                'user_id' => $trainer->id,
                'especialidad' => 'Fuerza e Hipertrofia',
                'experiencia_anios' => 5,
                'certificacion' => 'Entrenador Personal Certificado',
                'capacidad_maxima' => 15,
                'tipos_entrenamiento' => ['Fuerza', 'Funcional'],
                'estado' => 'aprobado',
            ]);
        }

        $client = User::firstOrCreate(
            ['email' => 'demo.cliente@gymtrack.com'],
            [
                'nombre' => 'Juan',
                'apellido' => 'Cliente',
                'password_hash' => Hash::make('password123'),
                'rol' => 'cliente',
                'activo' => true,
            ]
        );
        if (!$client->cliente) {
            Cliente::create([
                'user_id' => $client->id,
                'fecha_nacimiento' => '1998-05-10',
                'genero' => 'M',
                'peso_kg' => 78,
                'altura_cm' => 176,
                'imc' => 25.18,
                'nivel_actividad' => 'Intermedio',
                'objetivo_principal' => 'Ganar masa muscular',
                'condicion_medica' => json_encode(['salud' => 'Excelente', 'condiciones' => ['Ninguna'], 'lesion' => 'No']),
                'vencimiento_membresia' => Carbon::now()->addMonth(),
                'activo' => true,
            ]);
        }

        // Una clase de ejemplo para el entrenador demo
        if (!Clase::where('instructor_id', $trainer->id)->exists()) {
            Clase::create([
                'nombre' => 'Funcional Matutino',
                'instructor_id' => $trainer->id,
                'sala' => 'Sala A',
                'fecha' => Carbon::tomorrow()->toDateString(), // las clases se borran al terminar
                'horario_inicio' => '07:00',
                'horario_fin' => '08:00',
                'capacidad_max' => 15,
                'color' => '#ff8c42',
                'estado' => 'programada',
            ]);
        }
    }
}
