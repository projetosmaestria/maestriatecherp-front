<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Estoque > Comparativo de estoque entre setores (desktop uRelEstoqueComparativoSetores.pas e
 * relatorioEstoqueComparativoSetores.fr3; o desktop não pedia permissão, aqui vale a 051.02 dos relatórios de estoque
 * por setor). O que o setor de destino tirou do estoque no período e quanto o setor de origem consegue repor, produto a
 * produto. O cálculo é da API (/comparativo_setores); esta tela tem os filtros, a grid e a exportação em PDF (como o
 * fr3), Excel e CSV com todos os produtos dos filtros.
 */
class Sector_comparison extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Estoque > 051 - Produtos nos setores > Relatórios
    private const PERMISSAO = '051.02';

    private const SITUACOES = ['todas' => 'Todas', 'negativo' => 'Negativo', 'positivo' => 'Positivo', 'zerado' => 'Zerado'];
    private const UNIDADES = ['base' => 'Unidade base', 'saida' => 'Padrão de saída'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Comparativo de estoque entre setores',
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
        return redirect()->to($anterior && strpos($anterior, 'purchase/sector_comparison') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/purchase/sector_comparison/index.js';
        return $this->tela('purchase/sector_comparison/index');
    }

    /**
     * Exporta todos os produtos dos filtros, em ordem de descrição (como o fr3).
     * GET purchase/sector_comparison/exportar/{csv|xlsx|pdf}?origem=&destino=&data_inicial=&data_final=&situacao=
     *     &unidade=&exibir_zero=&incluir_transferidos=&texto=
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

        $filtros = $this->filtrosDaListagem();
        $dados = $this->listar($filtros);
        if (!isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody($dados->message ?? 'Não foi possível montar o comparativo de estoque entre setores para exportar agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'comparativo-setores-' . date('Ymd-Hi');
        $contexto = $dados->contexto ?? null;
        $descricao = $this->descreverFiltros($filtros, $contexto);

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $descricao);
        }

        $origem = $this->nomeSetor($contexto->origem ?? null);
        $destino = $this->nomeSetor($contexto->destino ?? null);
        $linhas = [[
            'Código', 'Identificação 1', 'Descrição', 'Unidade',
            "Saídas no destino ($destino)", "Estoque atual destino", "Pedidos de venda destino", "Estoque real destino",
            "Estoque atual origem ($origem)", "Pedidos de venda origem", "Estoque real origem",
            'Já transferido da origem no período', 'Saldo a transferir', 'Cadastrado no setor de origem',
        ]];
        foreach ($dados->data as $l) {
            $linhas[] = [
                (int) $l->produto, $l->identificacao_1 ?? '', $l->descricao ?? '', $l->unidade ?? '',
                (float) $l->saidas, (float) $l->destino->atual, (float) $l->destino->pedidos, (float) $l->destino->real,
                (float) $l->origem->atual, (float) $l->origem->pedidos, (float) $l->origem->real,
                (float) $l->transferido, (float) $l->a_transferir, !empty($l->origem->cadastrado) ? 'Sim' : 'Não',
            ];
        }
        // Identificação e unidade como texto no Excel (colunas 1-based)
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Comparativo entre setores', $linhas, $descricao, [2, 4], 'D2');
    }

    /**
     * PDF como o relatorioEstoqueComparativoSetores.fr3: produto, unidade, bloco do DESTINO (saídas, atual, pedidos,
     * real), bloco da ORIGEM (atual, pedidos, real) e o saldo a TRANSFERIR, com o total de itens. Tabelas em blocos
     * de 50 linhas e sem aninhar (dompdf).
     */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, string $descricao)
    {
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => self::quantidade($v);
        $contexto = $dados->contexto ?? null;
        $comTransferido = !empty($contexto->incluir_transferidos);

        $cab = '<tr><th rowspan="2" style="width:9%">Identif. 1</th><th rowspan="2" style="width:' . ($comTransferido ? 26 : 30) . '%">Produto</th><th rowspan="2" style="width:4%">Unid.</th>'
            . '<th colspan="4" class="bloco">DESTINO: ' . $e($this->nomeSetor($contexto->destino ?? null)) . '</th>'
            . '<th colspan="3" class="bloco">ORIGEM: ' . $e($this->nomeSetor($contexto->origem ?? null)) . '</th>'
            . ($comTransferido ? '<th rowspan="2" class="num" style="width:7%">Já transferido</th>' : '')
            . '<th rowspan="2" class="num destaque" style="width:8%">Saldo a TRANSFERIR</th></tr>'
            . '<tr><th class="num">Saídas</th><th class="num">Atual</th><th class="num">Pedidos</th><th class="num">Real</th>'
            . '<th class="num">Atual</th><th class="num">Pedidos</th><th class="num">Real</th></tr>';

        $linhas = [];
        foreach ($dados->data as $l) {
            $avisos = [];
            if (empty($l->origem->cadastrado)) $avisos[] = 'sem cadastro no setor de origem';
            if (empty($l->ativo)) $avisos[] = 'inativo';
            $linhas[] = '<tr><td>' . $e($l->identificacao_1 ?? '') . '</td>'
                . '<td>' . (int) $l->produto . ' - ' . $e($l->descricao ?? '') . ($avisos ? '<br><small>' . $e(implode(' · ', $avisos)) . '</small>' : '') . '</td>'
                . '<td>' . $e($l->unidade ?? '') . '</td>'
                . '<td class="num">' . $q($l->saidas) . '</td><td class="num">' . $q($l->destino->atual) . '</td>'
                . '<td class="num">' . $q($l->destino->pedidos) . '</td><td class="num">' . $q($l->destino->real) . '</td>'
                . '<td class="num">' . $q($l->origem->atual) . '</td><td class="num">' . $q($l->origem->pedidos) . '</td>'
                . '<td class="num">' . $q($l->origem->real) . '</td>'
                . ($comTransferido ? '<td class="num">' . $q($l->transferido) . '</td>' : '')
                . '<td class="num destaque"><b>' . $q($l->a_transferir) . '</b></td></tr>';
        }

        $t = $dados->totais ?? null;
        $total = (int) ($t->produtos ?? count($dados->data));
        $corpo = '';
        $blocos = array_chunk($linhas, 50);
        foreach ($blocos as $bloco) {
            $corpo .= '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . implode('', $bloco) . '</tbody></table>';
        }
        if (!$linhas) {
            $corpo .= '<p>Nenhum produto com os filtros escolhidos.</p>';
        }
        $corpo .= '<p class="num"><b>Total de itens: ' . $total . '</b>'
            . ($t ? ' · com saldo a transferir: ' . (int) $t->com_saldo : '') . '</p>'
            . '<p><small>Saídas = faturamento e transferências de saída do destino no período. Saldo a transferir = o menor entre as saídas e o estoque real da origem.'
            . ' Quantidades na ' . ($contexto && ($contexto->unidade ?? '') === 'saida' ? 'unidade padrão de saída' : 'unidade base') . ' de cada produto.</small></p>';
        $estilos = '.tabela{width:100%;border-collapse:collapse;font-size:8px;margin-bottom:6px}'
            . '.tabela th{background:#eef2f6;text-align:left;padding:3px;border:1px solid #d8dee6}.tabela th.bloco{text-align:center;color:#1e1d3f}'
            . '.tabela td{border-bottom:1px solid #e5e7eb;padding:3px;vertical-align:top}.num{text-align:right}.tabela th.num{text-align:right}'
            . '.tabela small{color:#6b7280}.tabela tbody tr:nth-child(even) td{background:#f8fafc}.destaque{background:#fff7e6 !important}';
        return $exportacao->pdf($arquivo, 'Estoque comparativo entre setores', [], [], $descricao, 'landscape',
            ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($dados->data)]);
    }

    private function filtrosDaListagem(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $numero = fn($nome) => ctype_digit($g($nome)) ? $g($nome) : '';
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        return [
            'origem'               => $numero('origem'),
            'destino'              => $numero('destino'),
            'data_inicial'         => $data('data_inicial'),
            'data_final'           => $data('data_final'),
            'situacao'             => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : 'todas',
            'unidade'              => array_key_exists($g('unidade'), self::UNIDADES) ? $g('unidade') : 'base',
            'exibir_zero'          => strtoupper($g('exibir_zero')) === 'S' ? 'S' : '',
            'incluir_transferidos' => strtoupper($g('incluir_transferidos')) === 'S' ? 'S' : '',
            'texto'                => mb_substr($g('texto'), 0, 100),
        ];
    }

    private function listar(array $filtros)
    {
        $resposta = $this->curl->request('GET', 'comparativo_setores/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge(array_filter($filtros, fn($v) => $v !== ''), ['offset' => 0, 'limit' => -1]),
        ]);
        $corpo = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 ? $corpo : (object) ['message' => $corpo->message ?? null];
    }

    private function nomeSetor($setor): string
    {
        if (!$setor) return '';
        return (int) $setor->codigo . ' - ' . ($setor->nome ?? '') . (($setor->empresa ?? '') !== '' ? ' (' . $setor->empresa . ')' : '');
    }

    /** Filtros como o cabeçalho do fr3 (origem e situação; destino e período) e as opções da tela. */
    private function descreverFiltros(array $f, $contexto): string
    {
        $data = fn($d) => $d ? date('d/m/Y', strtotime($d)) : '';
        $partes = [
            'Setor de origem: ' . $this->nomeSetor($contexto->origem ?? null) . ' · Situação do estoque: ' . self::SITUACOES[$f['situacao']],
            'Setor de destino: ' . $this->nomeSetor($contexto->destino ?? null) . ' · Período de movimentação: '
                . $data($contexto->data_inicial ?? $f['data_inicial']) . ' a ' . $data($contexto->data_final ?? $f['data_final']),
            'Quantidades: ' . mb_strtolower(self::UNIDADES[$f['unidade']]),
        ];
        if ($f['exibir_zero'] === 'S') $partes[] = 'Com saldo a transferir zero';
        if ($f['incluir_transferidos'] === 'S') $partes[] = 'Com produtos já transferidos da origem para o destino no período';
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        return implode(' · ', $partes);
    }

    private static function quantidade($valor): string
    {
        $v = (float) $valor;
        $casas = strlen(rtrim(substr(strrchr(number_format($v, 4, '.', ''), '.'), 1), '0'));
        return number_format($v, $casas, ',', '.');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
