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
                return view('modulos/acesso_negado', ['error_permissao_pag_unica' => $errorPermissao]);
            }

            return redirect()->to(base_url('auth'));
        }

        if($id != null) {
            session()->set('modulo', $id);
            session()->keepFlashdata('error_permissao');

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
            //PARAMETROS, IMOBILIÁRIA, CONTÁBIL e EDITORA: sem painel próprio, abrem a primeira tela do menu que o usuário pode abrir
            elseif($id == 11 || $id == 8 || $id == 4 || $id == 10) {
                $inicio = tela_inicial_modulo($id);
                if ($inicio === '') {
                    $nome = \App\Libraries\MapaTelas::MODULOS[$id][0];
                    session()->setFlashdata('error_permissao', 'Você não tem permissão para nenhuma tela do módulo ' . $nome . '.<br><br><b>Solicite a um supervisor a liberação em Cadastros > Colaboradores > Configurar Permissões.</b>');
                    return redirect()->to(base_url('modulos'));
                }
                session()->keepFlashdata('error_permissao');
                return redirect()->to(base_url($inicio));
            }
            //CRM E BI
            elseif($id == 6) {
                return redirect()->to('/crm/home');
            }
            //PEDAGOGIA: sem painel próprio no Maestria ERP, abre a primeira tela do menu que o usuário pode abrir
            elseif($id == 5) {
                $inicio = tela_inicial_modulo($id);
                if ($inicio === '') {
                    session()->setFlashdata('error_permissao', 'Você não tem permissão para nenhuma tela do módulo Pedagogia.<br><br><b>Solicite a um supervisor a liberação em Cadastros > Colaboradores > Configurar Permissões.</b>');
                    return redirect()->to(base_url('modulos'));
                }
                session()->keepFlashdata('error_permissao');
                return redirect()->to(base_url($inicio));
            }
            //GERENCIAMENTO DE PROJETOS
            elseif($id == 7) {
                return redirect()->to('/project/home');
            }
            // Módulo contratado à parte instalado (saxweb-modulos): só com a licença da empresa
            elseif (($instalado = modulo_instalado_por_id($id, false)) !== null) {
                if (!modulo_licenciado($instalado['nome'])) {
                    session()->remove('modulo');
                    session()->setFlashdata('error_permissao', 'O módulo ' . esc($instalado['rotulo']) . ' não está disponível para a licença desta empresa.<br><br><b>Fale com a MaestriaTech para contratar.</b>');
                    return redirect()->to(base_url('modulos'));
                }
                return redirect()->to(base_url($instalado['home'] ?? 'modulos'));
            }
            return redirect()->to('/modulos');
        }

        // Voltou para cá por um "Acesso Negado" (tela sem anterior para voltar): continua no módulo, na tela
        // inicial dele, com o aviso. Se a própria tela inicial negar de novo logo em seguida, fica aqui.
        $modulo = (int) session()->get('modulo');
        if ($modulo && session()->getFlashdata('error_permissao')) {
            $volta = session()->get('negado_volta_modulo');
            $inicio = tela_inicial_modulo($modulo);
            if ($inicio !== '' && !(is_array($volta) && ($volta['m'] ?? 0) === $modulo && time() - ($volta['t'] ?? 0) < 15)) {
                session()->set('negado_volta_modulo', ['m' => $modulo, 't' => time()]);
                session()->keepFlashdata('error_permissao');
                return redirect()->to(base_url($inicio));
            }
        }
        session()->remove('negado_volta_modulo');
        return $this->telaInicial();
    }

    /** Tela inicial: módulos, busca de telas, favoritos e recentes, banner MaestriaTech e notificações */
    private function telaInicial()
    {
        $userData = session()->get('user_data');
        $telas = \App\Libraries\MapaTelas::telas();
        session()->remove('modulo');

        $qtdPorModulo = array_count_values(array_column($telas, 'm'));
        $empresa = session()->get('empresa') ?? [];

        return view('modulos/novo', [
            'telas'        => $telas,
            'modulos'      => \App\Libraries\MapaTelas::modulos(),
            // Módulos contratados à parte instalados sem a licença da empresa: aparecem como "não contratado"
            'nao_contratados' => \App\Libraries\MapaTelas::naoContratados(),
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
        if (!isset(\App\Libraries\MapaTelas::modulos()[$id])) {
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