<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Cadastros > Composição de outras despesas acessórias (SAX desktop: VENDAS/CompOutrasDesp.pas e
 * VENDAS/CadCompOutrasDesp.pas). Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API
 * (/composicao_despesa), que confere as permissões de novo.
 */
class Other_expenses extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Aba Venda e Faturamento > Cadastros > 353 - Composição de Outras Despesas Acessórias
    private const PERMISSAO_CONSULTAR = '353.01';
    private const PERMISSAO_NOVO = '353.02';
    private const PERMISSAO_ALTERAR = '353.03';
    private const PERMISSAO_EXCLUIR = '353.04';
    private const PERMISSAO_RELATORIOS = '353.05';

    private const ORDENACOES = ['codigo', 'descricao', 'tipo', 'situacao'];
    private const TIPOS = ['O' => 'Outra', 'A' => 'Aduaneira', 'I' => 'IOF'];
    private const SITUACOES = ['A' => 'Ativa', 'I' => 'Inativa'];
    private const TELA = 'general/other_expenses';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Composição de outras despesas",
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
            return redirect()->to(base_url(self::TELA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/other_expenses/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/other_expenses/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        return $this->formulario('create');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        return $this->formulario('edit', $id);
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        return $this->formulario('view', $id);
    }

    /**
     * Exporta as despesas com os mesmos filtros e ordem da listagem.
     * GET general/other_expenses/exportar/{csv|xlsx|pdf}?texto=&tipo=&situacao=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $tipo = strtoupper((string) $this->request->getGet('tipo'));
        $situacao = strtoupper((string) $this->request->getGet('situacao'));
        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'tipo'     => isset(self::TIPOS[$tipo]) ? $tipo : '',
            'situacao' => isset(self::SITUACOES[$situacao]) ? $situacao : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        // O PDF sempre traz o uso (faturamentos e último uso), além das colunas escolhidas
        $colunasApi = implode(',', array_unique(array_filter(array_merge(explode(',', $colunas), ['usos', 'ultimo_uso']))));
        $resposta = $this->curl->request('GET', 'composicao_despesa/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado']], fn($v) => $v !== '') + [
                'texto'    => $filtros['texto'],
                'tipo'     => $filtros['tipo'],
                'situacao' => $filtros['situacao'],
                'colunas'  => $colunasApi,
                'offset'   => 0,
                'limit'    => -1,
                'ordem'    => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        // Banco da empresa sem a tabela (desktop desatualizado)
        if ($resposta->getStatusCode() === 409) {
            return $this->response->setStatusCode(409)->setBody(strip_tags($dados->message ?? 'O banco desta empresa não tem a composição de outras despesas.'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação da composição de outras despesas agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'composicao-outras-despesas-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $dataBr = fn($d) => !empty($d) ? date('d/m/Y', strtotime($d)) : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Despesa', 'largura' => '42%'],
                ['titulo' => 'Tipo', 'largura' => '14%'],
                ['titulo' => 'Faturamentos', 'largura' => '13%', 'classe' => 'num'],
                ['titulo' => 'Último uso', 'largura' => '12%'],
                ['titulo' => 'Situação', 'largura' => '11%'],
            ];
            $linhas = array_map(fn($d) => [
                $d->codigo, $d->descricao, self::TIPOS[$d->tipo] ?? 'Outra', number_format((int) ($d->col_usos ?? 0), 0, ',', '.'),
                $dataBr($d->col_ultimo_uso ?? ''), self::SITUACOES[$d->situacao] ?? 'Ativa',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Composição de outras despesas acessórias', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('composicao_despesas', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'       => fn($c) => [[$c->rotulo === 'Cód.' ? 'Código' : $c->rotulo, fn($a) => (int) $a->codigo, false]],
                'despesa'      => fn($c) => [['Despesa', fn($a) => (string) $a->descricao, true]],
                'tipo_despesa' => fn($c) => [['Tipo', fn($a) => self::TIPOS[$a->tipo] ?? 'Outra', true]],
                'situacao'     => fn($c) => [['Situação', fn($a) => self::SITUACOES[$a->situacao] ?? 'Ativa', true]],
                'contagem'     => fn($c) => [[$c->rotulo, fn($a) => (int) ($a->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Outras despesas', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Despesa', 'Tipo', 'Faturamentos', 'Último uso', 'Situação']];
        foreach ($dados->data as $d) {
            $linhas[] = [(int) $d->codigo, $d->descricao, self::TIPOS[$d->tipo] ?? 'Outra', (int) ($d->col_usos ?? 0), $dataBr($d->col_ultimo_uso ?? ''), self::SITUACOES[$d->situacao] ?? 'Ativa'];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Outras despesas', $linhas, $descricaoFiltros, [1, 2, 5], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['tipo'] !== '') {
            $partes[] = 'Tipo: ' . self::TIPOS[$filtros['tipo']];
        }
        $partes[] = 'Situação: ' . ($filtros['situacao'] !== '' ? self::SITUACOES[$filtros['situacao']] . 's' : 'todas');
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/general/other_expenses/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('general/other_expenses/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
