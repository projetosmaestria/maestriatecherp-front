<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\DashboardAnual;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Dashboards > Dashboard Competência Anual (GET /dashboard_competence/anual: o mesmo cálculo do Dashboard
 * Competência e do DRE Gerencial para os 12 meses do ano). Permissão 723 - Dashboard Competência Anual: .01 Acessar
 * (também para exportar).
 */
class Annual_competent extends BaseController
{
    private const PERMISSAO = '723.01';
    private const PARAMETROS = ['ano', 'filial', 'projeto', 'todos_planos', 'competencia_pagamento'];

    protected $context = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Dashboard Competência Anual',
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
        $js = 'dist/js/financial/dashboards/annual_competent.js';
        $css = 'dist/css/dashboards_financeiro.css';
        $this->context['styles'] = ['/plugins/toastr/toastr.min.css', '/' . $css . '?' . @filemtime(FCPATH . $css)];
        $this->context['scripts'] = ['/plugins/chart.js/Chart.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context['scripts_m'] = ['/' . $js . '?' . @filemtime(FCPATH . $js)];
        return view('financial/dashboards/annual_competent', $this->context);
    }

    /** Planos financeiros × 12 meses e os totais de cada mês em XLSX, CSV ou PDF. */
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
        $query['ano'] = $query['ano'] ?? date('Y');
        $resposta = $this->curl->request('GET', 'dashboard_competence/anual', ['http_errors' => false, 'query' => $query, 'timeout' => 120]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data->meses)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody('Não foi possível gerar a exportação do Dashboard Competência Anual agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        // Uma linha por plano com os 12 meses (a API devolve os planos de cada mês)
        $porCodigo = [];
        $meses = array_fill(0, 12, ['entradas' => 0.0, 'saidas' => 0.0, 'resultado' => 0.0]);
        foreach ($dados->data->meses as $m) {
            $i = (int) $m->mes - 1;
            if ($i < 0 || $i > 11) {
                continue;
            }
            $receitas = (float) $m->totalReceitas;
            $despesas = abs((float) $m->totalDespesas);
            $meses[$i] = ['entradas' => $receitas, 'saidas' => $despesas, 'resultado' => round($receitas - $despesas, 2)];
            foreach ($m->planos as $p) {
                $codigo = (string) $p->COD_CONTABIL;
                if (!isset($porCodigo[$codigo])) {
                    $porCodigo[$codigo] = [
                        'codigo' => $codigo,
                        'nome' => trim((string) $p->NOME),
                        'nivel' => count(explode('.', $codigo)),
                        'tipo' => $p->RECEITA_DESPESA === 'R' ? 'Receita' : 'Despesa',
                        'valores' => array_fill(0, 12, 0.0),
                    ];
                }
                $porCodigo[$codigo]['valores'][$i] = (float) $p->saldo;
            }
        }
        uksort($porCodigo, fn($a, $b) => strnatcmp((string) $a, (string) $b));
        $planos = array_values(array_map(fn($p) => $p + ['total' => round(array_sum($p['valores']), 2)], $porCodigo));

        $receitas = array_sum(array_column($meses, 'entradas'));
        $despesas = array_sum(array_column($meses, 'saidas'));
        $filtros = 'Ano: ' . ($query['ano'] ?? date('Y'))
            . ' · ' . (($query['competencia_pagamento'] ?? '') === 'S' ? 'Pela data do pagamento' : 'Pela competência')
            . ' · ' . (($query['todos_planos'] ?? '') === 'S' ? 'Todos os planos' : 'Só planos com valor')
            . ' · Receitas ' . DashboardAnual::moeda($receitas) . ' · Despesas ' . DashboardAnual::moeda($despesas)
            . ' · Resultado ' . DashboardAnual::moeda($receitas - $despesas);
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }

        $arquivo = 'dashboard-competencia-anual-' . ($query['ano'] ?? date('Y')) . '-' . date('Ymd-Hi');
        return DashboardAnual::exportar(new Exportacao($this->curl), $formato, $arquivo, 'Dashboard Competência Anual', $planos, $meses,
            ['entradas' => 'Receitas', 'saidas' => 'Despesas'], $filtros);
    }
}
