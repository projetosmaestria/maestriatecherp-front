<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Shopping > Locações (SAX desktop: SHOPPING/u_consultaLocacoesCondominio.pas, u_cadastroLocacaoCondominio.pas e o
 * relatório de locações). Monta as páginas, a exportação e o relatório; a listagem e a gravação são feitas pelo JS na
 * API (/shp_locacao), que confere as permissões e as empresas liberadas de novo.
 */
class Shopping_leases extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Shopping > Locações > 706 - Consulta Locação
    private const PERMISSAO_CONSULTAR = '706.01';
    private const PERMISSAO_NOVO = '706.02';
    private const PERMISSAO_ALTERAR = '706.03';
    private const PERMISSAO_EXCLUIR = '706.04';
    private const PERMISSAO_RELATORIOS = '706.05';

    private const ORDENACOES = ['codigo', 'locatario', 'locatario_documento', 'boxes', 'filial', 'inicio', 'termino', 'agrupar_boleto', 'ativo'];
    private const MODELOS = ['box' => 'Box', 'locatario' => 'Locatário', 'proprietario' => 'Proprietário'];
    private const TELA = 'realty/shopping_leases';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Locações do Shopping",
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
        $this->scripts_m[] = '/dist/js/realty/shopping_leases/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/shopping_leases/index');
    }

    /** Nova locação; ?copiar=<número> abre preenchida com outra locação, sem a empresa (Copiar para outra empresa). */
    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $copiar = (int) $this->request->getGet('copiar');
        $this->context['copiar'] = $copiar > 0 ? $copiar : '';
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
     * Exporta as locações com os mesmos filtros e ordem da listagem; com relatorio=locacoes (só PDF), o relatório.
     * GET realty/shopping_leases/exportar/{csv|xlsx|pdf}?texto=&ativo=&vencida=&filial=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        if ($formato === 'pdf' && $this->request->getGet('relatorio') === 'locacoes') {
            return $this->relatorio();
        }
        $filtros = $this->lerFiltros();

        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'codigo';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $dados = $this->consultar('shp_locacao/', array_filter([
            'avancado' => $filtros['avancado'], 'colunas' => $colunas, 'filial' => $filtros['filial'], 'ativo' => $filtros['ativo'], 'vencida' => $filtros['vencida'],
        ], fn($v) => $v !== '') + [
            'texto' => $filtros['texto'], 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ]);
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'locacoes-shopping-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $simNao = fn($v) => $v === 'S' ? 'Sim' : 'Não';
        $situacao = fn($r) => $r->ativo === 'S' ? 'Ativa' : 'Inativa';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Locação', 'largura' => '7%', 'classe' => 'num direita'],
                ['titulo' => 'Locatário', 'largura' => '27%'],
                ['titulo' => 'Boxes'],
                ['titulo' => 'Empresa', 'largura' => '16%'],
                ['titulo' => 'Início', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Término', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Agrupar', 'largura' => '7%'],
                ['titulo' => 'Situação', 'largura' => '8%'],
            ];
            $linhas = array_map(fn($r) => [
                (int) $r->numero, ['texto' => self::locatario($r), 'sub' => $r->locatario_documento ?? ''], $r->boxes_nomes, $r->empresa_nome,
                self::data($r->inicio), self::data($r->termino), $simNao($r->agrupar_boleto),
                ['texto' => $situacao($r), 'cor' => $r->ativo === 'S' ? '#28a745' : '#6c757d'],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Locações do Shopping', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('locacoes_shopping', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'    => fn($c) => [[$c->rotulo, fn($r) => (int) $r->numero, false]],
                'locatario' => fn($c) => [['Cód. locatário', fn($r) => (int) $r->locatario, false], [$c->rotulo, fn($r) => self::locatario($r), false],
                    ['Nome fantasia', fn($r) => (string) $r->locatario_fantasia, false]],
                'boxes'     => fn($c) => [[$c->rotulo, fn($r) => (string) $r->boxes_nomes, true]],
                'empresa'   => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'termino'   => fn($c) => [[$c->rotulo, fn($r) => self::data($r->termino), false]],
                'situacao'  => fn($c) => [[$c->rotulo, $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Locações do Shopping', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Locação', 'Cód. empresa', 'Empresa', 'Cód. locatário', 'Locatário', 'Nome fantasia', 'CPF/CNPJ', 'Boxes', 'Início', 'Término', 'Agrupar boleto', 'Situação', 'Observação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->numero, (int) $r->filial, $r->empresa_nome, (int) $r->locatario, self::locatario($r), $r->locatario_fantasia, $r->locatario_documento,
                $r->boxes_nomes, self::data($r->inicio), self::data($r->termino), $simNao($r->agrupar_boleto), $situacao($r), $r->observacao];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Locações do Shopping', $linhas, $descricaoFiltros, [7, 8], 'B2');
    }

    /**
     * Relatório de locações, como o do desktop: uma linha por box, por box, locatário ou proprietário, com ou sem
     * agrupamento, pelo período de cadastro e só as ativas (ou todas). Com ids, só as locações selecionadas na grid.
     */
    private function relatorio()
    {
        $modelo = (string) $this->request->getGet('modelo');
        $modelo = isset(self::MODELOS[$modelo]) ? $modelo : 'box';
        $agrupar = $this->request->getGet('agrupar') === 'S';
        $filtros = $this->lerFiltros();
        $inicio = self::dataIso($this->request->getGet('cadastro_inicio'));
        $fim = self::dataIso($this->request->getGet('cadastro_fim'));

        $query = $filtros['ids'] !== '' ? ['ids' => $filtros['ids']] : [
            'filial' => $filtros['filial'], 'ativo' => $filtros['ativo'], 'cadastro_inicio' => $inicio, 'cadastro_fim' => $fim,
        ];
        $dados = $this->consultar('shp_locacao/relatorio', ['modelo' => $modelo] + array_filter($query, fn($v) => $v !== ''));
        if (!is_object($dados)) {
            return $dados;
        }

        $partes = ['Por ' . mb_strtolower(self::MODELOS[$modelo]) . ($agrupar ? ', agrupado' : '')];
        if ($filtros['ids'] !== '') {
            $partes[] = 'Locações selecionadas (' . count(explode(',', $filtros['ids'])) . ')';
        } else {
            $partes[] = $filtros['ativo'] === 'S' ? 'Só ativas' : 'Ativas e inativas';
            if ($inicio !== '' || $fim !== '') {
                $partes[] = 'Cadastro' . ($inicio !== '' ? ' de ' . self::data($inicio) : '') . ($fim !== '' ? ' até ' . self::data($fim) : '');
            }
            if ($filtros['filial'] !== '') {
                $partes[] = 'Empresa: ' . ($filtros['filial_nome'] !== '' ? mb_strimwidth($filtros['filial_nome'], 0, 80, '…') : $filtros['filial']);
            }
        }
        $chave = fn($r) => match ($modelo) {
            'locatario' => $r->locatario . ' - ' . self::locatario($r),
            'proprietario' => $r->proprietario ? $r->proprietario . ' - ' . $r->proprietario_nome : 'Sem proprietário principal',
            default => $r->box_nome !== '' ? $r->box_nome : 'Sem box',
        };
        $grupos = [];
        foreach ($dados->data as $r) {
            $grupos[$agrupar ? $chave($r) : ''][] = $r;
        }
        $corpo = view('realty/shopping_leases/relatorio', ['grupos' => $grupos, 'modelo' => $modelo, 'agrupar' => $agrupar, 'locacoes' => (int) $dados->locacoes]);
        return (new Exportacao($this->curl))->pdf('relatorio-locacoes-shopping-' . date('Ymd-Hi'), 'Relatório de locações do Shopping', [], [], implode(' · ', $partes), 'landscape', [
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
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo das locações agora. Volte e tente novamente.');
        }
        return $dados;
    }

    /** Filtros da listagem vindos na URL (exportação e relatório). */
    private function lerFiltros(): array
    {
        $ids = (string) $this->request->getGet('ids');
        $ativo = (string) $this->request->getGet('ativo');
        return [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'ativo'    => in_array($ativo, ['S', 'N'], true) ? $ativo : '',
            'vencida'  => $this->request->getGet('vencida') === 'S' ? 'S' : '',
            'filial'   => (int) $this->request->getGet('filial') > 0 ? (string) (int) $this->request->getGet('filial') : '',
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
            'ids'      => preg_match('/^[A-Za-z0-9]+(,[A-Za-z0-9]+)*$/', $ids) ? $ids : '',
        ];
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['ativo'] !== '') {
            $partes[] = $filtros['ativo'] === 'S' ? 'Só ativas' : 'Só inativas';
        }
        if ($filtros['vencida'] !== '') {
            $partes[] = 'Com o término vencido';
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial_nome'] !== '' ? mb_strimwidth($filtros['filial_nome'], 0, 80, '…') : $filtros['filial']);
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as locações';
    }

    private static function dataIso($v): string
    {
        return preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) ? (string) $v : '';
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
        $this->scripts_m[] = '/dist/js/realty/shopping_leases/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/shopping_leases/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
