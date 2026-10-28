<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Regions extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > Clientes > 347 - Regiões
    private const PERMISSAO_CONSULTAR = '347.01';
    private const PERMISSAO_NOVO = '347.02';
    private const PERMISSAO_ALTERAR = '347.03';
    private const PERMISSAO_EXCLUIR = '347.04';
    private const PERMISSAO_RELATORIOS = '347.05';

    private const ORDENACOES = ['codigo', 'nome'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Regiões",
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
            return redirect()->to(base_url('general/regions'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'general/regions') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/regions/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/regions/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/regions/create.js';
        return $this->tela('general/regions/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/regions/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/regions/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/regions/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/regions/form');
    }

    /**
     * Exporta as regiões com os mesmos filtros e ordem da listagem.
     * GET general/regions/exportar/{csv|xlsx|pdf}?texto=&ordem=&direcao=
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

        $texto = trim((string) $this->request->getGet('texto'));
        $ordem = in_array($this->request->getGet('ordem'), self::ORDENACOES, true) ? $this->request->getGet('ordem') : 'nome';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'regiao/', [
            'http_errors' => false,
            'query' => ['texto' => $texto, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de regiões agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'regioes-' . date('Ymd-Hi');
        $descricaoFiltros = $texto !== '' ? 'Busca: "' . $texto . '"' : 'Todas as regiões';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Região', 'largura' => '68%'],
                ['titulo' => 'Sub-regiões', 'largura' => '20%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [$r->codigo, $r->nome, $r->qtd_subregioes ?? 0], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de regiões', $colunas, $linhas, $descricaoFiltros);
        }

        $linhas = [['Código', 'Região', 'Sub-regiões']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $r->nome, $r->qtd_subregioes ?? 0];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Regiões', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
