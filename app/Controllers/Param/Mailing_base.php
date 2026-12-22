<?php

namespace App\Controllers\Param;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Base das telas de mala direta (faturamentos, grades, veículos, pedidos e séries/lotes): a página e a exportação da
 * lista em planilha ou CSV. A listagem e as etiquetas são feitas pelo JS na API (GET /mala_direta/<rota> e POST
 * /etiquetas/gerar), que confere a permissão de novo. Cada tela declara as constantes e a linha da planilha.
 */
abstract class Mailing_base extends BaseController
{
    /** Permissão "Acessar" da tela (Aba Venda e Faturamento > Utilitários > Etiquetas). */
    protected const PERMISSAO = '';
    protected const TITULO = '';
    /** Pasta da view e do JS (param/<PAGINA>). */
    protected const PAGINA = '';
    /** Rota da API: /mala_direta/<ROTA>. */
    protected const ROTA = '';
    /** Filtros aceitos pela API (os mesmos da tela); valores conferidos lá. */
    protected const FILTROS = [];
    protected const CABECALHO = [];
    /** Colunas da planilha (a partir de 1) gravadas como texto: sem perder zeros à esquerda nem virar notação científica. */
    protected const COLUNAS_TEXTO = [];

    protected $context = [];
    protected $styles = ['/plugins/toastr/toastr.min.css', '/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css'];
    protected $scripts = [
        '/plugins/datatables/jquery.dataTables.min.js', '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
        '/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js', '/plugins/toastr/toastr.min.js',
    ];
    protected $curl;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Linha da API → células da planilha, na ordem de CABECALHO. */
    abstract protected function linhaDaPlanilha(object $linha): array;

    public function index()
    {
        if ($negado = sem_permissao(static::PERMISSAO)) {
            return $negado;
        }
        $this->context = [
            'pagetitle' => static::TITULO,
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => ['/dist/js/param/' . static::PAGINA . '/index.js'],
        ];
        return view('param/' . static::PAGINA . '/index', $this->context);
    }

    /** GET param/<PAGINA>/exportar/{csv|xlsx}?<filtros da API>&filtros_texto= */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (!has_permission(static::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setBody($this->semHtml(aviso_permissao(static::PERMISSAO)));
        }
        ini_set('memory_limit', '512M');
        set_time_limit(300);

        $resposta = $this->curl->request('GET', 'mala_direta/' . static::ROTA . '/', [
            'http_errors' => false, 'timeout' => 180, 'query' => $this->filtrosDaRequisicao(),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if (in_array($status, [403, 404, 422], true)) {
            $mensagem = $this->semHtml($dados->message ?? 'Não foi possível exportar.');
            return $this->response->setStatusCode($status)->setBody($status === 403 ? $mensagem : $mensagem . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($status !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação da mala direta agora. Volte e tente novamente.');
        }

        $linhas = [static::CABECALHO, ...array_map([$this, 'linhaDaPlanilha'], $dados->data)];
        $exportacao = new Exportacao($this->curl);
        $arquivo = str_replace('_', '-', 'mala-direta-' . static::ROTA) . '-' . date('Ymd-Hi');
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, str_replace('/', ' e ', static::TITULO), $linhas, $this->descreverFiltros($dados), static::COLUNAS_TEXTO, 'C2');
    }

    /** Só os filtros conhecidos, aparados e com tamanho limitado. */
    private function filtrosDaRequisicao(): array
    {
        $query = [];
        foreach (static::FILTROS as $chave) {
            $valor = trim((string) $this->request->getGet($chave));
            if ($valor !== '') {
                $query[$chave] = mb_substr($valor, 0, 200);
            }
        }
        return $query;
    }

    private function descreverFiltros(object $dados): string
    {
        $partes = [
            trim($this->semHtml((string) ($dados->resumo ?? ''))),
            mb_strimwidth(trim(strip_tags((string) $this->request->getGet('filtros_texto'))), 0, 600, '…'),
            empty($dados->truncado) ? '' : 'só os primeiros registros (refine os filtros)',
        ];
        return implode(' · ', array_filter($partes));
    }

    protected function dataBr(?string $data): string
    {
        return $data ? date('d/m/Y', strtotime($data)) : '';
    }

    protected function simNao(?string $valor): string
    {
        return $valor === 'S' ? 'Sim' : 'Não';
    }

    /** "Pedido 123" da linha que veio de um documento. */
    protected function documento(?object $documento): string
    {
        $nomes = ['ORCAMENTO' => 'Orçamento', 'PEDIDO' => 'Pedido', 'FATURAMENTO' => 'NF', 'LOTE_MONTAGEM' => 'Lote de montagem'];
        return $documento ? trim(($nomes[$documento->origem] ?? $documento->origem) . ' ' . ($documento->numero ?? '')) : '';
    }

    private function semHtml(string $texto): string
    {
        return html_entity_decode(strip_tags(str_replace(['<br>', '<br/>', '<br />'], "\n", $texto)), ENT_QUOTES, 'UTF-8');
    }
}
