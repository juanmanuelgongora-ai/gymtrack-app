<?php

// Datos de ejemplo. Contraseña de todas estas cuentas: password123

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\User;
use App\Models\Cliente;
use Illuminate\Support\Facades\DB;

class UserSeeder extends Seeder
{
  public function run(): void
  {
    DB::statement('SET FOREIGN_KEY_CHECKS=0;');
    User::truncate();
    Cliente::truncate();
    DB::statement('SET FOREIGN_KEY_CHECKS=1;');

    $users = array(
      0 =>
        array(
          'id' => '019dd61b-a028-73e0-8b41-195c9d834c65',
          'nombre' => 'Ana',
          'apellido' => 'López',
          'email' => 'ana@gymtrack.com',
          'password_hash' => '$2y$12$dqzp.Mz8nJoepVgFLbWMPuL9GfZm6SVcse8bHF61xvEBCHOWDgtmm',
          'rol' => 'cliente',
          'activo' => 1,
          'foto_url' => NULL,
          'created_at' => '2026-04-28 17:00:27',
        ),
      1 =>
        array(
          'id' => '019de65f-3cc6-727e-a757-6f7daab15728',
          'nombre' => 'Test',
          'apellido' => 'User',
          'email' => 'testuser123@example.com',
          'password_hash' => '$2y$12$dqzp.Mz8nJoepVgFLbWMPuL9GfZm6SVcse8bHF61xvEBCHOWDgtmm',
          'rol' => 'cliente',
          'activo' => 1,
          'foto_url' => NULL,
          'created_at' => '2026-05-01 20:48:14',
        ),
      2 =>
        array(
          'id' => '019de679-db4e-72e8-b804-18b63c47f160',
          'nombre' => 'Juan',
          'apellido' => 'Pérez',
          'email' => 'juan.p@gymtrack.com',
          'password_hash' => '$2y$12$dqzp.Mz8nJoepVgFLbWMPuL9GfZm6SVcse8bHF61xvEBCHOWDgtmm',
          'rol' => 'cliente',
          'activo' => 1,
          'foto_url' => NULL,
          'created_at' => '2026-05-01 21:17:18',
        ),
      3 =>
        array(
          'id' => '019de8d0-c582-70b8-9e0e-3a4b974986c7',
          'nombre' => 'Admin',
          'apellido' => 'General',
          'email' => 'admin@gymtrack.com',
          'password_hash' => '$2y$12$dqzp.Mz8nJoepVgFLbWMPuL9GfZm6SVcse8bHF61xvEBCHOWDgtmm',
          'rol' => 'admin',
          'activo' => 1,
          'foto_url' => NULL,
          'created_at' => '2026-05-02 08:11:29',
        ),
      4 =>
        array(
          'id' => '019e0a2c-eb32-739f-bbdb-23f942dd97d1',
          'nombre' => 'Daniel',
          'apellido' => 'Torres',
          'email' => 'daniel@gymtrack.com',
          'password_hash' => '$2y$12$dqzp.Mz8nJoepVgFLbWMPuL9GfZm6SVcse8bHF61xvEBCHOWDgtmm',
          'rol' => 'cliente',
          'activo' => 1,
          'foto_url' => NULL,
          'created_at' => '2026-05-08 19:39:36',
        ),
      5 =>
        array(
          'id' => '019e0a5b-7501-732b-a179-6b4b33c6dd9f',
          'nombre' => 'Samuel',
          'apellido' => 'Castro',
          'email' => 'samuel@gymtrack.com',
          'password_hash' => '$2y$12$dqzp.Mz8nJoepVgFLbWMPuL9GfZm6SVcse8bHF61xvEBCHOWDgtmm',
          'rol' => 'cliente',
          'activo' => 1,
          'foto_url' => NULL,
          'created_at' => '2026-05-08 20:30:26',
        ),
      6 =>
        array(
          'id' => '7f2f9d12-64c7-4cb2-b4d0-09c1ff6d2b89',
          'nombre' => 'Nuevo',
          'apellido' => 'Usuario',
          'email' => 'nuevo@gymtrack.com',
          'password_hash' => '$2y$12$dqzp.Mz8nJoepVgFLbWMPuL9GfZm6SVcse8bHF61xvEBCHOWDgtmm',
          'rol' => 'cliente',
          'activo' => 0,
          'foto_url' => NULL,
          'created_at' => '2026-05-03 08:13:11',
        ),
      7 =>
        array(
          'id' => 'e6ed92ad-c0d9-4cbf-ad8d-6b7fe7b84dee',
          'nombre' => 'prueba',
          'apellido' => 'jsjs',
          'email' => 'prueba@gmail.com',
          'password_hash' => '$2y$12$dqzp.Mz8nJoepVgFLbWMPuL9GfZm6SVcse8bHF61xvEBCHOWDgtmm',
          'rol' => 'cliente',
          'activo' => 1,
          'foto_url' => NULL,
          'created_at' => '2026-05-06 19:23:16',
        ),
      8 =>
        array(
          'id' => 'f8766bb5-9bb7-4f9c-b8ed-c1d05d9e512e',
          'nombre' => 'Julián',
          'apellido' => 'Vargas',
          'email' => 'julian@gymtrack.com',
          'password_hash' => '$2y$12$dqzp.Mz8nJoepVgFLbWMPuL9GfZm6SVcse8bHF61xvEBCHOWDgtmm',
          'rol' => 'cliente',
          'activo' => 0,
          'foto_url' => NULL,
          'created_at' => '2026-05-05 14:36:01',
        ),
      9 =>
        array(
          'id' => '019e1d7c-5425-73de-bb5d-bfcf8e5840af',
          'nombre' => 'Profesor',
          'apellido' => 'Test',
          'email' => 'profesor@test.com',
          'password_hash' => '$2y$12$dqzp.Mz8nJoepVgFLbWMPuL9GfZm6SVcse8bHF61xvEBCHOWDgtmm',
          'rol' => 'cliente',
          'activo' => 1,
          'foto_url' => NULL,
          'created_at' => '2026-05-12 13:40:00',
        ),
    );

    foreach ($users as $user) {
      User::create($user);
    }
  }
}
