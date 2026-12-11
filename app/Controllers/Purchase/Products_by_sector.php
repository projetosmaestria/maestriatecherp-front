<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Estoque > Relatório Produtos nos setores (desktop VENDAS/RelProdutoSetor.pas, permissão 051.02).
 * Saldo de cada produto nos setores liberados ao usuário, agrupado por setor com subtotal e total geral, como o
 * relatorioProdutosSetor.fr3; as variações do desktop (custos e soma do estoque) estão juntas: custos e preço de venda
 * só com 009.11. A consulta é da API (/produtos_setores); esta tela tem filtros, a grid agrupada e a exportação em
 * PDF (agrupado como o fr3), Excel e CSV com todos os registros dos filtros.
 */
class Products_by_sector extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Estoque > 051 - Produtos nos setores > Relatórios
    private const PERMISSAO = '051.02';

    private const SITUACOES_ESTOQUE = ['todas' => 'Todas', 'positivo' => 'Positivo', 'zerado' => 'Zerado', 'negativo' => 'Negativo'];
    private const SITUACOES_CADASTRO = ['ativos' => 'Ativos', 'inativos' => 'Inativos', 'todos' => 'Todos'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Produtos nos setores',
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
        return redirect()->to($anterior && strpos($anterior, 'purchase/products_by_sector') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/products_by_sector/index.js';
        return $this->tela('purchase/products_by_sector/index');
    }

    /**
     * Exporta todos os registros dos filtros, na ordem do relatório (setor e descrição).
     * GET purchase/products_by_sector/exportar/{csv|xlsx|pdf}?filial=&setores=&produto=&marca=&grupo=&subgrupo=
     *     &fornecedor=&estoque=&cadastro=&lotes=&texto=&tabela= (+ *_nome para descrever os filtros)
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
                ->setBody($dados->message ?? 'Não foi possível montar o relatório de produtos nos setores para exportar agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'produtos-nos-setores-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $dados->contexto ?? null);
        $verCustos = !empty($dados->contexto->ver_custos);
        $rotulos = $this->rotulos();

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $descricaoFiltros, $verCustos, $filtros['lotes'] === 'S', $rotulos);
        }

        $cab = ['Setor', 'Nome do setor', 'Empresa', 'Código', $rotulos['id1'], $rotulos['id2'], 'Descrição', 'Código de barras', 'Local', 'Unidade', 'Estoque'];
        if ($verCustos) array_push($cab, 'Custo médio', 'Custo médio total', 'Último custo', 'Último custo total', 'Preço venda', 'Preço venda total');
        $comLotes = $filtros['lotes'] === 'S';
        if ($comLotes) array_push($cab, 'Lote/Série', 'Estoque do lote/série');
        $empresas = [];
        foreach ($dados->subtotais ?? [] as $s) $empresas[(int) $s->setor] = $s->empresa ?? '';

        $linhas = [$cab];
        foreach ($dados->data as $o) {
            $linha = [
                (int) $o->setor, $o->setor_nome ?? '', $empresas[(int) $o->setor] ?? '', (int) $o->produto, $o->identificacao_1 ?? '', $o->identificacao_2 ?? '',
                $o->descricao ?? '', $o->num_fabricante ?? '', $o->local ?? '', $o->unidade ?? '', (float) $o->estoque,
            ];
            if ($verCustos) {
                array_push($linha, (float) $o->custo_medio, (float) $o->custo_medio_total, (float) $o->ult_custo, (float) $o->ult_custo_total, (float) $o->preco, (float) $o->preco_total);
            }
            if (!$comLotes || empty($o->lotes)) {
                if ($comLotes) array_push($linha, '', '');
                $linhas[] = $linha;
                continue;
            }
            // Uma linha por lote/série, repetindo o produto (como o detalhe do fr3)
            foreach ($o->lotes as $l) {
                $linhas[] = array_merge($linha, [$l->lote_serie ?? '', (float) $l->estoque]);
            }
        }
        // Setor, códigos e unidade como texto no Excel (colunas 1-based)
        $colunasTexto = [5, 6, 8, 9, 10];
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Produtos nos setores', $linhas, $descricaoFiltros, $colunasTexto, 'E2');
    }

    /**
     * PDF agrupado por setor como o relatorioProdutosSetor.fr3: "Setor: código - nome", as colunas do fr3 (com custos e
     * preço quando permitido), lotes/séries abaixo do produto, subtotal por setor e total geral. Tabelas em blocos de
     * 50 linhas e sem aninhar (dompdf).
     */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, string $descricaoFiltros, bool $verCustos, bool $comLotes, array $rotulos)
    {
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => self::quantidade($v);
        $m = fn($v) => number_format((float) $v, 2, ',', '.');

        $porSetor = [];
        foreach ($dados->data as $o) {
            $porSetor[(int) $o->setor][] = $o;
        }
        $subtotais = [];
        foreach ($dados->subtotais ?? [] as $s) $subtotais[(int) $s->setor] = $s;

        $cab = '<tr><th style="width:7%">Código</th><th style="width:11%">' . $e($rotulos['id1']) . '</th><th style="width:11%">' . $e($rotulos['id2']) . '</th>'
            . '<th>Descrição</th><th style="width:6%">Unidade</th><th class="num" style="width:8%">Estoque</th>'
            . ($verCustos ? '<th class="num">Custo médio</th><th class="num">Total</th><th class="num">Último custo</th><th class="num">Total</th><th class="num">Preço venda</th><th class="num">Total</th>' : '')
            . '</tr>';
        $colunas = 6 + ($verCustos ? 6 : 0);

        $corpo = '';
        foreach ($porSetor as $setor => $itens) {
            $linhasHtml = [];
            foreach ($itens as $o) {
                $linhasHtml[] = '<tr><td>' . (int) $o->produto . '</td><td>' . $e($o->identificacao_1 ?? '') . '</td><td>' . $e($o->identificacao_2 ?? '') . '</td>'
                    . '<td>' . $e($o->descricao ?? '') . ($o->local ?? '' ? '<br><small>Local: ' . $e($o->local) . '</small>' : '') . '</td>'
                    . '<td>' . $e($o->unidade ?? '') . '</td><td class="num">' . $q($o->estoque) . '</td>'
                    . ($verCustos ? '<td class="num">' . $m($o->custo_medio) . '</td><td class="num">' . $m($o->custo_medio_total) . '</td><td class="num">' . $m($o->ult_custo) . '</td>'
                        . '<td class="num">' . $m($o->ult_custo_total) . '</td><td class="num">' . $m($o->preco) . '</td><td class="num">' . $m($o->preco_total) . '</td>' : '')
                    . '</tr>';
                if ($comLotes) {
                    foreach ($o->lotes ?? [] as $l) {
                        $linhasHtml[] = '<tr class="lote"><td></td><td colspan="3">Lote/Série: ' . $e($l->lote_serie ?? '') . '</td><td>' . $e($l->unidade ?? '') . '</td>'
                            . '<td class="num">' . $q($l->estoque) . '</td>' . ($verCustos ? '<td colspan="6"></td>' : '') . '</tr>';
                    }
                }
            }
            $s = $subtotais[$setor] ?? null;
            $nome = $s->setor_nome ?? ($itens[0]->setor_nome ?? '');
            $registros = $s ? (int) $s->registros : count($itens);
            $rodape = '<tr><td colspan="5"><b>Subtotal: ' . $registros . ' ' . ($registros === 1 ? 'registro' : 'registros') . '</b></td>'
                . '<td class="num"><b>' . $q($s->estoque ?? 0) . '</b></td>'
                . ($verCustos ? '<td></td><td class="num"><b>' . $m($s->custo_medio_total ?? 0) . '</b></td><td></td><td class="num"><b>' . $m($s->ult_custo_total ?? 0) . '</b></td><td></td><td class="num"><b>' . $m($s->preco_total ?? 0) . '</b></td>' : '')
                . '</tr>';
            $corpo .= '<h3 class="grupo">Setor: ' . $setor . ' - ' . $e($nome) . (($s->empresa ?? '') !== '' ? ' <small>(' . $e($s->empresa) . ')</small>' : '') . '</h3>';
            $blocos = array_chunk($linhasHtml, 50);
            foreach ($blocos as $i => $bloco) {
                $corpo .= '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . implode('', $bloco) . '</tbody>'
                    . ($i === count($blocos) - 1 ? '<tfoot>' . $rodape . '</tfoot>' : '') . '</table>';
            }
        }
        $t = $dados->totais ?? null;
        if ($t) {
            $corpo .= '<p class="num"><b>Total geral: ' . (int) $t->registros . ' ' . ((int) $t->registros === 1 ? 'registro' : 'registros') . ' · estoque ' . $q($t->estoque)
                . ($verCustos ? ' · custo médio ' . $m($t->custo_medio_total) . ' · último custo ' . $m($t->ult_custo_total) . ' · preço de venda ' . $m($t->preco_total) : '') . '</b></p>';
        }
        $corpo .= '<p><small>Estoque na unidade ligada ao saldo do produto no setor (sem unidade: UND).'
            . ($verCustos ? ' Custos e preço unitários na unidade do saldo; totais = saldo na unidade base × custo (ou preço) da unidade base.' : '') . '</small></p>';
        $estilos = '.grupo{font-size:11px;margin:10px 0 4px;color:#1e1d3f}.tabela{width:100%;border-collapse:collapse;font-size:8.5px}'
            . '.tabela th{background:#eef2f6;text-align:left;padding:3px}.tabela td{border-bottom:1px solid #e5e7eb;padding:3px;vertical-align:top}'
            . '.num{text-align:right}.tabela th.num{text-align:right}.tabela small{color:#6b7280}.tabela tfoot td{border-top:1px solid #9ca3af}'
            . '.tabela tr.lote td{color:#475569;font-size:8px;border-bottom:1px dotted #e5e7eb}';
        return $exportacao->pdf($arquivo, 'Produtos nos setores', [], [], $descricaoFiltros, $verCustos ? 'landscape' : 'portrait',
            ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($dados->data)]);
    }

    private function filtrosDaListagem(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $lista = fn($nome) => preg_match('/^\d+(,\d+)*$/', $g($nome)) ? $g($nome) : '';
        $numero = fn($nome) => ctype_digit($g($nome)) ? $g($nome) : '';
        return [
            'filial'     => $numero('filial'),
            'setores'    => $lista('setores'),
            'produto'    => $numero('produto'),
            'marca'      => $lista('marca'),
            'grupo'      => $lista('grupo'),
            'subgrupo'   => preg_match('/^\d+:\d+(,\d+:\d+)*$/', $g('subgrupo')) ? $g('subgrupo') : '',
            'fornecedor' => $lista('fornecedor'),
            'estoque'    => array_key_exists($g('estoque'), self::SITUACOES_ESTOQUE) ? $g('estoque') : 'todas',
            'cadastro'   => array_key_exists($g('cadastro'), self::SITUACOES_CADASTRO) ? $g('cadastro') : 'ativos',
            'lotes'      => strtoupper($g('lotes')) === 'S' ? 'S' : '',
            'texto'      => mb_substr($g('texto'), 0, 100),
            'tabela'     => $numero('tabela'),
        ];
    }

    private function listar(array $filtros)
    {
        $resposta = $this->curl->request('GET', 'produtos_setores/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge(array_filter($filtros, fn($v) => $v !== ''), ['offset' => 0, 'limit' => -1]),
        ]);
        $corpo = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 ? $corpo : (object) ['message' => $corpo->message ?? null];
    }

    /** Rótulos de Identificação 1 e 2 do cliente (vêm das opções da tela; padrão: os do desktop). */
    private function rotulos(): array
    {
        $resposta = $this->curl->request('GET', 'produtos_setores/opcoes', ['http_errors' => false, 'timeout' => 30]);
        $corpo = $resposta->getStatusCode() === 200 ? json_decode((string) $resposta->getBody()) : null;
        $r = $corpo->rotulos ?? null;
        return ['id1' => (string) ($r->id1 ?? 'Identificação 1'), 'id2' => (string) ($r->id2 ?? 'Identificação 2')];
    }

    private function descreverFiltros(array $f, $contexto): string
    {
        $nome = fn($campo) => trim((string) $this->request->getGet($campo . '_nome'));
        $partes = [];
        if ($f['estoque'] !== 'todas') $partes[] = 'Estoque ' . mb_strtolower(self::SITUACOES_ESTOQUE[$f['estoque']]);
        $partes[] = $f['cadastro'] === 'todos' ? 'Produtos ativos e inativos' : 'Produtos ' . mb_strtolower(self::SITUACOES_CADASTRO[$f['cadastro']]);
        if ($f['filial'] !== '') $partes[] = 'Empresa: ' . ($nome('filial') !== '' ? $nome('filial') : $f['filial']);
        foreach (['produto' => 'Produto', 'marca' => 'Marca', 'grupo' => 'Grupo', 'subgrupo' => 'Subgrupo', 'fornecedor' => 'Último fornecedor'] as $campo => $rotulo) {
            if ($f[$campo] !== '') $partes[] = $rotulo . ': ' . ($nome($campo) !== '' ? $nome($campo) : $f[$campo]);
        }
        $setores = $contexto && !empty($contexto->setores) ? implode(', ', array_map(fn($s) => $s->nome, $contexto->setores)) : '';
        $partes[] = ($f['setores'] !== '' ? 'Setores escolhidos: ' : 'Setores: ') . ($setores !== '' ? mb_strimwidth($setores, 0, 300, '…') : 'nenhum liberado');
        if ($f['lotes'] === 'S') $partes[] = 'Com lotes/séries';
        if (!empty($contexto->ver_custos) && $nome('tabela') !== '') $partes[] = 'Tabela de preço: ' . $nome('tabela');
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
