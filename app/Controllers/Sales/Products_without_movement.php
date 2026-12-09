<?php

namespace App\Controllers\Sales;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Relatórios gerenciais > Produtos sem movimentação (desktop _Shared/forms_relatorio/u_relProdutosSemMovimentacao.pas,
 * que não tinha permissão: 1044 criada pelo Maestria ERP). Produtos com giro no período igual ou abaixo do mínimo
 * (vendas × 100 ÷ (estoque anterior + compras)), na unidade base, só com os setores das empresas liberadas. A lista é
 * montada na API (/produtos_sem_movimento); esta tela tem filtros, agrupamento, filtro avançado, colunas, prévia do
 * produto, "Mais ações" e exportação (1044.02) com todos os produtos dos filtros. Custos e valor parado só com 009.11.
 */
class Products_without_movement extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Relatório Gerencial > 1044 - Relatório de produtos sem movimentação
    private const PERMISSAO = '1044.01';
    private const PERMISSAO_RELATORIOS = '1044.02';

    private const AGRUPAMENTOS = ['nenhum' => 'Sem agrupamento', 'marca' => 'Marca', 'grupo' => 'Grupo', 'subgrupo' => 'Subgrupo'];
    private const SITUACOES_ESTOQUE = ['todas' => 'Todas', 'positivo' => 'Positivo', 'zerado' => 'Zerado', 'negativo' => 'Negativo'];
    private const SITUACOES_CADASTRO = ['ativos' => 'Ativos', 'inativos' => 'Inativos', 'todos' => 'Todos'];

    // "Mais ações" e prévia (utils/acoes.js): sem a permissão o item aparece e o clique mostra o aviso
    private const AVISOS = ['ver-produto' => '009.01', 'editar-produto' => '009.03', 'movimentacao' => '051.01', 'extrato' => '051.01'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Produtos sem movimentação',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo = self::PERMISSAO)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::PERMISSAO && has_permission(self::PERMISSAO)) {
            return redirect()->to(base_url('sales/products_without_movement'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'sales/products_without_movement') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/sales/products_without_movement/index.js';
        $this->context['avisos'] = self::AVISOS;
        return $this->tela('sales/products_without_movement/index');
    }

    /**
     * Exporta os produtos com os mesmos filtros e ordem da grid (todos os registros, ou só os marcados).
     * GET sales/products_without_movement/exportar/{csv|xlsx|pdf}?texto=&filial=&setor=&dias=&data_inicial=&data_final=
     *     &giro_minimo=&estoque=&cadastro=&marca=&grupo=&subgrupo=&agrupar=&avancado=&avancado_texto=&colunas=&ordem=
     *     &direcao=&selecionados= (+ *_nome para descrever os filtros)
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }

        $filtros = $this->filtrosDaListagem();
        $selecionados = array_values(array_filter(explode(',', (string) $this->request->getGet('selecionados')), fn($c) => ctype_digit($c)));
        $dados = $this->listar($filtros, $selecionados);
        if (!isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody($dados->message ?? 'Não foi possível montar o relatório de produtos sem movimentação para exportar agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'produtos-sem-movimentacao-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $dados->contexto ?? null, count($selecionados));
        $verCustos = !empty($dados->contexto->ver_custos);

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $filtros['agrupar'], $descricaoFiltros, $verCustos);
        }

        if ($filtros['colunas'] !== '') {
            $linhas = $exportacao->linhasDasColunas('produtos_sem_movimento', explode(',', $filtros['colunas']), $dados->data, $colunasTexto, [
                'produto_sem_movimento' => fn($c) => [
                    ['Código', fn($o) => (int) $o->produto, false],
                    ['Produto', fn($o) => $o->descricao ?? '', true],
                ],
                'percentual' => fn($c) => [[$c->rotulo, fn($o) => (float) ($o->giro ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Produtos sem movimentação', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        // Sem as colunas da grid: as colunas do Excel do desktop, mais as novas
        $cab = ['Código', 'Produto', 'Identificação 1', 'Identificação 2', 'Unidade', 'Estoque atual', 'Estoque anterior', 'Compras', 'Vendas', 'Outras saídas', '% Giro', 'Última compra', 'Última venda', 'Dias sem venda'];
        if ($verCustos) array_push($cab, 'Custo médio', 'Último custo', 'Valor parado');
        array_push($cab, 'Marca', 'Grupo', 'Subgrupo', 'Último fornecedor');
        $linhas = [$cab];
        foreach ($dados->data as $o) {
            $linha = [
                (int) $o->produto, $o->descricao ?? '', $o->identificacao_1 ?? '', $o->identificacao_2 ?? '', $o->unidade ?? '',
                (float) $o->estoque, (float) $o->anterior, (float) $o->compras, (float) $o->vendas, (float) $o->outras_saidas, (float) $o->giro,
                self::data($o->ult_compra ?? ''), self::data($o->ult_venda ?? ''), $o->dias_sem_venda === null ? '' : (int) $o->dias_sem_venda,
            ];
            if ($verCustos) array_push($linha, (float) $o->custo_medio, (float) $o->ult_custo, (float) $o->valor_parado);
            array_push($linha, $o->marca_nome ?? '', $o->grupo_nome ?? '', $o->subgrupo_nome ?? '', $o->ult_fornecedor_nome ?? '');
            $linhas[] = $linha;
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Produtos sem movimentação', $linhas, $descricaoFiltros, [2, 3, 4, 5], 'C2');
    }

    /** Relatório em PDF agrupado como na tela, com subtotal (produtos e valor parado) por grupo e o total geral. */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, string $agrupar, string $descricaoFiltros, bool $verCustos)
    {
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => self::quantidade($v);
        $m = fn($v) => number_format((float) $v, 2, ',', '.');

        $grupos = [];
        foreach ($dados->data as $o) {
            $grupos[$agrupar === 'nenhum' ? '' : (string) ($o->agrupamento ?? '')][] = $o;
        }

        $cab = '<tr><th style="width:30%">Produto</th><th class="num">Estoque atual</th><th class="num">Estoque anterior</th><th class="num">Compras</th>'
            . '<th class="num">Vendas</th><th class="num">% Giro</th><th>Última compra</th><th>Última venda</th>'
            . ($verCustos ? '<th class="num">Custo médio</th><th class="num">Valor parado</th>' : '') . '</tr>';
        $colunas = 8 + ($verCustos ? 2 : 0);

        $corpo = '';
        foreach ($grupos as $chave => $itens) {
            $linhas = '';
            $parado = 0;
            foreach ($itens as $o) {
                $parado += (float) ($o->valor_parado ?? 0);
                $sub = array_filter([$o->identificacao_1 ?? '', $o->identificacao_2 ?? '', $agrupar === 'marca' ? '' : ($o->marca_nome ?? ''), $agrupar === 'nenhum' ? ($o->grupo_nome ?? '') : '']);
                $un = ($o->unidade ?? '') !== '' ? ' ' . $e($o->unidade) : '';
                $linhas .= '<tr><td><b>' . $e($o->produto . ' - ' . $o->descricao) . '</b>' . ($sub ? '<br><small>' . $e(implode(' · ', $sub)) . '</small>' : '') . '</td>'
                    . '<td class="num">' . $q($o->estoque) . $un . '</td><td class="num">' . $q($o->anterior) . '</td><td class="num">' . $q($o->compras) . '</td>'
                    . '<td class="num">' . $q($o->vendas) . '</td><td class="num">' . number_format((float) $o->giro, 2, ',', '.') . '</td>'
                    . '<td>' . $e(self::data($o->ult_compra ?? '')) . '</td><td>' . $e(self::data($o->ult_venda ?? '') ?: 'nunca') . '</td>'
                    . ($verCustos ? '<td class="num">' . $m($o->custo_medio) . '</td><td class="num">' . $m($o->valor_parado) . '</td>' : '') . '</tr>';
            }
            $nome = $chave !== '' ? (string) ($itens[0]->agrupamento_nome ?? '') : '';
            $qtd = count($itens);
            $rodape = '<tr><td colspan="' . ($colunas - ($verCustos ? 1 : 0)) . '"><b>' . ($nome !== '' ? 'Total do grupo' : 'Total') . ': ' . $qtd . ' ' . ($qtd === 1 ? 'produto' : 'produtos') . '</b></td>'
                . ($verCustos ? '<td class="num"><b>' . $m($parado) . '</b></td>' : '') . '</tr>';
            $corpo .= ($nome !== '' ? '<h3 class="grupo">' . $e($nome) . ' <small>(' . $qtd . ' ' . ($qtd === 1 ? 'produto' : 'produtos') . ')</small></h3>' : '')
                . '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . $linhas . '</tbody><tfoot>' . $rodape . '</tfoot></table>';
        }
        if (count($grupos) > 1 && isset($dados->totais)) {
            $t = $dados->totais;
            $corpo .= '<p class="num"><b>Total geral: ' . (int) $t->produtos . ' ' . ((int) $t->produtos === 1 ? 'produto' : 'produtos')
                . ($verCustos && $t->valor_parado !== null ? ' · valor parado ' . $m($t->valor_parado) : '') . '</b></p>';
        }
        $corpo .= '<p><small>Quantidades na unidade base do produto. % Giro = vendas × 100 ÷ (estoque anterior + compras), com vendas e compras pelas notas faturadas do período.'
            . ($verCustos ? ' Valor parado = estoque atual (positivo) × custo médio.' : '') . '</small></p>';
        $estilos = '.grupo{font-size:11px;margin:10px 0 4px;color:#1e1d3f}.tabela{width:100%;border-collapse:collapse;font-size:8.5px}'
            . '.tabela th{background:#eef2f6;text-align:left;padding:3px}.tabela td{border-bottom:1px solid #e5e7eb;padding:3px;vertical-align:top}'
            . '.num{text-align:right}.tabela th.num{text-align:right}.tabela small{color:#6b7280}.tabela tfoot td{border-top:1px solid #9ca3af}';
        return $exportacao->pdf($arquivo, 'Produtos sem movimentação', [], [], $descricaoFiltros, 'landscape', ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($dados->data)]);
    }

    private function filtrosDaListagem(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $lista = fn($nome) => preg_match('/^[\d,]+$/', $g($nome)) ? $g($nome) : '';
        $numero = fn($nome) => ctype_digit($g($nome)) ? $g($nome) : '';
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        return [
            'texto'        => $g('texto'),
            'filial'       => $numero('filial'),
            'setor'        => $numero('setor'),
            'dias'         => $numero('dias'),
            'data_inicial' => $data('data_inicial'),
            'data_final'   => $data('data_final'),
            'giro_minimo'  => preg_match('/^\d{1,3}([.,]\d{1,2})?$/', $g('giro_minimo')) ? str_replace(',', '.', $g('giro_minimo')) : '',
            'estoque'      => array_key_exists($g('estoque'), self::SITUACOES_ESTOQUE) ? $g('estoque') : 'todas',
            'cadastro'     => array_key_exists($g('cadastro'), self::SITUACOES_CADASTRO) ? $g('cadastro') : 'ativos',
            'marca'        => $lista('marca'),
            'grupo'        => $lista('grupo'),
            'subgrupo'     => preg_match('/^\d+:\d+(,\d+:\d+)*$/', $g('subgrupo')) ? $g('subgrupo') : '',
            'agrupar'      => array_key_exists($g('agrupar'), self::AGRUPAMENTOS) ? $g('agrupar') : 'nenhum',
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
        $resposta = $this->curl->request('GET', 'produtos_sem_movimento/', [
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
        if ($contexto && !empty($contexto->data_inicial)) {
            $partes[] = 'Período: ' . self::data($contexto->data_inicial) . ' a ' . self::data($contexto->data_final) . ' (' . (int) $contexto->dias . ' dias)';
        }
        $giro = $contexto->giro_minimo ?? ($f['giro_minimo'] !== '' ? $f['giro_minimo'] : 10);
        $partes[] = (float) $giro == 0 ? 'Sem nenhuma venda no período' : '% mínimo de giro: até ' . number_format((float) $giro, 2, ',', '.') . '%';
        if ($f['agrupar'] !== 'nenhum') $partes[] = 'Agrupado por ' . mb_strtolower(self::AGRUPAMENTOS[$f['agrupar']]);
        if ($selecionados) $partes[] = $selecionados . ' ' . ($selecionados === 1 ? 'produto selecionado' : 'produtos selecionados');
        if ($f['estoque'] !== 'todas') $partes[] = 'Estoque ' . mb_strtolower(self::SITUACOES_ESTOQUE[$f['estoque']]);
        if ($f['cadastro'] !== 'todos') $partes[] = 'Produtos ' . mb_strtolower(self::SITUACOES_CADASTRO[$f['cadastro']]);
        if ($f['filial'] !== '') $partes[] = 'Empresa: ' . ($nome('filial') !== '' ? $nome('filial') : $f['filial']);
        foreach (['marca' => 'Marca', 'grupo' => 'Grupo', 'subgrupo' => 'Subgrupo'] as $campo => $rotulo) {
            if ($f[$campo] !== '') $partes[] = $rotulo . ': ' . ($nome($campo) !== '' ? $nome($campo) : $f[$campo]);
        }
        $setores = $contexto && !empty($contexto->setores) ? implode(', ', array_map(fn($s) => $s->nome, $contexto->setores)) : '';
        $partes[] = ($f['setor'] !== '' ? 'Setor: ' : 'Setores: ') . ($setores !== '' ? mb_strimwidth($setores, 0, 300, '…') : 'nenhum liberado');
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
