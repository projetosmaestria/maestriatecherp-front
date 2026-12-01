<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Modelos de DRE: estrutura de blocos (contas do plano financeiro, variáveis e fórmulas) usada pelo
 * DRE Gerencial. Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API (/dre_modelo),
 * que confere as permissões de novo.
 */
class Dre_models extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Movimentação > 1005 - Modelos de DRE
    private const PERMISSAO_CONSULTAR = '1005.01';
    private const PERMISSAO_NOVO = '1005.02';
    private const PERMISSAO_ALTERAR = '1005.03';
    private const PERMISSAO_EXCLUIR = '1005.04';
    private const PERMISSAO_RELATORIOS = '1005.05';

    private const ORDENACOES = ['codigo', 'nome', 'descricao', 'data_cadastro', 'ativo'];
    private const TELA = 'financial/dre_models';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Modelos de DRE",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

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
            return redirect()->to(base_url(self::TELA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    /** Select2 (busca de contas e do filtro avançado). */
    private function comSelect2(): void
    {
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
        $this->scripts[] = '/plugins/select2/js/i18n/pt-BR.js';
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
        $this->comSelect2();
        $this->scripts_m[] = '/dist/js/financial/dre_models/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/dre_models/index');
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
     * Exporta os modelos de DRE com os mesmos filtros e ordem da listagem.
     * GET financial/dre_models/exportar/{csv|xlsx|pdf}?texto=&ativo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'nome';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';
        // O PDF tem layout próprio (sempre as mesmas colunas)
        $pedidas = $formato === 'pdf' ? 'codigo,nome,blocos,variaveis,data_cadastro,ativo' : ($colunas ?: 'codigo,nome,blocos,variaveis,data_cadastro,ativo');

        $resposta = $this->curl->request('GET', 'dre_modelo/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado']], fn($v) => $v !== '') + [
                'texto'   => $filtros['texto'],
                'ativo'   => $filtros['ativo'],
                'colunas' => $pedidas,
                'offset'  => 0,
                'limit'   => -1,
                'ordem'   => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de modelos de DRE agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'modelos-de-dre-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Modelo', 'largura' => '37%'],
                ['titulo' => 'Blocos', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Variáveis usadas', 'largura' => '26%'],
                ['titulo' => 'Cadastro', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '11%'],
            ];
            $linhas = array_map(fn($m) => [
                $m->codigo,
                ['texto' => $m->nome, 'sub' => $m->descricao ?? ''],
                (int) ($m->col_blocos ?? 0),
                $m->col_variaveis ?? '—',
                self::data($m->data_cadastro ?? null) ?: '—',
                ($m->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Modelos de DRE', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        $linhas = $exportacao->linhasDasColunas('dre_modelos', explode(',', $pedidas), $dados->data, $colunasTexto, [
            'codigo' => fn($c) => [['Código', fn($m) => (int) $m->codigo, false]],
            'modelo' => fn($c) => [['Modelo', fn($m) => (string) $m->nome, false], ['Descrição', fn($m) => (string) ($m->descricao ?? ''), false]],
            'contagem' => fn($c) => [[$c->rotulo, fn($m) => (int) ($m->{$c->dado} ?? 0), false]],
        ]);
        if (!$linhas) {
            $colunasTexto = [];
            $linhas = [['Código', 'Modelo', 'Descrição', 'Cadastro', 'Situação']];
            foreach ($dados->data as $m) {
                $linhas[] = [$m->codigo, $m->nome, $m->descricao ?? '', self::data($m->data_cadastro ?? null), ($m->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo'];
            }
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Modelos de DRE', $linhas, $descricaoFiltros, $colunasTexto ?? [], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$filtros['ativo']] ?? 'Ativos e inativos'];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    // Datas "0000-00-00" ficam em branco
    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime(substr($data, 0, 10))) : '';
    }

    private function formulario(string $modo, $id = null) {
        $this->comSelect2();
        $this->scripts_m[] = '/dist/js/financial/dre_models/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('financial/dre_models/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
