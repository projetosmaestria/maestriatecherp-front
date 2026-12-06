<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\DashboardAnual;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Dashboards > Dashboard Caixa Anual (GET /dashboard_caixa/anual): o extrato conciliado das contas por plano
 * financeiro, mês a mês. Permissão 725 - Dashboard Caixa Anual: .01 Acessar (também para exportar).
 */
class Annual_cashier extends BaseController
{
    private const PERMISSAO = '725.01';
    private const PARAMETROS = ['ano', 'filial', 'projeto', 'tipo_conta', 'todos_planos'];

    protected $context = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Dashboard Caixa Anual',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO, 'financial/home')) {
            return $negado;
        }
        $js = 'dist/js/financial/dashboards/annual_cashier.js';
        $css = 'dist/css/dashboards_financeiro.css';
        $this->context['styles'] = ['/plugins/toastr/toastr.min.css', '/' . $css . '?' . @filemtime(FCPATH . $css)];
        $this->context['scripts'] = ['/plugins/chart.js/Chart.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context['scripts_m'] = ['/' . $js . '?' . @filemtime(FCPATH . $js)];
        return view('financial/dashboards/annual_cashier', $this->context);
    }

    /** Planos financeiros × 12 meses e as entradas, saídas e resultado de cada mês em XLSX, CSV ou PDF. */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO, 'financial/home')) {
            return $negado;
        }
        $query = [];
        foreach (self::PARAMETROS as $p) {
            $valor = trim((string) $this->request->getGet($p));
            if ($valor !== '') {
                $query[$p] = $valor;
            }
        }
        $resposta = $this->curl->request('GET', 'dashboard_caixa/anual', ['http_errors' => false, 'query' => $query, 'timeout' => 120]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data->meses)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody('Não foi possível gerar a exportação do Dashboard Caixa Anual agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }
        $d = $dados->data;
        $planos = array_map(fn($p) => [
            'codigo' => (string) $p->cod_contabil,
            'nome' => trim((string) $p->nome),
            'nivel' => (int) $p->nivel,
            'tipo' => $p->tipo === 'R' ? 'Receita' : ($p->tipo === 'D' ? 'Despesa' : ''),
            'valores' => array_map('floatval', (array) $p->saldo),
            'total' => (float) $p->total,
        ], $d->planos);
        $meses = array_map(fn($m) => ['entradas' => (float) $m->entradas, 'saidas' => (float) $m->saidas, 'resultado' => (float) $m->resultado], $d->meses);

        $filtros = 'Ano: ' . $d->ano
            . ' · ' . (($query['tipo_conta'] ?? '') === 'B' ? 'Contas bancárias' : 'Contas bancárias e financeiras')
            . ' · ' . (($query['todos_planos'] ?? '') === 'S' ? 'Todos os planos' : 'Só planos com valor')
            . ' · Entradas ' . DashboardAnual::moeda($d->totais->entradas) . ' · Saídas ' . DashboardAnual::moeda($d->totais->saidas)
            . ' · Resultado ' . DashboardAnual::moeda($d->totais->resultado);
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }

        $arquivo = 'dashboard-caixa-anual-' . $d->ano . '-' . date('Ymd-Hi');
        return DashboardAnual::exportar(new Exportacao($this->curl), $formato, $arquivo, 'Dashboard Caixa Anual', $planos, $meses,
            ['entradas' => 'Entradas', 'saidas' => 'Saídas'], $filtros);
    }
}
