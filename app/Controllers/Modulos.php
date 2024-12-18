<?php

namespace App\Controllers;

class Modulos extends BaseController
{
    public function index($id = null)
    {   
        $this->scripts_m[] = '/dist/js/param/companies/view.js';
        if($id != null) {
            session()->set('modulo', $id);

            //VENDA
            if($id == 1) {
                return redirect()->to('/sales/dashboard');
            }
            //COMPRA
            elseif($id == 2) {
                return redirect()->to('/purchase/departaments');
            }
            //FINANCEIRO
            elseif($id == 3) {
                return redirect()->to('/financial/costs_center');
            }
            //PARAMETROS
            elseif($id == 11) {
                return redirect()->to('/param/companies');
            }
            return redirect()->to('/modulos');
        } else {
            session()->remove('modulo');
        }
        return view('modulos/index');
    }

    protected $fillable = [
        'nome', 'controlador', 'icon', 'icon_hover', 'ordem', 'ativo', 'permissao'
    ];

}