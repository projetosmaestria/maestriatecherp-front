<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Vendas > Conta Corrente do Vendedor (TFrmConsultaContaCorrenteVendedor do desktop): extrato
 * do vendedor com saldo anterior e saldo corrido, lançamento direto, aceite e verificação financeira. Os dados, as
 * regras e as demais permissões (464.02 a 464.15) ficam na API /conta_corrente_vendedor.
 *
 * Permissão da tela: 464.01 (Consultar), a do menu do desktop.
 */
class Seller_current_account extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '464.01';
    private const ROTA = 'general/seller_current_account';
    private const FILTROS = ['vendedor', 'empresa', 'data', 'de', 'ate', 'aceite', 'texto', 'tipos', 'movimentos', 'cliente', 'fornecedor',
        'numero_faturamento', 'entrada_de', 'entrada_ate', 'saida_de', 'saida_ate'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Conta Corrente do Vendedor',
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
        return redirect()->to($anterior && strpos($anterior, self::ROTA) === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        array_push($this->styles, '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css', '/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css');
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/general/seller_current_account/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('general/seller_current_account/index', $this->context);
    }

    /**
     * Exporta o extrato com os filtros da tela (o saldo anterior abre a lista e o saldo corrido vem da API).
     * GET general/seller_current_account/exportar/{csv|xlsx|pdf}?<filtros>&direcao=&descricao_filtros=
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
        $query = ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => 'data', 'ordem' => $g('direcao') === 'desc' ? 'desc' : 'asc']])];
        $avancado = $g('avancado');
        if ($avancado !== '') $query['avancado'] = $avancado;
        foreach (self::FILTROS as $campo) {
            if ($g($campo) !== '') $query[$campo] = $g($campo);
        }
        $resposta = $this->curl->request('GET', 'conta_corrente_vendedor/', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $mensagem = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.'));
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 404, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'conta-corrente-vendedor-' . date('Ymd-Hi');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        if ($avancado !== '') {
            $descricao .= ' · Filtro avançado: ' . ($g('avancado_texto') !== '' ? mb_strimwidth($g('avancado_texto'), 0, 400, '…') : 'aplicado');
        }
        $data = fn($v) => $v ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        $assinado = fn($r) => ($r->movimento === 'DEBITO' ? -1 : 1) * (float) $r->valor;
        $situacao = fn($r) => $r->verificacao_financeira === 'S' ? 'Verificado' : ($r->aceite === 'S' ? 'Aceito' : 'Não aceito');
        $dataLinha = fn($r) => $data(($dados->filtros->data ?? '') === 'lancamento' ? $r->data_lancamento : ($r->data_faturamento ?: $r->data_lancamento));
        $anterior = 'Saldo anterior até ' . date('d/m/Y', strtotime(($dados->filtros->de ?? date('Y-m-d')) . ' -1 day'));
        $totais = 'Créditos: R$ ' . $moeda($dados->totais->creditos ?? 0) . ' · Débitos: R$ ' . $moeda($dados->totais->debitos ?? 0)
            . ' · Saldo final: R$ ' . $moeda($dados->totais->saldo_final ?? 0);
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Data', 'largura' => '8%'], ['titulo' => 'Documento', 'largura' => '12%'], ['titulo' => 'Descrição / cliente', 'largura' => '30%'],
                ['titulo' => 'Faturamento', 'largura' => '9%'], ['titulo' => 'Vendedor', 'largura' => '12%'], ['titulo' => 'Situação', 'largura' => '8%'],
                ['titulo' => 'Valor', 'largura' => '10%', 'classe' => 'num'], ['titulo' => 'Saldo', 'largura' => '11%', 'classe' => 'num']];
            $linhas = [['', $anterior, '', '', '', '', '', $moeda($dados->saldo_anterior ?? 0)]];
            foreach (array_slice($dados->data, 0, 5000) as $r) {
                $linhas[] = [$dataLinha($r), $r->tipo_documento_nome . ' · ' . $r->movimento_nome, trim($r->descricao . ($r->cliente_fornecedor ? ' · ' . $r->cliente_fornecedor : '')),
                    (string) $r->faturamento, (string) $r->vendedor_nome, $situacao($r), $moeda($assinado($r)), $moeda($r->saldo)];
            }
            return $exportacao->pdf($arquivo, 'Conta Corrente do Vendedor', $colunas, $linhas, $descricao . ' · ' . $totais, 'landscape');
        }
        $linhas = [['Código', 'Data do faturamento', 'Data do lançamento', 'Empresa', 'Tipo de documento', 'Débito/crédito', 'Faturamento', 'Pedido',
            'Cliente/fornecedor', 'Vendedor', 'Descrição', 'Valor', 'Saldo', 'Situação', 'Lançado por', 'Lançado em', 'Observação']];
        $linhas[] = ['', '', '', '', $anterior, '', '', '', '', '', '', '', (float) ($dados->saldo_anterior ?? 0), '', '', '', ''];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, $data($r->data_faturamento), $data($r->data_lancamento), trim($r->empresa . ' - ' . $r->empresa_nome), (string) $r->tipo_documento_nome,
                (string) $r->movimento_nome, (string) $r->faturamento, $r->pedido ? (int) $r->pedido : '', (string) $r->cliente_fornecedor,
                trim($r->vendedor . ' - ' . $r->vendedor_nome), (string) $r->descricao, $assinado($r), (float) $r->saldo, $situacao($r),
                $r->usuario ? trim($r->usuario . ' - ' . $r->usuario_nome) : '', (string) $r->data_hora, (string) $r->observacao];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Conta corrente', $linhas, $descricao . ' · ' . $totais, [], 'B2');
    }
}
