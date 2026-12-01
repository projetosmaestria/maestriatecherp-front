<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Contratos de locação (SAX desktop: IMOBILIARIA/forms_consulta/u_consultalocacoes.pas,
 * forms_cadastro/u_cadastrolocacoes.pas e data_module/u_dm_Locacao.pas). Monta as páginas e a exportação; a
 * listagem, o cálculo das parcelas e a gravação são feitos pelo JS na API (/locacao), que confere as permissões
 * (449) e as empresas liberadas de novo.
 */
class Leases extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Contratos > 449 - Contrato de Locação
    private const PERMISSAO_CONSULTAR = '449.01';
    private const PERMISSAO_NOVO = '449.02';
    private const PERMISSAO_ALTERAR = '449.03';
    private const PERMISSAO_EXCLUIR = '449.04';
    private const PERMISSAO_RELATORIOS = '449.05';

    private const ORDENACOES = ['codigo', 'locatario', 'imoveis', 'vigencia_final', 'vigencia_inicial', 'valor_total', 'dia_vencimento',
        'data_aprovacao', 'situacao', 'filial', 'proxima_parcela'];
    private const SITUACOES = ['A' => 'Ativo', 'I' => 'Inativo', 'C' => 'Cancelado'];
    private const VIGENCIAS = ['vigente' => 'Vigentes', 'a_vencer' => 'Vencem em até 90 dias', 'vencida' => 'Vigência vencida'];
    private const TELA = 'realty/leases';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Contratos de locação",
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
        $this->scripts_m[] = '/dist/js/realty/leases/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/leases/index');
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
     * Alterar parcelas do contrato (u_cadastroParcelasLocacao.pas): número, tipo de recebimento, valor bruto (449.12),
     * desconto e vencimento das parcelas em aberto ou em prévia. Exige 449.03; a API (PUT /locacao/:id/parcelas) confere de novo.
     */
    public function parcelas($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->context['pagetitle'] = 'Parcelas do contrato de locação';
        $this->context['id'] = $id;
        $this->scripts_m[] = '/dist/js/realty/leases/parcelas.js';
        return $this->tela('realty/leases/parcelas');
    }

    /**
     * Exporta os contratos de locação com os mesmos filtros e ordem da listagem.
     * GET realty/leases/exportar/{csv|xlsx|pdf}?texto=&filial=&situacao=&aprovacao=&vigencia=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'codigo';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'locacao/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $colunas, 'filial' => $filtros['filial'], 'situacao' => $filtros['situacao'],
                'aprovacao' => $filtros['aprovacao'], 'vigencia' => $filtros['vigencia'],
            ], fn($v) => $v !== '') + [
                'texto'  => $filtros['texto'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de contratos de locação agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'contratos-de-locacao-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $data = fn($d) => $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
        $vigencia = fn($r) => trim($data($r->vigencia_inicial ?? '') . ' a ' . $data($r->vigencia_final ?? ''), ' a');
        $situacao = fn($r) => self::SITUACOES[$r->situacao ?? ''] ?? '';
        $locatario = fn($r) => trim((string) ($r->locatario_nome ?? '')) ?: ('Cliente ' . ($r->locatario ?? ''));
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Contrato', 'largura' => '7%', 'classe' => 'num direita'],
                ['titulo' => 'Locatário', 'largura' => '26%'],
                ['titulo' => 'Imóveis', 'largura' => '17%'],
                ['titulo' => 'Vigência', 'largura' => '15%'],
                ['titulo' => 'Valor', 'largura' => '10%', 'classe' => 'num direita'],
                ['titulo' => 'Venc.', 'largura' => '5%', 'classe' => 'num direita'],
                ['titulo' => 'Aprovado em', 'largura' => '10%'],
                ['titulo' => 'Situação', 'largura' => '10%'],
            ];
            $cores = ['A' => '#28a745', 'I' => '#6c757d', 'C' => '#dc3545'];
            $linhas = array_map(fn($r) => [
                $r->codigo, $locatario($r), (string) ($r->imoveis_texto ?? ''), $vigencia($r), $moeda($r->valor_total ?? 0),
                (int) ($r->dia_vencimento ?? 0) ?: '', $data($r->data_aprovacao ?? '') ?: 'Pendente',
                ['texto' => $situacao($r), 'cor' => $cores[$r->situacao ?? ''] ?? '#6c757d'],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Contratos de locação', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('locacoes', explode(',', $colunas), $dados->data, $colunasTexto, [
                'contrato'  => fn($c) => [['Contrato', fn($r) => (int) $r->codigo, false]],
                'locatario' => fn($c) => [['Cód. locatário', fn($r) => (int) ($r->locatario ?? 0), false], [$c->rotulo, $locatario, true],
                    ['Documento', fn($r) => (string) ($r->locatario_documento ?? ''), true]],
                'imoveis'   => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->imoveis_texto ?? ''), true]],
                'empresa'   => fn($c) => [['Cód. empresa', fn($r) => (int) ($r->filial ?? 0), false], [$c->rotulo, fn($r) => (string) ($r->empresa_nome ?? ''), false]],
                'vigencia'  => fn($c) => [['Início da vigência', fn($r) => $data($r->vigencia_inicial ?? ''), false], ['Fim da vigência', fn($r) => $data($r->vigencia_final ?? ''), false]],
                'aprovacao' => fn($c) => [[$c->rotulo, fn($r) => $data($r->data_aprovacao ?? '') ?: 'Pendente', false]],
                'situacao_locacao' => fn($c) => [[$c->rotulo, $situacao, false]],
                'proxima_parcela' => fn($c) => [['Próxima parcela (vencimento)', fn($r) => $data($r->proxima_parcela_vencimento ?? ''), false],
                    ['Próxima parcela (valor)', fn($r) => isset($r->proxima_parcela_valor) ? (float) $r->proxima_parcela_valor : '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Contratos de locação', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Contrato', 'Cód. empresa', 'Empresa', 'Cód. locatário', 'Locatário', 'Documento', 'Imóveis', 'Início da vigência',
            'Fim da vigência', 'Valor total', 'Dia de vencimento', 'Aprovado em', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, $r->filial ?? '', $r->empresa_nome ?? '', $r->locatario ?? '', $locatario($r), $r->locatario_documento ?? '',
                $r->imoveis_texto ?? '', $data($r->vigencia_inicial ?? ''), $data($r->vigencia_final ?? ''), (float) ($r->valor_total ?? 0),
                (int) ($r->dia_vencimento ?? 0) ?: '', $data($r->data_aprovacao ?? '') ?: 'Pendente', $situacao($r)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Contratos de locação', $linhas, $descricaoFiltros, [5, 6, 7], 'B2');
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $situacao = (string) $this->request->getGet('situacao');
        $vigencia = (string) $this->request->getGet('vigencia');
        $aprovacao = (string) $this->request->getGet('aprovacao');
        return [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'filial'   => (int) $this->request->getGet('filial') > 0 ? (string) (int) $this->request->getGet('filial') : '',
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'situacao' => isset(self::SITUACOES[$situacao]) ? $situacao : '',
            'vigencia' => isset(self::VIGENCIAS[$vigencia]) ? $vigencia : '',
            'aprovacao' => in_array($aprovacao, ['S', 'N'], true) ? $aprovacao : '',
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
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial_nome'] !== '' ? mb_strimwidth($filtros['filial_nome'], 0, 80, '…') : $filtros['filial']);
        }
        if ($filtros['situacao'] !== '') {
            $partes[] = ['A' => 'Ativos', 'I' => 'Inativos', 'C' => 'Cancelados'][$filtros['situacao']];
        }
        if ($filtros['aprovacao'] !== '') {
            $partes[] = $filtros['aprovacao'] === 'S' ? 'Aprovados' : 'Aprovação pendente';
        }
        if ($filtros['vigencia'] !== '') {
            $partes[] = self::VIGENCIAS[$filtros['vigencia']];
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os contratos de locação';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/realty/leases/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/leases/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
