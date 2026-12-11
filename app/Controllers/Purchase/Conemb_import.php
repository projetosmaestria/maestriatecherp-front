<?php

namespace App\Controllers\Purchase;

use App\Controllers\BaseController;

/**
 * Compras > Importação do arquivo CONEMB: lança os conhecimentos de frete do arquivo da transportadora (PROCEDA 3.1)
 * como notas de entrada, com os componentes do frete, as contas a pagar, as notas transportadas referenciadas e a coleta
 * no rastreio do pedido. No desktop: Compras > Arquivos Transportadora > Importação do arquivo CONEMB
 * (_Shared/uFrmImportacaoArquivoConemb.pas).
 *
 * A tela só monta o formulário; a leitura do arquivo, a prévia e a gravação ficam na API (/conemb, decisões em
 * api/docs/conemb/01_levantamento.md), que confere de novo a permissão 466.01 em cada chamada.
 */
class Conemb_import extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Faturamento > 466
    private const PERMISSAO = '466.01';

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Importação do arquivo CONEMB',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url']);
    }

    public function index()
    {
        if (!has_permission(self::PERMISSAO)) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, 'purchase/conemb_import') === false ? $anterior : base_url('modulos'));
        }
        $this->scripts_m[] = self::versao('/dist/js/purchase/conemb_import/index.js');
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/conemb_import/index', $this->context);
    }

    private static function versao(string $arquivo): string
    {
        return $arquivo . '?' . @filemtime(FCPATH . ltrim($arquivo, '/'));
    }
}
