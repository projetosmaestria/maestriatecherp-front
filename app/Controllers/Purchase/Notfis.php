<?php

namespace App\Controllers\Purchase;

use App\Controllers\BaseController;

/**
 * Compras > Geração do arquivo NOTFIS: monta o arquivo PROCEDA (3.1 ou 5.0) com as notas fiscais de saída que a
 * transportadora vai levar (de uma expedição ou da transportadora num período) e guarda o histórico dos arquivos
 * gerados. No desktop: Compras > Arquivos Transportadora > Arquivo NOTFIS (_Shared/uFrmConsultaGeracaoNotfis.pas e
 * uFrmGeracaoArquivoNotfis.pas).
 *
 * A tela só monta o formulário; a prévia, a geração e o histórico ficam na API (/notfis, decisões em
 * api/docs/notfis/01_levantamento.md), que confere de novo a permissão 694.01 em cada chamada.
 */
class Notfis extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Compra > Arquivos Transportadora > 694
    private const PERMISSAO = '694.01';

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Geração do arquivo NOTFIS',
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
            return redirect()->to($anterior && strpos($anterior, 'purchase/notfis') === false ? $anterior : base_url('modulos'));
        }
        $this->scripts_m[] = self::versao('/dist/js/purchase/notfis/index.js');
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/notfis/index', $this->context);
    }

    private static function versao(string $arquivo): string
    {
        return $arquivo . '?' . @filemtime(FCPATH . ltrim($arquivo, '/'));
    }
}
