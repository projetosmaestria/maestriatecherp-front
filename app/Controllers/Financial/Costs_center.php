<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Costs_center extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Financeiro > Cadastros > 146 - Centros de custo
    private const PERMISSAO_CONSULTAR = '146.01';
    private const PERMISSAO_NOVO = '146.02';
    private const PERMISSAO_ALTERAR = '146.03';
    private const PERMISSAO_EXCLUIR = '146.04';
    private const PERMISSAO_RELATORIOS = '146.05';

    private const ORDENACOES = ['codigo', 'nome', 'ativo', 'qtd_lancamentos'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Centros de custo",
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
            return redirect()->to(base_url('financial/costs_center'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'financial/costs_center') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/financial/costs_center/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/costs_center/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/costs_center/create.js';
        return $this->tela('financial/costs_center/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/costs_center/edit.js';
        $this->context['id'] = $id;
        return $this->tela('financial/costs_center/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/costs_center/view.js';
        $this->context['id'] = $id;
        return $this->tela('financial/costs_center/form');
    }

    /**
     * Exporta centros de custo com os mesmos filtros e ordem da listagem.
     * GET financial/costs_center/exportar/{csv|xlsx|pdf}?texto=&ativo=&ordem=&direcao=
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

        $resposta = $this->curl->request('GET', 'centro_custo/', [
            'http_errors' => false,
            'query' => [
                'texto' => $g('texto'), 'ativo' => $ativo,
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de centros de custo agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'centros-de-custo-' . date('Ymd-Hi');
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$ativo] ?? 'Ativos e inativos'];
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        $descricaoFiltros = implode(' · ', $partes);
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Centro de custo', 'largura' => '56%'],
                ['titulo' => 'Lançamentos', 'largura' => '17%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '15%'],
            ];
            $linhas = array_map(fn($r) => [$r->codigo, $r->nome, $r->qtd_lancamentos ?? 0, $situacao($r)], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de centros de custo', $colunas, $linhas, $descricaoFiltros);
        }

        $linhas = [['Código', 'Centro de custo', 'Lançamentos', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $r->nome, $r->qtd_lancamentos ?? 0, $situacao($r)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Centros de custo', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
