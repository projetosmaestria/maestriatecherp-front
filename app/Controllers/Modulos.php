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
                return view('modulos/anterior', [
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
        }
        return $this->telaInicial();
    }

    /**
     * GET modulos/anterior — tela de módulos antiga, guardada como backup da troca de 01/11/2026. Para voltar a
     * ela, basta o index() renderizar 'modulos/anterior' no lugar de telaInicial().
     */
    public function anterior()
    {
        session()->remove('modulo');
        return view('modulos/anterior');
    }

    /** GET modulos/novo — endereço da prévia (aprovada em 01/11/2026); hoje leva à tela inicial */
    public function novo()
    {
        return redirect()->to(base_url('modulos'));
    }

    /** Tela inicial: módulos, busca de telas, favoritos e recentes, banner XKEY e notificações */
    private function telaInicial()
    {
        $userData = session()->get('user_data');
        $telas = \App\Libraries\MapaTelas::telas();
        session()->remove('modulo');

        $qtdPorModulo = array_count_values(array_column($telas, 'm'));
        $empresa = session()->get('empresa') ?? [];

        return view('modulos/novo', [
            'telas'        => $telas,
            'modulos'      => \App\Libraries\MapaTelas::MODULOS,
            'so_desktop'   => \App\Libraries\MapaTelas::SO_DESKTOP,
            'qtd_telas'    => $qtdPorModulo,
            'banner'       => \App\Libraries\BannerXkey::atual(),
            'usuario'      => $userData ?? [],
            'empresa_nome' => (string) ($empresa['nome'] ?? ''),
            'multi'        => multi_empresa(),
        ]);
    }

    /**
     * GET modulos/ir/{modulo}?tela=rota — entra no módulo e abre a tela (busca, favoritos, recentes e links de
     * notificação da tela inicial). Só aceita telas que estão no menu daquele módulo (MapaTelas).
     */
    public function ir($id)
    {
        $id = (int) $id;
        $rota = trim((string) $this->request->getGet('tela'), '/');
        if (!isset(\App\Libraries\MapaTelas::MODULOS[$id])) {
            return redirect()->to(base_url('modulos'));
        }
        if ($rota === '' || !\App\Libraries\MapaTelas::existe($id, $rota)) {
            return redirect()->to(base_url('modulos/' . $id));
        }
        session()->set('modulo', $id);
        return redirect()->to(base_url($rota));
    }

    /** GET modulos/trocar_empresa — sai e volta ao login pedindo o CNPJ de outra empresa */
    public function trocarEmpresa()
    {
        session()->remove(['logged_in', 'user_data', 'empresa', 'token', 'modulo']);
        esquecer_empresa();
        return redirect()->to(base_url('auth'));
    }

    protected $fillable = [
        'nome', 'controlador', 'icon', 'icon_hover', 'ordem', 'ativo', 'permissao'
    ];

}