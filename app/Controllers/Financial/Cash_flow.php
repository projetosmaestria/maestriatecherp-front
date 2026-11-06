<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Movimento de contas > Fluxo de caixa (TForm_FluxoCaixa do SAX desktop). Previsto (títulos em aberto pela
 * data prevista, cheques, cartões e, opcionalmente, pedidos) ou realizado (regra da view do desktop), dia a dia, com o
 * saldo acumulado a partir do saldo das contas. Dados pela API /fluxo_caixa; a tela só monta e exporta.
 * Permissão 150.01. O painel "Fluxo de caixa realizado" do CRM e BI (Crm\Cash_flow) continua à parte.
 */
class Cash_flow extends BaseController
{
    protected $context = [];

    private const PERMISSAO = '150.01';
    private const FILTROS = ['modo', 'data_inicial', 'data_final', 'filiais', 'contas', 'tipo_conta', 'contas_inativas', 'limite', 'saldo_inicial',
        'atrasados', 'cartorio', 'caucao', 'perdido', 'pedidos', 'pedidos_sem_empresa', 'clientes_vencidos', 'centro_custo', 'projeto', 'atividade', 'conciliacao'];
    private const COLUNAS = [
        'receber' => ['Receber', 'Recebido'], 'cheques_receb' => ['Cheques receb.', 'Cheques receb.'], 'cartoes' => ['Cartões receb.', 'Cartões receb.'],
        'pedidos_venda' => ['Pedidos de venda', 'Pedidos de venda'], 'total_credito' => ['Total crédito', 'Total crédito'],
        'pagar' => ['Pagar', 'Pagos'], 'cheques_emit' => ['Cheques emit.', 'Cheques emit.'], 'pedidos_compra' => ['Pedidos de compra', 'Pedidos de compra'],
        'total_debito' => ['Total débito', 'Total débito'], 'saldo' => ['Saldo', 'Saldo'],
    ];

    public function __construct()
    {
        $this->context = [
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
        return redirect()->to($anterior && strpos($anterior, 'cash_flow') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->context['pagetitle'] = 'Fluxo de caixa';
        $this->context['styles'] = ['/plugins/toastr/toastr.min.css'];
        $this->context['scripts'] = ['/plugins/toastr/toastr.min.js', '/plugins/chart.js/Chart.min.js'];
        $this->context['scripts_m'] = ['/dist/js/financial/cash_flow/index.js'];
        return view('financial/cash_flow/index', $this->context);
    }

    /** XLSX ou PDF do fluxo com os filtros da tela (mesma consulta da API). */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $query = [];
        foreach (self::FILTROS as $chave) {
            $valor = $this->request->getGet($chave);
            if ($valor !== null && $valor !== '') {
                $query[$chave] = (string) $valor;
            }
        }
        $resposta = $this->curl->request('GET', 'fluxo_caixa', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->linhas)) {
            return $this->response->setStatusCode(502)
                ->setBody(esc($dados->message ?? 'Não foi possível gerar o fluxo de caixa agora. Volte e tente novamente.'));
        }

        $realizado = ($dados->modo ?? '') === 'realizado';
        $colunas = array_merge((array) $dados->colunas, ['total_credito', 'total_debito', 'saldo']);
        // Ordem da grade do desktop: créditos, total crédito, débitos, total débito, saldo
        $ordem = array_values(array_filter(array_keys(self::COLUNAS), fn($c) => in_array($c, $colunas, true)));
        $titulo = 'Fluxo de caixa ' . ($realizado ? 'realizado' : 'previsto');
        $dataBr = fn($d) => $d ? implode('/', array_reverse(explode('-', substr((string) $d, 0, 10)))) : '';
        $filtros = $this->descreverFiltros($dados, $query);
        $arquivo = 'fluxo-caixa-' . ($realizado ? 'realizado' : 'previsto') . '-' . date('Ymd-Hi');

        $linhas = [];
        if (!empty($dados->atrasados)) {
            $linhas[] = ['Atrasados', $dados->atrasados];
        }
        foreach ($dados->linhas as $l) {
            $linhas[] = [$dataBr($l->data), $l];
        }
        $rotulo = fn($c) => self::COLUNAS[$c][$realizado ? 1 : 0];
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $moeda = fn($v) => abs((float) $v) < 0.005 ? '' : number_format((float) $v, 2, ',', '.');
            $cols = [['titulo' => $realizado ? 'Pagamento' : 'Data', 'largura' => '9%']];
            foreach ($ordem as $c) {
                $cols[] = ['titulo' => $rotulo($c), 'classe' => 'num direita'];
            }
            $corpo = [];
            foreach ($linhas as [$data, $l]) {
                $corpo[] = array_merge([$data], array_map(fn($c) => $c === 'saldo' ? number_format((float) ($l->saldo ?? 0), 2, ',', '.') : $moeda($l->$c ?? 0), $ordem));
            }
            $totais = (array) $dados->totais;
            $corpo[] = array_merge([['texto' => 'Total']], array_map(fn($c) => $c === 'saldo'
                ? ['texto' => number_format((float) $dados->saldo_final, 2, ',', '.')]
                : ['texto' => number_format((float) ($totais[$c] ?? 0), 2, ',', '.')], $ordem));
            return $exportacao->pdf($arquivo, $titulo, $cols, $corpo, $filtros, 'landscape', ['total' => count($dados->linhas)]);
        }

