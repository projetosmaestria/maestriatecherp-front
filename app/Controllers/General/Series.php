<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Cadastros > Séries (SAX desktop: VENDAS/SeriesFatur.pas e CadSerie.pas).
 * Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API (/serie),
 * que confere as permissões e as empresas liberadas ao usuário de novo.
 */
class Series extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > 037 - Séries
    private const PERMISSAO_CONSULTAR = '037.01';
    private const PERMISSAO_NOVO = '037.02';
    private const PERMISSAO_ALTERAR = '037.03';
    private const PERMISSAO_EXCLUIR = '037.04';
    private const PERMISSAO_RELATORIOS = '037.05';

    private const ORDENACOES = ['codigo', 'nome', 'empresa', 'mod_sintegra', 'gerar', 'ult_nf', 'prim_nf', 'impressora'];
    private const TELA = 'general/series';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Séries",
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
            return redirect()->to(base_url(self::TELA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado: escolha de campos e valores com busca (select2)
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
        $this->scripts_m[] = '/dist/js/general/series/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/series/index');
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

    /**
     * Exporta as séries com os mesmos filtros e ordem da listagem.
     * GET general/series/exportar/{csv|xlsx|pdf}?filial=&texto=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $filtros = [
            'filial'   => preg_match('/^\d+$/', (string) $this->request->getGet('filial')) ? (string) $this->request->getGet('filial') : '',
            'texto'    => trim((string) $this->request->getGet('texto')),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'empresa';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'serie/cadastro', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'colunas' => $colunas, 'filial' => $filtros['filial']], fn($v) => $v !== '') + [
                'texto'  => $filtros['texto'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido ou banco desatualizado: a API explica o problema
        if (in_array($resposta->getStatusCode(), [409, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de séries agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'series-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $modelo = fn($s) => $s->mod_sintegra . ($s->modelo !== $s->mod_sintegra ? ' (' . $s->modelo . ')' : '');
        $sn = fn($v) => $v === 'S' ? 'Sim' : 'Não';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Empresa', 'largura' => '22%'],
                ['titulo' => 'Nome', 'largura' => '7%'],
                ['titulo' => 'Série', 'largura' => '7%'],
                ['titulo' => 'Modelo', 'largura' => '9%'],
                ['titulo' => 'Gerar', 'largura' => '7%'],
                ['titulo' => 'Último nº', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Impressão', 'largura' => '30%'],
            ];
            $linhas = array_map(fn($s) => [$s->codigo, $s->empresa, $s->nome, $s->serie, $modelo($s), $sn($s->gerar), number_format((int) $s->ult_nf, 0, ',', '.'), $s->impressora], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de séries', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('series', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo' => fn($c) => [[$c->rotulo === 'Cód.' ? 'Código' : $c->rotulo, fn($s) => (int) $s->codigo, false]],
                'serie'  => fn($c) => [['Nome', fn($s) => (string) $s->nome, true], ['Série', fn($s) => (string) $s->serie, true]],
                'modelo' => fn($c) => [['Modelo do documento', fn($s) => (string) $s->mod_sintegra, true], ['Modelo', fn($s) => (string) $s->modelo, true]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Séries', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Empresa', 'Nome', 'Série', 'Modelo do documento', 'Modelo', 'Gerar', 'Primeiro número', 'Último número', 'Impressão']];
        foreach ($dados->data as $s) {
            $linhas[] = [$s->codigo, $s->empresa, $s->nome, $s->serie, $s->mod_sintegra, $s->modelo, $sn($s->gerar), (int) $s->prim_nf, (int) $s->ult_nf, $s->impressora];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Séries', $linhas, $descricaoFiltros, [3, 4, 5, 6], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa ' . $filtros['filial'];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as séries';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/general/series/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('general/series/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
