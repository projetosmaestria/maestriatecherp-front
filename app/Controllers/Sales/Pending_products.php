<?php

namespace App\Controllers\Sales;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Relatórios gerenciais > Produtos pendentes (desktop VENDAS/RelProdVendidos.pas, permissão 025): itens de
 * pedidos de venda que ainda faltam entregar, na unidade base, com o estoque e o que ele atende (estoque distribuído do
 * pedido mais antigo para o mais novo). A lista é montada na API (/produtos_pendentes); esta tela tem filtros,
 * agrupamento, filtro avançado, colunas, exportação e "Mais ações" (abrir pedido, abrir produto, estoque por setor).
 * Exportação com 025.01 (o desktop só tem "Acessar"), com todos os itens dos filtros; custos só com 009.11.
 */
class Pending_products extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Relatório Gerencial > 025 - Relatório de produtos pendentes
    private const PERMISSAO_CONSULTAR = '025.01';

    private const SITUACOES = ['AI' => 'Em aberto (aprovação integral)', 'AP' => 'Em aberto (aprovação parcial)', 'FP' => 'Faturado parcialmente'];
    private const TIPOS_DATA = ['cadastro' => 'Cadastro', 'pedido' => 'Finalização do pedido', 'previsao' => 'Previsão de entrega'];
    private const ATENDIMENTOS = ['atende' => 'O estoque atende o item', 'parcial' => 'Estoque atende em parte', 'sem' => 'Sem estoque', 'completo' => 'Só pedidos completos'];
    private const AGRUPAMENTOS = ['pedido' => 'Pedido', 'produto' => 'Produto (consolidado)', 'cliente' => 'Cliente', 'transportadora' => 'Transportadora', 'vendedor' => 'Vendedor'];
    private const DESTACADOS = ['mostrar' => 'Com os destacados', 'ocultar' => 'Sem os destacados', 'descontar' => 'Sem os destacados, descontados do estoque'];
    private const NOMES_ATENDIMENTO = ['atende' => 'Atende', 'parcial' => 'Parcial', 'sem' => 'Sem estoque'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Produtos pendentes',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'sales/pending_products') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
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
        $this->scripts_m[] = '/dist/js/sales/pending_products/index.js';
        return $this->tela('sales/pending_products/index');
    }

    /**
     * Exporta os itens com os mesmos filtros e ordem da grid (todos os registros).
     * GET sales/pending_products/exportar/{csv|xlsx|pdf}?texto=&tipo_data=&data_inicial=&data_final=&situacoes=&atendimento=
     *     &agrupar=&cliente=&vendedor=&transportadora=&ult_fornecedor=&filial=&setor=&grupo=&marca=&destacados=&avancado=
     *     &avancado_texto=&colunas=&ordem=&direcao=&selecionados= (+ *_nome para descrever os filtros)
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $filtros = $this->filtrosDaListagem();
        $dados = $this->listar($filtros);
        if (!isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível montar o relatório de produtos pendentes para exportar agora. Volte e tente novamente.');
        }
        // Só os marcados na grid, quando houver
        $selecionados = array_filter(explode(',', (string) $this->request->getGet('selecionados')), fn($c) => $c !== '');
        if ($selecionados) {
            $marcados = array_flip($selecionados);
            $dados->data = array_values(array_filter($dados->data, fn($l) => isset($marcados[(string) $l->chave])));
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'produtos-pendentes-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $dados->contexto ?? null, count($selecionados));
        $verCustos = !empty($dados->contexto->ver_custos);

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $filtros['agrupar'], $descricaoFiltros, $verCustos);
        }

        $agrupado = $filtros['agrupar'] !== 'produto';
        if ($filtros['colunas'] !== '') {
            $linhas = $exportacao->linhasDasColunas('produtos_pendentes', explode(',', $filtros['colunas']), $dados->data, $colunasTexto, [
                'produto_pendente' => fn($c) => [
                    ['Código', fn($o) => (int) $o->produto, false],
                    ['Produto', fn($o) => $o->descricao ?? '', true],
                ],
                'pedido_pendente' => fn($c) => $agrupado
                    ? [['Pedido', fn($o) => (int) $o->pedido, false]]
                    : [['Pedidos', fn($o) => (int) ($o->pedidos_qtd ?? 0), false]],
                'cliente_pendente' => fn($c) => [
                    ['Cliente', fn($o) => $o->cliente_nome ?? '', true],
                    ['Razão social', fn($o) => $o->cliente_razao ?? '', true],
                ],
                'atendimento' => fn($c) => [
                    ['Atendimento', fn($o) => self::NOMES_ATENDIMENTO[$o->atendimento ?? ''] ?? '', false],
                    ['Estoque atende', fn($o) => (float) ($o->atendivel ?? 0), false],
                ],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Produtos pendentes', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $cab = ['Código', 'Produto', 'Pedido', 'Cliente', 'Data do pedido', 'Unidade', 'Pendente', 'Estoque', 'Atendimento', 'Estoque atende'];
        if ($verCustos) array_push($cab, 'Último custo', 'Custo do pendente');
        $linhas = [$cab];
        foreach ($dados->data as $o) {
            $linha = [
                (int) $o->produto, $o->descricao ?? '', $agrupado ? (int) $o->pedido : (($o->pedidos_qtd ?? 0) . ' pedido(s)'), $o->cliente_nome ?? '',
                self::data($o->data_pedido ?? ''), $o->unidade ?? '', (float) $o->pendente, (float) $o->estoque,
                self::NOMES_ATENDIMENTO[$o->atendimento ?? ''] ?? '', (float) $o->atendivel,
            ];
            if ($verCustos) array_push($linha, (float) $o->ult_custo, (float) $o->custo_total);
            $linhas[] = $linha;
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Produtos pendentes', $linhas, $descricaoFiltros, [2, 4, 6], 'C2');
    }

    /** Relatório em PDF agrupado como na tela, com subtotais por grupo e o total geral (estoque de cada produto uma vez). */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, string $agrupar, string $descricaoFiltros, bool $verCustos)
    {
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => self::quantidade($v);
        $m = fn($v) => number_format((float) $v, 2, ',', '.');
        $consolidado = $agrupar === 'produto';

        $grupos = [];
        foreach ($dados->data as $o) {
            $grupos[$consolidado ? '' : (string) ($o->agrupamento ?? '')][] = $o;
        }

        $cab = '<tr><th style="width:34%">Produto</th>' . ($agrupar === 'pedido' ? '' : '<th>' . ($consolidado ? 'Pedidos' : 'Pedido') . '</th>')
            . ($agrupar === 'cliente' ? '' : '<th>Cliente</th>') . '<th>Data do pedido</th><th class="num">Pendente</th><th class="num">Estoque</th><th>Atendimento</th>'
            . ($verCustos ? '<th class="num">Últ. custo</th><th class="num">Custo do pendente</th>' : '') . '</tr>';
        $colunas = 7 - ($agrupar === 'pedido' ? 1 : 0) - ($agrupar === 'cliente' ? 1 : 0) + ($verCustos ? 2 : 0);

        $corpo = '';
        foreach ($grupos as $chave => $itens) {
            $linhas = '';
            $estoques = [];
            $pendente = 0;
            $custo = 0;
            foreach ($itens as $o) {
                $pendente += (float) $o->pendente;
                $custo += (float) ($o->custo_total ?? 0);
                $estoques[(int) $o->produto] = (float) $o->estoque;
                $sub = array_filter([$o->identificacao_1 ?? '', $o->referencia ?? '', $o->complemento ?? '']);
                $linhas .= '<tr><td><b>' . $e($o->produto . ' - ' . $o->descricao) . '</b>' . ($sub ? '<br><small>' . $e(implode(' · ', $sub)) . '</small>' : '') . '</td>'
                    . ($agrupar === 'pedido' ? '' : '<td>' . ($consolidado ? $e(($o->pedidos_qtd ?? 0) == 1 ? $o->pedido : ($o->pedidos_qtd . ' pedidos')) : $e($o->pedido)) . '</td>')
                    . ($agrupar === 'cliente' ? '' : '<td>' . $e($o->cliente_nome ?? '') . '</td>')
                    . '<td>' . $e(self::data($o->data_pedido ?? '')) . '</td>'
                    . '<td class="num">' . $q($o->pendente) . ' ' . $e($o->unidade ?? '') . '</td><td class="num">' . $q($o->estoque) . '</td>'
                    . '<td>' . $e(self::NOMES_ATENDIMENTO[$o->atendimento ?? ''] ?? '') . (($o->atendimento ?? '') === 'parcial' ? ' <small>(' . $q($o->atendivel) . ')</small>' : '') . '</td>'
                    . ($verCustos ? '<td class="num">' . $m($o->ult_custo) . '</td><td class="num">' . $m($o->custo_total) . '</td>' : '') . '</tr>';
            }
            $nome = $chave !== '' ? (string) ($itens[0]->agrupamento_nome ?? '') : '';
            $rodape = '<tr><td colspan="' . ($colunas - 3 - ($verCustos ? 2 : 0)) . '" class="num"><b>' . ($nome !== '' ? 'Total do grupo' : 'Total') . '</b></td>'
                . '<td class="num"><b>' . $q($pendente) . '</b></td><td class="num"><b>' . $q(array_sum($estoques)) . '</b></td><td></td>'
                . ($verCustos ? '<td></td><td class="num"><b>' . $m($custo) . '</b></td>' : '') . '</tr>';
            $corpo .= ($nome !== '' ? '<h3 class="grupo">' . $e($nome) . ' <small>(' . count($itens) . ' ' . (count($itens) === 1 ? 'item' : 'itens') . ')</small></h3>' : '')
                . '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . $linhas . '</tbody><tfoot>' . $rodape . '</tfoot></table>';
        }
        if (!$consolidado && count($grupos) > 1 && isset($dados->totais)) {
            $t = $dados->totais;
            $corpo .= '<p class="num"><b>Total geral: ' . $q($t->pendente) . ' pendente · estoque ' . $q($t->estoque) . ' (cada produto uma vez)'
                . ($verCustos ? ' · custo do pendente ' . $m($t->custo_total) : '') . '</b></p>';
        }
        $corpo .= '<p><small>Quantidades na unidade base do produto. Atendimento: estoque distribuído do pedido mais antigo para o mais novo, entre todos os pedidos pendentes.'
            . ($verCustos ? ' Custo do pendente = pendente × último custo.' : '') . '</small></p>';
        $estilos = '.grupo{font-size:11px;margin:10px 0 4px;color:#375265}.tabela{width:100%;border-collapse:collapse;font-size:8.5px}'
            . '.tabela th{background:#eef2f6;text-align:left;padding:3px}.tabela td{border-bottom:1px solid #e5e7eb;padding:3px;vertical-align:top}'
            . '.num{text-align:right}.tabela small{color:#6b7280}.tabela tfoot td{border-top:1px solid #9ca3af}';
        return $exportacao->pdf($arquivo, 'Produtos pendentes', [], [], $descricaoFiltros, 'landscape', ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($dados->data)]);
    }

    private function filtrosDaListagem(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $lista = fn($nome) => preg_match('/^[\d,]+$/', $g($nome)) ? $g($nome) : '';
        $numero = fn($nome) => ctype_digit($g($nome)) ? $g($nome) : '';
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        return [
            'texto'          => $g('texto'),
            'tipo_data'      => array_key_exists($g('tipo_data'), self::TIPOS_DATA) ? $g('tipo_data') : 'pedido',
            'data_inicial'   => $data('data_inicial'),
            'data_final'     => $data('data_final'),
            'situacoes'      => preg_match('/^(AI|AP|FP)(,(AI|AP|FP))*$/', $g('situacoes')) ? $g('situacoes') : '',
            'atendimento'    => array_key_exists($g('atendimento'), self::ATENDIMENTOS) ? $g('atendimento') : '',
            'agrupar'        => array_key_exists($g('agrupar'), self::AGRUPAMENTOS) ? $g('agrupar') : 'pedido',
            'cliente'        => $numero('cliente'),
            'vendedor'       => $numero('vendedor'),
            'transportadora' => $numero('transportadora'),
            'ult_fornecedor' => $numero('ult_fornecedor'),
            'filial'         => $numero('filial'),
            'setor'          => $numero('setor'),
            'grupo'          => $lista('grupo'),
            'marca'          => $lista('marca'),
            'destacados'     => array_key_exists($g('destacados'), self::DESTACADOS) ? $g('destacados') : 'mostrar',
            'avancado'       => $g('avancado'),
            'colunas'        => preg_match('/^[a-z0-9_,]+$/', $g('colunas')) ? $g('colunas') : '',
            'ordem'          => preg_match('/^[a-z0-9_]+$/', $g('ordem')) ? $g('ordem') : 'descricao',
            'direcao'        => $g('direcao') === 'desc' ? 'desc' : 'asc',
        ];
    }

    private function listar(array $filtros)
    {
        $consulta = array_diff_key($filtros, ['ordem' => 1, 'direcao' => 1]);
        $resposta = $this->curl->request('GET', 'produtos_pendentes/', [
            'http_errors' => false,
            'timeout' => 180,
            'query' => array_merge(array_filter($consulta, fn($v) => $v !== ''), [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $filtros['ordem'], 'ordem' => $filtros['direcao']]]),
            ]),
        ]);
        return $resposta->getStatusCode() === 200 ? json_decode((string) $resposta->getBody()) : null;
    }

    private function descreverFiltros(array $f, $contexto, int $selecionados): string
    {
        $nome = fn($campo) => trim((string) $this->request->getGet($campo . '_nome'));
        $partes = ['Agrupado por ' . mb_strtolower(self::AGRUPAMENTOS[$f['agrupar']])];
        if ($selecionados) $partes[] = $selecionados . ' ' . ($selecionados === 1 ? 'item selecionado' : 'itens selecionados');
        if ($f['data_inicial'] !== '' || $f['data_final'] !== '') {
            $partes[] = self::TIPOS_DATA[$f['tipo_data']] . ': ' . ($f['data_inicial'] !== '' ? self::data($f['data_inicial']) : '…') . ' a ' . ($f['data_final'] !== '' ? self::data($f['data_final']) : '…');
        }
        $situacoes = $f['situacoes'] !== '' ? explode(',', $f['situacoes']) : array_keys(self::SITUACOES);
        if (count($situacoes) < count(self::SITUACOES)) {
            $partes[] = 'Situação: ' . implode(', ', array_map(fn($s) => self::SITUACOES[$s], $situacoes));
        }
        if ($f['atendimento'] !== '') $partes[] = self::ATENDIMENTOS[$f['atendimento']];
        foreach (['cliente' => 'Cliente', 'vendedor' => 'Vendedor', 'transportadora' => 'Transportadora', 'ult_fornecedor' => 'Último fornecedor', 'filial' => 'Empresa'] as $campo => $rotulo) {
            if ($f[$campo] !== '') $partes[] = $rotulo . ': ' . ($nome($campo) !== '' ? $nome($campo) : $f[$campo]);
        }
        if ($f['grupo'] !== '') $partes[] = 'Grupo: ' . ($nome('grupo') !== '' ? $nome('grupo') : $f['grupo']);
        if ($f['marca'] !== '') $partes[] = 'Marca: ' . ($nome('marca') !== '' ? $nome('marca') : $f['marca']);
        $setores = $contexto && !empty($contexto->setores) ? implode(', ', array_map(fn($s) => $s->nome, $contexto->setores)) : '';
        $partes[] = ($f['setor'] !== '' ? 'Setor: ' : 'Estoque dos setores: ') . ($setores !== '' ? $setores : 'nenhum');
        if ($f['destacados'] !== 'mostrar') $partes[] = self::DESTACADOS[$f['destacados']];
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') {
            $texto = trim((string) $this->request->getGet('avancado_texto'));
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($texto !== '' ? $texto : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    private static function data(string $iso): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $iso, $m) && $m[1] > '1900' ? "$m[3]/$m[2]/$m[1]" : '';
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
