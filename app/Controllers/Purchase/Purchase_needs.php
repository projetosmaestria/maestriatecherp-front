<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Necessidade de compra (desktop VENDAS/NecCompra.pas, permissão 060): listagem calculada na API
 * (/necessidade_compra: estoque alvo − disponível projetado = falta, na unidade de compra), com prévia "por que comprar",
 * "Comprar" editável na grid e ações em lote (solicitações, cotação, orçamentos por fornecedor e transferência entre
 * setores), cada uma com a permissão da tela de destino. Exportação com 060.01 (o desktop não tem função de relatório
 * no 060), com todos os itens dos filtros e as quantidades editadas na grid.
 */
class Purchase_needs extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Compra > 060 - Necessidade de compra
    private const PERMISSAO_CONSULTAR = '060.01';

    private const SITUACOES = ['falta' => 'Com falta', 'abaixo_minimo' => 'Abaixo do mínimo', 'todos' => 'Todos os produtos'];
    private const AGRUPAMENTOS = ['fornecedor' => 'Fornecedor', 'grupo' => 'Grupo', 'marca' => 'Marca', 'nenhum' => ''];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Necessidade de compra',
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
        return redirect()->to($anterior && strpos($anterior, 'purchase/purchase_needs') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/purchase_needs/index.js';
        return $this->tela('purchase/purchase_needs/index');
    }

    /**
     * Exporta a necessidade com os mesmos filtros, ordem e quantidades "Comprar" editadas na grid.
     * GET purchase/purchase_needs/exportar/{csv|xlsx|pdf}?texto=&setores=&fornecedor=&modo_fornecedor=&grupo=&marca=&tipo=
     *     &situacao=&meses=&dias=&seguranca=&acertos=&unidade=&avancado=&avancado_texto=&colunas=&ordem=&direcao=&editados=&agrupar=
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
                ->setBody('Não foi possível calcular a necessidade de compra para exportar agora. Volte e tente novamente.');
        }
        // Quantidades "Comprar" alteradas na grid (sessionStorage da tela)
        $editados = json_decode((string) $this->request->getGet('editados'), true);
        foreach ($dados->data as $l) {
            $l->comprar_sugerido = $l->comprar;
            if (is_array($editados) && isset($editados[(string) $l->produto]) && is_numeric($editados[(string) $l->produto])) {
                $l->comprar = max(0, (float) $editados[(string) $l->produto]);
            }
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'necessidade-de-compra-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $dados->contexto ?? null);

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $descricaoFiltros);
        }

        if ($filtros['colunas'] !== '') {
            $linhas = $exportacao->linhasDasColunas('necessidade_compra', explode(',', $filtros['colunas']), $dados->data, $colunasTexto, [
                'produto_necessidade' => fn($c) => [
                    ['Código', fn($o) => (int) $o->produto, false],
                    ['Produto', fn($o) => $o->descricao ?? '', true],
                    ['Referência', fn($o) => $o->referencia ?? '', true],
                ],
                'comprar_editavel' => fn($c) => [
                    ['Comprar', fn($o) => (float) $o->comprar, false],
                    ['Unidade de compra', fn($o) => $o->unidade_compra ?? '', true],
                    ['Sugerido', fn($o) => (float) $o->comprar_sugerido, false],
                ],
                'prazo_fornecedor' => fn($c) => [
                    ['Prazo do fornecedor (dias)', fn($o) => (int) ($o->prazo ?? 0), false],
                    ['Origem do prazo', fn($o) => self::origemPrazo($o), false],
                ],
                'consumo_meses' => fn($c) => array_map(fn($i) => [
                    'Consumo ' . self::mes($dados->data[0]->consumo_meses[$i]->mes ?? ''),
                    fn($o) => (float) ($o->consumo_meses[$i]->quantidade ?? 0), false,
                ], array_keys($dados->data[0]->consumo_meses ?? [])),
                'em_andamento' => fn($c) => [['Em andamento', fn($o) => self::emAndamento($o), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Necessidade de compra', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [[
            'Código', 'Produto', 'Referência', 'Unidade', 'Estoque', 'A receber', 'Reservado', 'Disponível', 'Consumo/mês', 'Cobertura (dias)',
            'Mínimo', 'Estoque alvo', 'Falta', 'Comprar', 'Unidade de compra', 'Sugerido', 'Fornecedor', 'Prazo (dias)', 'Origem do prazo', 'Em andamento',
        ]];
        foreach ($dados->data as $o) {
            $linhas[] = [
                (int) $o->produto, $o->descricao ?? '', $o->referencia ?? '', $o->unidade ?? '', (float) $o->estoque, (float) $o->a_receber,
                (float) $o->reservado, (float) $o->disponivel, (float) $o->consumo_mes, $o->cobertura_atual ?? '', (float) $o->minimo,
                (float) $o->alvo, (float) $o->falta, (float) $o->comprar, $o->unidade_compra ?? '', (float) $o->comprar_sugerido,
                $o->fornecedor_nome ?? '', (int) $o->prazo, self::origemPrazo($o), self::emAndamento($o),
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Necessidade de compra', $linhas, $descricaoFiltros, [2, 3, 4, 15, 17, 19, 20], 'C2');
    }

    /** Relatório em PDF agrupado (fornecedor, grupo ou marca), com o total estimado quando há a permissão de custos. */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, string $descricaoFiltros)
    {
        $agrupar = array_key_exists($this->request->getGet('agrupar'), self::AGRUPAMENTOS) ? $this->request->getGet('agrupar') : 'fornecedor';
        $campo = ['fornecedor' => 'fornecedor_nome', 'grupo' => 'grupo_nome', 'marca' => 'marca_nome', 'nenhum' => null][$agrupar];
        $verCustos = !empty($dados->contexto->ver_custos);
        $grupos = [];
        foreach ($dados->data as $o) {
            $chave = $campo ? (trim((string) ($o->$campo ?? '')) ?: 'Sem ' . mb_strtolower(self::AGRUPAMENTOS[$agrupar])) : '';
            $grupos[$chave][] = $o;
        }
        if ($campo) {
            uksort($grupos, fn($a, $b) => strcasecmp($a, $b));
        }
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => self::quantidade($v);
        $cab = '<tr><th style="width:34%">Produto</th><th class="num">Estoque</th><th class="num">Disponível</th><th class="num">Consumo/mês</th>'
            . '<th class="num">Alvo</th><th class="num">Falta</th><th class="num">Comprar</th><th>Fornecedor · prazo</th>'
            . ($verCustos ? '<th class="num">Valor estimado</th>' : '') . '</tr>';
        $corpo = '';
        $totalGeral = 0;
        foreach ($grupos as $nome => $itens) {
            $total = 0;
            $linhas = '';
            foreach ($itens as $o) {
                $valor = $verCustos ? (float) ($o->ult_custo ?? 0) * (float) $o->comprar * (float) ($o->fator_compra ?? 1) : 0;
                $total += $valor;
                $linhas .= '<tr><td><b>' . $e($o->produto . ' - ' . $o->descricao) . '</b>' . ($o->referencia ? '<br><small>ref. ' . $e($o->referencia) . '</small>' : '') . '</td>'
                    . '<td class="num">' . $q($o->estoque) . '</td><td class="num">' . $q($o->disponivel) . '</td><td class="num">' . $q($o->consumo_mes) . '</td>'
                    . '<td class="num">' . $q($o->alvo) . '</td><td class="num">' . $q($o->falta) . ' ' . $e($o->unidade) . '</td>'
                    . '<td class="num"><b>' . $q($o->comprar) . ' ' . $e($o->unidade_compra) . '</b>'
                    . ((float) $o->comprar !== (float) $o->comprar_sugerido ? '<br><small>sugerido ' . $q($o->comprar_sugerido) . '</small>' : '') . '</td>'
                    . '<td>' . $e($o->fornecedor_nome ?: '—') . '<br><small>' . (int) $o->prazo . ' dias · ' . $e(self::origemPrazo($o)) . '</small></td>'
                    . ($verCustos ? '<td class="num">' . number_format($valor, 2, ',', '.') . '</td>' : '') . '</tr>';
            }
            $totalGeral += $total;
            $corpo .= ($nome !== '' ? '<h3 class="grupo">' . $e($nome) . ' <small>(' . count($itens) . ' ' . (count($itens) === 1 ? 'produto' : 'produtos') . ')</small></h3>' : '')
                . '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . $linhas . '</tbody>'
                . ($verCustos ? '<tfoot><tr><td colspan="8" class="num">Total estimado</td><td class="num">' . number_format($total, 2, ',', '.') . '</td></tr></tfoot>' : '')
                . '</table>';
        }
        if ($verCustos && count($grupos) > 1) {
            $corpo .= '<p class="num"><b>Total estimado geral: ' . number_format($totalGeral, 2, ',', '.') . '</b></p>';
        }
        $corpo .= '<p><small>Valores pelo último custo do produto (estimativa). Quantidades na unidade de compra; o restante na unidade '
            . (($dados->contexto->unidade ?? 'compra') === 'base' ? 'base' : 'de compra') . '.</small></p>';
        $estilos = '.grupo{font-size:11px;margin:10px 0 4px;color:#375265}.tabela{width:100%;border-collapse:collapse;font-size:8.5px}'
            . '.tabela th{background:#eef2f6;text-align:left;padding:3px}.tabela td{border-bottom:1px solid #e5e7eb;padding:3px;vertical-align:top}'
            . '.num{text-align:right}.tabela small{color:#6b7280}';
        return $exportacao->pdf($arquivo, 'Necessidade de compra', [], [], $descricaoFiltros, 'landscape', ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($dados->data)]);
    }

    private function filtrosDaListagem(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $lista = fn($nome) => preg_match('/^[\d,]+$/', $g($nome)) ? $g($nome) : '';
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        return [
            'texto'           => $g('texto'),
            'setores'         => $lista('setores'),
            'fornecedor'      => ctype_digit($g('fornecedor')) ? $g('fornecedor') : '',
            'modo_fornecedor' => $g('modo_fornecedor') === 'produto' ? 'produto' : 'ultimo',
            'grupo'           => $lista('grupo'),
            'marca'           => $lista('marca'),
            'tipo'            => ctype_digit($g('tipo')) ? $g('tipo') : '',
            'situacao'        => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : 'falta',
            'meses'           => ctype_digit($g('meses')) ? $g('meses') : '',
            'dias'            => ctype_digit($g('dias')) ? $g('dias') : '',
            'seguranca'       => is_numeric(str_replace(',', '.', $g('seguranca'))) ? str_replace(',', '.', $g('seguranca')) : '',
            'acertos'         => $g('acertos') === 'S' ? 'S' : '',
            'unidade'         => $g('unidade') === 'base' ? 'base' : 'compra',
            'avancado'        => $g('avancado'),
            'colunas'         => $colunas,
            'ordem'           => preg_match('/^[a-z_]+$/', $g('ordem')) ? $g('ordem') : 'descricao',
            'direcao'         => $g('direcao') === 'desc' ? 'desc' : 'asc',
        ];
    }

    private function listar(array $filtros)
    {
        $consulta = array_diff_key($filtros, ['ordem' => 1, 'direcao' => 1]);
        $resposta = $this->curl->request('GET', 'necessidade_compra/', [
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

    private function descreverFiltros(array $f, $contexto): string
    {
        $partes = [self::SITUACOES[$f['situacao']]];
        if ($contexto && !empty($contexto->setores)) {
            $partes[] = 'Setores: ' . implode(', ', array_map(fn($s) => $s->nome, $contexto->setores));
        }
        if ($contexto && !empty($contexto->opcoes)) {
            $o = $contexto->opcoes;
            $partes[] = 'Consumo de ' . (int) $o->meses . ' ' . ((int) $o->meses === 1 ? 'mês completo' : 'meses completos')
                . ' · cobrir ' . (int) $o->dias . ' dias + prazo do fornecedor'
                . ((float) $o->seguranca > 0 ? ' · segurança ' . self::quantidade($o->seguranca) . '%' : '')
                . (!empty($o->acertos) ? ' · com acertos de saída' : '');
        }
        if ($f['fornecedor'] !== '') {
            $nome = trim((string) $this->request->getGet('fornecedor_nome'));
            $partes[] = ($f['modo_fornecedor'] === 'produto' ? 'Fornecedor do produto: ' : 'Último fornecedor: ') . ($nome !== '' ? $nome : $f['fornecedor']);
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') {
            $texto = trim((string) $this->request->getGet('avancado_texto'));
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($texto !== '' ? $texto : 'sim', 0, 400, '…');
        }
        if ($f['unidade'] === 'base') $partes[] = 'Quantidades na unidade base';
        return implode(' · ', $partes);
    }

    private static function origemPrazo($o): string
    {
        return ['historico' => 'histórico (' . (int) ($o->prazo_pedidos ?? 0) . ' entregas)', 'cadastro' => 'cadastro do fornecedor', 'sem' => 'sem prazo'][$o->prazo_origem ?? 'sem'] ?? '';
    }

    private static function emAndamento($o): string
    {
        $partes = [];
        if (!empty($o->solicitacoes)) $partes[] = $o->solicitacoes . ' solicitação(ões) aguardando';
        if (!empty($o->cotacoes)) $partes[] = $o->cotacoes . ' cotação(ões) em aberto';
        if (!empty($o->pedidos)) $partes[] = $o->pedidos . ' pedido(s) a receber';
        return implode('; ', $partes);
    }

    private static function mes(string $mes): string
    {
        return preg_match('/^(\d{4})-(\d{2})$/', $mes, $m) ? $m[2] . '/' . $m[1] : $mes;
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
