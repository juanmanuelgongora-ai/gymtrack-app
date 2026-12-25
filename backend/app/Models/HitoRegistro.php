<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class HitoRegistro extends Model
{
    protected $table = 'hito_registros';

    protected $fillable = [
        'hito_id',
        'valor',
        'fuente',
    ];

    protected $casts = [
        'valor' => 'float',
    ];

    public function hito()
    {
        return $this->belongsTo(Hito::class);
    }
}
