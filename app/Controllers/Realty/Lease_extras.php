<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Lançamentos extras da locação (SAX desktop: IMOBILIARIA/forms_consulta/u_consultaExtraLocacao.pas,
 * forms_cadastro/u_cadastroExtraLocacao.pas e o relatório relatorioExtraLocacao.fr3). Monta as páginas, a exportação
 * e o relatório agrupado; a listagem e a gravação são feitas pelo JS na API (/locacao_extra), que confere as
 * permissões e as empresas liberadas de novo.
 */
class Lease_extras extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Contratos > 449 - Contrato de Locação > 451 - Extras Contrato de Locação
    private const PERMISSAO_CONSULTAR = '451.01';
    private const PERMISSAO_NOVO = '451.02';
    private const PERMISSAO_ALTERAR = '451.03';
    private const PERMISSAO_EXCLUIR = '451.04';
    private const PERMISSAO_RELATORIOS = '451.05';

    private const ORDENACOES = ['codigo', 'vencimento', 'locacao', 'locatario', 'imovel', 'servico', 'parcela', 'valor', 'situacao', 'repassar',
        'soma_base_ir', 'situacao_repasse', 'ordem', 'deb_cre', 'filial'];
    public const SITUACOES = ['A' => 'Em aberto', 'P' => 'Prévia', 'F' => 'Faturado', 'C' => 'Cancelado'];
    public const CORES = ['A' => '#d39e00', 'P' => '#17a2b8', 'F' => '#28a745', 'C' => '#6c757d'];
    // O valor gravado continua D/C (desktop); na tela, pelo efeito no locatário
    public const DEB_CRE = ['C' => 'Cobrança', 'D' => 'Desconto'];
    private const AGRUPAMENTOS = ['' => 'Não agrupar', 'imovel' => 'Imóvel', 'servico' => 'Serviço'];
    private const TELA = 'realty/lease_extras';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Lançamentos extras da locação",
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
        $this->scripts_m[] = '/dist/js/realty/lease_extras/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/lease_extras/index');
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
     * Exporta os lançamentos com os mesmos filtros e ordem da listagem. Com relatorio=agrupado (só PDF), gera o
     * relatório agrupado do desktop (relatorioExtraLocacao.fr3) com os selecionados (ids) ou os filtrados.
     * GET realty/lease_extras/exportar/{csv|xlsx|pdf}?texto=&situacao=&deb_cre=&inicio=&fim=&filial=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     *     &relatorio=agrupado&agrupar=imovel|servico&ids=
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
        if ($formato === 'pdf' && $this->request->getGet('relatorio') === 'agrupado') {
            return $this->relatorioAgrupado($filtros);
        }

        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'vencimento';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $dados = $this->consultar($filtros, ['colunas' => $colunas, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]);
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'lancamentos-extras-locacao-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros)
            . ' · Cobranças: R$ ' . self::moeda($dados->cobrancas ?? 0) . ' · Descontos: R$ ' . self::moeda($dados->descontos ?? 0);
        $situacao = fn($r) => self::SITUACOES[$r->situacao] ?? '';
        $situacaoRepasse = fn($r) => self::SITUACOES[$r->situacao_repasse] ?? '';
        $debCre = fn($r) => self::DEB_CRE[$r->deb_cre] ?? '';
        $simNao = fn($v) => $v === 'S' ? 'Sim' : 'Não';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Vencimento', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Locação', 'largura' => '22%'],
                ['titulo' => 'Imóvel', 'largura' => '10%'],
                ['titulo' => 'Serviço', 'largura' => '20%'],
                ['titulo' => 'Parc.', 'largura' => '5%', 'classe' => 'num direita'],
                ['titulo' => 'C/D', 'largura' => '8%'],
                ['titulo' => 'Valor', 'largura' => '10%', 'classe' => 'num direita'],
                ['titulo' => 'Situação', 'largura' => '9%'],
                ['titulo' => 'Repassar', 'largura' => '8%'],
            ];
            $linhas = array_map(fn($r) => [
                self::data($r->vencimento), ['texto' => $r->locacao . ' - ' . self::locatario($r), 'sub' => $r->empresa_nome ?? ''],
                $r->imovel_nome ?: ('Imóvel ' . $r->imovel), $r->servico . ' - ' . trim((string) $r->servico_nome), (int) $r->parcela, $debCre($r),
                self::moeda($r->valor), ['texto' => $situacao($r), 'cor' => self::CORES[$r->situacao] ?? '#6c757d'], $simNao($r->repassar),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Lançamentos extras da locação', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('extras_locacao', explode(',', $colunas), $dados->data, $colunasTexto, [
                'locacao'          => fn($c) => [['Locação', fn($r) => (int) $r->locacao, false], ['Cód. locatário', fn($r) => (int) $r->locatario, false],
                    ['Locatário', fn($r) => self::locatario($r), false]],
                'servico'          => fn($c) => [['Cód. serviço', fn($r) => (int) $r->servico, false], [$c->rotulo, fn($r) => (string) $r->servico_nome, false]],
                'valor_dc'         => fn($c) => [[$c->rotulo, fn($r) => (float) $r->valor, false], ['Cobrança/desconto', $debCre, false]],
                'situacao_extra'   => fn($c) => [[$c->rotulo, $situacao, false]],
                'situacao_repasse' => fn($c) => [[$c->rotulo, $situacaoRepasse, false]],
                'deb_cre'          => fn($c) => [[$c->rotulo, $debCre, false]],
                'empresa'          => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'codigo'           => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0) ?: '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Lançamentos extras da locação', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Lançamento', 'Vencimento', 'Locação', 'Cód. locatário', 'Locatário', 'Cód. empresa', 'Empresa', 'Cód. imóvel', 'Imóvel',
            'Cód. serviço', 'Serviço', 'Parcela', 'Cobrança/desconto', 'Valor', 'Situação', 'Repassar', 'Somar na base do IR', 'Situação do repasse',
            'Ordem de aluguel', 'Observação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) ($r->numero ?? $r->codigo), self::data($r->vencimento), (int) $r->locacao, (int) $r->locatario, self::locatario($r), (int) $r->filial,
                $r->empresa_nome, (int) $r->imovel, $r->imovel_nome, (int) $r->servico, $r->servico_nome, (int) $r->parcela, $debCre($r), (float) $r->valor,
                $situacao($r), $simNao($r->repassar), $simNao($r->soma_base_ir), $situacaoRepasse($r), $r->ordem ?: '', $r->observacao];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Lançamentos extras da locação', $linhas, $descricaoFiltros, [9], 'B2');
    }

    /**
     * Relatório agrupado (Mais ações e menu Exportar), como o relatorioExtraLocacao.fr3 do desktop: sem os cancelados,
     * agrupado por imóvel ou por serviço (ou sem agrupar), em ordem de vencimento, com os subtotais de cada grupo e os
     * totais de cobranças e de descontos separados. Usa os selecionados (ids) ou, sem seleção, os filtros da listagem.
     */
    private function relatorioAgrupado(array $filtros)
    {
        $agrupar = (string) $this->request->getGet('agrupar');
        $agrupar = array_key_exists($agrupar, self::AGRUPAMENTOS) ? $agrupar : '';
        // Sem os cancelados (o desktop sempre exclui): das situações filtradas, fica o que não é C
        $situacoes = $filtros['situacao'] === '' ? ['A', 'P', 'F'] : array_values(array_diff(explode(',', $filtros['situacao']), ['C']));
        $descricao = ($filtros['ids'] !== '' ? 'Lançamentos selecionados (' . count(explode(',', $filtros['ids'])) . ')' : $this->descreverFiltros($filtros))
            . ' · Sem os cancelados · ' . ($agrupar ? 'Agrupado por ' . mb_strtolower(self::AGRUPAMENTOS[$agrupar]) : 'Sem agrupar');

        $registros = [];
        if ($situacoes) {
            $consulta = $filtros['ids'] !== '' ? ['ids' => $filtros['ids'], 'texto' => '', 'filial' => '', 'deb_cre' => '', 'inicio' => '', 'fim' => '', 'avancado' => ''] : [];
            $dados = $this->consultar(array_merge($filtros, $consulta, ['situacao' => implode(',', $situacoes)]),
                ['ordem' => json_encode([['campo' => 'vencimento', 'ordem' => 'asc']])]);
            if (!is_object($dados)) {
                return $dados;
            }
            $registros = $dados->data;
        }

        $chave = fn($r) => match ($agrupar) {
            'imovel' => trim(sprintf('%04d / %s', (int) $r->imovel, $r->imovel_nome ?: 'Imóvel ' . $r->imovel)),
            'servico' => $r->servico . ' - ' . (trim((string) $r->servico_nome) ?: 'Serviço ' . $r->servico),
            default => '',
        };
        usort($registros, fn($a, $b) => [$chave($a), (string) $a->vencimento, (string) $a->imovel_nome, (int) $a->numero]
            <=> [$chave($b), (string) $b->vencimento, (string) $b->imovel_nome, (int) $b->numero]);
        $grupos = [];
        foreach ($registros as $r) {
            $grupos[$chave($r)][] = $r;
        }

        $corpo = view('realty/lease_extras/relatorio_agrupado', ['grupos' => $grupos, 'agrupar' => $agrupar]);
        return (new Exportacao($this->curl))->pdf('relatorio-extras-locacao-' . date('Ymd-Hi'), 'Relatório de extras da locação', [], [], $descricao, 'landscape', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS_RELATORIO, 'total' => count($registros),
        ]);
    }

    public const ESTILOS_RELATORIO = '
        h2.secao { font-size: 10pt; color: #3d5170; margin: 12px 0 5px; border-bottom: 1px solid #dde2e8; padding-bottom: 2px; }
        table.dados { width: 60%; border-collapse: collapse; margin-top: 4px; }
        table.dados td { padding: 3px 6px; border-bottom: 1px solid #dde2e8; }
        table.dados td.rotulo { color: #6b7280; }
        tr.total td { font-weight: bold; background: #eef2f7 !important; border-top: 1px solid #9aa5b1; }
        .vazio { color: #6b7280; font-style: italic; margin: 2px 0 6px; }
        .desconto { color: #b42318; }
    ';

    /** Lançamentos da API com os filtros (todos, sem paginar); a resposta de erro pronta quando a API falha. */
    private function consultar(array $filtros, array $extra)
    {
        $resposta = $this->curl->request('GET', 'locacao_extra/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $extra['colunas'] ?? '', 'filial' => $filtros['filial'], 'situacao' => $filtros['situacao'],
                'deb_cre' => $filtros['deb_cre'], 'inicio' => $filtros['inicio'], 'fim' => $filtros['fim'], 'ids' => $filtros['ids'] ?? '',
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
                ->setBody('Não foi possível gerar a exportação de lançamentos extras agora. Volte e tente novamente.');
        }
        return $dados;
    }

    /** Filtros da listagem vindos na URL (exportação e relatório). */
    private function lerFiltros(): array
    {
        $situacoes = array_values(array_filter(explode(',', strtoupper((string) $this->request->getGet('situacao'))), fn($s) => isset(self::SITUACOES[$s])));
        $debCre = (string) $this->request->getGet('deb_cre');
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) ? (string) $v : '';
        $ids = (string) $this->request->getGet('ids');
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
            // Selecionados na grid (relatório agrupado): códigos separados por vírgula
            'ids'      => preg_match('/^[A-Za-z0-9]+(,[A-Za-z0-9]+)*$/', $ids) ? $ids : '',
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
            $partes[] = $filtros['deb_cre'] === 'C' ? 'Só cobranças' : 'Só descontos';
        }
        if ($filtros['inicio'] !== '' || $filtros['fim'] !== '') {
            $partes[] = 'Vencimento: ' . ($filtros['inicio'] !== '' ? 'de ' . self::data($filtros['inicio']) : '') . ($filtros['fim'] !== '' ? ' até ' . self::data($filtros['fim']) : '');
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
        $this->scripts_m[] = '/dist/js/realty/lease_extras/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/lease_extras/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
