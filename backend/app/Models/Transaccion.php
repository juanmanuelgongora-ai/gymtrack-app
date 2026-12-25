<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Concerns\HasUuids;

class Transaccion extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'transacciones';

    protected $fillable = [
        'id',
        'cliente_id',
        'concepto',
        'monto',
        'metodo_pago',
        'estado',
        'pasarela_referencia',
        'pasarela_id',
        'created_at'
    ];

    public function cliente()
    {
        return $this->belongsTo(Cliente::class);
    }

    /**
     * Solo pagos reales: los que pertenecen a un cliente que existe en el sistema.
     * Excluye los registros de ejemplo que venían en el volcado SQL sin cliente
     * (o con un cliente que ya no existe), que antes inflaban los ingresos.
     */
    public function scopeReales($query)
    {
        return $query->whereHas('cliente', fn($q) => $q->whereHas('user'));
    }
}
