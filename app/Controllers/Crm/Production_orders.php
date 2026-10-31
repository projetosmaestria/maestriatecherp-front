<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > PPCP > Ordens de produção: acompanhamento das OPs (como o painel "PCP > Visão Geral" do BI) — OPs do
 * período pela data de início ou pela previsão de término, quantidade a produzir e produzida, em atraso, comparadas
 * com o período anterior; operações por etapa e situação; abertas × encerradas; e a lista das OPs com as operações
 * (GET /analise_ordens_producao, /lista e /:id/operacoes).
 * Permissão 424 - Ordem de Produção: .01 Consultar (também para exportar); a API aplica as empresas liberadas e,
 * sem 400.12, só as OPs do próprio usuário.
 */
class Production_orders extends BaseController
{
    private const PERMISSAO = '424.01';
    private const PARAMETROS = ['data_inicial', 'data_final', 'data_base', 'situacao', 'filial', 'finalizadas'];
    private const INDICADORES = ['ordens' => 'Ordens de produção', 'a_produzir' => 'Quantidade a produzir', 'produzida' => 'Quantidade produzida (OPs encerradas)', 'atrasadas' => 'OPs em atraso'];
    private const SITUACOES_OPERACAO = ['em_andamento' => 'Em andamento', 'pausada' => 'Pausada', 'nao_iniciada' => 'Não iniciada', 'finalizada' => 'Finalizada'];
    private const POR_PAGINA = 5000;

