<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Vendas > Conhecimentos de Transporte Qive (TFrmPesquisaCTeQive do desktop): consulta os CT-e
 * da empresa na Qive por período e tipo (tomador ou não tomador), com o faturamento já lançado no Maestria ERP, a prévia com a
 * conferência do faturamento e o XML. Os dados e as regras ficam na API /cte_qive; "Faturar selecionados" lança o
 * frete de um ou vários, como em Documentos fiscais recebidos (exige também a 032.01).
 *
 * Permissão: 433.115 (Conhecimentos de Transporte Qive), a do menu do desktop, para tudo (consulta, XML e exportação).
 */
class Qive_transport_documents extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '433.115';
    private const ROTA = 'general/qive_transport_documents';
    private const ORDENACOES = ['emissao', 'numero', 'emitente', 'remetente', 'destinatario', 'tomador', 'valor', 'nota_sax', 'chave'];
    private const CONSULTA = ['empresa', 'de', 'ate', 'tipo', 'somente_cnpj'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Conhecimentos de Transporte Qive',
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
        return redirect()->to($anterior && strpos($anterior, self::ROTA) === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/qive_transport_documents/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('general/qive_transport_documents/index', $this->context);
    }

    /** Valores da URL (só os campos pedidos, sem os vazios). */
    private function lerGet(array $campos): array
    {
        $q = [];
        foreach ($campos as $campo) {
            $valor = trim((string) $this->request->getGet($campo));
            if ($valor !== '') {
                $q[$campo] = $valor;
            }
        }
        return $q;
    }

    /** Resposta de erro da API em texto simples. */
    private function erroApi($resposta)
    {
        $dados = json_decode((string) $resposta->getBody());
        $status = in_array($resposta->getStatusCode(), [403, 404, 409, 422, 502, 503], true) ? $resposta->getStatusCode() : 502;
        return $this->response->setStatusCode($status)->setContentType('text/plain; charset=utf-8')
            ->setBody(strip_tags(str_replace('<br>', "\n", $dados->message ?? 'Não foi possível falar com a Qive agora. Tente novamente.')));
    }

    /** XML do CT-e para baixar. GET general/qive_transport_documents/xml?<consulta>&chave= */
    public function xml()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $query = $this->lerGet(array_merge(self::CONSULTA, ['chave']));
        $resposta = $this->curl->request('GET', 'cte_qive/xml', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        if ($resposta->getStatusCode() !== 200) {
            return $this->erroApi($resposta);
        }
        $chave = preg_replace('/\D/', '', $query['chave'] ?? '');
        return $this->response->setHeader('Content-Type', 'application/xml; charset=utf-8')
            ->setHeader('Content-Disposition', 'attachment; filename="' . ($chave ?: 'cte') . '-cte.xml"')
            ->setBody($resposta->getBody());
    }

    /**
     * Exporta a lista com os filtros da tela (a consulta guardada na API; não chama a Qive de novo se ainda valer).
     * GET general/qive_transport_documents/exportar/{csv|xlsx|pdf}?<consulta>&texto=&situacao_sax=&ordem=&direcao=&descricao_filtros=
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
        $query = array_merge(['offset' => 0, 'limit' => -1], $this->lerGet(array_merge(self::CONSULTA, ['texto', 'situacao_sax'])));
        if (in_array($g('ordem'), self::ORDENACOES, true)) {
            $query['ordem'] = json_encode([['campo' => $g('ordem'), 'ordem' => $g('direcao') === 'asc' ? 'asc' : 'desc']]);
        }
        $resposta = $this->curl->request('GET', 'cte_qive/', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $mensagem = strip_tags($dados->message ?? 'Não foi possível gerar a exportação agora.');
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 409, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'conhecimentos-transporte-qive-' . date('Ymd-Hi');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
        $pessoa = fn($nome, $doc) => trim($nome . ($doc ? ' (' . $doc . ')' : ''));
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Emissão', 'largura' => '8%'], ['titulo' => 'Número', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Emitente (transportadora)', 'largura' => '22%'],
                ['titulo' => 'Remetente', 'largura' => '19%'], ['titulo' => 'Destinatário', 'largura' => '19%'], ['titulo' => 'Valor', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Faturamento Maestria ERP', 'largura' => '14%']];
            $linhas = array_map(fn($r) => [$data($r->emissao), $r->numero, $pessoa($r->emitente, $r->emitente_doc), $pessoa($r->remetente, $r->remetente_doc),
                $pessoa($r->destinatario, $r->destinatario_doc), $moeda($r->valor), $r->nota_sax ?: '—'], array_slice($dados->data, 0, 2000));
            return $exportacao->pdf($arquivo, 'Conhecimentos de Transporte Qive', $colunas, $linhas, $descricao . ' · Total: ' . $moeda($dados->total_valor ?? 0), 'landscape');
        }
        $linhas = [['Chave de acesso', 'Emissão', 'Série', 'Número', 'CFOP', 'Natureza da operação', 'Emitente (transportadora)', 'CNPJ/CPF do emitente',
            'Remetente', 'CNPJ/CPF do remetente', 'Destinatário', 'CNPJ/CPF do destinatário', 'Tomador', 'CNPJ/CPF do tomador', 'Origem', 'Destino', 'Modal',
            'Produto predominante', 'Valor da carga', 'Valor', 'ICMS', 'Faturamento Maestria ERP']];
        foreach ($dados->data as $r) {
            $linhas[] = [(string) $r->chave, $data($r->emissao), $r->serie, $r->numero, (string) $r->cfop, (string) $r->natureza, (string) $r->emitente, (string) $r->emitente_doc,
                (string) $r->remetente, (string) $r->remetente_doc, (string) $r->destinatario, (string) $r->destinatario_doc, (string) $r->tomador, (string) $r->tomador_doc,
                (string) $r->origem, (string) $r->destino, (string) $r->modal, (string) $r->produto_predominante, (float) $r->valor_carga, (float) $r->valor,
                (float) $r->valor_icms, (string) $r->nota_sax];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'CT-e Qive', $linhas, $descricao, [1], 'B2');
    }
}
