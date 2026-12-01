<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Banks extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Aba Financeiro > Cadastros > 114 - Bancos
    private const PERMISSAO_CONSULTAR = '114.01';
    private const PERMISSAO_NOVO = '114.02';
    private const PERMISSAO_ALTERAR = '114.03';
    private const PERMISSAO_EXCLUIR = '114.04';
    private const PERMISSAO_RELATORIOS = '114.05';

    private const ORDENACOES = ['codigo', 'nome', 'ativo'];
    private const SITUACOES = ['S' => 'Ativos', 'N' => 'Inativos'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Bancos",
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
            return redirect()->to(base_url('financial/banks'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/banks') === false ? $anterior : base_url('financial/home'));
    }

    private function permissoesTela(): array
    {
        return [
            'pode_excluir' => has_permission(self::PERMISSAO_EXCLUIR),
        ];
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
        $this->scripts_m[] = '/dist/js/financial/banks/index.js';
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('financial/banks/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts[] = '/plugins/inputmask/jquery.inputmask.min.js';
        $this->scripts_m[] = '/dist/js/financial/banks/create.js';
        return $this->tela('financial/banks/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/banks/edit.js';
        $this->context['id'] = $id;
        return $this->tela('financial/banks/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/banks/view.js';
        $this->context['id'] = $id;
        return $this->tela('financial/banks/form');
    }

    /**
     * Exporta os bancos com os mesmos filtros e ordem da listagem.
     * GET financial/banks/exportar/{csv|xlsx|pdf}?texto=&ativo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     * Planilha e CSV seguem as colunas escolhidas na grid; o PDF mantém o layout do relatório.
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

        $filtros = [
            'texto' => trim((string) $this->request->getGet('texto')),
            'ativo' => array_key_exists((string) $this->request->getGet('ativo'), self::SITUACOES) ? (string) $this->request->getGet('ativo') : '',
        ];
        $avancado = trim((string) $this->request->getGet('avancado'));
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'codigo';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'banco/', [
            'http_errors' => false,
            'query' => array_merge(array_filter([
                'texto'    => $filtros['texto'],
                'ativo'    => $filtros['ativo'],
                'avancado' => $avancado,
                'colunas'  => $colunas,
            ], fn($v) => $v !== ''), [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de bancos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'bancos-' . date('Ymd-Hi');
        $descricao = [];
        if ($filtros['texto'] !== '') $descricao[] = 'Busca: "' . $filtros['texto'] . '"';
        $descricao[] = 'Situação: ' . (self::SITUACOES[$filtros['ativo']] ?? 'Todos');
        $descricaoFiltros = implode(' · ', $descricao);
        if ($avancado !== '') {
            $texto = trim((string) $this->request->getGet('avancado_texto'));
            $descricaoFiltros .= ' · Filtro avançado: ' . mb_strimwidth($texto !== '' ? $texto : 'sim', 0, 400, '…');
        }
        $situacao = fn($b) => ($b->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Código', 'largura' => '14%', 'classe' => 'num'],
                ['titulo' => 'Banco', 'largura' => '70%'],
                ['titulo' => 'Situação', 'largura' => '16%'],
            ];
            $linhas = array_map(fn($b) => [$b->codigo, $b->nome, $situacao($b)], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de bancos', $colunas, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('bancos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'banco' => fn($c) => [['Banco', fn($b) => $b->nome, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Bancos', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Banco', 'Situação']];
        foreach ($dados->data as $b) {
            $linhas[] = [$b->codigo, $b->nome, $situacao($b)];
        }

        // Código como texto (ex.: 001-9) para a planilha não converter
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Bancos', $linhas, $descricaoFiltros, [1], 'B2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
