<?php

namespace App\Controllers;

class Modulos extends BaseController
{   
    public function index($id = null)
    {   
        if($id != null) {
            session()->set('modulo', $id);

            //VENDA
            if($id == 1) {
                return redirect()->to('/sales/dashboard');
            }
            //COMPRA
            elseif($id == 2) {
                return redirect()->to('/purchase/dashboard');
            }
            //FINANCEIRO
            elseif($id == 3) {
                return redirect()->to('/financial/dashboard');
            }
            //PPCP
            elseif($id == 9) {
                return redirect()->to('/ppcp/dashboard');
            }
            //PARAMETROS
            elseif($id == 11) {
                return redirect()->to('/param/companies');
            }
            //GERENCIAMENTO DE PROJETOS
            elseif($id == 7) {
                return redirect()->to('/project/project_dashboard');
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