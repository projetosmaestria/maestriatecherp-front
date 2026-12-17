<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras e Estoque > Estoque > Movimentação por intervalo (desktop VENDAS/CurvaABC.pas, TForm_CurvaABC; permissão
 * 030.01). Entradas e saídas de faturamento de cada produto em até seis intervalos de datas, com os totais, o saldo e o
 * estoque atual. Consulta na API (/movimentacao_intervalos); esta tela tem os filtros, a grid e a exportação.
 */
class Interval_movement extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Estoque > Relatórios > 030 - Movimentação de produtos por intervalo > Acessar
    private const PERMISSAO = '030.01';
    private const FORMATOS = ['csv', 'xlsx', 'pdf'];
    // Filtros repassados à API (ela valida cada um), com o formato que cada um pode ter
    private const FILTROS = [
        'intervalos' => '/^[0-9:,\-]{1,140}$/',
        'transacoes' => '/^[0-9:,]{1,600}$/',
        'filial' => '/^[0-9]{1,6}$/',
        'produto' => '/^[0-9A-Za-z_\-]{1,40}$/',
        'grupo' => '/^[0-9]{1,9}$/',
        'subgrupo' => '/^[0-9:]{1,20}$/',
        'marca' => '/^[0-9]{1,9}$/',
        'categoria' => '/^[0-9]{1,9}$/',
        'fornecedor' => '/^[0-9A-Za-z_\-]{1,40}$/',
        'identificacao' => '/^[a-z_]{1,20}$/',
        'unidade' => '/^[a-z_]{1,20}$/',
    ];
    private const ROTULOS = ['filial' => 'Empresa', 'produto' => 'Produto', 'transacoes' => 'Transações', 'fornecedor' => 'Fornecedor', 'grupo' => 'Grupo',
        'subgrupo' => 'Subgrupo', 'marca' => 'Marca', 'categoria' => 'Categoria'];
    private const UNIDADES = ['base' => 'unidade base', 'saida' => 'unidade padrão de saída', 'entrada' => 'unidade padrão de entrada'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Movimentação por intervalo',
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
        return redirect()->to($anterior && strpos($anterior, 'purchase/interval_movement') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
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
        $this->scripts_m[] = '/dist/js/purchase/interval_movement/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/interval_movement/index', $this->context);
    }

    /**
     * Exporta o filtro todo.
     * GET purchase/interval_movement/exportar/{csv|xlsx|pdf}?intervalos=&filial=&... (+ *_nome para descrever os filtros)
     */
    public function exportar($formato = 'pdf')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, self::FORMATOS, true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }

        $filtros = $this->filtrosDaRequisicao();
        $dados = $this->consultar($filtros);
        if (!isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody(strip_tags($dados->message ?? 'Não foi possível montar a movimentação por intervalo agora. Volte e tente novamente.'));
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'movimentacao-por-intervalo-' . date('Ymd-Hi');
        $titulo = 'Movimentação de produtos por intervalo';
        $descricao = $this->descreverFiltros($filtros, $dados->contexto);
        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $titulo, $dados, $descricao);
        }
        $linhas = $this->linhas($dados);
        // Referência e código de barras como texto no Excel (colunas a partir de 1)
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [3, 4], 'C2');
    }

    /** Uma linha por produto: entradas e saídas de cada intervalo, totais, saldo e estoque atual. */
    private function linhas($dados): array
    {
        $cab = ['Produto', 'Descrição', 'Referência', 'Código de barras', 'Unidade'];
        foreach ($dados->contexto->intervalos as $iv) {
            $periodo = self::data($iv->inicio) . ' a ' . self::data($iv->fim);
            $cab[] = 'Entradas ' . $periodo;
            $cab[] = 'Saídas ' . $periodo;
        }
        $linhas = [array_merge($cab, ['Total de entradas', 'Total de saídas', 'Saldo', 'Estoque atual'])];
        foreach ($dados->data as $l) {
            $linha = [(int) $l->produto, $l->descricao ?? '', $l->referencia ?? '', $l->codigo_barras ?? '', $l->unidade ?? ''];
            foreach ($l->intervalos as $iv) {
                $linha[] = (float) $iv->entradas;
                $linha[] = (float) $iv->saidas;
            }
            $linhas[] = array_merge($linha, [(float) $l->entradas, (float) $l->saidas, (float) $l->saldo, (float) $l->estoque_atual]);
        }
        // Total geral só na unidade base (com outra unidade os produtos podem ter unidades diferentes)
        $t = $dados->totais_base ?? null;
        if ($t && ($dados->contexto->unidade ?? 'base') === 'base') {
            $total = ['', 'Total geral (unidade base)', '', '', ''];
            foreach ($t->intervalos as $iv) {
                $total[] = (float) $iv->entradas;
                $total[] = (float) $iv->saidas;
            }
            $linhas[] = array_merge($total, [(float) $t->entradas, (float) $t->saidas, (float) $t->saldo, '']);
        }
        return $linhas;
    }

    /** PDF: uma linha por produto, com entradas e saídas de cada intervalo. Tabelas de até 50 linhas (dompdf). */
    private function pdf(Exportacao $exportacao, string $arquivo, string $titulo, $dados, string $descricao)
    {
        ini_set('memory_limit', '1024M');
        set_time_limit(300);
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => (float) $v ? self::quantidade($v) : '';
        $intervalos = $dados->contexto->intervalos;

        $cab1 = '<tr><th rowspan="2">Produto</th><th rowspan="2" style="width:4%">Unid.</th>';
        $cab2 = '<tr>';
        foreach ($intervalos as $iv) {
            $cab1 .= '<th colspan="2" class="centro">' . self::data($iv->inicio) . ' a ' . self::data($iv->fim) . '</th>';
            $cab2 .= '<th class="num">Entr.</th><th class="num">Saídas</th>';
        }
        $cab1 .= '<th colspan="2" class="centro">Total</th><th rowspan="2" class="num">Saldo</th><th rowspan="2" class="num">Estoque atual</th></tr>';
        $cab2 .= '<th class="num">Entr.</th><th class="num">Saídas</th></tr>';

        $linhasHtml = [];
        foreach ($dados->data as $l) {
            $html = '<tr><td>' . (int) $l->produto . ' - ' . $e($l->descricao) . ($l->referencia ? ' <small>(' . $e($l->referencia) . ')</small>' : '') . '</td><td>' . $e($l->unidade) . '</td>';
            foreach ($l->intervalos as $iv) {
                $html .= '<td class="num">' . $q($iv->entradas) . '</td><td class="num">' . $q($iv->saidas) . '</td>';
            }
            $linhasHtml[] = $html . '<td class="num">' . $q($l->entradas) . '</td><td class="num">' . $q($l->saidas) . '</td>'
                . '<td class="num"><b>' . self::quantidade($l->saldo) . '</b></td><td class="num">' . self::quantidade($l->estoque_atual) . '</td></tr>';
        }
        $corpo = '';
        foreach (array_chunk($linhasHtml, 50) as $bloco) {
            $corpo .= '<table class="tabela"><thead>' . $cab1 . $cab2 . '</thead><tbody>' . implode('', $bloco) . '</tbody></table>';
        }
        $t = $dados->totais_base ?? null;
        $totais = $t ? ' · Entradas: ' . self::quantidade($t->entradas) . ' · Saídas: ' . self::quantidade($t->saidas) . ' · Saldo: ' . self::quantidade($t->saldo) . ' (unidade base)' : '';
        $corpo .= '<p class="num"><b>Total geral: ' . (int) $dados->total . ' produtos' . $totais . '</b></p>'
            . '<p><small>Faturamento que movimentou o estoque, sem notas canceladas, pela data do movimento. Estoque atual dos setores que compõem o estoque atual.</small></p>';
        $estilos = '.tabela{width:100%;border-collapse:collapse;font-size:7.5px}.tabela th{background:#eef2f6;text-align:left;padding:3px}.tabela th.num{text-align:right}'
            . '.tabela th.centro{text-align:center;border-bottom:1px solid #cbd5e1}.tabela td{padding:2px 3px;vertical-align:top;border-bottom:1px dotted #e2e8f0}'
            . '.num{text-align:right}.tabela small{color:#6b7280}';
        return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', ['corpo' => $corpo, 'estilos' => $estilos, 'total' => (int) $dados->total]);
    }

    /* ------------------------------------------------------------ apoio */

    private function filtrosDaRequisicao(): array
    {
        $filtros = [];
        foreach (self::FILTROS as $nome => $formato) {
            $valor = trim((string) $this->request->getGet($nome));
            if ($valor !== '' && preg_match($formato, $valor)) {
                $filtros[$nome] = $valor;
            }
        }
        return $filtros;
    }

    private function consultar(array $filtros)
    {
        $resposta = $this->curl->request('GET', 'movimentacao_intervalos/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge($filtros, ['offset' => 0, 'limit' => -1]),
        ]);
        $corpo = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 ? $corpo : (object) ['message' => $corpo->message ?? null];
    }

    private function descreverFiltros(array $f, $contexto): string
    {
        $nome = fn($campo) => trim((string) $this->request->getGet($campo . '_nome'));
        $periodos = array_map(fn($iv) => self::data($iv->inicio) . ' a ' . self::data($iv->fim), $contexto->intervalos ?? []);
        $partes = ['Intervalos: ' . implode('; ', $periodos)];
        foreach (self::ROTULOS as $campo => $rotulo) {
            if (!empty($f[$campo])) $partes[] = $rotulo . ': ' . ($nome($campo) ?: $f[$campo]);
        }
        $partes[] = 'Quantidades na ' . (self::UNIDADES[$contexto->unidade ?? 'base'] ?? self::UNIDADES['base']);
        return implode(' · ', $partes);
    }

    private static function data(string $iso): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $iso, $p) ? "{$p[3]}/{$p[2]}/{$p[1]}" : '';
    }

    private static function quantidade($v): string
    {
        $texto = number_format((float) $v, 4, ',', '.');
        return rtrim(rtrim($texto, '0'), ',');
    }
}
