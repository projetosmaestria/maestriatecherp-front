<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Grades extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > Produtos > Grades > 300 - Cadastro
    private const PERMISSAO_CONSULTAR = '300.01';
    private const PERMISSAO_NOVO = '300.02';
    private const PERMISSAO_ALTERAR = '300.03';
    private const PERMISSAO_EXCLUIR = '300.04';
    private const PERMISSAO_RELATORIOS = '300.05';

    private const ORDENACOES = ['codigo', 'descricao', 'num_original', 'grupo_nome', 'marca_nome', 'qtd_variacoes', 'preco', 'ativo'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Grades",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'tipos' => Products::tiposProduto(),
            'origens' => Products::ORIGENS,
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
            return redirect()->to(base_url('general/grades'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'general/grades') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/grades/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/grades/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/grades/create.js';
        return $this->formulario();
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/grades/edit.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/grades/view.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    private function formulario() {
        return $this->tela('general/grades/form');
    }

    /**
     * Exporta grades com os mesmos filtros e ordem da listagem.
     * GET general/grades/exportar/{csv|xlsx|pdf}?texto=&ativo=&grupo=&marca=&ordem=&direcao=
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
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = [];
        foreach (['grupo', 'marca'] as $campo) {
            if ($g($campo) !== '' && ctype_digit($g($campo))) {
                $filtros[$campo] = $g($campo);
            }
        }

        $resposta = $this->curl->request('GET', 'grade/', [
            'http_errors' => false,
            'query' => [
                'texto' => $g('texto'), 'ativo' => $ativo,
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ] + $filtros,
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de grades agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'grades-' . date('Ymd-Hi');
        $partes = [['S' => 'Ativas', 'N' => 'Inativas'][$ativo] ?? 'Ativas e inativas'];
        foreach (['grupo' => 'Grupo', 'marca' => 'Marca'] as $campo => $rotulo) {
            if (isset($filtros[$campo])) {
                $nome = trim($g($campo . '_nome'));
                $partes[] = $rotulo . ': ' . ($nome !== '' ? $nome : $filtros[$campo]);
            }
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        $descricaoFiltros = implode(' · ', $partes);
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativa' : 'Ativa';
        $preco = fn($r) => number_format((float) ($r->preco ?? 0), 2, ',', '.');

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Código', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Grade', 'largura' => '30%'],
                ['titulo' => 'Referência', 'largura' => '11%'],
                ['titulo' => 'Grupo', 'largura' => '16%'],
                ['titulo' => 'Características', 'largura' => '14%'],
                ['titulo' => 'Variações', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Preço', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '6%'],
            ];
            $linhas = array_map(fn($r) => [$r->codigo, $r->descricao, $r->num_original ?? '', $r->grupo_nome ?? '', $r->eixos ?? '', $r->qtd_variacoes ?? 0, $preco($r), $situacao($r)], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de grades', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        $linhas = [['Código', 'Grade', 'Referência', 'Grupo', 'Subgrupo', 'Marca', 'Características', 'Variações', 'Variações ativas', 'Preço (tabela padrão)', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $r->descricao, $r->num_original ?? '', $r->grupo_nome ?? '', $r->subgrupo_nome ?? '', $r->marca_nome ?? '', $r->eixos ?? '', $r->qtd_variacoes ?? 0, $r->qtd_ativas ?? 0, (float) ($r->preco ?? 0), $situacao($r)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Grades', $linhas, $descricaoFiltros, ['C'], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
