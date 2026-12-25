<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AguaRegistro extends Model
{
    protected $table = 'agua_registros';

    protected $fillable = [
        'user_id',
        'fecha',
        'ml',
        'meta_ml',
    ];

    protected $casts = [
        'fecha' => 'date:Y-m-d',
        'ml' => 'integer',
        'meta_ml' => 'integer',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
