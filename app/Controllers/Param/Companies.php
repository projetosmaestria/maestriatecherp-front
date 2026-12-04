<?php

namespace App\Controllers\Param;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Parâmetros > Empresas (tabela empresas do SAX desktop).
 * A criação de empresa é feita pelo suporte (SAX desktop): o botão "Nova empresa" aparece e avisa.
 * O CNPJ não é alterado pelo Maestria ERP; ativar/inativar só supervisor (a API confere tudo de novo).
 */
class Companies extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Supervisor > 315 - Cadastro/parâmetros de empresas
    private const PERMISSAO_CONSULTAR = '315.01';
    private const PERMISSAO_ALTERAR = '315.03';
    private const PERMISSAO_EXCLUIR = '315.04';
    private const PERMISSAO_RELATORIOS = '315.05';
    private const ORDENACOES = ['nome', 'razao_social', 'codigo', 'cnpj', 'cidade', 'regime', 'situacao'];

    public const REGIMES = ['S' => 'Simples Nacional', 'SE' => 'Simples Nacional (excesso de sublimite)', 'N' => 'Regime normal'];
    public const ATIVIDADES = ['D' => 'Distribuidora', 'I' => 'Indústria', 'O' => 'O.N.G.', 'M' => 'Órgão público municipal', 'E' => 'Órgão público estadual', 'F' => 'Órgão público federal', 'P' => 'Prestadora de serviços', 'R' => 'Revendedora', 'U' => '(Outro)'];
    public const LUCROS = ['P' => 'Presumido', 'R' => 'Real'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => "Empresas",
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
            return redirect()->to(base_url('param/companies'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'param/companies') === false ? $anterior : base_url('modulos'));
    }

    private function permissoesTela(): array
    {
        return ['pode_excluir' => has_permission(self::PERMISSAO_EXCLUIR), 'supervisor' => (acesso_usuario()['supervisor'] ?? 'N') === 'S'];
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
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
            '/plugins/inputmask/jquery.inputmask.min.js'
        );
        $this->scripts_m[] = '/dist/js/param/companies/index.js';
        $this->context['estados'] = get_uf();
        $this->context['regimes'] = self::REGIMES;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('param/companies/index');
    }

    // A criação de empresa é feita pelo suporte (SAX desktop): o acesso direto volta para a listagem com o aviso
    public function create() {
        session()->setFlashdata('error_permissao', 'A criação de empresas ainda não é feita pelo Maestria ERP: ela envolve o certificado digital, as séries, as transações e a liberação do CNPJ no login. Peça ao suporte da MaestriaTech ou cadastre pelo SAX desktop.');
        return redirect()->to(base_url('param/companies'));
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/param/companies/edit.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/param/companies/view.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    private function formulario() {
        $this->scripts[] = '/plugins/inputmask/jquery.inputmask.min.js';
        $this->context['estados'] = get_uf();
        $this->context['regimes'] = self::REGIMES;
        $this->context['atividades'] = self::ATIVIDADES;
        $this->context['lucros'] = self::LUCROS;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('param/companies/form');
    }

    public function campos($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/param/companies/campos.js';
        $this->context['id'] = $id;
        return $this->tela('param/companies/campos');
    }

    public function parameters($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
        $this->scripts_m[] = '/dist/js/param/companies/parametros.js';
        $this->context['id'] = $id;
        return $this->tela('param/companies/parametros');
    }

    public function parametros($id) {
        return $this->parameters($id);
    }

    /**
     * Exporta as empresas com os mesmos filtros e ordem da listagem (sem nenhum segredo: a API não devolve).
     * GET param/companies/exportar/{csv|xlsx|pdf}?texto=&situacao=&estado=&cidade=&regime=&avancado=&colunas=&ordem=&direcao=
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

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $filtros = [
            'texto' => $g('texto'),
            'situacao' => in_array($g('situacao'), ['A', 'I'], true) ? $g('situacao') : '',
            'estado' => preg_match('/^[A-Z]{2}$/', $g('estado')) ? $g('estado') : '',
            'cidade' => $g('cidade'),
            'regime' => array_key_exists($g('regime'), self::REGIMES) ? $g('regime') : '',
            'avancado' => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = $g('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'nome';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'empresa/lista', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter($filtros + ['colunas' => $colunas], fn($v) => $v !== '') + [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação de empresas agora. Volte e tente novamente.');
        }

        $partes = [];
        if ($filtros['situacao'] !== '') $partes[] = 'Situação: ' . ($filtros['situacao'] === 'A' ? 'ativas' : 'inativas');
        if ($filtros['estado'] !== '') $partes[] = 'UF: ' . $filtros['estado'];
        if ($filtros['cidade'] !== '') $partes[] = 'Cidade: "' . $filtros['cidade'] . '"';
        if ($filtros['regime'] !== '') $partes[] = 'Regime: ' . self::REGIMES[$filtros['regime']];
        if ($filtros['texto'] !== '') $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if ($filtros['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Todas as empresas';

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'empresas-' . date('Ymd-Hi');
        $nome = fn($e) => $e->nome_fantasia ?: $e->razao_social;
        $situacao = fn($e) => $e->situacao === 'I' ? 'Inativa' : 'Ativa';
        $dataBr = fn($d) => $d ? implode('/', array_reverse(explode('-', substr($d, 0, 10)))) : '';

        if ($formato === 'pdf') {
            $cols = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Empresa', 'largura' => '34%'],
                ['titulo' => 'CNPJ / IE', 'largura' => '20%', 'classe' => 'num'],
                ['titulo' => 'Cidade', 'largura' => '18%'],
                ['titulo' => 'Regime', 'largura' => '14%'],
                ['titulo' => 'Situação', 'largura' => '8%'],
            ];
            $linhas = array_map(fn($e) => [
                $e->codigo,
                ['texto' => $nome($e), 'sub' => $e->nome_fantasia && $e->razao_social !== $e->nome_fantasia ? $e->razao_social : ''],
                ['texto' => $e->cnpj ?: '—', 'sub' => $e->inscricao ? 'IE ' . $e->inscricao : ''],
                trim(($e->cidade ?? '') . ($e->estado ? ' - ' . $e->estado : '')) ?: '—',
                $e->regime_texto ?: '—',
                $situacao($e),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de empresas', $cols, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('empresas', explode(',', $colunas), $dados->data, $colunasTexto, [
                'empresa' => fn($c) => [['Nome fantasia', fn($e) => (string) ($e->nome_fantasia ?? ''), false], ['Razão social', fn($e) => (string) ($e->razao_social ?? ''), false]],
                'cnpj' => fn($c) => [['CNPJ', fn($e) => (string) ($e->cnpj ?? ''), true]],
                'cidade' => fn($c) => [['Cidade', fn($e) => (string) ($e->cidade ?? ''), false], ['UF', fn($e) => (string) ($e->estado ?? ''), false]],
                'situacao' => fn($c) => [[$c->rotulo, $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Empresas', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Nome fantasia', 'Razão social', 'Nome reduzido', 'CNPJ', 'Inscrição estadual', 'Cidade', 'UF', 'Telefone', 'E-mail', 'Regime tributário', 'Tipo da empresa', 'Vencimento do certificado', 'Situação']];
        foreach ($dados->data as $e) {
            $linhas[] = [$e->codigo, $e->nome_fantasia, $e->razao_social, $e->nome_reduz, $e->cnpj, $e->inscricao, $e->cidade, $e->estado, $e->telefone, $e->email,
                $e->regime_texto, $e->atividade_texto, $dataBr($e->vencimento_certificado), $situacao($e)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Empresas', $linhas, $descricaoFiltros, [4, 5], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
