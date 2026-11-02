<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Dre_models extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public function __construct() {
        $this->styles = [
            '/plugins/select2/css/select2.min.css',
            '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-buttons/js/dataTables.buttons.min.js',
            '/plugins/datatables-buttons/js/buttons.bootstrap4.min.js',
            '/plugins/jszip/jszip.min.js',
            '/plugins/pdfmake/vfs_fonts.js',
            '/plugins/datatables-buttons/js/buttons.html5.min.js',
            '/plugins/datatables-buttons/js/buttons.print.min.js',
            '/plugins/datatables-buttons/js/buttons.colVis.min.js',
            '/plugins/datatables-buttons/js/pdfmake.min.js',
            '/plugins/datatables-buttons/js/vfs_fonts.js',
            '/plugins/moment/moment.min.js',
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js'
        ];

        $this->scripts_m = [];

        $this->context = [
            'pagetitle' => "Modelos de DRE",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    // Parâmetros > Colaboradores > Configurar Permissões > Financeiro > Movimentação > 1005 - Modelos de DRE
    private const PERMISSAO_CONSULTAR = '1005.01';
    private const PERMISSAO_RELATORIOS = '1005.05';
    private const PERMISSAO_NOVO = '1005.02';
    private const PERMISSAO_ALTERAR = '1005.03';

    /**
     * Redireciona com a mensagem padrão de permissão quando o colaborador não tem o código informado.
     * Sem acesso à listagem, volta para a página anterior (ou para a escolha de módulos).
     */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('financial/dre_models'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/dre_models') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/dre_models/index.js';
        $this->scripts_m[] = '/dist/js/helpers/filters.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/dre_models/index', $this->context);
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/financial/dre_models/create.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/dre_models/form', $this->context);
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/financial/dre_models/edit.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('financial/dre_models/form', $this->context);
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/financial/dre_models/view.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('financial/dre_models/form', $this->context);
    }

    /**
     * Exporta os modelos de DRE com os mesmos filtros e ordem da listagem.
     * GET financial/dre_models/exportar/{csv|xlsx|pdf}?texto=&ativo=&ordem=&direcao=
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

        $ativo = (string) ($this->request->getGet('ativo') ?? 'S');
        $filtros = [
            'texto' => trim((string) $this->request->getGet('texto')),
            'ativo' => in_array($ativo, ['S', 'N'], true) ? $ativo : '',
        ];
        $ordem = in_array($this->request->getGet('ordem'), ['codigo', 'nome', 'descricao', 'data_cadastro', 'ativo'], true) ? $this->request->getGet('ordem') : 'codigo';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'dre_modelo/', [
            'http_errors' => false,
            'query' => [
                'texto'  => $filtros['texto'],
                'ativo'  => $filtros['ativo'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de modelos de DRE agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'modelos-de-dre-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Modelo', 'largura' => '30%'],
                ['titulo' => 'Descrição', 'largura' => '40%'],
                ['titulo' => 'Cadastro', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '11%'],
            ];
            $linhas = array_map(fn($m) => [
                $m->codigo,
                $m->nome,
                $m->descricao ?: '—',
                self::data($m->data_cadastro ?? null) ?: '—',
                self::situacao($m->ativo ?? ''),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Modelos de DRE', $colunas, $linhas, $descricaoFiltros);
        }

        $linhas = [['Código', 'Nome do modelo', 'Descrição', 'Data de cadastro', 'Situação']];
        foreach ($dados->data as $m) {
            $linhas[] = [$m->codigo, $m->nome, $m->descricao ?? '', self::data($m->data_cadastro ?? null), self::situacao($m->ativo ?? '')];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Modelos de DRE', $linhas, $descricaoFiltros);
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$filtros['ativo']] ?? 'Ativos e inativos'];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        return implode(' · ', $partes);
    }

    private static function situacao($ativo, string $genero = 'o'): string
    {
        return $ativo === 'S' ? 'Ativ' . $genero : 'Inativ' . $genero;
    }

    // Datas "0000-00-00" ficam em branco
    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime($data)) : '';
    }

}
