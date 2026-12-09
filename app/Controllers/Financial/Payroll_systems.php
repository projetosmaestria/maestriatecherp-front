<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cadastros > Sistemas de folha (SAX desktop: Financeiro > Gestão de Pessoal > Cadastro de Sistema Folha,
 * FINANCEIRO/SistemaFolha.pas e CadSistemaFolha.pas).
 * Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API (/sistema_folha), que confere
 * as permissões de novo. O desktop não confere permissão nesta tela: a listagem, a visualização e a exportação
 * ficam livres, e incluir, alterar e excluir usam as funções do item 139 (Holerites > Vencimentos/descontos).
 */
class Payroll_systems extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Financeiro > Pagamentos > Holerites > 139 - Vencimentos/descontos
    private const PERMISSAO_NOVO = '139.02';
    private const PERMISSAO_ALTERAR = '139.03';
    private const PERMISSAO_EXCLUIR = '139.04';

    private const ORDENACOES = ['codigo', 'descricao', 'layout'];
    private const TELA = 'financial/payroll_systems';
    // Layouts da importação da planilha de holerites do desktop (pela descrição do sistema)
    private const LAYOUTS = ['dominio' => 'Domínio', 'pholha' => 'Pholha', 'questor' => 'Questor'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Sistemas de folha",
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
        return redirect()->to(base_url(self::TELA));
    }

    public function index() {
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
        $this->scripts_m[] = '/dist/js/financial/payroll_systems/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/payroll_systems/index');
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
        return $this->formulario('view', $id);
    }

    /**
     * Exporta os sistemas com os mesmos filtros e ordem da listagem.
     * GET financial/payroll_systems/exportar/{csv|xlsx|pdf}?texto=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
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

        $resposta = $this->curl->request('GET', 'sistema_folha/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado']], fn($v) => $v !== '') + [
                // O relatório em PDF sempre mostra o uso nos vencimentos/descontos
                'colunas' => $formato === 'pdf' ? 'vencimentos' : $colunas,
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
        // Banco da empresa sem a tabela sistema_folha (desktop desatualizado)
        if ($resposta->getStatusCode() === 409) {
            return $this->response->setStatusCode(409)->setBody(strip_tags($dados->message ?? 'O banco desta empresa não tem o cadastro de sistemas de folha.'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de sistemas de folha agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'sistemas-folha-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $layout = fn($s) => self::LAYOUTS[$s->layout ?? ''] ?? 'Sem layout';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Sistema', 'largura' => '50%'],
                ['titulo' => 'Layout de importação', 'largura' => '20%'],
                ['titulo' => 'Vencimentos/descontos', 'largura' => '20%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($s) => [$s->codigo, $s->descricao, $layout($s), (int) ($s->col_vencimentos ?? 0)], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de sistemas de folha', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('sistemas_folha', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'   => fn($c) => [[$c->rotulo === 'Cód.' ? 'Código' : $c->rotulo, fn($s) => (int) $s->codigo, false]],
                'sistema'  => fn($c) => [['Sistema', fn($s) => (string) $s->descricao, true]],
                'layout'   => fn($c) => [[$c->rotulo, $layout, true]],
                'contagem' => fn($c) => [[$c->rotulo, fn($s) => (int) ($s->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Sistemas de folha', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Sistema', 'Layout de importação']];
        foreach ($dados->data as $s) {
            $linhas[] = [$s->codigo, $s->descricao, $layout($s)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Sistemas de folha', $linhas, $descricaoFiltros, [2, 3], 'C2');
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
        return $partes ? implode(' · ', $partes) : 'Todos os sistemas de folha';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/financial/payroll_systems/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('financial/payroll_systems/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
