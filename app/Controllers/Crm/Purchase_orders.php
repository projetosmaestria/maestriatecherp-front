<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Compras e Estoque > Pedidos de compra: totais, evolução, valor por forma de pagamento, fornecedor,
 * comprador e situação, produtos mais comprados e lista de pedidos (GET /analise_pedidos_compra).
 * Permissões 027 - Orçamentos (compra): .01 Consultar e .05 Relatórios (exportação).
 */
class Purchase_orders extends BaseController
{
    private const PERMISSAO_CONSULTAR = '027.01';
    private const PERMISSAO_RELATORIOS = '027.05';
    private const PARAMETROS = ['data_inicial', 'data_final', 'filial', 'fornecedor', 'comprador', 'forma', 'situacoes'];

    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/chart.js/Chart.min.js',
            '/plugins/toastr/toastr.min.js',
        ];
        $this->context = [
            'pagetitle' => 'Pedidos de compra',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'crm/home')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/pedidos_compra.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('crm/purchase_orders', $this->context);
    }

    /** Lista de pedidos (com os filtros) em XLSX, CSV ou PDF. */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        foreach ([self::PERMISSAO_CONSULTAR, self::PERMISSAO_RELATORIOS] as $codigo) {
            if ($negado = sem_permissao($codigo, 'crm/home')) {
                return $negado;
            }
        }
        $query = [];
        foreach (self::PARAMETROS as $p) {
            $valor = trim((string) $this->request->getGet($p));
            if ($valor !== '') {
                $query[$p] = $valor;
            }
        }
        $resposta = $this->curl->request('GET', 'analise_pedidos_compra', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->pedidos)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody('Não foi possível gerar a exportação dos pedidos de compra agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        $r = $dados->resumo;
        $nomes = (array) $dados->situacoes_nomes;
        $filtros = 'Período: ' . self::data($dados->data_inicial) . ' a ' . self::data($dados->data_final)
            . ' · Situações: ' . implode(', ', array_map(fn($s) => $nomes[$s] ?? $s, $dados->situacoes))
            . ' · ' . $r->pedidos->valor . ' pedido(s) · ' . self::moeda($r->valor->valor);
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }
        if (!empty($dados->limitado)) {
            $filtros .= ' · Exportados os ' . count($dados->pedidos) . ' pedidos mais recentes de ' . $dados->total_pedidos;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'pedidos-de-compra-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            $colunas = [
                ['titulo' => 'Pedido', 'classe' => 'num direita'], ['titulo' => 'Data'], ['titulo' => 'Recebimento'], ['titulo' => 'Fornecedor'],
                ['titulo' => 'Comprador'], ['titulo' => 'Forma de pagamento'], ['titulo' => 'Qtd.', 'classe' => 'num direita'],
                ['titulo' => 'Valor', 'classe' => 'num direita'], ['titulo' => 'Situação'],
            ];
            $linhas = array_map(fn($p) => [
                $p->codigo, self::data($p->data), self::data($p->recebimento), $p->fornecedor, $p->comprador, $p->forma,
                rtrim(rtrim(number_format($p->quantidade, 4, ',', '.'), '0'), ','), number_format($p->valor, 2, ',', '.'), $p->situacao_nome,
            ], array_slice($dados->pedidos, 0, 1500));
            return $exportacao->pdf($arquivo, 'Pedidos de compra', $colunas, $linhas, $filtros, 'landscape');
        }
        $tabela = [['Pedido', 'Data', 'Recebimento', 'Fornecedor', 'Comprador', 'Forma de pagamento', 'Itens', 'Quantidade', 'Valor', 'Situação']];
        foreach ($dados->pedidos as $p) {
            $tabela[] = [$p->codigo, self::data($p->data), self::data($p->recebimento), $p->fornecedor, $p->comprador, $p->forma,
                $p->itens, (float) $p->quantidade, (float) $p->valor, $p->situacao_nome];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $tabela);
        }
        return $exportacao->xlsx($arquivo, 'Pedidos de compra', $tabela, $filtros);
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime($data)) : '';
    }
}
