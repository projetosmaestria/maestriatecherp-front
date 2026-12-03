<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Histórico de locações (auditoria da locação; SAX desktop: IMOBILIARIA/forms_consulta/
 * u_consultaAuditoriaLocacao.pas, forms_cadastro/u_cadastroAuditoriaLocacao.pas e o relatório
 * relatorioHistoricoLocacoes.fr3). Monta as páginas, a exportação e o relatório do histórico da locação; a listagem e a
 * gravação são feitas pelo JS na API (/locacao_historico), que confere a permissão e as empresas liberadas de novo.
 * No desktop a permissão 459 tem só "Acessar", que vale para tudo (consultar, incluir, alterar, excluir e imprimir).
 */
class Lease_history extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Auditoria > 459 - Auditoria locação
    private const PERMISSAO = '459.01';

    private const ORDENACOES = ['codigo', 'data', 'data_alteracao', 'locacao', 'locatario', 'tipo', 'usuario', 'filial', 'locacao_situacao'];
    public const TIPOS = ['A' => 'Automático', 'M' => 'Manual'];
    public const SITUACOES_LOCACAO = ['A' => 'Ativa', 'I' => 'Inativa', 'C' => 'Cancelada', 'X' => 'Contrato excluído'];
    private const TELA = 'realty/lease_history';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Histórico de locações",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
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
        $this->scripts_m[] = '/dist/js/realty/lease_history/index.js';
        // Abrir já filtrado por uma locação (Mais ações de outras telas): ?locacao=
        $this->context['locacao'] = (int) $this->request->getGet('locacao') > 0 ? (int) $this->request->getGet('locacao') : '';
        return $this->tela('realty/lease_history/index');
    }

    public function create() {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        // Nova observação já com a locação (Mais ações): ?locacao=
        $this->context['locacao'] = (int) $this->request->getGet('locacao') > 0 ? (int) $this->request->getGet('locacao') : '';
        return $this->formulario('create');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        return $this->formulario('edit', $id);
    }

    public function view($id) {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        return $this->formulario('view', $id);
    }

    /**
     * Exporta o histórico com os mesmos filtros e ordem da listagem.
     * GET realty/lease_history/exportar/{csv|xlsx|pdf}?texto=&tipo=&inicio=&fim=&filial=&locacao=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'data';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $dados = $this->consultar('locacao_historico/', array_filter([
            'avancado' => $filtros['avancado'], 'colunas' => $colunas, 'filial' => $filtros['filial'], 'tipo' => $filtros['tipo'],
            'inicio' => $filtros['inicio'], 'fim' => $filtros['fim'], 'locacao' => $filtros['locacao'],
        ], fn($v) => $v !== '') + [
            'texto' => $filtros['texto'], 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ]);
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'historico-locacoes-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $tipo = fn($r) => self::TIPOS[$r->tipo] ?? '';
        $situacao = fn($r) => self::SITUACOES_LOCACAO[$r->locacao_situacao] ?? '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Data', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Locação', 'largura' => '22%'],
                ['titulo' => 'Imóveis', 'largura' => '10%'],
                ['titulo' => 'Histórico'],
                ['titulo' => 'Tipo', 'largura' => '8%'],
                ['titulo' => 'Usuário', 'largura' => '10%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => self::data($r->data), 'sub' => $r->hora ?? ''],
                ['texto' => $r->locacao . ' - ' . self::locatario($r), 'sub' => $r->locacao_situacao === 'X' ? 'Contrato excluído' : ($r->empresa_nome ?? '')],
                $r->imoveis ?? '', $r->mensagem, $tipo($r), $r->usuario_nome ?: ('Usuário ' . $r->usuario),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Histórico de locações', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('historico_locacao', explode(',', $colunas), $dados->data, $colunasTexto, [
                'data_hora'        => fn($c) => [[$c->rotulo, fn($r) => self::data($r->data), false], ['Hora', fn($r) => (string) ($r->hora ?? ''), false]],
                'locacao'          => fn($c) => [['Locação', fn($r) => (int) $r->locacao, false], ['Cód. locatário', fn($r) => (int) $r->locatario ?: '', false],
                    ['Locatário', fn($r) => self::locatario($r), false]],
                'mensagem'         => fn($c) => [[$c->rotulo, fn($r) => (string) $r->mensagem, true]],
                'tipo_registro'    => fn($c) => [[$c->rotulo, $tipo, false]],
                'usuario'          => fn($c) => [['Cód. usuário', fn($r) => (int) $r->usuario, false], [$c->rotulo, fn($r) => (string) $r->usuario_nome, false]],
                'empresa'          => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial ?: '', false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'locacao_situacao' => fn($c) => [[$c->rotulo, $situacao, false]],
                'codigo'           => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0) ?: '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Histórico de locações', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Registro', 'Data', 'Hora', 'Tipo', 'Locação', 'Cód. locatário', 'Locatário', 'Situação da locação', 'Cód. empresa', 'Empresa',
            'Imóveis', 'Cód. usuário', 'Usuário', 'Histórico', 'Última alteração']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) ($r->numero ?? $r->codigo), self::data($r->data), (string) ($r->hora ?? ''), $tipo($r), (int) $r->locacao, (int) $r->locatario ?: '',
                self::locatario($r), $situacao($r), (int) $r->filial ?: '', $r->empresa_nome, $r->imoveis, (int) $r->usuario, $r->usuario_nome, $r->mensagem,
                self::data($r->data_alteracao)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Histórico de locações', $linhas, $descricaoFiltros, [13], 'B2');
    }

    /**
     * Relatório "Histórico da locação" (Mais ações), como o relatorioHistoricoLocacoes.fr3 do desktop: a locação
     * (locatário, empresa, situação, vigência e imóveis) e todos os registros dela em ordem de data.
     * GET realty/lease_history/relatorio/{locação}
     */
    public function relatorio($locacao)
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $dados = $this->consultar('locacao_historico/locacao/' . (int) $locacao . '/registros', []);
        if (!is_object($dados)) {
            return $dados;
        }
        $corpo = view('realty/lease_history/relatorio_locacao', ['dados' => $dados]);
        $l = $dados->locacao ?? null;
        $descricao = 'Locação ' . (int) $dados->numero . ($l ? ' - ' . self::locatario($l) : ' (contrato excluído)');
        return (new Exportacao($this->curl))->pdf('historico-locacao-' . (int) $dados->numero . '-' . date('Ymd-Hi'), 'Histórico da locação', [], [], $descricao, 'portrait', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS_RELATORIO, 'total' => count($dados->registros ?? []),
        ]);
    }

    public const ESTILOS_RELATORIO = '
        table.dados { width: 100%; border-collapse: collapse; margin: 4px 0 10px; }
        table.dados td { padding: 3px 6px; border-bottom: 1px solid #dde2e8; vertical-align: top; }
        table.dados td.rotulo { color: #6b7280; width: 18%; }
        .vazio { color: #6b7280; font-style: italic; margin: 2px 0 6px; }
        .texto { white-space: pre-line; }
        .ativo { color: #1e7e34; font-weight: bold; }
        .inativo { color: #b42318; font-weight: bold; }
    ';

    /** Resposta da API (GET); a resposta de erro pronta quando a API falha. */
    private function consultar(string $caminho, array $query)
    {
        $resposta = $this->curl->request('GET', $caminho, ['http_errors' => false, 'timeout' => 120, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if ($status === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e tente de novo.');
        }
        if ($status === 404 || $status === 403) {
            return $this->response->setStatusCode($status)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não encontrado.')));
        }
        if ($status !== 200 || !is_object($dados)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo do histórico de locações agora. Volte e tente novamente.');
        }
        return $dados;
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $tipo = (string) $this->request->getGet('tipo');
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) ? (string) $v : '';
        return [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'tipo'     => isset(self::TIPOS[$tipo]) ? $tipo : '',
            'inicio'   => $data($this->request->getGet('inicio')),
            'fim'      => $data($this->request->getGet('fim')),
            'filial'   => (int) $this->request->getGet('filial') > 0 ? (string) (int) $this->request->getGet('filial') : '',
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'locacao'  => (int) $this->request->getGet('locacao') > 0 ? (string) (int) $this->request->getGet('locacao') : '',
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
        if ($filtros['tipo'] !== '') {
            $partes[] = 'Tipo: ' . self::TIPOS[$filtros['tipo']];
        }
        if ($filtros['inicio'] !== '' || $filtros['fim'] !== '') {
            $partes[] = 'Registro: ' . ($filtros['inicio'] !== '' ? 'de ' . self::data($filtros['inicio']) : '') . ($filtros['fim'] !== '' ? ' até ' . self::data($filtros['fim']) : '');
        }
        if ($filtros['locacao'] !== '') {
            $partes[] = 'Locação: ' . $filtros['locacao'];
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial_nome'] !== '' ? mb_strimwidth($filtros['filial_nome'], 0, 80, '…') : $filtros['filial']);
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todo o histórico';
    }

    public static function data($d): string
    {
        return $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
    }

    public static function locatario($r): string
    {
        $nome = trim((string) ($r->locatario_nome ?? ''));
        if ($nome !== '') {
            return $nome;
        }
        return !empty($r->locatario) ? 'Cliente ' . $r->locatario : 'Contrato excluído';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/realty/lease_history/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/lease_history/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
