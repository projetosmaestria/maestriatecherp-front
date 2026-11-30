<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Movimentação de estoque: painel da posição do estoque (atual e real, pela fórmula de
 * Parâmetros), posição por produto e movimentações do período. Somente consulta.
 * API: GET /movimentacao_estoque/{resumo,produtos,movimentos,opcoes} (api/controllers/compra/movimentacao_estoque.js).
 */
class Stock_movement extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Estoque > 051 - Produtos nos setores
    private const PERMISSAO_CONSULTAR = '051.01';  // Consultar
    private const PERMISSAO_RELATORIOS = '051.02'; // Relatórios (exportar XLSX/CSV/PDF)

    // O Dompdf não comporta milhares de linhas (memória): acima disso, XLSX/CSV ou um período menor
    public const LIMITE_PDF_MOVIMENTOS = 1500;

    // Casas decimais das quantidades exportadas: DECIMAL_PROD_QTDE da empresa (casas_quantidade na resposta da API)
    private static int $casas = 3;

    // mvto_produtos.ENT_SAI (X = registro que não movimentou estoque)
    private const ENT_SAI = ['E' => 'Entradas', 'S' => 'Saídas', 'X' => 'Não movimentou estoque'];
    private const ENT_SAI_MOVIMENTO = ['E' => 'Entrada', 'S' => 'Saída', 'X' => 'Não movimentou estoque'];

    // Unidade em que a posição e as movimentações são exibidas (API: unidade = base | entrada | saida)
    private const UNIDADES = [
        ''        => 'Unidade base (fator 1)',
        'entrada' => 'Unidade padrão de entrada',
        'saida'   => 'Unidade padrão de saída',
    ];

    private const SITUACOES = [
        ''              => 'Com saldo ou movimento',
        'positivo'      => 'Estoque positivo',
        'negativo'      => 'Estoque negativo',
        'zerado'        => 'Estoque zerado',
        'real_negativo' => 'Estoque real negativo',
        'abaixo_minimo' => 'Abaixo do mínimo',
        'movimentados'  => 'Movimentados no período',
        'todos'         => 'Todos os produtos dos setores',
    ];
    private const ORDENACOES = [
        'produtos'   => ['produto', 'descricao', 'estoque_atual', 'estoque_real', 'entradas', 'saidas', 'saldo_inicial', 'valor_estoque', 'ultimo_movimento',
                         'estoque_min', 'saldo_final', 'custo_medio', 'custo_venda'],
        'movimentos' => ['data', 'produto', 'quantidade', 'tipo', 'setor'],
    ];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css',
            '/plugins/chart.js/Chart.min.css',
        ];

        $this->scripts = [
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/chart.js/Chart.min.js',
        ];

        $this->context = [
            'pagetitle' => "Mov. de Estoque",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index() {
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'purchase/home')) {
            return $negado;
        }
        // Seleção múltipla nas grids (caixa na 1ª coluna, com "marcar todos")
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js'
        );
        $this->scripts_m[] = '/dist/js/purchase/stock_movement/index.js';
        $this->context['avisos_produto'] = self::AVISOS_PRODUTO;
        $this->context['situacoes'] = self::SITUACOES;
        $this->context['unidades'] = self::UNIDADES;
        $this->context['limite_pdf'] = self::LIMITE_PDF_MOVIMENTOS;
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/stock_movement/index', $this->context);
    }

    // Avisos do menu "Mais ações" do produto (linha e prévia, general/products/utils/acoes.js): os mesmos códigos de
    // Cadastros > Produtos (general/products/index.php); sem a permissão o item aparece e o clique mostra o aviso
    private const AVISOS_PRODUTO = [
        'alterar' => '009.03', 'clientes' => '009.07', 'fornecedores' => '009.12', 'orcamentos' => '009.45', 'icms' => '009.20',
        'ipi' => '009.30', 'movimentacao' => '009.34', 'duplicar' => ['009.21', '009.02'],
        'estrutura' => '009.08', 'onde_usado' => '009.08', 'troca_componente' => '009.43', 'relatorios' => '009.05',
        'lotes' => '009.23', 'historico' => '009.27', 'obs_inserir' => '009.28', 'obs_excluir' => '009.29',
        'magento2' => '433.68', 'enderecos' => '1039.01',
    ];

    // Tela de colunas configuráveis de cada visão (GET /grid_preferencia/:tela na API)
    private const TELAS_COLUNAS = ['produtos' => 'estoque_posicao', 'movimentos' => 'estoque_movimentos'];

    /**
     * Exporta a posição por produto ou as movimentações, com todos os registros dos filtros e da ordem atuais.
     * GET purchase/stock_movement/exportar/{produtos|movimentos}/{csv|xlsx|pdf}?filial=&setor=&produto=&tipo=&ent_sai=
     *     &data_inicial=&data_final=&texto=&situacao=&unidade=&ordem=&direcao= (+ filial_nome, setor_nome, produto_nome, tipo_nome só para o texto dos filtros)
     *     &avancado= (filtro avançado da grid, JSON; avancado_texto só para o texto dos filtros) &colunas=a,b,c (XLSX/CSV com as colunas e
     *     a ordem da grid do usuário; o PDF mantém o layout do relatório)
     *     &produtos=1,2,3 (vários produtos: "Ver movimentações (n)") &codigos=1,2,3 ("Exportar selecionados": produtos marcados na
     *     posição ou linhas marcadas nas movimentações)
     */
    public function exportar($visao = 'produtos', $formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!isset(self::ORDENACOES[$visao]) || !in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO_RELATORIOS, 'purchase/stock_movement')) {
            return $negado;
        }

        $filtros = $this->filtros();
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunasGrid = $filtros['colunas'] !== '' ? explode(',', $filtros['colunas']) : [];
        $ordem = in_array($this->request->getGet('ordem'), self::ORDENACOES[$visao], true) || in_array($this->request->getGet('ordem'), $colunasGrid, true)
            ? $this->request->getGet('ordem')
            : ($visao === 'produtos' ? 'descricao' : 'data');
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'movimentacao_estoque/' . $visao, [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge(array_filter($filtros, fn($v) => $v !== ''), [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 403) {
            session()->setFlashdata('error_permissao', $dados->message ?? aviso_permissao(self::PERMISSAO_CONSULTAR));
            return redirect()->to(base_url('purchase/stock_movement'));
        }
        // Filtro avançado inválido (ex.: campo de custo sem a permissão 009.11)
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody('Não foi possível aplicar o filtro avançado: ' . ($dados->message ?? 'filtro inválido') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação agora. Volte e tente novamente.');
        }

        if ($visao === 'movimentos' && $formato === 'pdf' && count($dados->data) > self::LIMITE_PDF_MOVIMENTOS) {
            return $this->response->setStatusCode(422)->setBody(
                'O relatório em PDF comporta até ' . number_format(self::LIMITE_PDF_MOVIMENTOS, 0, ',', '.') . ' movimentações e os filtros trazem '
                . number_format(count($dados->data), 0, ',', '.') . '. Reduza o período ou exporte em Excel (XLSX) ou CSV, que trazem todas.'
            );
        }

        // Relatórios grandes (muitas movimentações no período)
        ini_set('memory_limit', '1024M');
        set_time_limit(300);

        if (isset($dados->casas_quantidade) && is_numeric($dados->casas_quantidade)) {
            self::$casas = max(0, min(7, (int) $dados->casas_quantidade));
        }
        $exportacao = new Exportacao($this->curl);
        $descricaoFiltros = $this->descreverFiltros($filtros, $visao);
        $custos = !empty($dados->ver_custos);

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($formato !== 'pdf' && $colunasGrid) {
            $linhas = $this->linhasDasColunas($visao, $colunasGrid, $dados, $custos, $colunasTexto);
            if ($linhas) {
                $arquivo = ($visao === 'produtos' ? 'posicao-estoque-' : 'movimentacoes-estoque-') . date('Ymd-Hi');
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $visao === 'produtos' ? 'Posição do estoque' : 'Movimentações', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        return $visao === 'produtos'
            ? $this->exportarProdutos($exportacao, $formato, $dados, $descricaoFiltros, $custos)
            : $this->exportarMovimentos($exportacao, $formato, $dados, $descricaoFiltros, $custos);
    }

    /**
     * Linhas da exportação pelas colunas escolhidas na grid (catálogo em GET /grid_preferencia/estoque_posicao ou
     * estoque_movimentos). Colunas compostas da tela saem em mais de uma coluna (ex.: Produto = Código + Descrição;
     * Estoque real = cada parte da fórmula + o estoque real). Custos só com a 009.11. Vazio se o catálogo não carregar.
     */
    private function linhasDasColunas(string $visao, array $chaves, $dados, bool $custos, ?array &$colunasTexto): array
    {
        $colunasTexto = [];
        $resposta = $this->curl->request('GET', 'grid_preferencia/' . self::TELAS_COLUNAS[$visao], ['http_errors' => false]);
        $catalogo = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || empty($catalogo->colunas)) {
            return [];
        }
        $porChave = [];
        foreach ($catalogo->colunas as $c) {
            $porChave[$c->coluna] = $c;
        }
        $num = fn($v) => $v === null || $v === '' ? '' : (float) $v;
        $custo = fn($v) => $custos ? $num($v) : '';

        // Cada coluna: [cabeçalho, função que extrai o valor, texto?]
        $saida = [];
        foreach ($chaves as $chave) {
            $c = $porChave[$chave] ?? null;
            if (!$c) continue;
            $campo = $c->dado;
            switch ($c->tipo) {
                case 'produto':
                    $saida[] = [$visao === 'produtos' ? 'Código' : 'Código do produto', fn($r) => $r->produto, false];
                    $saida[] = ['Produto', fn($r) => $r->descricao ?? '', false];
                    break;
                case 'estoque_real':
                    foreach ($dados->formula ?? [] as $parte) {
                        if ($parte->chave === 'estoque_geral') continue;
                        $saida[] = [($parte->sinal < 0 ? '(-) ' : '(+) ') . $parte->nome, fn($r) => self::q($r->componentes->{$parte->chave} ?? 0), false];
                    }
                    $saida[] = [$c->rotulo, fn($r) => self::q($r->$campo ?? 0), false];
                    break;
                case 'data_hora':
                    $saida[] = ['Data', fn($r) => self::data($r->data ?? ''), false];
                    $saida[] = ['Hora', fn($r) => $r->hora ?? '', false];
                    break;
                case 'tipo_movimento':
                    $saida[] = ['Tipo', fn($r) => $r->tipo_nome ?? '', false];
                    $saida[] = ['Entrada/saída', fn($r) => self::ENT_SAI_MOVIMENTO[$r->ent_sai ?? ''] ?? '', false];
                    break;
                case 'documento':
                    $saida[] = ['Documento', fn($r) => $r->documento->texto ?? '', true];
                    break;
                case 'setor':
                    $saida[] = ['Setor', fn($r) => $r->setor_nome ?? '', false];
                    $saida[] = ['Empresa', fn($r) => $r->filial ?? '', false];
                    break;
                case 'quantidade_movimento':
                    $saida[] = ['Quantidade', fn($r) => self::q($r->quantidade ?? 0), false];
                    $saida[] = ['Unidade', fn($r) => $r->unidade ?? '', false];
                    break;
                case 'lotes':
                    $saida[] = [$c->rotulo, fn($r) => self::lotes($r), true];
                    break;
                case 'custo_nota':
                    $saida[] = [$c->rotulo, fn($r) => ($r->tipo ?? '') === 'F' ? $custo($r->$campo ?? null) : '', false];
                    break;
                case 'custo':
                    $saida[] = [$c->rotulo, fn($r) => $custo($r->$campo ?? null), false];
                    break;
                case 'situacao':
                    $saida[] = [$c->rotulo, fn($r) => ($r->$campo ?? 'S') === 'N' ? 'Inativo' : 'Ativo', false];
                    break;
                case 'sn':
                    $saida[] = [$c->rotulo, fn($r) => ($r->$campo ?? '') === 'S' ? 'Sim' : 'Não', false];
                    break;
                case 'data':
                    $saida[] = [$c->rotulo, fn($r) => self::data($r->$campo ?? ''), false];
                    break;
                case 'quantidade':
                    $saida[] = [$c->rotulo, fn($r) => ($r->$campo ?? null) === null || $r->$campo === '' ? '' : self::q($r->$campo), false];
                    break;
                case 'numero':
                case 'moeda':
                    $saida[] = [$c->rotulo, fn($r) => $num($r->$campo ?? null), false];
                    break;
                default:
                    // Códigos (barras, NCM, identificações) como texto, para não perder zeros nem virar notação científica
                    $saida[] = [$c->rotulo, fn($r) => (string) ($r->$campo ?? ''), true];
            }
        }
        if (!$saida) return [];

        foreach ($saida as $i => $s) {
            if ($s[2]) $colunasTexto[] = $i + 1;
        }
        $linhas = [array_column($saida, 0)];
        foreach ($dados->data as $r) {
            $linhas[] = array_map(fn($s) => ($s[1])($r), $saida);
        }
        return $linhas;
    }

    private function exportarProdutos(Exportacao $exportacao, string $formato, $dados, string $descricaoFiltros, bool $custos)
    {
        $arquivo = 'posicao-estoque-' . date('Ymd-Hi');

        if ($formato === 'pdf') {
            // Paisagem: com os custos a coluna do produto cede espaço para Custo, Custo de venda e Valor
            $num = $custos ? '7%' : '8%';
            $colunas = [
                ['titulo' => 'Produto', 'largura' => $custos ? '22%' : '32%'],
                ['titulo' => 'Estoque mín.', 'largura' => $num, 'classe' => 'num'],
                ['titulo' => 'Saldo inicial', 'largura' => $num, 'classe' => 'num'],
                ['titulo' => 'Entradas', 'largura' => $num, 'classe' => 'num'],
                ['titulo' => 'Saídas', 'largura' => $num, 'classe' => 'num'],
                ['titulo' => 'Saldo atual', 'largura' => $num, 'classe' => 'num'],
                ['titulo' => 'Estoque atual', 'largura' => $num, 'classe' => 'num'],
                ['titulo' => 'Estoque real', 'largura' => $num, 'classe' => 'num'],
                ['titulo' => 'Dt. Últ. Movimento', 'largura' => '8%'],
            ];
            if ($custos) {
                array_push($colunas,
                    ['titulo' => 'Custo', 'largura' => '7%', 'classe' => 'num'],
                    ['titulo' => 'Custo de venda', 'largura' => '7%', 'classe' => 'num'],
                    ['titulo' => 'Valor (custo médio)', 'largura' => '7%', 'classe' => 'num']);
            }
            $linhas = array_map(function ($p) use ($custos) {
                $linha = [
                    ['texto' => $p->produto . ' - ' . $p->descricao, 'sub' => implode(' · ', array_filter(array_merge(self::identificacoes($p), [$p->grupo_nome, $p->unidade])))],
                    (float) ($p->estoque_min ?? 0) > 0 ? self::qtd($p->estoque_min) : '—',
                    self::qtd($p->saldo_inicial),
                    self::qtd($p->entradas),
                    self::qtd($p->saidas),
                    self::qtd($p->saldo_final),
                    self::qtd($p->estoque_atual),
                    self::qtd($p->estoque_real),
                    self::data($p->ultimo_movimento),
                ];
                if ($custos) {
                    array_push($linha,
                        self::moeda($p->custo_medio ?? 0),
                        isset($p->custo_venda) ? self::moeda($p->custo_venda) : '—',
                        self::moeda($p->valor_estoque ?? 0));
                }
                return $linha;
            }, $dados->data);
            return $exportacao->pdf($arquivo, 'Posição do estoque', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        $componentes = $dados->formula ?? [];
        $cabecalho = ['Código', 'Produto', 'Código de barras', 'Identificação 1', 'Identificação 2', 'Grupo', 'Unidade', 'Situação', 'Estoque mínimo', 'Saldo inicial', 'Entradas', 'Saídas', 'Saldo atual', 'Movimentos', 'Dt. Últ. Movimento', 'Estoque atual'];
        foreach ($componentes as $c) {
            if ($c->chave !== 'estoque_geral') {
                $cabecalho[] = ($c->sinal < 0 ? '(-) ' : '(+) ') . $c->nome;
            }
        }
        $cabecalho[] = 'Estoque real';
        if ($custos) {
            array_push($cabecalho, 'Custo médio', 'Custo de venda', 'Valor do estoque');
        }

        $linhas = [$cabecalho];
        foreach ($dados->data as $p) {
            $linha = [
                $p->produto, $p->descricao, $p->codigo_barras ?? '', $p->referencia, $p->outro_cod ?? '', $p->grupo_nome, $p->unidade, ($p->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo',
                self::q($p->estoque_min), self::q($p->saldo_inicial), self::q($p->entradas), self::q($p->saidas), self::q($p->saldo_final), (int) $p->movimentos,
                self::data($p->ultimo_movimento), self::q($p->estoque_atual),
            ];
            foreach ($componentes as $c) {
                if ($c->chave !== 'estoque_geral') {
                    $linha[] = self::q($p->componentes->{$c->chave} ?? 0);
                }
            }
            $linha[] = self::q($p->estoque_real);
            if ($custos) {
                array_push($linha, (float) ($p->custo_medio ?? 0), isset($p->custo_venda) ? (float) $p->custo_venda : '', (float) ($p->valor_estoque ?? 0));
            }
            $linhas[] = $linha;
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Posição do estoque', $linhas, $descricaoFiltros, [3, 4, 5], 'C2');
    }

    private function exportarMovimentos(Exportacao $exportacao, string $formato, $dados, string $descricaoFiltros, bool $custos)
    {
        $arquivo = 'movimentacoes-estoque-' . date('Ymd-Hi');

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Data', 'largura' => '9%'],
                ['titulo' => 'Tipo', 'largura' => '14%'],
                ['titulo' => 'Produto', 'largura' => '27%'],
                ['titulo' => 'Documento', 'largura' => '22%'],
                ['titulo' => 'Setor', 'largura' => '13%'],
                ['titulo' => 'Entrada', 'largura' => '7.5%', 'classe' => 'num'],
                ['titulo' => 'Saída', 'largura' => '7.5%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($m) => [
                ['texto' => self::data($m->data), 'sub' => $m->hora],
                ['texto' => $m->tipo_nome, 'sub' => $m->ent_sai === 'X' ? 'Não movimentou estoque' : ''],
                ['texto' => $m->produto . ' - ' . $m->descricao, 'sub' => implode(' · ', array_filter(array_merge(self::identificacoes($m), [$m->unidade, self::lotes($m) !== '' ? 'Lotes: ' . self::lotes($m) : ''])))],
                ['texto' => $m->documento->texto ?? '', 'sub' => $m->participante],
                $m->setor_nome,
                $m->ent_sai === 'E' ? self::qtd($m->quantidade) : '',
                $m->ent_sai === 'S' ? self::qtd($m->quantidade) : '',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Movimentações de estoque', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Quantidade na unidade escolhida na tela (base por padrão) e a do documento (unidade e fator do item)
        $cabecalho = ['Data', 'Hora', 'Tipo', 'Entrada/saída', 'Código do produto', 'Produto', 'Código de barras', 'Identificação 1', 'Identificação 2', 'Quantidade', 'Unidade',
            'Quantidade no documento', 'Unidade do documento', 'Fator da unidade do documento', 'Setor', 'Empresa', 'Documento', 'Cliente/fornecedor/setores', 'CFOP', 'Lotes/séries'];
        if ($custos) {
            array_push($cabecalho, 'Valor total', 'Custo médio');
        }
        $linhas = [$cabecalho];
        foreach ($dados->data as $m) {
            $linha = [
                self::data($m->data), $m->hora, $m->tipo_nome, self::ENT_SAI_MOVIMENTO[$m->ent_sai] ?? $m->ent_sai, $m->produto, $m->descricao, $m->codigo_barras ?? '', $m->referencia, $m->outro_cod ?? '',
                self::q($m->quantidade), $m->unidade, self::q($m->quantidade_mov), $m->unidade_mov, (float) ($m->fator_qtde ?? 1), $m->setor_nome, $m->filial,
                $m->documento->texto ?? '', $m->participante, $m->cfop, self::lotes($m),
            ];
            if ($custos) {
                array_push($linha, (float) ($m->total ?? 0), (float) ($m->custo_medio ?? 0));
            }
            $linhas[] = $linha;
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Movimentações', $linhas, $descricaoFiltros, [7, 8, 9, 19, 20], 'A2');
    }

    private function filtros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        $numero = fn($nome) => ctype_digit($g($nome)) ? $g($nome) : '';
        // Lista de códigos "1,2,3" (só números, sem repetidos; até 5.000, o limite da API)
        $lista = fn($nome) => implode(',', array_slice(array_values(array_unique(array_filter(explode(',', $g($nome)), fn($c) => ctype_digit(trim($c)) && strlen(trim($c)) <= 10))), 0, 5000));
        return [
            'filial'       => $numero('filial'),
            'setor'        => $numero('setor'),
            'produto'      => $numero('produto'),
            'produtos'     => $lista('produtos'),
            'codigos'      => $lista('codigos'),
            'tipo'         => preg_match('/^[A-Z]{1,6}$/', $g('tipo')) ? $g('tipo') : '',
            'ent_sai'      => in_array($g('ent_sai'), ['E', 'S', 'X'], true) ? $g('ent_sai') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final'   => $data('data_final'),
            'texto'        => mb_substr($g('texto'), 0, 100),
            'situacao'     => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            'ativo'        => in_array($g('ativo'), ['S', 'N'], true) ? $g('ativo') : '',
            'unidade'      => array_key_exists($g('unidade'), self::UNIDADES) ? $g('unidade') : '',
            'lote'         => mb_substr($g('lote'), 0, 50),
            // Filtro avançado (JSON validado pela API pelo catálogo da tela) e colunas escolhidas na grid
            'avancado'     => mb_substr($g('avancado'), 0, 20000),
            'colunas'      => preg_match('/^[a-z_,]{1,800}$/', $g('colunas')) ? $g('colunas') : '',
        ];
    }

    private function descreverFiltros(array $f, string $visao): string
    {
        $nome = fn($campo) => mb_substr(trim((string) $this->request->getGet($campo)), 0, 120);
        $periodo = trim(self::data($f['data_inicial']) . ' a ' . self::data($f['data_final']), ' a');
        $partes = ['Período ' . ($periodo ?: 'mês atual')];
        $partes[] = $f['filial'] !== '' ? ($nome('filial_nome') ?: 'Empresa ' . $f['filial']) : 'Todas as empresas';
        $partes[] = $f['setor'] !== '' ? ($nome('setor_nome') ?: 'Setor ' . $f['setor']) : 'Todos os setores';
        if ($f['produto'] !== '') $partes[] = $nome('produto_nome') ?: 'Produto ' . $f['produto'];
        if ($f['produtos'] !== '') $partes[] = $nome('produto_nome') ?: 'Produtos ' . $f['produtos'];
        if ($f['codigos'] !== '') {
            $qtd = count(explode(',', $f['codigos']));
            $partes[] = 'Somente ' . ($qtd === 1 ? ($visao === 'produtos' ? 'o produto selecionado' : 'a movimentação selecionada') : ($visao === 'produtos' ? 'os ' : 'as ') . $qtd . ($visao === 'produtos' ? ' produtos selecionados' : ' movimentações selecionadas'));
        }
        if ($f['tipo'] !== '') $partes[] = $nome('tipo_nome') ?: 'Tipo ' . $f['tipo'];
        if ($f['ent_sai'] !== '') $partes[] = self::ENT_SAI[$f['ent_sai']];
        if ($visao === 'produtos') {
            $partes[] = self::SITUACOES[$f['situacao']];
            $partes[] = ['S' => 'Produtos ativos', 'N' => 'Produtos inativos'][$f['ativo']] ?? 'Produtos ativos e inativos';
        }
        if ($f['texto'] !== '') $partes[] = 'Busca "' . $f['texto'] . '"';
        if ($visao === 'movimentos' && $f['lote'] !== '') $partes[] = 'Lote/série "' . $f['lote'] . '"';
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($nome('avancado_texto') !== '' ? mb_substr(trim((string) $this->request->getGet('avancado_texto')), 0, 400) : 'sim', 0, 400, '…');
        $partes[] = 'Quantidades na ' . mb_strtolower(self::UNIDADES[$f['unidade']]) . ' de cada produto';
        return implode(' · ', $partes);
    }

    /** Lotes/séries do movimento ("Lote A1 (6), Série S2 (1)"), na unidade do documento. */
    private static function lotes($m): string
    {
        return implode(', ', array_map(function ($l) {
            $nome = implode(' / ', array_filter([!empty($l->lote) ? 'Lote ' . $l->lote : '', !empty($l->serie) ? 'Série ' . $l->serie : ''])) ?: 'Lote ' . ($l->lote_serie ?? '');
            return $nome . ' (' . self::qtd($l->quantidade ?? 0) . ')' . (!empty($l->validade) ? ' val. ' . self::data($l->validade) : '');
        }, (array) ($m->lotes ?? [])));
    }

    /** Código de barras, Identificação 1 e Identificação 2 abreviados (mesmo texto da grid). */
    private static function identificacoes($p): array
    {
        return array_values(array_filter([
            !empty($p->codigo_barras) ? 'C. barras ' . $p->codigo_barras : '',
            !empty($p->referencia) ? 'Ident. 1 ' . $p->referencia : '',
            !empty($p->outro_cod) ? 'Ident. 2 ' . $p->outro_cod : '',
        ]));
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime(substr($data, 0, 10))) : '';
    }

    /** Quantidade no relatório: até as casas do parâmetro da empresa (DECIMAL_PROD_QTDE), só as necessárias. */
    private static function qtd($valor): string
    {
        $texto = number_format(self::q($valor), self::$casas, ',', '.');
        return self::$casas > 0 ? rtrim(rtrim($texto, '0'), ',') : $texto;
    }

    /** Quantidade arredondada nas casas do parâmetro da empresa (planilha e CSV). */
    private static function q($valor): float
    {
        return round((float) $valor, self::$casas);
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }
}
