<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras e Estoque > Estoque > Relatório de transferências (desktop VENDAS/RelMvtoInterno.pas, "Transferências/Movimentos
 * Internos"; permissão 052.01). Transferências entre setores e requisições do período, com os produtos e o valor pelo custo
 * médio (053.08) ou pelo preço de uma tabela (053.09). Consulta na API (/relatorio_transferencias); esta tela tem os
 * filtros, a grid e a exportação (PDF agrupado como o desktop, Excel e CSV) de todas as movimentações do filtro.
 */
class Transfer_report extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Estoque > Movimentação interna > 052 - Relatório > Acessar
    private const PERMISSAO = '052.01';
    private const FORMATOS = ['csv', 'xlsx', 'pdf'];
    private const VALORES = ['nenhum', 'custo', 'preco'];
    private const TITULO_VALOR = ['custo' => 'Custo médio', 'preco' => 'Preço de venda'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Relatório de transferências',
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
        return redirect()->to($anterior && strpos($anterior, 'purchase/transfer_report') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js'
        );
        $this->scripts_m[] = '/dist/js/purchase/transfer_report/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/transfer_report/index', $this->context);
    }

    /**
     * Exporta todas as movimentações do filtro.
     * GET purchase/transfer_report/exportar/{csv|xlsx|pdf}?data_inicial=&data_final=&tipo=&situacao=&requerente=&origem=
     *     &destino=&centro_custo=&producao=&com_producao=1&pedido=&produtos=1&valor=&tabela= (+ *_nome para descrever os filtros)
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
                ->setBody($dados->message ?? 'Não foi possível montar o relatório de transferências agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'relatorio-de-transferencias-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros);
        $comProdutos = $filtros['produtos'] === '1';
        $valor = $dados->valor ?? 'nenhum';

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $descricao, $comProdutos, $valor);
        }
        $linhas = $this->linhasPlanilha($dados, $comProdutos, $valor);
        // Referência e código de barras como texto no Excel (colunas a partir de 1)
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Transferências', $linhas, $descricao, $comProdutos ? [17, 18] : [], 'B2');
    }

    /** Uma linha por movimentação ou, com os produtos, uma por produto (com os dados da movimentação em cada uma). */
    private function linhasPlanilha($dados, bool $comProdutos, string $valor): array
    {
        $comValor = $valor !== 'nenhum';
        $cabecalho = ['Código', 'Tipo', 'Data do movimento', 'Requerente', 'Efetivação/cancelamento', 'Responsável', 'Origem/baixa',
            'Destino/requisitante', 'Centro de custo', 'Situação', 'Histórico',
            'Ordem de produção', 'Produto da OP', 'Pedido'];
        if ($comProdutos) {
            $cabecalho = array_merge($cabecalho, ['Item', 'Produto', 'Referência', 'Código de barras', 'Descrição', 'Quantidade', 'Unidade', 'Fator da unidade']);
            if ($comValor) $cabecalho = array_merge($cabecalho, [self::TITULO_VALOR[$valor] . ' (unidade base)', 'Total']);
        }
        $linhas = [$cabecalho];
        foreach ($dados->data as $m) {
            $mov = [(int) $m->codigo, $m->tipo_texto ?? '', self::data($m->data_mov ?? ''), self::pessoa($m->requerente, $m->requerente_nome ?? ''),
                self::data($m->data_efetuacao ?? ''), self::pessoa($m->responsavel, $m->responsavel_nome ?? ''), self::setor($m->origem, $m->origem_nome ?? ''),
                self::setor($m->destino, $m->destino_nome ?? ''), self::setor($m->centro_custo, $m->centro_custo_nome ?? ''), $m->situacao_texto ?? '', $m->historico ?? '',
                (int) ($m->producao ?? 0) ?: '', self::setor($m->producao_produto ?? 0, $m->producao_descricao ?? ''), (int) ($m->pedido ?? 0) ?: ''];
            if (!$comProdutos) {
                $linhas[] = $mov;
                continue;
            }
            foreach ($m->produtos ?? [] as $p) {
                $linha = array_merge($mov, [(int) $p->item, (int) $p->produto, $p->referencia ?? '', $p->codigo_barras ?? '', $p->descricao ?? '',
                    (float) $p->quantidade, $p->unidade ?? '', (float) ($p->fator ?? 1)]);
                if ($comValor) $linha = array_merge($linha, [(float) $p->unitario, (float) $p->total]);
                $linhas[] = $linha;
            }
            if (empty($m->produtos)) $linhas[] = $mov;
        }
        $t = $dados->totais;
        $total = ['Total geral', (int) $t->movimentos . ' movimentações'];
        if ($comProdutos) {
            $total = array_pad($total, count($cabecalho) - ($comValor ? 2 : 0), '');
            $total[14] = (int) $t->itens . ' itens';
            if ($comValor) $total = array_merge($total, ['', (float) $t->valor]);
        }
        $linhas[] = $total;
        return $linhas;
    }

    /**
     * PDF como o relatório do desktop: uma linha por movimentação e, com os produtos, as linhas dos produtos logo abaixo
     * (com o total de itens e o total do movimento) e o total geral no fim. Tabelas de até 50 linhas, sem aninhar (dompdf).
     */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, string $descricao, bool $comProdutos, string $valor)
    {
        ini_set('memory_limit', '1024M');
        set_time_limit(300);
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $m = fn($v) => number_format((float) $v, 2, ',', '.');
        $comValor = $comProdutos && $valor !== 'nenhum';

        $cab = '<tr><th style="width:6%">Código</th><th style="width:5%">Tipo</th><th style="width:7%">Data mov.</th><th style="width:13%">Requerente</th>'
            . '<th style="width:7%">Efet./canc.</th><th style="width:12%">Responsável</th><th style="width:13%">Origem/baixa</th>'
            . '<th style="width:13%">Destino/requisitante</th><th style="width:15%">OP / pedido</th><th>Situação</th></tr>';
        $linhasHtml = [];
        foreach ($dados->data as $mov) {
            $linhasHtml[] = '<tr class="mov"><td>' . (int) $mov->codigo . '</td><td>' . ($mov->tipo === 'Q' ? 'REQ' : 'TRAN') . '</td>'
                . '<td>' . self::data($mov->data_mov ?? '') . '</td><td>' . $e(self::pessoa($mov->requerente, $mov->requerente_nome ?? '')) . '</td>'
                . '<td>' . self::data($mov->data_efetuacao ?? '') . '</td><td>' . $e(self::pessoa($mov->responsavel, $mov->responsavel_nome ?? '')) . '</td>'
                . '<td>' . $e(self::setor($mov->origem, $mov->origem_nome ?? '')) . '</td><td>' . $e(self::setor($mov->destino, $mov->destino_nome ?? '')) . '</td>'
                . '<td>' . $e(self::opEPedido($mov)) . '</td><td>' . $e($mov->situacao_texto ?? '') . '</td></tr>';
            if (!$comProdutos) continue;
            foreach ($mov->produtos ?? [] as $p) {
                $ident = trim(implode(' · ', array_filter([$p->referencia ?? '', $p->codigo_barras ?? ''])));
                $linhasHtml[] = '<tr class="prod"><td></td><td class="num">' . (int) $p->produto . '</td><td colspan="3">' . $e($p->descricao ?? '')
                    . ($ident !== '' ? ' <small>(' . $e($ident) . ')</small>' : '') . '</td>'
                    . '<td class="num">' . self::quantidade($p->quantidade) . ' ' . $e($p->unidade ?? '')
                    . ((float) ($p->fator ?? 1) > 1 ? ' <small>(× ' . self::quantidade($p->fator) . ')</small>' : '') . '</td>'
                    . ($comValor ? '<td class="num">' . $e(self::TITULO_VALOR[$valor]) . ' ' . $m($p->unitario) . '</td><td class="num">' . $m($p->total) . '</td><td colspan="2"></td>' : '<td colspan="4"></td>')
                    . '</tr>';
            }
            $qtdItens = (int) ($mov->total_itens ?? 0);
            $linhasHtml[] = '<tr class="sub"><td></td><td colspan="5">Total de itens: ' . $qtdItens . '</td>'
                . ($comValor ? '<td class="num">Total do movimento:</td><td class="num">' . $m($mov->total_valor) . '</td><td colspan="2"></td>' : '<td colspan="4"></td>') . '</tr>';
        }
        $corpo = '';
        foreach (array_chunk($linhasHtml, 50) as $bloco) {
            $corpo .= '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . implode('', $bloco) . '</tbody></table>';
        }
        $t = $dados->totais;
        $corpo .= '<p class="num"><b>Total de movimentações: ' . (int) $t->movimentos
            . ($comProdutos ? ' · itens: ' . (int) $t->itens : '')
            . ($comValor ? ' · Total geral (' . $e(mb_strtolower(self::TITULO_VALOR[$valor])) . '): ' . $m($t->valor) : '') . '</b></p>';
        if ($comValor) {
            $corpo .= '<p><small>Valor na unidade base: quantidade × fator da unidade × '
                . ($valor === 'custo' ? 'custo médio gravado no item' : 'preço da tabela escolhida') . '.</small></p>';
        }
        $estilos = '.tabela{width:100%;border-collapse:collapse;font-size:8.5px}.tabela th{background:#eef2f6;text-align:left;padding:3px}'
            . '.tabela td{padding:3px;vertical-align:top}.tabela tr.mov td{border-top:1px solid #cbd5e1;font-weight:bold}'
            . '.tabela tr.prod td{color:#334155;font-size:8px}.tabela tr.sub td{color:#475569;font-size:8px;border-bottom:1px dotted #cbd5e1}'
            . '.num{text-align:right}.tabela small{color:#6b7280}';
        return $exportacao->pdf($arquivo, 'Relatório de transferências', [], [], $descricao, 'landscape',
            ['corpo' => $corpo, 'estilos' => $estilos, 'total' => (int) $t->movimentos]);
    }

    private function filtrosDaRequisicao(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        // Códigos como as buscas devolvem (podem vir codificados): só letras e números
        $codigo = fn($nome) => preg_match('/^[0-9A-Za-z]+$/', $g($nome)) ? $g($nome) : '';
        $tipo = strtoupper($g('tipo'));
        return [
            'data_inicial' => $data('data_inicial'),
            'data_final'   => $data('data_final'),
            'tipo'         => in_array($tipo, ['T', 'Q', 'TODOS'], true) ? $tipo : 'T',
            'situacao'     => preg_match('/^[ARECX](,[ARECX])*$/', strtoupper($g('situacao'))) ? strtoupper($g('situacao')) : '',
            'requerente'   => $codigo('requerente'),
            'origem'       => $codigo('origem'),
            'destino'      => $codigo('destino'),
            'centro_custo' => $codigo('centro_custo'),
            // OP e pedido vão como vieram: a API recusa o código que não lê, em vez de listar tudo
            'producao'     => $g('producao'),
            'com_producao' => $g('com_producao') === '1' ? '1' : '',
            'pedido'       => $g('pedido'),
            'produtos'     => $g('produtos') === '1' ? '1' : '',
            'valor'        => in_array($g('valor'), self::VALORES, true) ? $g('valor') : 'nenhum',
            'tabela'       => ctype_digit($g('tabela')) ? $g('tabela') : '',
        ];
    }

    private function consultar(array $filtros)
    {
        $resposta = $this->curl->request('GET', 'relatorio_transferencias/', [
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
        $tipos = ['T' => 'Transferências', 'Q' => 'Requisições', 'TODOS' => 'Transferências e requisições'];
        $partes = [$tipos[$f['tipo']], self::periodo($f['data_inicial'], $f['data_final'])];
        $partes[] = 'Situação: ' . ($f['situacao'] !== '' ? ($nome('situacao') ?: $f['situacao']) : 'todas');
        $rotulos = ['requerente' => 'Requerente', 'origem' => 'Origem/baixa', 'destino' => 'Destino/requisitante', 'centro_custo' => 'Centro de custo'];
        foreach ($rotulos as $campo => $rotulo) {
            if ($f[$campo] !== '') $partes[] = $rotulo . ': ' . ($nome($campo) ?: $f[$campo]);
        }
        if ($f['producao'] !== '') $partes[] = $nome('producao') ?: 'OP ' . $f['producao'];
        elseif ($f['com_producao'] === '1') $partes[] = 'Só com ordem de produção';
        if ($f['pedido'] !== '') $partes[] = $nome('pedido') ?: 'Pedido ' . $f['pedido'];
        if ($f['produtos'] === '1') {
            $partes[] = 'Com os produtos' . ($f['valor'] !== 'nenhum' ? ' e o ' . mb_strtolower(self::TITULO_VALOR[$f['valor']])
                . ($f['valor'] === 'preco' ? ' (' . ($nome('tabela') ?: 'tabela ' . $f['tabela']) . ')' : '') : '');
        }
        return implode(' · ', $partes);
    }

    private static function periodo(string $inicio, string $fim): string
    {
        if ($inicio !== '' && $fim !== '') return 'Data do movimento: ' . self::data($inicio) . ' a ' . self::data($fim);
        if ($inicio !== '') return 'Data do movimento: a partir de ' . self::data($inicio);
        return 'Data do movimento: ' . ($fim !== '' ? 'até ' . self::data($fim) : 'todas');
    }

    /** "OP 1001 (90-Mesa) · Pedido 55"; a OP excluída fica só com o número. */
    private static function opEPedido($mov): string
    {
        $produto = self::setor($mov->producao_produto ?? 0, $mov->producao_descricao ?? '');
        return implode(' · ', array_filter([
            (int) ($mov->producao ?? 0) ? 'OP ' . (int) $mov->producao . ($produto !== '' ? ' (' . $produto . ')' : '') : '',
            (int) ($mov->pedido ?? 0) ? 'Pedido ' . (int) $mov->pedido : '',
        ]));
    }

    private static function pessoa($codigo, string $nome): string
    {
        return (int) $codigo ? (int) $codigo . '/' . $nome : '';
    }

    private static function setor($codigo, string $nome): string
    {
        return (int) $codigo ? (int) $codigo . '-' . $nome : '';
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
