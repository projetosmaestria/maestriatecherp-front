<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Cadastros > Imóveis (SAX desktop: IMOBILIARIA/forms_cadastro/u_cadastroboxes.pas e
 * forms_consulta/u_consultaboxes.pas). Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS
 * na API (/imovel), que confere as permissões e as empresas liberadas de novo.
 */
class Properties extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Cadastros > 445 - Box/Imóvel, ou Shopping > Cadastros >
    // 704 - Box/Imóvel (o mesmo cadastro nos dois módulos: basta uma das duas)
    private const PERMISSAO_CONSULTAR = '445.01|704.01';
    private const PERMISSAO_NOVO = '445.02|704.02';
    private const PERMISSAO_ALTERAR = '445.03|704.03';
    private const PERMISSAO_EXCLUIR = '445.04|704.04';
    private const PERMISSAO_RELATORIOS = '445.05|704.05';

    private const ORDENACOES = ['codigo', 'identificacao', 'filial', 'tipo_admin', 'proprietario', 'locatario', 'valor_locacao', 'ativo',
        'qtd_proprietarios', 'area_interna', 'area_frontal'];
    private const TIPOS = ['P' => 'Própria', 'A' => 'Administrada'];
    private const TELA = 'realty/properties';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Imóveis",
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
        $this->scripts_m[] = '/dist/js/realty/properties/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/properties/index');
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
     * Exporta os imóveis com os mesmos filtros e ordem da listagem.
     * GET realty/properties/exportar/{csv|xlsx|pdf}?texto=&filial=&ativo=&locacao=&tipo_admin=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'identificacao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'imovel/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $colunas, 'filial' => $filtros['filial'], 'ativo' => $filtros['ativo'],
                'locacao' => $filtros['locacao'], 'tipo_admin' => $filtros['tipo_admin'],
            ], fn($v) => $v !== '') + [
                'texto'  => $filtros['texto'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de imóveis agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'imoveis-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $empresa = fn($r) => trim($r->filial . ($r->empresa_nome !== '' ? ' - ' . $r->empresa_nome : ''));
        $tipoNome = fn($r) => self::TIPOS[$r->tipo_admin] ?? 'Sem tipo';
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo';
        $locacao = fn($r) => trim((string) ($r->locatario_nome ?? '')) !== '' ? $r->locatario_nome : 'Disponível';
        // Shopping: o box pode ter uma locação ativa em cada empresa (os números saem juntos na mesma célula)
        $contratos = fn($r) => count($r->locacoes ?? []) > 1
            ? implode(', ', array_map(fn($l) => $l->codigo . ' (' . ($l->empresa_nome !== '' ? $l->empresa_nome : 'empresa ' . $l->filial) . ')', $r->locacoes))
            : ($r->locacao_codigo ? (int) $r->locacao_codigo : '');
        $proprietario = fn($r) => trim((string) ($r->proprietario_nome ?? '')) . ((int) ($r->qtd_proprietarios ?? 0) > 1 ? ' (+' . ((int) $r->qtd_proprietarios - 1) . ')' : '');
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Imóvel', 'largura' => '17%'],
                ['titulo' => 'Empresa', 'largura' => '15%'],
                ['titulo' => 'Tipo', 'largura' => '9%'],
                ['titulo' => 'Proprietário', 'largura' => '21%'],
                ['titulo' => 'Locação', 'largura' => '18%'],
                ['titulo' => 'Valor sugerido', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '9%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->identificacao . ' (cód. ' . $r->codigo . ')', $empresa($r), $tipoNome($r), $proprietario($r), $locacao($r),
                $moeda($r->valor_locacao_sugerido ?? 0), $situacao($r),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de imóveis', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('imoveis', explode(',', $colunas), $dados->data, $colunasTexto, [
                'imovel'       => fn($c) => [['Código', fn($r) => (int) $r->codigo, false], [$c->rotulo, fn($r) => (string) $r->identificacao, true]],
                'empresa'      => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'tipo_admin'   => fn($c) => [[$c->rotulo, $tipoNome, false]],
                'proprietario' => fn($c) => [['Cód. proprietário', fn($r) => $r->proprietario_codigo ? (int) $r->proprietario_codigo : '', false],
                    [$c->rotulo, fn($r) => (string) ($r->proprietario_nome ?? ''), false], ['Proprietários', fn($r) => (int) ($r->qtd_proprietarios ?? 0), false]],
                'locacao'      => fn($c) => [['Contrato de locação', $contratos, false], ['Locatário', $locacao, false]],
                'codigo'       => fn($c) => [['Código', fn($r) => (int) $r->codigo, false]],
                'contagem'     => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
                'coeficiente'  => fn($c) => [[$c->rotulo, fn($r) => isset($r->{$c->dado}) ? (float) $r->{$c->dado} : '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Imóveis', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Identificação', 'Cód. empresa', 'Empresa', 'Tipo', 'Cód. proprietário', 'Proprietário', 'Proprietários',
            'Contrato de locação', 'Locatário', 'Valor sugerido', 'Área interna (m²)', 'Área frontal (m²)', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $r->identificacao, $r->filial, $r->empresa_nome, $tipoNome($r), $r->proprietario_codigo ?: '', $r->proprietario_nome ?? '',
                $r->qtd_proprietarios ?? 0, $contratos($r), $locacao($r), (float) ($r->valor_locacao_sugerido ?? 0), (float) ($r->area_interna ?? 0),
                (float) ($r->area_frontal ?? 0), $situacao($r)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Imóveis', $linhas, $descricaoFiltros, [2], 'C2');
    }

    /**
     * Relatórios da listagem em PDF, com os modelos do desktop (consulta de imóveis > Imprimir):
     *   imoveis       — Relação de imóveis (relatorioImoveis.fr3): por empresa, com os proprietários (opcional);
     *   proprietarios — Imóveis por proprietário (relatorioBoxPorProprietario.fr3).
     * Usam os filtros da tela ou só os imóveis selecionados (ids). A rota termina em /exportar/<modelo>/pdf para
     * acima de 1.000 imóveis ser gerada em segundo plano (Notificacoes::exportar), como as exportações.
     * GET realty/properties/exportar/{imoveis|proprietarios}/pdf?<filtros da listagem>&ids=&proprietario=&proprietario_nome=&mostrar_proprietarios=S&mostrar_coeficientes=S
     */
    public function relatorio($modelo = '', $formato = 'pdf')
    {
        $titulos = ['imoveis' => 'Relação de imóveis', 'proprietarios' => 'Imóveis por proprietário'];
        if (!isset($titulos[$modelo]) || strtolower((string) $formato) !== 'pdf') {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }

        $filtros = $this->lerFiltros();
        $ids = preg_match('/^[0-9,]+$/', (string) $this->request->getGet('ids')) ? trim((string) $this->request->getGet('ids'), ',') : '';
        $proprietario = (int) $this->request->getGet('proprietario');
        $resposta = $this->curl->request('GET', 'imovel/relatorio', [
            'http_errors' => false,
            'timeout' => 180,
            'query' => array_filter([
                'texto' => $filtros['texto'], 'filial' => $filtros['filial'], 'ativo' => $filtros['ativo'], 'locacao' => $filtros['locacao'],
                'tipo_admin' => $filtros['tipo_admin'], 'avancado' => $filtros['avancado'], 'ids' => $ids, 'proprietario' => $proprietario ?: '',
            ], fn($v) => $v !== ''),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 403) {
            return $this->response->setStatusCode(403)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Sem permissão.')));
        }
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e gere de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->imoveis)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o relatório de imóveis agora. Volte e tente novamente.');
        }

        // Selecionados: os filtros da tela não valem (a API recebe só os códigos)
        $descricao = $ids !== '' ? 'Imóveis selecionados na listagem (' . count(explode(',', $ids)) . ')' : $this->descreverFiltros($filtros);
        if ($proprietario) {
            $nome = trim((string) $this->request->getGet('proprietario_nome'));
            $descricao .= ' · Proprietário: ' . ($nome !== '' ? mb_strimwidth($nome, 0, 80, '…') : $proprietario);
        }
        $corpo = $modelo === 'imoveis'
            ? view('realty/properties/relatorio_imoveis', [
                'imoveis' => $dados->imoveis,
                'proprietarios' => $this->request->getGet('mostrar_proprietarios') !== 'N',
                'coeficientes' => !empty($dados->shopping) && $this->request->getGet('mostrar_coeficientes') !== 'N',
            ])
            : view('realty/properties/relatorio_proprietarios', ['imoveis' => $dados->imoveis, 'proprietario' => $proprietario]);
        $estilos = '.grupo { margin: 10px 0 4px; padding: 4px 6px; background: #e8edf3; border-left: 3px solid #3d5170; font-weight: bold; font-size: 9pt; }
            .proprietario { margin: 12px 0 4px; padding: 4px 6px; background: #e8edf3; border-left: 3px solid #3d5170; page-break-after: avoid; }
            .proprietario-nome { font-weight: bold; font-size: 9pt; }
            .totais { margin: 3px 0 8px; padding: 3px 6px; border-top: 1px solid #3d5170; font-weight: bold; text-align: right; }
            .totais.geral { margin-top: 12px; border-top-width: 2px; font-size: 9pt; }
            table.lista.agrupada tr:nth-child(even) td { background: transparent; }
            table.lista.agrupada tr.socios td { padding-top: 0; background: #f3f6fa; }
            table.lista.agrupada tr.imovel td { border-bottom: 0; }
            .socio { padding: 1px 0; }';

        return (new Exportacao($this->curl))->pdf(
            ($modelo === 'imoveis' ? 'relacao-de-imoveis-' : 'imoveis-por-proprietario-') . date('Ymd-Hi'),
            $titulos[$modelo], [], [], $descricao, 'portrait',
            ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($dados->imoveis)]
        );
    }

    /** Filtros da listagem vindos na URL (exportação e relatórios). */
    private function lerFiltros(): array
    {
        $sn = fn($v) => in_array($v, ['S', 'N'], true) ? $v : '';
        $tipo = (string) $this->request->getGet('tipo_admin');
        return [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'filial'   => (int) $this->request->getGet('filial') > 0 ? (string) (int) $this->request->getGet('filial') : '',
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'ativo'    => $sn((string) $this->request->getGet('ativo')),
            'locacao'  => $sn((string) $this->request->getGet('locacao')),
            'tipo_admin' => isset(self::TIPOS[$tipo]) || $tipo === 'sem' ? $tipo : '',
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
        if ($filtros['ativo'] !== '') {
            $partes[] = $filtros['ativo'] === 'S' ? 'Ativos' : 'Inativos';
        }
        if ($filtros['locacao'] !== '') {
            $partes[] = $filtros['locacao'] === 'S' ? 'Com locação ativa' : 'Sem locação ativa';
        }
        if ($filtros['tipo_admin'] !== '') {
            $partes[] = 'Tipo: ' . (self::TIPOS[$filtros['tipo_admin']] ?? 'Sem tipo');
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os imóveis';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/realty/properties/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/properties/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
