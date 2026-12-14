<?php

namespace App\Controllers\Purchase;

use App\Controllers\BaseController;

/**
 * Compras > Importação do arquivo DOCCOB: lança os documentos de cobrança do arquivo da transportadora (PROCEDA 3.0A)
 * como contas a pagar, com os conhecimentos cobrados no histórico. No desktop: Compras > Arquivos Transportadora >
 * Importação de Arquivo DOCCOB (_Shared/uFrmImportacaoArquivoDoccob.pas).
 *
 * A tela só monta o formulário; a leitura do arquivo, a prévia e a gravação ficam na API (/doccob, decisões em
 * api/docs/doccob/01_levantamento.md), que confere de novo a permissão 491.01 em cada chamada.
 */
class Doccob_import extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Compra > Arquivos Transportadora > 491
    private const PERMISSAO = '491.01';

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Importação do arquivo DOCCOB',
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
            return redirect()->to($anterior && strpos($anterior, 'purchase/doccob_import') === false ? $anterior : base_url('modulos'));
        }
        $this->scripts_m[] = self::versao('/dist/js/purchase/doccob_import/index.js');
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/doccob_import/index', $this->context);
    }

    private static function versao(string $arquivo): string
    {
        return $arquivo . '?' . @filemtime(FCPATH . ltrim($arquivo, '/'));
    }
}
