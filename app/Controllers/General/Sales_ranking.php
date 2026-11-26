<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Vendas > Ranqueamento de Vendas (TFRM_DashboardRanqueamentoVendas do desktop): ranking das
 * vendas por vendedor ou por departamento, com o mínimo esperado (fixo ou pela meta), gráfico e tela cheia. Os dados
 * e as regras ficam na API /ranqueamento_vendas, que também aplica as travas das permissões.
 *
 * Permissões (394 - Dashboard de Vendas): .01 acessar; .02 outros vendedores; .03 outros departamentos; .04 valores
 * financeiros; .05 filtrar período.
 */
class Sales_ranking extends BaseController
{
    protected $context = [];
    protected $styles = ['/plugins/toastr/toastr.min.css'];
    protected $scripts = ['/plugins/toastr/toastr.min.js'];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '394.01';
    private const FILTROS = ['visao', 'de', 'ate', 'empresa', 'vendedor', 'departamento'];

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Ranqueamento de Vendas',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        array_unshift($this->scripts, '/plugins/chart.js/Chart.min.js');
        $this->scripts_m[] = '/dist/js/general/sales_ranking/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('general/sales_ranking/index', $this->context);
    }

    /** Exporta o ranking com os filtros da tela. GET general/sales_ranking/exportar/{csv|xlsx|pdf}?<filtros>&descricao_filtros= */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = [];
        foreach (self::FILTROS as $campo) {
            if ($g($campo) !== '') {
                $query[$campo] = $g($campo);
            }
        }
        $resposta = $this->curl->request('GET', 'ranqueamento_vendas/', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->linhas)) {
            $mensagem = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.'));
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $porDepto = ($dados->filtros->visao ?? '') === 'departamento';
        $valores = (bool) ($dados->valores ?? false);
        $casas = (int) ($dados->parametros->casas_decimais ?? 2);
        $apelido = (bool) ($dados->parametros->exibir_apelido ?? false);
        $numero = fn($v) => number_format((float) $v, $casas, ',', '.');
        $nome = fn($r) => $apelido && !$porDepto && trim((string) ($r->apelido ?? '')) !== '' ? $r->apelido : $r->nome;
        $arquivo = 'ranqueamento-vendas-' . date('Ymd-Hi');
        $titulo = 'Ranqueamento de Vendas por ' . ($porDepto ? 'departamento' : 'vendedor');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        if (($dados->parametros->divisor ?? 1) > 1) {
            $descricao .= ' · Valores divididos por ' . number_format((float) $dados->parametros->divisor, 0, ',', '.');
        }
        $exportacao = new Exportacao($this->curl);
        $cabecalho = array_merge(['Posição', $porDepto ? 'Departamento' : 'Vendedor'], $porDepto ? [] : ['Departamento']);
        if ($valores) {
            $cabecalho = array_merge($cabecalho, ['Total bruto', 'Descontos', 'Devoluções', 'Vendas', 'Mínimo esperado']);
        }
        $cabecalho[] = 'Abaixo do mínimo';
        $linhas = [];
        foreach ($dados->linhas as $r) {
            $linha = array_merge([(int) $r->posicao, (string) $nome($r)], $porDepto ? [] : [(string) ($r->departamento_nome ?? '')]);
            if ($valores) {
                $linha = array_merge($linha, $formato === 'pdf'
                    ? [$numero($r->bruto), $numero($r->desconto), $numero($r->devolucao), $numero($r->liquido), $numero($r->minimo)]
                    : [(float) $r->bruto, (float) $r->desconto, (float) $r->devolucao, (float) $r->liquido, (float) $r->minimo]);
            }
            $linha[] = $r->abaixo_minimo ? 'Sim' : 'Não';
            $linhas[] = $linha;
        }
        if ($formato === 'pdf') {
            $colunas = array_map(fn($t, $i) => ['titulo' => $t, 'largura' => $i === 1 ? '28%' : ($i === 0 ? '7%' : null), 'classe' => in_array($t, ['Total bruto', 'Descontos', 'Devoluções', 'Vendas', 'Mínimo esperado', 'Posição'], true) ? 'num' : ''], $cabecalho, array_keys($cabecalho));
            $colunas = array_map(fn($c) => array_filter($c, fn($v) => $v !== null), $colunas);
            return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $descricao, 'landscape');
        }
        array_unshift($linhas, $cabecalho);
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Ranqueamento', $linhas, $descricao, [], 'C2');
    }
}
