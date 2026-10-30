<?php

namespace App\Controllers;

class Modulos extends BaseController
{   
    public function index($id = null)
    {   
        $userData = session()->get('user_data');
        $isPagUnica = !empty($userData['pag_unica']) || session()->getFlashdata('is_pag_unica_blocked');

        if ($isPagUnica) {
            $errorPermissao = session()->getFlashdata('error_permissao');
            // Remove a autenticação na hora para garantir que seja deslogado
            session()->remove(['logged_in', 'user_data', 'token', 'modulo']);

            if ($errorPermissao) {
                return view('modulos/index', [
                    'error_permissao_pag_unica' => $errorPermissao,
                    'is_pag_unica_blocked' => true
                ]);
            }

            return redirect()->to(base_url('auth'));
        }

        if($id != null) {
            session()->set('modulo', $id);

            //VENDA
            if($id == 1) {
                return redirect()->to('/sales/home');
            }
            //COMPRA
            elseif($id == 2) {
                return redirect()->to('/purchase/home');
            }
            //FINANCEIRO
            elseif($id == 3) {
                return redirect()->to('/financial/home');
            }
            //PPCP
            elseif($id == 9) {
                return redirect()->to('/ppcp/home');
            }
            //PARAMETROS
            elseif($id == 11) {
                return redirect()->to('/param/companies');
            }
            //CRM E BI
            elseif($id == 6) {
                return redirect()->to('/crm/home');
            }
            //GERENCIAMENTO DE PROJETOS
            elseif($id == 7) {
                return redirect()->to('/project/home');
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