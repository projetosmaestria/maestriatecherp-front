<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Lançamentos extras do proprietário (SAX desktop: IMOBILIARIA/forms_cadastro/u_cadastroExtrasContratoAdm.pas
 * e forms_consulta/u_consultaExtrasContratoAdm.pas). Monta as páginas e a exportação; a listagem e a gravação são
 * feitas pelo JS na API (/contrato_adm_extra), que confere as permissões e as empresas liberadas de novo.
 */
class Administration_extras extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Contratos > 450 - Extras do Contrato de Adm
    private const PERMISSAO_CONSULTAR = '450.01';
    private const PERMISSAO_NOVO = '450.02';
    private const PERMISSAO_ALTERAR = '450.03';
    private const PERMISSAO_EXCLUIR = '450.04';
    private const PERMISSAO_RELATORIOS = '450.05';

    private const ORDENACOES = ['codigo', 'referencia', 'proprietario', 'imovel', 'servico', 'valor', 'situacao', 'ordem', 'deb_cre', 'contrato', 'filial'];
    private const SITUACOES = ['A' => 'Em aberto', 'P' => 'Prévia', 'F' => 'Faturado', 'C' => 'Cancelado'];
    private const DEB_CRE = ['D' => 'Débito', 'C' => 'Crédito'];
    private const TELA = 'realty/administration_extras';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Lançamentos extras do proprietário",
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
        $this->scripts_m[] = '/dist/js/realty/administration_extras/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/administration_extras/index');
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
     * Exporta os lançamentos com os mesmos filtros e ordem da listagem.
     * GET realty/administration_extras/exportar/{csv|xlsx|pdf}?texto=&situacao=&deb_cre=&inicio=&fim=&filial=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'referencia';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'contrato_adm_extra/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $colunas, 'filial' => $filtros['filial'], 'situacao' => $filtros['situacao'],
                'deb_cre' => $filtros['deb_cre'], 'inicio' => $filtros['inicio'], 'fim' => $filtros['fim'],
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
                ->setBody('Não foi possível gerar a exportação de lançamentos extras agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'lancamentos-extras-proprietario-' . date('Ymd-Hi');
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        $descricaoFiltros = $this->descreverFiltros($filtros)
            . ' · Débitos: R$ ' . $moeda($dados->debitos ?? 0) . ' · Créditos: R$ ' . $moeda($dados->creditos ?? 0);
        $data = fn($d) => $d ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
        $mesAno = fn($d) => $d ? substr((string) $d, 5, 2) . '/' . substr((string) $d, 0, 4) : '';
        $situacao = fn($r) => self::SITUACOES[$r->situacao] ?? '';
        $debCre = fn($r) => self::DEB_CRE[$r->deb_cre] ?? '';
        $proprietario = fn($r) => trim((string) $r->proprietario_nome) !== '' ? trim((string) $r->proprietario_nome) : 'Fornecedor ' . $r->proprietario;
        $servico = fn($r) => $r->servico . ' - ' . trim((string) $r->servico_nome);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Referência', 'largura' => '8%'],
                ['titulo' => 'Proprietário', 'largura' => '24%'],
                ['titulo' => 'Imóvel', 'largura' => '9%'],
                ['titulo' => 'Serviço', 'largura' => '24%'],
                ['titulo' => 'D/C', 'largura' => '5%'],
                ['titulo' => 'Valor', 'largura' => '10%', 'classe' => 'num direita'],
                ['titulo' => 'Situação', 'largura' => '10%'],
                ['titulo' => 'Ordem', 'largura' => '7%', 'classe' => 'num direita'],
            ];
            $cores = ['A' => '#d39e00', 'P' => '#17a2b8', 'F' => '#28a745', 'C' => '#6c757d'];
            $linhas = array_map(fn($r) => [
                $mesAno($r->referencia), $r->proprietario . ' - ' . $proprietario($r), $r->imovel_nome ?: ('Imóvel ' . $r->imovel), $servico($r),
                $r->deb_cre, $moeda($r->valor), ['texto' => $situacao($r), 'cor' => $cores[$r->situacao] ?? '#6c757d'], $r->ordem ?: '',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Lançamentos extras do proprietário', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('extras_contrato_adm', explode(',', $colunas), $dados->data, $colunasTexto, [
                'referencia'     => fn($c) => [['Data de referência', fn($r) => $data($r->referencia), false], ['Mês/ano', fn($r) => $mesAno($r->referencia), false]],
                'proprietario'   => fn($c) => [['Cód. proprietário', fn($r) => (int) $r->proprietario, false], [$c->rotulo, $proprietario, false],
                    ['Nome fantasia', fn($r) => (string) $r->proprietario_fantasia, false]],
                'servico'        => fn($c) => [['Cód. serviço', fn($r) => (int) $r->servico, false], [$c->rotulo, fn($r) => (string) $r->servico_nome, false]],
                'valor_dc'       => fn($c) => [[$c->rotulo, fn($r) => (float) $r->valor, false], ['D/C', fn($r) => $r->deb_cre, false]],
                'situacao_extra' => fn($c) => [[$c->rotulo, $situacao, false]],
                'deb_cre'        => fn($c) => [[$c->rotulo, $debCre, false]],
                'empresa'        => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'codigo'         => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0) ?: '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Lançamentos extras do proprietário', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Lançamento', 'Data de referência', 'Cód. proprietário', 'Proprietário', 'Cód. imóvel', 'Imóvel', 'Contrato', 'Cód. empresa', 'Empresa',
            'Cód. serviço', 'Serviço', 'Débito/crédito', 'Valor', 'Situação', 'Ordem de repasse', 'Observação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, $data($r->referencia), (int) $r->proprietario, $proprietario($r), (int) $r->imovel, $r->imovel_nome, (int) $r->contrato,
                (int) $r->filial, $r->empresa_nome, (int) $r->servico, $r->servico_nome, $debCre($r), (float) $r->valor, $situacao($r), $r->ordem ?: '', $r->observacao];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Lançamentos extras do proprietário', $linhas, $descricaoFiltros, [6], 'B2');
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $situacoes = array_values(array_filter(explode(',', strtoupper((string) $this->request->getGet('situacao'))), fn($s) => isset(self::SITUACOES[$s])));
        $debCre = (string) $this->request->getGet('deb_cre');
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) ? (string) $v : '';
        return [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'filial'   => (int) $this->request->getGet('filial') > 0 ? (string) (int) $this->request->getGet('filial') : '',
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'situacao' => implode(',', $situacoes),
            'deb_cre'  => isset(self::DEB_CRE[$debCre]) ? $debCre : '',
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
        if ($filtros['deb_cre'] !== '') {
            $partes[] = $filtros['deb_cre'] === 'D' ? 'Só débitos' : 'Só créditos';
        }
        $data = fn($d) => implode('/', array_reverse(explode('-', $d)));
        if ($filtros['inicio'] !== '' || $filtros['fim'] !== '') {
            $partes[] = 'Referência: ' . ($filtros['inicio'] !== '' ? 'de ' . $data($filtros['inicio']) : '') . ($filtros['fim'] !== '' ? ' até ' . $data($filtros['fim']) : '');
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial_nome'] !== '' ? mb_strimwidth($filtros['filial_nome'], 0, 80, '…') : $filtros['filial']);
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os lançamentos';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/realty/administration_extras/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/administration_extras/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
