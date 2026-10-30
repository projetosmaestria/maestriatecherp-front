<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Financeiro > Fluxo de caixa realizado: recebido e pago (regra do relatório 150 - Fluxo de caixa do
 * desktop), saldo conciliado das contas e planos financeiros (GET /fluxo_caixa_realizado).
 * Permissão 150 - Fluxo de caixa: .01 Acessar (também para exportar).
 */
class Cash_flow extends BaseController
{
    private const PERMISSAO = '150.01';
    private const PARAMETROS = ['data_inicial', 'data_final', 'filial', 'contas', 'agrupar'];
    private const MESES = ['', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/select2/js/select2.full.min.js', '/plugins/chart.js/Chart.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Fluxo de caixa realizado',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO, 'crm/home')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/fluxo_caixa.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('crm/cash_flow', $this->context);
    }

    /** Fluxo por período, saldos das contas e planos financeiros em XLSX, CSV ou PDF. */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO, 'crm/home')) {
            return $negado;
        }
        $query = [];
        foreach (self::PARAMETROS as $p) {
            $valor = trim((string) $this->request->getGet($p));
            if ($valor !== '') {
                $query[$p] = $valor;
            }
        }
        $resposta = $this->curl->request('GET', 'fluxo_caixa_realizado', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->serie)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody('Não foi possível gerar a exportação do fluxo de caixa agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        $rotulo = function ($periodo) use ($dados) {
            if ($dados->agrupar === 'mes') {
                return self::MESES[(int) substr($periodo, 5, 2)] . '/' . substr($periodo, 0, 4);
            }
            return ($dados->agrupar === 'semana' ? 'Semana de ' : '') . self::data($periodo);
        };
        // [bloco, descrição, recebido/créditos, pago/débitos, resultado, saldo]
        $linhas = [];
        foreach ($dados->serie as $s) {
            $linhas[] = ['Fluxo', $rotulo($s->periodo), $s->recebido, $s->pago, $s->resultado, $s->saldo_conciliado];
        }
        foreach ($dados->contas as $c) {
            $linhas[] = ['Contas', $c->nome . ' (' . $c->tipo . ')', $c->creditos, $c->debitos, round($c->creditos - $c->debitos, 2), $c->saldo_final];
        }
        foreach ($dados->planos_recebidos as $p) {
            $linhas[] = ['Recebido por plano', $p->nome, $p->valor, null, null, null];
        }
        foreach ($dados->planos_pagos as $p) {
            $linhas[] = ['Pago por plano', $p->nome, null, $p->valor, null, null];
        }

        $r = $dados->resumo;
        $filtros = 'Período: ' . self::data($dados->data_inicial) . ' a ' . self::data($dados->data_final)
            . ' · Recebido ' . self::moeda($r->recebido) . ' · Pago ' . self::moeda($r->pago)
            . ' · Saldo conciliado ' . self::moeda($r->saldo_inicial) . ' → ' . self::moeda($r->saldo_final);
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'fluxo-de-caixa-realizado-' . date('Ymd-Hi');
        $num = fn($v) => $v === null ? '' : number_format($v, 2, ',', '.');
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Bloco'], ['titulo' => 'Descrição'], ['titulo' => 'Recebido / créditos', 'classe' => 'num direita'],
                ['titulo' => 'Pago / débitos', 'classe' => 'num direita'], ['titulo' => 'Resultado', 'classe' => 'num direita'], ['titulo' => 'Saldo conciliado', 'classe' => 'num direita']];
            $saida = array_map(fn($l) => [$l[0], $l[1], $num($l[2]), $num($l[3]), $num($l[4]), $num($l[5])], array_slice($linhas, 0, 2000));
            return $exportacao->pdf($arquivo, 'Fluxo de caixa realizado', $colunas, $saida, $filtros, 'landscape');
        }
        $tabela = [['Bloco', 'Descrição', 'Recebido / créditos', 'Pago / débitos', 'Resultado', 'Saldo conciliado']];
        foreach ($linhas as $l) {
            $tabela[] = [$l[0], $l[1], $l[2] === null ? '' : (float) $l[2], $l[3] === null ? '' : (float) $l[3], $l[4] === null ? '' : (float) $l[4], $l[5] === null ? '' : (float) $l[5]];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $tabela);
        }
        return $exportacao->xlsx($arquivo, 'Fluxo de caixa realizado', $tabela, $filtros);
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
