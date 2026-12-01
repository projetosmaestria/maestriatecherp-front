<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Vendas > Separação de Faturamento (TForm_SeparacaoFatur do desktop, com a separação dos
 * produtos TForm_SeparFatur): os faturamentos de saída com produtos e a situação da expedição e da separação, a
 * prévia com os itens e as expedições, a separação dos produtos (com leitor de código de barras) e o estorno da
 * situação de expedição. Os dados e as regras ficam na API /separacao_faturamento.
 *
 * Permissão (370 - Separação de faturamentos): 370.01 para tudo, como no desktop.
 */
class Billing_separation extends BaseController
{
    protected $curl;

    private const PERMISSAO = '370.01';
    private const ORDENACOES = ['saida', 'numero', 'empresa', 'cliente', 'total', 'expedicao', 'separacao'];
    private const FILTROS = ['texto', 'produto', 'empresa', 'de', 'ate', 'sem_periodo', 'tipo', 'transacao', 'serie', 'expedicao', 'separacao'];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        return view('general/billing_separation/index', [
            'pagetitle' => 'Separação de Faturamento',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/general/billing_separation/index.js'],
        ]);
    }

    /** Exporta a lista com os filtros da tela. GET general/billing_separation/exportar/{csv|xlsx|pdf}?<filtros>&ordem=&direcao=&descricao_filtros= */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['offset' => 0, 'limit' => -1];
        foreach (self::FILTROS as $campo) {
            if ($this->request->getGet($campo) !== null) {
                $query[$campo] = $g($campo);
            }
        }
        if (in_array($g('ordem'), self::ORDENACOES, true)) {
            $query['ordem'] = json_encode([['campo' => $g('ordem'), 'ordem' => $g('direcao') === 'asc' ? 'asc' : 'desc']]);
        }
        $resposta = $this->curl->request('GET', 'separacao_faturamento/', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $mensagem = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.'));
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'separacao-faturamento-' . date('Ymd-Hi');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
        $nome = fn($r) => trim($r->codigo_cli_for . ' - ' . $r->nome);
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Emp.', 'largura' => '5%', 'classe' => 'num'], ['titulo' => 'Faturamento', 'largura' => '12%'], ['titulo' => 'Saída', 'largura' => '9%'],
                ['titulo' => 'Cliente/fornecedor', 'largura' => '32%'], ['titulo' => 'Expedição', 'largura' => '15%'], ['titulo' => 'Separação', 'largura' => '15%'],
                ['titulo' => 'Total', 'largura' => '12%', 'classe' => 'num']];
            $linhas = array_map(fn($r) => [(int) $r->empresa, (string) $r->faturamento, $data($r->saida), $nome($r), (string) $r->sit_exped_nome, (string) $r->sit_separ_nome, $moeda($r->total)],
                array_slice($dados->data, 0, 5000));
            return $exportacao->pdf($arquivo, 'Separação de Faturamento', $colunas, $linhas, $descricao . ' · ' . number_format((int) $dados->total, 0, ',', '.') . ' faturamentos', 'landscape');
        }
        $linhas = [['Código', 'Empresa', 'Série', 'Número', 'Saída', 'Emissão', 'Cliente/fornecedor', 'Transação', 'Tipo', 'Pedido', 'Placa', 'Produtos', 'Serviços',
            'Desc. de produtos', 'Desc. de serviços', 'Total', 'Expedição', 'Separação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, (int) $r->empresa, (string) $r->serie_nome, (int) $r->numero, $data($r->saida), $data($r->emissao), $nome($r),
                trim($r->transacao . ' - ' . $r->transacao_nome), (string) $r->tipo_nome, $r->pedido ? (int) $r->pedido : '', (string) $r->placa,
                (float) $r->total_produtos, (float) $r->total_servicos, (float) $r->desc_prod, (float) $r->desc_serv, (float) $r->total, (string) $r->sit_exped_nome, (string) $r->sit_separ_nome];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Separação', $linhas, $descricao, [3], 'E2');
    }
}
