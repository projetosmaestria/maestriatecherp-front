<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras e Estoque > Estoque > Extrato de produtos (desktop _Shared/forms_relatorio/u_relExtratoProdutos.pas, "Relatório
 * Extrato de Produtos"; permissão 059.01). Dois modos, como o desktop: o extrato (saldo anterior, movimentos com o saldo
 * acumulado e os pedidos a entregar de cada produto no setor) e o mapa do movimento (uma linha por produto e setor).
 * Consulta na API (/extrato_produtos); esta tela tem os filtros, a grid e a exportação (PDF, Excel e CSV) do filtro todo.
 */
class Product_statement extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Estoque > Relatórios > 059 - Movimentação de produtos/séries/lotes > Acessar
    private const PERMISSAO = '059.01';
    private const FORMATOS = ['csv', 'xlsx', 'pdf'];
    // Filtros repassados à API (ela valida cada um) e os nomes que descrevem os escolhidos
    private const FILTROS = ['modo', 'data_inicial', 'data_final', 'filial', 'setor', 'unidade', 'tipo', 'ent_sai', 'situacao', 'estoque', 'custo',
        'agrupar', 'transacao', 'serie', 'vendedor', 'cliente', 'fornecedor', 'produto', 'grupo', 'subgrupo', 'marca', 'cfop', 'pedidos', 'financeiro_real'];
    private const ROTULOS = ['filial' => 'Empresa', 'setor' => 'Setor', 'produto' => 'Produto', 'tipo' => 'Movimento', 'ent_sai' => 'Entrada/saída',
        'transacao' => 'Transação', 'serie' => 'Série', 'cfop' => 'CFOP', 'vendedor' => 'Vendedor', 'cliente' => 'Cliente', 'fornecedor' => 'Fornecedor',
        'grupo' => 'Grupo', 'subgrupo' => 'Subgrupo', 'marca' => 'Marca'];
    private const UNIDADES = ['entrada' => 'unidade padrão de entrada', 'saida' => 'unidade padrão de saída', 'base' => 'unidade base'];
    private const SITUACOES = ['normal' => 'notas normais', 'cancelada' => 'notas canceladas', 'todas' => 'notas normais e canceladas'];
    private const ESTOQUE = ['movimentou' => 'só o que movimentou estoque', 'nao_movimentou' => 'só o que não movimentou estoque', 'ambos' => 'movimentou ou não o estoque'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Extrato de produtos',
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
        return redirect()->to($anterior && strpos($anterior, 'purchase/product_statement') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/product_statement/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/product_statement/index', $this->context);
    }

    /**
     * Exporta o filtro todo (todos os produtos e setores).
     * GET purchase/product_statement/exportar/{csv|xlsx|pdf}?modo=&data_inicial=&data_final=&... (+ *_nome para descrever os filtros)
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
                ->setBody(strip_tags($dados->message ?? 'Não foi possível montar o extrato de produtos agora. Volte e tente novamente.'));
        }

        $exportacao = new Exportacao($this->curl);
        $mapa = ($dados->contexto->modo ?? 'extrato') === 'mapa';
        $arquivo = ($mapa ? 'mapa-do-movimento-de-estoque-' : 'extrato-de-produtos-') . date('Ymd-Hi');
        $titulo = $mapa ? 'Mapa do movimento de estoque' : 'Extrato de produtos';
        $descricao = $this->descreverFiltros($filtros);
        $verCustos = !empty($dados->contexto->ver_custos);

        if ($formato === 'pdf') {
            return $mapa
                ? $this->pdfMapa($exportacao, $arquivo, $titulo, $dados, $descricao, $verCustos)
                : $this->pdfExtrato($exportacao, $arquivo, $titulo, $dados, $descricao, $verCustos);
        }
        $linhas = $mapa ? $this->linhasMapa($dados, $verCustos) : $this->linhasExtrato($dados, $verCustos);
        // Referência como texto no Excel (colunas a partir de 1)
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $mapa ? [5] : [6], $mapa ? 'C2' : 'H2');
    }

    /* ------------------------------------------------------------ planilhas */

    /** Extrato: uma linha por movimento, com o saldo anterior e os pedidos a entregar de cada produto no setor. */
    private function linhasExtrato($dados, bool $verCustos): array
    {
        $linhas = [['Empresa', 'Setor', 'Nome do setor', 'Produto', 'Descrição', 'Referência', 'Unidade', 'Linha', 'Data', 'Hora', 'Tipo', 'Documento',
            'Cliente/fornecedor/observação', 'Transação', 'CFOP', 'Entrada', 'Saída', 'Saldo', 'Valor unitário', 'Valor total', 'Movimentou estoque', 'Financeiro real']];
        foreach ($dados->data as $b) {
            $ident = [(int) $b->filial, (int) $b->setor, $b->setor_nome ?? '', (int) $b->produto, $b->descricao ?? '', $b->referencia ?? '', $b->unidade ?? ''];
            $linhas[] = array_merge($ident, ['Saldo anterior', '', '', '', '', '', '', '', '', '', (float) $b->saldo_anterior, '', '', '', '']);
            foreach ($b->movimentos ?? [] as $m) {
                $linhas[] = array_merge($ident, ['Movimento', self::data($m->data ?? ''), $m->hora ?? '', $m->tipo_nome ?? $m->tipo, $m->documento->texto ?? '',
                    self::observacao($m), $m->transacao ?? '', $m->cfop ?? '', (float) $m->entrada, (float) $m->saida, (float) $m->saldo,
                    isset($m->valor_unitario) ? (float) $m->valor_unitario : '', isset($m->valor_total) ? (float) $m->valor_total : '',
                    !empty($m->movimenta_estoque) ? 'Sim' : 'Não', !empty($m->financeiro_real) ? 'Sim' : '']);
            }
            foreach ($b->pedidos ?? [] as $p) {
                $linhas[] = array_merge($ident, ['Pedido a entregar', self::data($p->data ?? ''), '', 'Pedido de venda', 'Pedido ' . (int) $p->pedido,
                    self::comCodigo($p->cliente ?? 0, $p->cliente_nome ?? ''), '', '', '', (float) $p->quantidade, (float) $p->saldo, '', '', '', '']);
            }
            $t = $b->totais;
            $linhas[] = array_merge($ident, ['Total do produto', '', '', '', (int) $t->movimentos . ' movimentos', 'Estoque atual no setor: ' . self::quantidade($t->estoque_atual),
                '', '', (float) $t->entradas, (float) $t->saidas, (float) ($b->pedidos ? $t->saldo_projetado : $t->saldo), '', '', '', '']);
        }
        if (!$verCustos) {
            $linhas[0][18] = 'Valor unitário (venda)';
            $linhas[0][19] = 'Valor total (venda)';
        }
        return $linhas;
    }

    /** Mapa: uma linha por produto e setor. */
    private function linhasMapa($dados, bool $verCustos): array
    {
        $cab = ['Empresa', 'Setor', 'Produto', 'Descrição', 'Referência', 'Marca', 'Grupo', 'Subgrupo', 'Unidade', 'Estoque anterior', 'Entradas', 'Saídas',
            'Saldo', 'Estoque atual no setor'];
        if ($verCustos) $cab = array_merge($cab, ['Custo médio das compras', 'Último custo']);
        $linhas = [array_merge($cab, ['Última entrada', 'Preço médio de venda', 'Preço da tabela padrão', 'Financeiro real'])];
        foreach ($dados->data as $l) {
            $linha = [(int) $l->filial, self::comCodigo($l->setor, $l->setor_nome ?? ''), (int) $l->produto, $l->descricao ?? '', $l->referencia ?? '', $l->marca_nome ?? '',
                self::comCodigo($l->grupo, $l->grupo_nome ?? ''), self::comCodigo($l->subgrupo, $l->subgrupo_nome ?? ''), $l->unidade ?? '',
                (float) $l->saldo_anterior, (float) $l->entradas, (float) $l->saidas, (float) $l->saldo, (float) $l->estoque_atual];
            if ($verCustos) $linha = array_merge($linha, [(float) ($l->custo_medio_compras ?? 0), (float) ($l->ultimo_custo ?? 0)]);
            $linhas[] = array_merge($linha, [self::data($l->ultima_entrada ?? ''), (float) $l->preco_medio_venda, (float) $l->preco_tabela, !empty($l->financeiro_real) ? 'Sim' : '']);
        }
        return $linhas;
    }

    /* ------------------------------------------------------------ PDF */

    /**
     * PDF do extrato como o do desktop: por produto e setor, o saldo anterior, os movimentos com o saldo acumulado, os
     * pedidos a entregar e o total do produto. Tabelas de até 50 linhas, sem aninhar (dompdf).
     */
    private function pdfExtrato(Exportacao $exportacao, string $arquivo, string $titulo, $dados, string $descricao, bool $verCustos)
    {
        ini_set('memory_limit', '1024M');
        set_time_limit(300);
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => self::quantidade($v);
        $m = fn($v) => number_format((float) $v, 2, ',', '.');
        $comValor = fn($mv) => isset($mv->valor_unitario);

        $cab = '<tr><th style="width:7%">Data</th><th style="width:11%">Tipo</th><th style="width:12%">Documento</th><th>Cliente/fornecedor/observação</th>'
            . '<th class="num" style="width:8%">Entrada</th><th class="num" style="width:8%">Saída</th><th class="num" style="width:8%">Saldo</th>'
            . '<th class="num" style="width:8%">Unitário</th><th class="num" style="width:9%">Total</th></tr>';
        $linhasHtml = [];
        foreach ($dados->data as $b) {
            $custos = $verCustos && isset($b->custo_medio_atual)
                ? ' <small>(atuais: custo médio ' . $m($b->custo_medio_atual) . ' · último custo ' . $m($b->ult_custo_atual) . ')</small>' : '';
            $linhasHtml[] = '<tr class="prod"><td colspan="9">Produto ' . (int) $b->produto . ' - ' . $e($b->descricao) . ($b->referencia ? ' <small>(' . $e($b->referencia) . ')</small>' : '')
                . ' · Setor ' . (int) $b->setor . ' - ' . $e($b->setor_nome) . ' · ' . $e($b->unidade) . $custos . '</td></tr>';
            $linhasHtml[] = '<tr class="sub"><td colspan="6" class="num">Saldo anterior</td><td class="num">' . $q($b->saldo_anterior) . '</td><td colspan="2"></td></tr>';
            foreach ($b->movimentos ?? [] as $mv) {
                $marcas = (!empty($mv->cancelada) ? ' <small>(cancelada)</small>' : '') . (empty($mv->movimenta_estoque) ? ' <small>(não movimentou)</small>' : '');
                $linhasHtml[] = '<tr><td>' . self::data($mv->data ?? '') . '</td><td>' . $e($mv->tipo_nome ?? $mv->tipo) . $marcas . '</td><td>' . $e($mv->documento->texto ?? '') . '</td>'
                    . '<td>' . $e(self::observacao($mv)) . '</td><td class="num">' . ($mv->entrada ? $q($mv->entrada) : '') . '</td>'
                    . '<td class="num">' . ($mv->saida ? $q($mv->saida) : '') . '</td><td class="num">' . (!empty($mv->movimenta_estoque) ? $q($mv->saldo) : '') . '</td>'
                    . '<td class="num">' . ($comValor($mv) ? $m($mv->valor_unitario) . (!empty($mv->financeiro_real) ? '+' : '') : '') . '</td>'
                    . '<td class="num">' . ($comValor($mv) ? $m($mv->valor_total) : '') . '</td></tr>';
            }
            foreach ($b->pedidos ?? [] as $p) {
                $linhasHtml[] = '<tr class="ped"><td>' . self::data($p->data ?? '') . '</td><td>Pedido a entregar</td><td>Pedido ' . (int) $p->pedido . '</td>'
                    . '<td>' . $e(self::comCodigo($p->cliente ?? 0, $p->cliente_nome ?? '')) . '</td><td></td><td class="num">' . $q($p->quantidade) . '</td>'
                    . '<td class="num">' . $q($p->saldo) . '</td><td colspan="2"></td></tr>';
            }
            $t = $b->totais;
            $projetado = !empty($b->pedidos) ? ' · Pedidos: ' . $q($t->pedidos) . ' · Saldo projetado: ' . $q($t->saldo_projetado) : '';
            $linhasHtml[] = '<tr class="tot"><td colspan="4">Total do produto: ' . (int) $t->movimentos . ((int) $t->movimentos === 1 ? ' movimento' : ' movimentos')
                . ' · Estoque atual no setor: ' . $q($t->estoque_atual) . $projetado . '</td>'
                . '<td class="num">' . $q($t->entradas) . '</td><td class="num">' . $q($t->saidas) . '</td><td class="num">' . $q($t->saldo) . '</td><td colspan="2"></td></tr>';
        }
        $corpo = '';
        foreach (array_chunk($linhasHtml, 50) as $bloco) {
            $corpo .= '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . implode('', $bloco) . '</tbody></table>';
        }
        $tt = $dados->totais;
        $corpo .= '<p class="num"><b>Total geral: ' . (int) $tt->produtos . ' produtos em ' . (int) $tt->blocos . ' produtos/setores · ' . (int) $tt->movimentos . ' movimentos</b></p>'
            . '<p><small>Saldo anterior = estoque atual do setor menos os movimentos de estoque desde a data inicial. Movimento cancelado ou que não '
            . 'movimentou o estoque não muda o saldo. Unitário da entrada: ' . ($verCustos ? 'custo gravado no movimento' : 'só com a permissão de ver custos')
            . '; da saída de faturamento: valor de venda (+ = pelo financeiro real do pedido).</small></p>';
        $estilos = '.tabela{width:100%;border-collapse:collapse;font-size:8px}.tabela th{background:#eef2f6;text-align:left;padding:3px}.tabela th.num{text-align:right}'
            . '.tabela td{padding:2px 3px;vertical-align:top;border-bottom:1px dotted #e2e8f0}.tabela tr.prod td{border-top:1px solid #94a3b8;font-weight:bold;background:#f1f5f9;font-size:8.5px}'
            . '.tabela tr.sub td{color:#475569}.tabela tr.ped td{color:#1e40af}.tabela tr.tot td{font-weight:bold;border-bottom:1px solid #cbd5e1}'
            . '.num{text-align:right}.tabela small{color:#6b7280;font-weight:normal}';
        return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', ['corpo' => $corpo, 'estilos' => $estilos, 'total' => (int) $tt->blocos]);
    }

    /** PDF do mapa: uma linha por produto e setor, com título do grupo/subgrupo quando agrupado. */
    private function pdfMapa(Exportacao $exportacao, string $arquivo, string $titulo, $dados, string $descricao, bool $verCustos)
    {
        ini_set('memory_limit', '1024M');
        set_time_limit(300);
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => self::quantidade($v);
        $m = fn($v) => (float) $v ? number_format((float) $v, 2, ',', '.') : '';
        $agrupar = $dados->contexto->agrupar ?? 'nenhum';
        $colunas = 12 + ($verCustos ? 2 : 0);

        $cab = '<tr><th style="width:5%">Produto</th><th>Descrição</th><th style="width:9%">Marca</th><th style="width:4%">Unid.</th><th class="num" style="width:6%">Est. anterior</th>'
            . '<th class="num" style="width:6%">Entradas</th><th class="num" style="width:6%">Saídas</th><th class="num" style="width:6%">Saldo</th><th class="num" style="width:6%">Est. atual</th>'
            . ($verCustos ? '<th class="num" style="width:6%">Custo médio</th><th class="num" style="width:6%">Últ. custo</th>' : '')
            . '<th style="width:6%">Últ. entrada</th><th class="num" style="width:6%">Preço médio</th><th class="num" style="width:6%">Preço tabela</th></tr>';
        $linhasHtml = [];
        $grupoAnterior = null;
        foreach ($dados->data as $l) {
            $grupo = $agrupar === 'subgrupo' ? $l->grupo . ':' . $l->subgrupo : ($agrupar === 'grupo' ? (string) $l->grupo : null);
            if ($grupo !== null && $grupo !== $grupoAnterior) {
                $nome = self::comCodigo($l->grupo, $l->grupo_nome ?? '') . ($agrupar === 'subgrupo' ? ' › ' . self::comCodigo($l->subgrupo, $l->subgrupo_nome ?? '') : '');
                $linhasHtml[] = '<tr class="grp"><td colspan="' . $colunas . '">' . ($agrupar === 'subgrupo' ? 'Subgrupo: ' : 'Grupo: ') . $e($nome) . '</td></tr>';
                $grupoAnterior = $grupo;
            }
            $linhasHtml[] = '<tr><td>' . (int) $l->produto . '</td><td>' . $e($l->descricao) . ($l->referencia ? ' <small>(' . $e($l->referencia) . ')</small>' : '')
                . '<br><small>Setor ' . (int) $l->setor . ' - ' . $e($l->setor_nome) . '</small></td><td>' . $e($l->marca_nome ?? '') . '</td><td>' . $e($l->unidade) . '</td>'
                . '<td class="num">' . $q($l->saldo_anterior) . '</td><td class="num">' . $q($l->entradas) . '</td><td class="num">' . $q($l->saidas) . '</td>'
                . '<td class="num">' . $q($l->saldo) . '</td><td class="num">' . $q($l->estoque_atual) . '</td>'
                . ($verCustos ? '<td class="num">' . $m($l->custo_medio_compras ?? 0) . '</td><td class="num">' . $m($l->ultimo_custo ?? 0) . '</td>' : '')
                . '<td>' . self::data($l->ultima_entrada ?? '') . '</td><td class="num">' . $m($l->preco_medio_venda) . (!empty($l->financeiro_real) ? '+' : '') . '</td>'
                . '<td class="num">' . $m($l->preco_tabela) . '</td></tr>';
        }
        $corpo = '';
        foreach (array_chunk($linhasHtml, 50) as $bloco) {
            $corpo .= '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . implode('', $bloco) . '</tbody></table>';
        }
        $tt = $dados->totais;
        $corpo .= '<p class="num"><b>Total geral: ' . (int) $tt->blocos . ' produtos/setores · ' . (int) $tt->movimentos . ' movimentos</b></p>'
            . '<p><small>Valores por unidade exibida. Custo médio: média das compras do período pelo custo gravado; último custo e última entrada: '
            . 'a última compra até a data final; preço médio: vendas do período (+ = com o financeiro real do pedido); preço da tabela padrão ativa.</small></p>';
        $estilos = '.tabela{width:100%;border-collapse:collapse;font-size:7.5px}.tabela th{background:#eef2f6;text-align:left;padding:3px}.tabela th.num{text-align:right}'
            . '.tabela td{padding:2px 3px;vertical-align:top;border-bottom:1px dotted #e2e8f0}.tabela tr.grp td{background:#e8eef5;font-weight:bold;color:#375265}'
            . '.num{text-align:right}.tabela small{color:#6b7280}';
        return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', ['corpo' => $corpo, 'estilos' => $estilos, 'total' => (int) $tt->blocos]);
    }

    /* ------------------------------------------------------------ apoio */

    private function filtrosDaRequisicao(): array
    {
        $filtros = [];
        foreach (self::FILTROS as $nome) {
            $valor = trim((string) $this->request->getGet($nome));
            // Só o que um filtro pode ter (códigos, datas, opções, "filial:código", CFOP com ponto); a API valida o resto
            if ($valor !== '' && preg_match('/^[0-9A-Za-z_:.\-]{1,40}$/', $valor)) {
                $filtros[$nome] = $valor;
            }
        }
        return $filtros;
    }

    private function consultar(array $filtros)
    {
        $resposta = $this->curl->request('GET', 'extrato_produtos/', [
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
        $partes[] = 'Quantidades na ' . (self::UNIDADES[$f['unidade'] ?? 'entrada'] ?? self::UNIDADES['entrada']);
        if (($f['custo'] ?? '') === 'ultimo') $partes[] = 'Entradas pelo último custo';
        if (($f['pedidos'] ?? '') === 'S' && ($f['modo'] ?? 'extrato') === 'extrato') $partes[] = 'Com os pedidos de venda a entregar';
        if (($f['financeiro_real'] ?? '') === 'S') $partes[] = 'Financeiro real';
        return implode(' · ', $partes);
    }

    /** Cliente/fornecedor da nota, origem → destino da transferência ou histórico do acerto; senão, a transação. */
    private static function observacao($m): string
    {
        $texto = trim((string) ($m->participante ?? ''));
        return $texto !== '' ? $texto : trim((string) ($m->transacao ?? ''));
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
