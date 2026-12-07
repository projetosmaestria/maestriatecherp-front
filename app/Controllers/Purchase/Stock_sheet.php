<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Estoque > Planilha do estoque geral (desktop VENDAS/RelEstoqueGeral.pas, permissão 061).
 * Estoque atual, geral, real e inventariado, a receber, pedidos de venda, movimentos e vendas do período e valores de
 * cada produto, só com os setores das empresas liberadas. A lista e o resumo agrupado são montados na API
 * (/planilha_estoque); esta tela tem filtros, agrupamento, filtro avançado, colunas, prévia do produto e exportação
 * (o desktop só tem a função 061.01, que vale também para exportar). Custos, LBC e LBV só com 009.11.
 */
class Stock_sheet extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Estoque > Relatórios > 061 - Planilha do estoque geral
    private const PERMISSAO = '061.01';

    private const AGRUPAMENTOS = ['nenhum' => 'Sem agrupamento', 'setor' => 'Setor', 'grupo' => 'Grupo', 'subgrupo' => 'Subgrupo', 'marca' => 'Marca',
        'categoria' => 'Categoria', 'fornecedor' => 'Fornecedor (último)', 'ncm' => 'NCM'];
    private const SITUACOES = ['todas' => 'Todas', 'positivo' => 'Positivo', 'negativo' => 'Negativo', 'zerado' => 'Zerado'];
    private const TIPOS_ESTOQUE = ['atual' => 'atual', 'real' => 'real', 'inventario' => 'inventariado'];
    private const CADASTRO = ['todos' => 'Todos', 'ativos' => 'Ativos', 'inativos' => 'Inativos'];
    private const UNIDADES = ['saida' => 'padrão de saída', 'entrada' => 'padrão de entrada', 'base' => 'unidade base'];

    // Prévia: sem a permissão o item aparece e o clique mostra o aviso
    private const AVISOS = ['ver-produto' => '009.01', 'editar-produto' => '009.03'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Planilha do estoque geral',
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
        return redirect()->to($anterior && strpos($anterior, 'purchase/stock_sheet') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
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
        $this->scripts_m[] = '/dist/js/purchase/stock_sheet/index.js';
        $this->context['avisos'] = self::AVISOS;
        return $this->tela('purchase/stock_sheet/index');
    }

    /**
     * Exporta com os mesmos filtros e ordem da grid: os produtos (todos ou os marcados) ou, agrupado, o resumo por grupo.
     * GET purchase/stock_sheet/exportar/{csv|xlsx|pdf}?<filtros da tela>&avancado_texto=&colunas=&ordem=&direcao=&selecionados=
     *     (+ *_nome para descrever os filtros)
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
        $selecionados = array_values(array_filter(explode(',', (string) $this->request->getGet('selecionados')), fn($c) => ctype_digit($c)));
        $dados = $this->listar($filtros, $selecionados);
        if (!isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody($dados->message ?? 'Não foi possível montar a planilha do estoque geral para exportar agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'planilha-estoque-geral-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $dados->contexto ?? null, count($selecionados));
        $verCustos = !empty($dados->contexto->ver_custos);
        $resumo = ($dados->modo ?? '') === 'resumo';

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $descricao, $verCustos, $resumo);
        }

        if ($resumo) {
            $linhas = [$this->cabecalhoResumo($dados->contexto->agrupar_nome ?? 'Grupo', $verCustos)];
            foreach ($dados->data as $g) $linhas[] = $this->linhaResumo($g, $verCustos);
            if (isset($dados->totais)) $linhas[] = $this->linhaResumo((object) array_merge((array) $dados->totais, ['nome' => 'Total geral']), $verCustos);
            return $formato === 'csv'
                ? $exportacao->csv($arquivo, $linhas)
                : $exportacao->xlsx($arquivo, 'Planilha do estoque geral', $linhas, $descricao, [1], 'B2');
        }

        if ($filtros['colunas'] !== '') {
            $linhas = $exportacao->linhasDasColunas('planilha_estoque', explode(',', $filtros['colunas']), $dados->data, $colunasTexto, [
                'produto_planilha' => fn($c) => [
                    ['Código', fn($o) => (int) $o->produto, false],
                    ['Produto', fn($o) => $o->descricao ?? '', true],
                ],
                'situacao_estoque' => fn($c) => [[$c->rotulo, fn($o) => self::SITUACOES[$o->situacao_atual ?? ''] ?? '', false]],
                'percentual' => fn($c) => [[$c->rotulo, fn($o) => isset($o->{$c->dado}) ? (float) $o->{$c->dado} : '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Planilha do estoque geral', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }

        // Sem as colunas da grid: as colunas marcadas de início no desktop, mais os valores
        $cab = ['Código', 'Produto', 'Unidade', 'Estoque atual', 'Estoque geral', 'Estoque real', 'Situação', 'Preço da tabela', 'Total pelo preço'];
        if ($verCustos) array_push($cab, 'Custo médio', 'Total pelo custo médio');
        $linhas = [$cab];
        foreach ($dados->data as $o) {
            $linha = [(int) $o->produto, $o->descricao ?? '', $o->unidade ?? '', (float) $o->estoque_atual, (float) $o->estoque_geral, (float) $o->estoque_real,
                self::SITUACOES[$o->situacao_atual ?? ''] ?? '', (float) $o->preco, (float) $o->valor_preco];
            if ($verCustos) array_push($linha, (float) $o->custo_medio, (float) $o->valor_custo_medio);
            $linhas[] = $linha;
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Planilha do estoque geral', $linhas, $descricao, [2, 3], 'C2');
    }

    private function cabecalhoResumo(string $agrupar, bool $verCustos): array
    {
        $cab = [$agrupar, 'Produtos', 'Estoque atual', 'Estoque geral', 'Estoque real', 'Estoque inventariado', 'A receber', 'Em pedidos de venda',
            'Entradas', 'Saídas', 'Total pelo preço', 'Venda líquida'];
        if ($verCustos) array_push($cab, 'Total pelo custo médio', 'Custo médio × estoque real', 'Custo das vendas', 'Lucro bruto', '% LBC', '% LBV');
        return $cab;
    }

    private function linhaResumo($g, bool $verCustos): array
    {
        $n = fn($v) => $v === null || $v === '' ? '' : (float) $v;
        $linha = [$g->nome ?? '', (int) ($g->produtos ?? 0), $n($g->estoque_atual ?? 0), $n($g->estoque_geral ?? 0), $n($g->estoque_real ?? 0),
            $n($g->estoque_inventario ?? null), $n($g->a_receber ?? 0), $n($g->pedidos_venda ?? 0), $n($g->entradas ?? 0), $n($g->saidas ?? 0),
            $n($g->valor_preco ?? 0), $n($g->venda_liquida ?? 0)];
        if ($verCustos) array_push($linha, $n($g->valor_custo_medio ?? 0), $n($g->valor_custo_medio_real ?? 0), $n($g->venda_custo ?? 0),
            $n($g->lucro_bruto ?? 0), $n($g->lbc_perc ?? null), $n($g->lbv_perc ?? null));
        return $linha;
    }

    /** PDF: produtos (estoques e valores) ou o resumo agrupado, com a linha de totais. */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, string $descricao, bool $verCustos, bool $resumo)
    {
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => $v === null ? '—' : self::quantidade($v);
        $m = fn($v) => $v === null ? '—' : number_format((float) $v, 2, ',', '.');
        $t = $dados->totais ?? null;

        if ($resumo) {
            $cab = '<tr><th style="width:26%">' . $e($dados->contexto->agrupar_nome ?? 'Grupo') . '</th><th class="num">Produtos</th><th class="num">Estoque atual</th>'
                . '<th class="num">Estoque geral</th><th class="num">Estoque real</th><th class="num">Entradas</th><th class="num">Saídas</th><th class="num">Total pelo preço</th>'
                . '<th class="num">Venda líquida</th>' . ($verCustos ? '<th class="num">Total pelo custo médio</th><th class="num">Lucro bruto</th>' : '') . '</tr>';
            $linha = fn($g, $negrito = false) => '<tr' . ($negrito ? ' class="total"' : '') . '><td>' . $e($g->nome ?? '') . '</td><td class="num">' . (int) ($g->produtos ?? 0) . '</td>'
                . '<td class="num">' . $q($g->estoque_atual ?? 0) . '</td><td class="num">' . $q($g->estoque_geral ?? 0) . '</td><td class="num">' . $q($g->estoque_real ?? 0) . '</td>'
                . '<td class="num">' . $q($g->entradas ?? 0) . '</td><td class="num">' . $q($g->saidas ?? 0) . '</td><td class="num">' . $m($g->valor_preco ?? 0) . '</td>'
                . '<td class="num">' . $m($g->venda_liquida ?? 0) . '</td>' . ($verCustos ? '<td class="num">' . $m($g->valor_custo_medio ?? 0) . '</td><td class="num">' . $m($g->lucro_bruto ?? 0) . '</td>' : '') . '</tr>';
            $corpo = '';
            foreach ($dados->data as $g) $corpo .= $linha($g);
            $rodape = $t ? $linha((object) array_merge((array) $t, ['nome' => 'Total geral']), true) : '';
        } else {
            $cab = '<tr><th style="width:30%">Produto</th><th>Un.</th><th class="num">Estoque atual</th><th class="num">Estoque geral</th><th class="num">Estoque real</th>'
                . '<th class="num">Inventariado</th><th class="num">A receber</th><th class="num">Preço</th><th class="num">Total pelo preço</th>'
                . ($verCustos ? '<th class="num">Custo médio</th><th class="num">Total pelo custo médio</th>' : '') . '</tr>';
            $corpo = '';
            foreach ($dados->data as $o) {
                $sub = array_filter([$o->identificacao_1 ?? '', $o->grupo_nome ?? '', $o->marca_nome ?? '']);
                $neg = (float) $o->estoque_atual < 0 ? ' class="neg"' : '';
                $corpo .= '<tr' . $neg . '><td><b>' . $e($o->produto . ' - ' . $o->descricao) . '</b>' . ($sub ? '<br><small>' . $e(implode(' · ', $sub)) . '</small>' : '') . '</td>'
                    . '<td>' . $e($o->unidade ?? '') . '</td><td class="num">' . $q($o->estoque_atual) . '</td><td class="num">' . $q($o->estoque_geral) . '</td>'
                    . '<td class="num">' . $q($o->estoque_real) . '</td><td class="num">' . $q($o->estoque_inventario) . '</td><td class="num">' . $q($o->a_receber) . '</td>'
                    . '<td class="num">' . $m($o->preco) . '</td><td class="num">' . $m($o->valor_preco) . '</td>'
                    . ($verCustos ? '<td class="num">' . $m($o->custo_medio) . '</td><td class="num">' . $m($o->valor_custo_medio) . '</td>' : '') . '</tr>';
            }
            $rodape = $t ? '<tr class="total"><td colspan="2">Total: ' . (int) $t->produtos . ' ' . ((int) $t->produtos === 1 ? 'produto' : 'produtos') . '</td>'
                . '<td class="num">' . $q($t->estoque_atual) . '</td><td class="num">' . $q($t->estoque_geral) . '</td><td class="num">' . $q($t->estoque_real) . '</td>'
                . '<td class="num">' . $q($t->estoque_inventario) . '</td><td class="num">' . $q($t->a_receber) . '</td><td></td><td class="num">' . $m($t->valor_preco) . '</td>'
                . ($verCustos ? '<td></td><td class="num">' . $m($t->valor_custo_medio) . '</td>' : '') . '</tr>' : '';
        }
        $html = '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . $corpo . '</tbody><tfoot>' . $rodape . '</tfoot></table>'
            . '<p><small>Quantidades na unidade de cada produto (' . $e(self::UNIDADES[$dados->contexto->unidade ?? 'saida'] ?? '') . '); os totais de quantidade somam unidades diferentes, como no desktop. '
            . 'Estoque atual = setores que compõem o estoque atual; geral = todos os setores escolhidos; real = pela fórmula de Parâmetros. Valores totais = valor da unidade base × estoque.</small></p>';
        $estilos = '.tabela{width:100%;border-collapse:collapse;font-size:8px}.tabela th{background:#eef2f6;text-align:left;padding:3px}'
            . '.tabela td{border-bottom:1px solid #e5e7eb;padding:3px;vertical-align:top}.num{text-align:right}.tabela th.num{text-align:right}'
            . '.tabela small{color:#6b7280}.tabela tr.total td{border-top:1px solid #9ca3af;font-weight:bold}.tabela tr.neg td{color:#b91c1c}';
        return $exportacao->pdf($arquivo, 'Planilha do estoque geral', [], [], $descricao, 'landscape', ['corpo' => $html, 'estilos' => $estilos, 'total' => count($dados->data)]);
    }

    private function filtrosDaListagem(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $lista = fn($nome) => preg_match('/^[\d,]+$/', $g($nome)) ? $g($nome) : '';
        $numero = fn($nome) => ctype_digit($g($nome)) ? $g($nome) : '';
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        $par = fn($nome) => preg_match('/^\d+:\d+(,\d+:\d+)*$/', $g($nome)) ? $g($nome) : '';
        return [
            'texto'        => $g('texto'),
            'filial'       => $numero('filial'),
            'setores'      => $lista('setores'),
            'tipos'        => $lista('tipos'),
            'cadastro'     => array_key_exists($g('cadastro'), self::CADASTRO) ? $g('cadastro') : 'todos',
            'grupo'        => $lista('grupo'),
            'subgrupo'     => $par('subgrupo'),
            'marca'        => $lista('marca'),
            'categoria'    => $lista('categoria'),
            'fornecedor'   => $lista('fornecedor'),
            'ncm'          => $lista('ncm'),
            'tabela'       => $numero('tabela'),
            'unidade'      => array_key_exists($g('unidade'), self::UNIDADES) ? $g('unidade') : 'saida',
            'estoque'      => array_key_exists($g('estoque'), self::SITUACOES) ? $g('estoque') : 'todas',
            'tipo_estoque' => array_key_exists($g('tipo_estoque'), self::TIPOS_ESTOQUE) ? $g('tipo_estoque') : 'atual',
            'data_inicial' => $data('data_inicial'),
            'data_final'   => $data('data_final'),
            'tipo_mvto'    => preg_match('/^[A-Z]{1,3}$/', $g('tipo_mvto')) ? $g('tipo_mvto') : '',
            'somente_movimentados' => $g('somente_movimentados') === 'S' ? 'S' : '',
            'transacoes'   => $par('transacoes'),
            'series'       => $lista('series'),
            'agrupar'      => array_key_exists($g('agrupar'), self::AGRUPAMENTOS) ? $g('agrupar') : 'nenhum',
            'abrir'        => preg_match('/^[\d:]{1,40}$/', $g('abrir')) ? $g('abrir') : '',
            'avancado'     => $g('avancado'),
            'colunas'      => preg_match('/^[a-z0-9_,]+$/', $g('colunas')) ? $g('colunas') : '',
            'ordem'        => preg_match('/^[a-z0-9_]+$/', $g('ordem')) ? $g('ordem') : 'descricao',
            'direcao'      => $g('direcao') === 'desc' ? 'desc' : 'asc',
        ];
    }

    private function listar(array $filtros, array $selecionados = [])
    {
        $consulta = array_diff_key($filtros, ['ordem' => 1, 'direcao' => 1, 'colunas' => 1]);
        if ($selecionados) {
            $consulta['codigos'] = implode(',', $selecionados);
        }
        $resposta = $this->curl->request('GET', 'planilha_estoque/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge(array_filter($consulta, fn($v) => $v !== ''), [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $filtros['ordem'], 'ordem' => $filtros['direcao']]]),
            ]),
        ]);
        $corpo = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 ? $corpo : (object) ['message' => $corpo->message ?? null];
    }

    private function descreverFiltros(array $f, $contexto, int $selecionados): string
    {
        $nome = fn($campo) => trim((string) $this->request->getGet($campo . '_nome'));
        $partes = [];
        if ($f['agrupar'] !== 'nenhum') {
            $partes[] = 'Agrupado por ' . mb_strtolower(self::AGRUPAMENTOS[$f['agrupar']])
                . ($f['abrir'] !== '' && $contexto && !empty($contexto->abrir_nome) ? ': ' . $contexto->abrir_nome : '');
        }
        $partes[] = 'Unidade: ' . self::UNIDADES[$f['unidade']];
        if ($contexto && !empty($contexto->data_inicial)) {
            $partes[] = 'Movimentos e vendas de ' . self::data($contexto->data_inicial) . ' a ' . self::data($contexto->data_final);
        }
        if ($nome('tabela') !== '') $partes[] = 'Tabela de preço: ' . $nome('tabela');
        if ($selecionados) $partes[] = $selecionados . ' ' . ($selecionados === 1 ? 'produto selecionado' : 'produtos selecionados');
        if ($f['estoque'] !== 'todas') $partes[] = 'Estoque ' . self::TIPOS_ESTOQUE[$f['tipo_estoque']] . ' ' . mb_strtolower(self::SITUACOES[$f['estoque']]);
        if ($f['cadastro'] !== 'todos') $partes[] = 'Produtos ' . mb_strtolower(self::CADASTRO[$f['cadastro']]);
        if ($f['somente_movimentados'] === 'S') $partes[] = 'Só os que movimentaram no período';
        if ($f['filial'] !== '') $partes[] = 'Empresa: ' . ($nome('filial') !== '' ? $nome('filial') : $f['filial']);
        foreach (['tipos' => 'Tipos', 'grupo' => 'Grupo', 'subgrupo' => 'Subgrupo', 'marca' => 'Marca', 'categoria' => 'Categoria', 'tipo_mvto' => 'Movimentos de', 'transacoes' => 'Transações das vendas', 'series' => 'Séries'] as $campo => $rotulo) {
            if ($f[$campo] !== '') $partes[] = $rotulo . ': ' . mb_strimwidth($nome($campo) !== '' ? $nome($campo) : $f[$campo], 0, 300, '…');
        }
        $setores = $contexto && !empty($contexto->setores) ? implode(', ', array_map(fn($s) => $s->nome, $contexto->setores)) : '';
        $partes[] = 'Setores: ' . ($setores !== '' ? mb_strimwidth($setores, 0, 300, '…') : 'nenhum liberado');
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
