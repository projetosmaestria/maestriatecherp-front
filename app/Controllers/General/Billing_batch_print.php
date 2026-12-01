<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Vendas > Impressão em lote (TForm_ImpressaoFatur do desktop, permissão 073): filtra os
 * faturamentos (por filtros, ordem de faturamento ou expedição) e imprime os marcados em um PDF só: o DANFE de cada
 * NF-e autorizada e, se pedido, a 2ª via dos boletos de cada nota. O PDF é montado pela API /impressao_faturamento e
 * aberto pela tela; a impressão personalizada e a DANFSe continuam no SAX desktop.
 */
class Billing_batch_print extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Venda > 073 - Impressão de faturamentos
    private const PERMISSAO = '073.01';
    private const ORDENACOES = ['numero', 'empresa', 'emissao', 'cliente', 'total', 'vencimento', 'impresso'];
    private const FILTROS = ['modo', 'ordem_fatur', 'expedicao', 'empresa', 'de', 'ate', 'transacao', 'series', 'tipo_transacao', 'vendedor', 'cidade', 'uf',
        'localidade', 'venc_de', 'venc_ate', 'nao_impressos', 'nao_transmitidos', 'ordenar', 'texto', 'avancado'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Impressão em lote',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/billing_batch_print') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/general/billing_batch_print/index.js';
        return $this->tela('general/billing_batch_print/index');
    }

    /**
     * Exporta a lista com os filtros da tela (073.01).
     * GET general/billing_batch_print/exportar/{csv|xlsx|pdf}?<filtros>&descricao_filtros=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['offset' => 0, 'limit' => -1];
        foreach (self::FILTROS as $campo) {
            // Emissão vazia vai assim mesmo (sem ela a API usaria a de hoje)
            if ($g($campo) !== '' || in_array($campo, ['de', 'ate'], true)) $query[$campo] = $g($campo);
        }
        $ordem = in_array($g('ordenacao'), self::ORDENACOES, true) ? $g('ordenacao') : '';
        if ($ordem !== '') $query['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $g('direcao') === 'desc' ? 'desc' : 'asc']]);
        $resposta = $this->curl->request('GET', 'impressao_faturamento/', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação agora. Volte e tente novamente.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'impressao-faturamentos-' . date('Ymd-Hi');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Empr.', 'largura' => '5%', 'classe' => 'num'], ['titulo' => 'Série', 'largura' => '5%'], ['titulo' => 'Número', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Emissão', 'largura' => '8%'], ['titulo' => 'Cliente', 'largura' => '33%'], ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => '1º venc.', 'largura' => '8%'], ['titulo' => 'Impr.', 'largura' => '5%'], ['titulo' => 'NF-e', 'largura' => '16%']];
            $linhas = array_map(fn($r) => [$r->filial, $r->serie, $r->numero, $data($r->emissao), (string) $r->texto_cliente, $moeda($r->total), $data($r->vencimento),
                $r->texto_impresso, (string) $r->texto_situacao_nfe], array_slice($dados->data, 0, 1000));
            return $exportacao->pdf($arquivo, 'Impressão de faturamentos em lote', $colunas, $linhas, $descricao . ' · Total: ' . $moeda($dados->total_geral ?? 0), 'landscape');
        }
        $linhas = [['Empresa', 'Série', 'Número', 'Emissão', 'Cliente', 'Cidade - UF', 'Vendedor', 'Total', '1º vencimento', 'Impresso', 'Situação da NF-e', 'Impressão']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->filial, $r->serie, $r->numero, $data($r->emissao), (string) $r->texto_cliente, (string) $r->localidade, (string) $r->texto_vendedor,
                (float) $r->total, $data($r->vencimento), $r->texto_impresso, (string) $r->texto_situacao_nfe, (string) $r->texto_impressao];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Faturamentos', $linhas, $descricao, [], 'D2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
