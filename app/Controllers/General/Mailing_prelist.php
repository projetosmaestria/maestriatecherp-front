<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Vendas > Correios: Pré-Lista de Postagem (TFrmConsultaPLP do desktop, com o cadastro
 * TFrmCadastroPLP e o filtro TFrm_FiltroPLP): as pré-listas com as etiquetas de rastreio, a pré-lista nova ou a
 * alteração das etiquetas da aberta, a exclusão, a retirada de etiquetas da integração e o XML do PLP. Os dados e as
 * regras ficam na API /pre_lista_postagem. Fechar nos Correios e pedir o XML (SIGEP Web) continuam no SAX desktop.
 *
 * Permissão: 433.20 (Integrações Maestria ERP > Sincronizar Dados Correios); o desktop não conferia nenhuma.
 */
class Mailing_prelist extends BaseController
{
    protected $curl;

    private const PERMISSAO = '433.20';
    private const ORDENACOES = ['codigo', 'cadastro', 'fechamento', 'etiquetas'];
    private const FILTROS = ['texto', 'de', 'ate', 'sem_periodo', 'fechamento_de', 'fechamento_ate', 'retorno_de', 'retorno_ate', 'emissao_de', 'emissao_ate', 'id_fechamento', 'situacoes'];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        return view('general/mailing_prelist/index', [
            'pagetitle' => 'Pré-Lista de Postagem de Objetos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/general/mailing_prelist/index.js'],
        ]);
    }

    /** XML do PLP devolvido pelos Correios. GET general/mailing_prelist/xml/{id} */
    public function xml($id)
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'pre_lista_postagem/' . (int) $id . '/xml', ['http_errors' => false, 'timeout' => 120]);
        if ($resposta->getStatusCode() !== 200) {
            $dados = json_decode((string) $resposta->getBody());
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 404], true) ? $resposta->getStatusCode() : 502)
                ->setContentType('text/plain; charset=utf-8')->setBody(strip_tags(str_replace('<br>', "\n", $dados->message ?? 'Não foi possível baixar o XML agora.')));
        }
        preg_match('/filename="([\w.-]+)"/', $resposta->getHeaderLine('Content-Disposition'), $nome);
        return $this->response->setHeader('Content-Type', 'application/xml; charset=utf-8')
            ->setHeader('Content-Disposition', 'attachment; filename="' . ($nome[1] ?? 'plp.xml') . '"')->setBody($resposta->getBody());
    }

    /** Exporta a lista com os filtros da tela. GET general/mailing_prelist/exportar/{csv|xlsx|pdf}?<filtros>&ordem=&direcao=&descricao_filtros= */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['offset' => 0, 'limit' => -1];
        foreach (self::FILTROS as $campo) {
            if ($this->request->getGet($campo) !== null) {
                $query[$campo] = $g($campo);
            }
        }
        if (in_array($g('ordem'), self::ORDENACOES, true)) {
            $query['ordem'] = json_encode([['campo' => $g('ordem'), 'ordem' => $g('direcao') === 'asc' ? 'asc' : 'desc']]);
        }
        $resposta = $this->curl->request('GET', 'pre_lista_postagem/', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $mensagem = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.'));
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'pre-listas-postagem-' . date('Ymd-Hi');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $dataHora = fn($v) => $v ? date('d/m/Y H:i', strtotime($v)) : '';
        $resumo = fn($r) => implode('; ', array_map(fn($e) => trim($e->codigo . ' ' . $e->nota_fiscal . ' ' . $e->destinatario), $r->resumo ?? []));
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Pré-lista', 'largura' => '9%', 'classe' => 'num'], ['titulo' => 'Cadastro', 'largura' => '10%'], ['titulo' => 'Situação', 'largura' => '14%'],
                ['titulo' => 'Etiquetas', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Etiquetas (primeiras)', 'largura' => '59%']];
            $linhas = array_map(fn($r) => [(int) $r->id, $data($r->cadastro), (string) $r->situacao_nome, (int) $r->etiquetas, $resumo($r)], array_slice($dados->data, 0, 5000));
            return $exportacao->pdf($arquivo, 'Pré-Listas de Postagem de Objetos', $colunas, $linhas, $descricao . ' · ' . number_format((int) $dados->total, 0, ',', '.') . ' pré-listas', 'landscape');
        }
        $linhas = [['Pré-lista', 'Cadastro', 'Situação', 'Etiquetas', 'Fechamento', 'ID fechamento', 'Retorno do XML', 'Etiquetas (primeiras)']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, $data($r->cadastro), (string) $r->situacao_nome, (int) $r->etiquetas, $dataHora($r->data_fechamento), $r->id_fechamento ? (int) $r->id_fechamento : '',
                $dataHora($r->data_retorno), $resumo($r)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Pré-listas', $linhas, $descricao);
    }
}
