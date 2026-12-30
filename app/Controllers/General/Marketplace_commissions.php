<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Gerenciador de Comissão Marketplace (TFrmGestaoComissaoMarketplace do desktop, permissão 696): lista das
 * comissões, prévia com os itens calculados, lançamento manual, recálculo e exportação (o Imprimir do desktop, 696.06,
 * não fazia nada). Os dados e as regras ficam na API /gestao_comissao_marketplace.
 */
class Marketplace_commissions extends BaseController
{
    protected $curl;

    private const PERMISSAO_ACESSAR = '696.01';
    private const PERMISSAO_RELATORIO = '696.06';
    /** Filtros aceitos da tela, repassados à API. */
    private const FILTROS = ['empresa', 'pedido', 'vendedor', 'tipo', 'api', 'origem', 'cadastro_de', 'cadastro_ate', 'pedido_de', 'pedido_ate', 'liberacao_de', 'liberacao_ate',
        'pagamento_de', 'pagamento_ate', 'cancelamento_de', 'cancelamento_ate'];
    private const ORDENACOES = ['cadastro', 'pedido', 'tipo', 'vendedor', 'api', 'base', 'comissao', 'liberacao', 'pagamento', 'empresa'];
    private const LIMITE_PDF = 1000;

    public function __construct()
    {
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
            return redirect()->to(base_url('general/marketplace_commissions'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/marketplace_commissions') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ACESSAR)) {
            return $negado;
        }
        return view('general/marketplace_commissions/index', [
            'pagetitle' => 'Gerenciador de Comissão Marketplace',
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
            'scripts_m' => ['/dist/js/general/marketplace_commissions/index.js'],
        ]);
    }

    private static function data(?string $v): string
    {
        return $v ? date('d/m/Y', strtotime(substr($v, 0, 10))) : '';
    }

    private static function dataHora(?string $v): string
    {
        return $v ? date('d/m/Y H:i', strtotime($v)) : '';
    }

    private static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    /** Descrição dos filtros para o cabeçalho da exportação. */
    private function descricao(array $q): string
    {
        $partes = [];
        $periodos = ['cadastro' => 'Cadastro', 'pedido' => 'Pedido cadastrado', 'liberacao' => 'Liberação', 'pagamento' => 'Pagamento', 'cancelamento' => 'Cancelamento'];
        foreach ($periodos as $k => $rotulo) {
            if ($q[$k . '_de'] !== '' || $q[$k . '_ate'] !== '') {
                $partes[] = $rotulo . ': ' . (self::data($q[$k . '_de']) ?: 'início') . ' a ' . (self::data($q[$k . '_ate']) ?: 'hoje');
            }
        }
        if ($q['empresa'] !== '') $partes[] = 'Empresa: ' . ($q['empresa'] === 'sem' ? 'sem empresa' : $q['empresa']);
        if ($q['pedido'] !== '') $partes[] = 'Pedido: ' . $q['pedido'];
        if ($q['vendedor'] !== '') $partes[] = 'Vendedor/marketplace: ' . (trim((string) $this->request->getGet('vendedor_texto')) ?: $q['vendedor']);
        foreach (['tipo' => 'Tipo', 'api' => 'Integração', 'origem' => 'Origem'] as $k => $rotulo) {
            if ($q[$k] !== '') $partes[] = $rotulo . ': ' . $q[$k];
        }
        return $partes ? implode(' · ', $partes) : 'Todas as comissões';
    }

    /**
     * Comissões com os filtros e a ordem da grid.
     * GET general/marketplace_commissions/exportar/{csv|xlsx|pdf}?filtros&ordem=&direcao= (acima de 1.000, em segundo plano)
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIO)) {
            return $negado;
        }
        $q = [];
        foreach (self::FILTROS as $f) {
            $q[$f] = mb_substr(trim((string) $this->request->getGet($f)), 0, 60);
        }
        $query = array_merge(array_filter($q, fn($v) => $v !== ''), ['offset' => 0, 'limit' => -1]);
        // Filtro avançado (JSON): sem o corte dos demais campos
        $avancado = trim((string) $this->request->getGet('avancado'));
        if ($avancado !== '') {
            $query['avancado'] = $avancado;
        }
        $ordem = (string) $this->request->getGet('ordem');
        if (in_array($ordem, self::ORDENACOES, true)) {
            $query['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc']]);
        }
        $resposta = $this->curl->request('GET', 'gestao_comissao_marketplace', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $status = in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502;
            return $this->response->setStatusCode($status)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.')) . ' Volte e tente de novo.');
        }
        $descricao = $this->descricao($q);
        if ($avancado !== '') {
            $textoAvancado = trim((string) $this->request->getGet('avancado_texto'));
            $descricao .= ' · Filtro avançado: ' . ($textoAvancado !== '' ? mb_strimwidth($textoAvancado, 0, 400, '…') : 'aplicado');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'comissoes-marketplace-' . date('Ymd-Hi');
        $pedido = fn($r) => $r->pedido . ($r->id_interna ? ' (' . $r->id_interna . ')' : '');
        if ($formato === 'pdf') {
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . self::LIMITE_PDF . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $descricao .= ' · Total da comissão: R$ ' . self::moeda($dados->totais->comissao);
            $colunas = [
                ['titulo' => 'Cadastro', 'largura' => '10%'], ['titulo' => 'Pedido', 'largura' => '12%'], ['titulo' => 'Tipo', 'largura' => '9%'],
                ['titulo' => 'Vendedor/marketplace', 'largura' => '17%'], ['titulo' => 'Integração', 'largura' => '10%'], ['titulo' => 'Parc.', 'largura' => '4%', 'classe' => 'num'],
                ['titulo' => 'Base (R$)', 'largura' => '10%', 'classe' => 'num'], ['titulo' => 'Comissão (R$)', 'largura' => '10%', 'classe' => 'num'], ['titulo' => '%', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Origem', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($r) => [
                self::dataHora($r->cadastro), $pedido($r), $r->tipo_nome, $r->vendedor . ' - ' . $r->vendedor_nome, $r->api_nome, $r->parcela,
                self::moeda($r->base), self::moeda($r->comissao), $r->percentual === null ? '' : self::moeda($r->percentual), $r->origem_nome,
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Comissões Marketplace', $colunas, $linhas, $descricao, 'landscape');
        }
        $linhas = [['ID', 'Cadastro', 'Pedido', 'Código interno', 'Empresa', 'Tipo', 'Tipo de lançamento', 'Vendedor/marketplace', 'Integração', 'Parcela', 'Base de cálculo',
            'Comissão', '% comissão', 'Liberação', 'Pagamento', 'Cancelamento', 'Origem', 'Identificado na conciliação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, self::dataHora($r->cadastro), (int) $r->pedido, (string) $r->id_interna, $r->empresa_nome, $r->tipo_nome,
                $r->tipo_lancamento ? $r->tipo_lancamento . ' - ' . $r->tipo_lancamento_nome : '', $r->vendedor . ' - ' . $r->vendedor_nome, $r->api_nome, (int) $r->parcela,
                (float) $r->base, (float) $r->comissao, $r->percentual === null ? '' : (float) $r->percentual, self::data($r->liberacao), self::data($r->pagamento),
                self::data($r->cancelamento), $r->origem_nome, $r->identificado_conciliacao ? 'Sim' : 'Não'];
        }
        // Código interno como texto (o Excel tiraria os zeros e arredondaria os números longos)
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Comissões marketplace', $linhas, $descricao, [4], 'D2');
    }
}
