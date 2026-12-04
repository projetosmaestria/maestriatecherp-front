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
 *
 * Ranqueamento em Tempo Real (TFRM_DashboardRanqueVendasTempoReal do desktop, mesma permissão 394): o ranking de hoje,
 * da semana ou do mês (ou da meta) com a meta, a média por dia útil, a estimativa, os pedidos e os clientes, para deixar
 * aberto numa TV com atualização automática. API: GET /ranqueamento_vendas/tempo_real.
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
    private const FILTROS_TEMPO_REAL = ['periodo', 'agrupar', 'meta', 'empresa', 'vendedor', 'departamento'];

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

    /** Ranqueamento de Vendas em Tempo Real: GET general/sales_ranking/tempo_real */
    public function tempo_real()
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $this->context['pagetitle'] = 'Ranqueamento de Vendas em Tempo Real';
        $this->scripts_m[] = '/dist/js/general/sales_ranking/tempo_real.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('general/sales_ranking/tempo_real', $this->context);
    }

    /**
     * Exporta o ranking em tempo real com os filtros da tela (por departamento: os vendedores na ordem dos departamentos).
     * GET general/sales_ranking/tempo_real/exportar/{csv|xlsx|pdf}?<filtros>&descricao_filtros=
     */
    public function exportar_tempo_real($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['atualizar' => '1'];
        foreach (self::FILTROS_TEMPO_REAL as $campo) {
            if ($g($campo) !== '') {
                $query[$campo] = $g($campo);
            }
        }
        $resposta = $this->curl->request('GET', 'ranqueamento_vendas/tempo_real', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->linhas)) {
            $mensagem = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.'));
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $porDepto = ($dados->filtros->agrupar ?? '') === 'departamento' && !empty($dados->departamentos);
        $valores = (bool) ($dados->valores ?? false);
        $casas = (int) ($dados->parametros->casas_decimais ?? 2);
        $apelido = (bool) ($dados->parametros->exibir_apelido ?? false);
        $numero = fn($v) => number_format((float) $v, $casas, ',', '.');
        $nome = fn($r) => $apelido && trim((string) ($r->apelido ?? '')) !== '' ? $r->apelido : $r->nome;
        $periodos = (array) ($dados->periodos ?? []);
        $arquivo = 'ranqueamento-tempo-real-' . date('Ymd-Hi');
        $nomePeriodo = !empty($dados->meta) ? (string) ($dados->meta->descricao ?? 'Meta') : ($periodos[$dados->filtros->periodo] ?? '');
        $titulo = 'Ranqueamento de Vendas em Tempo Real · ' . $nomePeriodo . ($porDepto ? ' por departamento' : '');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        $descricao .= sprintf(' · %s a %s · %d de %d dias úteis', date('d/m/Y', strtotime($dados->filtros->de)), date('d/m/Y', strtotime($dados->filtros->ate)),
            (int) $dados->calendario->decorridos, (int) $dados->calendario->dias_uteis);
        if (($dados->parametros->divisor ?? 1) > 1) {
            $descricao .= ' · Valores divididos por ' . number_format((float) $dados->parametros->divisor, 0, ',', '.');
        }

        $cabecalho = $porDepto ? ['Depto', 'Departamento', 'Posição no depto', 'Vendedor'] : ['Posição', 'Vendedor', 'Departamento'];
        $colValores = ['Vendas', 'Meta', '% da meta', 'Média por dia', 'Estimado', 'Valor dos pedidos'];
        if ($valores) {
            $cabecalho = array_merge($cabecalho, $colValores);
        }
        $cabecalho = array_merge($cabecalho, ['Pedidos', 'Clientes', 'Abaixo do mínimo']);
        $linha = function ($r, array $inicio) use ($valores, $formato, $numero) {
            if ($valores) {
                $nums = [$r->liquido, $r->meta, $r->percentual_meta, $r->media_dia, $r->estimado, $r->pedidos_valor];
                $inicio = array_merge($inicio, $formato === 'pdf'
                    ? array_map(fn($v, $i) => $v === null ? '' : ($i === 2 ? number_format((float) $v, 2, ',', '.') . '%' : $numero($v)), $nums, array_keys($nums))
                    : array_map(fn($v) => $v === null ? '' : (float) $v, $nums));
            }
            return array_merge($inicio, [(int) ($r->pedidos ?? 0), (int) ($r->clientes ?? 0), !empty($r->abaixo_minimo) ? 'Sim' : 'Não']);
        };
        $linhas = [];
        if ($porDepto) {
            foreach ($dados->departamentos as $d) {
                foreach ($d->vendedores as $r) {
                    $linhas[] = $linha($r, [(int) $d->posicao, (string) $d->nome, (int) $r->posicao_departamento, (string) $nome($r)]);
                }
            }
        } else {
            foreach ($dados->linhas as $r) {
                $linhas[] = $linha($r, [(int) $r->posicao, (string) $nome($r), (string) ($r->departamento_nome ?? '')]);
            }
        }
        $exportacao = new Exportacao($this->curl);
        if ($formato === 'pdf') {
            $numericas = array_merge($colValores, ['Posição', 'Depto', 'Posição no depto', 'Pedidos', 'Clientes']);
            $colunas = array_map(fn($t) => array_filter([
                'titulo' => $t,
                'largura' => in_array($t, ['Vendedor', 'Departamento'], true) ? '16%' : null,
                'classe' => in_array($t, $numericas, true) ? 'num' : '',
            ], fn($v) => $v !== null), $cabecalho);
            return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $descricao, 'landscape');
        }
        array_unshift($linhas, $cabecalho);
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Tempo real', $linhas, $descricao, [], 'C2');
    }
}
