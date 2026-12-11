<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Inventário > Correção inventário SPED (SAX desktop: CONTABIL/forms_consulta/
 * u_consultaCorrecaoInventarioSped.pas, forms_cadastro/u_cadastroCorrecaoInventarioSped.pas e
 * data_module/u_dm_correcaoInventario.pas, com as correções dos commits 9245b4573, 40a366ca4 e e1afb254c do desktop).
 * Monta as páginas (listagem e cadastro) e a exportação; a listagem, a gravação e a exclusão são feitas pelo JS na API
 * (/contabil_correcao_inventario), que confere as permissões e as regras de novo.
 *
 * Permissões (096 - Inventários, as mesmas do desktop): .01 abre a tela, .02 inclui, .03 altera, .04 exclui e .05
 * exportação.
 */
class Inventory_corrections extends BaseController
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

    private const ORDENACOES = ['codigo', 'descricao', 'produto', 'inventario', 'empresa', 'data_mvto', 'ent_sai', 'quantidade', 'unidade',
        'fator_val', 'fator_qtde', 'item', 'data_inicial', 'data_final', 'status'];
    private const ENT_SAI = ['E' => 'Entradas', 'S' => 'Saídas'];
    private const TELA = 'accounting/inventory_corrections';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Correção inventário SPED",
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

    /** Scripts da grid (DataTables com seleção e responsivo) e do filtro avançado (select2). */
    private function comGrid(): void
    {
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
        );
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->comGrid();
        $this->scripts_m[] = '/dist/js/accounting/inventory_corrections/index.js';
        return $this->tela('accounting/inventory_corrections/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        return $this->formulario('create');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        return $this->formulario('edit', $id);
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        return $this->formulario('view', $id);
    }

    private function formulario(string $modo, $id = null) {
        $this->context['id'] = (int) $id;
        $this->scripts_m[] = '/dist/js/accounting/inventory_corrections/' . $modo . '.js';
        return $this->tela('accounting/inventory_corrections/form');
    }

    /** Filtros da listagem (os mesmos da grid), já conferidos. */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : '';
        return [
            'texto'          => $g('texto'),
            'filial'         => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'filial_texto'   => $g('filial_texto'),
            'inventario'     => preg_match('/^\d+$/', $g('inventario')) ? $g('inventario') : '',
            'ent_sai'        => isset(self::ENT_SAI[$g('ent_sai')]) ? $g('ent_sai') : '',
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
            'filial' => $f['filial'], 'inventario' => $f['inventario'], 'ent_sai' => $f['ent_sai'], 'data_inicial' => $f['data_inicial'],
            'data_final' => $f['data_final'], 'ids' => $f['ids'], 'avancado' => $f['avancado'],
        ], fn($v) => $v !== '') + ['texto' => $f['texto']];
    }

    private static function data($iso): string
    {
        return $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
    }

    /** Quantidade sem os zeros à direita (até 7 casas, como a coluna do banco). */
    private static function quantidade($valor, int $casas = 7): string
    {
        $texto = number_format((float) $valor, $casas, ',', '.');
        return strpos($texto, ',') !== false ? rtrim(rtrim($texto, '0'), ',') : $texto;
    }

    /**
     * Exporta os lançamentos com os mesmos filtros e ordem da listagem.
     * GET accounting/inventory_corrections/exportar/{csv|xlsx|pdf}?texto=&filial=&inventario=&ent_sai=&data_inicial=&data_final=&avancado=&colunas=&ordem=&direcao=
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
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'data_mvto';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'contabil_correcao_inventario/', [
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
                ->setBody('Não foi possível gerar a exportação das correções do inventário agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'correcoes-inventario-sped-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $produto = fn($r) => trim(($r->produto ?? '') . ' - ' . ($r->descricao ?? ''), ' -');
        $periodo = fn($r) => !empty($r->inventario_encontrado) ? self::data($r->data_inicial) . ' a ' . self::data($r->data_final) : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Produto', 'largura' => '33%'],
                ['titulo' => 'Inventário', 'largura' => '19%'],
                ['titulo' => 'Data', 'largura' => '9%'],
                ['titulo' => 'E/S', 'largura' => '8%'],
                ['titulo' => 'Quantidade', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Unid.', 'largura' => '6%'],
                ['titulo' => 'Situação', 'largura' => '14%'],
            ];
            $cores = ['E' => '#dcfce7', 'S' => '#fee2e2'];
            $linhas = array_map(fn($r) => [
                ['texto' => $produto($r), 'sub' => (string) ($r->referencia ?? '') !== '' ? 'Ref. ' . $r->referencia : ''],
                ['texto' => 'Inventário ' . (int) ($r->inventario ?? 0), 'sub' => !empty($r->inventario_encontrado) ? (string) ($r->empresa_texto ?? '') . ' · ' . $periodo($r) : 'Inventário não encontrado'],
                self::data($r->data_mvto ?? ''),
                ['texto' => (string) ($r->ent_sai_nome ?? ''), 'cor' => $cores[$r->ent_sai ?? ''] ?? '#e5e7eb'],
                self::quantidade($r->quantidade ?? 0),
                (string) ($r->unidade ?? ''),
                ($r->status ?? '') === 'K' ? ['texto' => 'Usado no bloco K', 'cor' => '#fef3c7'] : 'Aberto',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Correções do inventário SPED', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contabil_correcao_inventario', explode(',', $colunas), $dados->data, $colunasTexto, [
                'produto'    => fn($c) => [['Produto', fn($r) => (int) ($r->produto ?? 0), false], ['Descrição do produto', fn($r) => (string) ($r->descricao ?? ''), true]],
                'inventario' => fn($c) => [['Inventário', fn($r) => (int) ($r->inventario ?? 0), false], ['Empresa', fn($r) => (string) ($r->empresa_texto ?? ''), true]],
                'ent_sai'    => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->ent_sai_nome ?? ''), false]],
                'periodo'    => fn($c) => [['Início do inventário', fn($r) => self::data($r->data_inicial ?? ''), false], ['Final do inventário', fn($r) => self::data($r->data_final ?? ''), false]],
                'status'     => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->status_nome ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Correções do inventário SPED', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Lançamento', 'Inventário', 'Empresa', 'Início do inventário', 'Final do inventário', 'Produto', 'Descrição do produto',
            'Data da correção', 'Entrada/Saída', 'Quantidade', 'Unidade', 'Fator de valor', 'Fator de quantidade', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                (int) ($r->codigo ?? 0), (int) ($r->inventario ?? 0), (string) ($r->empresa_texto ?? ''), self::data($r->data_inicial ?? ''),
                self::data($r->data_final ?? ''), (int) ($r->produto ?? 0), (string) ($r->descricao ?? ''), self::data($r->data_mvto ?? ''),
                (string) ($r->ent_sai_nome ?? ''), (float) ($r->quantidade ?? 0), (string) ($r->unidade ?? ''), (float) ($r->fator_val ?? 0),
                (float) ($r->fator_qtde ?? 0), (string) ($r->status_nome ?? ''),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Correções do inventário SPED', $linhas, $descricaoFiltros, [3, 7, 11], 'C2');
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
        if ($filtros['inventario'] !== '') {
            $partes[] = 'Inventário ' . $filtros['inventario'];
        }
        if ($filtros['ent_sai'] !== '') {
            $partes[] = self::ENT_SAI[$filtros['ent_sai']];
        }
        if ($filtros['data_inicial'] !== '' || $filtros['data_final'] !== '') {
            $partes[] = 'Data da correção ' . ($filtros['data_inicial'] !== '' ? 'de ' . self::data($filtros['data_inicial']) . ' ' : '')
                . ($filtros['data_final'] !== '' ? 'até ' . self::data($filtros['data_final']) : '');
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os lançamentos';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
