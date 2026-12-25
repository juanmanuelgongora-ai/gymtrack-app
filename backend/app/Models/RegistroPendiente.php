<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/**
 * Formulario de registro de un cliente que aún no ha pagado su plan.
 * Cuando el pago se aprueba se crea la cuenta real y se llena user_id.
 */
class RegistroPendiente extends Model
{
    use HasUuids;

    protected $table = 'registros_pendientes';

    protected $fillable = ['email', 'token_hash', 'datos', 'user_id', 'expira_en'];

    protected $hidden = ['token_hash', 'datos'];

    protected function casts(): array
    {
        return [
            'datos' => 'encrypted:array',
            'expira_en' => 'datetime',
        ];
    }

    public static function hashToken(string $token): string
    {
        return hash('sha256', $token);
    }

    /** Registro vigente para el token del navegador (no vencido). */
    public static function porToken(?string $token): ?self
    {
        if (!$token) {
            return null;
        }
        return static::where('token_hash', static::hashToken($token))
            ->where('expira_en', '>', now())
            ->first();
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
