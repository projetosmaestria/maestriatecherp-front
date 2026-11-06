<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Tributações > Tabela ANP - códigos de produto da Agência Nacional do Petróleo para combustíveis
 * (SAX desktop: _Shared/u_consultaTabelaANP.pas e u_cadastroTabelaANP.pas).
 * Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API (/tabela_anp),
 * que confere as permissões de novo.
 */
class Anp_table extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Legislações > Federais > 472 - Tabela ANP
    // (a 472 não tem a função Relatórios: a exportação usa a de consulta)
    private const PERMISSAO_CONSULTAR = '472.01';
    private const PERMISSAO_NOVO = '472.02';
    private const PERMISSAO_ALTERAR = '472.03';
    private const PERMISSAO_EXCLUIR = '472.04';

    private const ORDENACOES = ['codigo_anp', 'descricao', 'id'];
    private const TELA = 'general/anp_table';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Tabela ANP",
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
        $this->scripts_m[] = '/dist/js/general/anp_table/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/anp_table/index');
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
     * Exporta a tabela ANP com os mesmos filtros e ordem da listagem.
     * GET general/anp_table/exportar/{csv|xlsx|pdf}?texto=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';
        // O PDF sempre mostra a quantidade de produtos
        $pedidas = implode(',', array_unique(array_filter(array_merge(explode(',', $colunas), ['produtos']))));

        $resposta = $this->curl->request('GET', 'tabela_anp/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado']], fn($v) => $v !== '') + [
                'colunas' => $pedidas,
                'texto'  => $filtros['texto'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        // Sem permissão na API ou banco da empresa sem a tabela cad_anp (desktop desatualizado)
        if (in_array($resposta->getStatusCode(), [403, 409], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Não foi possível exportar a tabela ANP.'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação da tabela ANP agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'tabela-anp-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $origem = fn($a) => ($a->indicador_origem_combustivel ?? 'S') === 'N' ? 'Não' : 'Sim';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Código ANP', 'largura' => '14%', 'classe' => 'num'],
                ['titulo' => 'Descrição', 'largura' => '58%'],
                ['titulo' => 'Origem do combustível', 'largura' => '16%'],
                ['titulo' => 'Produtos', 'largura' => '12%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($a) => [$a->codigo_anp, $a->descricao, $origem($a), (int) ($a->col_produtos ?? 0)], $dados->data);
            return $exportacao->pdf($arquivo, 'Tabela ANP (códigos de produto de combustíveis)', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('tabela_anp', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'   => fn($c) => [[$c->rotulo, fn($a) => (string) $a->codigo_anp, true]],
                'item'     => fn($c) => [[$c->rotulo, fn($a) => (string) $a->descricao, false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($a) => (int) ($a->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Tabela ANP', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código ANP', 'Descrição', 'Indicar origem do combustível', 'Produtos']];
        foreach ($dados->data as $a) {
            $linhas[] = [(string) $a->codigo_anp, $a->descricao, $origem($a), (int) ($a->col_produtos ?? 0)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Tabela ANP', $linhas, $descricaoFiltros, [1, 2], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os itens da tabela ANP';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/general/anp_table/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('general/anp_table/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
