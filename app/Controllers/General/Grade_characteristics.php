<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Cadastros > Produtos > Características de grade (cor, tamanho, voltagem…) e seus valores. Listagem no padrão de
 * Fornecedores/Produtos (colunas escolhidas, filtro avançado, Mais ações), formulário único (valores com a estrutura do
 * item e a seção "Integrações") e exportação. Os dados vêm da API (/carac_grade).
 */
class Grade_characteristics extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Cadastros > Produtos > Grades > 057 - Características
    private const PERMISSAO_CONSULTAR = '057.01';
    private const PERMISSAO_NOVO = '057.02';
    private const PERMISSAO_ALTERAR = '057.03';
    private const PERMISSAO_EXCLUIR = '057.04';
    private const PERMISSAO_RELATORIOS = '057.05';

    private const ORDENACOES = ['codigo', 'descricao', 'ordem', 'qtd_valores', 'qtd_grades'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Características de grade",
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
            return redirect()->to(base_url('general/grade_characteristics'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/grade_characteristics') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/grade_characteristics/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/grade_characteristics/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/grade_characteristics/create.js';
        return $this->tela('general/grade_characteristics/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/grade_characteristics/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/grade_characteristics/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/grade_characteristics/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/grade_characteristics/form');
    }

    /**
     * Exporta as características de grade com os mesmos filtros (inclusive o avançado) e a ordem da listagem. Planilha e
     * CSV seguem as colunas escolhidas na grid; o PDF mantém o layout do relatório.
     * GET general/grade_characteristics/exportar/{csv|xlsx|pdf}?texto=&uso=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z0-9_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = $g('avancado') !== '' ? ['avancado' => $g('avancado')] : [];
        if (in_array($g('uso'), ['S', 'N'], true)) {
            $filtros['uso'] = $g('uso');
        }

        $resposta = $this->curl->request('GET', 'carac_grade/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => [
                'texto' => $g('texto'), 'valores' => 'S',
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ] + $filtros + ($colunas !== '' ? ['colunas' => $colunas] : []),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de características de grade agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'caracteristicas-de-grade-' . date('Ymd-Hi');
        $partes = [];
        if (isset($filtros['uso'])) {
            $partes[] = $filtros['uso'] === 'S' ? 'Em uso nas grades' : 'Sem uso nas grades';
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if (isset($filtros['avancado'])) {
            $partes[] = 'Filtro avançado: ' . ($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim');
        }
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Todas';
        $valores = fn($r) => implode(', ', array_map(fn($v) => trim((string) $v->valor), $r->valores ?? []));

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Código', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Característica', 'largura' => '20%'],
                ['titulo' => 'Ordem', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Valores', 'largura' => '55%'],
                ['titulo' => 'Grades', 'largura' => '12%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo,
                ['texto' => $r->descricao, 'sub' => trim((string) ($r->descricao_reduzida ?? ''))],
                $r->ordem ?? '',
                $valores($r),
                $r->qtd_grades ?? 0,
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de características de grade', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('caracteristicas_grade', explode(',', $colunas), $dados->data, $colunasTexto, [
                'caracteristica' => fn($c) => [
                    ['Código', fn($r) => (int) $r->codigo, false],
                    ['Característica', fn($r) => trim((string) ($r->descricao ?? '')), false],
                    ['Descrição reduzida', fn($r) => trim((string) ($r->descricao_reduzida ?? '')), false],
                ],
                'valores' => fn($c) => [
                    [$c->rotulo, $valores, false],
                ],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Características de grade', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Característica', 'Descrição reduzida', 'Ordem', 'Valores', 'Qtd. valores', 'Grades']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $r->descricao, $r->descricao_reduzida ?? '', $r->ordem ?? '', $valores($r), $r->qtd_valores ?? 0, $r->qtd_grades ?? 0];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Características de grade', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
