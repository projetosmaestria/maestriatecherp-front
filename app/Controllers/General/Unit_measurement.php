<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Unit_measurement extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > Produtos > 1003 - Unidades de medida
    private const PERMISSAO_CONSULTAR = '1003.01';
    private const PERMISSAO_NOVO = '1003.02';
    private const PERMISSAO_ALTERAR = '1003.03';
    private const PERMISSAO_EXCLUIR = '1003.04';
    private const PERMISSAO_RELATORIOS = '1003.05';

    private const ORDENACOES = ['codigo', 'sigla', 'descricao', 'ativo', 'qtd_produtos'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Unidades de medida",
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
            return redirect()->to(base_url('general/unit_measurement'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'general/unit_measurement') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/unit_measurement/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/unit_measurement/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/unit_measurement/create.js';
        return $this->tela('general/unit_measurement/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/unit_measurement/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/unit_measurement/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/unit_measurement/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/unit_measurement/form');
    }

    /**
     * Exporta unidades de medida com os mesmos filtros e ordem da listagem.
     * GET general/unit_measurement/exportar/{csv|xlsx|pdf}?texto=&ativo=&ordem=&direcao=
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
        $ativo = in_array($g('ativo'), ['S', 'N', ''], true) ? $g('ativo') : 'S';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'sigla';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'unidade_medida/', [
            'http_errors' => false,
            'query' => [
                'texto' => $g('texto'), 'ativo' => $ativo,
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de unidades de medida agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'unidades-de-medida-' . date('Ymd-Hi');
        $partes = [['S' => 'Ativas', 'N' => 'Inativas'][$ativo] ?? 'Ativas e inativas'];
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        $descricaoFiltros = implode(' · ', $partes);
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativa' : 'Ativa';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Sigla', 'largura' => '10%'],
                ['titulo' => 'Descrição', 'largura' => '35%'],
                ['titulo' => 'Sigla trib.', 'largura' => '12%'],
                ['titulo' => 'Descrição tributária', 'largura' => '23%'],
                ['titulo' => 'Produtos', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '10%'],
            ];
            $linhas = array_map(fn($r) => [$r->sigla, $r->descricao, $r->sigla_unidade_tributaria ?? '', $r->descricao_unidade_tributaria ?? '', $r->qtd_produtos ?? 0, $situacao($r)], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de unidades de medida', $colunas, $linhas, $descricaoFiltros);
        }

        $linhas = [['Código', 'Sigla', 'Descrição', 'Sigla tributária', 'Descrição tributária', 'Tipo de medida (CT-e)', 'Usa balança', 'Produtos', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $r->sigla, $r->descricao, $r->sigla_unidade_tributaria ?? '', $r->descricao_unidade_tributaria ?? '', $r->tipo_medida ?? '', ($r->utiliza_balanca ?? 'N') === 'S' ? 'Sim' : 'Não', $r->qtd_produtos ?? 0, $situacao($r)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Unidades de medida', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
