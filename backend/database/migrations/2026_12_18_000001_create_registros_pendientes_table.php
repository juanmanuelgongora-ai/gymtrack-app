<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Registros de clientes que llenaron el formulario pero todavía no pagaron su plan.
 * La cuenta (users + clientes) solo se crea cuando la pasarela aprueba el pago.
 * Los datos del formulario se guardan cifrados (incluyen información de salud y el hash de la contraseña).
 */
return new class extends Migration {
    public function up(): void
    {
        Schema::create('registros_pendientes', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('email', 150)->index();
            $table->string('token_hash', 64)->unique();   // SHA-256 del token que tiene el navegador
            $table->longText('datos');                     // formulario cifrado (cast encrypted:array)
            $table->uuid('user_id')->nullable();           // se llena cuando la cuenta ya fue creada
            $table->timestamp('expira_en');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('registros_pendientes');
    }
};
