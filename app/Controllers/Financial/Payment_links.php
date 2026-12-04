<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Recebimentos > Links de pagamento (u_consultaLinkPagamento.pas do desktop, permissão 1027): links do
 * MaestriaTech Pagamentos e do PIX Sicredi gerados pelo contas a receber ou por orçamento/pedido, com a situação, a liquidação,
 * o QR code, o envio ao cliente, a atualização da situação com a efetivação do pagamento e a exclusão. Os dados e as
 * regras ficam na API /link_pagamento.
 */
class Payment_links extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Financeiro > Recebimentos > 1027 - Links de pagamento
    private const PERMISSAO_CONSULTAR = '1027.01';
    private const PERMISSAO_RELATORIOS = '1027.05';
    private const LIMITE_PDF = 500;

    public const SITUACOES = ['WAITING' => 'Aguardando', 'SUCCESS' => 'Pagos', 'CANCELED' => 'Cancelados'];
    private const ORDENACOES = ['criado_em', 'status', 'tipo', 'origem', 'cliente', 'nome_link', 'titulo', 'documento', 'orcamento', 'valor_link',
        'valor_cobrado', 'titulo_valor', 'orcamento_valor', 'metodo', 'parcelas', 'liquidacao', 'codigo'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Links de pagamento',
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
        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('financial/payment_links'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/payment_links') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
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
            '/plugins/select2/js/i18n/pt-BR.js',
            // QR code do link (gerado no navegador)
            'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js'
        );
        $this->scripts_m[] = '/dist/js/financial/payment_links/index.js';
        $this->context['situacoes'] = self::SITUACOES;
        // Vindo do Log de usuário: abre a prévia do link
        $this->context['link'] = (int) $this->request->getGet('link');
        return $this->tela('financial/payment_links/index');
    }

    /** Filtros da listagem lidos do GET (os mesmos nomes da API), só com valores válidos. */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        return array_filter([
            'situacao' => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            'texto' => $g('texto'),
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'tipo' => in_array($g('tipo'), ['pix', 'gateway'], true) ? $g('tipo') : '',
            'origem' => in_array($g('origem'), ['RECEBER', 'ORCAMENTO'], true) ? $g('origem') : '',
            'liquidacao' => preg_match('/^[a-z_]+$/', $g('liquidacao')) ? $g('liquidacao') : '',
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta os links com os filtros, o filtro avançado e a ordem da grid.
     * GET financial/payment_links/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&avancado_texto=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'criado_em';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = $this->filtros();
        $resposta = $this->curl->request('GET', 'link_pagamento/', ['http_errors' => false, 'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
            'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ])]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo dos links de pagamento agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'links-pagamento-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $g('avancado_texto'));
        $referencia = fn($r) => $r->origem === 'ORCAMENTO'
            ? 'Orçamento ' . ($r->orcamento_id ?: '')
            : trim(($r->titulo_documento ?? '') . ($r->ct_receb_id ? ' (título ' . $r->ct_receb_id . ')' : ''));

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . number_format(self::LIMITE_PDF, 0, ',', '.') . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' links (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Data', 'largura' => '11%'], ['titulo' => 'Situação', 'largura' => '14%'], ['titulo' => 'Cliente', 'largura' => '27%'],
                ['titulo' => 'Título / orçamento', 'largura' => '18%'], ['titulo' => 'Tipo / método', 'largura' => '16%'], ['titulo' => 'Valor cobrado', 'largura' => '14%', 'classe' => 'num'],
            ];
            $total = 0.0;
            $linhas = array_map(function ($r) use (&$total, $referencia) {
                $total += (float) ($r->valor_cobrado ?? 0);
                return [
                    self::dataHora($r->criado_em ?? null), ['texto' => $r->situacao, 'sub' => (string) ($r->liquidacao_descricao ?? '')],
                    ['texto' => (string) ($r->cliente_nome ?: '—'), 'sub' => (string) ($r->nome_link ?? '')], $referencia($r),
                    ['texto' => (string) $r->tipo, 'sub' => (string) ($r->metodo_descricao ?? '')], $r->valor_cobrado === null ? '' : self::moeda($r->valor_cobrado),
                ];
            }, $dados->data);
            $linhas[] = ['', '', ['texto' => 'Total', 'sub' => count($dados->data) . ' link(s)'], '', '', self::moeda($total)];
            return $exportacao->pdf($arquivo, 'Links de pagamento', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('links_pagamento', explode(',', $colunas), $dados->data, $colunasTexto, [
                'data_hora' => fn($c) => [[$c->rotulo, fn($r) => self::dataHora($r->criado_em ?? null), false]],
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->situacao, false]],
                'liquidacao' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->liquidacao_descricao ?? ''), false]],
                'cliente' => fn($c) => [['Cód. cliente', fn($r) => (int) ($r->cliente ?? 0), false], [$c->rotulo, fn($r) => (string) ($r->cliente_nome ?? ''), false]],
                'referencia' => fn($c) => [[$c->rotulo, $referencia, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Links de pagamento', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        // Colunas da grid do desktop
        $linhas = [['Data', 'Situação', 'Liquidação', 'Tipo', 'Origem', 'Cliente', 'Descrição', 'Cód. título', 'Documento', 'Orçamento', 'Valor do link',
            'Valor do título', 'Valor do orçamento', 'Valor cobrado', 'Método', 'Parcelas']];
        foreach ($dados->data as $r) {
            $linhas[] = [self::dataHora($r->criado_em ?? null), $r->situacao, (string) ($r->liquidacao_descricao ?? ''), $r->tipo, $r->origem === 'ORCAMENTO' ? 'Orçamento' : 'Contas a receber',
                (string) $r->cliente_nome, (string) $r->nome_link, $r->ct_receb_id ?: '', (string) $r->titulo_documento, $r->orcamento_id ?: '',
                $r->valor_link === null ? '' : (float) $r->valor_link, $r->titulo_valor === null ? '' : (float) $r->titulo_valor,
                $r->orcamento_valor === null ? '' : (float) $r->orcamento_valor, $r->valor_cobrado === null ? '' : (float) $r->valor_cobrado,
                (string) $r->metodo_descricao, (int) $r->parcelas];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Links de pagamento', $linhas, $descricao, ['I'], 'C2');
    }

    private function descreverFiltros(array $f, string $avancadoTexto): string
    {
        $partes = ['Situação: ' . (isset($f['situacao']) ? self::SITUACOES[$f['situacao']] : 'todas')];
        if (isset($f['data_inicial']) || isset($f['data_final'])) {
            $partes[] = 'Criados de ' . (isset($f['data_inicial']) ? self::data($f['data_inicial']) : 'início') . ' a ' . (isset($f['data_final']) ? self::data($f['data_final']) : 'hoje');
        }
        if (isset($f['tipo'])) $partes[] = 'Tipo: ' . ($f['tipo'] === 'pix' ? 'PIX Sicredi' : 'Link de pagamento');
        if (isset($f['origem'])) $partes[] = 'Origem: ' . ($f['origem'] === 'ORCAMENTO' ? 'Orçamento/pedido' : 'Contas a receber');
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }

    public static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    public static function dataHora($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y H:i', strtotime((string) $data)) : '';
    }

    public static function moeda($valor): string
    {
        return number_format((float) $valor, 2, ',', '.');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
