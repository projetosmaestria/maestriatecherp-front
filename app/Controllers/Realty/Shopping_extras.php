<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Shopping > Faturamento > Extras (SAX desktop: SHOPPING/u_consultaExtrasCondominio.pas, u_cadastroExtrasCondominio.pas,
 * u_cadastroLotesExtrasCondominio.pas e o relatório de extras). Monta as páginas, a exportação e o relatório; a listagem
 * e a gravação são feitas pelo JS na API (/shp_extra), que confere as permissões e as empresas liberadas de novo.
 */
class Shopping_extras extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Shopping > Faturamento > 179 - Extras
    private const PERMISSAO_CONSULTAR = '179.01';
    private const PERMISSAO_NOVO = '179.02';
    private const PERMISSAO_ALTERAR = '179.03';
    private const PERMISSAO_RELATORIOS = '179.04';
    private const PERMISSAO_EXCLUIR = '179.05';

    private const ORDENACOES = ['codigo', 'vencimento', 'box', 'servico', 'valor', 'tipo', 'filial', 'situacao', 'parcela', 'lote', 'nota', 'ordem'];
    private const MODELOS = ['box' => 'Box', 'servico' => 'Serviço', 'locatario' => 'Locatário', 'proprietario' => 'Proprietário'];
    public const TIPOS = ['C' => 'Condomínio', 'P' => 'Publicidade', 'M' => 'Individual'];
    public const SITUACOES = ['A' => 'Em aberto', 'O' => 'Em ordem', 'F' => 'Faturado'];
    private const TELA = 'realty/shopping_extras';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Extras do Shopping",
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
        $this->scripts_m[] = '/dist/js/realty/shopping_extras/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/shopping_extras/index');
    }

    /** Novo extra; ?copiar=<código> abre preenchido com os dados de outro. */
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
     * Exporta os extras com os mesmos filtros e ordem da listagem; com relatorio=extras (só PDF), o relatório.
     * GET realty/shopping_extras/exportar/{csv|xlsx|pdf}?texto=&situacao=&tipo=&deb_cre=&filial=&vencimento_inicio=&vencimento_fim=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        if ($formato === 'pdf' && $this->request->getGet('relatorio') === 'extras') {
            return $this->relatorio();
        }
        $filtros = $this->lerFiltros();

        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'vencimento';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $dados = $this->consultar('shp_extra/', $this->filtrosDaApi($filtros) + [
            'colunas' => $colunas, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ]);
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'extras-shopping-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $debCre = fn($r) => $r->deb_cre === 'C' ? 'Crédito' : 'Débito';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Vencimento', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Box', 'largura' => '23%'],
                ['titulo' => 'Serviço'],
                ['titulo' => 'Tipo', 'largura' => '9%'],
                ['titulo' => 'Empresa', 'largura' => '14%'],
                ['titulo' => 'Situação', 'largura' => '12%'],
                ['titulo' => 'Débito', 'largura' => '9%', 'classe' => 'num direita'],
                ['titulo' => 'Crédito', 'largura' => '9%', 'classe' => 'num direita'],
            ];
            $linhas = array_map(fn($r) => [
                self::data($r->vencimento) ?: 'Sem data', ['texto' => $r->box_nome, 'sub' => $r->locatario_nome ?: 'Sem locatário'],
                ['texto' => $r->servico_nome, 'sub' => $r->observacao], self::tipo($r), $r->empresa_nome,
                self::situacao($r), $r->deb_cre === 'C' ? '' : self::valor($r->valor), $r->deb_cre === 'C' ? self::valor($r->valor) : '',
            ], $dados->data);
            if ($linhas) {
                $linhas[] = ['', '', ['texto' => 'Total', 'sub' => 'Saldo: R$ ' . self::valor($dados->totais->saldo)], '', '', '', self::valor($dados->totais->debitos), self::valor($dados->totais->creditos)];
            }
            return $exportacao->pdf($arquivo, 'Extras do Shopping', $colunasPdf, $linhas, $descricaoFiltros, 'landscape', ['total' => count($dados->data)]);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid. O valor do crédito sai negativo: a soma da coluna é o saldo
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('extras_shopping', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'         => fn($c) => [[$c->rotulo, fn($r) => (int) $r->numero, false]],
                'vencimento'     => fn($c) => [[$c->rotulo, fn($r) => self::data($r->vencimento), false]],
                // Como na grid, o box leva o locatário atual, a não ser que ele já tenha a sua coluna
                'box'            => fn($c) => array_merge([[$c->rotulo, fn($r) => (string) $r->box_nome, true]],
                    in_array('locatario', explode(',', $colunas), true) ? [] : [['Locatário atual', fn($r) => (string) $r->locatario_nome, true]]),
                'servico'        => fn($c) => [['Cód. serviço', fn($r) => (int) $r->servico, false], [$c->rotulo, fn($r) => (string) $r->servico_nome, true]],
                'valor_dc'       => fn($c) => [['Débito ou crédito', $debCre, false], [$c->rotulo, fn($r) => self::saldo($r), false]],
                'tipo_extra'     => fn($c) => [[$c->rotulo, fn($r) => self::tipo($r), false]],
                'empresa'        => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'situacao_extra' => fn($c) => [[$c->rotulo, fn($r) => self::situacao($r), false]],
                'nota'           => fn($c) => [[$c->rotulo, fn($r) => (string) $r->nota, true]],
                'coeficiente'    => fn($c) => [[$c->rotulo, fn($r) => (float) ($r->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Extras do Shopping', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Extra', 'Lote', 'Parcela', 'Vencimento', 'Cód. empresa', 'Empresa', 'Box', 'Locatário atual', 'Cód. serviço', 'Serviço', 'Tipo', 'Débito ou crédito', 'Valor', 'Situação', 'Observação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->numero, (int) $r->lote, (int) $r->parcela, self::data($r->vencimento), (int) $r->filial, $r->empresa_nome, $r->box_nome, $r->locatario_nome,
                (int) $r->servico, $r->servico_nome, self::tipo($r), $debCre($r), self::saldo($r), self::situacao($r), $r->observacao];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Extras do Shopping', $linhas, $descricaoFiltros, [7], 'B2');
    }

    /**
     * Relatório de extras, como o do desktop: por box, serviço, locatário ou proprietário, com ou sem agrupamento, com
     * débitos, créditos e saldo. O locatário é o da locação ativa na empresa do extra. Com ids, só os selecionados.
     */
    private function relatorio()
    {
        $modelo = (string) $this->request->getGet('modelo');
        $modelo = isset(self::MODELOS[$modelo]) ? $modelo : 'box';
        $agrupar = $this->request->getGet('agrupar') === 'S';
        $filtros = $this->lerFiltros();

        $query = $filtros['ids'] !== '' ? ['ids' => $filtros['ids']] : $this->filtrosDaApi($filtros);
        $dados = $this->consultar('shp_extra/relatorio', ['modelo' => $modelo] + $query);
        if (!is_object($dados)) {
            return $dados;
        }

        $partes = ['Por ' . mb_strtolower(self::MODELOS[$modelo]) . ($agrupar ? ', agrupado' : '')];
        $partes[] = $filtros['ids'] !== '' ? 'Extras selecionados (' . count(explode(',', $filtros['ids'])) . ')' : $this->descreverFiltros($filtros);
        $chave = fn($r) => match ($modelo) {
            'servico' => $r->servico . ' - ' . $r->servico_nome,
            'locatario' => $r->locatario ? $r->locatario . ' - ' . $r->locatario_nome : 'Sem locatário atual',
            'proprietario' => $r->proprietario ? $r->proprietario . ' - ' . $r->proprietario_nome : 'Sem proprietário principal',
            default => $r->box_nome,
        };
        $grupos = [];
        foreach ($dados->data as $r) {
            $grupos[$agrupar ? $chave($r) : ''][] = $r;
        }
        $corpo = view('realty/shopping_extras/relatorio', ['grupos' => $grupos, 'modelo' => $modelo, 'rotulo_modelo' => self::MODELOS[$modelo], 'agrupar' => $agrupar, 'totais' => $dados->totais, 'quantidade' => (int) $dados->total]);
        return (new Exportacao($this->curl))->pdf('relatorio-extras-shopping-' . date('Ymd-Hi'), 'Relatório de extras do Shopping', [], [], implode(' · ', $partes), 'landscape', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS_RELATORIO, 'total' => false,
        ]);
    }

    private const ESTILOS_RELATORIO = '
        h2.secao { font-size: 10pt; color: #3d5170; margin: 12px 0 5px; border-bottom: 1px solid #dde2e8; padding-bottom: 2px; }
        tr.total td { font-weight: bold; background: #eef2f7 !important; border-top: 1px solid #9aa5b1; }
        .vazio { color: #6b7280; font-style: italic; margin: 2px 0 6px; }
    ';

    /** Resposta da API (GET); a resposta de erro pronta quando a API falha. */
    private function consultar(string $caminho, array $query)
    {
        $resposta = $this->curl->request('GET', $caminho, ['http_errors' => false, 'timeout' => 120, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if ($status === 422 || $status === 403) {
            return $this->response->setStatusCode($status)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtro inválido.')) . ' Volte e tente de novo.');
        }
        if ($status !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo dos extras agora. Volte e tente novamente.');
        }
        return $dados;
    }

    /** Filtros da listagem vindos na URL (exportação e relatório). */
    private function lerFiltros(): array
    {
        $texto = fn(string $campo) => trim((string) $this->request->getGet($campo));
        $daLista = fn(string $campo, array $valores) => in_array($texto($campo), $valores, true) ? $texto($campo) : '';
        $data = fn(string $campo) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $texto($campo)) ? $texto($campo) : '';
        return [
            'texto'    => $texto('texto'),
            'situacao' => $daLista('situacao', array_keys(self::SITUACOES)),
            'tipo'     => $daLista('tipo', array_keys(self::TIPOS)),
            'deb_cre'  => $daLista('deb_cre', ['D', 'C']),
            'filial'   => (int) $texto('filial') > 0 ? (string) (int) $texto('filial') : '',
            'vencimento_inicio' => $data('vencimento_inicio'),
            'vencimento_fim' => $data('vencimento_fim'),
            'avancado' => $texto('avancado'),
            'filial_nome' => $texto('filial_nome'),
            'avancado_texto' => $texto('avancado_texto'),
            'ids'      => preg_match('/^[A-Za-z0-9]+(,[A-Za-z0-9]+)*$/', $texto('ids')) ? $texto('ids') : '',
        ];
    }

    private function filtrosDaApi(array $filtros): array
    {
        return array_filter(array_intersect_key($filtros, array_flip(['texto', 'situacao', 'tipo', 'deb_cre', 'filial', 'vencimento_inicio', 'vencimento_fim', 'avancado'])), fn($v) => $v !== '');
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
        if ($filtros['tipo'] !== '') {
            $partes[] = 'Tipo: ' . mb_strtolower(self::TIPOS[$filtros['tipo']]);
        }
        if ($filtros['deb_cre'] !== '') {
            $partes[] = $filtros['deb_cre'] === 'C' ? 'Só créditos' : 'Só débitos';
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
        return $partes ? implode(' · ', $partes) : 'Todos os extras';
    }

    public static function data($d): string
    {
        return $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
    }

    public static function valor($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    /** Valor com sinal: o crédito abate. */
    private static function saldo($r): float
    {
        return $r->deb_cre === 'C' ? -(float) $r->valor : (float) $r->valor;
    }

    public static function tipo($r): string
    {
        return self::TIPOS[$r->tipo] ?? (string) $r->tipo;
    }

    /** "Em aberto", "Ordem 123" ou "Nota 456". */
    public static function situacao($r): string
    {
        return match ($r->situacao) {
            'F' => $r->nota !== '' ? 'Nota ' . $r->nota : 'Faturado',
            'O' => 'Ordem ' . $r->ordem,
            default => 'Em aberto',
        };
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/realty/shopping_extras/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/shopping_extras/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
