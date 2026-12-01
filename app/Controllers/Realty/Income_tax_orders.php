<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Imposto de renda > Consulta imposto de renda (SAX desktop: IMOBILIARIA/forms_consulta/u_consultaOrdensIrpf.pas
 * e forms_cadastro/u_cadastroOrdensIrpf.pas). Monta as páginas (listagem e ordem: nova, alterar e visualizar) e as
 * exportações; a listagem, a gravação, a exclusão e a geração do movimento são feitas pelo JS na API (/imposto_renda), que
 * confere a permissão e as empresas liberadas de novo.
 * Permissões (Aba Imobiliária > Imposto de Renda > 458 - Consultar IRPF): .01 consultar, .02 nova/alterar ordem,
 * .03 excluir, .04 gerar movimento e corrigir ligações; 462.01 informe de rendimentos.
 */
class Income_tax_orders extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '458.01';
    private const PERMISSAO_NOVO = '458.02';
    private const TELA = 'realty/income_tax_orders';
    private const ORDENACOES = ['id', 'filial', 'ano', 'exercicio_ir', 'data_cadastro', 'data_alteracao', 'qtd_linhas', 'qtd_proprietarios',
        'qtd_locacoes', 'total_aluguel_dimob', 'total_base_informe', 'total_ir_informe', 'ultima_geracao'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => 'Consulta imposto de renda',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $permissao = self::PERMISSAO)
    {
        if (has_permission($permissao)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($permissao));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao()) {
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
        $this->scripts_m[] = '/dist/js/realty/income_tax_orders/index.js';
        return $this->tela('realty/income_tax_orders/index');
    }

    /** Nova ordem (o "Novo" do desktop). */
    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        return $this->formulario('create');
    }

    /** Alterar a ordem (empresa, ano-calendário e exercício). */
    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        return $this->formulario('edit', (int) $id);
    }

    /** Visualização: a ordem, os totais do movimento, os proprietários × locatários e o histórico. */
    public function view($id) {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        return $this->formulario('view', (int) $id);
    }

    /**
     * Exporta a listagem com os mesmos filtros e ordem. XLSX/CSV com as colunas da grid do usuário; o PDF lista as ordens
     * como a consulta do desktop, com os totais do movimento.
     * GET realty/income_tax_orders/exportar/{csv|xlsx|pdf}?texto=&filial=&filial_nome=&ano=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $filtros = $this->lerFiltros();
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'ano';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        [$status, $dados] = $this->api('GET', 'imposto_renda/', ['query' => array_filter([
            'texto' => $filtros['texto'], 'filial' => $filtros['filial'], 'ano' => $filtros['ano'], 'avancado' => $filtros['avancado'], 'colunas' => $colunas,
        ], fn($v) => $v !== '') + ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]]);
        if ($status === 422) {
            return $this->texto(422, strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($status !== 200 || !isset($dados->data)) {
            return $this->texto(502, 'Não foi possível gerar a exportação da consulta do imposto de renda agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'consulta-imposto-de-renda-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros) . ' · Rendimento (informe): R$ ' . self::moeda($dados->totais->base_informe ?? 0)
            . ' · I.R. retido: R$ ' . self::moeda($dados->totais->ir_informe ?? 0);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Ordem', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Empresa', 'largura' => '17%'],
                ['titulo' => 'Ano-calendário', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Proprietários', 'largura' => '8%', 'classe' => 'num direita'],
                ['titulo' => 'Linhas', 'largura' => '7%', 'classe' => 'num direita'],
                ['titulo' => 'Aluguel (Dimob)', 'largura' => '13%', 'classe' => 'num direita'],
                ['titulo' => 'Rendimento (informe)', 'largura' => '13%', 'classe' => 'num direita'],
                ['titulo' => 'I.R. retido', 'largura' => '11%', 'classe' => 'num direita'],
                ['titulo' => 'Última geração', 'largura' => '15%'],
            ];
            $linhas = array_map(fn($r) => [
                (string) $r->id,
                ['texto' => (string) $r->empresa_nome, 'sub' => 'Empresa ' . $r->filial],
                ['texto' => (string) $r->ano, 'sub' => 'Exercício ' . $r->exercicio_ir],
                (string) $r->qtd_proprietarios,
                (string) $r->qtd_linhas,
                self::moeda($r->total_aluguel_dimob),
                self::moeda($r->total_base_informe),
                self::moeda($r->total_ir_informe),
                $r->qtd_linhas ? self::data($r->ultima_geracao) : 'Sem movimento',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Consulta imposto de renda', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('imposto_renda', explode(',', $colunas), $dados->data, $colunasTexto, [
                'ordem'   => fn($c) => [[$c->rotulo, fn($r) => (int) $r->id, false]],
                'ano'     => fn($c) => [[$c->rotulo, fn($r) => (int) $r->ano, false], ['Exercício', fn($r) => (int) $r->exercicio_ir, false]],
                'empresa' => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'geracao' => fn($c) => [[$c->rotulo, fn($r) => $r->qtd_linhas ? self::data($r->ultima_geracao) : 'Sem movimento', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Consulta imposto de renda', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Ordem', 'Cód. empresa', 'Empresa', 'Ano-calendário', 'Exercício', 'Proprietários', 'Locações', 'Linhas', 'Aluguel (Dimob)',
            'Taxa (Dimob)', 'I.R. (Dimob)', 'Rendimento (informe)', 'Taxa (informe)', 'I.R. retido', 'Última geração']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, (int) $r->filial, (string) $r->empresa_nome, (int) $r->ano, (int) $r->exercicio_ir, (int) $r->qtd_proprietarios,
                (int) $r->qtd_locacoes, (int) $r->qtd_linhas, (float) $r->total_aluguel_dimob, (float) $r->total_taxa_dimob, (float) $r->total_ir_dimob,
                (float) $r->total_base_informe, (float) $r->total_taxa_informe, (float) $r->total_ir_informe, self::data($r->ultima_geracao)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Consulta imposto de renda', $linhas, $descricaoFiltros, [], 'B2');
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/realty/income_tax_orders/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/income_tax_orders/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

    /** Chamada à API: [status, corpo decodificado]. */
    private function api(string $metodo, string $caminho, array $opcoes = []): array
    {
        $resposta = $this->curl->request($metodo, $caminho, ['http_errors' => false, 'timeout' => $opcoes['timeout'] ?? 180] + $opcoes);
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
    }

    private function texto(int $status, string $mensagem)
    {
        return $this->response->setStatusCode($status)->setContentType('text/plain; charset=utf-8')->setBody($mensagem);
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $numero = fn($k) => (int) $this->request->getGet($k) > 0 ? (string) (int) $this->request->getGet($k) : '';
        return [
            'texto'       => trim((string) $this->request->getGet('texto')),
            'filial'      => $numero('filial'),
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'ano'         => $numero('ano'),
            'avancado'    => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['filial'] !== '') $partes[] = 'Empresa: ' . ($f['filial_nome'] !== '' ? mb_strimwidth($f['filial_nome'], 0, 80, '…') : $f['filial']);
        if ($f['ano'] !== '') $partes[] = 'Ano-calendário: ' . $f['ano'];
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todas as ordens';
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    public static function data($d): string
    {
        return $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
    }
}
