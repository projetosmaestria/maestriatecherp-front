<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Dashboards > Dashboard Competência (GET /dashboard_competence, o mesmo cálculo do DRE e das
 * Competências anuais): receitas, despesas e resultado do mês por plano financeiro, pela competência ou pela data
 * do pagamento. Permissão 722 - Dashboard Competência: .01 Acessar (também para exportar).
 */
class Dashboard_competence extends BaseController
{
    private const PERMISSAO = '722.01';
    private const PARAMETROS = ['mes', 'ano', 'filial', 'projeto', 'todos_planos', 'competencia_pagamento'];
    private const MESES = ['', 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

    protected $context = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Dashboard Competência',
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
        $js = 'dist/js/financial/dashboards/dashboard_competence.js';
        $this->context['styles'] = ['/plugins/toastr/toastr.min.css', '/dist/css/dashboards_financeiro.css?' . @filemtime(FCPATH . 'dist/css/dashboards_financeiro.css')];
        $this->context['scripts'] = ['/plugins/chart.js/Chart.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context['scripts_m'] = ['/' . $js . '?' . @filemtime(FCPATH . $js)];
        $this->context['meses'] = array_slice(self::MESES, 1, null, true);
        return view('financial/dashboards/dashboard_competence', $this->context);
    }

    /** Planos financeiros do mês (com o nível de cada um), receitas, despesas e resultado em XLSX, CSV ou PDF. */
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
        $resposta = $this->curl->request('GET', 'dashboard_competence', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data->planos)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody('Não foi possível gerar a exportação do Dashboard Competência agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }
        $d = $dados->data;
        $receitas = (float) $d->totalReceitas;
        $despesas = (float) $d->totalDespesas;

        $mes = (int) ($query['mes'] ?? 0);
        $filtros = 'Mês: ' . (self::MESES[$mes] ?? '') . '/' . ($query['ano'] ?? '')
            . ' · ' . (($query['competencia_pagamento'] ?? '') === 'S' ? 'Pela data do pagamento' : 'Pela competência')
            . ' · ' . (($query['todos_planos'] ?? '') === 'S' ? 'Todos os planos' : 'Só planos com valor')
            . ' · Receitas ' . self::moeda($receitas) . ' · Despesas ' . self::moeda($despesas) . ' · Resultado ' . self::moeda($receitas + $despesas);
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }

        // [código, nome, nível, tipo, valor]
        $linhas = array_map(fn($p) => [
            (string) $p->COD_CONTABIL,
            trim((string) $p->NOME),
            count(explode('.', (string) $p->COD_CONTABIL)),
            $p->RECEITA_DESPESA === 'R' ? 'Receita' : 'Despesa',
            (float) $p->saldo,
        ], $d->planos);

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'dashboard-competencia-' . ($query['ano'] ?? '') . str_pad((string) $mes, 2, '0', STR_PAD_LEFT) . '-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Código'], ['titulo' => 'Plano financeiro'], ['titulo' => 'Tipo'], ['titulo' => 'Valor', 'classe' => 'num direita']];
            $saida = array_map(fn($l) => [$l[0], str_repeat("\u{00A0}\u{00A0}\u{00A0}\u{00A0}", max($l[2] - 1, 0)) . $l[1], $l[3], number_format($l[4], 2, ',', '.')], $linhas);
            $saida[] = ['', 'Receitas', '', number_format($receitas, 2, ',', '.')];
            $saida[] = ['', 'Despesas', '', number_format($despesas, 2, ',', '.')];
            $saida[] = ['', 'Resultado', '', number_format($receitas + $despesas, 2, ',', '.')];
            return $exportacao->pdf($arquivo, 'Dashboard Competência', $colunas, $saida, $filtros);
        }
        $tabela = [['Código', 'Plano financeiro', 'Nível', 'Tipo', 'Valor']];
        foreach ($linhas as $l) {
            $tabela[] = $l;
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $tabela);
        }
        return $exportacao->xlsx($arquivo, 'Dashboard Competência', $tabela, $filtros, [1]);
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }
}
