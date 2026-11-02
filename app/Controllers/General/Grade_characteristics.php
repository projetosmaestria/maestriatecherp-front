<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Grade_characteristics extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > Produtos > Grades > 057 - Características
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
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js'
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
     * Exporta as características de grade com os mesmos filtros e ordem da listagem.
     * GET general/grade_characteristics/exportar/{csv|xlsx|pdf}?texto=&ordem=&direcao=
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
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'carac_grade/', [
            'http_errors' => false,
            'query' => [
                'texto' => $g('texto'), 'valores' => 'S',
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de características de grade agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'caracteristicas-de-grade-' . date('Ymd-Hi');
        $descricaoFiltros = $g('texto') !== '' ? 'Busca: "' . $g('texto') . '"' : 'Todas';
        $valores = fn($r) => implode(', ', array_map(fn($v) => $v->valor, $r->valores ?? []));

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Código', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Característica', 'largura' => '22%'],
                ['titulo' => 'Valores', 'largura' => '56%'],
                ['titulo' => 'Grades', 'largura' => '14%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [$r->codigo, $r->descricao, $valores($r), $r->qtd_grades ?? 0], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de características de grade', $colunas, $linhas, $descricaoFiltros);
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
