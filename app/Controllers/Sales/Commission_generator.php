<?php

namespace App\Controllers\Sales;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Comissões > Gerador de comissões (desktop VENDAS/GeradorComissao.pas; levantamento e decisões em
 * api/docs/comissoes/levantamento_motor.md). Lista os faturamentos do período que geram comissão, simula o cálculo
 * (atual × novo por faturamento e vendedor) e grava pelo motor da API (/comissao_gerador). A tela chama a API direto
 * pelo navegador; aqui ficam só a página e a exportação.
 *
 * Permissão 344 - Gerador de comissões: .01 Acessar (consultar, simular, gerar e exportar). A API confere de novo em
 * cada chamada e só mostra as empresas liberadas ao usuário.
 */
class Commission_generator extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '344.01';
    private const ORDENACOES = ['faturamento', 'saida', 'emissao', 'cliente', 'empresa', 'total_nf', 'comissao'];
    private const ORDENACOES_PEDIDO = ['pedido', 'baixa', 'cliente', 'empresa', 'total', 'comissao'];
    public const COMISSOES = ['com' => 'Com comissão', 'sem' => 'Sem comissão', 'paga' => 'Com comissão paga', 'sem_paga' => 'Sem comissão paga'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Gerador de comissões',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'sales/commission_generator') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/sales/commission_generator/index.js';
        $this->context += [
            'comissoes' => self::COMISSOES,
            'hoje' => date('Y-m-d'),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m,
        ];
        return view('sales/commission_generator/index', $this->context);
    }

    /** Parâmetros da API a partir da querystring da tela (os mesmos da grid). */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        return array_filter([
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'vendedor' => preg_match('/^[\w-]+$/', $g('vendedor')) ? $g('vendedor') : '',
            'filial' => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'comissao' => array_key_exists($g('comissao'), self::COMISSOES) ? $g('comissao') : '',
            'texto' => mb_substr($g('texto'), 0, 80),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta os faturamentos (ou, com modo=pedidos, os pedidos) dos filtros e da ordem da grid (todos, não só a página).
     * GET sales/commission_generator/exportar/{csv|xlsx|pdf}?<filtros>&modo=&ordem=&direcao=&vendedor_nome=&filial_nome=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $porPedido = $g('modo') === 'pedidos';
        $filtros = $this->filtros();
        $ordens = $porPedido ? self::ORDENACOES_PEDIDO : self::ORDENACOES;
        $ordem = in_array($g('ordem'), $ordens, true) ? $g('ordem') : ($porPedido ? 'baixa' : 'saida');
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', $porPedido ? 'comissao_gerador/pedidos' : 'comissao_gerador/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge($filtros, ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dados->message ?? 'Não foi possível exportar.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação do gerador de comissões agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'gerador-comissoes-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $porPedido, !empty($dados->parametros->sobre_pedido));
        $dataBr = fn($v) => !empty($v) && substr((string) $v, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
        if ($porPedido) {
            return $this->exportarPedidos($formato, $dados, $exportacao, $arquivo, $descricaoFiltros, $dataBr);
        }
        $titulo = 'Faturamentos para gerar comissões';
        $faturamento = fn($r) => trim(($r->serie ?? '') . ' ' . ($r->numero_nf ?? ''));
        $situacao = fn($r) => self::situacao($r);

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Faturamento', 'largura' => '14%'], ['titulo' => 'Saída', 'largura' => '8%'], ['titulo' => 'Cliente', 'largura' => '26%'],
                ['titulo' => 'Vendedores', 'largura' => '18%'], ['titulo' => 'Total da nota', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Comissão gravada', 'largura' => '11%', 'classe' => 'num'], ['titulo' => 'Situação', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($r) => [
                $faturamento($r) . (trim((string) ($r->empresa ?? '')) !== '' ? ' · ' . $r->empresa : ''), $dataBr($r->saida ?? ''),
                trim(($r->cliente ?? '') . ' - ' . ($r->cliente_nome ?? ''), ' -'), $r->vendedores ?? '',
                self::moeda($r->total_nf ?? 0), self::moeda($r->comissao ?? 0), $situacao($r),
            ], $dados->data);
            $t = $dados->totais ?? null;
            $totais = $t ? ' · Totais: notas R$ ' . self::moeda($t->total_nf ?? 0) . ', comissão gravada R$ ' . self::moeda($t->comissao ?? 0)
                . ', paga R$ ' . self::moeda($t->paga ?? 0) : '';
            return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $descricaoFiltros . $totais, 'landscape', ['total' => count($dados->data)]);
        }

        $linhas = [['Empresa', 'Série', 'Faturamento', 'Emissão', 'Saída', 'Transação', 'Devolução', 'Cliente', 'Nome do cliente', 'Vendedores',
            'Total da nota', 'Total de produtos', 'Total de serviços', 'Comissão gravada', 'Comissões', 'Pagas', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->empresa ?? '', $r->serie ?? '', (int) ($r->numero_nf ?? 0), $dataBr($r->emissao ?? ''), $dataBr($r->saida ?? ''), $r->transacao ?? '',
                !empty($r->devolucao) ? 'Sim' : 'Não', (int) ($r->cliente ?? 0), $r->cliente_nome ?? '', $r->vendedores ?? '',
                (float) ($r->total_nf ?? 0), (float) ($r->total_produtos ?? 0), (float) ($r->total_servicos ?? 0), (float) ($r->comissao ?? 0),
                (int) ($r->comissoes ?? 0), (int) ($r->pagas ?? 0), $situacao($r),
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricaoFiltros, [1], 'D2');
    }

    /** Exportação do modo Pedidos (comissão calculada sobre o pedido): GET /comissao_gerador/pedidos. */
    private function exportarPedidos(string $formato, $dados, Exportacao $exportacao, string $arquivo, string $descricaoFiltros, callable $dataBr)
    {
        $titulo = 'Pedidos para gerar comissões';
        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Pedido', 'largura' => '12%'], ['titulo' => 'Baixa', 'largura' => '8%'], ['titulo' => 'Cliente', 'largura' => '22%'],
                ['titulo' => 'Vendedores', 'largura' => '15%'], ['titulo' => 'Notas', 'largura' => '12%'],
                ['titulo' => 'Comissão dos itens', 'largura' => '10%', 'classe' => 'num'], ['titulo' => 'Comissão a pagar', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '11%'],
            ];
            $linhas = array_map(fn($r) => [
                ($r->pedido ?? '') . (trim((string) ($r->empresa ?? '')) !== '' ? ' · ' . $r->empresa : ''), $dataBr($r->baixa ?? ''),
                trim(($r->cliente ?? '') . ' - ' . ($r->cliente_nome ?? ''), ' -'), $r->vendedores ?? '', $r->notas ?? '',
                self::moeda($r->comissao ?? 0), self::moeda($r->comissao_notas ?? 0), self::situacao($r),
            ], $dados->data);
            $t = $dados->totais ?? null;
            $totais = $t ? ' · Totais: pedidos R$ ' . self::moeda($t->total ?? 0) . ', comissão dos itens R$ ' . self::moeda($t->comissao ?? 0)
                . ', a pagar R$ ' . self::moeda($t->comissao_notas ?? 0) : '';
            return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $descricaoFiltros . $totais, 'landscape', ['total' => count($dados->data)]);
        }

        $linhas = [['Empresa', 'Pedido', 'Situação do pedido', 'Baixa', 'Cliente', 'Nome do cliente', 'Vendedores', 'Notas',
            'Total do pedido', 'Comissão dos itens', 'Comissão a pagar', 'Pagas', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->empresa ?? '', (int) ($r->pedido ?? 0), $r->situacao_texto ?? '', $dataBr($r->baixa ?? ''), (int) ($r->cliente ?? 0),
                $r->cliente_nome ?? '', $r->vendedores ?? '', $r->notas ?? '', (float) ($r->total ?? 0), (float) ($r->comissao ?? 0),
                (float) ($r->comissao_notas ?? 0), (int) ($r->pagas ?? 0), self::situacao($r),
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricaoFiltros, [1], 'D2');
    }

    /** Situação da nota (ou do pedido) na grid e na exportação (o mesmo texto do JS). */
    public static function situacao($r): string
    {
        if (($r->cancelada ?? 'N') === 'S') {
            return 'Cancelada';
        }
        if ((int) ($r->qtde_vendedores ?? 0) === 0) {
            return 'Sem vendedor';
        }
        if ((int) ($r->pagas ?? 0) > 0) {
            return 'Comissão paga';
        }
        if (isset($r->pedido)) {
            return (float) ($r->comissao ?? 0) != 0 ? 'Com comissão' : 'Sem comissão';
        }
        return (int) ($r->comissoes ?? 0) > 0 ? 'Com comissão' : 'Sem comissão';
    }

    private static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    private function descreverFiltros(array $f, bool $porPedido = false, bool $sobrePedido = false): string
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $dataBr = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '…';
        $partes = [($porPedido ? 'Baixa de ' : 'Saída de ') . $dataBr($f['data_inicial'] ?? '') . ' a ' . $dataBr($f['data_final'] ?? '')];
        if ($sobrePedido && !$porPedido) {
            $partes[] = 'Só faturamentos sem pedido e devoluções';
        }
        if (!empty($f['vendedor'])) {
            $partes[] = 'Vendedor: ' . ($g('vendedor_nome') !== '' ? mb_substr($g('vendedor_nome'), 0, 80) : $f['vendedor']);
        }
        if (!empty($f['filial'])) {
            $partes[] = 'Empresa: ' . ($g('filial_nome') !== '' ? mb_substr($g('filial_nome'), 0, 80) : $f['filial']);
        }
        if (!empty($f['comissao'])) {
            $partes[] = self::COMISSOES[$f['comissao']];
        }
        if (!empty($f['texto'])) {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        return implode(' · ', $partes);
    }
}
