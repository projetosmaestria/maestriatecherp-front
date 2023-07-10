<?php

namespace App\Controllers;

class Modulos extends BaseController
{
     public function index()
    {
        return view('modulos/index');
    }

    protected $fillable = [
        'nome', 'controlador', 'icon', 'icon_hover', 'ordem', 'ativo', 'permissao'
    ];

}