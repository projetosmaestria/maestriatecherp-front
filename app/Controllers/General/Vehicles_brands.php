<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Vehicles_brands extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > Veículos > 007 - Marcas
    private const PERMISSAO_CONSULTAR = '007.01';
    private const PERMISSAO_NOVO = '007.02';
    private const PERMISSAO_ALTERAR = '007.03';
    private const PERMISSAO_EXCLUIR = '007.04';
    private const PERMISSAO_RELATORIOS = '007.05';

    private const ORDENACOES = ['codigo', 'descricao'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Marcas de veículos",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo, string $acao, string $funcao)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', 'Você não tem permissão para ' . $acao . '.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Módulo Parâmetros e Configurações &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Cadastros &gt; Veículos &gt; 007 - Marcas &gt; Marcar ' . $funcao . '</small>');

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/vehicles_brands'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'general/vehicles_brands') === false ? $anterior : base_url('modulos'));
    }

    private function permissoesTela(): array
    {
        return [
            'pode_novo'      => has_permission(self::PERMISSAO_NOVO),
            'pode_alterar'   => has_permission(self::PERMISSAO_ALTERAR),
            'pode_excluir'   => has_permission(self::PERMISSAO_EXCLUIR),
            'pode_relatorio' => has_permission(self::PERMISSAO_RELATORIOS),
            // Modelos da marca (permissões de 008 - Modelos)
            'pode_ver_modelos'  => has_permission('008.01'),
            'pode_novo_modelo'  => has_permission('008.02'),
        ];
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR, 'consultar marcas de veículos', 'Consultar (007.01)')) {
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
        $this->scripts_m[] = '/dist/js/general/vehicles_brands/index.js';
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles_brands/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO, 'cadastrar marcas de veículos', 'Novo (007.02)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles_brands/create.js';
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles_brands/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR, 'alterar marcas de veículos', 'Alterar (007.03)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles_brands/edit.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles_brands/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR, 'consultar marcas de veículos', 'Consultar (007.01)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles_brands/view.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles_brands/form');
    }

    /**
     * Exporta as marcas com os mesmos filtros e ordem da listagem.
     * GET general/vehicles_brands/exportar/{csv|xlsx|pdf}?texto=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS, 'emitir relatórios de marcas de veículos', 'Relatórios (007.05)')) {
            return $negado;
        }

        $filtros = ['texto' => trim((string) $this->request->getGet('texto'))];
        $ordem = in_array($this->request->getGet('ordem'), self::ORDENACOES, true) ? $this->request->getGet('ordem') : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'marca_veic/', [
            'http_errors' => false,
            'query' => [
                'texto'  => $filtros['texto'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de marcas de veículos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'marcas-de-veiculos-' . date('Ymd-Hi');
        $descricaoFiltros = $filtros['texto'] !== '' ? 'Busca: "' . $filtros['texto'] . '"' : 'Todas as marcas';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Marca', 'largura' => '60%'],
                ['titulo' => 'Veículos', 'largura' => '15%', 'classe' => 'num'],
                ['titulo' => 'Modelos', 'largura' => '15%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($m) => [$m->codigo, $m->descricao, $m->qtd_veiculos ?? 0, $m->qtd_modelos ?? 0], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de marcas de veículos', $colunas, $linhas, $descricaoFiltros);
        }

        $linhas = [['Código', 'Descrição', 'Veículos', 'Modelos']];
        foreach ($dados->data as $m) {
            $linhas[] = [$m->codigo, $m->descricao, $m->qtd_veiculos ?? 0, $m->qtd_modelos ?? 0];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Marcas de veículos', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
