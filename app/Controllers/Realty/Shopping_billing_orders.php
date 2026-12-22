<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Shopping > Faturamento > Ordens de faturamento (SAX desktop: SHOPPING/u_consultaOrdensFaturCondominio.pas,
 * u_cadastroOrdensFaturCondominio.pas e o relatório da ordem). Monta as páginas, a exportação e o relatório; a listagem, a
 * prévia, o definitivo e o estorno são feitos pelo JS na API (/shp_ordem_fatur), que confere tudo de novo.
 */
class Shopping_billing_orders extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Shopping > Faturamento > 707 - Ordem de Faturamento
    private const PERMISSAO_CONSULTAR = '707.01';
    private const PERMISSAO_NOVO = '707.02';
    private const PERMISSAO_ALTERAR = '707.03';
    private const PERMISSAO_EXCLUIR = '707.04';
    private const PERMISSAO_RELATORIOS = '707.05';

    private const ORDENACOES = ['codigo', 'descricao', 'servico', 'filial', 'data_fatur', 'vencimento', 'valor', 'total_extras', 'total_calculado', 'total', 'situacao'];
    public const TIPOS = ['C' => 'Condomínio', 'P' => 'Publicidade'];
    public const SITUACOES = ['A' => 'Sem prévia', 'P' => 'Com prévia', 'F' => 'Faturada'];
    private const TELA = 'realty/shopping_billing_orders';
    // Avisos do menu "Mais ações" (listagem e visualização), lidos por helpers/permissao.js: ação => permissão
    private const AVISOS = ['previa' => '707.06', 'faturar' => '707.07', 'estornar' => '707.08', 'relatorio' => '707.05', 'copiar' => '707.02', 'notas' => '033.01', 'titulos' => '102.01', 'extras' => '179.01'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Ordens de faturamento do Shopping",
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
        $this->scripts_m[] = '/dist/js/realty/shopping_billing_orders/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/shopping_billing_orders/index');
    }

    /** Nova ordem; ?copiar=<código> abre preenchida com os dados de outra, um mês à frente. */
    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $copiar = (string) $this->request->getGet('copiar');
        $this->context['copiar'] = ctype_alnum($copiar) ? $copiar : '';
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
     * Exporta as ordens com os mesmos filtros e ordem da listagem.
     * GET realty/shopping_billing_orders/exportar/{csv|xlsx|pdf}?texto=&situacao=&servico=&filial=&vencimento_inicio=&vencimento_fim=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'vencimento';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $dados = $this->consultar('shp_ordem_fatur/', $this->filtrosDaApi($filtros) + [
            'colunas' => $colunas, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ], 'data');
        if ($dados instanceof ResponseInterface) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'ordens-faturamento-shopping-' . date('Ymd-Hi');
        $titulo = 'Ordens de faturamento do Shopping';
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $tipo = fn($r) => self::TIPOS[$r->servico] ?? (string) $r->servico;
        $situacao = fn($r) => self::SITUACOES[$r->situacao] ?? (string) $r->situacao;

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Ordem', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Descrição'],
                ['titulo' => 'Tipo', 'largura' => '9%'],
                ['titulo' => 'Empresa', 'largura' => '18%'],
                ['titulo' => 'Vencimento', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '9%'],
                ['titulo' => 'Valor', 'largura' => '10%', 'classe' => 'num direita'],
                ['titulo' => 'Extras', 'largura' => '9%', 'classe' => 'num direita'],
                ['titulo' => 'Total cobrado', 'largura' => '10%', 'classe' => 'num direita'],
            ];
            $linhas = array_map(fn($r) => [
                $r->numero, ['texto' => $r->descricao, 'sub' => $r->transacao_nome . ' · série ' . $r->serie_nome], $tipo($r), $r->empresa_nome,
                self::data($r->vencimento), $situacao($r), self::valor($r->valor), self::valor($r->total_extras), self::valor($r->total),
            ], $dados->data);
            if ($linhas) {
                $linhas[] = ['', 'Total', '', '', '', '', self::valor($dados->totais->valor), self::valor($dados->totais->extras), self::valor($dados->totais->cobrado)];
            }
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricaoFiltros, 'landscape', ['total' => count($dados->data)]);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('ordens_shopping', explode(',', $colunas), $dados->data, $colunasTexto, [
                // Como na grid, a descrição leva o número da ordem, a não ser que ele já tenha a sua coluna
                'ordem'          => fn($c) => array_merge(in_array('codigo', explode(',', $colunas), true) ? [] : [['Número', fn($r) => (int) $r->numero, false]],
                    [['Descrição', fn($r) => (string) $r->descricao, true]]),
                'tipo_ordem'     => fn($c) => [[$c->rotulo, $tipo, false]],
                'empresa'        => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'situacao_ordem' => fn($c) => [[$c->rotulo, $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Número', 'Descrição', 'Tipo', 'Cód. empresa', 'Empresa', 'Faturamento', 'Vencimento', 'Valor da ordem', 'Total calculado', 'Extras', 'Total cobrado', 'Situação', 'Transação', 'Série', 'Plano financeiro']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->numero, $r->descricao, $tipo($r), (int) $r->filial, $r->empresa_nome, self::data($r->data_fatur), self::data($r->vencimento), (float) $r->valor,
                (float) $r->total_calculado, (float) $r->total_extras, (float) $r->total, $situacao($r), $r->transacao_nome, $r->serie_nome, $r->plano_nome];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricaoFiltros, [1], 'B2');
    }

    /**
     * Relatório da ordem, prévia ou definitivo, como o do desktop: locatários e proprietários com o que cada box paga.
     * GET realty/shopping_billing_orders/relatorio/{ordem}?modelo=completo|simplificado (o completo lista os serviços)
     */
    public function relatorio($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $completo = $this->request->getGet('modelo') !== 'simplificado';
        $dados = $this->consultar('shp_ordem_fatur/' . rawurlencode((string) $id) . '/relatorio', [], 'ordem');
        if ($dados instanceof ResponseInterface) {
            return $dados;
        }
        $o = $dados->ordem;
        $faturada = $o->definitivo === 'S';
        $partes = [$o->descricao, self::TIPOS[$o->servico] ?? $o->servico, $o->empresa_nome, 'Vencimento ' . self::data($o->vencimento), $completo ? 'Completo' : 'Simplificado'];
        $corpo = view('realty/shopping_billing_orders/relatorio', ['dados' => $dados, 'completo' => $completo, 'faturada' => $faturada]);
        return (new Exportacao($this->curl))->pdf('ordem-shopping-' . $o->numero . '-' . date('Ymd-Hi'), 'Ordem de faturamento nº ' . $o->numero . ($faturada ? ' (definitivo)' : ' (prévia)'),
            [], [], implode(' · ', array_filter($partes)), 'landscape', ['corpo' => $corpo, 'estilos' => self::ESTILOS_RELATORIO, 'total' => false]);
    }

    private const ESTILOS_RELATORIO = '
        h2.secao { font-size: 10pt; color: #3d5170; margin: 12px 0 5px; border-bottom: 1px solid #dde2e8; padding-bottom: 2px; }
        tr.total td { font-weight: bold; background: #eef2f7 !important; border-top: 1px solid #9aa5b1; }
        tr.item td { font-size: 7.5pt; color: #4b5563; background: #fff !important; border: 0; padding-top: 1px; padding-bottom: 1px; }
        td .sub { color: #6b7280; font-size: 7.5pt; }
        .aviso { border: 1px solid #d6a100; background: #fff8e1; padding: 4px 8px; margin: 4px 0; }
        .vazio { color: #6b7280; font-style: italic; margin: 2px 0 6px; }
    ';

    /** Resposta da API (GET); a resposta de erro pronta quando a API falha. $campo: o que a resposta precisa ter. */
    private function consultar(string $caminho, array $query, string $campo)
    {
        $resposta = $this->curl->request('GET', $caminho, ['http_errors' => false, 'timeout' => 120, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if (in_array($status, [403, 404, 422], true)) {
            return $this->response->setStatusCode($status)->setBody(esc(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtro inválido.'))) . ' Volte e tente de novo.');
        }
        if ($status !== 200 || !isset($dados->$campo)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo agora. Volte e tente novamente.');
        }
        return $dados;
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $texto = fn(string $campo) => trim((string) $this->request->getGet($campo));
        $daLista = fn(string $campo, array $valores) => in_array($texto($campo), $valores, true) ? $texto($campo) : '';
        $data = fn(string $campo) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $texto($campo)) ? $texto($campo) : '';
        return [
            'texto'    => $texto('texto'),
            'situacao' => $daLista('situacao', array_keys(self::SITUACOES)),
            'servico'  => $daLista('servico', array_keys(self::TIPOS)),
            'filial'   => (int) $texto('filial') > 0 ? (string) (int) $texto('filial') : '',
            'vencimento_inicio' => $data('vencimento_inicio'),
            'vencimento_fim' => $data('vencimento_fim'),
            'avancado' => $texto('avancado'),
            'filial_nome' => $texto('filial_nome'),
            'avancado_texto' => $texto('avancado_texto'),
        ];
    }

    private function filtrosDaApi(array $filtros): array
    {
        return array_filter(array_intersect_key($filtros, array_flip(['texto', 'situacao', 'servico', 'filial', 'vencimento_inicio', 'vencimento_fim', 'avancado'])), fn($v) => $v !== '');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['situacao'] !== '') {
            $partes[] = self::SITUACOES[$filtros['situacao']];
        }
        if ($filtros['servico'] !== '') {
            $partes[] = 'Tipo: ' . mb_strtolower(self::TIPOS[$filtros['servico']]);
        }
        if ($filtros['vencimento_inicio'] !== '' || $filtros['vencimento_fim'] !== '') {
            $partes[] = 'Vencimento' . ($filtros['vencimento_inicio'] !== '' ? ' de ' . self::data($filtros['vencimento_inicio']) : '') . ($filtros['vencimento_fim'] !== '' ? ' até ' . self::data($filtros['vencimento_fim']) : '');
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial_nome'] !== '' ? mb_strimwidth($filtros['filial_nome'], 0, 80, '…') : $filtros['filial']);
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as ordens';
    }

    public static function data($d): string
    {
        return $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
    }

    public static function valor($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/realty/shopping_billing_orders/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/shopping_billing_orders/form');
    }

    private function tela(string $view) {
        $this->context['avisos_acoes'] = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys(self::AVISOS), self::AVISOS)));
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
