<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Estoque > Relatório de produtos (desktop _Shared/RelProdutos.pas, TRel_Produtos, permissão 009.05).
 * Cadastro dos produtos com os campos escolhidos (os 26 do desktop), estoque atual nos setores liberados, agrupamento e
 * as seções "Exibir" (estoque por setor, composição, serviços, associados, clientes e fornecedores do período).
 * A consulta é da API (/relatorio_produtos); esta tela tem filtros, a grid e a exportação em PDF (agrupado, com as
 * seções abaixo de cada produto), Excel (uma aba por seção) e CSV (só os campos).
 */
class Products_report extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Cadastros > Produtos > 009 - Cadastro > Relatórios
    private const PERMISSAO = '009.05';

    // Parâmetros repassados à API na exportação (a API valida cada um)
    private const PARAMETROS = [
        'texto', 'situacao', 'agrupar', 'ordem', 'codigo_de', 'codigo_ate', 'grupo', 'subgrupo', 'marca', 'categoria', 'fornecedor', 'ncm',
        'setores', 'local', 'tipos', 'indexado', 'site', 'fotos', 'observacoes', 'data', 'data_de', 'data_ate', 'lancamento', 'lancamento_de',
        'lancamento_ate', 'promocao', 'canal', 'nao_integrados', 'exibir_setores', 'exibir_composicao', 'exibir_servicos', 'exibir_associados',
        'exibir_clientes', 'clientes_de', 'clientes_ate', 'exibir_fornecedores', 'fornecedores_de', 'fornecedores_ate',
    ];
    private const SECOES = ['setores', 'composicao', 'servicos', 'associados', 'clientes', 'fornecedores'];
    private const CAMPOS_NUMERICOS = ['codigo', 'estoque', 'custo_medio', 'ult_custo', 'garantia', 'peso', 'estoque_min'];
    private const CAMPOS_PADRAO = ['codigo', 'descricao', 'unidade', 'estoque'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Relatório de produtos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/products_report') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/purchase/products_report/index.js';
        return $this->tela('purchase/products_report/index');
    }

    /**
     * Exporta todos os produtos dos filtros, na ordem e no agrupamento escolhidos.
     * GET purchase/products_report/exportar/{csv|xlsx|pdf}?(filtros da API)&campos=codigo,unidade (+ *_nome para descrever os filtros)
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }

        $filtros = $this->filtrosDaListagem();
        $opcoes = $this->opcoes();
        $dados = $this->listar($filtros);
        if (!isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody($dados->message ?? 'Não foi possível montar o relatório de produtos para exportar agora. Volte e tente novamente.');
        }

        $campos = $this->camposEscolhidos($opcoes);
        $secoes = array_values(array_filter(self::SECOES, fn($s) => ($filtros['exibir_' . $s] ?? '') === 'S'));
        $agrupar = ($filtros['agrupar'] ?? '') !== '' && ($filtros['agrupar'] ?? '') !== 'nenhum';
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'relatorio-de-produtos-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $opcoes, $dados->contexto ?? null);

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $campos, $secoes, $agrupar, $descricao, $opcoes);
        }
        $principal = $this->planilhaPrincipal($dados, $campos, in_array('setores', $secoes, true), $agrupar ? $this->nomeAgrupamento($filtros['agrupar'], $opcoes) : '');
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $principal['linhas']);
        }
        $abas = ['Produtos' => ['linhas' => $principal['linhas'], 'texto' => $principal['texto'], 'congelar' => $principal['congelar']]];
        foreach ($this->planilhasDasSecoes($dados, $secoes) as $nome => $linhas) {
            $abas[$nome] = ['linhas' => $linhas, 'texto' => [1], 'congelar' => 'C2'];
        }
        return $exportacao->xlsxAbas($arquivo, 'Relatório de produtos', $abas, $descricao);
    }

    /* ---------------------------------------------------------------- campos */

    /** Campos escolhidos (na ordem do desktop; a descrição sempre), entre os que o usuário pode ver. */
    private function camposEscolhidos($opcoes): array
    {
        $pedidos = array_filter(explode(',', (string) $this->request->getGet('campos')));
        if (!$pedidos) $pedidos = self::CAMPOS_PADRAO;
        $pedidos[] = 'descricao';
        $campos = [];
        foreach ($opcoes->campos ?? [] as $c) {
            if (in_array($c->chave, $pedidos, true)) $campos[$c->chave] = (string) $c->rotulo;
        }
        return $campos ?: ['codigo' => 'Código', 'descricao' => 'Descrição'];
    }

    /** Valor de um campo para planilha (números como número) ou para o PDF (`$texto`: tudo formatado). */
    private function valor(string $chave, $o, bool $texto = false)
    {
        $codigoNome = fn($codigo, $nome) => $codigo ? $codigo . ($nome ? ' - ' . $nome : '') : '';
        $simNao = fn($v) => $v ? 'Sim' : 'Não';
        switch ($chave) {
            case 'codigo': return $texto ? (string) $o->codigo : (int) $o->codigo;
            case 'indexado': case 'lote_serie': case 'ativo': return $simNao(!empty($o->$chave));
            case 'estoque': case 'estoque_min': return $texto ? self::quantidade($o->$chave) : (float) $o->$chave;
            case 'custo_medio': case 'ult_custo': return $texto ? self::dinheiro($o->$chave ?? 0) : (float) ($o->$chave ?? 0);
            case 'peso': return $texto ? ((float) $o->peso ? self::quantidade($o->peso) : '') : (float) $o->peso;
            case 'garantia': return $texto ? ((int) $o->garantia ? (string) $o->garantia : '') : (int) $o->garantia;
            case 'ult_fornecedor': return $codigoNome((int) $o->ult_fornecedor, $o->ult_fornecedor_nome ?? '');
            case 'ult_compra': return self::data($o->ult_compra ?? null);
            case 'grupo': return $codigoNome((int) $o->grupo, $o->grupo_nome ?? '');
            case 'subgrupo': return (int) $o->subgrupo ? ((string) ($o->subgrupo_nome ?? '') ?: (string) $o->subgrupo) : '';
            case 'marca': return $codigoNome((int) $o->marca, $o->marca_nome ?? '');
            case 'class_fiscal': return self::ncm($o);
            default: return (string) ($o->$chave ?? '');
        }
    }

    /**
     * Aba principal: um produto por linha com os campos escolhidos (com agrupamento, o grupo na primeira coluna); com
     * "Estoque por setor", uma linha por setor repetindo o produto (como o "Separar estoque por setor" do desktop).
     */
    private function planilhaPrincipal($dados, array $campos, bool $porSetor, string $rotuloGrupo): array
    {
        $cab = array_values($campos);
        if ($rotuloGrupo !== '') array_unshift($cab, $rotuloGrupo);
        if ($porSetor) array_push($cab, 'Setor', 'Estoque no setor', 'Local no setor');
        $nomesGrupo = [];
        foreach ($dados->subtotais ?? [] as $g) $nomesGrupo[(int) $g->chave] = $g->nome;

        $linhas = [$cab];
        foreach ($dados->data as $o) {
            $linha = [];
            if ($rotuloGrupo !== '') $linha[] = $this->nomeDoGrupo($o, $nomesGrupo);
            foreach (array_keys($campos) as $chave) $linha[] = $this->valor($chave, $o);
            if (!$porSetor) {
                $linhas[] = $linha;
                continue;
            }
            if (empty($o->setores)) {
                $linhas[] = array_merge($linha, ['', '', '']);
                continue;
            }
            foreach ($o->setores as $s) {
                $linhas[] = array_merge($linha, [$s->setor . ' - ' . $s->setor_nome, (float) $s->estoque, $s->local ?? '']);
            }
        }
        // Colunas de texto (1-based): as que não são numéricas, para códigos e NCM não virarem número no Excel
        $texto = [];
        $deslocamento = $rotuloGrupo !== '' ? 2 : 1;
        foreach (array_keys($campos) as $i => $chave) {
            if (!in_array($chave, self::CAMPOS_NUMERICOS, true)) $texto[] = $i + $deslocamento;
        }
        if ($rotuloGrupo !== '') $texto[] = 1;
        if ($porSetor) array_push($texto, count($campos) + $deslocamento, count($campos) + $deslocamento + 2);
        return ['linhas' => $linhas, 'texto' => $texto, 'congelar' => $rotuloGrupo !== '' ? 'C2' : 'B2'];
    }

    /** Uma aba por seção pedida, com o produto nas duas primeiras colunas. */
    private function planilhasDasSecoes($dados, array $secoes): array
    {
        $definicoes = [
            'composicao' => ['Composição', ['Subproduto', 'Referência', 'Descrição do subproduto', 'Unidade', 'Quantidade'],
                fn($x) => [(int) $x->codigo, $x->id1 ?? '', $x->descricao ?? '', $x->unidade ?? '', (float) $x->quantidade]],
            'servicos' => ['Serviços', ['Serviço', 'Descrição do serviço', 'Quantidade'],
                fn($x) => [(int) $x->codigo, $x->descricao ?? '', (float) $x->quantidade]],
            'associados' => ['Associados', ['Associado', 'Descrição do associado', 'Quantidade'],
                fn($x) => [(int) $x->codigo, $x->descricao ?? '', (float) $x->quantidade]],
            'clientes' => ['Clientes', ['Cliente', 'Nome', 'Quantidade', 'Valor unitário médio', 'Total (c/ desconto)', 'Última venda', 'Série-nota'],
                fn($x) => [(int) $x->codigo, $x->nome ?? '', (float) $x->quantidade, (float) $x->unitario, (float) $x->total, self::data($x->ultima_venda ?? null), ($x->serie ?? '') . '-' . (int) $x->nota]],
            'fornecedores' => ['Fornecedores', ['Fornecedor', 'Razão social', 'Telefone', 'Fax', 'Compras no período', 'Último valor unitário', 'Última compra'],
                fn($x) => [(int) $x->codigo, $x->nome ?? '', $x->telefone ?? '', $x->fax ?? '', (int) $x->compras, (float) $x->ultimo_valor, self::data($x->ultima_compra ?? null)]],
        ];
        $abas = [];
        foreach ($secoes as $secao) {
            if (!isset($definicoes[$secao])) continue; // estoque por setor já vai na aba principal
            [$nome, $cab, $linha] = $definicoes[$secao];
            $linhas = [array_merge(['Produto', 'Descrição do produto'], $cab)];
            foreach ($dados->data as $o) {
                foreach ($o->$secao ?? [] as $x) $linhas[] = array_merge([(int) $o->codigo, $o->descricao ?? ''], $linha($x));
            }
            $abas[$nome] = $linhas;
        }
        return $abas;
    }

    /* ---------------------------------------------------------------- PDF */

    /**
     * PDF: com agrupamento, um título por grupo com a quantidade de produtos; as seções pedidas em linhas abaixo de cada
     * produto (como o modo texto do desktop). Tabelas em blocos de 50 linhas e sem aninhar (dompdf).
     */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, array $campos, array $secoes, bool $agrupar, string $descricao, $opcoes)
    {
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $numericos = array_flip(self::CAMPOS_NUMERICOS);
        $cab = '<tr>' . implode('', array_map(fn($chave, $rotulo) => '<th' . (isset($numericos[$chave]) ? ' class="num"' : '') . '>' . $e($rotulo) . '</th>',
            array_keys($campos), $campos)) . '</tr>';
        $colunas = count($campos);

        $grupos = [];
        foreach ($dados->data as $o) {
            $chave = $agrupar && isset($o->agrupamento) ? (int) $o->agrupamento->chave : 0;
            $grupos[$chave][] = $o;
        }
        $subtotais = [];
        foreach ($dados->subtotais ?? [] as $g) $subtotais[(int) $g->chave] = $g;
        $rotuloGrupo = $agrupar ? $this->nomeAgrupamento($this->request->getGet('agrupar'), $opcoes) : '';

        $corpo = '';
        foreach ($grupos as $chave => $itens) {
            if ($agrupar) {
                $g = $subtotais[$chave] ?? null;
                $nome = $g ? ($chave ? $chave . ' - ' . $g->nome : $g->nome) : (string) $chave;
                $qtd = $g ? (int) $g->produtos : count($itens);
                $corpo .= '<h3 class="grupo">' . $e($rotuloGrupo) . ': ' . $e($nome) . ' <small>(' . $qtd . ' ' . ($qtd === 1 ? 'produto' : 'produtos') . ')</small></h3>';
            }
            $linhasHtml = [];
            foreach ($itens as $o) {
                $celulas = '';
                foreach (array_keys($campos) as $c) {
                    $celulas .= '<td' . (isset($numericos[$c]) ? ' class="num"' : '') . '>' . $e($this->valor($c, $o, true))
                        . ($c === 'descricao' && empty($o->ativo) ? ' <small>(inativo)</small>' : '') . '</td>';
                }
                $linhasHtml[] = '<tr>' . $celulas . '</tr>';
                foreach ($this->linhasDasSecoesPdf($o, $secoes, $e) as $texto) {
                    $linhasHtml[] = '<tr class="secao"><td colspan="' . $colunas . '">' . $texto . '</td></tr>';
                }
            }
            foreach (array_chunk($linhasHtml, 50) as $bloco) {
                $corpo .= '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . implode('', $bloco) . '</tbody></table>';
            }
        }
        $total = (int) ($dados->total ?? count($dados->data));
        $corpo .= '<p class="num"><b>Total de produtos: ' . number_format($total, 0, ',', '.') . '</b></p>';
        $corpo .= '<p><small>Estoque atual na unidade base, somado nos setores do relatório.'
            . (in_array('clientes', $secoes, true) || in_array('fornecedores', $secoes, true) ? ' Clientes e fornecedores: quantidades e valores unitários na unidade base.' : '') . '</small></p>';
        $estilos = '.grupo{font-size:11px;margin:10px 0 4px;color:#1e1d3f}.grupo small{color:#6b7280;font-weight:normal}'
            . '.tabela{width:100%;border-collapse:collapse;font-size:8.5px}.tabela th{background:#eef2f6;text-align:left;padding:3px}'
            . '.tabela td{border-bottom:1px solid #e5e7eb;padding:3px;vertical-align:top}.num{text-align:right}.tabela th.num{text-align:right}'
            . '.tabela small{color:#6b7280}.tabela tr.secao td{color:#475569;font-size:8px;border-bottom:1px dotted #e5e7eb;padding-left:14px}'
            . '.tabela tr.secao b{color:#1e1d3f}';
        return $exportacao->pdf($arquivo, 'Relatório de produtos', [], [], $descricao, $colunas > 6 || $secoes ? 'landscape' : 'portrait',
            ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($dados->data)]);
    }

    /** Textos das seções de um produto no PDF (uma linha por seção, itens separados por ponto e vírgula; seção vazia sem aviso não sai). */
    private function linhasDasSecoesPdf($o, array $secoes, callable $e): array
    {
        $q = fn($v) => self::quantidade($v);
        $un = $e($o->unidade ?? '');
        $formatos = [
            'setores' => ['Estoque por setor', 'Sem registro nos setores', fn($s) => $e($s->setor_nome) . ': ' . $q($s->estoque) . ' ' . $un . (($s->local ?? '') !== '' ? ' (local ' . $e($s->local) . ')' : '')],
            'composicao' => ['Composição', '', fn($x) => $x->codigo . ' - ' . $e($x->descricao) . ': ' . $q($x->quantidade) . ' ' . $e($x->unidade)],
            'servicos' => ['Serviços', '', fn($x) => $x->codigo . ' - ' . $e($x->descricao) . ': ' . $q($x->quantidade)],
            'associados' => ['Associados', '', fn($x) => $x->codigo . ' - ' . $e($x->descricao) . ': ' . $q($x->quantidade)],
            'clientes' => ['Clientes', 'Nenhuma venda no período', fn($x) => $x->codigo . ' - ' . $e($x->nome) . ': ' . $q($x->quantidade) . ' ' . $un . ' · ' . self::dinheiro($x->total)
                . ' · última ' . self::data($x->ultima_venda ?? null) . ' (' . $e($x->serie) . '-' . (int) $x->nota . ')'],
            'fornecedores' => ['Fornecedores', 'Nenhuma compra no período', fn($x) => $x->codigo . ' - ' . $e($x->nome) . (($x->telefone ?? '') !== '' ? ' · ' . $e($x->telefone) : '')
                . ': último ' . self::dinheiro($x->ultimo_valor) . ' em ' . self::data($x->ultima_compra ?? null)],
        ];
        $linhas = [];
        foreach ($secoes as $secao) {
            [$titulo, $vazio, $item] = $formatos[$secao];
            $itens = $o->$secao ?? [];
            if (!$itens && $vazio === '') continue; // composição, serviços e associados vazios não aparecem (como o desktop)
            $texto = $itens ? implode('; ', array_map($item, $itens)) : '<i>' . $vazio . '</i>';
            if ($secao === 'clientes' && $itens) {
                $soma = array_sum(array_map(fn($x) => (float) $x->total, $itens));
                $texto .= ' — total ' . self::dinheiro($soma);
            }
            $linhas[] = '<b>' . $titulo . ':</b> ' . $texto;
        }
        return $linhas;
    }

    /* ---------------------------------------------------------------- API e filtros */

    private function filtrosDaListagem(): array
    {
        $filtros = [];
        foreach (self::PARAMETROS as $nome) {
            $valor = mb_substr(trim((string) $this->request->getGet($nome)), 0, 200);
            if ($valor !== '') $filtros[$nome] = $valor;
        }
        return $filtros;
    }

    private function listar(array $filtros)
    {
        $resposta = $this->curl->request('GET', 'relatorio_produtos/', [
            'http_errors' => false,
            'timeout' => 600,
            'query' => array_merge($filtros, ['offset' => 0, 'limit' => -1]),
        ]);
        $corpo = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 ? $corpo : (object) ['message' => $corpo->message ?? null];
    }

    /** Campos, agrupamentos e rótulos da tela (para os nomes das colunas). */
    private function opcoes()
    {
        $resposta = $this->curl->request('GET', 'relatorio_produtos/opcoes', ['http_errors' => false, 'timeout' => 60]);
        $corpo = $resposta->getStatusCode() === 200 ? json_decode((string) $resposta->getBody()) : null;
        return $corpo ?: (object) ['campos' => [], 'agrupamentos' => []];
    }

    private function nomeAgrupamento($chave, $opcoes): string
    {
        foreach ($opcoes->agrupamentos ?? [] as $a) {
            if ($a->valor === $chave) return (string) $a->texto;
        }
        return 'Grupo';
    }

    private function nomeDoGrupo($o, array $nomes): string
    {
        if (!isset($o->agrupamento)) return '';
        $chave = (int) $o->agrupamento->chave;
        $nome = $nomes[$chave] ?? ($o->agrupamento->nome ?? '');
        return $chave ? $chave . ' - ' . $nome : $nome;
    }

    private function descreverFiltros(array $f, $opcoes, $contexto): string
    {
        $get = fn($campo) => trim((string) $this->request->getGet($campo));
        $partes = [];
        $situacao = $f['situacao'] ?? 'ativos';
        $partes[] = $situacao === 'todos' ? 'Produtos ativos e inativos' : 'Produtos ' . ($situacao === 'inativos' ? 'inativos' : 'ativos');
        if (($f['agrupar'] ?? 'nenhum') !== 'nenhum') $partes[] = 'Agrupado por ' . mb_strtolower($this->nomeAgrupamento($f['agrupar'], $opcoes));
        if (isset($f['codigo_de']) || isset($f['codigo_ate'])) $partes[] = 'Código de ' . ($f['codigo_de'] ?? '…') . ' a ' . ($f['codigo_ate'] ?? '…');
        foreach (['grupo' => 'Grupo', 'subgrupo' => 'Subgrupo', 'marca' => 'Marca', 'categoria' => 'Categoria', 'tipos' => 'Tipos', 'fornecedor' => 'Último fornecedor'] as $campo => $rotulo) {
            if (isset($f[$campo])) $partes[] = $rotulo . ': ' . ($get($campo . '_nome') !== '' ? mb_strimwidth($get($campo . '_nome'), 0, 200, '…') : $f[$campo]);
        }
        if (isset($f['ncm'])) $partes[] = 'NCM começa com ' . $f['ncm'];
        if (isset($f['local'])) $partes[] = 'Local: ' . $f['local'];
        foreach (['indexado' => 'Indexado', 'site' => 'No site', 'fotos' => 'Com foto', 'observacoes' => 'Com observações'] as $campo => $rotulo) {
            if (isset($f[$campo])) $partes[] = $rotulo . ': ' . ($f[$campo] === 'sim' ? 'sim' : 'não');
        }
        if (isset($f['data_de']) || isset($f['data_ate'])) {
            $partes[] = (($f['data'] ?? '') === 'recadastro' ? 'Recadastro' : 'Cadastro') . ' de ' . (self::data($f['data_de'] ?? null) ?: '…') . ' a ' . (self::data($f['data_ate'] ?? null) ?: '…');
        }
        if (($f['lancamento'] ?? '') === 'S') $partes[] = 'Somente em lançamento';
        if (($f['promocao'] ?? '') === 'S') $partes[] = 'Somente em promoção';
        if (isset($f['canal'])) $partes[] = (($f['nao_integrados'] ?? '') === 'S' ? 'Não integrados com ' : 'Integrados com ') . ($get('canal_nome') ?: $f['canal']);
        $setores = $contexto && !empty($contexto->setores) ? implode(', ', array_map(fn($s) => $s->nome, $contexto->setores)) : '';
        $partes[] = (isset($f['setores']) ? 'Setores escolhidos: ' : 'Estoque dos setores: ') . ($setores !== '' ? mb_strimwidth($setores, 0, 300, '…') : 'nenhum liberado');
        foreach (['clientes' => 'Clientes', 'fornecedores' => 'Fornecedores'] as $secao => $rotulo) {
            if (($f['exibir_' . $secao] ?? '') === 'S') $partes[] = $rotulo . ' de ' . self::data($f[$secao . '_de'] ?? null) . ' a ' . self::data($f[$secao . '_ate'] ?? null);
        }
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        return implode(' · ', $partes);
    }

    /* ---------------------------------------------------------------- formatação */

    private static function quantidade($valor): string
    {
        $v = (float) $valor;
        $casas = strlen(rtrim(substr(strrchr(number_format($v, 4, '.', ''), '.'), 1), '0'));
        return number_format($v, $casas, ',', '.');
    }

    private static function dinheiro($valor): string
    {
        $v = (float) $valor;
        $casas = max(2, strlen(rtrim(substr(strrchr(number_format($v, 4, '.', ''), '.'), 1), '0')));
        return 'R$ ' . number_format($v, $casas, ',', '.');
    }

    private static function data($iso): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $iso, $m) ? "$m[3]/$m[2]/$m[1]" : '';
    }

    private static function ncm($o): string
    {
        $n = (string) ($o->ncm ?? '');
        $formatado = strlen($n) === 8 ? substr($n, 0, 4) . '.' . substr($n, 4, 2) . '.' . substr($n, 6) : $n;
        return $formatado !== '' ? $formatado . (($o->ex ?? '') !== '' ? ' (EX ' . $o->ex . ')' : '') : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
