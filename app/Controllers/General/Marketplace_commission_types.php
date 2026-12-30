<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Tipos de Lançamento de Comissão Marketplace (TFrmConsultaTipoLancaComissaoMarketplace e
 * TFrmCadastroTipoLancaComissaoMarketplace do desktop): lista, prévia, cadastro em modal e exportação. Os dados, as
 * regras e as permissões (697) ficam na API /tipo_lancamento_comissao.
 */
class Marketplace_commission_types extends BaseController
{
    protected $curl;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        return view('general/marketplace_commission_types/index', [
            'pagetitle' => 'Tipos de Lançamento de Comissão Marketplace',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css', '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css', '/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css'],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
                '/plugins/select2/js/select2.full.min.js',
                '/plugins/select2/js/i18n/pt-BR.js',
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/general/marketplace_commission_types/index.js'],
        ]);
    }

    /** Lista com os filtros da tela. GET general/marketplace_commission_types/exportar/{csv|xlsx|pdf}?texto=&ativo=&forma_lancamento=&layout= */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $g = fn($c) => mb_substr(trim((string) $this->request->getGet($c)), 0, 600);
        // Filtro avançado (JSON): sem o corte dos demais campos
        $avancado = trim((string) $this->request->getGet('avancado'));
        $query = ['offset' => 0, 'limit' => -1, 'texto' => $g('texto'), 'ativo' => $g('ativo'), 'forma_lancamento' => $g('forma_lancamento'), 'layout' => $g('layout')];
        if ($avancado !== '') {
            $query['avancado'] = $avancado;
        }
        if ($g('ordem') !== '') {
            $query['ordem'] = json_encode([['campo' => $g('ordem'), 'ordem' => $g('direcao') === 'asc' ? 'asc' : 'desc']]);
        }
        $resposta = $this->curl->request('GET', 'tipo_lancamento_comissao', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $status = $resposta->getStatusCode() === 403 ? 403 : 502;
            return $this->response->setStatusCode($status)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.')) . ' Volte e tente de novo.');
        }
        $cadastro = fn($r, $c) => $r->{$c} ? $r->{$c} . ' - ' . $r->{$c . '_nome'} : '';
        $descricao = $g('descricao_filtros') !== '' ? $g('descricao_filtros') : 'Todos os tipos';
        if ($avancado !== '') {
            $descricao .= ' · Filtro avançado: ' . ($g('avancado_texto') !== '' ? mb_strimwidth($g('avancado_texto'), 0, 400, '…') : 'aplicado');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'tipos-lancamento-comissao-marketplace-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Código', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => '22%'], ['titulo' => 'API de integração', 'largura' => '12%'],
                ['titulo' => 'Forma', 'largura' => '12%'], ['titulo' => 'Conciliação', 'largura' => '11%'], ['titulo' => 'Comissão', 'largura' => '11%'], ['titulo' => 'D/C', 'largura' => '6%'],
                ['titulo' => 'Plano financeiro', 'largura' => '14%'], ['titulo' => 'Ativo', 'largura' => '6%']];
            $linhas = array_map(fn($r) => [$r->id, $r->descricao, $r->layout_nome, $r->forma_lancamento_nome, $r->tipo_conciliacao_nome, $r->tipo_comissao_nome, $r->tipo_valor_nome,
                $cadastro($r, 'plano_financeiro'), $r->ativo ? 'Sim' : 'Não'], $dados->data);
            return $exportacao->pdf($arquivo, 'Tipos de Lançamento de Comissão Marketplace', $colunas, $linhas, $descricao, 'landscape');
        }
        $linhas = [['Código', 'Descrição', 'Ativo', 'API de integração', 'Forma de lançamento', 'Tipo de conciliação', 'Tipo de comissão', 'Débito/crédito', 'Fornecedor',
            'Plano financeiro', 'Centro de custo', 'Tipo de pagamento', 'Conta', 'Cadastro']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, $r->descricao, $r->ativo ? 'Sim' : 'Não', $r->layout_nome, $r->forma_lancamento_nome, $r->tipo_conciliacao_nome, $r->tipo_comissao_nome,
                $r->tipo_valor_nome, $cadastro($r, 'fornecedor'), $cadastro($r, 'plano_financeiro'), $cadastro($r, 'centro_custo'), $cadastro($r, 'tipo_pagamento'),
                $cadastro($r, 'conta'), $r->data_cadastro ? date('d/m/Y', strtotime($r->data_cadastro)) : ''];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Tipos de lançamento', $linhas, $descricao, [], 'C2');
    }
}
