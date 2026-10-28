<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Groups extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > Produtos > 011 - Grupos
    private const PERMISSAO_CONSULTAR = '011.01';
    private const PERMISSAO_NOVO = '011.02';
    private const PERMISSAO_ALTERAR = '011.03';
    private const PERMISSAO_EXCLUIR = '011.04';
    private const PERMISSAO_RELATORIOS = '011.05';

    private const ORDENACOES = ['codigo', 'nome', 'ativo', 'qtd_produtos', 'qtd_subgrupos'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Grupos de produtos",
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
            return redirect()->to(base_url('general/groups'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'general/groups') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/groups/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/groups/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/groups/create.js';
        return $this->tela('general/groups/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/groups/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/groups/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/groups/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/groups/form');
    }

    /**
     * Exporta grupos de produtos com os mesmos filtros e ordem da listagem.
     * GET general/groups/exportar/{csv|xlsx|pdf}?texto=&ativo=&ordem=&direcao=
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
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'grupo/', [
            'http_errors' => false,
            'query' => [
                'texto' => $g('texto'), 'ativo' => $ativo,
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de grupos de produtos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'grupos-de-produtos-' . date('Ymd-Hi');
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$ativo] ?? 'Ativos e inativos'];
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        $descricaoFiltros = implode(' · ', $partes);
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Grupo', 'largura' => '40%'],
                ['titulo' => 'Nome reduzido', 'largura' => '20%'],
                ['titulo' => 'Subgrupos', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Produtos', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($r) => [$r->codigo, $r->nome, $r->nome_reduzido ?? '', $r->qtd_subgrupos ?? 0, $r->qtd_produtos ?? 0, $situacao($r)], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de grupos de produtos', $colunas, $linhas, $descricaoFiltros);
        }

        $linhas = [['Código', 'Grupo', 'Nome reduzido', 'Subgrupos', 'Produtos', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $r->nome, $r->nome_reduzido ?? '', $r->qtd_subgrupos ?? 0, $r->qtd_produtos ?? 0, $situacao($r)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Grupos', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
