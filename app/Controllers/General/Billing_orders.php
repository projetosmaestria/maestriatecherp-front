<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Ordem de faturamento (TForm_OrdensFatur / TCad_OrdemFaturPed do desktop, permissão 330): junta contratos,
 * pedidos, O.S., orçamentos, os pedidos de um lote ou parcelas recebidas numa ordem que o faturamento transforma em
 * notas. Os dados e as regras ficam na API /ordem_faturamento. Faturar, estornar e cancelar a ordem continuam no desktop.
 */
class Billing_orders extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Vendas > 330 - Ordens de faturamento
    private const PERMISSAO_CONSULTAR = '330.01';
    private const PERMISSAO_NOVA = '330.02';
    private const PERMISSAO_ALTERAR = '330.03';
    private const PERMISSAO_RELATORIOS = '330.06';
    private const PERMISSAO_IMPRIMIR = '330.09';
    private const ORDENACOES = ['codigo', 'situacao', 'cadastro', 'empresa', 'transacao', 'serie', 'lote'];
    private const ROTA = 'general/billing_orders';

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Ordem de faturamento',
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
        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url(self::ROTA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::ROTA) === false ? $anterior : base_url('modulos'));
    }

    private function comGrid(): void
    {
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // select2: listas do filtro avançado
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
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->comGrid();
        $this->scripts_m[] = '/dist/js/general/billing_orders/index.js';
        return $this->tela('general/billing_orders/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/billing_orders/create.js';
        return $this->tela('general/billing_orders/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/billing_orders/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/billing_orders/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/billing_orders/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/billing_orders/view');
    }

    /**
     * Imprime a ordem em PDF (o "Visualizar/imprimir" do desktop, TRel_OrdemFatur, 330.09): sintetizado por pedido ou
     * por produto, com ou sem valores, pela quantidade pedida ou separada, pelo custo médio ou o último custo, com a
     * rentabilidade e, por pedido, os produtos, as parcelas e os vendedores de cada um.
     * GET general/billing_orders/imprimir/{id}?por=&valores=&quantidade=&custo=&rentabilidade=&produtos=&parcelas=&vendedores=
     */
    public function imprimir($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_IMPRIMIR)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = array_filter([
            'por' => $g('por') === 'produto' ? 'produto' : 'pedido',
            'valores' => $g('valores') === 'N' ? 'N' : 'S',
            'quantidade' => $g('quantidade') === 'separada' ? 'separada' : 'pedida',
            'custo' => $g('custo') === 'ultimo' ? 'ultimo' : 'medio',
            'rentabilidade' => $g('rentabilidade') === 'S' ? 'S' : '',
            'produtos' => $g('produtos') === 'S' ? 'S' : '',
            'parcelas' => $g('parcelas') === 'S' ? 'S' : '',
            'vendedores' => $g('vendedores') === 'S' ? 'S' : '',
        ]);
        $resposta = $this->curl->request('GET', 'ordem_faturamento/' . rawurlencode((string) $id) . '/relatorio', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->ordem)) {
            $status = in_array($resposta->getStatusCode(), [403, 404], true) ? $resposta->getStatusCode() : 502;
            return $this->response->setStatusCode($status)->setBody(strip_tags($dados->message ?? 'Não foi possível gerar o relatório da ordem agora.') . ' Volte e tente novamente.');
        }
        $o = $dados->opcoes;
        $ordem = $dados->ordem;
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        $qtd = fn($v) => number_format((float) $v, 2, ',', '.');
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $rent = $o->valores && $o->rentabilidade;

        $descricao = implode(' · ', array_filter([
            'Empresa: ' . $ordem->empresa_nome, 'Situação: ' . $ordem->situacao_nome,
            'Cadastro: ' . $data($ordem->data_cadastro) . ' ' . substr((string) $ordem->hora_cadastro, 0, 5),
            'Sintetizado por ' . $o->por, 'Quantidade ' . $o->quantidade,
            $rent ? 'Custo ' . ($o->custo === 'ultimo' ? 'último' : 'médio') : '',
        ]));
        $titulo = 'Ordem de faturamento ' . $ordem->codigo_real;
        $arquivo = 'ordem-faturamento-' . $ordem->codigo_real . '-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);
        $valores = fn($r) => $o->valores ? array_merge([$moeda($r->total)], $rent ? [$moeda($r->custo), $moeda($r->rentabilidade), $moeda($r->percentual) . '%'] : []) : [];
        $colunasValores = $o->valores ? array_merge([['titulo' => 'Total', 'largura' => '10%', 'classe' => 'num']], $rent ? [
            ['titulo' => 'Custo', 'largura' => '9%', 'classe' => 'num'], ['titulo' => 'Rentab.', 'largura' => '9%', 'classe' => 'num'], ['titulo' => '%', 'largura' => '6%', 'classe' => 'num'],
        ] : []) : [];

        if ($o->por === 'produto') {
            $colunas = array_merge([['titulo' => 'Produto', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Referência', 'largura' => '12%'], ['titulo' => 'Descrição', 'largura' => '30%'],
                ['titulo' => 'Un.', 'largura' => '5%'], ['titulo' => 'Quantidade', 'largura' => '10%', 'classe' => 'num'], ['titulo' => 'Peso', 'largura' => '8%', 'classe' => 'num']], $colunasValores);
            $linhas = array_map(fn($r) => array_merge([$r->produto, $r->referencia, $r->descricao, $r->unidade, $qtd($r->quantidade), $qtd($r->peso)], $valores($r)), $dados->linhas);
        } else {
            $colunas = array_merge([['titulo' => 'Pedido', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Data', 'largura' => '9%'], ['titulo' => 'Empresa', 'largura' => '14%'],
                ['titulo' => 'Cliente', 'largura' => '35%'], ['titulo' => 'Peso', 'largura' => '8%', 'classe' => 'num']], $colunasValores);
            $linhas = [];
            foreach ($dados->linhas as $p) {
                // Produtos, parcelas e vendedores de cada pedido vão embaixo do cliente (sem tabela aninhada: dompdf)
                $sub = array_filter([
                    $o->produtos ? implode(' · ', array_map(fn($i) => $i->produto . ' ' . $i->descricao . ' (' . $qtd($i->quantidade) . ' ' . $i->unidade . ($o->valores ? ' = ' . $moeda($i->total) : '') . ')', $p->produtos)) : '',
                    $o->parcelas ? implode(' · ', array_map(fn($x) => 'Parc. ' . $x->parcela . ': ' . $data($x->vencimento) . ($o->valores ? ' ' . $moeda($x->valor) : '') . ($x->tipo ? ' ' . $x->tipo : ''), $p->parcelas)) : '',
                    $o->vendedores ? 'Vendedores: ' . implode(', ', array_map(fn($v) => $v->vendedor, $p->vendedores)) : '',
                ]);
                $cliente = $sub ? ['texto' => $p->cliente, 'sub' => implode(' | ', $sub)] : $p->cliente;
                $linhas[] = array_merge([$p->codigo, $data($p->data), $p->empresa, $cliente, $qtd($p->peso)], $valores($p));
            }
        }
        $t = $dados->totais;
        $linhas[] = array_merge(array_fill(0, count($colunas) - count($colunasValores) - 1, ''), ['Total: ' . $qtd($t->peso)], $valores($t));
        return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $descricao, $rent || $o->por === 'produto' ? 'landscape' : 'portrait');
    }

    /**
     * Exporta a lista de ordens com a busca, as situações e o filtro avançado (330.06).
     * GET general/billing_orders/exportar/{csv|xlsx|pdf}?texto=&situacoes=&avancado=&avancado_texto=&ordem=&direcao=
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
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = array_filter(['texto' => $g('texto'), 'avancado' => $g('avancado'), 'situacoes' => preg_replace('/[^AFC,]/', '', $g('situacoes'))], fn($v) => $v !== '');
        $resposta = $this->curl->request('GET', 'ordem_faturamento/', [
            'http_errors' => false,
            'query' => array_merge($filtros, ['offset' => 0, 'limit' => -1, 'colunas' => 'venc_contrato,faturamentos,recebimentos,agrupar,utilizacao',
                'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das ordens agora. Volte e tente novamente.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'ordens-faturamento-' . date('Ymd-Hi');
        $nomes = ['A' => 'em aberto', 'F' => 'faturadas', 'C' => 'canceladas'];
        $partes = ['Ordenado por ' . $ordem . ($direcao === 'desc' ? ' (decrescente)' : '')];
        $partes[] = 'Situações: ' . implode(', ', array_map(fn($s) => $nomes[$s] ?? $s, array_filter(explode(',', $filtros['situacoes'] ?? 'A'))));
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Situação', 'largura' => '9%'], ['titulo' => 'Cadastro', 'largura' => '11%'],
                ['titulo' => 'Empresa', 'largura' => '16%'], ['titulo' => 'Transação', 'largura' => '22%'], ['titulo' => 'Série', 'largura' => '10%'],
                ['titulo' => 'Lote', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Faturam.', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Valor total', 'largura' => '13%', 'classe' => 'num']];
            $linhas = array_map(fn($r) => [$r->codigo_real, $r->situacao_nome, $data($r->data_cadastro) . ' ' . substr((string) $r->hora_cadastro, 0, 5), $r->empresa_nome,
                $r->transacao_nome, $r->serie_nome, $r->lote ?: '', $r->col_faturamentos ?? '', 'R$ ' . number_format((float) $r->total, 2, ',', '.')], array_slice($dados->data, 0, 1000));
            return $exportacao->pdf($arquivo, 'Ordens de faturamento', $colunas, $linhas, $descricao, 'landscape');
        }
        $linhas = [['Código', 'Situação', 'Cadastro', 'Hora', 'Empresa', 'Transação', 'Série', 'Lote', 'Venc. contratos', 'De recebimentos', 'Agrupa por cliente',
            'Tipo de utilização', 'Faturamentos', 'Valor total']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo_real, $r->situacao_nome, $data($r->data_cadastro), (string) $r->hora_cadastro, $r->empresa_nome, $r->transacao_nome, $r->serie_nome,
                $r->lote ?: '', $r->venc_contrato, ($r->col_recebimentos ?? 'N') === 'S' ? 'Sim' : 'Não', ($r->col_agrupar ?? 'N') === 'S' ? 'Sim' : 'Não',
                (string) ($r->col_utilizacao ?? ''), (int) ($r->col_faturamentos ?? 0), (float) $r->total];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Ordens de faturamento', $linhas, $descricao, [], 'B2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
