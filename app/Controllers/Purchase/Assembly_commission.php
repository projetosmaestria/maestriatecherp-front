<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras e Estoque > Montagem > Comissão sobre montagem (desktop u_relatorioComissaoMontagem.pas +
 * relatorioComissaoMontagem.fr3, permissão 063.05).
 * Comissão de cada responsável pelos produtos dos lotes de montagem, agrupada por lote, produto ou responsável com
 * subtotal e total geral. Consulta e cálculo na API (/comissao_montagem); esta tela tem os filtros, a grid agrupada e
 * a exportação em PDF (agrupado como o fr3), Excel e CSV com todas as linhas dos filtros.
 */
class Assembly_commission extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Montagem > 063 - Lotes de montagem > Relatórios
    private const PERMISSAO = '063.05';

    private const PERIODOS = ['finalizacao' => 'Data de finalização', 'abertura' => 'Data de abertura'];
    private const SITUACOES = ['todos' => 'Todos', 'A' => 'Aberto', 'F' => 'Finalizado'];
    private const AGRUPAMENTOS = ['lote' => 'Lote', 'produto' => 'Produto', 'responsavel' => 'Responsável'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Comissão sobre montagem',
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
        return redirect()->to($anterior && strpos($anterior, 'purchase/assembly_commission') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/assembly_commission/index.js';
        return $this->tela('purchase/assembly_commission/index');
    }

    /**
     * Exporta todas as linhas dos filtros, na ordem do agrupamento.
     * GET purchase/assembly_commission/exportar/{csv|xlsx|pdf}?periodo=&data_inicial=&data_final=&situacao=&produto=
     *     &setor=&responsavel=&lote=&agrupar=&insumos=1 (+ *_nome para descrever os filtros); valores=N tira a comissão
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
                ->setBody($dados->message ?? 'Não foi possível montar o relatório de comissão sobre montagem para exportar agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'comissao-sobre-montagem-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $valores = $this->request->getGet('valores') !== 'N';

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $descricaoFiltros, $filtros['agrupar'], $filtros['insumos'] === '1', $valores);
        }

        $linhas = [[
            'Lote', 'Abertura', 'Finalização', 'Situação', 'Setor', 'Nome do setor', 'Empresa', 'Produto', 'Descrição', 'Unidade',
            'Responsável', 'Nome do responsável', 'Responsáveis do lote', 'Qtde. do lote', 'Produzido', 'Qtde. creditada',
            'Valor unitário', 'Comissão', 'Lote grande (*)', 'Sem valor cadastrado',
        ]];
        foreach ($dados->data as $o) {
            $linhas[] = [
                (int) $o->lote, self::data($o->data_abertura ?? ''), self::data($o->data_fechamento ?? ''), ($o->situacao ?? '') === 'F' ? 'Finalizado' : 'Aberto',
                (int) $o->setor, $o->setor_nome ?? '', (int) $o->filial ?: '', (int) $o->produto, $o->descricao ?? '', $o->unidade ?? '',
                (int) $o->responsavel, $o->responsavel_nome ?? '', $o->responsaveis ?? '', (float) $o->qtde, (float) $o->produzido, (float) $o->qtde_creditada,
                (float) $o->valor_unitario, (float) $o->comissao, !empty($o->lote_grande) ? 'Sim' : '', !empty($o->sem_valor) ? 'Sim' : '',
            ];
        }
        $t = $dados->totais ?? null;
        if ($t) {
            $linhas[] = ['Total geral', '', '', '', '', '', '', '', (int) $t->registros . ' linhas', '', '', '', '', '', '', (float) $t->produzido, '', (float) $t->comissao, '', ''];
        }
        if ($filtros['insumos'] === '1') {
            $linhas[0][] = 'Insumos';
            foreach ($dados->data as $i => $o) $linhas[$i + 1][] = implode('; ', array_map(fn($c) => self::insumo($c), $o->insumos ?? []));
            if ($t) $linhas[count($linhas) - 1][] = '';
        }
        if (!$valores) {
            // Sem as colunas de valor: Valor unitário, Comissão e Sem valor cadastrado
            $linhas = array_map(fn($l) => array_values(array_diff_key($l, [16 => 1, 17 => 1, 19 => 1])), $linhas);
        }
        // Unidade como texto no Excel (colunas 1-based)
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Comissão sobre montagem', $linhas, $descricaoFiltros, [10], 'B2');
    }

    /**
     * PDF agrupado como o relatorioComissaoMontagem.fr3: cabeçalho do grupo, as colunas do fr3 (com o responsável da
     * linha), "(*)" no lote grande, subtotal por grupo e total geral. Tabelas em blocos de 50 linhas e sem aninhar (dompdf).
     */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, string $descricaoFiltros, string $agrupar, bool $insumos = false, bool $valores = true)
    {
        ini_set('memory_limit', '1024M');
        set_time_limit(300);
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => self::quantidade($v);
        $m = fn($v) => number_format((float) $v, 2, ',', '.');
        $u = fn($v) => number_format((float) $v, 4, ',', '.');

        $porGrupo = [];
        foreach ($dados->data as $o) {
            $porGrupo[(string) $o->grupo_chave][] = $o;
        }
        $grupos = [];
        foreach ($dados->grupos ?? [] as $g) $grupos[(string) $g->chave] = $g;

        $cab = '<tr><th style="width:6%">Lote</th><th style="width:12%">Setor</th><th style="width:6%">Produto</th><th>Descrição</th>'
            . '<th class="num" style="width:8%">Qtde. produzido</th><th style="width:7%">Situação</th>'
            . ($valores ? '<th class="num" style="width:7%">Unit. comissão</th><th class="num" style="width:9%">Total comissão</th>' : '') . '<th style="width:16%">Responsável</th></tr>';

        $corpo = '';
        foreach ($porGrupo as $chave => $itens) {
            $linhasHtml = [];
            $comInsumos = [];
            foreach ($itens as $o) {
                // Os insumos são do produto no lote: aparecem uma vez no grupo, na linha do primeiro responsável
                $textoInsumos = '';
                if ($insumos && empty($comInsumos[$o->lote . '/' . $o->item])) {
                    $comInsumos[$o->lote . '/' . $o->item] = true;
                    $textoInsumos = '<br><small>' . (!empty($o->insumos) ? 'Insumos: ' . $e(implode('; ', array_map(fn($c) => self::insumo($c), $o->insumos))) : 'Sem insumos no lote') . '</small>';
                }
                $marca = !empty($o->lote_grande) ? ' <b>(*)</b>' : '';
                $outros = ($o->responsaveis ?? '') !== '' && (int) $o->num_div > 1 ? '<br><small>Lote: ' . $e($o->responsaveis) . '</small>' : '';
                $linhasHtml[] = '<tr><td>' . (int) $o->lote . '</td><td>' . $e($o->setor_nome ?? '') . '</td><td>' . (int) $o->produto . '</td>'
                    . '<td>' . $e($o->descricao ?? '') . $textoInsumos . '</td><td class="num">' . (!empty($o->lote_grande) ? '<b>' . $q($o->qtde_creditada) . '</b>' : $q($o->qtde_creditada)) . $marca . '</td>'
                    . '<td>' . (($o->situacao ?? '') === 'F' ? 'Finalizado' : 'Aberto') . '</td>'
                    . ($valores ? '<td class="num">' . $u($o->valor_unitario) . (!empty($o->sem_valor) ? '<br><small>sem cadastro</small>' : '') . '</td>'
                    . '<td class="num">' . $m($o->comissao) . '</td>' : '') . '<td>' . $e($o->responsavel_nome ?? '') . $outros . '</td></tr>';
            }
            $g = $grupos[$chave] ?? null;
            $rodape = '<tr><td colspan="4"><b>Subtotal' . ($g ? ': ' . (int) $g->registros . ' ' . ((int) $g->registros === 1 ? 'linha' : 'linhas') : '') . '</b></td>'
                . '<td class="num"><b>' . $q($g->produzido ?? 0) . '</b></td><td></td>' . ($valores ? '<td></td><td class="num"><b>' . $m($g->comissao ?? 0) . '</b></td>' : '') . '<td></td></tr>';
            $corpo .= '<h3 class="grupo">' . $e($g->titulo ?? $chave) . '</h3>';
            $blocos = array_chunk($linhasHtml, 50);
            foreach ($blocos as $i => $bloco) {
                $corpo .= '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . implode('', $bloco) . '</tbody>'
                    . ($i === count($blocos) - 1 ? '<tfoot>' . $rodape . '</tfoot>' : '') . '</table>';
            }
        }
        $t = $dados->totais ?? null;
        if ($t) {
            $corpo .= '<p class="num"><b>Total geral: ' . (int) $t->registros . ' ' . ((int) $t->registros === 1 ? 'linha' : 'linhas')
                . ' · quantidade ' . $q($t->produzido) . ($valores ? ' · comissão R$ ' . $m($t->comissao) : '') . '</b></p>';
        }
        $regra = $dados->contexto->regra_lote_grande ?? null;
        $corpo .= '<p><small>Uma linha por responsável × produto do lote.' . ($valores ? ' Valor unitário do cadastro de comissão sobre montagem do produto (empresa + setor).' : '')
            . ($regra ? ' (*) Lote grande: produto do grupo ' . (int) $regra->grupo . ', subgrupo ' . (int) $regra->subgrupo . ' com ' . (int) $regra->minimo
                . ' ou mais produzidos: quantidade dividida entre os responsáveis' . ($valores ? ' e ' . $m($regra->valorDividido) . ' por unidade quando há mais de um' : '') . '.' : '')
            . ($agrupar === 'lote' ? ' Subtotal da quantidade por lote: produzido de cada produto do lote.' : ' Subtotal da quantidade: soma da quantidade creditada de cada linha.')
            . '</small></p>';
        $estilos = '.grupo{font-size:11px;margin:10px 0 4px;color:#1e1d3f}.tabela{width:100%;border-collapse:collapse;font-size:8.5px}'
            . '.tabela th{background:#eef2f6;text-align:left;padding:3px}.tabela td{border-bottom:1px solid #e5e7eb;padding:3px;vertical-align:top}'
            . '.num{text-align:right}.tabela th.num{text-align:right}.tabela small{color:#6b7280}.tabela tfoot td{border-top:1px solid #9ca3af}'
            . '.grupo{page-break-after:avoid}.tabela tfoot tr{page-break-before:avoid}';
        return $exportacao->pdf($arquivo, $valores ? 'Comissão sobre montagem' : 'Controle de montagem', [], [], $descricaoFiltros, 'landscape',
            ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($dados->data)]);
    }

    private function filtrosDaListagem(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $numero = fn($nome) => ctype_digit($g($nome)) ? $g($nome) : '';
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        return [
            'periodo'      => array_key_exists($g('periodo'), self::PERIODOS) ? $g('periodo') : 'finalizacao',
            'data_inicial' => $data('data_inicial'),
            'data_final'   => $data('data_final'),
            'situacao'     => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : 'todos',
            'produto'      => $numero('produto'),
            'setor'        => $numero('setor'),
            'responsavel'  => $numero('responsavel'),
            'lote'         => $numero('lote'),
            'insumos'      => $g('insumos') === '1' ? '1' : '',
            'agrupar'      => array_key_exists($g('agrupar'), self::AGRUPAMENTOS) ? $g('agrupar') : 'lote',
        ];
    }

    private function listar(array $filtros)
    {
        $resposta = $this->curl->request('GET', 'comissao_montagem/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge(array_filter($filtros, fn($v) => $v !== ''), ['offset' => 0, 'limit' => -1]),
        ]);
        $corpo = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 ? $corpo : (object) ['message' => $corpo->message ?? null];
    }

    private function descreverFiltros(array $f): string
    {
        $nome = fn($campo) => trim((string) $this->request->getGet($campo . '_nome'));
        $partes = [self::PERIODOS[$f['periodo']] . ': ' . self::data($f['data_inicial']) . ' a ' . self::data($f['data_final'])];
        $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        foreach (['setor' => 'Setor', 'produto' => 'Produto', 'responsavel' => 'Responsável', 'lote' => 'Lote'] as $campo => $rotulo) {
            if ($f[$campo] !== '') $partes[] = $rotulo . ': ' . ($nome($campo) !== '' ? $nome($campo) : $f[$campo]);
        }
        $partes[] = 'Agrupado por ' . mb_strtolower(self::AGRUPAMENTOS[$f['agrupar']]);
        return implode(' · ', $partes);
    }

    /** "15 - Disjuntor: 4 UN (montado 2)" */
    private static function insumo($c): string
    {
        return $c->subproduto . ' - ' . $c->descricao . ': ' . self::quantidade($c->quantidade) . ' ' . $c->unidade
            . ((float) $c->montada !== (float) $c->quantidade ? ' (montado ' . self::quantidade($c->montada) . ')' : '');
    }

    private static function data(string $iso): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $iso, $p) ? "{$p[3]}/{$p[2]}/{$p[1]}" : '';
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
