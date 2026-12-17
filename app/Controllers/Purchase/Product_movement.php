<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras e Estoque > Estoque > Movimentação de produtos (desktop VENDAS/RELMOVIMENTACAO.pas, TRel_Movimentacao;
 * permissão 059.01). Três agrupamentos, como o desktop: analítico (saldo anterior, movimentos com o saldo acumulado e
 * totais de cada produto), sintético (entradas e saídas de cada produto) e a lista de movimentos sem agrupar.
 * Consulta na API (/movimentacao_produtos); esta tela tem os filtros, a grid e a exportação (PDF, Excel e CSV).
 */
class Product_movement extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Estoque > Relatórios > 059 - Movimentação de produtos/séries/lotes > Acessar
    private const PERMISSAO = '059.01';
    private const FORMATOS = ['csv', 'xlsx', 'pdf'];
    // Filtros repassados à API (ela valida cada um); o lote/série tem formato livre
    private const FILTROS = ['agrupar', 'ordem', 'data_inicial', 'data_final', 'filial', 'setor', 'produto', 'grupo', 'subgrupo', 'marca', 'categoria',
        'fornecedor', 'movimento', 'ent_sai', 'estoque', 'situacao', 'transacao', 'serie', 'unidade', 'custo', 'somente_lote', 'lotes', 'situacao_lote'];
    private const ROTULOS = ['filial' => 'Empresa', 'setor' => 'Setor', 'produto' => 'Produto', 'lote' => 'Lote/série', 'movimento' => 'Movimento',
        'ent_sai' => 'Entrada/saída', 'transacao' => 'Transação', 'serie' => 'Série', 'fornecedor' => 'Fornecedor', 'grupo' => 'Grupo',
        'subgrupo' => 'Subgrupo', 'marca' => 'Marca', 'categoria' => 'Categoria'];
    private const AGRUPAMENTOS = ['analitico' => 'Analítico', 'sintetico' => 'Sintético', 'nenhum' => 'Lista de movimentos'];
    private const UNIDADES = ['saida' => 'unidade padrão de saída', 'entrada' => 'unidade padrão de entrada', 'base' => 'unidade base'];
    private const SITUACOES = ['normal' => 'movimentos normais', 'cancelada' => 'movimentos cancelados', 'todas' => 'movimentos normais e cancelados'];
    private const ESTOQUE = ['movimentou' => 'só o que movimentou estoque', 'nao_movimentou' => 'só o que não movimentou estoque', 'ambos' => 'movimentou ou não o estoque'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Movimentação de produtos',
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
        return redirect()->to($anterior && strpos($anterior, 'purchase/product_movement') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/product_movement/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/product_movement/index', $this->context);
    }

    /**
     * Exporta o filtro todo.
     * GET purchase/product_movement/exportar/{csv|xlsx|pdf}?agrupar=&data_inicial=&data_final=&... (+ *_nome para descrever os filtros)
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
                ->setBody(strip_tags($dados->message ?? 'Não foi possível montar a movimentação de produtos agora. Volte e tente novamente.'));
        }

        $exportacao = new Exportacao($this->curl);
        $agrupar = $dados->contexto->agrupar ?? 'analitico';
        $arquivo = 'movimentacao-de-produtos-' . date('Ymd-Hi');
        $titulo = 'Movimentação de produtos' . ($agrupar === 'analitico' ? '' : ' - ' . self::AGRUPAMENTOS[$agrupar]);
        $descricao = $this->descreverFiltros($filtros);
        $verCustos = !empty($dados->contexto->ver_custos);
        $lotes = !empty($dados->contexto->lotes);

        if ($formato === 'pdf') {
            if ($agrupar === 'sintetico') return $this->pdfSintetico($exportacao, $arquivo, $titulo, $dados, $descricao, $verCustos);
            return $this->pdfMovimentos($exportacao, $arquivo, $titulo, $dados, $descricao, $verCustos, $lotes, $agrupar === 'analitico');
        }
        if ($agrupar === 'sintetico') {
            $linhas = $this->linhasSintetico($dados, $verCustos);
        } else {
            $linhas = $agrupar === 'analitico' ? $this->linhasAnalitico($dados, $verCustos, $lotes) : $this->linhasLista($dados, $verCustos, $lotes);
        }
        // Referência e código de barras como texto no Excel (colunas a partir de 1)
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [3, 4], 'C2');
    }

    /* ------------------------------------------------------------ planilhas */

    /** Colunas de um movimento (a partir da data), iguais no analítico e na lista. */
    private static function colunasMovimento(bool $verCustos, bool $lotes): array
    {
        $cab = ['Data', 'Hora', 'Movimento', 'Documento', 'Cliente/fornecedor', 'Transação', 'Setor', 'E/S', 'Entrada', 'Saída'];
        if ($verCustos) $cab = array_merge($cab, ['Custo unitário', 'Custo total']);
        $cab = array_merge($cab, ['Responsável', 'Movimentou estoque']);
        if ($lotes) $cab[] = 'Lotes/séries';
        return $cab;
    }

    private static function valoresMovimento($m, bool $verCustos, bool $lotes): array
    {
        $linha = [self::data($m->data ?? ''), $m->hora ?? '', self::tipoDoMovimento($m), $m->documento->texto ?? '', $m->participante ?? '', $m->transacao ?? '',
            self::comCodigo($m->setor ?? 0, $m->setor_nome ?? ''), $m->ent_sai ?? '', (float) ($m->entrada ?? 0), (float) ($m->saida ?? 0)];
        if ($verCustos) $linha = array_merge($linha, [(float) ($m->custo_unitario ?? 0), (float) ($m->custo_total ?? 0)]);
        $linha = array_merge($linha, [$m->responsavel ?? '', !empty($m->movimenta_estoque) ? 'Sim' : 'Não']);
        if ($lotes) $linha[] = self::textoLotes($m);
        return $linha;
    }

    /** Analítico: saldo anterior, um movimento por linha com o saldo e o total de cada produto. */
    private function linhasAnalitico($dados, bool $verCustos, bool $lotes): array
    {
        $movCab = self::colunasMovimento($verCustos, $lotes);
        $linhas = [array_merge(['Produto', 'Descrição', 'Referência', 'Código de barras', 'Unidade', 'Linha'], $movCab, ['Saldo'])];
        $vazio = array_fill(0, count($movCab), '');
        foreach ($dados->data as $p) {
            $ident = [(int) $p->produto, $p->descricao ?? '', $p->referencia ?? '', $p->codigo_barras ?? '', $p->unidade ?? ''];
            $linhas[] = array_merge($ident, ['Saldo anterior'], $vazio, [(float) $p->saldo_anterior]);
            foreach ($p->movimentos ?? [] as $m) {
                $linhas[] = array_merge($ident, ['Movimento'], self::valoresMovimento($m, $verCustos, $lotes), [!empty($m->movimenta_estoque) ? (float) $m->saldo : '']);
            }
            $t = $p->totais;
            $total = $vazio;
            $total[2] = (int) $t->movimentos . ' movimentos';
            $total[3] = 'Estoque atual: ' . self::quantidade($t->estoque_atual);
            $total[8] = (float) $t->entradas;
            $total[9] = (float) $t->saidas;
            $linhas[] = array_merge($ident, ['Total do produto'], $total, [(float) $t->saldo]);
        }
        return $linhas;
    }

    /** Lista sem agrupar: uma linha por movimento, com o produto. */
    private function linhasLista($dados, bool $verCustos, bool $lotes): array
    {
        $linhas = [array_merge(['Produto', 'Descrição', 'Referência', 'Código de barras', 'Unidade'], self::colunasMovimento($verCustos, $lotes))];
        foreach ($dados->data as $m) {
            $linhas[] = array_merge([(int) $m->produto, $m->descricao ?? '', $m->referencia ?? '', $m->codigo_barras ?? '', $m->unidade ?? ''],
                self::valoresMovimento($m, $verCustos, $lotes));
        }
        return $linhas;
    }

    /** Sintético: uma linha por produto. */
    private function linhasSintetico($dados, bool $verCustos): array
    {
        $cab = ['Produto', 'Descrição', 'Referência', 'Código de barras', 'Unidade', 'Entradas'];
        if ($verCustos) $cab = array_merge($cab, ['Custo unitário das entradas', 'Custo das entradas']);
        $cab[] = 'Saídas';
        if ($verCustos) $cab = array_merge($cab, ['Custo unitário das saídas', 'Custo das saídas']);
        $linhas = [array_merge($cab, ['Saldo do período'])];
        foreach ($dados->data as $l) {
            $linha = [(int) $l->produto, $l->descricao ?? '', $l->referencia ?? '', $l->codigo_barras ?? '', $l->unidade ?? '', (float) $l->entradas];
            if ($verCustos) $linha = array_merge($linha, [(float) $l->custo_unitario_entradas, (float) $l->custo_entradas]);
            $linha[] = (float) $l->saidas;
            if ($verCustos) $linha = array_merge($linha, [(float) $l->custo_unitario_saidas, (float) $l->custo_saidas]);
            $linhas[] = array_merge($linha, [(float) $l->saldo]);
        }
        return $linhas;
    }

    /* ------------------------------------------------------------ PDF */

    /**
     * PDF do analítico (por produto: saldo anterior, movimentos com o saldo e o total) ou da lista de movimentos (com o
     * produto em cada linha). Tabelas de até 50 linhas, sem aninhar (dompdf).
     */
    private function pdfMovimentos(Exportacao $exportacao, string $arquivo, string $titulo, $dados, string $descricao, bool $verCustos, bool $lotes, bool $analitico)
    {
        ini_set('memory_limit', '1024M');
        set_time_limit(300);
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => self::quantidade($v);
        $m = fn($v) => number_format((float) $v, 2, ',', '.');
        $colunas = 8 + ($verCustos ? 2 : 0) + ($analitico ? 1 : 0);

        $cab = '<tr><th style="width:6%">Data</th><th style="width:11%">Movimento</th><th style="width:12%">Documento</th><th>' . ($analitico ? '' : 'Produto · ')
            . 'Cliente/fornecedor · transação</th><th style="width:10%">Setor</th><th class="num" style="width:7%">Entrada</th><th class="num" style="width:7%">Saída</th>'
            . ($verCustos ? '<th class="num" style="width:7%">Custo unit.</th><th class="num" style="width:8%">Custo total</th>' : '')
            . '<th style="width:9%">Responsável</th>' . ($analitico ? '<th class="num" style="width:7%">Saldo</th>' : '') . '</tr>';
        $linhaMov = function ($mv, string $produto = '') use ($e, $q, $m, $verCustos, $lotes, $analitico) {
            $marcas = (!empty($mv->cancelada) ? ' <small>(cancelado)</small>' : '') . (empty($mv->movimenta_estoque) ? ' <small>(não movimentou)</small>' : '');
            $obs = implode(' · ', array_filter([$mv->participante ?? '', $mv->transacao ?? '']));
            $textoLotes = $lotes ? self::textoLotes($mv) : '';
            return '<tr class="' . (empty($mv->movimenta_estoque) ? 'sem' : '') . '"><td>' . self::data($mv->data ?? '') . '</td><td>' . $e(self::tipoDoMovimento($mv)) . $marcas . '</td>'
                . '<td>' . $e($mv->documento->texto ?? '') . '</td><td>' . ($produto !== '' ? '<b>' . $e($produto) . '</b><br>' : '') . $e($obs)
                . ($textoLotes !== '' ? '<br><small>Lotes: ' . $e($textoLotes) . '</small>' : '') . '</td>'
                . '<td>' . $e(self::comCodigo($mv->setor ?? 0, $mv->setor_nome ?? '')) . '</td>'
                . '<td class="num">' . ($mv->entrada ? $q($mv->entrada) : '') . '</td><td class="num">' . ($mv->saida ? $q($mv->saida) : '') . '</td>'
                . ($verCustos ? '<td class="num">' . (isset($mv->custo_unitario) ? $m($mv->custo_unitario) : '') . '</td><td class="num">' . (isset($mv->custo_total) ? $m($mv->custo_total) : '') . '</td>' : '')
                . '<td>' . $e($mv->responsavel ?? '') . '</td>' . ($analitico ? '<td class="num">' . (!empty($mv->movimenta_estoque) ? $q($mv->saldo) : '') . '</td>' : '') . '</tr>';
        };

        $linhasHtml = [];
        foreach ($dados->data as $o) {
            if (!$analitico) {
                $linhasHtml[] = $linhaMov($o, (int) $o->produto . ' - ' . ($o->descricao ?? '') . ' (' . ($o->unidade ?? '') . ')');
                continue;
            }
            $linhasHtml[] = '<tr class="prod"><td colspan="' . $colunas . '">Produto ' . (int) $o->produto . ' - ' . $e($o->descricao) . ($o->referencia ? ' <small>(' . $e($o->referencia) . ')</small>' : '')
                . ' · ' . $e($o->unidade) . '</td></tr>';
            $linhasHtml[] = '<tr class="sub"><td colspan="' . ($colunas - 1) . '" class="num">Saldo anterior</td><td class="num">' . $q($o->saldo_anterior) . '</td></tr>';
            foreach ($o->movimentos ?? [] as $mv) $linhasHtml[] = $linhaMov($mv);
            $t = $o->totais;
            $linhasHtml[] = '<tr class="tot"><td colspan="5">Total do produto: ' . (int) $t->movimentos . ((int) $t->movimentos === 1 ? ' movimento' : ' movimentos')
                . ' · Estoque atual: ' . $q($t->estoque_atual) . '</td><td class="num">' . $q($t->entradas) . '</td><td class="num">' . $q($t->saidas) . '</td>'
                . ($verCustos ? '<td colspan="2"></td>' : '')
                . '<td></td><td class="num">' . $q($t->saldo) . '</td></tr>';
        }
        $corpo = self::emBlocos($cab, $linhasHtml) . $this->rodapeTotais($dados, $verCustos)
            . '<p><small>' . ($analitico ? 'Saldo anterior = estoque atual dos setores menos os movimentos de estoque desde a data inicial. ' : '')
            . 'Movimento cancelado ou que não movimentou o estoque não muda o saldo.' . ($verCustos ? ' Custo gravado no movimento, na unidade exibida.' : '') . '</small></p>';
        $estilos = '.tabela{width:100%;border-collapse:collapse;font-size:7.5px}.tabela th{background:#eef2f6;text-align:left;padding:3px}.tabela th.num{text-align:right}'
            . '.tabela td{padding:2px 3px;vertical-align:top;border-bottom:1px dotted #e2e8f0}.tabela tr.prod td{border-top:1px solid #94a3b8;font-weight:bold;background:#f1f5f9;font-size:8px}'
            . '.tabela tr.sub td{color:#475569}.tabela tr.sem td{color:#94a3b8}.tabela tr.tot td{font-weight:bold;border-bottom:1px solid #cbd5e1}'
            . '.num{text-align:right}.tabela small{color:#6b7280;font-weight:normal}';
        return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', ['corpo' => $corpo, 'estilos' => $estilos, 'total' => (int) $dados->total]);
    }

    /** PDF do sintético: uma linha por produto. */
    private function pdfSintetico(Exportacao $exportacao, string $arquivo, string $titulo, $dados, string $descricao, bool $verCustos)
    {
        ini_set('memory_limit', '1024M');
        set_time_limit(300);
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => self::quantidade($v);
        $m = fn($v) => number_format((float) $v, 2, ',', '.');
        $cab = '<tr><th style="width:6%">Produto</th><th>Descrição</th><th style="width:5%">Unid.</th><th class="num" style="width:8%">Entradas</th>'
            . ($verCustos ? '<th class="num" style="width:8%">Custo unit.</th><th class="num" style="width:9%">Custo entradas</th>' : '')
            . '<th class="num" style="width:8%">Saídas</th>'
            . ($verCustos ? '<th class="num" style="width:8%">Custo unit.</th><th class="num" style="width:9%">Custo saídas</th>' : '')
            . '<th class="num" style="width:8%">Saldo</th></tr>';
        $linhasHtml = [];
        foreach ($dados->data as $l) {
            $linhasHtml[] = '<tr><td>' . (int) $l->produto . '</td><td>' . $e($l->descricao) . ($l->referencia ? ' <small>(' . $e($l->referencia) . ')</small>' : '') . '</td>'
                . '<td>' . $e($l->unidade) . '</td><td class="num">' . $q($l->entradas) . '</td>'
                . ($verCustos ? '<td class="num">' . $m($l->custo_unitario_entradas) . '</td><td class="num">' . $m($l->custo_entradas) . '</td>' : '')
                . '<td class="num">' . $q($l->saidas) . '</td>'
                . ($verCustos ? '<td class="num">' . $m($l->custo_unitario_saidas) . '</td><td class="num">' . $m($l->custo_saidas) . '</td>' : '')
                . '<td class="num">' . $q($l->saldo) . '</td></tr>';
        }
        $corpo = self::emBlocos($cab, $linhasHtml) . $this->rodapeTotais($dados, $verCustos)
            . '<p><small>Só os movimentos dos filtros; custo unitário = custo total ÷ quantidade, na unidade exibida.</small></p>';
        $estilos = '.tabela{width:100%;border-collapse:collapse;font-size:8px}.tabela th{background:#eef2f6;text-align:left;padding:3px}.tabela th.num{text-align:right}'
            . '.tabela td{padding:2px 3px;vertical-align:top;border-bottom:1px dotted #e2e8f0}.num{text-align:right}.tabela small{color:#6b7280}';
        return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', ['corpo' => $corpo, 'estilos' => $estilos, 'total' => (int) $dados->total]);
    }

    private static function emBlocos(string $cab, array $linhasHtml): string
    {
        $corpo = '';
        foreach (array_chunk($linhasHtml, 50) as $bloco) {
            $corpo .= '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . implode('', $bloco) . '</tbody></table>';
        }
        return $corpo;
    }

    private function rodapeTotais($dados, bool $verCustos): string
    {
        $t = $dados->totais;
        $custos = $verCustos && isset($t->custo_entradas)
            ? ' · Custo das entradas: ' . number_format((float) $t->custo_entradas, 2, ',', '.') . ' · Custo das saídas: ' . number_format((float) $t->custo_saidas, 2, ',', '.') : '';
        return '<p class="num"><b>Total geral: ' . (int) $t->produtos . ' produtos · ' . (int) $t->movimentos . ' movimentos' . $custos . '</b></p>';
    }

    /* ------------------------------------------------------------ apoio */

    private function filtrosDaRequisicao(): array
    {
        $filtros = [];
        foreach (self::FILTROS as $nome) {
            $valor = trim((string) $this->request->getGet($nome));
            // Só o que um filtro pode ter (códigos, datas, opções, "filial:código"); a API valida o resto
            if ($valor !== '' && preg_match('/^[0-9A-Za-z_:.\-]{1,40}$/', $valor)) {
                $filtros[$nome] = $valor;
            }
        }
        // Lote/série: texto livre (sem caracteres de controle), até 60
        $lote = trim((string) $this->request->getGet('lote'));
        if ($lote !== '' && mb_strlen($lote) <= 60 && !preg_match('/[\x00-\x1F\x7F]/', $lote)) {
            $filtros['lote'] = $lote;
        }
        return $filtros;
    }

    private function consultar(array $filtros)
    {
        $resposta = $this->curl->request('GET', 'movimentacao_produtos/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge($filtros, ['offset' => 0, 'limit' => -1]),
        ]);
        $corpo = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 ? $corpo : (object) ['message' => $corpo->message ?? null];
    }

    private function descreverFiltros(array $f): string
    {
        $nome = fn($campo) => trim((string) $this->request->getGet($campo . '_nome'));
        $partes = ['Período: ' . self::data($f['data_inicial'] ?? '') . ' a ' . self::data($f['data_final'] ?? '')];
        foreach (self::ROTULOS as $campo => $rotulo) {
            if (!empty($f[$campo])) $partes[] = $rotulo . ': ' . ($nome($campo) ?: $f[$campo]);
        }
        $partes[] = self::SITUACOES[$f['situacao'] ?? 'normal'] ?? self::SITUACOES['normal'];
        $partes[] = self::ESTOQUE[$f['estoque'] ?? 'movimentou'] ?? self::ESTOQUE['movimentou'];
        $partes[] = 'Quantidades na ' . (self::UNIDADES[$f['unidade'] ?? 'saida'] ?? self::UNIDADES['saida']);
        if (($f['custo'] ?? '') === 'ultimo') $partes[] = 'Pelo último custo';
        if (($f['somente_lote'] ?? '') === 'S') $partes[] = 'Só produtos com controle de lote/série';
        return implode(' · ', $partes);
    }

    private static function tipoDoMovimento($m): string
    {
        return trim((string) ($m->tipo_nome ?? $m->tipo ?? ''));
    }

    private static function textoLotes($m): string
    {
        $partes = [];
        foreach ($m->lotes ?? [] as $l) {
            $nome = trim(implode(' / ', array_filter([trim((string) ($l->lote ?? '')), trim((string) ($l->serie ?? ''))])));
            $partes[] = ($nome !== '' ? $nome : 'sem número') . ': ' . self::quantidade($l->quantidade ?? 0);
        }
        return implode('; ', $partes);
    }

    private static function comCodigo($codigo, string $nome): string
    {
        return (int) $codigo ? (int) $codigo . ' - ' . $nome : $nome;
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
