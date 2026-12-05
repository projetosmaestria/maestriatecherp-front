<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Dashboards > Dashboard Financeiro (GET /painel_financeiro): saldo conciliado das contas, recebido e pago
 * no período, a receber e a pagar até a data final, listas e planos financeiros. A API não tem cálculo próprio para o
 * painel: usa os mesmos serviços de Contas movimento e do Fluxo de caixa. Uma única tela, também no celular.
 * Permissão 720 - Dashboard Financeiro: .01 Acessar (também para exportar).
 */
class Dashboard_financial extends BaseController
{
    private const PERMISSAO = '720.01';
    private const PARAMETROS = ['data_inicial', 'data_final', 'filial', 'projeto', 'tipo_conta'];

    protected $context = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Dashboard Financeiro',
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
        $js = 'dist/js/financial/dashboards/dashboard_financial.js';
        $this->context['styles'] = ['/plugins/toastr/toastr.min.css'];
        $this->context['scripts'] = ['/plugins/select2/js/select2.full.min.js', '/plugins/chart.js/Chart.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context['scripts_m'] = ['/' . $js . '?' . @filemtime(FCPATH . $js)];
        return view('financial/dashboards/dashboard_financial', $this->context);
    }

    /** Resumo, contas, a receber, a pagar e planos financeiros em XLSX (uma aba por bloco), CSV ou PDF. */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO, 'financial/home')) {
            return $negado;
        }
        $query = ['completo' => 'S'];
        foreach (self::PARAMETROS as $p) {
            $valor = $this->request->getGet($p);
            if ($valor !== null) {
                $query[$p] = trim((string) $valor);
            }
        }
        $resposta = $this->curl->request('GET', 'painel_financeiro', ['http_errors' => false, 'query' => $query]);
        $d = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($d->resumo)) {
            $motivo = isset($d->message) ? strip_tags(str_replace('<br>', ' ', $d->message)) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody('Não foi possível gerar a exportação do Dashboard Financeiro agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        $r = $d->resumo;
        $filtros = 'Período: ' . self::data($d->data_inicial) . ' a ' . self::data($d->data_final)
            . ' · Contas: ' . ($d->tipo_conta === 'B' ? 'bancárias' : 'bancárias e financeiras')
            . ($d->previsto ? ' · A receber e a pagar: ' . self::data($d->previsto->de) . ' a ' . self::data($d->previsto->ate) . ', com os vencidos' : ' · Período encerrado: sem a receber e a pagar');
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }

        $resumo = [
            ['Saldo conciliado no início', $r->saldo_inicial],
            ['Recebido no período (títulos e cartões)', $r->recebido],
            ['Pago no período (títulos)', $r->pago],
            ['Resultado (recebido − pago)', $r->resultado],
            ['Entradas conciliadas nas contas', $r->entradas_contas],
            ['Saídas conciliadas nas contas', $r->saidas_contas],
            ['Saldo conciliado no fim', $r->saldo_final],
            ['A receber (com vencidos)', $r->a_receber],
            ['  dos quais vencidos', $r->vencidos_receber],
            ['A pagar (com vencidos)', $r->a_pagar],
            ['  dos quais vencidos', $r->vencidos_pagar],
            ['Previsão de saldo (saldo no fim + a receber − a pagar)', $r->previsao_saldo],
        ];
        $contas = array_map(fn($c) => [$c->nome, $c->tipo_nome, $c->codigo, $c->saldo_anterior, $c->entradas, $c->saidas, $c->saldo], $d->contas);
        $lista = fn($bloco) => array_map(fn($l) => [$l->atrasado ? 'Vencido' : 'No período', $l->origem, $l->documento, $l->pessoa, $l->detalhe,
            self::data($l->vencimento), self::data($l->data), $l->valor], $d->{$bloco}->linhas);
        $planos = fn($lista, $tipo) => array_map(fn($p) => [$tipo, $p->nome, $p->valor], $lista);

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'dashboard-financeiro-' . date('Ymd-Hi');
        $cabLista = ['Situação', 'Origem', 'Documento', 'Cliente / fornecedor', 'Plano / detalhe', 'Vencimento', 'Previsão', 'Valor'];

        if ($formato === 'xlsx') {
            return $exportacao->xlsxAbas($arquivo, 'Dashboard Financeiro', [
                'Resumo' => ['linhas' => array_merge([['Indicador', 'Valor']], $resumo)],
                'Contas' => ['linhas' => array_merge([['Conta', 'Tipo', 'Código', 'Saldo anterior', 'Entradas', 'Saídas', 'Saldo final']], $contas)],
                'A receber' => ['linhas' => array_merge([$cabLista], $lista('a_receber')), 'texto' => [3]],
                'A pagar' => ['linhas' => array_merge([$cabLista], $lista('a_pagar')), 'texto' => [3]],
                'Planos financeiros' => ['linhas' => array_merge([['Tipo', 'Plano financeiro', 'Valor']], $planos($d->planos_recebidos, 'Recebido'), $planos($d->planos_pagos, 'Pago'))],
            ], $filtros);
        }

        // CSV e PDF: um bloco por linha
        $linhas = [];
        foreach ($resumo as $x) {
            $linhas[] = ['Resumo', $x[0], '', '', $x[1]];
        }
        foreach ($d->contas as $c) {
            $linhas[] = ['Contas', $c->nome, 'Anterior ' . self::moeda($c->saldo_anterior), 'Entradas ' . self::moeda($c->entradas) . ' · Saídas ' . self::moeda($c->saidas), $c->saldo];
        }
        foreach (['a_receber' => 'A receber', 'a_pagar' => 'A pagar'] as $bloco => $nome) {
            foreach ($d->{$bloco}->linhas as $l) {
                $linhas[] = [$nome . ($l->atrasado ? ' (vencido)' : ''), trim($l->pessoa . ($l->documento !== '' ? ' · ' . $l->documento : '')), $l->origem, self::data($l->data), $l->valor];
            }
        }
        foreach ([['planos_recebidos', 'Recebido por plano'], ['planos_pagos', 'Pago por plano']] as [$campo, $nome]) {
            foreach ($d->{$campo} as $p) {
                $linhas[] = [$nome, $p->nome, '', '', $p->valor];
            }
        }

        if ($formato === 'csv') {
            $tabela = [['Bloco', 'Descrição', 'Detalhe', 'Data / movimento', 'Valor']];
            foreach ($linhas as $l) {
                $tabela[] = [$l[0], $l[1], $l[2], $l[3], (float) $l[4]];
            }
            return $exportacao->csv($arquivo, $tabela);
        }

        $colunas = [['titulo' => 'Bloco'], ['titulo' => 'Descrição'], ['titulo' => 'Detalhe'], ['titulo' => 'Data / movimento'], ['titulo' => 'Valor', 'classe' => 'num direita']];
        $saida = array_map(fn($l) => [$l[0], $l[1], $l[2], $l[3], number_format((float) $l[4], 2, ',', '.')], array_slice($linhas, 0, 3000));
        return $exportacao->pdf($arquivo, 'Dashboard Financeiro', $colunas, $saida, $filtros, 'landscape');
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
