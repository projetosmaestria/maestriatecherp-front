<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil > Competências (SAX desktop: CONTABIL/forms_consulta/u_ConsultaCompetencia.pas e
 * forms_cadastro/u_cadastroCompetencia.pas). Monta as páginas e a exportação; a listagem, a gravação e o estorno do
 * encerramento são feitos pelo JS na API (/competencia), que confere as permissões de novo.
 *
 * Permissões como no desktop: a 163.01 (Competências > Consultar) abre a tela e libera incluir, alterar e excluir;
 * o estorno do encerramento usa a 176.01 (Apuração de Resultados). A apuração e o encerramento continuam no desktop.
 */
class Competences extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Contábil e Escrita > Contábil > 163 - Competências
    private const PERMISSAO_CONSULTAR = '163.01';
    // ... > 176 - Apuração de Resultados (a mesma da apuração no desktop)
    private const PERMISSAO_ESTORNAR = '176.01';

    private const ORDENACOES = ['periodo', 'empresa', 'situacao', 'data_apuracao', 'data_encerramento', 'data_cadastro', 'codigo'];
    private const SITUACOES = ['A' => 'Abertas', 'E' => 'Encerradas'];
    private const TELA = 'accounting/competences';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Competências",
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
        $this->scripts_m[] = '/dist/js/accounting/competences/index.js';
        return $this->tela('accounting/competences/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        return $this->formulario('create');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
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
     * Exporta as competências com os mesmos filtros e ordem da listagem.
     * GET accounting/competences/exportar/{csv|xlsx|pdf}?texto=&filial=&situacao=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        // O desktop não tem função de relatório própria: quem consulta a tela exporta
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $situacao = (string) $this->request->getGet('situacao');
        $filial = (string) $this->request->getGet('filial');
        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'filial'   => preg_match('/^\d+$/', $filial) ? $filial : '',
            'filial_texto' => trim((string) $this->request->getGet('filial_texto')),
            'situacao' => isset(self::SITUACOES[$situacao]) ? $situacao : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'periodo';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'competencia/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $colunas, 'filial' => $filtros['filial'], 'situacao' => $filtros['situacao'],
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
                ->setBody('Não foi possível gerar a exportação de competências agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'competencias-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $data = fn($iso) => $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
        $empresa = fn($r) => $r->filial ? $r->filial . ($r->empresa_nome ? ' - ' . $r->empresa_nome : '') : 'Sem empresa';
        $periodo = fn($r) => trim($r->mes_nome . ' de ' . $r->exercicio) . ' (' . $r->competencia . ')';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Competência', 'largura' => '22%'],
                ['titulo' => 'Empresa', 'largura' => '30%'],
                ['titulo' => 'Situação', 'largura' => '12%'],
                ['titulo' => 'Apuração', 'largura' => '12%'],
                ['titulo' => 'Encerramento', 'largura' => '12%'],
                ['titulo' => 'Cadastro', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($r) => [
                $periodo($r), $empresa($r), $r->situacao_nome, $data($r->data_apuracao), $data($r->data_encerramento), $data($r->data_cadastro),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de competências contábeis', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('competencias_contabeis', explode(',', $colunas), $dados->data, $colunasTexto, [
                'periodo'  => fn($c) => [['Mês/ano', fn($r) => (string) $r->competencia, true], ['Mês', fn($r) => (string) $r->mes_nome, false], ['Ano', fn($r) => (int) $r->exercicio, false]],
                'empresa'  => fn($c) => [[$c->rotulo, $empresa, false]],
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->situacao_nome, false]],
                'codigo'   => fn($c) => [['Código', fn($r) => (int) $r->codigo, false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Competências', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Mês/ano', 'Mês', 'Ano', 'Empresa', 'Situação', 'Apuração do resultado', 'Encerramento', 'Cadastro']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->competencia, $r->mes_nome, (int) $r->exercicio, $empresa($r), $r->situacao_nome, $data($r->data_apuracao), $data($r->data_encerramento), $data($r->data_cadastro)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Competências', $linhas, $descricaoFiltros, [1], 'B2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial'] === '0' ? 'sem empresa' : ($filtros['filial_texto'] !== '' ? $filtros['filial_texto'] : $filtros['filial']));
        }
        if ($filtros['situacao'] !== '') {
            $partes[] = self::SITUACOES[$filtros['situacao']];
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as competências';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/accounting/competences/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('accounting/competences/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
