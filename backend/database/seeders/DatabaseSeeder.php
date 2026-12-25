<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            ProductionDataSeeder::class,
            EjercicioSeeder::class,
            // TransaccionSeeder ya no se ejecuta: creaba pagos de ejemplo sin cliente que inflaban los ingresos.
        ]);
    }
}
