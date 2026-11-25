<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Vendas > Informações p/Guia Recolhimento ICMS-ST (TFRM_CadastroItensGuiaSubstituicaoTributaria
 * do desktop): lista das notas de compra com a situação da guia e, por nota, o ICMS-ST recolhido em guia (GNRE) de
 * cada item, com o título a pagar da guia. Os dados e as regras ficam na API /guia_icms_st.
 *
 * Como no desktop, a tela não tem permissão própria. Gerar o pagamento exige 115.02 e excluí-lo 115.04 (Pagamentos -
 * Lançamentos), conferidas também na API.
 */
class Icms_st_guide extends BaseController
{
    protected $context = [];
    protected $styles = ['/plugins/toastr/toastr.min.css'];
    protected $scripts = ['/plugins/toastr/toastr.min.js'];
    protected $scripts_m = [];
    protected $curl;

    private const ORDENACOES = ['emissao', 'numero', 'fornecedor', 'total', 'guia'];
    private const FILTROS = ['empresa', 'de', 'ate', 'fornecedor', 'texto', 'situacao'];
    private const LIMITE_PDF = 2000;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Guia ICMS-ST',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

    public function index()
    {
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js'
        );
        $this->scripts_m[] = '/dist/js/general/icms_st_guide/index.js';
        return $this->tela('general/icms_st_guide/index');
    }

    /** A guia de uma nota de compra. */
    public function nota($codigo)
    {
        $codigo = (int) $codigo;
        if ($codigo <= 0) {
            throw PageNotFoundException::forPageNotFound();
        }
        $this->context['codigo'] = $codigo;
        $this->scripts_m[] = '/dist/js/general/icms_st_guide/nota.js';
        return $this->tela('general/icms_st_guide/nota');
    }

    /**
     * Exporta a lista de notas com os filtros da tela.
     * GET general/icms_st_guide/exportar/{csv|xlsx|pdf}?<filtros>&ordem=&direcao=&descricao_filtros=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['offset' => 0, 'limit' => -1];
        foreach (self::FILTROS as $campo) {
            if ($g($campo) !== '') {
                $query[$campo] = $g($campo);
            }
        }
        if (in_array($g('ordem'), self::ORDENACOES, true)) {
            $query['ordem'] = json_encode([['campo' => $g('ordem'), 'ordem' => $g('direcao') === 'asc' ? 'asc' : 'desc']]);
        }
        $resposta = $this->curl->request('GET', 'guia_icms_st/', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $mensagem = strip_tags($dados->message ?? 'Não foi possível gerar a exportação agora.');
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'guia-icms-st-' . date('Ymd-Hi');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
        $situacao = fn($r) => $r->pagamentos > 0 ? 'Com pagamento' : ((float) $r->valor_guia > 0 ? 'Com valores' : 'Sem guia');
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Emissão', 'largura' => '9%'], ['titulo' => 'Nota', 'largura' => '12%'], ['titulo' => 'Fornecedor', 'largura' => '33%'],
                ['titulo' => 'Total da nota', 'largura' => '12%', 'classe' => 'num'], ['titulo' => 'ICMS-ST da guia', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Em pagamento', 'largura' => '12%', 'classe' => 'num'], ['titulo' => 'Situação', 'largura' => '10%']];
            $linhas = array_map(fn($r) => [$data($r->emissao), trim($r->serie . '-' . $r->numero_nf), trim($r->nome . ($r->uf ? ' (' . $r->uf . ')' : '')),
                $moeda($r->total), $moeda($r->valor_guia), $moeda($r->valor_pagamento), $situacao($r)], array_slice($dados->data, 0, self::LIMITE_PDF));
            return $exportacao->pdf($arquivo, 'Guia ICMS-ST: notas de compra', $colunas, $linhas, $descricao, 'landscape');
        }
        $linhas = [['Código', 'Empresa', 'Emissão', 'Entrada', 'Série', 'Número', 'Fornecedor (código)', 'Fornecedor', 'UF', 'Total da nota', 'ICMS-ST da guia', 'Em pagamento', 'Pagamentos', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, (int) $r->empresa, $data($r->emissao), $data($r->entrada), (string) $r->serie, (int) $r->numero_nf, (int) $r->fornecedor,
                (string) $r->nome, (string) $r->uf, (float) $r->total, (float) $r->valor_guia, (float) $r->valor_pagamento, (int) $r->pagamentos, $situacao($r)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Guia ICMS-ST', $linhas, $descricao, [], 'A2');
    }
}
