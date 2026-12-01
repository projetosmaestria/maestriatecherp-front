<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Faturamento de loja (SAX desktop: IMOBILIARIA/forms_consulta/u_consultafaturamentoloja.pas,
 * forms_cadastro/u_cadastrofaturamentoloja.pas e o relatório relatorioFaturLoja.fr3). Monta as páginas e a exportação
 * (o PDF segue o relatório do desktop); a listagem e a gravação são feitas pelo JS na API (/locacao_faturloja), que
 * confere as permissões e as empresas liberadas de novo.
 */
class Store_billings extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Contratos > 449 - Contrato de Locação > 452 - Faturamento de Loja
    private const PERMISSAO_CONSULTAR = '452.01';
    private const PERMISSAO_NOVO = '452.02';
    private const PERMISSAO_ALTERAR = '452.03';
    private const PERMISSAO_EXCLUIR = '452.04';
    private const PERMISSAO_RELATORIOS = '452.05';

    private const ORDENACOES = ['codigo', 'data_refer', 'locacao', 'locatario', 'imovel', 'valor_fatur', 'perc_fatur', 'valor_referencia',
        'valor_calculado', 'calcular_dobrado', 'situacao', 'repassar', 'soma_base_ir', 'situacao_repasse', 'ordem', 'filial'];
    public const SITUACOES = ['A' => 'Em aberto', 'P' => 'Prévia', 'F' => 'Faturado', 'C' => 'Cancelado'];
    public const CORES = ['A' => '#d39e00', 'P' => '#17a2b8', 'F' => '#28a745', 'C' => '#6c757d'];
    private const TELA = 'realty/store_billings';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Faturamento de loja",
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
        $this->scripts_m[] = '/dist/js/realty/store_billings/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/store_billings/index');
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
     * Exporta os lançamentos com os mesmos filtros e ordem da listagem. O PDF segue o relatorioFaturLoja.fr3 do desktop
     * (data de referência, locação, locatário, imóvel, faturamento informado, %, valor de referência, dobrado, valor
     * calculado, somar na base do IR, repassar e situação, com o total do valor calculado).
     * GET realty/store_billings/exportar/{csv|xlsx|pdf}?texto=&situacao=&inicio=&fim=&filial=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $filtros = $this->lerFiltros();

        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'data_refer';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $dados = $this->consultar($filtros, ['colunas' => $colunas, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]);
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'faturamento-de-loja-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros)
            . ' · Faturamento informado: R$ ' . self::moeda($dados->faturamento ?? 0) . ' · Valor calculado: R$ ' . self::moeda($dados->calculado ?? 0);
        $situacao = fn($r) => self::SITUACOES[$r->situacao] ?? '';
        $situacaoRepasse = fn($r) => self::SITUACOES[$r->situacao_repasse] ?? '';
        $simNao = fn($v) => $v === 'S' ? 'Sim' : 'Não';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Referência', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Locação', 'largura' => '22%'],
                ['titulo' => 'Imóvel', 'largura' => '9%'],
                ['titulo' => 'Faturamento', 'largura' => '10%', 'classe' => 'num direita'],
                ['titulo' => '%', 'largura' => '5%', 'classe' => 'num direita'],
                ['titulo' => 'Referência (R$)', 'largura' => '9%', 'classe' => 'num direita'],
                ['titulo' => 'Dobrado', 'largura' => '6%'],
                ['titulo' => 'Calculado', 'largura' => '9%', 'classe' => 'num direita'],
                ['titulo' => 'Soma IR', 'largura' => '6%'],
                ['titulo' => 'Repassar', 'largura' => '6%'],
                ['titulo' => 'Situação', 'largura' => '9%'],
            ];
            $linhas = array_map(fn($r) => [
                self::data($r->data_refer), ['texto' => $r->locacao . ' - ' . self::locatario($r), 'sub' => $r->empresa_nome ?? ''],
                $r->imovel_nome ?: ('Imóvel ' . $r->imovel), self::moeda($r->valor_fatur), self::moeda($r->perc_fatur), self::moeda($r->valor_referencia),
                $simNao($r->calcular_dobrado), self::moeda($r->valor_calculado), $simNao($r->soma_base_ir), $simNao($r->repassar),
                ['texto' => $situacao($r), 'cor' => self::CORES[$r->situacao] ?? '#6c757d'],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Faturamento de loja', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('faturamento_loja', explode(',', $colunas), $dados->data, $colunasTexto, [
                'locacao'          => fn($c) => [['Locação', fn($r) => (int) $r->locacao, false], ['Cód. locatário', fn($r) => (int) $r->locatario, false],
                    ['Locatário', fn($r) => self::locatario($r), false]],
                'referencia'       => fn($c) => [[$c->rotulo, fn($r) => self::data($r->data_refer), false]],
                'situacao_fatur'   => fn($c) => [[$c->rotulo, $situacao, false]],
                'situacao_repasse' => fn($c) => [[$c->rotulo, $situacaoRepasse, false]],
                'empresa'          => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'codigo'           => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0) ?: '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Faturamento de loja', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Lançamento', 'Data de referência', 'Locação', 'Cód. locatário', 'Locatário', 'Cód. empresa', 'Empresa', 'Cód. imóvel', 'Imóvel',
            'Faturamento informado', '% sobre o faturamento', 'Valor de referência', '13º dobrado', 'Valor calculado', 'Situação', 'Repassar',
            'Somar na base do IR', 'Situação do repasse', 'Ordem de aluguel']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) ($r->numero ?? $r->codigo), self::data($r->data_refer), (int) $r->locacao, (int) $r->locatario, self::locatario($r), (int) $r->filial,
                $r->empresa_nome, (int) $r->imovel, $r->imovel_nome, (float) $r->valor_fatur, (float) $r->perc_fatur, (float) $r->valor_referencia,
                $simNao($r->calcular_dobrado), (float) $r->valor_calculado, $situacao($r), $simNao($r->repassar), $simNao($r->soma_base_ir),
                $situacaoRepasse($r), $r->ordem ?: ''];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Faturamento de loja', $linhas, $descricaoFiltros, [9], 'B2');
    }

    /** Lançamentos da API com os filtros (todos, sem paginar); a resposta de erro pronta quando a API falha. */
    private function consultar(array $filtros, array $extra)
    {
        $resposta = $this->curl->request('GET', 'locacao_faturloja/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $extra['colunas'] ?? '', 'filial' => $filtros['filial'], 'situacao' => $filtros['situacao'],
                'inicio' => $filtros['inicio'], 'fim' => $filtros['fim'],
            ], fn($v) => $v !== '') + [
                'texto'  => $filtros['texto'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => $extra['ordem'],
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação do faturamento de loja agora. Volte e tente novamente.');
        }
        return $dados;
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $situacoes = array_values(array_filter(explode(',', strtoupper((string) $this->request->getGet('situacao'))), fn($s) => isset(self::SITUACOES[$s])));
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) ? (string) $v : '';
        return [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'filial'   => (int) $this->request->getGet('filial') > 0 ? (string) (int) $this->request->getGet('filial') : '',
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'situacao' => implode(',', $situacoes),
            'inicio'   => $data($this->request->getGet('inicio')),
            'fim'      => $data($this->request->getGet('fim')),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['situacao'] !== '') {
            $partes[] = 'Situação: ' . implode(', ', array_map(fn($s) => self::SITUACOES[$s], explode(',', $filtros['situacao'])));
        }
        if ($filtros['inicio'] !== '' || $filtros['fim'] !== '') {
            $partes[] = 'Referência: ' . ($filtros['inicio'] !== '' ? 'de ' . self::data($filtros['inicio']) : '') . ($filtros['fim'] !== '' ? ' até ' . self::data($filtros['fim']) : '');
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial_nome'] !== '' ? mb_strimwidth($filtros['filial_nome'], 0, 80, '…') : $filtros['filial']);
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os lançamentos';
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    public static function data($d): string
    {
        return $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
    }

    public static function locatario($r): string
    {
        $nome = trim((string) ($r->locatario_nome ?? ''));
        return $nome !== '' ? $nome : 'Cliente ' . ($r->locatario ?? '');
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/realty/store_billings/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/store_billings/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
