<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;

/**
 * Parâmetros e Configurações > Status da ordem de serviço: matriz de transições entre status
 * (SAX desktop: _Shared/uFrmParametroStatusOrdemServico.pas). Monta a página; a leitura e a gravação são feitas
 * pelo JS na API (/status_ordem_servico), que confere a permissão de novo.
 */
class Os_status_flow extends BaseController
{
    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > 488 - Parâmetros de Status de Ordem de Serviço
    // (a 488 só tem "Acessar", que libera ver e gravar, como no desktop)
    private const PERMISSAO = '488.01';

    public function index()
    {
        if (!has_permission(self::PERMISSAO)) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, 'general/os_status_flow') === false ? $anterior : base_url('modulos'));
        }

        helper(['url']);
        return view('general/os_status_flow/index', [
            'pagetitle'  => 'Status da ordem de serviço',
            'controller' => service('router')->controllerName(),
            'method'     => service('router')->methodName(),
            'styles'     => ['/plugins/toastr/toastr.min.css'],
            'scripts'    => ['/plugins/toastr/toastr.min.js'],
            'scripts_m'  => ['/dist/js/general/os_status_flow/index.js'],
        ]);
    }
}
