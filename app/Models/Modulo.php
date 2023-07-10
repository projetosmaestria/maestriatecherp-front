<?php

namespace App\Models;

class Modulo extends Model
{
	protected $fillable = [
		'nome', 'controlador', 'icon', 'icon_hover', 'ordem', 'ativo', 'permissao'
	];

	public function empresas(){
		return $this->hasMany('App\Models\ModuloEmpresa', 'modulo_id', 'id');
    }
}
