<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cadastros > Índice financeiro (SAX desktop: FINANCEIRO/view/uFrmIndiceFinanceiro.pas): percentual mês a
 * mês usado para atualizar os títulos a receber e reajustar aluguéis. Monta as páginas e a exportação; a listagem e a
 * gravação são feitas pelo JS na API (/indice_financeiro), que confere as permissões de novo.
 */
class Financial_indexes extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Aba Financeiro > Cadastros > 066 - Índice financeiro
    private const PERMISSAO_CONSULTAR = '066.01';
    private const PERMISSAO_NOVO = '066.02';
    private const PERMISSAO_ALTERAR = '066.03';
    private const PERMISSAO_EXCLUIR = '066.04';
    private const PERMISSAO_RELATORIOS = '066.05';

    private const ORDENACOES = ['codigo', 'descricao', 'data_cadastro', 'ativo'];
    private const SITUACOES = ['ativos' => 'Ativos', 'inativos' => 'Inativos', 'todos' => 'Todos'];
    private const TELA = 'financial/financial_indexes';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Índices financeiros",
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
        $this->scripts_m[] = '/dist/js/financial/financial_indexes/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/financial_indexes/index');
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
     * Exporta os índices com os mesmos filtros e ordem da listagem.
     * GET financial/financial_indexes/exportar/{csv|xlsx|pdf}?texto=&situacao=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $situacao = (string) $this->request->getGet('situacao');
        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'situacao' => isset(self::SITUACOES[$situacao]) ? $situacao : 'todos',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';
        // O PDF sempre traz o último mês e a quantidade de meses
        $colunasApi = implode(',', array_unique(array_filter(array_merge(explode(',', $colunas), ['ultimo_mes', 'valor_ultimo_mes', 'qtd_meses']))));

        $resposta = $this->curl->request('GET', 'indice_financeiro/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado']], fn($v) => $v !== '') + [
                'texto'    => $filtros['texto'],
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
        // Banco da empresa sem as tabelas do índice (desktop desatualizado)
        if ($resposta->getStatusCode() === 409) {
            return $this->response->setStatusCode(409)->setBody(strip_tags($dados->message ?? 'O banco desta empresa não tem o cadastro de índices financeiros.'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de índices financeiros agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'indices-financeiros-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $mes = fn($v) => !empty($v) && substr($v, 0, 4) > '1900' ? substr($v, 5, 2) . '/' . substr($v, 0, 4) : '';
        $percentual = fn($v) => $v === null || $v === '' ? '' : number_format((float) $v, 2, ',', '.') . '%';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Índice', 'largura' => '36%'],
                ['titulo' => 'Cadastro', 'largura' => '12%'],
                ['titulo' => 'Último mês', 'largura' => '12%'],
                ['titulo' => '% do último mês', 'largura' => '14%', 'classe' => 'num'],
                ['titulo' => 'Meses', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '10%'],
            ];
            $linhas = array_map(fn($i) => [
                $i->codigo, $i->descricao,
                !empty($i->data_cadastro) ? date('d/m/Y', strtotime($i->data_cadastro)) : '',
                $mes($i->col_ultimo_mes ?? ''), $percentual($i->col_valor_ultimo_mes ?? null), (int) ($i->col_qtd_meses ?? 0),
                ($i->ativo ?? 'S') === 'S' ? 'Ativo' : 'Inativo',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de índices financeiros', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('indices_financeiros', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'     => fn($c) => [[$c->rotulo === 'Cód.' ? 'Código' : $c->rotulo, fn($a) => (int) $a->codigo, false]],
                'indice'     => fn($c) => [['Índice', fn($a) => (string) $a->descricao, false]],
                'mes'        => fn($c) => [[$c->rotulo, fn($a) => $mes($a->{$c->dado} ?? ''), true]],
                'percentual' => fn($c) => [[$c->rotulo, fn($a) => isset($a->{$c->dado}) && $a->{$c->dado} !== null ? (float) $a->{$c->dado} : '', false]],
                'contagem'   => fn($c) => [[$c->rotulo, fn($a) => (int) ($a->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Índices financeiros', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Índice', 'Cadastro', 'Último mês', '% do último mês', 'Meses', 'Situação']];
        foreach ($dados->data as $i) {
            $cadastro = !empty($i->data_cadastro) ? date('d/m/Y', strtotime($i->data_cadastro)) : '';
            $valor = $i->col_valor_ultimo_mes ?? null;
            $linhas[] = [$i->codigo, $i->descricao, $cadastro, $mes($i->col_ultimo_mes ?? ''), $valor === null ? '' : (float) $valor,
                (int) ($i->col_qtd_meses ?? 0), ($i->ativo ?? 'S') === 'S' ? 'Ativo' : 'Inativo'];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Índices financeiros', $linhas, $descricaoFiltros, [3, 4], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['situacao'] !== 'todos') {
            $partes[] = 'Situação: ' . self::SITUACOES[$filtros['situacao']];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os índices';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/financial/financial_indexes/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('financial/financial_indexes/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
