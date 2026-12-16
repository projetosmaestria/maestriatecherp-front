<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Estoque > Relatório de estoque e entrega futura (desktop u_relEstoqueEntregaFutura.pas e
 * relatorioEstoqueEntregaFutura.fr3; o desktop não pedia permissão, aqui vale a 051.02 dos relatórios de estoque por
 * setor e os custos pedem a 009.11). Para cada produto: estoque na data, o que os pedidos de venda em aberto ainda têm
 * a entregar e o saldo, com o custo do saldo. O cálculo é da API (/estoque_entrega_futura); esta tela tem os filtros,
 * a grid e a exportação em PDF (como o fr3), Excel e CSV com todos os produtos dos filtros.
 */
class Future_delivery_stock extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Estoque > 051 - Produtos nos setores > Relatórios
    private const PERMISSAO = '051.02';

    private const EXIBIR = [
        'todos' => 'Com estoque ou pedidos a entregar',
        'com_pedidos' => 'Só com pedidos a entregar',
        'falta' => 'Só com saldo negativo',
    ];
    private const UNIDADES = ['base' => 'Unidade base', 'saida' => 'Padrão de saída'];
    private const CUSTOS = ['medio' => 'Custo médio', 'ultimo' => 'Último custo'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Estoque e entrega futura',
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
        return redirect()->to($anterior && strpos($anterior, 'purchase/future_delivery_stock') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/future_delivery_stock/index.js';
        return $this->tela('purchase/future_delivery_stock/index');
    }

    /**
     * Exporta todos os produtos dos filtros, na ordem da tela (agrupado: grupo e descrição, como o fr3).
     * GET purchase/future_delivery_stock/exportar/{csv|xlsx|pdf}?data=&filial=&setor=&grupos=&tipo_pedido=&texto=
     *     &exibir=&unidade=&custo=&agrupar=&detalhes=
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
                ->setBody($dados->message ?? 'Não foi possível montar o relatório de estoque e entrega futura para exportar agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'estoque-entrega-futura-' . date('Ymd-Hi');
        $contexto = $dados->contexto ?? null;
        $descricao = $this->descreverFiltros($filtros, $contexto);
        $custos = !empty($contexto->ver_custos);

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $descricao);
        }

        $nomeCusto = self::CUSTOS[$filtros['custo']];
        $produtos = [array_merge(
            ['Código', 'Identificação 1', 'Descrição', 'Grupo', 'Unidade', 'Estoque na data', 'Pedidos a entregar', 'Saldo', 'Pedidos'],
            $custos ? [$nomeCusto, 'Custo do saldo'] : []
        )];
        foreach ($dados->data as $l) {
            $produtos[] = array_merge(
                [(int) $l->produto, $l->identificacao_1 ?? '', $l->descricao ?? '', $this->nomeGrupo($l), $l->unidade ?? '',
                    (float) $l->estoque, (float) $l->a_entregar, (float) $l->saldo, (int) $l->pedidos_qtd],
                $custos ? [(float) $l->custo, (float) $l->custo_total] : []
            );
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $produtos);
        }

        // Identificação e unidade como texto no Excel (colunas 1-based)
        $abas = ['Produtos' => ['linhas' => $produtos, 'texto' => [2, 5], 'congelar' => 'D2']];
        if (!empty($contexto->detalhes)) {
            $pedidos = [['Código', 'Descrição', 'Unidade', 'Pedido', 'Data do pedido', 'Previsão de entrega', 'Situação', 'Tipo de pedido', 'Cliente', 'Setor', 'Quantidade pedida', 'Entregue', 'A entregar']];
            foreach ($dados->data as $l) {
                foreach ($l->pedidos ?? [] as $p) {
                    $pedidos[] = [(int) $l->produto, $l->descricao ?? '', $l->unidade ?? '', (int) $p->pedido, $this->dataBR($p->data ?? ''),
                        $this->dataBR($p->previsao ?? ''), $p->situacao_nome ?? '', $p->tipo_pedido_nome ?? '', $p->cliente ?? '', (int) ($p->setor ?? 0),
                        (float) $p->pedida, (float) $p->entregue, (float) $p->a_entregar];
                }
            }
            $abas['Pedidos'] = ['linhas' => $pedidos, 'texto' => [3], 'congelar' => 'C2'];
        }
        return $exportacao->xlsxAbas($arquivo, 'Estoque e entrega futura', $abas, $descricao);
    }

    /**
     * PDF como o relatorioEstoqueEntregaFutura.fr3: código, descrição, unidade, (1) estoque na data, (2) pedidos a
     * entregar, (3) saldo, custo e custo do saldo; agrupado, título e subtotal de cada grupo; com os detalhes, os pedidos
     * de cada produto logo abaixo dele. Tabelas em blocos de 50 linhas e sem aninhar (dompdf).
     */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, string $descricao)
    {
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => self::quantidade($v);
        $r = fn($v) => number_format((float) $v, 2, ',', '.');
        $contexto = $dados->contexto ?? null;
        $custos = !empty($contexto->ver_custos);
        $nomeCusto = self::CUSTOS[($contexto->custo ?? 'medio') === 'ultimo' ? 'ultimo' : 'medio'];
        $colunas = $custos ? 8 : 6;

        $cab = '<tr><th style="width:7%">Código</th><th>Descrição do produto</th><th style="width:5%">Un.</th>'
            . '<th class="num" style="width:10%">(1) Estoque na data</th><th class="num" style="width:10%">(2) Pedidos a entregar</th>'
            . '<th class="num" style="width:10%">(3) Saldo</th>'
            . ($custos ? '<th class="num" style="width:10%">' . $e($nomeCusto) . ' R$</th><th class="num" style="width:11%">Custo do saldo R$</th>' : '')
            . '</tr>';
        $valor = fn($v) => '<td class="num' . ((float) $v < 0 ? ' neg' : '') . '">' . $q($v) . '</td>';
        $subtotal = function ($rotulo, $t) use ($e, $q, $r, $custos) {
            return '<tr class="sub"><td colspan="3">' . $e($rotulo) . '</td><td class="num">' . $q($t->estoque) . '</td><td class="num">' . $q($t->a_entregar) . '</td>'
                . '<td class="num">' . $q($t->saldo) . '</td>' . ($custos ? '<td></td><td class="num">' . $r($t->custo_total) . '</td>' : '') . '</tr>';
        };

        $grupos = [];
        foreach ($dados->grupos ?? [] as $g) {
            $grupos[(int) $g->grupo] = $g;
        }
        $linhas = [];
        $grupoAtual = null;
        foreach ($dados->data as $l) {
            $grupo = (int) ($l->grupo ?? 0);
            if ($grupos && $grupo !== $grupoAtual) {
                if ($grupoAtual !== null) {
                    $linhas[] = $subtotal('Total do grupo: ' . (int) $grupos[$grupoAtual]->produtos . ' produto(s)', $grupos[$grupoAtual]);
                }
                $linhas[] = '<tr class="grupo"><td colspan="' . $colunas . '">Grupo: ' . $e($this->nomeGrupo($l)) . '</td></tr>';
                $grupoAtual = $grupo;
            }
            $linhas[] = '<tr><td>' . (int) $l->produto . '</td><td>' . $e($l->descricao ?? '')
                . (!empty($l->identificacao_1) ? ' <small>' . $e($l->identificacao_1) . '</small>' : '')
                . (empty($l->ativo) ? ' <small>(inativo)</small>' : '') . '</td>'
                . '<td>' . $e($l->unidade ?? '') . '</td>' . $valor($l->estoque) . $valor($l->a_entregar) . $valor($l->saldo)
                . ($custos ? '<td class="num">' . $r($l->custo) . '</td>' . '<td class="num' . ((float) $l->custo_total < 0 ? ' neg' : '') . '">' . $r($l->custo_total) . '</td>' : '')
                . '</tr>';
            foreach ($l->pedidos ?? [] as $p) {
                $linhas[] = '<tr class="ped"><td></td><td colspan="2">Pedido ' . (int) $p->pedido . ' · ' . $this->dataBR($p->data ?? '') . ' · ' . $e($p->situacao_nome ?? '')
                    . (!empty($p->cliente) ? ' · ' . $e($p->cliente) : '') . '</td>'
                    . '<td class="num">pedido ' . $q($p->pedida) . '</td><td class="num">' . $q($p->a_entregar) . '</td>'
                    . '<td class="num">entregue ' . $q($p->entregue) . '</td>' . ($custos ? '<td colspan="2"></td>' : '') . '</tr>';
            }
        }
        if ($grupoAtual !== null) {
            $linhas[] = $subtotal('Total do grupo: ' . (int) $grupos[$grupoAtual]->produtos . ' produto(s)', $grupos[$grupoAtual]);
        }

        $t = $dados->totais ?? null;
        $corpo = '';
        foreach (array_chunk($linhas, 50) as $bloco) {
            $corpo .= '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . implode('', $bloco) . '</tbody></table>';
        }
        if (!$dados->data) {
            $corpo .= '<p>Nenhum produto com os filtros escolhidos.</p>';
        }
        $corpo .= '<p class="num"><b>Total geral: ' . (int) ($t->produtos ?? count($dados->data)) . ' produto(s)</b>'
            . ($t ? ' · com pedidos a entregar: ' . (int) $t->com_pedidos . ' · saldo negativo: ' . (int) $t->em_falta
                . ($custos && $t->custo_total !== null ? ' · custo do saldo: R$ ' . $r($t->custo_total) : '') : '') . '</p>'
            . '<p><small>(1) Estoque dos setores ao fim da data. (2) O que os pedidos de venda aprovados ou faturados em parte, feitos até a data, ainda têm a entregar.'
            . ' (3) Saldo = (1) − (2). Quantidades na ' . (($contexto->unidade ?? '') === 'saida' ? 'unidade padrão de saída' : 'unidade base') . ' de cada produto.</small></p>';
        $estilos = '.tabela{width:100%;border-collapse:collapse;font-size:8px;margin-bottom:6px}'
            . '.tabela th{background:#eef2f6;text-align:left;padding:3px;border:1px solid #d8dee6}'
            . '.tabela td{border-bottom:1px solid #e5e7eb;padding:3px;vertical-align:top}.num{text-align:right}.tabela th.num{text-align:right}'
            . '.tabela small{color:#6b7280}.neg{color:#b91c1c}'
            . '.tabela tr.grupo td{background:#e8eef5;font-weight:bold;color:#1e1d3f}'
            . '.tabela tr.sub td{border-top:1px solid #94a3b8;font-weight:bold;background:#f8fafc}'
            . '.tabela tr.ped td{color:#475569;font-size:7px;border-bottom:1px dotted #e5e7eb}';
        return $exportacao->pdf($arquivo, 'Relação de estoque e entregas futuras', [], [], $descricao, 'portrait',
            ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($dados->data)]);
    }

    private function filtrosDaListagem(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $numero = fn($nome) => ctype_digit($g($nome)) ? $g($nome) : '';
        $grupos = array_values(array_filter(array_map('trim', explode(',', $g('grupos'))), 'ctype_digit'));
        return [
            'data'        => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g('data')) ? $g('data') : '',
            'filial'      => $numero('filial'),
            'setor'       => $numero('setor'),
            'grupos'      => implode(',', $grupos),
            'tipo_pedido' => $numero('tipo_pedido'),
            'texto'       => mb_substr($g('texto'), 0, 100),
            'exibir'      => array_key_exists($g('exibir'), self::EXIBIR) ? $g('exibir') : 'todos',
            'unidade'     => array_key_exists($g('unidade'), self::UNIDADES) ? $g('unidade') : 'base',
            'custo'       => array_key_exists($g('custo'), self::CUSTOS) ? $g('custo') : 'medio',
            'agrupar'     => strtoupper($g('agrupar')) === 'N' ? 'N' : 'S',
            'detalhes'    => strtoupper($g('detalhes')) === 'S' ? 'S' : 'N',
        ];
    }

    private function listar(array $filtros)
    {
        $resposta = $this->curl->request('GET', 'estoque_entrega_futura/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge(array_filter($filtros, fn($v) => $v !== ''), ['offset' => 0, 'limit' => -1]),
        ]);
        $corpo = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 ? $corpo : (object) ['message' => $corpo->message ?? null];
    }

    private function nomeGrupo($linha): string
    {
        $codigo = (int) ($linha->grupo ?? 0);
        return ($codigo ? str_pad((string) $codigo, 3, '0', STR_PAD_LEFT) . ' - ' : '') . ($linha->grupo_nome ?? '');
    }

    private function dataBR(string $iso): string
    {
        return $iso ? date('d/m/Y', strtotime($iso)) : '';
    }

    /** Filtros como o cabeçalho do fr3 (empresa, setor, data, tipo de pedido, grupos) e as opções da tela. */
    private function descreverFiltros(array $f, $contexto): string
    {
        $setores = $contexto->setores ?? [];
        if ($f['setor'] !== '' && $setores) {
            $s = $setores[0];
            $setor = 'Setor: ' . (int) $s->codigo . ' - ' . ($s->nome ?? '') . (($s->empresa ?? '') !== '' ? ' (' . $s->empresa . ')' : '');
        } else {
            $setor = 'Setores que compõem o estoque atual' . ($f['filial'] !== '' && $setores ? ' da empresa ' . ($setores[0]->empresa ?? $f['filial']) : '')
                . ': ' . implode(', ', array_map(fn($s) => (int) $s->codigo . ' - ' . ($s->nome ?? ''), $setores));
        }
        $partes = [$setor, 'Pedidos feitos até: ' . $this->dataBR($contexto->data ?? $f['data'])];
        if ($f['tipo_pedido'] !== '') $partes[] = 'Tipo de pedido: ' . $f['tipo_pedido'];
        if ($f['grupos'] !== '') $partes[] = 'Grupos: ' . $f['grupos'];
        $partes[] = self::EXIBIR[$f['exibir']];
        $partes[] = 'Quantidades: ' . mb_strtolower(self::UNIDADES[$f['unidade']]);
        if (!empty($contexto->ver_custos)) $partes[] = 'Custo: ' . mb_strtolower(self::CUSTOS[$f['custo']]);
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
