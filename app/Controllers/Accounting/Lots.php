<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil > Lote de lançamentos (SAX desktop: CONTABIL/forms_consulta/u_consultaLoteContabil.pas e
 * forms_cadastro/u_cadastroLoteContabil.pas, com as correções dos commits c490c7f8c e ed229f98c do desktop). Monta as
 * páginas, a exportação e o relatório de conferência; a listagem, a gravação, a exclusão e o recálculo são feitos pelo
 * JS na API (/contabil_lote), que confere as permissões de novo.
 *
 * Permissões (164 - Consulta Lançamentos): .01 abre a tela, .02 inclui, .03 altera, .04 exclui, .05 exportação e
 * relatório de conferência, .06 altera e recalcula os lotes gerados pela integração (pagar, receber e arquivo retorno).
 */
class Lots extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Contábil e Escrita > Contábil > 164 - Consulta Lançamentos
    private const PERMISSAO_CONSULTAR = '164.01';
    private const PERMISSAO_NOVO = '164.02';
    private const PERMISSAO_ALTERAR = '164.03';
    private const PERMISSAO_RELATORIO = '164.05';

    private const ORDENACOES = ['codigo', 'periodo', 'data_lancamento', 'empresa', 'total', 'situacao', 'origem', 'titulo', 'data_cadastro'];
    private const SITUACOES = ['A' => 'Abertos', 'E' => 'Encerrados'];
    private const ORIGENS = ['M' => 'Manuais', 'P' => 'Pagar', 'R' => 'Receber', 'I' => 'Imobiliária (arquivo retorno)'];
    private const TELA = 'accounting/lots';
    // Relatório de conferência: um bloco por lote (cabeçalho, lançamentos e total), totais por empresa e resumo por conta
    private const ESTILOS_CONFERENCIA = '
        .lote { margin: 0 0 10px; page-break-inside: avoid; }
        .lote-topo { background: #eef2f5; border: 1px solid #d5dde3; padding: 4px 6px; font-size: 8.5px; }
        .lote-topo b { font-size: 9.5px; }
        .lote-hist { color: #4b5563; font-size: 8px; margin-top: 2px; }
        table.mvtos { width: 100%; border-collapse: collapse; font-size: 8px; }
        table.mvtos th { text-align: left; border-bottom: 1px solid #9ca3af; padding: 3px 4px; color: #374151; }
        table.mvtos td { border-bottom: 1px solid #e5e7eb; padding: 3px 4px; vertical-align: top; }
        table.mvtos .num { text-align: right; white-space: nowrap; }
        table.mvtos tr.total td { border-bottom: none; font-weight: bold; }
        .sub { color: #6b7280; font-size: 7px; }
        .alerta { color: #b45309; }
        h2.secao { font-size: 11px; margin: 14px 0 6px; border-bottom: 1px solid #1e1d3f; color: #1e1d3f; }
        .duas { width: 100%; }
        .duas td.metade { width: 50%; vertical-align: top; padding-right: 8px; }
    ';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css', '/dist/css/lote_contabil.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Lote de lançamentos",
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
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url(self::TELA));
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
        $this->scripts_m[] = '/dist/js/accounting/lots/index.js';
        return $this->tela('accounting/lots/index');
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

    /** Filtros da listagem (os mesmos da grid), já conferidos. */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : '';
        return [
            'texto'          => $g('texto'),
            'filial'         => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'filial_texto'   => $g('filial_texto'),
            'situacao'       => isset(self::SITUACOES[$g('situacao')]) ? $g('situacao') : '',
            'origem'         => isset(self::ORIGENS[$g('origem')]) ? $g('origem') : '',
            'data_inicial'   => $data($g('data_inicial')),
            'data_final'     => $data($g('data_final')),
            'ids'            => preg_match('/^[\w,-]+$/', $g('ids')) ? $g('ids') : '',
            'avancado'       => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
    }

    private function parametrosApi(array $f): array
    {
        return array_filter([
            'filial' => $f['filial'], 'situacao' => $f['situacao'], 'origem' => $f['origem'], 'data_inicial' => $f['data_inicial'],
            'data_final' => $f['data_final'], 'ids' => $f['ids'], 'avancado' => $f['avancado'],
        ], fn($v) => $v !== '') + ['texto' => $f['texto']];
    }

    /**
     * Exporta os lotes com os mesmos filtros e ordem da listagem.
     * GET accounting/lots/exportar/{csv|xlsx|pdf}?texto=&filial=&situacao=&origem=&data_inicial=&data_final=&avancado=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIO)) {
            return $negado;
        }

        $filtros = $this->lerFiltros();
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'codigo';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'contabil_lote/', [
            'http_errors' => false,
            'timeout' => 180,
            'query' => $this->parametrosApi($filtros) + array_filter(['colunas' => $colunas]) + [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação dos lotes agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'lotes-contabeis-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $data = fn($iso) => $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
        $empresa = fn($r) => $r->filial ? $r->filial . ($r->empresa_nome ? ' - ' . $r->empresa_nome : '') : 'Sem empresa';
        $conta = fn($c) => $c && !empty($c->codigo) ? trim(($c->cod_contabil ?: $c->codigo) . ' ' . ($c->nome ?? '')) : 'Diversos';
        $historico = fn($r) => trim(preg_replace('/\s+/', ' ', (string) $r->historico));
        $situacao = fn($r) => $r->bloqueio && $r->situacao !== 'E' ? 'Aberto (competência encerrada)' : $r->situacao_nome;

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Lote', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Competência', 'largura' => '9%'],
                ['titulo' => 'Lançamento', 'largura' => '9%'],
                ['titulo' => 'Empresa', 'largura' => '14%'],
                ['titulo' => 'Histórico', 'largura' => '26%'],
                ['titulo' => 'Débito / crédito', 'largura' => '18%'],
                ['titulo' => 'Total', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Origem / situação', 'largura' => '9%'],
            ];
            $linhas = array_map(fn($r) => [
                (int) $r->numero, $r->competencia, $data($r->data_lancamento), $empresa($r),
                ['texto' => mb_strimwidth($historico($r), 0, 160, '…'), 'sub' => (int) $r->qtd_lancamentos . ' lançamento(s)'],
                ['texto' => $conta($r->conta_debito), 'sub' => $conta($r->conta_credito)],
                number_format((float) $r->total, 2, ',', '.'),
                ['texto' => $r->origem_nome, 'sub' => $situacao($r)],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de lotes de lançamentos contábeis', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('lotes_contabeis', explode(',', $colunas), $dados->data, $colunasTexto, [
                'lote'     => fn($c) => [['Lote', fn($r) => (int) $r->numero, false], ['Histórico', $historico, false]],
                'periodo'  => fn($c) => [['Competência', fn($r) => (string) $r->competencia, true]],
                'empresa'  => fn($c) => [[$c->rotulo, $empresa, false]],
                'contas'   => fn($c) => [['Conta a débito', fn($r) => $conta($r->conta_debito), false], ['Conta a crédito', fn($r) => $conta($r->conta_credito), false]],
                'origem'   => fn($c) => [[$c->rotulo, fn($r) => (string) $r->origem_nome, false]],
                'situacao' => fn($c) => [[$c->rotulo, $situacao, false]],
                'codigo'   => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Lotes contábeis', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Lote', 'Competência', 'Data do lançamento', 'Empresa', 'Histórico', 'Conta a débito', 'Conta a crédito', 'Total', 'Lançamentos', 'Origem', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                (int) $r->numero, $r->competencia, $data($r->data_lancamento), $empresa($r), $historico($r), $conta($r->conta_debito),
                $conta($r->conta_credito), (float) $r->total, (int) $r->qtd_lancamentos, $r->origem_nome, $situacao($r),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Lotes contábeis', $linhas, $descricaoFiltros, [2], 'C2');
    }

    /**
     * Relatório de conferência (desktop: relatorioConferenciaLoteContabilPeriodo.fr3): os lotes selecionados (ids) ou os
     * dos filtros da listagem, com os lançamentos de cada um, o total por lote e, opcionalmente, o resumo por conta.
     * GET accounting/lots/conferencia?ids=1,2&historico=1&resumo=1 (ou os filtros da listagem). Até 200 lotes por vez.
     */
    public function conferencia()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIO)) {
            return $negado;
        }
        $filtros = $this->lerFiltros();
        $resposta = $this->curl->request('GET', 'contabil_lote/conferencia', [
            'http_errors' => false,
            'timeout' => 180,
            'query' => $this->parametrosApi($filtros) + ['ordem' => json_encode([['campo' => 'codigo', 'ordem' => 'asc']])],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro inválido.'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível montar o relatório de conferência agora. Volte e tente novamente.');
        }

        $comHistorico = $this->request->getGet('historico') !== '0';
        $comResumo = $this->request->getGet('resumo') === '1';
        $corpo = view('accounting/lots/conferencia_pdf', [
            'lotes' => $dados->data,
            'comHistorico' => $comHistorico,
            'comResumo' => $comResumo,
        ]);
        $descricao = $filtros['ids'] !== ''
            ? count(array_filter(explode(',', $filtros['ids']))) . ' lote(s) selecionado(s)'
            : $this->descreverFiltros($filtros);

        return (new Exportacao($this->curl))->pdf('conferencia-lotes-' . date('Ymd-Hi'), 'Conferência de lotes de lançamentos', [], [], $descricao, 'landscape', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS_CONFERENCIA, 'total' => count($dados->data),
        ]);
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial'] === '0' ? 'sem empresa' : ($filtros['filial_texto'] !== '' ? $filtros['filial_texto'] : $filtros['filial']));
        }
        if ($filtros['situacao'] !== '') {
            $partes[] = self::SITUACOES[$filtros['situacao']];
        }
        if ($filtros['origem'] !== '') {
            $partes[] = 'Origem: ' . self::ORIGENS[$filtros['origem']];
        }
        $data = fn($iso) => implode('/', array_reverse(explode('-', $iso)));
        if ($filtros['data_inicial'] !== '' || $filtros['data_final'] !== '') {
            $partes[] = 'Lançamento ' . ($filtros['data_inicial'] !== '' ? 'de ' . $data($filtros['data_inicial']) . ' ' : '')
                . ($filtros['data_final'] !== '' ? 'até ' . $data($filtros['data_final']) : '');
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os lotes';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/accounting/lots/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('accounting/lots/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
