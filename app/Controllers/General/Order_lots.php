<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Vendas > Formar lote (TForm_LotesPedVenda / TCad_LotePedVenda do desktop, permissão 331): junta
 * orçamentos ou pedidos de venda num lote de entrega (entregador, motorista, responsável e veículo), confirma os
 * pedidos, fecha, reabre e imprime o lote. Os dados e as regras ficam na API /lote_pedido. A separação dos produtos pelo
 * leitor e a reserva de endereços do armazém continuam no desktop.
 */
class Order_lots extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Venda > 331 - Lotes de Orçamentos/Pedidos
    private const PERMISSAO_CONSULTAR = '331.01';
    private const PERMISSAO_NOVA = '331.02';
    private const PERMISSAO_ALTERAR = '331.03';
    private const PERMISSAO_RELATORIOS = '331.05';
    private const PERMISSAO_IMPRIMIR = '331.06';
    private const ORDENACOES = ['codigo', 'descricao', 'situacao', 'cadastro', 'fechamento', 'entregador'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Formar lote',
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
            return redirect()->to(base_url('general/order_lots'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/order_lots') === false ? $anterior : base_url('modulos'));
    }

    private function comGrid(): void
    {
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
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->comGrid();
        $this->scripts_m[] = '/dist/js/general/order_lots/index.js';
        return $this->tela('general/order_lots/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/order_lots/create.js';
        return $this->tela('general/order_lots/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/order_lots/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/order_lots/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/order_lots/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/order_lots/view');
    }

    /**
     * Imprime o lote em PDF (o "Visualizar/imprimir" do desktop, TRel_LotePedVenda, 331.06): sintetizado por pedido,
     * produto ou serviço, com ou sem valores, pela quantidade pedida ou separada.
     * GET general/order_lots/imprimir/{id}?por=pedido|produto|servico&quantidade=pedida|separada&valores=S|N&itens=S|N
     */
    public function imprimir($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_IMPRIMIR)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $por = in_array($g('por'), ['pedido', 'produto', 'servico'], true) ? $g('por') : 'pedido';
        $quantidade = $g('quantidade') === 'separada' ? 'separada' : 'pedida';
        $valores = $g('valores') !== 'N';
        $itens = $por === 'pedido' && $g('itens') === 'S';
        $resposta = $this->curl->request('GET', 'lote_pedido/' . (int) $id . '/relatorio', ['http_errors' => false, 'query' => ['por' => $por, 'quantidade' => $quantidade]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->lote)) {
            return $this->response->setStatusCode($resposta->getStatusCode() === 404 ? 404 : 502)->setBody(strip_tags($dados->message ?? 'Não foi possível gerar o relatório do lote agora.') . ' Volte e tente novamente.');
        }
        $l = $dados->lote;
        $moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
        $qtd = fn($v) => number_format((float) $v, 4, ',', '.');
        $peso = fn($v) => number_format((float) $v, 2, ',', '.') . ' kg';
        $descricao = implode(' · ', array_filter([
            'Situação: ' . $l->texto_situacao, 'Cadastro: ' . date('d/m/Y H:i', strtotime($l->cadastro)),
            $l->texto_entregador ? 'Entregador: ' . $l->texto_entregador : '', $l->texto_veiculo ? 'Veículo: ' . $l->texto_veiculo : '',
            $l->texto_motorista ? 'Motorista: ' . $l->texto_motorista : '', $l->texto_responsavel ? 'Responsável: ' . $l->texto_responsavel : '',
            $l->qtd_pedidos . ' pedido(s)' . ($valores ? ' · ' . $moeda($l->total) : '') . ' · ' . $peso($l->peso),
            $por === 'produto' ? 'Quantidade ' . ($quantidade === 'separada' ? 'separada' : 'pedida') : '',
        ]));
        $titulo = 'Lote ' . $l->codigo . ' - ' . $l->descricao;
        $arquivo = 'lote-' . $l->codigo . '-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);

        if ($por === 'produto') {
            $colunas = [['titulo' => 'Produto', 'largura' => '9%', 'classe' => 'num'], ['titulo' => 'Fabricante', 'largura' => '14%'], ['titulo' => 'Descrição', 'largura' => '41%'],
                ['titulo' => 'Un.', 'largura' => '6%'], ['titulo' => 'Quantidade', 'largura' => '10%', 'classe' => 'num'], ['titulo' => 'Peso', 'largura' => '10%', 'classe' => 'num']];
            if ($valores) $colunas[] = ['titulo' => 'Total', 'largura' => '10%', 'classe' => 'num'];
            $linhas = array_map(fn($r) => array_merge([$r->codigo, (string) $r->fabricante, (string) $r->descricao, (string) $r->unidade, $qtd($r->quantidade), $peso($r->peso)],
                $valores ? [$moeda($r->total)] : []), $dados->linhas);
        } elseif ($por === 'servico') {
            $colunas = [['titulo' => 'Serviço', 'largura' => '10%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => '60%'], ['titulo' => 'Quantidade', 'largura' => '15%', 'classe' => 'num']];
            if ($valores) $colunas[] = ['titulo' => 'Total', 'largura' => '15%', 'classe' => 'num'];
            $linhas = array_map(fn($r) => array_merge([$r->codigo, (string) $r->descricao, $qtd($r->quantidade)], $valores ? [$moeda($r->total)] : []), $dados->linhas);
        } else {
            // Por pedido: em ordem de região e sub-região (a API já ordena), com a sub-região na linha do cliente
            $colunas = [['titulo' => 'Pedido', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Data', 'largura' => '9%'], ['titulo' => 'Cliente', 'largura' => '34%'],
                ['titulo' => 'UF', 'largura' => '5%'], ['titulo' => 'Situação', 'largura' => '12%'], ['titulo' => 'Nota', 'largura' => '8%'], ['titulo' => 'Peso', 'largura' => '10%', 'classe' => 'num']];
            if ($valores) $colunas[] = ['titulo' => 'Total', 'largura' => '14%', 'classe' => 'num'];
            $linhas = [];
            foreach ($dados->linhas as $p) {
                $regiao = implode(' > ', array_filter([(string) ($p->texto_regiao ?? ''), (string) ($p->texto_subregiao ?? '')]));
                $sub = implode(' · ', array_filter([$regiao, $itens ? implode(' · ', array_map(fn($i) => $i->codigo . ' ' . $i->descricao . ' (' . $qtd($i->quantidade) . ' ' . $i->unidade . ')', $p->itens)) : '']));
                $linhas[] = array_merge([$p->codigo, $p->data ? date('d/m/Y', strtotime($p->data)) : '', $sub !== '' ? ['texto' => (string) $p->cliente, 'sub' => $sub] : (string) $p->cliente,
                    $p->uf, $p->texto_situacao, $p->nota, $peso($p->peso)], $valores ? [$moeda($p->total)] : []);
            }
        }
        return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $descricao, $por === 'produto' ? 'landscape' : 'portrait');
    }

    /**
     * Exporta a lista de lotes com a busca, as situações e o filtro avançado (331.05).
     * GET general/order_lots/exportar/{csv|xlsx|pdf}?texto=&situacoes=&avancado=&avancado_texto=&ordem=&direcao=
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
        $ordem = $g('ordem') !== '' && in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = array_filter(['texto' => $g('texto'), 'avancado' => $g('avancado'), 'situacoes' => preg_replace('/[^A-Z_,]/', '', $g('situacoes'))], fn($v) => $v !== '');
        $resposta = $this->curl->request('GET', 'lote_pedido/', [
            'http_errors' => false, 'query' => array_merge($filtros, ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos lotes agora. Volte e tente novamente.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'lotes-pedidos-' . date('Ymd-Hi');
        $partes = ['Ordenado por ' . $ordem . ($direcao === 'desc' ? ' (decrescente)' : '')];
        if (isset($filtros['situacoes'])) $partes[] = 'Situações: ' . strtolower(str_replace(['_', ','], [' ', ', '], $filtros['situacoes']));
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Lote', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => '22%'], ['titulo' => 'Situação', 'largura' => '10%'],
                ['titulo' => 'Cadastro', 'largura' => '9%'], ['titulo' => 'Entregador', 'largura' => '20%'], ['titulo' => 'Veículo', 'largura' => '15%'],
                ['titulo' => 'Pedidos', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num']];
            $linhas = array_map(fn($r) => [$r->codigo, (string) $r->descricao, $r->texto_situacao, $data($r->cadastro), $r->texto_entregador, $r->texto_veiculo, $r->qtd_pedidos,
                'R$ ' . number_format((float) $r->total, 2, ',', '.')], array_slice($dados->data, 0, 1000));
            return $exportacao->pdf($arquivo, 'Lotes de pedidos', $colunas, $linhas, $descricao, 'landscape');
        }
        $linhas = [['Lote', 'Descrição', 'Situação', 'Cadastro', 'Fechamento', 'Entregador', 'Motorista', 'Responsável', 'Veículo', 'Pedidos', 'Total', 'Peso líquido',
            'Regiões', 'Sub-regiões', 'Formado com (região)']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, (string) $r->descricao, $r->texto_situacao, $data($r->cadastro), $data($r->fechamento), $r->texto_entregador, $r->texto_motorista,
                $r->texto_responsavel, $r->texto_veiculo, $r->qtd_pedidos, (float) $r->total, (float) $r->peso,
                (string) ($r->texto_regioes ?? ''), (string) ($r->texto_subregioes ?? ''), (string) ($r->texto_filtro_regiao ?? '')];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Lotes de pedidos', $linhas, $descricao, [], 'D2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
