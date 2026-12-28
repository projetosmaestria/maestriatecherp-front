<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Vendas > Notas Fiscais Qive (TFrmPesquisaNFeQive do desktop): consulta as NF-e da empresa na
 * Qive (antiga Arquivei) por período e tipo, mostra a nota já lançada no Maestria ERP e confere o que falta para faturar
 * (fornecedor e produtos). "Faturar selecionadas" abre a nota de entrada com o XML (exige também a 032.01). Os dados e as regras ficam na API
 * /notas_qive; nada é gravado.
 *
 * Permissão: 433.109 (Notas Fiscais Qive), a do menu do desktop, para tudo (consulta, DANFE, XML e exportação).
 */
class Qive_invoices extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '433.109';
    private const ORDENACOES = ['emissao', 'numero', 'emitente', 'destinatario', 'valor', 'nota_sax', 'chave'];
    private const FILTROS = ['empresa', 'de', 'ate', 'tipo', 'somente_cnpj', 'texto', 'situacao_sax'];
    private const NOTA = ['empresa', 'tipo', 'chave'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Notas Fiscais Qive',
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
        return redirect()->to($anterior && strpos($anterior, 'general/qive_invoices') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js'
        );
        $this->scripts_m[] = '/dist/js/general/qive_invoices/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('general/qive_invoices/index', $this->context);
    }

    /** Parâmetros da nota (empresa, tipo, chave) lidos da URL. */
    private function nota(): array
    {
        $q = [];
        foreach (self::NOTA as $campo) {
            $q[$campo] = trim((string) $this->request->getGet($campo));
        }
        return $q;
    }

    /** Resposta de erro da API em texto simples (aberta numa aba nova). */
    private function erroApi($resposta)
    {
        $dados = json_decode((string) $resposta->getBody());
        $status = in_array($resposta->getStatusCode(), [403, 404, 409, 422, 502, 503], true) ? $resposta->getStatusCode() : 502;
        return $this->response->setStatusCode($status)->setContentType('text/plain; charset=utf-8')
            ->setBody(strip_tags(str_replace('<br>', "\n", $dados->message ?? 'Não foi possível falar com a Qive agora. Tente novamente.')));
    }

    /** DANFE da nota em PDF (abre numa aba nova). GET general/qive_invoices/danfe?empresa=&tipo=&chave= */
    public function danfe()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'notas_qive/danfe', ['http_errors' => false, 'query' => $this->nota(), 'timeout' => 120]);
        if ($resposta->getStatusCode() !== 200) {
            return $this->erroApi($resposta);
        }
        $chave = preg_replace('/\D/', '', $this->nota()['chave']);
        return $this->response->setHeader('Content-Type', 'application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="danfe-' . $chave . '.pdf"')
            ->setBody($resposta->getBody());
    }

    /** XML da nota para baixar. GET general/qive_invoices/xml?empresa=&tipo=&chave= */
    public function xml()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'notas_qive/xml', ['http_errors' => false, 'query' => $this->nota(), 'timeout' => 120]);
        if ($resposta->getStatusCode() !== 200) {
            return $this->erroApi($resposta);
        }
        $chave = preg_replace('/\D/', '', $this->nota()['chave']);
        return $this->response->setHeader('Content-Type', 'application/xml; charset=utf-8')
            ->setHeader('Content-Disposition', 'attachment; filename="' . $chave . '-nfe.xml"')
            ->setBody($resposta->getBody());
    }

    /**
     * Exporta a lista com os filtros da tela (a consulta guardada na API; não chama a Qive de novo se ainda valer).
     * GET general/qive_invoices/exportar/{csv|xlsx|pdf}?<filtros>&ordem=&direcao=&descricao_filtros=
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
        $query = ['offset' => 0, 'limit' => -1];
        foreach (self::FILTROS as $campo) {
            if ($g($campo) !== '') $query[$campo] = $g($campo);
        }
        if (in_array($g('ordem'), self::ORDENACOES, true)) {
            $query['ordem'] = json_encode([['campo' => $g('ordem'), 'ordem' => $g('direcao') === 'asc' ? 'asc' : 'desc']]);
        }
        $resposta = $this->curl->request('GET', 'notas_qive/', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $mensagem = strip_tags($dados->message ?? 'Não foi possível gerar a exportação agora.');
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 409, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'notas-qive-' . date('Ymd-Hi');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Emissão', 'largura' => '8%'], ['titulo' => 'Número', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Emitente', 'largura' => '27%'],
                ['titulo' => 'Destinatário', 'largura' => '24%'], ['titulo' => 'Valor', 'largura' => '11%', 'classe' => 'num'], ['titulo' => 'Nota fiscal Maestria ERP', 'largura' => '12%'],
                ['titulo' => 'Fornecedor no Maestria ERP', 'largura' => '11%']];
            $linhas = array_map(fn($r) => [$data($r->emissao), $r->numero, $r->emitente . ' (' . $r->emitente_doc . ')', $r->destinatario . ' (' . $r->destinatario_doc . ')',
                $moeda($r->valor), $r->nota_sax ?: '—', $r->fornecedor ? (string) $r->fornecedor : 'Não cadastrado'], array_slice($dados->data, 0, 2000));
            return $exportacao->pdf($arquivo, 'Notas Fiscais Qive', $colunas, $linhas, $descricao . ' · Total: ' . $moeda($dados->total_valor ?? 0), 'landscape');
        }
        $linhas = [['Chave de acesso', 'Emissão', 'Série', 'Número', 'Natureza da operação', 'Emitente', 'CNPJ/CPF do emitente', 'Destinatário', 'CNPJ/CPF do destinatário',
            'Valor', 'Itens', 'Nota fiscal Maestria ERP', 'Fornecedor no Maestria ERP']];
        foreach ($dados->data as $r) {
            $linhas[] = [(string) $r->chave, $data($r->emissao), $r->serie, $r->numero, (string) $r->natureza, (string) $r->emitente, (string) $r->emitente_doc,
                (string) $r->destinatario, (string) $r->destinatario_doc, (float) $r->valor, (int) $r->itens, (string) $r->nota_sax, (string) $r->texto_fornecedor];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Notas Qive', $linhas, $descricao, [], 'B2');
    }
}
