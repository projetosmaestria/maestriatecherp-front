<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Shopping > Faturamento > Ordens de chamada de capital (SAX desktop: SHOPPING/u_consultaOrdensChamadaCapital.pas,
 * u_cadastroOrdensChamadaCapital.pas e o relatório da ordem). Monta as páginas, a exportação, o relatório e a planilha da
 * cobrança; a listagem, a prévia, o definitivo e o estorno são feitos pelo JS na API (/shp_chamada_capital), que confere tudo de novo.
 */
class Shopping_capital_calls extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Shopping > Faturamento > 719 - Ordem Chamada de Capital
    private const PERMISSAO_CONSULTAR = '719.01';
    private const PERMISSAO_NOVO = '719.02';
    private const PERMISSAO_ALTERAR = '719.03';
    private const PERMISSAO_EXCLUIR = '719.04';
    private const PERMISSAO_RELATORIOS = '719.05';

    private const ORDENACOES = ['codigo', 'descricao', 'filial', 'data_fatur', 'vencimento', 'valor', 'total_calculado', 'situacao'];
    public const SITUACOES = ['A' => 'Sem prévia', 'P' => 'Com prévia', 'F' => 'Definitiva'];
    private const TELA = 'realty/shopping_capital_calls';
    // Avisos do menu "Mais ações" (listagem e visualização), lidos por helpers/permissao.js: ação => permissão
    private const AVISOS = ['previa' => '719.06', 'definitivo' => '719.07', 'estornar' => '719.08', 'relatorio' => '719.05', 'copiar' => '719.02', 'titulos' => '102.01'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Ordens de chamada de capital do Shopping",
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
        $this->scripts_m[] = '/dist/js/realty/shopping_capital_calls/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/shopping_capital_calls/index');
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
     * GET realty/shopping_capital_calls/exportar/{csv|xlsx|pdf}?texto=&situacao=&filial=&vencimento_inicio=&vencimento_fim=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $dados = $this->consultar('shp_chamada_capital/', $this->filtrosDaApi($filtros) + [
            'colunas' => $colunas, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ], 'data');
        if ($dados instanceof ResponseInterface) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'chamadas-de-capital-' . date('Ymd-Hi');
        $titulo = 'Ordens de chamada de capital do Shopping';
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $situacao = fn($r) => self::SITUACOES[$r->situacao] ?? (string) $r->situacao;

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Ordem', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Descrição'],
                ['titulo' => 'Empresa', 'largura' => '20%'],
                ['titulo' => 'Faturamento', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Vencimento', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '10%'],
                ['titulo' => 'Valor', 'largura' => '11%', 'classe' => 'num direita'],
                ['titulo' => 'Calculado', 'largura' => '11%', 'classe' => 'num direita'],
            ];
            $linhas = array_map(fn($r) => [
                $r->numero, ['texto' => $r->descricao, 'sub' => $r->plano_nome], $r->empresa_nome, self::data($r->data_fatur), self::data($r->vencimento), $situacao($r), self::valor($r->valor), self::valor($r->total_calculado),
            ], $dados->data);
            if ($linhas) {
                $linhas[] = ['', 'Total', '', '', '', '', self::valor($dados->totais->valor), self::valor($dados->totais->calculado)];
            }
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricaoFiltros, 'landscape', ['total' => count($dados->data)]);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('chamadas_capital', explode(',', $colunas), $dados->data, $colunasTexto, [
                // Como na grid, a descrição leva o número da ordem, a não ser que ele já tenha a sua coluna
                'ordem'          => fn($c) => array_merge(in_array('codigo', explode(',', $colunas), true) ? [] : [['Número', fn($r) => (int) $r->numero, false]],
                    [['Descrição', fn($r) => (string) $r->descricao, true]]),
                'empresa'        => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'situacao_ordem' => fn($c) => [[$c->rotulo, $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Número', 'Descrição', 'Cód. empresa', 'Empresa', 'Faturamento', 'Vencimento', 'Valor da ordem', 'Total calculado', 'Situação', 'Tipo de recebimento', 'Plano financeiro', 'Centro de custo', 'Observação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->numero, $r->descricao, (int) $r->filial, $r->empresa_nome, self::data($r->data_fatur), self::data($r->vencimento), (float) $r->valor,
                (float) $r->total_calculado, $situacao($r), $r->tipo_recebimento_nome, $r->plano_nome, $r->centro_custo_nome, $r->observacao];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricaoFiltros, [1], 'B2');
    }

    /**
     * Relatório da ordem, prévia ou definitivo: os boxes, a quota e o valor de cada proprietário. Em planilha, uma linha por box.
     * GET realty/shopping_capital_calls/relatorio/{ordem}?formato=pdf|xlsx
     */
    public function relatorio($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $dados = $this->consultar('shp_chamada_capital/' . rawurlencode((string) $id) . '/relatorio', [], 'ordem');
        if ($dados instanceof ResponseInterface) {
            return $dados;
        }
        $o = $dados->ordem;
        $definitiva = $o->definitivo === 'S';
        $filtros = implode(' · ', array_filter([$o->descricao, $o->empresa_nome, 'Vencimento ' . self::data($o->vencimento)]));
        $titulo = 'Chamada de capital nº ' . $o->numero . ($definitiva ? ' (definitivo)' : ' (prévia)');
        $arquivo = 'chamada-de-capital-' . $o->numero . '-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);
        if ($this->request->getGet('formato') === 'xlsx') {
            $linhas = [['Cód. proprietário', 'Proprietário', 'Cód. cliente', 'Cliente', 'CPF/CNPJ', 'Box', 'Coeficiente', 'Quota (%)', 'Valor', 'Título agrupado', 'Título']];
            foreach ($dados->proprietarios as $p) {
                foreach ($p->linhas as $l) {
                    $linhas[] = [(int) $p->proprietario, $p->nome, (int) $p->cliente, $p->cliente_nome, $p->cliente_documento, $l->box_nome, (float) $l->coeficiente, (float) $l->quota,
                        (float) $l->calculado, $p->agrupado === 'S' ? 'Sim' : 'Não', $l->titulo];
                }
            }
            return $exportacao->xlsx($arquivo, $titulo, $linhas, $filtros, [2, 4, 5, 6, 11], 'C2');
        }
        $corpo = view('realty/shopping_capital_calls/relatorio', ['dados' => $dados, 'definitiva' => $definitiva]);
        return $exportacao->pdf($arquivo, $titulo, [], [], $filtros, 'portrait', ['corpo' => $corpo, 'estilos' => self::ESTILOS_RELATORIO, 'total' => false]);
    }

    private const ESTILOS_RELATORIO = '
        h2.secao { font-size: 10pt; color: #3d5170; margin: 12px 0 5px; }
        tr.dono td { font-weight: bold; background: #f5f7fa !important; border-top: 1px solid #9aa5b1; }
        tr.total td { font-weight: bold; background: #eef2f7 !important; border-top: 1px solid #9aa5b1; }
        td .sub { color: #6b7280; font-size: 7.5pt; font-weight: normal; }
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
        return array_filter(array_intersect_key($filtros, array_flip(['texto', 'situacao', 'filial', 'vencimento_inicio', 'vencimento_fim', 'avancado'])), fn($v) => $v !== '');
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
        $this->scripts_m[] = '/dist/js/realty/shopping_capital_calls/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/shopping_capital_calls/form');
    }

    private function tela(string $view) {
        $this->context['avisos_acoes'] = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys(self::AVISOS), self::AVISOS)));
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
