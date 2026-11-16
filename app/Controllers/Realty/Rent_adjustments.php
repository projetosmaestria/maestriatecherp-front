<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Reajuste anual de aluguel (SAX desktop: IMOBILIARIA/forms_consulta/u_consultaReajusteAluguel.pas,
 * forms_cadastro/u_cadastroReajusteAluguel.pas e o relatório relatorioMvtoReajustesAluguel.fr3). Monta as páginas, a
 * exportação da listagem e o relatório do reajuste; a listagem, a gravação, a prévia, o definitivo e o estorno são
 * feitos pelo JS na API (/reajuste_aluguel), que confere as permissões e as empresas liberadas de novo.
 */
class Rent_adjustments extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Contratos > 449 - Contrato de Locação > 454 - Reajuste de Aluguel
    private const PERMISSAO_CONSULTAR = '454.01';
    private const PERMISSAO_NOVO = '454.02';
    private const PERMISSAO_ALTERAR = '454.03';
    private const PERMISSAO_EXCLUIR = '454.04';
    private const PERMISSAO_RELATORIOS = '454.05';

    private const ORDENACOES = ['codigo', 'referencia', 'filial', 'indice', 'valor_indice', 'periodo', 'situacao', 'locacoes', 'imoveis',
        'total_anterior', 'total_reajustado', 'data_faturamento', 'observacao'];
    public const SITUACOES = ['A' => 'Em aberto', 'P' => 'Prévia', 'F' => 'Definitivo', 'C' => 'Cancelado'];
    public const CORES = ['A' => '#d39e00', 'P' => '#17a2b8', 'F' => '#28a745', 'C' => '#6c757d'];
    public const MESES = [1 => 'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    private const TELA = 'realty/rent_adjustments';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Reajuste anual de aluguel",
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
        $this->scripts_m[] = '/dist/js/realty/rent_adjustments/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/rent_adjustments/index');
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
     * Exporta os reajustes com os mesmos filtros e ordem da listagem.
     * GET realty/rent_adjustments/exportar/{csv|xlsx|pdf}?texto=&situacao=&ano=&filial=&indice=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $resposta = $this->curl->request('GET', 'reajuste_aluguel/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $colunas, 'filial' => $filtros['filial'], 'situacao' => $filtros['situacao'],
                'ano' => $filtros['ano'], 'indice' => $filtros['indice'],
            ], fn($v) => $v !== '') + [
                'texto' => $filtros['texto'], 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos reajustes agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'reajustes-de-aluguel-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $situacao = fn($r) => self::SITUACOES[$r->situacao] ?? '';
        $referencia = fn($r) => (self::MESES[(int) $r->mes] ?? '') . '/' . $r->ano;
        $periodo = fn($r) => trim(self::data($r->data_reajuste_inicial) . ' a ' . self::data($r->data_reajuste_final), ' a');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Nº', 'largura' => '5%', 'classe' => 'num'],
                ['titulo' => 'Referência', 'largura' => '11%'],
                ['titulo' => 'Empresa', 'largura' => '14%'],
                ['titulo' => 'Índice', 'largura' => '14%'],
                ['titulo' => 'Período aplicado', 'largura' => '13%', 'classe' => 'num'],
                ['titulo' => 'Locações', 'largura' => '6%', 'classe' => 'num direita'],
                ['titulo' => 'Total atual', 'largura' => '10%', 'classe' => 'num direita'],
                ['titulo' => 'Total reajustado', 'largura' => '10%', 'classe' => 'num direita'],
                ['titulo' => 'Situação', 'largura' => '8%'],
                ['titulo' => 'Observação', 'largura' => '9%'],
            ];
            $linhas = array_map(fn($r) => [
                (string) $r->numero, $referencia($r), $r->empresa_nome ?: ('Empresa ' . $r->filial),
                ['texto' => $r->indice_nome ?: ('Índice ' . $r->indice), 'sub' => self::percentual($r->valor_indice)], $periodo($r),
                (string) $r->locacoes, self::moeda($r->total_anterior), self::moeda($r->total_reajustado),
                ['texto' => $situacao($r), 'cor' => self::CORES[$r->situacao] ?? '#6c757d'], $r->observacao,
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Reajustes de aluguel', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('reajuste_aluguel', explode(',', $colunas), $dados->data, $colunasTexto, [
                'referencia'        => fn($c) => [['Mês', fn($r) => (int) $r->mes, false], ['Ano', fn($r) => (int) $r->ano, false]],
                'indice'            => fn($c) => [[$c->rotulo, fn($r) => (string) $r->indice_nome, false], ['Variação (%)', fn($r) => (float) $r->valor_indice, false]],
                'periodo'           => fn($c) => [['Período aplicado de', fn($r) => self::data($r->data_reajuste_inicial), false], ['até', fn($r) => self::data($r->data_reajuste_final), false]],
                'situacao_reajuste' => fn($c) => [[$c->rotulo, $situacao, false]],
                'empresa'           => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'codigo'            => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0) ?: '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Reajustes de aluguel', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Reajuste', 'Mês', 'Ano', 'Cód. empresa', 'Empresa', 'Índice', 'Variação (%)', 'Período aplicado de', 'até', 'Variação de', 'até',
            'Locações', 'Imóveis', 'Total atual', 'Total reajustado', 'Situação', 'Prévia / definitivo em', 'Observação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->numero, (int) $r->mes, (int) $r->ano, (int) $r->filial, $r->empresa_nome, $r->indice_nome, (float) $r->valor_indice,
                self::data($r->data_reajuste_inicial), self::data($r->data_reajuste_final), self::data($r->data_variacao_inicial), self::data($r->data_variacao_final),
                (int) $r->locacoes, (int) $r->imoveis, (float) $r->total_anterior, (float) $r->total_reajustado, $situacao($r), self::data($r->data_faturamento),
                $r->observacao];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Reajustes de aluguel', $linhas, $descricaoFiltros, [], 'B2');
    }

    /**
     * Relatório do reajuste em PDF (relatorioMvtoReajustesAluguel.fr3 do desktop): a lista do reajuste, um imóvel por
     * linha (locação, locatário, vigência, imóvel, valor atual, reajustado e diferença), o faturamento mínimo de cada
     * locação e os totais. GET realty/rent_adjustments/relatorio/{id}
     */
    public function relatorio($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'reajuste_aluguel/' . rawurlencode((string) $id), ['http_errors' => false, 'timeout' => 60]);
        $r = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 404) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($resposta->getStatusCode() !== 200 || !isset($r->itens)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o relatório do reajuste agora. Volte e tente novamente.');
        }

        $minimos = [];
        foreach ($r->faturamento_minimo ?? [] as $f) {
            $minimos[(int) $f->locacao] = $f;
        }
        $colunasPdf = [
            ['titulo' => 'Locação', 'largura' => '7%', 'classe' => 'num'],
            ['titulo' => 'Locatário', 'largura' => '27%'],
            ['titulo' => 'Vigência', 'largura' => '15%', 'classe' => 'num'],
            ['titulo' => 'Imóvel', 'largura' => '13%'],
            ['titulo' => 'Valor atual', 'largura' => '10%', 'classe' => 'num direita'],
            ['titulo' => 'Reajustado', 'largura' => '10%', 'classe' => 'num direita'],
            ['titulo' => 'Diferença', 'largura' => '9%', 'classe' => 'num direita'],
            ['titulo' => 'Aplicado', 'largura' => '9%'],
        ];
        $linhas = [];
        $mostrado = [];
        foreach ($r->itens as $i) {
            $minimo = !isset($mostrado[$i->locacao]) && isset($minimos[$i->locacao]) && (float) $minimos[$i->locacao]->valor_anterior > 0 ? $minimos[$i->locacao] : null;
            $mostrado[$i->locacao] = true;
            $linhas[] = [
                (string) $i->locacao,
                ['texto' => self::locatario($i), 'sub' => $minimo ? 'Faturamento mínimo: ' . self::moeda($minimo->valor_anterior) . ' → ' . self::moeda($minimo->valor_reajustado) : ''],
                trim(self::data($i->vigencia_inicial) . ' a ' . self::data($i->vigencia_final), ' a'),
                ($i->imovel_nome ?: 'Imóvel ' . $i->imovel) . ($i->tipo_imovel === 'S' ? ' (sub-box)' : ''),
                self::moeda($i->valor_anterior), self::moeda($i->valor_reajustado), self::moeda($i->valor_reajustado - $i->valor_anterior),
                $i->definitivo === 'S' ? 'Sim' : 'Não',
            ];
        }
        $linhas[] = [
            '', ['texto' => 'Total (' . count($r->itens) . ' ' . (count($r->itens) === 1 ? 'imóvel' : 'imóveis') . ' de ' . $r->locacoes . ' ' . ((int) $r->locacoes === 1 ? 'locação' : 'locações') . ')'],
            '', '', self::moeda($r->total_anterior), self::moeda($r->total_reajustado), self::moeda($r->total_reajustado - $r->total_anterior), '',
        ];

        $descricao = 'Reajuste nº ' . $r->numero . ' · ' . (self::MESES[(int) $r->mes] ?? '') . '/' . $r->ano
            . ' · Empresa: ' . $r->filial . ($r->empresa_nome ? ' - ' . $r->empresa_nome : '')
            . ' · Índice: ' . ($r->indice_nome ?: $r->indice) . ' ' . self::percentual($r->valor_indice)
            . ' (variação de ' . self::data($r->data_variacao_inicial) . ' a ' . self::data($r->data_variacao_final) . ')'
            . ' · Período aplicado: ' . self::data($r->data_reajuste_inicial) . ' a ' . self::data($r->data_reajuste_final)
            . ' · Situação: ' . (self::SITUACOES[$r->situacao] ?? $r->situacao) . ($r->data_faturamento ? ' em ' . self::data($r->data_faturamento) : '')
            . ($r->observacao ? ' · ' . $r->observacao : '');
        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('reajuste-de-aluguel-' . $r->numero, 'Reajuste de aluguel', $colunasPdf, $linhas, $descricao, 'landscape', ['total' => count($r->itens)]);
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $situacoes = array_values(array_filter(explode(',', strtoupper((string) $this->request->getGet('situacao'))), fn($s) => isset(self::SITUACOES[$s])));
        $inteiro = fn($v) => (int) $v > 0 ? (string) (int) $v : '';
        return [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'filial'   => $inteiro($this->request->getGet('filial')),
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'indice'   => $inteiro($this->request->getGet('indice')),
            'indice_nome' => trim((string) $this->request->getGet('indice_nome')),
            'ano'      => $inteiro($this->request->getGet('ano')),
            'situacao' => implode(',', $situacoes),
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
        if ($filtros['ano'] !== '') {
            $partes[] = 'Ano: ' . $filtros['ano'];
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial_nome'] !== '' ? mb_strimwidth($filtros['filial_nome'], 0, 80, '…') : $filtros['filial']);
        }
        if ($filtros['indice'] !== '') {
            $partes[] = 'Índice: ' . ($filtros['indice_nome'] !== '' ? mb_strimwidth($filtros['indice_nome'], 0, 80, '…') : $filtros['indice']);
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os reajustes';
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    public static function percentual($v): string
    {
        return rtrim(rtrim(number_format((float) $v, 3, ',', '.'), '0'), ',') . '%';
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
        $this->scripts_m[] = '/dist/js/realty/rent_adjustments/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/rent_adjustments/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
