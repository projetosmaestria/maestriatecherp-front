<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Cadastros > Tabela de isenção e redução do IR mensal (SAX desktop:
 * _Shared/forms_cadastro/u_cadastrotabelareducao.pas e forms_consulta/u_consultatabelareducao.pas). Monta as páginas e
 * a exportação; a listagem e a gravação são feitas pelo JS na API (/tabela_reducao), que confere as permissões de novo.
 */
class Income_tax_reductions extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // O desktop usa a mesma permissão da tabela do IR - pessoa física:
    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Cadastros > 447 - Tabela IR PF.
    // A 447 não tem a função Relatórios: a exportação usa a de consulta.
    private const PERMISSAO_CONSULTAR = '447.01';
    private const PERMISSAO_NOVO = '447.02';
    private const PERMISSAO_ALTERAR = '447.03';
    private const PERMISSAO_EXCLUIR = '447.04';

    private const ORDENACOES = ['codigo', 'vigencia_inicial', 'vigencia_final', 'situacao', 'valor_reducao', 'indice_reducao', 'faixas', 'isencao_ate', 'reducao_ate', 'desconto_simplificado'];
    private const SITUACOES = ['V' => 'Vigente', 'F' => 'Futura', 'E' => 'Encerrada'];
    private const TELA = 'realty/income_tax_reductions';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Tabela de isenção e redução do IR",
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
        $this->scripts_m[] = '/dist/js/realty/income_tax_reductions/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/income_tax_reductions/index');
    }

    /** Nova tabela; com ?origem=<código>, vem preenchida com os valores e as faixas dessa tabela ("Duplicar"). */
    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $origem = (string) $this->request->getGet('origem');
        if (preg_match('/^\d+$/', $origem)) {
            $this->context['origem'] = $origem;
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
     * Exporta as tabelas com os mesmos filtros e ordem da listagem. O PDF traz as faixas de cada tabela.
     * GET realty/income_tax_reductions/exportar/{csv|xlsx|pdf}?texto=&situacao=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $situacao = (string) $this->request->getGet('situacao');
        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'situacao' => isset(self::SITUACOES[$situacao]) ? $situacao : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'vigencia_inicial';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'tabela_reducao/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $colunas, 'situacao' => $filtros['situacao'],
                'com_faixas' => $formato === 'pdf' ? '1' : '',
            ], fn($v) => $v !== '') + [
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
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação das tabelas de redução do IR agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'tabelas-reducao-ir-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $data = fn($d) => !empty($d) && substr($d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr($d, 0, 10))) : '';
        $situacaoNome = fn($t) => self::SITUACOES[$t->situacao] ?? (string) $t->situacao;
        $valor = fn($v) => $v === null || $v === '' ? '' : (float) $v;

        if ($formato === 'pdf') {
            $corpo = view('realty/income_tax_reductions/relatorio_pdf', ['tabelas' => $dados->data]);
            $estilos = '.tabela-ir { margin: 12px 0 4px; padding: 4px 6px; background: #e8edf3; border-left: 3px solid #3d5170; page-break-after: avoid; }
                .tabela-ir-titulo { font-weight: bold; font-size: 9pt; }
                table.lista.faixas { margin-bottom: 6px; }';
            return $exportacao->pdf($arquivo, 'Tabelas de isenção e redução do IR mensal', [], [], $descricaoFiltros, 'portrait',
                ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($dados->data)]);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('tabelas_reducao', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'            => fn($c) => [['Código', fn($t) => (int) $t->codigo, false]],
                'vigencia'          => fn($c) => [['Início da vigência', fn($t) => $data($t->data_vigencia_inicial), false], ['Fim da vigência', fn($t) => $data($t->data_vigencia_final), false]],
                'situacao_vigencia' => fn($c) => [[$c->rotulo, $situacaoNome, false]],
                'indice'            => fn($c) => [[$c->rotulo, fn($t) => $valor($t->{$c->dado} ?? null), false]],
                'contagem'          => fn($c) => [[$c->rotulo, fn($t) => (int) ($t->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Tabelas de redução do IR', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Início da vigência', 'Fim da vigência', 'Situação', 'Valor da redução', 'Índice de redução',
            'Redução total até', 'Redução parcial até', 'Desconto simplificado', 'Faixas']];
        foreach ($dados->data as $t) {
            $linhas[] = [$t->codigo, $data($t->data_vigencia_inicial), $data($t->data_vigencia_final), $situacaoNome($t), $valor($t->valor_reducao),
                $valor($t->indice_reducao), $valor($t->isencao_ate), $valor($t->reducao_ate), $valor($t->desconto_simplificado), (int) $t->qtd_faixas];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Tabelas de redução do IR', $linhas, $descricaoFiltros, [], 'B2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['situacao'] !== '') {
            $partes[] = 'Situação: ' . self::SITUACOES[$filtros['situacao']];
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as tabelas';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/realty/income_tax_reductions/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/income_tax_reductions/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
