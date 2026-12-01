<?php

namespace App\Controllers\Sales;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Relatórios gerenciais > Pedidos por produto. No desktop: Relatório Gerencial > Pedidos por produto
 * (PedidosProduto.pas). Dados da API /pedidos_produto em duas visões: "itens" (uma linha por item do pedido, o
 * Analítico do desktop) e "por produto" (uma linha por produto, ou por produto e empresa/vendedor/transportadora/
 * cliente — o Sintético e o Agrupar do desktop).
 *
 * Permissão 026 - Relatório de pedidos por produto: .01 Acessar vale para a consulta e a exportação (o desktop só tem
 * essa função). A API confere de novo em cada chamada e só mostra as empresas liberadas ao usuário.
 */
class Orders_by_product extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '026.01';

    private const ORDENACOES_ITENS = [
        'pedido', 'data', 'situacao', 'produto_descricao', 'produto', 'cliente_nome', 'vendedor_nome', 'quantidade', 'saldo', 'unitario',
        'total', 'unidade', 'separada', 'faturada', 'desconto', 'peso', 'data_cadastro', 'data_pedido', 'previsao', 'tipo', 'filial',
        'transportadora_nome', 'cidade', 'num_fabricante', 'num_original', 'grupo_nome', 'marca_nome', 'ult_fornecedor_nome',
    ];
    private const ORDENACOES_RESUMO = [
        'produto_descricao', 'produto', 'pedidos', 'quantidade', 'saldo', 'faturada', 'separada', 'peso', 'total', 'unitario_medio',
        'clientes', 'primeira_data', 'ultima_data', 'num_fabricante', 'num_original', 'grupo_nome', 'marca_nome', 'ult_fornecedor_nome',
        'agrupamento_nome',
    ];
    public const SITUACOES = [
        'P' => ['AI' => 'Aprovado', 'AP' => 'Aprovado parcial', 'FP' => 'Faturado parcial', 'FI' => 'Faturado', 'BM' => 'Baixado', 'CA' => 'Cancelado'],
        'O' => ['EA' => 'Em aberto', 'RE' => 'Reprovado', 'CA' => 'Cancelado'],
    ];
    public const FASES = ['pedidos' => 'Pedidos', 'orcamentos' => 'Orçamentos', 'ambos' => 'Pedidos e orçamentos'];
    public const TIPOS = ['vendas' => 'Orçamentos, pedidos e OS', 'contratos' => 'Contratos', 'devolucoes' => 'Devoluções', 'todos' => 'Todos os tipos'];
    public const DATAS = ['auto' => 'Do pedido (orçamento: cadastro)', 'cadastro' => 'De cadastro', 'pedido' => 'Do pedido', 'previsao' => 'Previsão de entrega'];
    public const AGRUPAMENTOS = ['' => 'Só o produto', 'empresa' => 'Produto e empresa', 'vendedor' => 'Produto e vendedor', 'transportadora' => 'Produto e transportadora', 'cliente' => 'Produto e cliente'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Pedidos por produto',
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
        return redirect()->to($anterior && strpos($anterior, 'sales/orders_by_product') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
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
        $this->scripts_m[] = '/dist/js/sales/orders_by_product/index.js';
        $this->context += [
            'situacoes' => self::SITUACOES,
            'fases' => self::FASES,
            'tipos' => self::TIPOS,
            'datas' => self::DATAS,
            'agrupamentos' => self::AGRUPAMENTOS,
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m,
        ];
        return view('sales/orders_by_product/index', $this->context);
    }

    /** Parâmetros da API a partir da querystring da tela (os mesmos da grid). */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $lista = fn($c, $padrao) => preg_match($padrao, $g($c)) ? $g($c) : '';
        return array_filter([
            'visao' => $g('visao') === 'produto' ? 'produto' : 'itens',
            'agrupar' => array_key_exists($g('agrupar'), self::AGRUPAMENTOS) ? $g('agrupar') : '',
            'fase' => array_key_exists($g('fase'), self::FASES) ? $g('fase') : 'pedidos',
            'situacao' => $lista('situacao', '/^([PO]:[A-Z]{2})(,[PO]:[A-Z]{2})*$/'),
            'tipo' => array_key_exists($g('tipo'), self::TIPOS) ? $g('tipo') : '',
            'data_base' => array_key_exists($g('data_base'), self::DATAS) ? $g('data_base') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'empresa' => $lista('empresa', '/^[\d,]+$/'),
            'vendedor' => $lista('vendedor', '/^[\d,]+$/'),
            'grupo' => $lista('grupo', '/^[\d,]+$/'),
            'marca' => $lista('marca', '/^[\d,]+$/'),
            'produto' => $lista('produto', '/^[\w,-]+$/'),
            'fornecedor' => $lista('fornecedor', '/^[\w,-]+$/'),
            'texto' => mb_substr($g('texto'), 0, 100),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta com os filtros, o filtro avançado e a ordem da grid (todos os registros da visão escolhida).
     * GET sales/orders_by_product/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&avancado_texto=&<rótulos dos filtros>
     * Planilha e CSV seguem as colunas escolhidas pelo usuário; o PDF tem o layout do relatório do desktop: na visão
     * itens, um bloco por produto com o subtotal (o "Agrupado"); na visão por produto, uma linha por produto (o "Sintético").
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

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $filtros = $this->filtros();
        $resumo = $filtros['visao'] === 'produto';
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $permitidas = $resumo ? self::ORDENACOES_RESUMO : self::ORDENACOES_ITENS;
        $ordem = in_array($g('ordem'), $permitidas, true) ? $g('ordem') : ($resumo && !empty($filtros['agrupar']) ? 'agrupamento_nome' : 'produto_descricao');
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'pedidos_produto/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dados->message ?? 'Não foi possível exportar.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação de pedidos por produto agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $titulo = $resumo ? 'Pedidos por produto (somado)' : 'Pedidos por produto';
        $arquivo = ($resumo ? 'pedidos-por-produto-resumo-' : 'pedidos-por-produto-') . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $agrupamento = $resumo && !empty($filtros['agrupar']) ? ($dados->agrupar_rotulo ?? 'Agrupamento') : '';

        if ($formato === 'pdf') {
            return $resumo
                ? $this->pdfResumo($exportacao, $arquivo, $titulo, $dados, $descricaoFiltros, $agrupamento)
                : $this->pdfItens($exportacao, $arquivo, $titulo, $dados, $descricaoFiltros);
        }

        // Planilha/CSV: as colunas da grid do usuário (com a do agrupamento na frente, na visão por produto)
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas($resumo ? 'pedidos_produto_resumo' : 'pedidos_produto', explode(',', $colunas), $dados->data, $colunasTexto, [
                'pedido' => fn($c) => [['Pedido', fn($r) => (int) ($r->pedido ?? 0), false]],
                'situacao_pedido' => fn($c) => [['Situação', fn($r) => $r->situacao_texto ?? '', false]],
                'produto' => fn($c) => [['Código', fn($r) => (int) ($r->produto ?? 0), false], ['Produto', fn($r) => $r->produto_descricao ?? '', false]],
            ]);
            if ($linhas) {
                if ($agrupamento !== '') {
                    $linhas[0] = array_merge([$agrupamento], $linhas[0]);
                    foreach ($dados->data as $i => $r) {
                        $linhas[$i + 1] = array_merge([$r->agrupamento_nome ?? ''], $linhas[$i + 1]);
                    }
                    $colunasTexto = array_map(fn($c) => $c + 1, $colunasTexto);
                }
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        // Sem as colunas da grid (catálogo indisponível): todas as colunas da visão
        if ($resumo) {
            $linhas = [array_merge($agrupamento !== '' ? [$agrupamento] : [], ['Código', 'Produto', 'Cód. de barras / nº do fabricante', 'Referência / nº original',
                'Grupo', 'Marca', 'Pedidos', 'Clientes', 'Qtde.', 'Saldo a atender', 'Qtde. separada', 'Qtde. faturada', 'Peso líquido (kg)', 'Total', 'Valor unit. médio'])];
            foreach ($dados->data as $r) {
                $linhas[] = array_merge($agrupamento !== '' ? [$r->agrupamento_nome ?? ''] : [], [
                    (int) $r->produto, $r->produto_descricao ?? '', $r->num_fabricante ?? '', $r->num_original ?? '', $r->grupo_nome ?? '', $r->marca_nome ?? '',
                    (int) $r->pedidos, (int) $r->clientes, (float) $r->quantidade, (float) $r->saldo, (float) $r->separada, (float) $r->faturada,
                    (float) $r->peso, (float) $r->total, (float) $r->unitario_medio,
                ]);
            }
            $texto = $agrupamento !== '' ? [4, 5] : [3, 4];
        } else {
            $linhas = [['Pedido', 'Data', 'Situação', 'Tipo', 'Empresa', 'Código', 'Produto', 'Cód. de barras / nº do fabricante', 'Referência / nº original',
                'Cliente', 'Cidade/UF', 'Vendedor/técnico', 'Transportadora', 'Unidade', 'Qtde.', 'Saldo a atender', 'Qtde. separada', 'Qtde. faturada',
                'Valor unit.', 'Desconto', 'Total', 'Previsão de entrega']];
            foreach ($dados->data as $r) {
                $linhas[] = [
                    (int) $r->pedido, self::dataBr($r->data ?? ''), $r->situacao_texto ?? '', $r->tipo_texto ?? '', $r->empresa_nome ?? '',
                    (int) $r->produto, $r->produto_descricao ?? '', $r->num_fabricante ?? '', $r->num_original ?? '', $r->cliente_nome ?? '', $r->cidade_uf ?? '',
                    $r->vendedor_nome ?? '', $r->transportadora_nome ?? '', $r->unidade ?? '', (float) $r->quantidade, (float) $r->saldo, (float) $r->separada,
                    (float) $r->faturada, (float) $r->unitario, (float) $r->desconto, (float) $r->total, self::dataBr($r->previsao ?? ''),
                ];
            }
            $texto = [8, 9];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricaoFiltros, $texto, 'C2');
    }

    /** PDF da visão itens: um bloco por produto com os pedidos e o subtotal (quantidade e valor), e o total geral no fim. */
    private function pdfItens(Exportacao $exportacao, string $arquivo, string $titulo, $dados, string $filtros)
    {
        $e = fn($v) => esc((string) $v);
        $cabecalho = '<tr><th style="width:6%" class="num">Pedido</th><th style="width:8%" class="num">Data</th><th style="width:10%">Situação</th>'
            . '<th>Cliente</th><th style="width:14%">Vendedor</th><th style="width:5%">Unid.</th><th style="width:8%" class="num">Qtde.</th>'
            . '<th style="width:8%" class="num">Saldo</th><th style="width:9%" class="num">Valor unit.</th><th style="width:10%" class="num">Total</th></tr>';
        $html = '';
        // Ordem da exportação preservada; um produto pode aparecer separado se a grid estiver ordenada por outro campo
        $atual = null;
        $blocos = [];
        foreach ($dados->data as $r) {
            if ($atual === null || $atual['produto'] !== (int) $r->produto) {
                if ($atual !== null) $blocos[] = $atual;
                $atual = ['produto' => (int) $r->produto, 'linhas' => []];
            }
            $atual['linhas'][] = $r;
        }
        if ($atual !== null) $blocos[] = $atual;

        foreach ($blocos as $b) {
            $p = $b['linhas'][0];
            $ident = array_filter([trim((string) ($p->num_fabricante ?? '')), trim((string) ($p->num_original ?? ''))]);
            $html .= '<div class="grupo"><div class="grupo-titulo">' . $e($p->produto) . ' - ' . $e($p->produto_descricao ?? '')
                . ($ident ? ' <span class="sub">(' . $e(implode(' / ', $ident)) . ')</span>' : '') . '</div>';
            $html .= '<table class="dados"><thead>' . $cabecalho . '</thead><tbody>';
            $qtd = 0; $saldo = 0; $total = 0;
            foreach ($b['linhas'] as $r) {
                $qtd += (float) $r->quantidade; $saldo += (float) $r->saldo; $total += (float) $r->total;
                $html .= '<tr><td class="num">' . $e($r->pedido) . '</td><td class="num">' . $e(self::dataBr($r->data ?? '')) . '</td><td>' . $e($r->situacao_texto ?? '')
                    . '</td><td>' . $e($r->cliente_nome ?? '') . '</td><td>' . $e($r->vendedor_nome ?? '') . '</td><td>' . $e($r->unidade ?? '')
                    . '</td><td class="num">' . self::qtd($r->quantidade) . '</td><td class="num">' . self::qtd($r->saldo) . '</td><td class="num">'
                    . self::moeda($r->unitario) . '</td><td class="num">' . self::moeda($r->total) . '</td></tr>';
            }
            $html .= '<tr class="subtotal"><td colspan="6">Subtotal do produto (' . count($b['linhas']) . ' ' . (count($b['linhas']) === 1 ? 'item' : 'itens') . ')</td>'
                . '<td class="num">' . self::qtd($qtd) . '</td><td class="num">' . self::qtd($saldo) . '</td><td></td><td class="num">' . self::moeda($total) . '</td></tr>';
            $html .= '</tbody></table></div>';
        }
        $html .= $this->rodapeTotais($dados);
        return $exportacao->pdf($arquivo, $titulo, [], [], $filtros, 'landscape', [
            'corpo' => $html ?: '<p>Nenhum item encontrado com os filtros aplicados.</p>',
            'estilos' => self::ESTILOS_PDF,
            'total' => (int) ($dados->total ?? 0),
        ]);
    }

    /** PDF da visão por produto: uma linha por produto (ou produto e agrupamento) com os totais. */
    private function pdfResumo(Exportacao $exportacao, string $arquivo, string $titulo, $dados, string $filtros, string $agrupamento)
    {
        $colunas = array_merge($agrupamento !== '' ? [['titulo' => $agrupamento, 'largura' => '16%']] : [], [
            ['titulo' => 'Produto', 'largura' => $agrupamento !== '' ? '24%' : '34%'],
            ['titulo' => 'Pedidos', 'largura' => '7%', 'classe' => 'num direita'],
            ['titulo' => 'Qtde.', 'largura' => '9%', 'classe' => 'num direita'],
            ['titulo' => 'Saldo a atender', 'largura' => '9%', 'classe' => 'num direita'],
            ['titulo' => 'Qtde. faturada', 'largura' => '9%', 'classe' => 'num direita'],
            ['titulo' => 'Peso líq. (kg)', 'largura' => '9%', 'classe' => 'num direita'],
            ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num direita'],
        ]);
        $linhas = array_map(fn($r) => array_merge($agrupamento !== '' ? [$r->agrupamento_nome ?? ''] : [], [
            ['texto' => $r->produto . ' - ' . ($r->produto_descricao ?? ''), 'sub' => implode(' / ', array_filter([trim((string) ($r->num_fabricante ?? '')), trim((string) ($r->num_original ?? ''))]))],
            number_format((int) $r->pedidos, 0, ',', '.'), self::qtd($r->quantidade), self::qtd($r->saldo), self::qtd($r->faturada), self::qtd($r->peso, 3), self::moeda($r->total),
        ]), $dados->data);
        $t = $dados->totais ?? null;
        if ($t) {
            $linhas[] = array_merge($agrupamento !== '' ? [''] : [], [
                ['texto' => 'Total geral', 'sub' => number_format((int) $t->pedidos, 0, ',', '.') . ' pedidos · ' . number_format((int) $t->produtos, 0, ',', '.') . ' produtos'],
                '', '', '', '', self::qtd($t->peso, 3), self::moeda($t->total),
            ]);
        }
        return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $filtros, 'landscape', ['total' => (int) ($dados->total ?? 0)]);
    }

    private function rodapeTotais($dados): string
    {
        $t = $dados->totais ?? null;
        if (!$t) return '';
        return '<table class="dados totais"><tr><td>Total geral: ' . number_format((int) $t->itens, 0, ',', '.') . ' itens em '
            . number_format((int) $t->pedidos, 0, ',', '.') . ' pedidos, ' . number_format((int) $t->produtos, 0, ',', '.') . ' produtos'
            . ((float) $t->peso > 0 ? ' · peso líquido ' . self::qtd($t->peso, 3) . ' kg' : '') . '</td><td class="num">' . self::moeda($t->total) . '</td></tr></table>';
    }

    private const ESTILOS_PDF = '
        .grupo { margin-bottom: 8px; page-break-inside: auto; }
        .grupo-titulo { font-weight: bold; font-size: 8.5pt; background: #eef2f5; padding: 3px 5px; border-left: 3px solid #375265; margin-top: 6px; }
        .grupo-titulo .sub { font-weight: normal; color: #6b7280; }
        table.dados { width: 100%; border-collapse: collapse; font-size: 7.5pt; }
        table.dados th { text-align: left; border-bottom: 1px solid #9ca3af; padding: 2px 4px; color: #374151; }
        table.dados td { border-bottom: 1px solid #e5e7eb; padding: 2px 4px; vertical-align: top; }
        table.dados .num { text-align: right; white-space: nowrap; }
        table.dados tr.subtotal td { font-weight: bold; border-top: 1px solid #9ca3af; background: #f9fafb; }
        table.totais { margin-top: 10px; font-size: 8.5pt; font-weight: bold; }
        table.totais td { border-top: 2px solid #375265; }';

    /** Descrição dos filtros aplicados para o cabeçalho do relatório (com os nomes que a tela mostrou). */
    private function descreverFiltros(array $f): string
    {
        $g = fn($c) => mb_substr(trim((string) $this->request->getGet($c)), 0, 200);
        $partes = [];
        $partes[] = 'Visão: ' . ($f['visao'] === 'produto' ? 'por produto' . (!empty($f['agrupar']) ? ' (' . mb_strtolower(self::AGRUPAMENTOS[$f['agrupar']]) . ')' : '') : 'itens dos pedidos');
        if (!empty($f['data_inicial']) || !empty($f['data_final'])) {
            $partes[] = 'Período: ' . (!empty($f['data_inicial']) ? self::dataBr($f['data_inicial']) : 'início') . ' a ' . (!empty($f['data_final']) ? self::dataBr($f['data_final']) : 'hoje')
                . ' (data ' . mb_strtolower(self::DATAS[$f['data_base'] ?? 'auto']) . ')';
        }
        $partes[] = self::FASES[$f['fase']];
        if (!empty($f['situacao'])) {
            $nomes = array_map(function ($s) {
                [$fase, $codigo] = explode(':', $s);
                return (self::SITUACOES[$fase][$codigo] ?? $codigo) . ($fase === 'O' ? ' (orçamento)' : '');
            }, explode(',', $f['situacao']));
            $partes[] = 'Situação: ' . implode(', ', $nomes);
        }
        $partes[] = 'Tipo: ' . self::TIPOS[$f['tipo'] ?? 'vendas'];
        foreach (['empresa' => 'Empresa', 'vendedor' => 'Vendedor', 'produto' => 'Produto', 'grupo' => 'Grupo', 'marca' => 'Marca', 'fornecedor' => 'Último fornecedor'] as $campo => $rotulo) {
            if (!empty($f[$campo])) $partes[] = $rotulo . ': ' . ($g($campo . '_nome') !== '' ? $g($campo . '_nome') : $f[$campo]);
        }
        if (!empty($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (!empty($f['avancado'])) {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    private static function dataBr(string $valor): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $valor, $m) && $m[1] > '1900' ? "{$m[3]}/{$m[2]}/{$m[1]}" : '';
    }

    private static function qtd($v, int $casas = 3): string
    {
        $n = (float) $v;
        $texto = number_format($n, $casas, ',', '.');
        return $casas > 0 ? rtrim(rtrim($texto, '0'), ',') : $texto;
    }

    private static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }
}
