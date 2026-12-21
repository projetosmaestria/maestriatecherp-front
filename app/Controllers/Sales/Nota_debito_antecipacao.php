<?php

namespace App\Controllers\Sales;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Faturamento > Notas de débito de antecipações (Reforma Tributária, chamado 52508): os
 * recebimentos antecipados de clientes que precisam da NF-e de nota de débito (finalidade 6) em até 5 dias do
 * recebimento (e até o dia 3 do mês seguinte), dispensada quando a venda é faturada em até 5 dias. Os dados e as regras
 * ficam na API /nota_debito_antecipacao (services/vendas/nota_debito_antecipacao).
 *
 * Permissão 1053 - Notas de débito de antecipações: .01 Consultar, .02 Emitir nota de débito, .03 Dispensar e
 * cancelar, .04 Relatórios. O aviso diário do sino abre esta tela com ?empresa=X&prazo=vencido|vencendo.
 */
class Nota_debito_antecipacao extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const CONSULTAR = '1053.01';
    private const RELATORIOS = '1053.04';
    private const FILTROS = ['situacao', 'filial', 'cliente', 'pedido', 'de', 'ate', 'prazo', 'texto', 'avancado'];
    private const ORDENACOES = ['id', 'cliente', 'pedido', 'data_recebimento', 'valor', 'prazo_emissao', 'situacao', 'filial', 'criado_em'];
    private const CORES = ['PENDENTE' => '#b45309', 'EMITIDA' => '#2e7d32', 'DISPENSADA' => '#546e7a', 'CANCELADA' => '#c62828'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Notas de débito de antecipações',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Sem a permissão: volta com o aviso (sem a de consultar, para fora da tela). */
    private function semPermissao(string $codigo = self::CONSULTAR)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::CONSULTAR && has_permission(self::CONSULTAR)) {
            return redirect()->to(base_url('sales/nota_debito_antecipacao'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'sales/nota_debito_antecipacao') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/sales/nota_debito_antecipacao/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('sales/nota_debito_antecipacao/index', $this->context);
    }

    /**
     * Exporta com os filtros, as colunas e a ordem da grid (todos os registros).
     * GET sales/nota_debito_antecipacao/exportar/{csv|xlsx|pdf}?<filtros>&avancado_texto=&colunas=&ordem=&direcao=&descricao_filtros=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : '';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = [];
        foreach (self::FILTROS as $campo) {
            if ($g($campo) !== '') $filtros[$campo] = $g($campo);
        }
        $consulta = array_merge($filtros, ['colunas' => $colunas, 'offset' => 0, 'limit' => -1, 'exportar' => 1]);
        if ($ordem !== '') {
            $consulta['ordem'] = $ordem;
            $consulta['direcao'] = $direcao;
        }
        $resposta = $this->curl->request('GET', 'nota_debito_antecipacao', ['http_errors' => false, 'timeout' => 300, 'query' => $consulta]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 409, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtro inválido.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das notas de débito de antecipações agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'notas-debito-antecipacoes-' . date('Ymd-Hi');
        $partes = [];
        if ($g('descricao_filtros') !== '') $partes[] = mb_strimwidth($g('descricao_filtros'), 0, 400, '…');
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = $partes ? implode(' · ', $partes) : 'Todas as antecipações';
        $moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
        $data = fn($v) => $v && substr($v, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr($v, 0, 10))) : '';
        $prazo = fn($r) => $r->situacao === 'PENDENTE' ? trim($data($r->prazo_emissao) . ($r->prazo_nome ? ' (' . $r->prazo_nome . ')' : '')) : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cliente', 'largura' => '30%'], ['titulo' => 'Pedido', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Recebimento', 'largura' => '10%'], ['titulo' => 'Valor', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Emitir até', 'largura' => '15%'], ['titulo' => 'Situação', 'largura' => '11%'], ['titulo' => 'Nota de débito', 'largura' => '15%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->cliente_nome, 'sub' => trim(($r->cliente_documento ?? '') . ' · ' . ($r->empresa_nome ?? ''), ' ·')],
                (string) $r->pedido, $data($r->data_recebimento), $moeda($r->valor), $prazo($r),
                ['texto' => (string) $r->situacao_nome, 'cor' => self::CORES[$r->situacao] ?? '#555555'],
                ['texto' => (string) ($r->nota_debito_texto ?: '—'), 'sub' => (string) ($r->motivo ?? '')],
            ], $dados->data);
            $totais = $dados->totais ?? null;
            $resumo = $descricao . ' · Total: ' . $moeda($totais->valor ?? 0) . ($totais ? ' · Pendentes: ' . (int) $totais->pendentes . ' (vencidas: ' . (int) $totais->vencidas . ')' : '');
            return $exportacao->pdf($arquivo, 'Notas de débito de antecipações', $colunasPdf, $linhas, $resumo, 'landscape');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('nota_debito_antecipacao', explode(',', $colunas), $dados->data, $colunasTexto, [
                'cliente' => fn($c) => [['Cliente', fn($r) => (string) $r->cliente_nome, false], ['Código do cliente', fn($r) => (int) $r->cliente, false]],
                'prazo' => fn($c) => [[$c->rotulo, fn($r) => $r->situacao === 'PENDENTE' ? $data($r->prazo_emissao) : '', false], ['Prazo', fn($r) => $r->situacao === 'PENDENTE' ? (string) ($r->prazo_nome ?? '') : '', false]],
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->situacao_nome, false]],
                'nota' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->{$c->dado} ?? ''), true]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Notas de débito', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Código', 'Empresa', 'Cliente', 'CPF/CNPJ', 'Pedido', 'Recebimento', 'Valor', 'Emitir até', 'Prazo', 'Situação', 'Nota de débito', 'Nota de venda', 'Motivo']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, (string) $r->empresa_nome, (string) $r->cliente_nome, (string) $r->cliente_documento, (int) $r->pedido, $data($r->data_recebimento),
                (float) $r->valor, $r->situacao === 'PENDENTE' ? $data($r->prazo_emissao) : '', $r->situacao === 'PENDENTE' ? (string) $r->prazo_nome : '', (string) $r->situacao_nome,
                (string) $r->nota_debito_texto, (string) $r->nota_venda_texto, (string) $r->motivo];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Notas de débito', $linhas, $descricao, ['D', 'K', 'L'], 'C2');
    }
}
