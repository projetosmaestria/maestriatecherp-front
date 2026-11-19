<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Vendas > Notas Fiscais de Serviço Qive (TFrmPesquisaNFSeQive do desktop): consulta as NFS-e
 * da empresa na Qive por período e tipo (tomador, emissor ou intermediador), com a prévia e o XML. Os dados e as
 * regras ficam na API /nfse_qive; nada é gravado.
 *
 * Permissão: 433.116 (Notas Fiscais de Serviço Qive), a do menu do desktop, para tudo (consulta, XML e exportação).
 */
class Qive_service_invoices extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '433.116';
    private const ROTA = 'general/qive_service_invoices';
    private const ORDENACOES = ['emissao', 'numero', 'prestador', 'tomador', 'valor', 'competencia', 'municipio'];
    private const CONSULTA = ['empresa', 'de', 'ate', 'tipo', 'somente_cnpj'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Notas Fiscais de Serviço Qive',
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
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js'
        );
        $this->scripts_m[] = '/dist/js/general/qive_service_invoices/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('general/qive_service_invoices/index', $this->context);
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

    /** XML da nota para baixar. GET general/qive_service_invoices/xml?<consulta>&id=&formato=abrasf */
    public function xml()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $query = $this->lerGet(array_merge(self::CONSULTA, ['id', 'formato']));
        $resposta = $this->curl->request('GET', 'nfse_qive/xml', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        if ($resposta->getStatusCode() !== 200) {
            return $this->erroApi($resposta);
        }
        preg_match('/filename="([\w.-]+)"/', $resposta->getHeaderLine('Content-Disposition'), $nome);
        return $this->response->setHeader('Content-Type', 'application/xml; charset=utf-8')
            ->setHeader('Content-Disposition', 'attachment; filename="' . ($nome[1] ?? 'nfse.xml') . '"')
            ->setBody($resposta->getBody());
    }

    /**
     * Exporta a lista com os filtros da tela (a consulta guardada na API; não chama a Qive de novo se ainda valer).
     * GET general/qive_service_invoices/exportar/{csv|xlsx|pdf}?<consulta>&texto=&ordem=&direcao=&descricao_filtros=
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
        $query = array_merge(['offset' => 0, 'limit' => -1], $this->lerGet(array_merge(self::CONSULTA, ['texto'])));
        if (in_array($g('ordem'), self::ORDENACOES, true)) {
            $query['ordem'] = json_encode([['campo' => $g('ordem'), 'ordem' => $g('direcao') === 'asc' ? 'asc' : 'desc']]);
        }
        $resposta = $this->curl->request('GET', 'nfse_qive/', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $mensagem = strip_tags($dados->message ?? 'Não foi possível gerar a exportação agora.');
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 409, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'notas-servico-qive-' . date('Ymd-Hi');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
        $pessoa = fn($nome, $doc) => trim($nome . ($doc ? ' (' . $doc . ')' : ''));
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Emissão', 'largura' => '8%'], ['titulo' => 'Número', 'largura' => '10%', 'classe' => 'num'], ['titulo' => 'Prestador', 'largura' => '25%'],
                ['titulo' => 'Tomador', 'largura' => '22%'], ['titulo' => 'Serviço', 'largura' => '24%'], ['titulo' => 'Valor', 'largura' => '11%', 'classe' => 'num']];
            $linhas = array_map(fn($r) => [$data($r->emissao), $r->numero . ($r->cancelada ? ' (cancelada)' : ''), $pessoa($r->prestador, $r->prestador_doc),
                $pessoa($r->tomador, $r->tomador_doc), mb_strimwidth((string) $r->discriminacao, 0, 120, '…'), $moeda($r->valor)], array_slice($dados->data, 0, 2000));
            return $exportacao->pdf($arquivo, 'Notas Fiscais de Serviço Qive', $colunas, $linhas, $descricao . ' · Total dos serviços: ' . $moeda($dados->total_valor ?? 0), 'landscape');
        }
        $linhas = [['Id na Qive', 'Número', 'Emissão', 'Competência', 'Código de verificação', 'Chave da NFS-e nacional', 'Prestador', 'CNPJ/CPF do prestador',
            'Tomador', 'CNPJ/CPF do tomador', 'Intermediário', 'CNPJ/CPF do intermediário', 'Item / código do serviço', 'Serviço', 'Município',
            'Valor dos serviços', 'ISS', 'ISS retido', 'Valor líquido', 'Cancelada']];
        foreach ($dados->data as $r) {
            $linhas[] = [(string) $r->id, (string) $r->numero, $data($r->emissao), $data($r->competencia), (string) $r->codigo_verificacao, (string) $r->chave_nfse,
                (string) $r->prestador, (string) $r->prestador_doc, (string) $r->tomador, (string) $r->tomador_doc, (string) $r->intermediario, (string) $r->intermediario_doc,
                (string) $r->item_servico, (string) $r->discriminacao, (string) $r->municipio, (float) $r->valor, (float) $r->valor_iss, $r->iss_retido ? 'Sim' : 'Não',
                (float) $r->valor_liquido, $r->cancelada ? 'Sim' : 'Não'];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Notas de serviço Qive', $linhas, $descricao, [], 'C2');
    }
}