        $planilha = [array_merge([$realizado ? 'Pagamento' : 'Data'], array_map($rotulo, $ordem))];
        foreach ($linhas as [$data, $l]) {
            $planilha[] = array_merge([$data], array_map(fn($c) => round((float) ($l->$c ?? 0), 2), $ordem));
        }
        $totais = (array) $dados->totais;
        $planilha[] = array_merge(['Total'], array_map(fn($c) => $c === 'saldo' ? round((float) $dados->saldo_final, 2) : round((float) ($totais[$c] ?? 0), 2), $ordem));
        return $exportacao->xlsx($arquivo, $titulo, $planilha, $filtros);
    }

    private function descreverFiltros($dados, array $query): string
    {
        $dataBr = fn($d) => implode('/', array_reverse(explode('-', substr((string) $d, 0, 10))));
        $partes = ['Período ' . $dataBr($dados->data_inicial) . ' a ' . $dataBr($dados->data_final)];
        $saldo = ['nenhum' => 'sem saldo inicial', 'sistema' => 'saldo inicial do sistema', 'conciliado' => 'saldo inicial conciliado'][$query['saldo_inicial'] ?? 'nenhum'] ?? '';
        $partes[] = $saldo . ' (R$ ' . number_format((float) $dados->saldo_inicial, 2, ',', '.') . ')';
        if (!empty($query['filiais'])) {
            $partes[] = 'empresas ' . $query['filiais'];
        }
        if (!empty($query['contas'])) {
            $partes[] = 'contas ' . $query['contas'];
        }
        if (($query['pedidos'] ?? '') === 'S') {
            $partes[] = 'com pedidos (informativos)';
        }
        foreach (['centro_custo' => 'centro de custo', 'projeto' => 'projeto', 'atividade' => 'atividade'] as $c => $nome) {
            if (!empty($query[$c])) {
                $partes[] = $nome . ' ' . $query[$c];
            }
        }
        if (!empty($query['clientes_vencidos'])) {
            $partes[] = 'sem clientes com ' . (int) $query['clientes_vencidos'] . '+ títulos vencidos';
        }
        $conciliacao = ['conciliados' => 'só conciliados', 'nao_conciliados' => 'só não conciliados'][$query['conciliacao'] ?? ''] ?? '';
        if ($conciliacao && ($dados->modo ?? '') === 'realizado') {
            $partes[] = $conciliacao;
        }
        return implode(' · ', $partes);
    }
}
