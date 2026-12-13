<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Contábil e Escrita > Inventário > Inventários (SAX desktop: CONTABIL/Inventarios.pas, _Shared/CadInventario.pas,
 * CONTABIL/DigitInvent.pas e CONTABIL/RelInventario.pas, com as correções do commit eb2b31c2e do desktop). Monta as
 * páginas (listagem, geração do inventário e itens), a exportação da listagem e dos itens e o livro de inventário; a
 * listagem, a geração, a gravação dos itens, a exclusão e as ações (encerrar, reabrir, corrigir custos, zerar negativos
 * e diferenças do bloco K280) são feitas pelo JS na API (/contabil_inventario), que confere as permissões de novo.
 *
 * Permissões (096 - Inventários): .01 abre a tela, .02 gera, .03 altera os itens, .04 exclui, .05 exportação e livro,
 * .06 encerra (e gera as diferenças do K280), .07 reabre, .08 corrige os custos, .09 zera as quantidades negativas.
 */
class Inventories extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Contábil e Escrita > Escrita Fiscal > 096 - Inventários
    private const PERMISSAO_CONSULTAR = '096.01';
    private const PERMISSAO_NOVO = '096.02';
    private const PERMISSAO_ALTERAR = '096.03';
    private const PERMISSAO_RELATORIO = '096.05';

    private const ORDENACOES = ['codigo', 'empresa', 'data_cadastro', 'data_inicial', 'data_final', 'situacao', 'tipo_custo', 'itens', 'valor_total', 'negativos'];
    private const SITUACOES = ['A' => 'Abertos', 'E' => 'Encerrados', 'X' => 'Com erro na geração'];
    private const ESTOQUES = ['positivo' => 'Só estoque positivo', 'negativo' => 'Só estoque negativo', 'zerado' => 'Só estoque zerado'];
    private const ORDENS_ITENS = ['descricao', 'codigo', 'quantidade', 'total'];
    private const TELA = 'accounting/inventories';

    // Livro de inventário (RelInventario.pas): cabeçalho repetido em cada folha, grupos/subgrupos e termos
    private const ESTILOS_LIVRO = '
        @page { margin: 38mm 12mm 16mm 12mm; }
        body { font-family: "DejaVu Sans", sans-serif; font-size: 7.5pt; color: #111827; }
        .topo { position: fixed; top: -31mm; left: 0; right: 0; height: 29mm; border-bottom: 1px solid #111827; }
        .topo table { width: 100%; border-collapse: collapse; }
        .topo td { vertical-align: top; padding: 0; }
        .topo h1 { font-size: 11pt; letter-spacing: 2px; margin: 0 0 2px; text-align: center; }
        .topo .livro { text-align: center; font-size: 8pt; margin-bottom: 4px; }
        .topo .empresa { font-size: 8pt; line-height: 1.45; }
        table.itens { width: 100%; border-collapse: collapse; }
        table.itens thead { display: table-header-group; }
        table.itens th { border-bottom: 1px solid #111827; text-align: left; padding: 3px 4px; font-size: 7pt; text-transform: uppercase; }
        table.itens td { padding: 2px 4px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
        table.itens tr { page-break-inside: avoid; }
        .num { text-align: right; white-space: nowrap; }
        tr.grupo td { font-weight: bold; background: #f3f4f6; border-bottom: 1px solid #9ca3af; padding-top: 5px; }
        tr.subtotal td { font-weight: bold; border-bottom: 1px solid #9ca3af; }
        tr.total td { font-weight: bold; font-size: 8.5pt; border-top: 2px solid #111827; border-bottom: none; padding-top: 4px; }
        .declaracao { margin-top: 18px; text-align: justify; line-height: 1.6; font-size: 8pt; page-break-inside: avoid; }
        .assinatura { margin-top: 26px; width: 55%; margin-left: 45%; text-align: center; page-break-inside: avoid; }
        .assinatura .linha { border-top: 1px solid #111827; margin-top: 34px; padding-top: 3px; }
        .termo { page-break-before: always; padding-top: 10mm; }
        .termo.primeiro { page-break-before: auto; }
        .termo h2 { text-align: center; font-size: 13pt; letter-spacing: 3px; margin: 0 0 22px; }
        .termo p { text-align: justify; line-height: 1.9; font-size: 9.5pt; }
        .termo .dados { margin: 18px 0; font-size: 9pt; line-height: 1.8; }
    ';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Inventários",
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
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url(self::TELA));
    }

    /** Scripts da grid (DataTables com seleção e responsivo). */
    private function comGrid(bool $comSelect2 = false): void
    {
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        if ($comSelect2) {
            // Filtro avançado: escolha de campos e valores com busca (select2)
            $this->styles[] = '/plugins/select2/css/select2.min.css';
            $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        }
        array_unshift($this->scripts, ...array_merge([
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
        ], $comSelect2 ? ['/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js'] : []));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->comGrid(true);
        $this->scripts_m[] = '/dist/js/accounting/inventories/index.js';
        return $this->tela('accounting/inventories/index');
    }

    /** Novo inventário: a geração (CadInventario do desktop). */
    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/accounting/inventories/create.js';
        return $this->tela('accounting/inventories/form');
    }

    /** Itens do inventário aberto (digitação: DigitInvent do desktop). */
    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        return $this->itens('edit', $id);
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        return $this->itens('view', $id);
    }

    private function itens(string $modo, $id) {
        $this->comGrid();
        $this->context['id'] = (int) $id;
        $this->scripts_m[] = '/dist/js/accounting/inventories/' . $modo . '.js';
        return $this->tela('accounting/inventories/itens');
    }

    /** Filtros da listagem (os mesmos da grid), já conferidos. */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : '';
        $situacao = implode(',', array_filter(explode(',', $g('situacao')), fn($s) => isset(self::SITUACOES[$s])));
        return [
            'texto'          => $g('texto'),
            'filial'         => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'filial_texto'   => $g('filial_texto'),
            'situacao'       => $situacao,
            'data_inicial'   => $data($g('data_inicial')),
            'data_final'     => $data($g('data_final')),
            'ids'            => preg_match('/^[\d,]+$/', $g('ids')) ? $g('ids') : '',
            'avancado'       => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
    }

    private function parametrosApi(array $f): array
    {
        return array_filter([
            'filial' => $f['filial'], 'situacao' => $f['situacao'], 'data_inicial' => $f['data_inicial'],
            'data_final' => $f['data_final'], 'ids' => $f['ids'], 'avancado' => $f['avancado'],
        ], fn($v) => $v !== '') + ['texto' => $f['texto']];
    }

    private static function data($iso): string
    {
        return $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
    }

    private static function numero($valor, int $casas = 2): string
    {
        return number_format((float) $valor, $casas, ',', '.');
    }

    /** Quantidade sem os zeros à direita (até 7 casas, como a coluna do banco). */
    private static function quantidade($valor, int $casas = 7): string
    {
        $texto = number_format((float) $valor, $casas, ',', '.');
        return strpos($texto, ',') !== false ? rtrim(rtrim($texto, '0'), ',') : $texto;
    }

    /** Número do inventário mostrado ao usuário (o código; o ID no inventário com erro na geração, de código 0). */
    private static function numeroInventario($r): string
    {
        return (string) ((int) ($r->codigo ?? 0) ?: (int) ($r->id ?? 0));
    }

    /**
     * Exporta os inventários com os mesmos filtros e ordem da listagem.
     * GET accounting/inventories/exportar/{csv|xlsx|pdf}?texto=&filial=&situacao=&data_inicial=&data_final=&avancado=&colunas=&ordem=&direcao=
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

        $filtros = $this->lerFiltros();
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'data_final';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'contabil_inventario/', [
            'http_errors' => false,
            'timeout' => 180,
            'query' => $this->parametrosApi($filtros) + array_filter(['colunas' => $colunas]) + [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação dos inventários agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'inventarios-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $empresa = fn($r) => trim(($r->filial ?? '') . ' - ' . ($r->empresa ?? ''), ' -');
        $periodo = fn($r) => self::data($r->data_inicial) . ' a ' . self::data($r->data_final);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Inventário', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Empresa', 'largura' => '24%'],
                ['titulo' => 'Período', 'largura' => '17%'],
                ['titulo' => 'Cadastro', 'largura' => '9%'],
                ['titulo' => 'Custo base', 'largura' => '10%'],
                ['titulo' => 'Itens', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Valor total', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '11%'],
            ];
            $cores = ['A' => '#dbeafe', 'E' => '#dcfce7', 'X' => '#fee2e2'];
            $linhas = array_map(fn($r) => [
                self::numeroInventario($r), $empresa($r), $periodo($r), self::data($r->data_cadastro), (string) ($r->tipo_custo_nome ?? ''),
                ['texto' => number_format((int) ($r->itens ?? 0), 0, ',', '.'), 'sub' => (int) ($r->negativos ?? 0) ? (int) $r->negativos . ' negativo(s)' : ''],
                self::numero($r->valor_total ?? 0),
                ['texto' => (string) ($r->situacao_nome ?? ''), 'cor' => $cores[$r->situacao ?? ''] ?? '#e5e7eb'],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de inventários', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contabil_inventario', explode(',', $colunas), $dados->data, $colunasTexto, [
                'inventario' => fn($c) => [['Inventário', fn($r) => (int) self::numeroInventario($r), false]],
                'empresa'    => fn($c) => [[$c->rotulo, $empresa, false]],
                'periodo'    => fn($c) => [['Data inicial', fn($r) => self::data($r->data_inicial), false], ['Data final', fn($r) => self::data($r->data_final), false]],
                'situacao'   => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->situacao_nome ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Inventários', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Inventário', 'Empresa', 'Data de cadastro', 'Data inicial', 'Data final', 'Custo base', 'Itens', 'Itens negativos', 'Valor total', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                (int) self::numeroInventario($r), $empresa($r), self::data($r->data_cadastro), self::data($r->data_inicial), self::data($r->data_final),
                (string) ($r->tipo_custo_nome ?? ''), (int) ($r->itens ?? 0), (int) ($r->negativos ?? 0), (float) ($r->valor_total ?? 0), (string) ($r->situacao_nome ?? ''),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Inventários', $linhas, $descricaoFiltros, [], 'C2');
    }

    /** Cabeçalho do inventário (GET /contabil_inventario/:id) ou a resposta de erro pronta. */
    private function lerInventario(int $id)
    {
        $resposta = $this->curl->request('GET', 'contabil_inventario/' . $id, ['http_errors' => false, 'timeout' => 60]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 404) {
            throw PageNotFoundException::forPageNotFound('Inventário não encontrado ou de uma empresa não liberada para você.');
        }
        if ($resposta->getStatusCode() !== 200 || !is_object($dados)) {
            return null;
        }
        return $dados;
    }

    /**
     * Itens do inventário em XLSX ou CSV, com a busca, o filtro de estoque e a ordem da grade dos itens. A rota segue o
     * molde ".../exportar/{formato}" para valer também a exportação em segundo plano (Notificacoes::exportar).
     * GET accounting/inventories/itens/exportar/{xlsx|csv}?id=&texto=&estoque=&ordem=&direcao=
     */
    public function itensExportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        $id = (int) $this->request->getGet('id');
        if (!in_array($formato, ['csv', 'xlsx'], true) || $id <= 0) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIO)) {
            return $negado;
        }
        $inventario = $this->lerInventario($id);
        if (!$inventario) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível ler o inventário agora. Volte e tente novamente.');
        }

        $texto = trim((string) $this->request->getGet('texto'));
        $estoque = (string) $this->request->getGet('estoque');
        $estoque = isset(self::ESTOQUES[$estoque]) ? $estoque : '';
        $ordem = in_array($this->request->getGet('ordem'), self::ORDENS_ITENS, true) ? (string) $this->request->getGet('ordem') : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'contabil_inventario/' . $id . '/itens', [
            'http_errors' => false,
            'timeout' => 180,
            'query' => array_filter(['texto' => $texto, 'estoque' => $estoque]) + [
                'ordem' => $ordem,
                'direcao' => $direcao,
                'offset' => 0,
                'limit' => -1,
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível exportar os itens agora. Volte e tente novamente.');
        }

        $filtros = array_filter([
            'Inventário ' . self::numeroInventario($inventario) . ' · Empresa ' . trim(($inventario->filial ?? '') . ' - ' . ($inventario->empresa ?? ''), ' -'),
            'Estoques em ' . self::data($inventario->data_final ?? ''),
            $texto !== '' ? 'Busca: "' . $texto . '"' : '',
            $estoque !== '' ? self::ESTOQUES[$estoque] : '',
        ]);
        $linhas = [['Produto', 'Descrição', 'Referência', 'NCM', 'Origem', 'Unidade', 'Grupo', 'Subgrupo', 'Quantidade', 'Custo unitário', 'Total']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                (int) $r->produto, (string) ($r->descricao ?? ''), (string) ($r->referencia ?? ''), (string) ($r->ncm ?? ''), (string) ($r->origem ?? ''),
                (string) ($r->unidade ?? ''), (string) ($r->grupo_nome ?? ''), (string) ($r->subgrupo_nome ?? ''), (float) ($r->quantidade ?? 0), (float) ($r->custo_digit ?? $r->custo ?? 0),
                (float) ($r->total ?? 0),
            ];
        }
        $arquivo = 'inventario-' . self::numeroInventario($inventario) . '-itens-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Itens do inventário', $linhas, implode(' · ', $filtros), [3, 4, 5], 'C2');
    }

    /**
     * Livro de inventário (RelInventario.pas: Registro de Inventário), em PDF ou XLSX.
     * GET accounting/inventories/livro/{id}?formato=pdf|xlsx&estoque=&separar_grupo=S|N&ordem=descricao|codigo&livro=&pagina=&termos=S|N
     */
    public function livro($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIO)) {
            return $negado;
        }
        $id = (int) $id;
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $formato = $g('formato') === 'xlsx' ? 'xlsx' : 'pdf';
        $estoque = in_array($g('estoque'), ['positivo', 'negativo'], true) ? $g('estoque') : '';
        $separar = $g('separar_grupo') === 'S';
        $ordem = $g('ordem') === 'codigo' ? 'codigo' : 'descricao';
        $livro = max(1, min(999999, (int) $g('livro') ?: 1));
        $pagina = max(1, min(999999, (int) $g('pagina') ?: 1));
        $termos = $g('termos') === 'S';

        $resposta = $this->curl->request('GET', 'contabil_inventario/' . $id . '/livro', [
            'http_errors' => false,
            'timeout' => 180,
            'query' => array_filter(['estoque' => $estoque]) + ['separar_grupo' => $separar ? 'S' : 'N', 'ordem' => $ordem],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 404) {
            throw PageNotFoundException::forPageNotFound('Inventário não encontrado ou de uma empresa não liberada para você.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->itens)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível montar o livro de inventário agora. Volte e tente novamente.');
        }

        $inventario = $dados->inventario ?? (object) [];
        $empresa = $dados->empresa ?? (object) [];
        $itens = $this->ordenarItensLivro((array) $dados->itens, $separar, $ordem);
        $arquivo = 'livro-inventario-' . self::numeroInventario($inventario) . '-' . date('Ymd-Hi');

        if ($formato === 'xlsx') {
            return $this->livroPlanilha($arquivo, $inventario, $empresa, $itens, $separar, $estoque, $livro);
        }

        // Termos com as folhas do livro: primeiro conta as folhas, depois gera de novo com o número da última
        $montar = fn(int $ultima) => view('accounting/inventories/livro_pdf', [
            'inventario' => $inventario,
            'empresa' => $empresa,
            'itens' => $itens,
            'separar' => $separar,
            'livro' => $livro,
            'paginaInicial' => $pagina,
            'paginaFinal' => $ultima,
            'termos' => $termos,
            'estilos' => self::ESTILOS_LIVRO,
        ]);
        $pdf = $this->renderizarLivro($montar($pagina), $pagina);
        if ($termos) {
            $folhas = $pdf->getCanvas()->get_page_count();
            $pdf = $this->renderizarLivro($montar($pagina + $folhas - 1), $pagina);
        }

        return $this->response
            ->setHeader('Content-Type', 'application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="' . $arquivo . '.pdf"')
            ->setBody($pdf->output());
    }

    /** Itens na ordem do livro (a API já ordena; aqui garante o agrupamento por grupo e subgrupo). */
    private function ordenarItensLivro(array $itens, bool $separar, string $ordem): array
    {
        $chave = fn($r) => $ordem === 'codigo' ? sprintf('%012d', (int) $r->produto) : mb_strtolower((string) ($r->descricao ?? ''));
        usort($itens, function ($a, $b) use ($separar, $chave) {
            if ($separar) {
                $g = [(int) ($a->grupo ?? 0), (int) ($a->subgrupo ?? 0)] <=> [(int) ($b->grupo ?? 0), (int) ($b->subgrupo ?? 0)];
                if ($g !== 0) {
                    return $g;
                }
            }
            return strcmp($chave($a), $chave($b)) ?: ((int) $a->produto <=> (int) $b->produto);
        });
        return $itens;
    }

    /** Dompdf com a folha (a partir da página inicial) no canto superior direito de cada página. */
    private function renderizarLivro(string $html, int $paginaInicial): Dompdf
    {
        $opcoes = new Options();
        $opcoes->set('defaultFont', 'DejaVu Sans');
        $opcoes->set('isRemoteEnabled', false);
        $opcoes->set('isPhpEnabled', false);
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper('A4', 'portrait');
        $pdf->render();

        $canvas = $pdf->getCanvas();
        $fonte = $pdf->getFontMetrics()->getFont('DejaVu Sans');
        $largura = $canvas->get_width();
        $canvas->page_script(function ($numero, $total, $canvas) use ($fonte, $largura, $paginaInicial) {
            $canvas->text($largura - 110, 30, 'Folha ' . str_pad((string) ($paginaInicial + $numero - 1), 4, '0', STR_PAD_LEFT), $fonte, 8, [0.07, 0.09, 0.15]);
        });
        return $pdf;
    }

    private function livroPlanilha(string $arquivo, $inventario, $empresa, array $itens, bool $separar, string $estoque, int $livro)
    {
        $cabecalho = ['Produto', 'Descrição', 'NCM', 'Origem', 'Unidade', 'Quantidade', 'Custo unitário', 'Total'];
        if ($separar) {
            array_unshift($cabecalho, 'Grupo', 'Subgrupo');
        }
        $linhas = [$cabecalho];
        $total = 0.0;
        foreach ($itens as $r) {
            $valor = (float) ($r->total ?? ((float) $r->quantidade * (float) $r->custo));
            $total += $valor;
            $linha = [(int) $r->produto, (string) ($r->descricao ?? ''), (string) ($r->ncm ?? ''), (string) ($r->origem ?? ''),
                (string) ($r->unidade ?? ''), (float) $r->quantidade, (float) ($r->custo ?? 0), $valor];
            if ($separar) {
                array_unshift($linha, trim(($r->grupo ?? '') . ' - ' . ($r->grupo_nome ?? ''), ' -'), trim(($r->subgrupo ?? '') . ' - ' . ($r->subgrupo_nome ?? ''), ' -'));
            }
            $linhas[] = $linha;
        }
        $vazias = array_fill(0, count($cabecalho) - 2, '');
        $linhas[] = array_merge($vazias, ['Total geral', round($total, 2)]);

        $descricao = implode(' · ', array_filter([
            'Livro ' . str_pad((string) $livro, 6, '0', STR_PAD_LEFT),
            'Empresa: ' . ($empresa->razao_social ?? ''),
            'Estoques existentes em ' . self::data($inventario->data_final ?? ''),
            $estoque === 'positivo' ? 'Só estoque positivo' : ($estoque === 'negativo' ? 'Só estoque negativo' : ''),
        ]));
        return (new Exportacao($this->curl))->xlsx($arquivo, 'Registro de inventário', $linhas, $descricao, [$separar ? 5 : 3], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial_texto'] !== '' ? $filtros['filial_texto'] : $filtros['filial']);
        }
        if ($filtros['situacao'] !== '') {
            $partes[] = implode(', ', array_map(fn($s) => self::SITUACOES[$s], explode(',', $filtros['situacao'])));
        }
        if ($filtros['data_inicial'] !== '' || $filtros['data_final'] !== '') {
            $partes[] = 'Data final ' . ($filtros['data_inicial'] !== '' ? 'de ' . self::data($filtros['data_inicial']) . ' ' : '')
                . ($filtros['data_final'] !== '' ? 'até ' . self::data($filtros['data_final']) : '');
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os inventários';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
