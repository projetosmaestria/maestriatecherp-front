<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Compras > Orçamentos de compra: listagem, cadastro (criar/editar/visualizar), aprovação/reprovação, exportação e
 * relatórios "Análise de compras" e impressão do orçamento (PDF para o fornecedor).
 * Compras > Pedidos de compra (Purchase_orders) é esta mesma classe com $tipo = 'pedido': as telas são separadas
 * como as abas Orçamentos/Pedidos do desktop (ORCA_PED_COMPRA), cada uma com as suas permissões (027 / 028).
 * Dados na API (/orcamentos_compra?tipo=orcamento|pedido, tabelas cad_comp, pro_comp e par_comp do SAX desktop).
 */
class Purchase_quotes extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    /** 'orcamento' (esta tela) ou 'pedido' (Purchase_orders). */
    protected $tipo = 'orcamento';
    /** Configuração da tela do tipo (TELAS[$tipo]). */
    protected $cfg = [];

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Compra > 027 - Orçamentos / 028 - Pedidos
    protected const TELAS = [
        'orcamento' => [
            'rota' => 'purchase/purchase_quotes', 'titulo' => 'Orçamentos de compra', 'tela' => 'orcamentos_compra',
            'consultar' => '027.01', 'relatorios' => '027.05', 'novo' => '027.02', 'alterar' => '027.03',
            'ajuda' => ['saxweb-orcamentos-de-compra', 'os orçamentos de compra'], 'arquivo' => 'orcamentos-de-compra',
            'singular' => 'orçamento', 'plural' => 'orçamentos', 'campo_data' => 'Cadastro',
            // Como o desktop: em aberto, reprovados e os cancelados que não chegaram a pedido
            'situacoes' => ['EA', 'RE', 'CA'],
        ],
        'pedido' => [
            'rota' => 'purchase/purchase_orders', 'titulo' => 'Pedidos de compra', 'tela' => 'pedidos_compra',
            'consultar' => '028.01', 'relatorios' => '028.03', 'novo' => null, 'alterar' => null,
            'ajuda' => ['saxweb-pedidos-de-compra', 'os pedidos de compra'], 'arquivo' => 'pedidos-de-compra',
            'singular' => 'pedido', 'plural' => 'pedidos', 'campo_data' => 'Pedido',
            'situacoes' => ['AI', 'AP', 'FP', 'FI', 'BM', 'CA'],
        ],
    ];
    private const PERMISSAO_CONSULTAR = '027.01';
    private const PERMISSAO_NOVO = '027.02';
    private const PERMISSAO_ALTERAR = '027.03';
    private const PERMISSAO_RELATORIOS = '027.05';
    // Imprimir (Visualizar no desktop): orçamento 027.06, pedido 028.04 - Compra > 028 - Pedidos
    private const PERMISSAO_IMPRIMIR_ORCAMENTO = '027.06';
    private const PERMISSAO_IMPRIMIR_PEDIDO = '028.04';

    // Análise de compras: no máximo 10 orçamentos por relatório, para não sobrecarregar o servidor
    public const LIMITE_ANALISE = 10;
    // Impressão para o fornecedor: até 10 orçamentos por PDF (um por página)
    public const LIMITE_IMPRESSAO = 10;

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
        $this->cfg = self::TELAS[$this->tipo];
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => $this->cfg['titulo'],
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'situacoes' => self::SITUACOES,
            'tipo' => $this->tipo,
            'cfg' => $this->cfg,
            'atributos_avisos' => self::atributosAvisos(),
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

        if ($codigo !== $this->cfg['consultar'] && has_permission($this->cfg['consultar'])) {
            return redirect()->to(base_url($this->cfg['rota']));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, $this->cfg['rota']) === false ? $anterior : base_url('modulos'));
    }

    /**
     * Ações do "Mais ações" (utils/acoes.js) na listagem e na tela do registro: sem a permissão o item aparece e o
     * clique mostra o aviso (data-aviso-<ação> da .tela). Orçamento = 027, pedido = 028.
     */
    private static function atributosAvisos(): string
    {
        $avisos = [
            'alterar' => '027.03',
            'observacoes' => '027.11', 'dados' => '027.11', 'obs-inserir' => '027.12', 'obs-excluir' => '027.13', 'dados-editar' => '027.14',
            'aprovar' => '027.10', 'reprovar' => '027.07', 'finalizar' => '027.08', 'duplicar' => '027.09', 'cancelar' => '027.16',
            'status' => '027.03', 'destacar' => '027.03',
            'observacoes-pedido' => '028.11', 'dados-pedido' => '028.11', 'obs-inserir-pedido' => '028.12', 'obs-excluir-pedido' => '028.13',
            'dados-editar-pedido' => '028.14', 'status-pedido' => '028.14', 'destacar-pedido' => '028.12',
            'baixar' => '028.07', 'reabrir' => '028.08', 'custos' => '698.01',
            // Conferência do recebimento (Separar produtos do desktop): tela purchase/receiving_check
            'conferir' => '028.09',
            // Imprimir (Visualizar no desktop): orçamento 027.06, pedido 028.04
            'imprimir' => '027.06', 'imprimir-pedido' => '028.04',
            // Enviar por e-mail ao fornecedor: a mesma permissão de imprimir, como no desktop
            'email' => '027.06', 'email-pedido' => '028.04',
        ];
        return implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
    }

    /**
     * Tipo do registro na API ('orcamento' ou 'pedido'; null se não existir ou a API não responder). Os links antigos
     * (purchase_quotes/view/:id de notificações, notas, cotações, log) abrem a tela certa por aqui.
     */
    private function tipoDoRegistro($id): ?string
    {
        if (!ctype_digit((string) $id)) {
            return null;
        }
        $resposta = $this->curl->request('GET', 'orcamentos_compra/' . $id . '/tipo', ['http_errors' => false, 'timeout' => 15]);
        $dados = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 && isset(self::TELAS[$dados->tipo ?? '']) ? $dados->tipo : null;
    }

    /** Redireciona para a tela do outro tipo quando o registro é de lá (pedido aberto pela rota de orçamentos e vice-versa). */
    private function telaDoRegistro($id)
    {
        $tipo = $this->tipoDoRegistro($id);
        if ($tipo && $tipo !== $this->tipo) {
            return redirect()->to(base_url(self::TELAS[$tipo]['rota'] . '/view/' . $id));
        }
        return null;
    }

    public function index() {
        if ($negado = $this->semPermissao($this->cfg['consultar'])) {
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
        $this->scripts_m[] = self::versao('/dist/js/purchase/purchase_quotes/index.js');
        $this->context['limite_analise'] = self::LIMITE_ANALISE;
        $this->context['limite_impressao'] = self::LIMITE_IMPRESSAO;
        return $this->tela('purchase/purchase_quotes/index');
    }

    public function create() {
        // Pedido não é lançado direto: nasce de um orçamento aprovado/finalizado (como no desktop)
        if ($this->tipo !== 'orcamento') {
            return redirect()->to(base_url(self::TELAS['orcamento']['rota'] . '/create'));
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = self::versao('/dist/js/purchase/purchase_quotes/create.js');
        return $this->tela('purchase/purchase_quotes/form');
    }

    public function edit($id) {
        // Só orçamento em aberto é alterado: pedido abre a visualização na tela de pedidos
        if ($this->tipo !== 'orcamento') {
            return redirect()->to(base_url($this->cfg['rota'] . '/view/' . $id));
        }
        if ($outra = $this->telaDoRegistro($id)) {
            return $outra;
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = self::versao('/dist/js/purchase/purchase_quotes/edit.js');
        $this->context['id'] = $id;
        return $this->tela('purchase/purchase_quotes/form');
    }

    public function view($id) {
        if ($outra = $this->telaDoRegistro($id)) {
            return $outra;
        }
        if ($negado = $this->semPermissao($this->cfg['consultar'])) {
            return $negado;
        }
        $this->scripts_m[] = self::versao('/dist/js/purchase/purchase_quotes/view.js');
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
        if ($negado = $this->semPermissao($this->cfg['relatorios'])) {
            return $negado;
        }

        [$filtros, $situacoes] = $this->filtrosDaListagem();
        $dados = $this->listar($filtros, -1);
        if (!isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de ' . mb_strtolower($this->cfg['titulo']) . ' agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = $this->cfg['arquivo'] . '-' . date('Ymd-Hi');
        $pedido = $this->tipo === 'pedido';
        $descricaoFiltros = $this->descreverFiltros($filtros, $situacoes, $dados);

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Nº', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => $pedido ? 'Pedido' : 'Data', 'largura' => '9%'],
                ['titulo' => 'Fornecedor', 'largura' => '31%'],
                ['titulo' => 'Comprador', 'largura' => '16%'],
                ['titulo' => 'Entrega', 'largura' => '9%'],
                ['titulo' => 'Itens', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '11%'],
            ];
            $linhas = array_map(fn($o) => [
                $o->codigo,
                self::data(($pedido ? $o->data_pedido : $o->data_cadastro) ?? null),
                ['texto' => $o->fornecedor_nome ?: 'Fornecedor ' . $o->fornecedor_codigo, 'sub' => self::subtituloFornecedor($o)],
                $o->comprador_nome ?? '',
                self::data($o->data_recebimento ?? null),
                (int) ($o->itens ?? 0),
                self::moeda($o->total_geral ?? 0),
                ['texto' => self::SITUACOES[$o->situacao][0] ?? $o->situacao, 'cor' => self::SITUACOES[$o->situacao][1] ?? '#6b7280'],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de ' . mb_strtolower($this->cfg['titulo']), $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($filtros['colunas'] !== '') {
            $linhas = $exportacao->linhasDasColunas($this->cfg['tela'], explode(',', $filtros['colunas']), $dados->data, $colunasTexto, [
                'numero_compra' => fn($c) => [['Número', fn($o) => (int) $o->codigo, false], ['Data', fn($o) => self::data($o->data_cadastro ?? null), false]],
                'fornecedor'    => fn($c) => [['Fornecedor', fn($o) => $o->fornecedor_nome ?? '', false], ['Razão social', fn($o) => $o->fornecedor_razao_social ?? '', false]],
                'situacao'      => fn($c) => [['Situação', fn($o) => self::SITUACOES[$o->situacao][0] ?? $o->situacao, false], ['Status', fn($o) => $o->status_nome ?? '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $this->cfg['titulo'], $linhas, $descricaoFiltros, $colunasTexto, 'C2');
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
            : $exportacao->xlsx($arquivo, $this->cfg['titulo'], $linhas, $descricaoFiltros, [6, 11], 'B2');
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

    /**
     * Impressão do orçamento/pedido de compra em PDF (para enviar ao fornecedor ou imprimir), um por página.
     * GET purchase/purchase_quotes/imprimir?codigos=1,2,3&precos=1 (até 10; precos=0 = sem valores, pedido de cotação).
     * Permissão do desktop para imprimir: 027.06 (orçamento) e 028.04 (pedido), conferida de novo na API por registro.
     * Os erros (permissão, empresa não liberada, limite) aparecem numa página simples na aba aberta para o PDF.
     */
    public function imprimir()
    {
        if (!has_permission(self::PERMISSAO_IMPRIMIR_ORCAMENTO) && !has_permission(self::PERMISSAO_IMPRIMIR_PEDIDO)) {
            return $this->paginaErro(403, aviso_permissao(self::PERMISSAO_IMPRIMIR_ORCAMENTO));
        }

        $codigos = array_values(array_unique(array_filter(array_map('intval', explode(',', (string) $this->request->getGet('codigos'))))));
        if (!$codigos) {
            return $this->paginaErro(422, 'Escolha os orçamentos ou pedidos que serão impressos.');
        }
        if (count($codigos) > self::LIMITE_IMPRESSAO) {
            return $this->paginaErro(422, 'A impressão aceita até ' . self::LIMITE_IMPRESSAO . ' registros por vez. Volte e selecione menos.');
        }
        $comPrecos = (string) $this->request->getGet('precos') !== '0';

        $resposta = $this->curl->request('GET', 'orcamentos_compra/impressao', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => ['codigos' => implode(',', $codigos)],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $status = in_array($resposta->getStatusCode(), [403, 404, 422], true) ? $resposta->getStatusCode() : 502;
            return $this->paginaErro($status, $dados->message ?? 'Não foi possível gerar a impressão agora. Feche esta aba e tente novamente.');
        }

        [$arquivo, $nome] = $this->pdfImpressao($dados, $comPrecos);
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="' . $nome . '.pdf"')
            ->setBody($arquivo);
    }

    /**
     * "Enviar por e-mail" ao fornecedor (Mais ações): gera o mesmo PDF da impressão e entrega à API
     * (POST /orcamentos_compra/:id/email), que confere a permissão (027.06 / 028.04), junta os anexos escolhidos e envia
     * pela conta de e-mail da empresa.
     * POST purchase/purchase_quotes/email/{id}  { para, cc, mensagem, precos, anexos: [códigos] }
     */
    public function email($id)
    {
        $id = (int) $id;
        $corpo = json_decode((string) $this->request->getBody(), true) ?: [];
        $resposta = $this->curl->request('GET', 'orcamentos_compra/impressao', ['http_errors' => false, 'timeout' => 120, 'query' => ['codigos' => $id]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || empty($dados->data)) {
            $status = in_array($resposta->getStatusCode(), [401, 403, 404, 422], true) ? $resposta->getStatusCode() : 502;
            return $this->response->setStatusCode($status)->setJSON(['message' => $dados->message ?? 'Não foi possível gerar o PDF agora. Tente novamente.']);
        }
        try {
            [$arquivo, $nome] = $this->pdfImpressao($dados, !array_key_exists('precos', $corpo) || !empty($corpo['precos']));
        } catch (\Throwable $e) {
            log_message('error', 'PDF do e-mail da compra {id}: {erro}', ['id' => $id, 'erro' => $e->getMessage()]);
            return $this->response->setStatusCode(500)->setJSON(['message' => 'O PDF não pôde ser gerado; o e-mail não foi enviado.']);
        }
        $envio = $this->curl->request('POST', 'orcamentos_compra/' . $id . '/email', [
            'http_errors' => false,
            'timeout' => 150,
            'json' => [
                'para' => (string) ($corpo['para'] ?? ''), 'cc' => (string) ($corpo['cc'] ?? ''), 'mensagem' => (string) ($corpo['mensagem'] ?? ''),
                'anexos' => array_values(array_filter(array_map('intval', (array) ($corpo['anexos'] ?? [])))),
                'pdf' => ['nome' => $nome, 'conteudo' => base64_encode($arquivo)],
            ],
        ]);
        $retorno = json_decode((string) $envio->getBody(), true) ?: ['message' => 'O servidor não respondeu. Confira nas observações se o e-mail saiu antes de enviar de novo.'];
        return $this->response->setStatusCode($envio->getStatusCode())->setJSON($retorno);
    }

    /** PDF da impressão (dados de GET /orcamentos_compra/impressao). Devolve [conteúdo, nome sem extensão]. */
    private function pdfImpressao($dados, bool $comPrecos): array
    {
        $logos = [];
        foreach ((array) ($dados->logos ?? []) as $filial => $logo) {
            $logos[$filial] = $logo ? Exportacao::logoDataUri($logo->mime ?? '', $logo->base64 ?? '') : null;
        }

        $html = view('purchase/purchase_quotes/impressao_pdf', [
            'orcamentos' => $dados->data,
            'logos'      => $logos,
            'comPrecos'  => $comPrecos,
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
        $canvas->page_text($canvas->get_width() - 92, $canvas->get_height() - 30, 'Página {PAGE_NUM} de {PAGE_COUNT}', $fonte, 6.8, [0.27, 0.27, 0.27]);

        $primeiro = $dados->data[0];
        $nome = count($dados->data) === 1
            ? ($primeiro->tipo === 'pedido' ? 'pedido-de-compra-' : ($comPrecos ? 'orcamento-de-compra-' : 'cotacao-de-compra-')) . $primeiro->codigo
            : 'orcamentos-de-compra-' . date('Ymd-Hi');
        return [$pdf->output(), $nome];
    }

    /** Página simples de erro na aba aberta para o PDF (a mensagem da API pode trazer <br>, <b> e <small>). */
    private function paginaErro(int $status, string $mensagem)
    {
        $mensagem = strip_tags($mensagem, '<br><b><small><ul><li>');
        $html = '<!doctype html><html lang="pt-br"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            . '<title>Impressão do orçamento de compra</title><style>'
            . 'body{font-family:Poppins,Arial,sans-serif;background:#f4f6f8;color:#1f2937;margin:0;padding:16px}'
            . '.caixa{max-width:560px;margin:10vh auto;background:#fff;border-radius:12px;padding:24px;box-shadow:0 2px 10px rgba(0,0,0,.08)}'
            . 'h1{font-size:18px;margin:0 0 12px;color:#375265}p{line-height:1.5;margin:0 0 16px}'
            . 'button{background:#375265;color:#fff;border:0;border-radius:8px;padding:10px 18px;font-size:14px;cursor:pointer}</style></head><body>'
            . '<div class="caixa" role="alert"><h1>' . ($status === 403 ? 'Acesso Negado' : 'Não foi possível imprimir') . '</h1>'
            . '<p>' . $mensagem . '</p><button type="button" onclick="window.close()">Fechar esta aba</button></div></body></html>';
        return $this->response->setStatusCode($status)->setContentType('text/html')->setBody($html);
    }

    /** Filtros e ordem da listagem vindos da URL: [filtros para a API, situações escolhidas]. */
    private function filtrosDaListagem(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        // "EA:aprovado" / "EA:pendente": situação + aprovação (aprovar mantém o orçamento em aberto, como o desktop)
        [$situacao, $aprovacao] = array_pad(explode(':', $g('situacao'), 2), 2, '');
        $situacoes = array_values(array_intersect(explode(',', strtoupper($situacao)), $this->cfg['situacoes']));
        $filtros = [
            'tipo'        => $this->tipo,
            'aprovacao'   => in_array($aprovacao, ['pendente', 'aprovado'], true) ? $aprovacao : '',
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
        if ($f['aprovacao'] !== '') $partes[] = $f['aprovacao'] === 'aprovado' ? 'Aprovados (a finalizar)' : 'Aguardando aprovação';
        if ($f['filial'] !== '') $partes[] = 'Empresa ' . $f['filial'];
        if ($f['data_inicio'] !== '' || $f['data_fim'] !== '') {
            $partes[] = $this->cfg['campo_data'] . ' ' . ($f['data_inicio'] !== '' ? 'de ' . self::data($f['data_inicio']) : '')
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

    /** Script com a data do arquivo na URL: a tela nova (orçamentos/pedidos separados) não fica presa no cache do navegador. */
    private static function versao(string $arquivo): string
    {
        return $arquivo . '?' . @filemtime(FCPATH . ltrim($arquivo, '/'));
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
