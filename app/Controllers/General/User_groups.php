<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class User_groups extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > 407 - Grupos de Usuários
    private const PERMISSAO_CONSULTAR = '407.01';
    private const PERMISSAO_NOVO = '407.02';
    private const PERMISSAO_ALTERAR = '407.03';
    private const PERMISSAO_EXCLUIR = '407.04';
    private const PERMISSAO_RELATORIOS = '407.05';
    private const PERMISSAO_PERMISSOES = '407.06';

    private const ORDENACOES = ['codigo', 'descricao', 'ativo', 'data_cadastro', 'qtd_permissoes', 'qtd_colaboradores'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Grupos de usuários",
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
            return redirect()->to(base_url('general/user_groups'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/user_groups') === false ? $anterior : base_url('modulos'));
    }

    private function permissoesTela(): array
    {
        return [
            'pode_alterar'    => has_permission(self::PERMISSAO_ALTERAR),
            'pode_excluir'    => has_permission(self::PERMISSAO_EXCLUIR),
            'pode_permissoes' => has_permission(self::PERMISSAO_PERMISSOES),
        ];
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        // Filtro avançado: escolha de campos e valores com busca (select2)
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        $this->scripts_m[] = '/dist/js/general/user_groups/index.js';
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/user_groups/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/user_groups/create.js';
        $this->context['permissoes'] = $this->permissoesTela();
        // Duplicar (?origem=<código>): o novo cadastro vem preenchido com os dados e as permissões do grupo de origem
        $origem = (string) $this->request->getGet('origem');
        if ($origem !== '' && preg_match('/^[A-Za-z0-9]{1,40}$/', $origem) && $this->context['permissoes']['pode_permissoes']) {
            $this->context['origem'] = $origem;
        }
        return $this->tela('general/user_groups/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/user_groups/edit.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/user_groups/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/user_groups/view.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/user_groups/form');
    }

    /**
     * "Permissões de Acesso" do grupo (menu de contexto do desktop, 407.06): a árvore de permissões do grupo, sem
     * precisar da permissão Alterar (407.03), e a opção de atualizar os colaboradores do grupo (só supervisor).
     */
    public function permissions($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_PERMISSOES)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/user_groups/permissions.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        $this->context['eh_supervisor'] = (acesso_usuario()['supervisor'] ?? 'N') === 'S';
        return $this->tela('general/user_groups/form');
    }

    /**
     * Exporta os grupos com os mesmos filtros e ordem da listagem.
     * GET general/user_groups/exportar/{csv|xlsx|pdf}?texto=&ativo=&ordem=&direcao=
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
            'texto' => trim((string) $this->request->getGet('texto')),
            'ativo' => in_array($this->request->getGet('ativo'), ['S', 'N', ''], true) ? (string) $this->request->getGet('ativo') : 'S',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'grupo_usuario/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto'  => $filtros['texto'],
                'ativo'  => $filtros['ativo'],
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
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de grupos de usuários agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'grupos-de-usuarios-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $situacao = fn($g) => ($g->ativo ?? '') === 'S' ? 'Ativo' : 'Inativo';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Grupo de usuários', 'largura' => '44%'],
                ['titulo' => 'Permissões', 'largura' => '14%', 'classe' => 'num'],
                ['titulo' => 'Colaboradores', 'largura' => '14%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '10%'],
                ['titulo' => 'Cadastro', 'largura' => '10%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($g) => [
                $g->codigo,
                $g->descricao,
                $g->qtd_permissoes ?? 0,
                $g->qtd_colaboradores ?? 0,
                $situacao($g),
                self::data($g->data_cadastro ?? null),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de grupos de usuários', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('grupos_usuario', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'   => fn($c) => [['Código', fn($g) => (string) $g->codigo, false]],
                'grupo'    => fn($c) => [['Descrição', fn($g) => (string) $g->descricao, false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($g) => (int) ($g->{$c->dado} ?? 0), false]],
                'data'     => fn($c) => [[$c->rotulo, fn($g) => self::data($g->{$c->dado} ?? null), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Grupos de usuários', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Descrição', 'Permissões concedidas', 'Colaboradores no grupo', 'Situação', 'Data de cadastro']];
        foreach ($dados->data as $g) {
            $linhas[] = [
                $g->codigo,
                $g->descricao,
                $g->qtd_permissoes ?? 0,
                $g->qtd_colaboradores ?? 0,
                $situacao($g),
                self::data($g->data_cadastro ?? null),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Grupos de usuários', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$filtros['ativo']] ?? 'Ativos e inativos'];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if (($filtros['avancado'] ?? '') !== '') {
            $partes[] = 'Filtro avançado: ' . ($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'aplicado');
        }
        return implode(' · ', $partes);
    }

    // Datas "0000-00-00" do desktop ficam em branco
    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime($data)) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
