<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Ordens de faturamento > Aluguéis (SAX desktop: IMOBILIARIA/forms_consulta/u_consultaordenslocacoes.pas,
 * forms_cadastro/u_cadastroordenslocacoes.pas e o data module u_dm_ordens_locacoes.pas). Monta as páginas e a
 * exportação; a listagem, o "Filtrar" e a gravação são feitos pelo JS na API (/ordem_locacao), que confere as
 * permissões e as empresas liberadas de novo.
 * Fase 1: a prévia, o faturamento definitivo e os estornos (455.06, 455.07 e 455.08) continuam no SAX desktop.
 */
class Lease_orders extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Faturamento > 455 - Aluguéis
    private const PERMISSAO_CONSULTAR = '455.01';
    private const PERMISSAO_NOVO = '455.02';
    private const PERMISSAO_ALTERAR = '455.03';
    private const PERMISSAO_EXCLUIR = '455.04';
    private const PERMISSAO_RELATORIOS = '455.05';

    private const ORDENACOES = ['codigo', 'descricao', 'filial', 'situacao', 'data_cadastro', 'data_alteracao', 'data_faturamento',
        'data_refer_fatur', 'vencimento_inicial', 'vencimento_final', 'total_valor', 'plano_financeiro', 'data_vencimento_extras', 'qtd_locacoes'];
    public const SITUACOES = ['A' => 'Em aberto', 'P' => 'Prévia', 'F' => 'Faturada', 'C' => 'Cancelada'];
    public const CORES = ['A' => '#d39e00', 'P' => '#17a2b8', 'F' => '#28a745', 'C' => '#6c757d'];
    private const TELA = 'realty/lease_orders';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Ordens de faturamento de aluguel",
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
        $this->scripts_m[] = '/dist/js/realty/lease_orders/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/lease_orders/index');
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
     * Exporta as ordens com os mesmos filtros e ordem da listagem. O PDF lista as ordens como a consulta do desktop
     * (ordem, descrição, empresa, situação, vencimentos, o que considera, prévia/faturamento e total), com a soma do total.
     * GET realty/lease_orders/exportar/{csv|xlsx|pdf}?texto=&situacao=&inicio=&fim=&referencia_inicio=&referencia_fim=&filial=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $dados = $this->consultar($filtros, ['colunas' => $colunas, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]);
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'ordens-de-aluguel-' . date('Ymd-Hi');
        $total = $dados->totais->total_valor ?? array_sum(array_map(fn($r) => (float) ($r->total_valor ?? 0), $dados->data));
        $descricaoFiltros = $this->descreverFiltros($filtros) . ' · Total das ordens: R$ ' . self::moeda($total);
        $situacao = fn($r) => self::SITUACOES[$r->situacao] ?? ($r->situacao_nome ?? '');
        $simNao = fn($v) => $v === 'S' ? 'Sim' : 'Não';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Ordem', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Descrição', 'largura' => '22%'],
                ['titulo' => 'Empresa', 'largura' => '15%'],
                ['titulo' => 'Situação', 'largura' => '8%'],
                ['titulo' => 'Vencimentos', 'largura' => '15%', 'classe' => 'num'],
                ['titulo' => 'Considera', 'largura' => '14%'],
                ['titulo' => 'Prévia/fatur.', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num direita'],
            ];
            $linhas = array_map(fn($r) => [
                (string) $r->codigo,
                ['texto' => (string) $r->descricao, 'sub' => self::mesReferencia($r)],
                (string) ($r->empresa_nome ?: ('Empresa ' . $r->filial)),
                ['texto' => $situacao($r), 'cor' => self::CORES[$r->situacao] ?? '#6c757d'],
                trim(self::data($r->vencimento_inicial) . ' a ' . self::data($r->vencimento_final), ' a'),
                self::considera($r),
                self::data($r->data_faturamento),
                self::moeda($r->total_valor),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Ordens de faturamento de aluguel', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('ordens_locacao', explode(',', $colunas), $dados->data, $colunasTexto, [
                'ordem_descricao' => fn($c) => [['Descrição', fn($r) => (string) $r->descricao, false], ['Mês de referência', fn($r) => self::mesReferencia($r), false]],
                'situacao_ordem'  => fn($c) => [[$c->rotulo, $situacao, false]],
                'empresa'         => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'vencimentos'     => fn($c) => [['Vencimento inicial', fn($r) => self::data($r->vencimento_inicial), false], ['Vencimento final', fn($r) => self::data($r->vencimento_final), false]],
                'considera'       => fn($c) => [['Parcelas', fn($r) => $simNao($r->considerar_parcelas), false], ['Extras', fn($r) => $simNao($r->considerar_extras), false],
                    ['Faturamento de loja', fn($r) => $simNao($r->considerar_faturloja), false], ['13º', fn($r) => $simNao($r->decimo_terceiro), false]],
                'codigo'          => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0) ?: '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Ordens de aluguel', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Ordem', 'Descrição', 'Mês de referência', 'Cód. empresa', 'Empresa', 'Situação', 'Vencimento inicial', 'Vencimento final',
            'Parcelas', 'Extras', 'Faturamento de loja', '13º', 'Prévia/faturamento', 'Total', 'Plano financeiro', 'Tipo de recebimento dos títulos',
            'Filtro por tipo de recebimento', 'Vencimento dos extras', 'Locações', 'Cadastro', 'Última alteração']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, (string) $r->descricao, self::mesReferencia($r), (int) $r->filial, (string) $r->empresa_nome, $situacao($r),
                self::data($r->vencimento_inicial), self::data($r->vencimento_final), $simNao($r->considerar_parcelas), $simNao($r->considerar_extras),
                $simNao($r->considerar_faturloja), $simNao($r->decimo_terceiro), self::data($r->data_faturamento), (float) $r->total_valor,
                self::codigoNome($r->plano_financeiro ?? 0, $r->plano_nome ?? ''), self::codigoNome($r->tipo_recebimento ?? 0, $r->tipo_recebimento_nome ?? ''),
                self::codigoNome($r->tipo_recebimento_filtro ?? 0, $r->tipo_recebimento_filtro_nome ?? ''), self::data($r->data_vencimento_extras),
                (int) ($r->qtd_locacoes ?? 0), self::data($r->data_cadastro), self::data($r->data_alteracao)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Ordens de aluguel', $linhas, $descricaoFiltros, [], 'B2');
    }

    /**
     * Relatório "Movimento das locações" da ordem (Mais ações), como o relatorioMvtoOrdemLocacoes.fr3 que a consulta do
     * desktop imprime: os lançamentos agrupados pela ordem de impressão, com o subtotal por proprietário, o histórico de
     * observação e a taxa de administração opcionais e os totais. A API (GET /ordem_locacao/:id/relatorio_movimento)
     * confere a permissão 455.05, a empresa liberada e a 102.01 dos títulos gerados.
     * GET realty/lease_orders/relatorio_movimento/{ordem}?ordem=imovel|locatario|fantasia|proprietario&subtotal_proprietario=S
     *     &observacao=S&taxa=S&decimo=S&irrf=S&locatario=&proprietario=&imovel=
     */
    public function relatorioMovimento($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $permitidos = ['ordem', 'subtotal_proprietario', 'observacao', 'taxa', 'decimo', 'irrf', 'locatario', 'proprietario', 'imovel'];
        $query = array_filter(array_intersect_key((array) $this->request->getGet(), array_flip($permitidos)), fn($v) => is_scalar($v) && $v !== '');
        $resposta = $this->curl->request('GET', 'ordem_locacao/' . (int) $id . '/relatorio_movimento', ['http_errors' => false, 'timeout' => 180, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->grupos)) {
            $status = in_array($resposta->getStatusCode(), [403, 404, 422], true) ? $resposta->getStatusCode() : 502;
            $mensagem = $status === 502 ? 'Não foi possível gerar o relatório agora. Volte e tente novamente.' : ($dados->message ?? 'Não foi possível gerar o relatório.');
            return $this->response->setStatusCode($status)->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $mensagem)));
        }
        $o = $dados->ordem;
        $corpo = view('realty/lease_orders/relatorio_movimento', ['dados' => $dados]);
        $titulo = 'Movimento das locações';
        return (new Exportacao($this->curl))->pdf('movimento-ordem-aluguel-' . (int) $o->numero . '-' . date('Ymd-Hi'), $titulo, [], [], $dados->filtros_texto, 'landscape', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS_MOVIMENTO, 'total' => (int) $dados->qtd_lancamentos,
        ]);
    }

    public const ESTILOS_MOVIMENTO = '
        table.dados { width: 100%; border-collapse: collapse; margin: 2px 0 8px; }
        table.dados td { padding: 2px 6px; border-bottom: 1px solid #dde2e8; }
        table.dados td.rotulo { color: #6b7280; width: 16%; }
        h2.grupo { font-size: 9.5pt; color: #2f4256; margin: 10px 0 0; padding: 3px 6px; background: #e8edf3; border-left: 3px solid #1e1d3f; }
        .grupo-sub { font-size: 8pt; color: #4b5563; padding: 1px 6px 3px; }
        tr.locacao td { background: #f6f8fa !important; font-weight: bold; color: #374151; }
        tr.obs td { color: #6b7280; font-size: 7.5pt; padding-top: 0; }
        tr.subtotal td { background: #f1f4f8 !important; font-size: 8pt; }
        tr.total td { font-weight: bold; background: #eef2f7 !important; border-top: 1px solid #9aa5b1; }
        .totais { margin-top: 10px; }
        .totais td { padding: 3px 8px; }
        .debito { color: #b42318; }
        .vazio { color: #6b7280; font-style: italic; }
    ';

    /** Ordens da API com os filtros (todas, sem paginar); a resposta de erro pronta quando a API falha. */
    private function consultar(array $filtros, array $extra)
    {
        $resposta = $this->curl->request('GET', 'ordem_locacao/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $extra['colunas'] ?? '', 'filial' => $filtros['filial'], 'situacao' => $filtros['situacao'],
                'inicio' => $filtros['inicio'], 'fim' => $filtros['fim'], 'referencia_inicio' => $filtros['referencia_inicio'], 'referencia_fim' => $filtros['referencia_fim'],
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
                ->setBody('Não foi possível gerar a exportação das ordens de aluguel agora. Volte e tente novamente.');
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
            'referencia_inicio' => $data($this->request->getGet('referencia_inicio')),
            'referencia_fim'    => $data($this->request->getGet('referencia_fim')),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        $periodo = fn($inicio, $fim) => ($inicio !== '' ? 'de ' . self::data($inicio) : '') . ($fim !== '' ? ' até ' . self::data($fim) : '');
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['situacao'] !== '') {
            $partes[] = 'Situação: ' . implode(', ', array_map(fn($s) => self::SITUACOES[$s], explode(',', $filtros['situacao'])));
        }
        if ($filtros['inicio'] !== '' || $filtros['fim'] !== '') {
            $partes[] = 'Cadastro: ' . trim($periodo($filtros['inicio'], $filtros['fim']));
        }
        if ($filtros['referencia_inicio'] !== '' || $filtros['referencia_fim'] !== '') {
            $partes[] = 'Mês de referência: ' . trim($periodo($filtros['referencia_inicio'], $filtros['referencia_fim']));
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial_nome'] !== '' ? mb_strimwidth($filtros['filial_nome'], 0, 80, '…') : $filtros['filial']);
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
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

    /** "MM/AAAA" do mês de referência (a API já devolve mes_referencia; sem ele, tira da data de referência). */
    private static function mesReferencia($r): string
    {
        if (!empty($r->mes_referencia)) {
            return (string) $r->mes_referencia;
        }
        $d = (string) ($r->data_refer_fatur ?? '');
        return substr($d, 0, 4) > '1900' ? substr($d, 5, 2) . '/' . substr($d, 0, 4) : '';
    }

    /** O que a ordem considera: "Parcelas, Extras, Fatur. loja, 13º". */
    private static function considera($r): string
    {
        $itens = array_filter([
            ($r->considerar_parcelas ?? '') === 'S' ? 'Parcelas' : '',
            ($r->considerar_extras ?? '') === 'S' ? 'Extras' : '',
            ($r->considerar_faturloja ?? '') === 'S' ? 'Fatur. loja' : '',
            ($r->decimo_terceiro ?? '') === 'S' ? '13º' : '',
        ]);
        return $itens ? implode(', ', $itens) : '—';
    }

    private static function codigoNome($codigo, $nome): string
    {
        return (int) $codigo > 0 ? trim($codigo . ' - ' . $nome, ' -') : '';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/realty/lease_orders/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/lease_orders/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
