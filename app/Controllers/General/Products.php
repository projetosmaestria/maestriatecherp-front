<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Products extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Cadastros > Produtos > 009 - Cadastro
    private const PERMISSAO_CONSULTAR = '009.01';
    private const PERMISSAO_NOVO = '009.02';
    private const PERMISSAO_ALTERAR = '009.03';
    private const PERMISSAO_EXCLUIR = '009.04';
    private const PERMISSAO_RELATORIOS = '009.05';
    private const PERMISSAO_INATIVOS = '009.10';
    private const PERMISSAO_CUSTOS = '009.11';
    // Preços, nível e desconto máximo: 009.17 (aba Custos/Preços do desktop) ou 009.22 (Preços/promoções do produto)
    private const PERMISSAO_PRECOS_GUIA = '009.17';
    private const PERMISSAO_PRECOS = '009.22';
    private const PERMISSAO_CUSTO_COMPOSICAO = '009.24';

    private const ORDENACOES = ['codigo', 'descricao', 'num_fabricante', 'grupo_nome', 'marca_nome', 'unidade', 'preco', 'estoque', 'estoque_total', 'ativo'];

    // Tipo do produto (TIPO): posição na lista do cadastro do desktop (CadProdutos.dfm); o mesmo de utils/produto_tipos.js da API
    public const TIPOS = [
        0 => 'Consumível',
        1 => 'Matéria-prima',
        2 => 'Material de consumo',
        3 => 'Material de montagem',
        4 => 'Material para construção/reforma',
        5 => 'Material para escritório',
        6 => 'Patrimônio',
        7 => 'Produto acabado',
        8 => 'Produto para revenda',
        9 => 'Produto para locação',
        10 => 'Mão de obra',
        11 => 'Máquina/Ferramenta',
    ];
    // Produto novo começa como "Produto para revenda", como no desktop
    public const TIPO_PADRAO = 8;

    // Origem da mercadoria (NF-e)
    public const ORIGENS = [
        '0' => '0 - Nacional',
        '1' => '1 - Estrangeira, importação direta',
        '2' => '2 - Estrangeira, adquirida no mercado interno',
        '3' => '3 - Nacional, conteúdo de importação acima de 40% e até 70%',
        '4' => '4 - Nacional, produzida conforme processos produtivos básicos',
        '5' => '5 - Nacional, conteúdo de importação de até 40%',
        '6' => '6 - Estrangeira, importação direta sem similar nacional (CAMEX)',
        '7' => '7 - Estrangeira, mercado interno sem similar nacional (CAMEX)',
        '8' => '8 - Nacional, conteúdo de importação acima de 70%',
    ];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Produtos",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'tipos' => self::tiposProduto(),
            'origens' => self::ORIGENS,
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Lista completa dos tipos (0 a 11) para filtros e formulário. */
    public static function tiposProduto(): array
    {
        return self::TIPOS;
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/products'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/products') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/products/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        $this->context['ver_inativos'] = has_permission(self::PERMISSAO_INATIVOS);
        return $this->tela('general/products/index');
    }

    // Endereços das telas antigas (menu, favoritos e links de outras telas)
    public function index_simple() {
        return redirect()->to(base_url('general/products'));
    }

    public function index_configurable() {
        return redirect()->to(base_url('general/grades'));
    }

    public function edit_simple($id) {
        return redirect()->to(base_url('general/products/edit/' . $id));
    }

    public function edit_configurable($id) {
        return redirect()->to(base_url('general/grades/edit/' . $id));
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/products/create.js';
        return $this->formulario();
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/products/edit.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/products/view.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    private function formulario() {
        $this->context['ver_custos'] = has_permission(self::PERMISSAO_CUSTOS);
        $this->context['pode_precos'] = has_permission(self::PERMISSAO_PRECOS_GUIA) || has_permission(self::PERMISSAO_PRECOS);
        $this->context['tipo_padrao'] = self::TIPO_PADRAO;
        // Estrutura: custo médio pela composição ("Alterar custo médio através da composição")
        $this->context['pode_custo_composicao'] = has_permission(self::PERMISSAO_CUSTO_COMPOSICAO);
        return $this->tela('general/products/form');
    }

    /**
     * Exporta produtos com os mesmos filtros e ordem da listagem.
     * GET general/products/exportar/{csv|xlsx|pdf}?texto=&ativo=&grupo=&subgrupo=&marca=&categoria=&tipo=&ordem=&direcao=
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

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $ativo = in_array($g('ativo'), ['S', 'N', ''], true) ? $g('ativo') : 'S';
        if (!has_permission(self::PERMISSAO_INATIVOS)) {
            $ativo = 'S';
        }
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunasGrid = preg_match('/^[a-z_,]+$/', $g('colunas')) ? explode(',', $g('colunas')) : [];
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), $colunasGrid, true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        // Unidade em que o estoque sai (a mesma da grid): saída é o padrão
        $unidade = in_array($g('unidade'), ['saida', 'entrada', 'base'], true) ? $g('unidade') : 'saida';
        $filtros = [];
        foreach (['grupo', 'subgrupo', 'marca', 'categoria', 'tipo'] as $campo) {
            if ($g($campo) !== '' && ctype_digit($g($campo))) {
                $filtros[$campo] = $g($campo);
            }
        }

        $resposta = $this->curl->request('GET', 'produto/cadastro', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => [
                'texto' => $g('texto'), 'ativo' => $ativo, 'unidade' => $unidade,
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ] + $filtros + ($g('avancado') !== '' ? ['avancado' => $g('avancado')] : [])
              + (preg_match('/^[a-z_,]+$/', $g('colunas')) ? ['colunas' => $g('colunas')] : []),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de produtos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'produtos-' . date('Ymd-Hi');
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$ativo] ?? 'Ativos e inativos'];
        foreach (['grupo' => 'Grupo', 'subgrupo' => 'Subgrupo', 'marca' => 'Marca', 'categoria' => 'Categoria'] as $campo => $rotulo) {
            if (isset($filtros[$campo])) {
                $nome = trim($g($campo . '_nome'));
                $partes[] = $rotulo . ': ' . ($nome !== '' ? $nome : $filtros[$campo]);
            }
        }
        if (isset($filtros['tipo'])) {
            $partes[] = 'Tipo: ' . (self::tiposProduto()[(int) $filtros['tipo']] ?? $filtros['tipo']);
        }
        $partes[] = 'Estoque na unidade ' . ['saida' => 'de saída', 'entrada' => 'de entrada', 'base' => 'base'][$unidade];
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = implode(' · ', $partes);
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo';
        $numero = fn($v, $casas = 2) => number_format((float) $v, $casas, ',', '.');
        $grupo = fn($r) => trim(($r->grupo_nome ?? '') . (!empty($r->subgrupo_nome) ? ' / ' . $r->subgrupo_nome : ''));

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Código', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Descrição', 'largura' => '33%'],
                ['titulo' => 'Grupo / subgrupo', 'largura' => '20%'],
                ['titulo' => 'Marca', 'largura' => '11%'],
                ['titulo' => 'Unid.', 'largura' => '6%'],
                ['titulo' => 'Preço', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Estoque atual', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '6%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo, $r->descricao, $grupo($r), $r->marca_nome ?? '', $r->unidade ?? '',
                $numero($r->preco ?? 0), $numero($r->estoque ?? 0, 3), $situacao($r),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de produtos', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($formato !== 'pdf' && preg_match('/^[a-z_,]+$/', $g('colunas'))) {
            $linhas = $this->linhasDasColunas(explode(',', $g('colunas')), $dados->data, $colunasTexto);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Produtos', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $tipos = self::tiposProduto();
        $linhas = [['Código', 'Descrição', 'Descrição reduzida', 'Código de barras', 'Referência', 'Tipo', 'Grupo', 'Subgrupo', 'Marca', 'Categoria', 'Unidade', 'Preço (tabela padrão)', 'Estoque atual', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->codigo, $r->descricao, $r->descr_reduz ?? '', $r->num_fabricante ?? '', $r->num_original ?? '',
                $tipos[(int) ($r->tipo ?? 0)] ?? '', $r->grupo_nome ?? '', $r->subgrupo_nome ?? '', $r->marca_nome ?? '',
                $r->categoria_nome ?? '', $r->unidade ?? '', (float) ($r->preco ?? 0), (float) ($r->estoque ?? 0), $situacao($r),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Produtos', $linhas, $descricaoFiltros, ['D', 'E'], 'C2');
    }

    /**
     * Estrutura (composição) de um produto em PDF ou XLSX, com os componentes que têm estrutura própria abertos (item
     * 1, 1.1...), como "Imprimir estrutura" do cadastro do desktop (CadProdutos.pas, btnImprimirComposicaoClick).
     * Custos só com "Visualizar custos" (009.11, a API tira os valores). GET general/products/estrutura/{id}/{pdf|xlsx}
     */
    public function estrutura($id, $formato = 'pdf')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['xlsx', 'pdf'], true) || !ctype_digit((string) $id)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'produto/' . $id . '/estrutura', ['http_errors' => false, 'timeout' => 120, 'query' => ['arvore' => 1]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 404) {
            throw PageNotFoundException::forPageNotFound('Produto não encontrado.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->linhas)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a estrutura do produto agora. Volte e tente novamente.');
        }

        $custos = empty($dados->custos_ocultos);
        $qtd = fn($v) => rtrim(rtrim(number_format((float) $v, 7, ',', '.'), '0'), ',');
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        // Linhas da árvore: [item, nível, linha da API]
        $itens = [];
        $percorrer = function (array $linhas, string $prefixo, int $nivel) use (&$percorrer, &$itens) {
            foreach ($linhas as $i => $l) {
                $item = $prefixo . ($i + 1);
                $itens[] = [$item, $nivel, $l];
                if (!empty($l->filhos)) {
                    $percorrer($l->filhos, $item . '.', $nivel + 1);
                }
            }
        };
        $percorrer($dados->linhas, '', 0);

        $produto = $dados->produto;
        $arquivo = 'estrutura-' . $produto->codigo . '-' . date('Ymd-Hi');
        $titulo = 'Estrutura do produto ' . $produto->codigo . ' - ' . trim($produto->descricao);
        $t = $dados->totais;
        $resumo = count($dados->linhas) . ' componente(s) no 1º nível · quantidade total ' . $qtd($t->quantidade)
            . ($custos ? ' · custo médio total R$ ' . $moeda($t->custo_medio) . ' · último custo total R$ ' . $moeda($t->ult_custo) : ' · custos ocultos (sem a permissão Visualizar custos)')
            . (count($itens) > count($dados->linhas) ? ' · os componentes com estrutura própria aparecem abertos (item 1.1, 1.2...), com a quantidade para uma unidade do produto acima' : '');

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Item', 'largura' => '6%'],
                ['titulo' => 'Código', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Componente', 'largura' => $custos ? '35%' : '51%'],
                ['titulo' => 'Unid.', 'largura' => '6%'],
                ['titulo' => 'Quantidade', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Perda', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Qtde total', 'largura' => '11%', 'classe' => 'num'],
            ];
            if ($custos) {
                $colunas[] = ['titulo' => 'Custo médio', 'largura' => '8%', 'classe' => 'num'];
                $colunas[] = ['titulo' => 'Total', 'largura' => '8%', 'classe' => 'num'];
            }
            $linhas = array_map(function ($x) use ($custos, $qtd, $moeda) {
                [$item, $nivel, $l] = $x;
                $sub = trim(implode(' · ', array_filter([
                    $l->num_fabricante ? 'Cód. barras ' . $l->num_fabricante : '', $l->num_original ? 'Ref. ' . $l->num_original : '',
                    ($l->ativo ?? 'S') === 'N' ? 'Inativo' : '', !empty($l->ciclo) ? 'Estrutura circular' : '',
                ])));
                $linha = [
                    $item, $l->subproduto,
                    ['texto' => str_repeat('   ', $nivel) . ($l->descricao ?? 'Produto não encontrado'), 'sub' => $sub],
                    $l->unidade ?? '', $qtd($l->quantidade),
                    (float) $l->perda ? $qtd($l->perda) . ((float) $l->perda_percentual ? ' (' . $qtd(round($l->perda_percentual, 2)) . '%)' : '') : '',
                    $qtd($nivel ? $l->quantidade_acumulada : $l->quantidade_total),
                ];
                if ($custos) {
                    $linha[] = $moeda($l->custo_medio);
                    $linha[] = $nivel ? '' : $moeda($l->total_custo_medio);
                }
                return $linha;
            }, $itens);
            return (new Exportacao($this->curl))->pdf($arquivo, $titulo, $colunas, $linhas, $resumo, 'landscape');
        }

        $cabecalho = ['Item', 'Nível', 'Código', 'Componente', 'Código de barras', 'Referência', 'Unidade', 'Quantidade', 'Perda', 'Perda (%)', 'Qtde total', 'Qtde para 1 unidade do produto', 'Situação'];
        if ($custos) {
            array_push($cabecalho, 'Custo médio', 'Total custo médio', 'Último custo', 'Total último custo');
        }
        $linhas = [$cabecalho];
        foreach ($itens as [$item, $nivel, $l]) {
            $linha = [
                $item, $nivel + 1, (int) $l->subproduto, $l->descricao ?? '', $l->num_fabricante ?? '', $l->num_original ?? '', $l->unidade ?? '',
                (float) $l->quantidade, (float) $l->perda, round((float) $l->perda_percentual, 4), (float) $l->quantidade_total, (float) $l->quantidade_acumulada,
                ($l->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo',
            ];
            if ($custos) {
                array_push($linha, (float) $l->custo_medio, (float) $l->total_custo_medio, (float) $l->ult_custo, (float) $l->total_ult_custo);
            }
            $linhas[] = $linha;
        }
        return (new Exportacao($this->curl))->xlsx($arquivo, 'Estrutura', $linhas, $titulo . ' · ' . $resumo, [1, 5, 6], 'E2');
    }

    /**
     * Linhas da exportação pelas colunas escolhidas na grid (catálogo em GET /grid_preferencia/produtos).
     * "Produto" sai como Código + Descrição e "Grupo" como Grupo + Subgrupo. Vazio se o catálogo não carregar.
     */
    private function linhasDasColunas(array $chaves, array $registros, ?array &$colunasTexto): array
    {
        $colunasTexto = [];
        $resposta = $this->curl->request('GET', 'grid_preferencia/produtos', ['http_errors' => false]);
        $catalogo = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || empty($catalogo->colunas)) {
            return [];
        }
        $porChave = [];
        foreach ($catalogo->colunas as $c) {
            $porChave[$c->coluna] = $c;
        }

        // Cada coluna: [[cabeçalho, função que extrai o valor, texto?], ...]
        $saida = [];
        foreach ($chaves as $chave) {
            $c = $porChave[$chave] ?? null;
            if (!$c) continue;
            $campo = $c->dado;
            switch ($c->tipo) {
                case 'produto':
                    $saida[] = ['Código', fn($r) => $r->codigo, false];
                    $saida[] = ['Descrição', fn($r) => $r->descricao ?? '', false];
                    break;
                case 'grupo':
                    $saida[] = ['Grupo', fn($r) => $r->grupo_nome ?? '', false];
                    $saida[] = ['Subgrupo', fn($r) => $r->subgrupo_nome ?? '', false];
                    break;
                case 'situacao':
                    $saida[] = [$c->rotulo, fn($r) => ($r->$campo ?? 'S') === 'N' ? 'Inativo' : 'Ativo', false];
                    break;
                case 'sn':
                    $saida[] = [$c->rotulo, fn($r) => ($r->$campo ?? '') === 'S' ? 'Sim' : 'Não', false];
                    break;
                case 'data':
                    $saida[] = [$c->rotulo, fn($r) => !empty($r->$campo) && substr($r->$campo, 0, 4) > '1900' ? date('d/m/Y', strtotime($r->$campo)) : '', false];
                    break;
                case 'moeda':
                case 'quantidade':
                case 'numero':
                    $saida[] = [$c->rotulo, fn($r) => (float) ($r->$campo ?? 0), false];
                    break;
                default:
                    // Códigos (barras, NCM, referência) como texto, para não perder zeros nem virar notação científica
                    $saida[] = [$c->rotulo, fn($r) => (string) ($r->$campo ?? ''), true];
            }
        }
        if (!$saida) return [];

        foreach ($saida as $i => $s) {
            if ($s[2]) $colunasTexto[] = $i + 1;
        }
        $linhas = [array_column($saida, 0)];
        foreach ($registros as $r) {
            $linhas[] = array_map(fn($s) => ($s[1])($r), $saida);
        }
        return $linhas;
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