    protected $context = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Ordens de produção',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO, 'crm/home')) {
            return $negado;
        }
        $this->context['styles'] = ['/plugins/toastr/toastr.min.css'];
        $this->context['scripts'] = ['/plugins/chart.js/Chart.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context['scripts_m'] = ['/dist/js/crm/ordens_producao.js'];
        return view('crm/production_orders', $this->context);
    }

    /** Indicadores, operações por etapa e situação e abertas × encerradas em XLSX, CSV ou PDF. */
    public function exportar($formato = 'xlsx')
    {
        $formato = $this->formato($formato);
        if ($negado = sem_permissao(self::PERMISSAO, 'crm/home')) {
            return $negado;
        }
        [$status, $d] = $this->api('analise_ordens_producao', $this->query());
        if ($status !== 200 || !isset($d->resumo)) {
            return $this->falha($status, $d, 'o acompanhamento das ordens de produção');
        }
        $cmp = $d->comparado_com->rotulo ?? 'mês anterior';
        // [bloco, descrição, valor, anterior, detalhe]
        $linhas = [];
        foreach (self::INDICADORES as $chave => $nome) {
            $i = $d->resumo->$chave;
            $linhas[] = ['Indicadores', $nome, $i->valor, $i->anterior, $i->variacao === null ? '' : self::numero($i->variacao, 1) . '% vs ' . $cmp];
        }
        foreach ($d->por_situacao as $s) {
            $total = $d->resumo->ordens->valor;
            $linhas[] = ['OPs por situação', $s->nome, $s->ordens, null, $total ? self::numero($s->ordens / $total * 100, 1) . '%' : ''];
        }
        foreach ($d->por_operacao as $e) {
            $partes = [];
            foreach (self::SITUACOES_OPERACAO as $chave => $nome) {
                if (($e->$chave ?? 0) > 0) {
                    $partes[] = "{$nome}: {$e->$chave}";
                }
            }
            $total = array_sum(array_map(fn($k) => $e->$k ?? 0, array_keys(self::SITUACOES_OPERACAO)));
            $linhas[] = ['Operações por etapa', $e->nome, $total, null, implode(', ', $partes)];
        }
        foreach (self::SITUACOES_OPERACAO as $chave => $nome) {
            $linhas[] = ['Operações por situação', $nome, $d->operacoes->$chave, null, ''];
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'acompanhamento-ordens-producao-' . date('Ymd-Hi');
        $titulos = ['Bloco', 'Descrição', 'Valor', ucfirst($cmp), 'Detalhe'];
        $filtros = $this->descreverFiltros($d);
        if ($formato === 'pdf') {
            $num = fn($v) => $v === null ? '' : self::numero($v);
            $colunas = [['titulo' => $titulos[0]], ['titulo' => $titulos[1]], ['titulo' => $titulos[2], 'classe' => 'num direita'],
                ['titulo' => $titulos[3], 'classe' => 'num direita'], ['titulo' => $titulos[4]]];
            $saida = array_map(fn($l) => [$l[0], $l[1], $num($l[2]), $num($l[3]), $l[4]], $linhas);
            return $exportacao->pdf($arquivo, 'Planejamento e controle de produção', $colunas, $saida, $filtros, 'landscape');
        }
        $tabela = [$titulos];
        foreach ($linhas as $l) {
            $tabela[] = [$l[0], $l[1], $l[2] === null ? '' : (float) $l[2], $l[3] === null ? '' : (float) $l[3], $l[4]];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $tabela);
        }
        return $exportacao->xlsx($arquivo, 'Ordens de produção', $tabela, $filtros);
    }

    /** OPs dos filtros (todas, em páginas da API), em XLSX, CSV ou PDF; acima de 1.000 vai para o segundo plano. */
    public function exportarLista($formato = 'xlsx')
    {
        $formato = $this->formato($formato);
        if ($negado = sem_permissao(self::PERMISSAO, 'crm/home')) {
            return $negado;
        }
        $query = $this->query();
        $ops = [];
        $offset = 0;
        do {
            [$status, $pagina] = $this->api('analise_ordens_producao/lista', $query + ['limit' => self::POR_PAGINA, 'offset' => $offset]);
            if ($status !== 200 || !isset($pagina->data)) {
                return $this->falha($status, $pagina, 'a lista de ordens de produção');
            }
            array_push($ops, ...$pagina->data);
            $offset += self::POR_PAGINA;
        } while ($offset < $pagina->total && $pagina->data);

        [, $painel] = $this->api('analise_ordens_producao', $query);
        $filtros = $this->descreverFiltros($painel);
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'ordens-producao-' . date('Ymd-Hi');
        $situacao = fn($o) => ($o->situacao === 'encerrada' ? 'Encerrada' : 'Aberta') . ($o->atrasada ? ' (em atraso)' : '') . ($o->urgente ? ' (urgente)' : '');
        if ($formato === 'pdf') {
            $direita = ['classe' => 'num direita'];
            $colunas = [['titulo' => 'OP'], ['titulo' => 'Produto'], ['titulo' => 'Quantidade'] + $direita, ['titulo' => 'Início'], ['titulo' => 'Previsão'],
                ['titulo' => 'Término'], ['titulo' => 'Situação'], ['titulo' => 'Operações'] + $direita];
            $saida = array_map(fn($o) => [$o->cod_producao, $o->produto_nome, self::numero($o->quantidade), self::data($o->inicio), self::data($o->previsao),
                self::data($o->termino), $situacao($o), "{$o->finalizadas}/{$o->operacoes}"], $ops);
            return $exportacao->pdf($arquivo, 'Ordens de produção', $colunas, $saida, $filtros, 'landscape');
        }
        $tabela = [['OP', 'Código', 'Produto (código)', 'Produto', 'Quantidade', 'Início', 'Previsão de término', 'Término', 'Situação', 'Em atraso', 'Urgente', 'Operações', 'Operações finalizadas', 'Empresa']];
        foreach ($ops as $o) {
            $tabela[] = [$o->cod_producao, $o->codigo, $o->produto, $o->produto_nome, (float) $o->quantidade, self::data($o->inicio, true), self::data($o->previsao, true),
                self::data($o->termino, true), $o->situacao === 'encerrada' ? 'Encerrada' : 'Aberta', $o->atrasada ? 'Sim' : 'Não', $o->urgente ? 'Sim' : 'Não',
                $o->operacoes, $o->finalizadas, $o->filial];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $tabela);
        }
        return $exportacao->xlsx($arquivo, 'Ordens de produção', $tabela, $filtros);
    }

    private function formato($formato): string
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        return $formato;
    }

    private function query(): array
    {
        $query = [];
        foreach (self::PARAMETROS as $p) {
            $valor = trim((string) $this->request->getGet($p));
            if ($valor !== '') {
                $query[$p] = $valor;
            }
        }
        return $query;
    }

    private function api(string $rota, array $query): array
    {
        $resposta = $this->curl->request('GET', $rota, ['http_errors' => false, 'query' => $query]);
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
    }

    private function falha(int $status, $dados, string $oque)
    {
        $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', html_entity_decode($dados->message))) : '';
        return $this->response->setStatusCode($status === 403 ? 403 : 502)
            ->setBody("Não foi possível exportar {$oque} agora. " . ($motivo ?: 'Volte e tente novamente.'));
    }

    private function descreverFiltros($d): string
    {
        if (!isset($d->data_inicial)) {
            return '';
        }
        $filtros = ($d->data_base === 'previsao' ? 'Previsão de término' : 'Início da OP') . ': ' . self::data($d->data_inicial) . ' a ' . self::data($d->data_final)
            . ' · Comparado com ' . self::data($d->comparado_com->data_inicial) . ' a ' . self::data($d->comparado_com->data_final)
            . ($d->situacao === 'A' ? ' · Só abertas' : ($d->situacao === 'E' ? ' · Só encerradas' : ''))
            . ($d->so_proprias ? ' · Só as OPs criadas por você' : '');
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }
        return $filtros;
    }

    private static function numero($valor, int $casas = 2): string
    {
        $texto = number_format((float) $valor, $casas, ',', '.');
        return $casas ? rtrim(rtrim($texto, '0'), ',') : $texto;
    }

    private static function data($data, bool $hora = false): string
    {
        if (!$data || strtotime($data) <= 0 || substr($data, 0, 4) === '0000') {
            return '';
        }
        return date($hora ? 'd/m/Y H:i' : 'd/m/Y', strtotime($data));
    }
}
