<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Fecha del día en que se dicta la clase. Cuando pasa su hora de fin, la clase se elimina
 * automáticamente (ver Clase::limpiarVencidas) para que no queden clases pasadas en los paneles.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('clases', 'fecha')) {
            Schema::table('clases', function (Blueprint $table) {
                $table->date('fecha')->nullable()->after('sala');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('clases', 'fecha')) {
            Schema::table('clases', function (Blueprint $table) {
                $table->dropColumn('fecha');
            });
        }
    }
};
