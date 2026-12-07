<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\DashboardAnual;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Dashboards > Dashboard Caixa (GET /dashboard_caixa): o extrato conciliado das contas por plano financeiro
 * no período, com o quadro das contas. Permissão 724 - Dashboard Caixa: .01 Acessar (também para exportar).
 */
class Dashboard_cashier extends BaseController
{
    private const PERMISSAO = '724.01';
    private const PARAMETROS = ['data_inicial', 'data_final', 'filial', 'projeto', 'tipo_conta', 'todos_planos'];

    protected $context = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Dashboard Caixa',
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
        $js = 'dist/js/financial/dashboards/dashboard_cashier.js';
        $css = 'dist/css/dashboards_financeiro.css';
        $this->context['styles'] = ['/plugins/toastr/toastr.min.css', '/' . $css . '?' . @filemtime(FCPATH . $css)];
        $this->context['scripts'] = ['/plugins/chart.js/Chart.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context['scripts_m'] = ['/' . $js . '?' . @filemtime(FCPATH . $js)];
        return view('financial/dashboards/dashboard_cashier', $this->context);
    }

    /** Planos financeiros do período (entradas, saídas e saldo) e, no XLSX, as contas em outra aba. */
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
        $resposta = $this->curl->request('GET', 'dashboard_caixa', ['http_errors' => false, 'query' => $query, 'timeout' => 120]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data->planos)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody('Não foi possível gerar a exportação do Dashboard Caixa agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }
        $d = $dados->data;
        $t = $d->totais;
        $data = fn($v) => implode('/', array_reverse(explode('-', (string) $v)));

        $filtros = 'Período: ' . $data($d->data_inicial) . ' a ' . $data($d->data_final)
            . ' · ' . (($query['tipo_conta'] ?? '') === 'B' ? 'Contas bancárias' : 'Contas bancárias e financeiras')
            . ' · ' . (($query['todos_planos'] ?? '') === 'S' ? 'Todos os planos' : 'Só planos com valor')
            . ' · Entradas ' . DashboardAnual::moeda($t->entradas) . ' · Saídas ' . DashboardAnual::moeda($t->saidas)
            . ' · Resultado ' . DashboardAnual::moeda($t->resultado);
        if (empty($d->projeto)) {
            $filtros .= ' · Saldo inicial ' . DashboardAnual::moeda($d->saldo_inicial) . ' · Saldo final ' . DashboardAnual::moeda($d->saldo_final);
        }
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }

        $tipo = fn($p) => $p->tipo === 'R' ? 'Receita' : ($p->tipo === 'D' ? 'Despesa' : '');
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'dashboard-caixa-' . str_replace('-', '', (string) $d->data_inicial) . '-' . str_replace('-', '', (string) $d->data_final) . '-' . date('Ymd-Hi');

        if ($formato === 'pdf') {
            $n = fn($v) => abs((float) $v) < 0.005 ? '–' : number_format((float) $v, 2, ',', '.');
            $colunas = [['titulo' => 'Plano financeiro'], ['titulo' => 'Entradas', 'classe' => 'num direita'], ['titulo' => 'Saídas', 'classe' => 'num direita'], ['titulo' => 'Saldo', 'classe' => 'num direita']];
            $saida = array_map(fn($p) => [
                str_repeat("\u{00A0}\u{00A0}\u{00A0}\u{00A0}", max((int) $p->nivel - 1, 0)) . ($p->cod_contabil === '—' ? '' : $p->cod_contabil . ' ') . trim((string) $p->nome),
                $n($p->entradas), $n(-$p->saidas), $n($p->saldo),
            ], $d->planos);
            $saida[] = ['Total', $n($t->entradas), $n(-$t->saidas), $n($t->resultado)];
            return $exportacao->pdf($arquivo, 'Dashboard Caixa', $colunas, $saida, $filtros, 'portrait', ['total' => count($d->planos)]);
        }

        $planos = [['Código', 'Plano financeiro', 'Nível', 'Tipo', 'Entradas', 'Saídas', 'Saldo']];
        foreach ($d->planos as $p) {
            $planos[] = [(string) $p->cod_contabil, trim((string) $p->nome), (int) $p->nivel, $tipo($p), (float) $p->entradas, (float) $p->saidas, (float) $p->saldo];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $planos);
        }
        $contas = [['Conta', 'Tipo', 'Empresa', 'Saldo inicial', 'Entradas', 'Saídas', 'Saldo final']];
        foreach ($d->contas as $c) {
            $contas[] = [trim((string) $c->nome), $c->tipo === 'F' ? 'Financeira' : 'Bancária', (int) $c->filial, (float) $c->saldo_anterior, (float) $c->entradas, (float) $c->saidas, (float) $c->saldo];
        }
        $contas[] = ['Total', '', '', (float) $d->saldo_inicial, (float) $t->entradas, (float) $t->saidas, (float) $d->saldo_final];
        return $exportacao->xlsxAbas($arquivo, 'Dashboard Caixa', [
            'Planos' => ['linhas' => $planos, 'texto' => [1], 'congelar' => 'C2'],
            'Contas' => ['linhas' => $contas, 'texto' => [], 'congelar' => 'B2'],
        ], $filtros);
    }
}
