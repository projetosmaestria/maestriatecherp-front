<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Compras > Orçamentos: listagem, cadastro (criar/editar/visualizar), aprovação/reprovação, exportação e
 * relatório "Análise de compras".
 * Dados na API (/orcamentos_compra, tabelas cad_comp, pro_comp e par_comp do SAX desktop).
 */
class Purchase_quotes extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Venda e Faturamento > Compra > 027 - Orçamentos
    private const PERMISSAO_CONSULTAR = '027.01';
    private const PERMISSAO_NOVO = '027.02';
    private const PERMISSAO_ALTERAR = '027.03';
    private const PERMISSAO_RELATORIOS = '027.05';

    // Análise de compras: no máximo 10 orçamentos por relatório, para não sobrecarregar o servidor
    public const LIMITE_ANALISE = 10;

    private const ORDENACOES = ['codigo', 'data_cadastro', 'data_recebimento', 'fornecedor', 'comprador', 'total_geral', 'situacao', 'empresa'];

    public const SITUACOES = [
        'EA' => ['Em aberto', '#f59e0b'],
        'AI' => ['Aprovado', '#16a34a'],
        'AP' => ['Aprovado parcial', '#65a30d'],
        'FP' => ['Faturado parcial', '#0891b2'],
        'FI' => ['Finalizado', '#2563eb'],
        'BM' => ['Baixado', '#6b7280'],
        'RE' => ['Reprovado', '#dc2626'],
        'CA' => ['Cancelado', '#9ca3af'],
    ];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Orçamentos de compra",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'situacoes' => self::SITUACOES,
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /**
     * Redireciona com a mensagem padrão de permissão quando o colaborador não tem o código informado.
     * Sem acesso à listagem, volta para a página anterior (ou para a escolha de módulos).
     */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('purchase/purchase_quotes'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/purchase_quotes') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/purchase_quotes/index.js';
        $this->context['limite_analise'] = self::LIMITE_ANALISE;
        return $this->tela('purchase/purchase_quotes/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/purchase_quotes/create.js';
        return $this->tela('purchase/purchase_quotes/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/purchase_quotes/edit.js';
        $this->context['id'] = $id;
        return $this->tela('purchase/purchase_quotes/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/purchase_quotes/view.js';
        $this->context['id'] = $id;
        return $this->tela('purchase/purchase_quotes/form');
    }

    /**
     * Exporta os orçamentos com os mesmos filtros e ordem da listagem.
     * GET purchase/purchase_quotes/exportar/{csv|xlsx|pdf}?texto=&situacao=&filial=&data_inicio=&data_fim=&ordem=&direcao=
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

        [$filtros, $situacoes] = $this->filtrosDaListagem();
        $dados = $this->listar($filtros, -1);
        if (!isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de orçamentos de compra agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'orcamentos-de-compra-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $situacoes, $dados);

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Nº', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Data', 'largura' => '9%'],
                ['titulo' => 'Fornecedor', 'largura' => '31%'],
                ['titulo' => 'Comprador', 'largura' => '16%'],
                ['titulo' => 'Entrega', 'largura' => '9%'],
                ['titulo' => 'Itens', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '11%'],
            ];
            $linhas = array_map(fn($o) => [
                $o->codigo,
                self::data($o->data_cadastro ?? null),
                ['texto' => $o->fornecedor_nome ?: 'Fornecedor ' . $o->fornecedor_codigo, 'sub' => self::subtituloFornecedor($o)],
                $o->comprador_nome ?? '',
                self::data($o->data_recebimento ?? null),
                (int) ($o->itens ?? 0),
                self::moeda($o->total_geral ?? 0),
                ['texto' => self::SITUACOES[$o->situacao][0] ?? $o->situacao, 'cor' => self::SITUACOES[$o->situacao][1] ?? '#6b7280'],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de orçamentos de compra', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($filtros['colunas'] !== '') {
            $linhas = $exportacao->linhasDasColunas('orcamentos_compra', explode(',', $filtros['colunas']), $dados->data, $colunasTexto, [
                'numero_compra' => fn($c) => [['Número', fn($o) => (int) $o->codigo, false], ['Data', fn($o) => self::data($o->data_cadastro ?? null), false]],
                'fornecedor'    => fn($c) => [['Fornecedor', fn($o) => $o->fornecedor_nome ?? '', false], ['Razão social', fn($o) => $o->fornecedor_razao_social ?? '', false]],
                'situacao'      => fn($c) => [['Situação', fn($o) => self::SITUACOES[$o->situacao][0] ?? $o->situacao, false], ['Status', fn($o) => $o->status_nome ?? '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Orçamentos de compra', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [[
            'Número', 'Data', 'Empresa', 'Fornecedor', 'Razão social', 'CNPJ/CPF', 'Cidade/UF', 'Comprador',
            'Previsão de entrega', 'Data do pedido', 'Nº do pedido no fornecedor', 'Itens', 'Total dos produtos',
            'Total geral', 'Situação', 'Status',
        ]];
        foreach ($dados->data as $o) {
            $linhas[] = [
                $o->codigo,
                self::data($o->data_cadastro ?? null),
                trim(($o->filial ?? '') . ' - ' . ($o->empresa ?? ''), ' -'),
                $o->fornecedor_nome ?? '',
                $o->fornecedor_razao_social ?? '',
                $o->fornecedor_documento ?? '',
                implode('/', array_filter([$o->fornecedor_cidade ?? '', $o->fornecedor_uf ?? ''])),
                $o->comprador_nome ?? '',
                self::data($o->data_recebimento ?? null),
                self::data($o->data_pedido ?? null),
                $o->numero_pedido_fornecedor ?? '',
                (int) ($o->itens ?? 0),
                (float) ($o->total_produtos ?? 0),
                (float) ($o->total_geral ?? 0),
                self::SITUACOES[$o->situacao][0] ?? $o->situacao,
                $o->status_nome ?? '',
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Orçamentos de compra', $linhas, $descricaoFiltros, [6, 11], 'B2');
    }

    /**
     * Relatório "Análise de compras" (PDF): preço e histórico de compras de cada item, com o giro.
     * GET purchase/purchase_quotes/analise?codigos=1,2,3 (selecionados na grid, até 10) ou, sem códigos,
     * os 10 primeiros orçamentos dos filtros e da ordem da listagem (mesmos parâmetros de exportar).
     */
    public function analise()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }

        $codigos = array_values(array_unique(array_filter(array_map('intval', explode(',', (string) $this->request->getGet('codigos'))))));
        if (count($codigos) > self::LIMITE_ANALISE) {
            return $this->response->setStatusCode(422)
                ->setBody('A análise de compras aceita até ' . self::LIMITE_ANALISE . ' orçamentos por vez. Volte e selecione menos orçamentos.');
        }
        if (!$codigos) {
            [$filtros] = $this->filtrosDaListagem();
            $lista = $this->listar($filtros, self::LIMITE_ANALISE);
            if (!isset($lista->data)) {
                return $this->response->setStatusCode(502)
                    ->setBody('Não foi possível gerar a análise de compras agora. Volte e tente novamente.');
            }
            $codigos = array_map(fn($o) => (int) $o->codigo, $lista->data);
        }
        if (!$codigos) {
            return $this->response->setStatusCode(422)->setBody('Nenhum orçamento para analisar com os filtros aplicados.');
        }

        $resposta = $this->curl->request('GET', 'orcamentos_compra/analise', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => ['codigos' => implode(',', $codigos)],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody(strip_tags(str_replace('<br>', "\n", $dados->message ?? 'Não foi possível gerar a análise de compras agora. Volte e tente novamente.')));
        }

        $html = view('purchase/purchase_quotes/analise_pdf', [
            'orcamentos' => $dados->data,
            'emissao'    => date('d/m/Y H:i'),
            'usuario'    => session()->get('user_data')['nome'] ?? '',
        ]);

        $opcoes = new Options();
        $opcoes->set('defaultFont', 'DejaVu Sans');
        $opcoes->set('isRemoteEnabled', false);
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper('A4', 'portrait');
        $pdf->render();

        $canvas = $pdf->getCanvas();
        $fonte = $pdf->getFontMetrics()->getFont('DejaVu Sans');
        $canvas->page_text($canvas->get_width() - 120, $canvas->get_height() - 24, 'Página {PAGE_NUM} de {PAGE_COUNT}', $fonte, 7, [0.42, 0.45, 0.5]);

        $nome = count($codigos) === 1 ? 'analise-de-compras-' . $codigos[0] : 'analise-de-compras-' . date('Ymd-Hi');
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="' . $nome . '.pdf"')
            ->setBody($pdf->output());
    }

    /** Filtros e ordem da listagem vindos da URL: [filtros para a API, situações escolhidas]. */
    private function filtrosDaListagem(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        $situacoes = array_values(array_intersect(explode(',', strtoupper($g('situacao'))), array_keys(self::SITUACOES)));
        $filtros = [
            'texto'       => $g('texto'),
            'situacao'    => $situacoes ? implode(',', $situacoes) : 'todas',
            'filial'      => ctype_digit($g('filial')) ? $g('filial') : '',
            'data_inicio' => $data('data_inicio'),
            'data_fim'    => $data('data_fim'),
            'avancado'    => $g('avancado'),
            // Colunas da grid do usuário: a ordem pode ser por uma delas e a planilha/CSV as seguem
            'colunas'     => preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '',
            'ordem'       => in_array($g('ordem'), self::ORDENACOES, true)
                || (preg_match('/^[a-z_,]+$/', $g('colunas')) && in_array($g('ordem'), explode(',', $g('colunas')), true)) ? $g('ordem') : 'codigo',
            'direcao'     => $g('direcao') === 'asc' ? 'asc' : 'desc',
        ];
        return [$filtros, $situacoes];
    }

    /** Orçamentos da listagem da API com os filtros e a ordem informados (limit -1 = todos). */
    private function listar(array $filtros, int $limite)
    {
        $consulta = array_diff_key($filtros, ['ordem' => 1, 'direcao' => 1, 'avancado_texto' => 1]);
        $resposta = $this->curl->request('GET', 'orcamentos_compra/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge(array_filter($consulta, fn($v) => $v !== ''), [
                'offset' => 0,
                'limit'  => $limite,
                'ordem'  => json_encode([['campo' => $filtros['ordem'], 'ordem' => $filtros['direcao']]]),
            ]),
        ]);
        return $resposta->getStatusCode() === 200 ? json_decode((string) $resposta->getBody()) : null;
    }

    private function descreverFiltros(array $f, array $situacoes, $dados): string
    {
        $partes = [$situacoes ? implode(', ', array_map(fn($s) => self::SITUACOES[$s][0], $situacoes)) : 'Todas as situações'];
        if ($f['filial'] !== '') $partes[] = 'Empresa ' . $f['filial'];
        if ($f['data_inicio'] !== '' || $f['data_fim'] !== '') {
            $partes[] = 'Cadastro ' . ($f['data_inicio'] !== '' ? 'de ' . self::data($f['data_inicio']) : '')
                . ($f['data_inicio'] !== '' && $f['data_fim'] !== '' ? ' ' : '')
                . ($f['data_fim'] !== '' ? 'até ' . self::data($f['data_fim']) : '');
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') {
            $texto = trim((string) $this->request->getGet('avancado_texto'));
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($texto !== '' ? $texto : 'sim', 0, 400, '…');
        }
        $partes[] = 'Valor total: ' . self::moeda($dados->valor_total ?? 0);
        return implode(' · ', $partes);
    }

    private static function subtituloFornecedor($o): string
    {
        $razao = trim((string) ($o->fornecedor_razao_social ?? ''));
        $local = implode('/', array_filter([$o->fornecedor_cidade ?? '', $o->fornecedor_uf ?? '']));
        $partes = array_filter([
            $razao !== '' && mb_strtolower($razao) !== mb_strtolower(trim((string) ($o->fornecedor_nome ?? ''))) ? $razao : '',
            $local,
        ]);
        return implode(' · ', $partes);
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    // Datas "0000-00-00" do desktop ficam em branco
    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime($data)) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
