<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Regras Comissão Marketplace (TFrmConsultaRegraComissaoMarketplace e TFrmCadastroRegraComissaoMarketplace do
 * desktop, permissão 695): o % de comissão do marketplace por produto ou frete, com validade e aplicação por empresa,
 * região, vendedor/canal, forma de pagamento e produtos. Os dados e as regras ficam na API /regra_comissao_marketplace.
 * Não é a "Regras de comissão" (360), que é outra tela.
 */
class Marketplace_commission_rules extends BaseController
{
    protected $context = [];
    protected $styles = ['/plugins/toastr/toastr.min.css'];
    protected $scripts = ['/plugins/toastr/toastr.min.js'];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > 695 - Regras Comissão Marketplace
    private const PERMISSAO_ACESSAR = '695.01';
    private const PERMISSAO_NOVO = '695.02';
    private const PERMISSAO_ALTERAR = '695.03';
    private const ORDENACOES = ['prioridade', 'id', 'descricao', 'perc_comissao', 'data_inicio', 'data_fim', 'tipo_regra'];
    private const LIMITE_PDF = 500;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Regras de Comissão Marketplace',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::PERMISSAO_ACESSAR && has_permission(self::PERMISSAO_ACESSAR)) {
            return redirect()->to(base_url('general/marketplace_commission_rules'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/marketplace_commission_rules') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ACESSAR)) {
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
        $this->scripts_m[] = '/dist/js/general/marketplace_commission_rules/index.js';
        return $this->tela('general/marketplace_commission_rules/index');
    }

    /** Nova (?copiar= parte de outra regra). */
    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->context['copiar'] = (int) $this->request->getGet('copiar');
        return $this->formulario('create');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->context['id'] = (int) $id;
        return $this->formulario('edit');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ACESSAR)) {
            return $negado;
        }
        $this->context['id'] = (int) $id;
        return $this->formulario('view');
    }

    /**
     * Regras com os filtros e a ordem da grid.
     * GET general/marketplace_commission_rules/exportar/{csv|xlsx|pdf}?texto=&tipo_regra=&situacao=&aplic_produto=&ordem=&direcao=&descricao_filtros=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_ACESSAR)) {
            return $negado;
        }
        $g = fn($c) => mb_substr(trim((string) $this->request->getGet($c)), 0, 600);
        // Filtro avançado (JSON): sem o corte dos demais campos
        $avancado = trim((string) $this->request->getGet('avancado'));
        $query = ['offset' => 0, 'limit' => -1];
        if ($avancado !== '') {
            $query['avancado'] = $avancado;
        }
        foreach (['texto', 'tipo_regra', 'situacao', 'aplic_produto'] as $c) {
            if ($g($c) !== '') {
                $query[$c] = $g($c);
            }
        }
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'id';
        $query['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $g('direcao') === 'asc' ? 'asc' : 'desc']]);

        $resposta = $this->curl->request('GET', 'regra_comissao_marketplace', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $status = in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502;
            return $this->response->setStatusCode($status)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.')) . ' Volte e tente de novo.');
        }

        $descricao = $g('descricao_filtros') !== '' ? $g('descricao_filtros') : 'Todas as regras';
        if ($avancado !== '') {
            $descricao .= ' · Filtro avançado: ' . ($g('avancado_texto') !== '' ? mb_strimwidth($g('avancado_texto'), 0, 400, '…') : 'aplicado');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'regras-comissao-marketplace-' . date('Ymd-Hi');
        $aplic = fn($r, $c) => (string) ($r->aplicacao->{$c}->texto ?? '');
        $outras = fn($r) => implode('; ', array_filter(array_map(
            fn($c, $rotulo) => ($r->aplicacao->{$c}->tipo ?? 'G') !== 'G' ? $rotulo . ': ' . $aplic($r, $c) : '',
            ['empresas', 'regioes', 'formas_pagamento'], ['Empresas', 'Regiões', 'Formas de pagamento']
        )));

        if ($formato === 'pdf') {
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com as primeiras ' . self::LIMITE_PDF . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' (use a planilha para todas)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '5%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => '22%'], ['titulo' => 'Tipo', 'largura' => '7%'],
                ['titulo' => 'Comissão', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Validade', 'largura' => '14%'],
                ['titulo' => 'Produtos', 'largura' => '14%'], ['titulo' => 'Vendedores/canais', 'largura' => '12%'], ['titulo' => 'Outras aplicações', 'largura' => '18%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->id, ['texto' => (string) $r->descricao, 'sub' => $r->situacao_nome . ' · prioridade ' . $r->prioridade . ' (' . $r->prioridade_nome . ')'],
                $r->tipo_regra_nome, self::comissao($r), self::data($r->data_inicio) . ' a ' . self::data($r->data_fim),
                $aplic($r, 'produtos'), $aplic($r, 'vendedores'), $outras($r) ?: 'Demais aplicações gerais',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Regras de Comissão Marketplace', $colunas, $linhas, $descricao, 'landscape');
        }

        $linhas = [['Código', 'Descrição', 'Tipo', 'Situação', 'Prioridade', 'Comissão (%)', 'Frete por conta', 'Rateio frete (%)', 'Coparticipação desconto (%)',
            'Validade inicial', 'Validade final', 'Considera cancelamento', 'Base no frete', 'Aplicação conjunta', 'Produtos', 'Vendedores/canais', 'Empresas',
            'Regiões', 'Formas de pagamento', 'Cadastro']];
        $sn = fn($v) => $v ? 'Sim' : 'Não';
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, (string) $r->descricao, $r->tipo_regra_nome, $r->situacao_nome, $r->prioridade . ' - ' . $r->prioridade_nome, (float) $r->perc_comissao,
                $r->tipo_regra === 'FRETE' ? $r->frete_por_conta_nome : '', $r->tipo_regra === 'FRETE' && $r->frete_por_conta === 'R' ? (float) $r->perc_rateio_frete : '',
                (float) $r->coparticipacao_desconto, self::data($r->data_inicio), self::data($r->data_fim), $sn($r->considerar_cancelamento), $sn($r->considerar_base_frete),
                $sn($r->permitir_aplicacao_conjunta), $aplic($r, 'produtos'), $aplic($r, 'vendedores'), $aplic($r, 'empresas'), $aplic($r, 'regioes'),
                $aplic($r, 'formas_pagamento'), self::data($r->data_cadastro)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Regras comissão marketplace', $linhas, $descricao, ['B'], 'C2');
    }

    private static function data(?string $iso): string
    {
        return $iso ? date('d/m/Y', strtotime($iso)) : '';
    }

    private static function comissao($r): string
    {
        if ($r->tipo_regra === 'FRETE' && $r->frete_por_conta === 'E') {
            return 'Frete da empresa';
        }
        if ($r->tipo_regra === 'FRETE' && $r->frete_por_conta === 'R') {
            return 'Rateio ' . number_format((float) $r->perc_rateio_frete, 2, ',', '.') . '%';
        }
        return number_format((float) $r->perc_comissao, 2, ',', '.') . '%';
    }

    private function formulario(string $modo)
    {
        $this->scripts_m[] = '/dist/js/general/marketplace_commission_rules/' . $modo . '.js';
        return $this->tela('general/marketplace_commission_rules/form');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
