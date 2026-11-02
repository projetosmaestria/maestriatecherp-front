<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Subgroups extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > Produtos > 012 - Subgrupos
    private const PERMISSAO_CONSULTAR = '012.01';
    private const PERMISSAO_NOVO = '012.02';
    private const PERMISSAO_ALTERAR = '012.03';
    private const PERMISSAO_EXCLUIR = '012.04';
    private const PERMISSAO_RELATORIOS = '012.05';

    private const ORDENACOES = ['codigo', 'descricao', 'grupo_nome', 'ativo', 'qtd_produtos'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Subgrupos de produtos",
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
            return redirect()->to(base_url('general/subgroups'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/subgroups') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/subgroups/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/subgroups/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/subgroups/create.js';
        // Aberto a partir do grupo (botão "Novo subgrupo")
        $this->context['grupo_inicial'] = (int) $this->request->getGet('grupo') ?: '';
        return $this->tela('general/subgroups/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/subgroups/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/subgroups/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/subgroups/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/subgroups/form');
    }

    /**
     * Exporta subgrupos de produtos com os mesmos filtros e ordem da listagem.
     * GET general/subgroups/exportar/{csv|xlsx|pdf}?texto=&ativo=&cod_grupo=&grupo=&ordem=&direcao=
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
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'grupo_nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $grupo = (int) $g('cod_grupo');

        $resposta = $this->curl->request('GET', 'subgrupo/', [
            'http_errors' => false,
            'query' => [
                'texto' => $g('texto'), 'ativo' => $ativo,
                'cod_grupo' => $grupo ?: '',
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de subgrupos de produtos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'subgrupos-de-produtos-' . date('Ymd-Hi');
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$ativo] ?? 'Ativos e inativos'];
        if ($grupo) {
            $partes[] = 'Grupo: ' . ($g('grupo') !== '' ? $g('grupo') : $grupo);
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        $descricaoFiltros = implode(' · ', $partes);
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Grupo', 'largura' => '30%'],
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Subgrupo', 'largura' => '32%'],
                ['titulo' => 'Produtos', 'largura' => '15%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '15%'],
            ];
            $linhas = array_map(fn($r) => [$r->grupo_nome ?? '', $r->codigo, $r->descricao, $r->qtd_produtos ?? 0, $situacao($r)], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de subgrupos de produtos', $colunas, $linhas, $descricaoFiltros);
        }

        $linhas = [['Grupo', 'Código no grupo', 'Subgrupo', 'Descrição reduzida', 'Produtos', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->grupo_nome ?? '', $r->codigo, $r->descricao, $r->descricao_reduzida ?? '', $r->qtd_produtos ?? 0, $situacao($r)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Subgrupos', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
