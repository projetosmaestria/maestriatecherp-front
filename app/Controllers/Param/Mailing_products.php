<?php

namespace App\Controllers\Param;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Parâmetros > Mala direta de produtos (SAX desktop: Utilitários > Etiquetas > Produtos, TForm_EtiqProdutos).
 * Monta a página e a exportação da lista; a listagem e as etiquetas são feitas pelo JS na API (GET /mala_direta/produtos
 * e POST /etiquetas/gerar com a origem PRODUTO), que confere a permissão de novo. Como o desktop: tudo com a 023.01.
 */
class Mailing_products extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Venda e Faturamento > Utilitários > Etiquetas > 023 - Produtos
    private const PERMISSAO = '023.01';

    // Filtros aceitos pela API (os mesmos da tela); valores conferidos lá
    private const FILTROS = ['origem', 'documento', 'texto', 'grupo', 'subgrupo', 'marca', 'grade', 'situacao', 'indexado', 'setor', 'tabela',
        'copias', 'copias_fixo', 'ordem'];
    private const ORIGENS = ['CADASTRO' => 'Cadastro de produtos', 'ORCAMENTO' => 'Orçamento', 'PEDIDO' => 'Pedido',
        'FATURAMENTO' => 'Faturamento', 'LOTE_MONTAGEM' => 'Lote de montagem'];
    private const CABECALHO = ['Código', 'Descrição', 'Código de barras', 'Referência', 'Grade', 'Unidade', 'Tabela', 'Preço', 'Promoção',
        'Validade da promoção', 'Preço vigente', 'Local', 'Estoque', 'Quantidade', 'Cópias', 'Documento'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Mala direta de produtos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift(
            $this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/param/mailing_products/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('param/mailing_products/index', $this->context);
    }

    /**
     * Lista da mala direta (os mesmos filtros da tela) em planilha ou CSV, com preços, estoque e cópias de cada linha.
     * GET param/mailing_products/exportar/{csv|xlsx}?<filtros da API>&filtros_texto=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setBody($this->semHtml(aviso_permissao(self::PERMISSAO)));
        }
        ini_set('memory_limit', '512M');
        set_time_limit(300);

        $query = $this->filtrosDaRequisicao();
        $resposta = $this->curl->request('GET', 'mala_direta/produtos/', ['http_errors' => false, 'timeout' => 180, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if (in_array($status, [403, 404, 422], true)) {
            $mensagem = $this->semHtml($dados->message ?? 'Não foi possível exportar.');
            return $this->response->setStatusCode($status)->setBody($status === 403 ? $mensagem : $mensagem . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($status !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação da mala direta agora. Volte e tente novamente.');
        }

        $linhas = [self::CABECALHO];
        foreach ($dados->data as $p) {
            $linhas[] = $this->linhaDaPlanilha($p);
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'mala-direta-produtos-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($query, (string) $this->request->getGet('filtros_texto'), $dados);
        // Código de barras e referência como texto (sem perder zeros à esquerda nem virar notação científica)
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Mala direta de produtos', $linhas, $descricao, [3, 4], 'C2');
    }

    /** Só os filtros conhecidos, aparados e com tamanho limitado. */
    private function filtrosDaRequisicao(): array
    {
        $query = [];
        foreach (self::FILTROS as $chave) {
            $valor = trim((string) $this->request->getGet($chave));
            if ($valor !== '') {
                $query[$chave] = mb_substr($valor, 0, 200);
            }
        }
        return $query;
    }

    private function linhaDaPlanilha(object $p): array
    {
        $documento = $p->documento ? trim(($p->documento->origem_nome ?? self::ORIGENS[$p->documento->origem] ?? '') . ' ' . ($p->documento->numero ?? '')) : '';
        return [
            (int) $p->codigo, $p->descricao, $p->codigo_barras, $p->referencia, $p->grade, $p->unidade,
            $p->tabela ? $p->tabela . ($p->tabela_nome ? ' - ' . $p->tabela_nome : '') : '',
            (float) $p->preco, (float) $p->promocao, $p->validade_promocao, (float) $p->preco_vigente,
            $p->local, $p->estoque === null ? '' : (float) $p->estoque, (float) $p->quantidade, (int) $p->copias, $documento,
        ];
    }

    private function descreverFiltros(array $query, string $texto, object $dados): string
    {
        $partes = [self::ORIGENS[$query['origem'] ?? 'CADASTRO'] ?? self::ORIGENS['CADASTRO']];
        if (!empty($dados->resumo)) {
            $partes[] = $this->semHtml((string) $dados->resumo);
        }
        $texto = trim(strip_tags($texto));
        if ($texto !== '') {
            $partes[] = mb_strimwidth($texto, 0, 600, '…');
        }
        if (!empty($dados->truncado)) {
            $partes[] = 'só os primeiros produtos (refine os filtros)';
        }
        return implode(' · ', $partes);
    }

    private function semHtml(string $texto): string
    {
        return html_entity_decode(strip_tags(str_replace(['<br>', '<br/>', '<br />'], "\n", $texto)), ENT_QUOTES, 'UTF-8');
    }
}
