<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Vehicles_models extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > Veículos > 008 - Modelos
    private const PERMISSAO_CONSULTAR = '008.01';
    private const PERMISSAO_NOVO = '008.02';
    private const PERMISSAO_ALTERAR = '008.03';
    private const PERMISSAO_EXCLUIR = '008.04';
    private const PERMISSAO_RELATORIOS = '008.05';

    private const ORDENACOES = ['codigo', 'descricao', 'marca'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Modelos de veículos",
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

        session()->setFlashdata('error_permissao', 'Você não tem permissão para ' . $acao . '.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Módulo Parâmetros e Configurações &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Cadastros &gt; Veículos &gt; 008 - Modelos &gt; Marcar ' . $funcao . '</small>');

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/vehicles_models'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'general/vehicles_models') === false ? $anterior : base_url('modulos'));
    }

    private function permissoesTela(): array
    {
        return [
            'pode_novo'      => has_permission(self::PERMISSAO_NOVO),
            'pode_alterar'   => has_permission(self::PERMISSAO_ALTERAR),
            'pode_excluir'   => has_permission(self::PERMISSAO_EXCLUIR),
            'pode_relatorio' => has_permission(self::PERMISSAO_RELATORIOS),
        ];
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR, 'consultar modelos de veículos', 'Consultar (008.01)')) {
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
        $this->scripts_m[] = '/dist/js/general/vehicles_models/index.js';
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles_models/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO, 'cadastrar modelos de veículos', 'Novo (008.02)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles_models/create.js';
        $this->context['permissoes'] = $this->permissoesTela();
        // "Novo modelo" a partir da tela da marca (?marca=<código>) já vem com a marca escolhida
        $marca = (string) $this->request->getGet('marca');
        $this->context['marca_inicial'] = preg_match('/^[A-Za-z0-9]{1,40}$/', $marca) ? $marca : '';
        return $this->tela('general/vehicles_models/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR, 'alterar modelos de veículos', 'Alterar (008.03)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles_models/edit.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles_models/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR, 'consultar modelos de veículos', 'Consultar (008.01)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles_models/view.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles_models/form');
    }

    /**
     * Exporta os modelos com os mesmos filtros e ordem da listagem.
     * GET general/vehicles_models/exportar/{csv|xlsx|pdf}?texto=&marca_id=&marca=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS, 'emitir relatórios de modelos de veículos', 'Relatórios (008.05)')) {
            return $negado;
        }

        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'marca_id' => (string) (int) $this->request->getGet('marca_id'),
            'marca'    => trim((string) $this->request->getGet('marca')),
        ];
        $ordem = in_array($this->request->getGet('ordem'), self::ORDENACOES, true) ? $this->request->getGet('ordem') : 'marca';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'modelo_veic/', [
            'http_errors' => false,
            'query' => [
                'texto'    => $filtros['texto'],
                'marca_id' => $filtros['marca_id'] !== '0' ? $filtros['marca_id'] : '',
                'offset'   => 0,
                'limit'    => -1,
                'ordem'    => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de modelos de veículos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'modelos-de-veiculos-' . date('Ymd-Hi');
        $partes = [];
        if ($filtros['marca_id'] !== '0') {
            $partes[] = 'Marca: ' . ($filtros['marca'] !== '' ? $filtros['marca'] : $filtros['marca_id']);
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Todos os modelos';
        $marca = fn($m) => isset($m->marca) && $m->marca ? $m->marca->descricao : '';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Modelo', 'largura' => '45%'],
                ['titulo' => 'Marca', 'largura' => '30%'],
                ['titulo' => 'Veículos', 'largura' => '15%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($m) => [$m->codigo, $m->descricao, $marca($m) ?: '—', $m->qtd_veiculos ?? 0], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de modelos de veículos', $colunas, $linhas, $descricaoFiltros);
        }

        $linhas = [['Código', 'Descrição', 'Código da marca', 'Marca', 'Veículos']];
        foreach ($dados->data as $m) {
            $linhas[] = [$m->codigo, $m->descricao, $m->marca_id ?? '', $marca($m), $m->qtd_veiculos ?? 0];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Modelos de veículos', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
