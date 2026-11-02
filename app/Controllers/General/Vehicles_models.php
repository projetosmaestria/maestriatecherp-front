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

    private const ORDENACOES = ['codigo', 'descricao', 'marca', 'veiculos'];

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

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/vehicles_models'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/vehicles_models') === false ? $anterior : base_url('modulos'));
    }

    private function permissoesTela(): array
    {
        return [
            'pode_excluir'   => has_permission(self::PERMISSAO_EXCLUIR),
        ];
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
        $this->scripts_m[] = '/dist/js/general/vehicles_models/index.js';
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles_models/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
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
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles_models/edit.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles_models/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles_models/view.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles_models/form');
    }

    /**
     * Exporta os modelos com os mesmos filtros e ordem da listagem.
     * GET general/vehicles_models/exportar/{csv|xlsx|pdf}?texto=&marca_id=&marca=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
            'texto'    => trim((string) $this->request->getGet('texto')),
            'marca_id' => (string) (int) $this->request->getGet('marca_id'),
            'marca'    => trim((string) $this->request->getGet('marca')),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'marca';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'modelo_veic/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto'    => $filtros['texto'],
                'marca_id' => $filtros['marca_id'] !== '0' ? $filtros['marca_id'] : '',
                'offset'   => 0,
                'limit'    => -1,
                'ordem'    => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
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
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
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

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('modelos_veiculos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'   => fn($c) => [[$c->rotulo === 'Cód.' ? 'Código' : $c->rotulo, fn($m) => (int) $m->codigo, false]],
                'modelo'   => fn($c) => [[$c->rotulo, fn($m) => (string) $m->descricao, false]],
                'marca'    => fn($c) => [['Código da marca', fn($m) => $m->marca_id ?? '', false], [$c->rotulo, $marca, false]],
                'veiculos' => fn($c) => [[$c->rotulo, fn($m) => (int) ($m->qtd_veiculos ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Modelos de veículos', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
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
