<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use PhpOffice\PhpSpreadsheet\IOFactory;

/**
 * Compra e Estoque > Estoque > Balanços: listagem (prévia, Mais ações, filtro avançado, colunas e exportação), abertura
 * (setor inteiro, grupo/subgrupo/marca ou produtos escolhidos), o balanço (itens, divergências, encerramento, estorno,
 * exclusão e relatórios) e a tela de contagem/recontagem (leitor de código de barras, celular e planilha).
 * Como o desktop (VENDAS/BALANCOS.pas, u_cadastroBalanco.pas, Digit.pas e os relatórios 091–095), com as correções
 * aprovadas em 09/12/2026. API: /balanco (api/controllers/compra/balanco.js), estoque pela rotina única.
 */
class Inventory_counts extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Estoque > Balanço
    private const CONSULTAR = '088.01';
    private const NOVO = '088.02';
    private const RELATORIOS = '088.05';
    private const CONTAGEM = '089.01';
    private const RECONTAGEM = '090.01';

    public const SITUACOES = ['A' => 'Aberto', 'E' => 'Encerrado', 'R' => 'Em recontagem'];
    private const ORDENACOES = ['codigo', 'setor', 'abertura', 'encerramento', 'previsao', 'situacao', 'percentual', 'itens', 'divergentes', 'empresa'];

    // Relatórios do balanço (a API confere a permissão de cada um)
    public const RELATORIOS_BALANCO = [
        'contagem' => 'Formulário de contagem',
        'branco' => 'Formulário de contagem (em branco)',
        'acompanhamento' => 'Relatório de acompanhamento',
        'final' => 'Relatório final de balanço',
        'diferenca' => 'Diferença entre balanço (contagem) e estoque',
        'pedidos' => 'Pedidos em aberto na abertura',
        'lotes' => 'Lotes e séries contados',
    ];

    private const ACENTOS = ['á' => 'a', 'à' => 'a', 'â' => 'a', 'ã' => 'a', 'é' => 'e', 'ê' => 'e', 'í' => 'i', 'ó' => 'o', 'ô' => 'o', 'õ' => 'o', 'ú' => 'u', 'ç' => 'c',
        'Á' => 'A', 'À' => 'A', 'Â' => 'A', 'Ã' => 'A', 'É' => 'E', 'Ê' => 'E', 'Í' => 'I', 'Ó' => 'O', 'Ô' => 'O', 'Õ' => 'O', 'Ú' => 'U', 'Ç' => 'C'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Balanços',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Sem nenhuma das permissões, volta com a mensagem da primeira (para a listagem, se puder consultar). */
    private function semPermissao(string ...$codigos)
    {
        foreach ($codigos as $codigo) {
            if (has_permission($codigo)) {
                return null;
            }
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigos[0]));
        if ($codigos[0] !== self::CONSULTAR && has_permission(self::CONSULTAR)) {
            return redirect()->to(base_url('purchase/inventory_counts'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/inventory_counts') === false ? $anterior : base_url('modulos'));
    }

    private function grid(): void
    {
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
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
    }

    public function index() {
        if ($negado = $this->semPermissao(self::CONSULTAR)) {
            return $negado;
        }
        $this->grid();
        $this->scripts_m[] = '/dist/js/purchase/inventory_counts/index.js';
        $this->context['situacoes'] = self::SITUACOES;
        $this->context['setores'] = $this->setores();
        return $this->tela('purchase/inventory_counts/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::NOVO)) {
            return $negado;
        }
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts, '/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js');
        $this->scripts_m[] = '/dist/js/purchase/inventory_counts/create.js';
        return $this->tela('purchase/inventory_counts/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::CONSULTAR, self::CONTAGEM, self::RECONTAGEM)) {
            return $negado;
        }
        $this->grid();
        $this->scripts_m[] = '/dist/js/purchase/inventory_counts/view.js';
        $this->context['id'] = (int) $id;
        $this->context['relatorios'] = self::RELATORIOS_BALANCO;
        return $this->tela('purchase/inventory_counts/view');
    }

    /** Contagem (?etapa=contagem, 089.01) ou recontagem (?etapa=recontagem, 090.01). */
    public function count($id) {
        $etapa = $this->request->getGet('etapa') === 'recontagem' ? 'recontagem' : 'contagem';
        if ($negado = $this->semPermissao($etapa === 'recontagem' ? self::RECONTAGEM : self::CONTAGEM)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/inventory_counts/count.js';
        $this->context['id'] = (int) $id;
        $this->context['etapa'] = $etapa;
        $this->context['pagetitle'] = ($etapa === 'recontagem' ? 'Recontagem' : 'Contagem') . ' do balanço ' . (int) $id;
        return $this->tela('purchase/inventory_counts/count');
    }

    /** Setores do filtro: os ativos das empresas liberadas ao usuário. */
    private function setores(): array
    {
        $resposta = $this->curl->request('GET', 'balanco/opcoes', ['http_errors' => false]);
        $dados = json_decode((string) $resposta->getBody());
        $setores = [];
        foreach (($dados->setores ?? []) as $s) {
            $setores[(int) $s->codigo] = trim((string) $s->nome);
        }
        return $setores;
    }

    /* ------------------------------------------------------------------ exportação da listagem */

    /**
     * Exporta os balanços com os filtros, o filtro avançado e a ordem da listagem.
     * GET purchase/inventory_counts/exportar/{csv|xlsx|pdf}?texto=&setor=&situacao=&data_inicial=&data_final=&codigos=
     *     &avancado=&avancado_texto=&setor_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : '';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = array_filter([
            'texto' => $g('texto'),
            'setor' => ctype_digit($g('setor')) ? $g('setor') : '',
            'situacao' => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'codigos' => preg_match('/^[\d,]+$/', $g('codigos')) ? $g('codigos') : '',
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
        $descricao = $this->descreverFiltros($filtros, $g('setor_texto'), $g('avancado_texto'));
        $query = array_merge($filtros, ['offset' => 0, 'limit' => -1]);
        if ($ordem !== '') {
            $query['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $direcao]]);
        }
        if ($colunas !== '' && $formato !== 'pdf') {
            $query['colunas'] = $colunas;
        }
        $resposta = $this->curl->request('GET', 'balanco/', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($erro = $this->erroApi($resposta, $dados, 'dos balanços')) {
            return $erro;
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'balancos-' . date('Ymd-Hi');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Nº', 'classe' => 'direita'], ['titulo' => 'Setor'], ['titulo' => 'Alcance'], ['titulo' => 'Abertura'], ['titulo' => 'Encerramento'],
                ['titulo' => 'Itens', 'classe' => 'direita'], ['titulo' => 'Contados', 'classe' => 'direita'], ['titulo' => '%', 'classe' => 'direita'],
                ['titulo' => 'Divergências', 'classe' => 'direita'], ['titulo' => 'Situação'],
            ];
            $linhas = array_map(fn($r) => [
                (int) $r->codigo, (string) ($r->setor_nome ?? ''), (string) ($r->alcance ?? ''), self::dataHora($r->abertura ?? ''), self::dataHora($r->encerramento ?? ''),
                self::qtd($r->itens ?? 0), self::qtd($r->contados ?? 0), self::qtd($r->percentual ?? 0) . '%', self::qtd($r->divergentes ?? 0), (string) ($r->situacao_texto ?? ''),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Balanços', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('balancos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'setor' => fn($c) => [['Setor', fn($r) => (string) ($r->setor_nome ?? ''), false]],
                'abertura' => fn($c) => [[$c->rotulo, fn($r) => self::dataHora($r->abertura ?? ''), false]],
                'encerramento' => fn($c) => [[$c->rotulo, fn($r) => self::dataHora($r->encerramento ?? ''), false]],
                'previsao' => fn($c) => [[$c->rotulo, fn($r) => self::dataHora($r->previsao ?? ''), false]],
                'progresso' => fn($c) => [['Contados', fn($r) => (int) ($r->contados ?? 0), false], ['Itens', fn($r) => (int) ($r->itens ?? 0), false], ['% contado', fn($r) => (float) ($r->percentual ?? 0), false]],
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->situacao_texto ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Balanços', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Balanço', 'Setor', 'Alcance', 'Abertura', 'Encerramento', 'Previsão', 'Itens', 'Contados', 'Recontados', '% contado', 'Divergências', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, (string) ($r->setor_nome ?? ''), (string) ($r->alcance ?? ''), self::dataHora($r->abertura ?? ''), self::dataHora($r->encerramento ?? ''),
                self::dataHora($r->previsao ?? ''), (int) ($r->itens ?? 0), (int) ($r->contados ?? 0), (int) ($r->recontados ?? 0), (float) ($r->percentual ?? 0),
                (int) ($r->divergentes ?? 0), (string) ($r->situacao_texto ?? '')];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Balanços', $linhas, $descricao, [], 'B2');
    }

    private function descreverFiltros(array $f, string $setorTexto, string $avancadoTexto): string
    {
        $partes = [];
        if (isset($f['codigos'])) $partes[] = count(explode(',', $f['codigos'])) . ' balanço(s) selecionado(s)';
        if (isset($f['data_inicial']) || isset($f['data_final'])) {
            $partes[] = 'Abertura: ' . (isset($f['data_inicial']) ? self::data($f['data_inicial']) : 'início') . ' a ' . (isset($f['data_final']) ? self::data($f['data_final']) : 'hoje');
        }
        if (isset($f['setor'])) $partes[] = 'Setor: ' . ($setorTexto !== '' ? $setorTexto : $f['setor']);
        if (isset($f['situacao'])) $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todos os balanços';
    }

    /* ------------------------------------------------------------------ relatórios do balanço */

    /**
     * Relatórios do balanço em PDF ou planilha (a API confere a permissão de cada um).
     * GET purchase/inventory_counts/relatorio/{id}?tipo=contagem|branco|acompanhamento|final|diferenca|pedidos|lotes
     *     &formato=pdf|xlsx&ordem=descricao|local|produto|grupo&situacao=&todos=1
     */
    public function relatorio($id)
    {
        $tipo = (string) $this->request->getGet('tipo');
        if (!array_key_exists($tipo, self::RELATORIOS_BALANCO)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $formato = $this->request->getGet('formato') === 'xlsx' ? 'xlsx' : 'pdf';
        $ordem = in_array($this->request->getGet('ordem'), ['descricao', 'local', 'produto', 'grupo', 'referencia', 'diferenca'], true) ? $this->request->getGet('ordem') : 'descricao';
        $query = ['tipo' => $tipo, 'ordem_simples' => $ordem];
        foreach (['situacao', 'todos'] as $c) {
            if (($v = (string) $this->request->getGet($c)) !== '' && preg_match('/^[a-z_0-9]+$/', $v)) $query[$c] = $v;
        }
        $resposta = $this->curl->request('GET', 'balanco/' . (int) $id . '/relatorio', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 404, 409, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dados->message ?? 'Relatório indisponível.')));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o relatório do balanço agora. Volte e tente novamente.');
        }
        $b = $dados->balanco;
        $titulo = self::RELATORIOS_BALANCO[$tipo] . ' - balanço ' . (int) $b->codigo;
        $filtros = 'Setor: ' . ($b->setor_nome ?? $b->setor) . ' · ' . ($b->alcance ?? '') . ' · Abertura: ' . self::dataHora($b->abertura ?? '')
            . (!empty($b->encerramento) ? ' · Encerramento: ' . self::dataHora($b->encerramento) : '') . ' · ' . (self::SITUACOES[$b->situacao] ?? '');
        $arquivo = 'balanco-' . (int) $b->codigo . '-' . $tipo . '-' . date('Ymd-Hi');
        $custos = !empty($dados->ver_custos);
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'xlsx') {
            return $exportacao->xlsx($arquivo, $titulo, $this->linhasRelatorio($tipo, $dados, $custos), $filtros, [], 'C2');
        }
        $corpo = view('purchase/inventory_counts/relatorio_pdf', ['tipo' => $tipo, 'dados' => $dados, 'custos' => $custos]);
        return $exportacao->pdf($arquivo, $titulo, [], [], $filtros, in_array($tipo, ['contagem', 'branco'], true) ? 'portrait' : 'landscape', [
            'corpo' => $corpo,
            'total' => count($dados->data),
            'estilos' => '.totais td { font-weight: bold; background: #e5e9f0 !important; } .ent { color: #15803d; } .sai { color: #b91c1c; } .linha-contagem td { height: 18px; } .caixa { border-bottom: 1px solid #555; min-width: 60px; display: inline-block; }',
        ]);
    }

    /** Linhas da planilha de um relatório do balanço. */
    private function linhasRelatorio(string $tipo, $dados, bool $custos): array
    {
        if ($tipo === 'pedidos') {
            $linhas = [['Pedido', 'Data', 'Cliente', 'Cód. produto', 'Produto', 'Unidade', 'Pendente', 'Separado']];
            foreach ($dados->data as $r) {
                $linhas[] = [(int) $r->pedido, self::data($r->data ?? ''), (string) ($r->cliente ?? ''), (int) $r->produto, (string) ($r->descricao ?? ''), (string) ($r->unidade ?? ''), (float) $r->pendente, ($r->separado ?? '') === 'S' ? 'Sim' : 'Não'];
            }
            return $linhas;
        }
        if ($tipo === 'lotes') {
            $linhas = [['Cód. produto', 'Produto', 'Etapa', 'Lote', 'Série', 'Validade', 'Saldo na abertura', 'Contado']];
            foreach ($dados->data as $r) {
                $linhas[] = [(int) $r->produto, (string) ($r->descricao ?? ''), (string) $r->etapa, (string) ($r->lote ?? ''), (string) ($r->serie ?? ''), self::data($r->validade ?? ''), (float) $r->estoque, (float) $r->quantidade];
            }
            return $linhas;
        }
        $cab = ['Cód. produto', 'Produto', 'Referência', 'Local', 'Unidade'];
        if ($tipo === 'branco') {
            $linhas = [array_merge($cab, ['Contagem', 'Recontagem'])];
            foreach ($dados->data as $r) $linhas[] = [(int) $r->produto, (string) $r->descricao, (string) ($r->referencia ?? ''), (string) ($r->local ?? ''), (string) $r->unidade, '', ''];
            return $linhas;
        }
        $cab = array_merge($cab, ['Saldo', 'Contagem', 'Recontagem', 'Separado', 'Final', 'Diferença']);
        if ($custos) $cab = array_merge($cab, ['Custo', 'Valor da diferença']);
        $linhas = [$cab];
        foreach ($dados->data as $r) {
            $l = [(int) $r->produto, (string) $r->descricao, (string) ($r->referencia ?? ''), (string) ($r->local ?? ''), (string) $r->unidade,
                (float) $r->saldo, (float) $r->digit, (float) $r->redigit, (float) $r->separado, (float) $r->final, (float) $r->diferenca];
            if ($custos) $l = array_merge($l, [(float) ($r->custo ?? 0), (float) ($r->valor_diferenca ?? 0)]);
            $linhas[] = $l;
        }
        return $linhas;
    }

    /**
     * Produtos do setor que não entraram em nenhum balanço no período (desktop u_relProdutosContagemBalanco).
     * GET purchase/inventory_counts/faltantes?setor=&data_inicial=&data_final=&ordem=&formato=pdf|xlsx
     */
    public function faltantes()
    {
        if ($negado = $this->semPermissao(self::RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = array_filter([
            'setor' => ctype_digit($g('setor')) ? $g('setor') : '',
            'data_inicial' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g('data_inicial')) ? $g('data_inicial') : '',
            'data_final' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g('data_final')) ? $g('data_final') : '',
            'ordem' => in_array($g('ordem'), ['descricao', 'local', 'codigo'], true) ? $g('ordem') : '',
        ], fn($v) => $v !== '');
        $resposta = $this->curl->request('GET', 'balanco/relatorio/faltantes', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($erro = $this->erroApi($resposta, $dados, 'dos produtos faltantes')) {
            return $erro;
        }
        $filtros = 'Setor: ' . ($dados->setor->nome ?? '') . ' · Sem balanço aberto entre ' . self::data($dados->data_inicial) . ' e ' . (substr((string) $dados->data_final, 0, 4) === '9999' ? 'hoje' : self::data($dados->data_final));
        $arquivo = 'produtos-faltantes-contagem-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);
        $linhas = array_map(fn($r) => [(int) $r->produto, (string) $r->descricao, (string) ($r->referencia ?? ''), (string) ($r->local ?? ''), (string) ($r->grupo ?? ''), (string) ($r->marca ?? ''), (float) $r->estoque], $dados->data);
        $cab = ['Cód.', 'Produto', 'Referência', 'Local', 'Grupo', 'Marca', 'Estoque'];
        if ($g('formato') === 'xlsx') {
            return $exportacao->xlsx($arquivo, 'Produtos faltantes para contagem', array_merge([$cab], $linhas), $filtros, [], 'C2');
        }
        $linhasPdf = array_map(fn($l) => array_merge(array_slice($l, 0, 6), [self::qtd($l[6])]), $linhas);
        $colunasPdf = array_map(fn($t) => ['titulo' => $t, 'classe' => in_array($t, ['Cód.', 'Estoque'], true) ? 'direita' : ''], $cab);
        return $exportacao->pdf($arquivo, 'Produtos faltantes para contagem', $colunasPdf, $linhasPdf, $filtros, 'landscape');
    }

    /* ------------------------------------------------------------------ importação da contagem */

    /**
     * Lê a planilha da contagem (XLSX, XLS ou CSV) e devolve as linhas { linha, codigo, quantidade } para a prévia; a
     * gravação é feita pela API (POST /balanco/:id/importar). Colunas: a primeira com código (código, código de barras,
     * referência...) e a primeira com quantidade; sem cabeçalho, a coluna A é o código e a B a quantidade.
     * POST purchase/inventory_counts/importar/ler (arquivo)
     */
    public function lerPlanilha()
    {
        if (!has_permission(self::CONTAGEM) && !has_permission(self::RECONTAGEM)) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao(self::CONTAGEM)]);
        }
        $arquivo = $this->request->getFile('arquivo');
        if (!$arquivo || !$arquivo->isValid()) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Escolha a planilha da contagem (XLSX, XLS, CSV ou TXT).']);
        }
        $extensao = strtolower($arquivo->getClientExtension());
        if (!in_array($extensao, ['xlsx', 'xls', 'csv', 'txt'], true) || $arquivo->getSize() > 10 * 1024 * 1024) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Use uma planilha XLSX, XLS, CSV ou TXT de até 10 MB.']);
        }
        try {
            if (in_array($extensao, ['csv', 'txt'], true)) {
                $leitor = IOFactory::createReader('Csv');
                $conteudo = (string) file_get_contents($arquivo->getTempName());
                $primeira = strtok($conteudo, "\n") ?: '';
                $contagens = [';' => substr_count($primeira, ';'), "\t" => substr_count($primeira, "\t"), ',' => substr_count($primeira, ',')];
                arsort($contagens);
                $leitor->setDelimiter((string) array_key_first($contagens));
                $leitor->setInputEncoding(mb_check_encoding($conteudo, 'UTF-8') ? 'UTF-8' : 'ISO-8859-1');
            } else {
                $leitor = IOFactory::createReaderForFile($arquivo->getTempName());
                $leitor->setReadDataOnly(true);
            }
            $aba = $leitor->load($arquivo->getTempName())->getActiveSheet();
        } catch (\Throwable $e) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Não foi possível ler a planilha. Confira se o arquivo é XLSX, XLS, CSV ou TXT e se não está protegido.']);
        }
        $dados = $aba->toArray(null, true, false, false);
        $chave = fn($t) => trim(preg_replace('/\s+/', ' ', strtolower(strtr((string) $t, self::ACENTOS))));
        $ehCodigo = fn($t) => (bool) preg_match('/^(cod|codigo|produto|cod\.? ?produto|codigo de barras|ean|gtin|barras|referencia|ref|sku)/', $t);
        $ehQtd = fn($t) => (bool) preg_match('/^(qt|qtd|qtde|quant|quantidade|contagem|contado|estoque|saldo)/', $t);

        // Cabeçalho: a primeira linha (até a 10ª) com uma coluna de código e uma de quantidade
        $colCodigo = 0;
        $colQtd = 1;
        $inicio = 0;
        foreach (array_slice($dados, 0, 10, true) as $i => $linha) {
            $c = $q = null;
            foreach ($linha as $j => $valor) {
                $t = $chave($valor);
                if ($t === '') continue;
                if ($c === null && $ehCodigo($t)) $c = $j;
                elseif ($q === null && $ehQtd($t)) $q = $j;
            }
            if ($c !== null && $q !== null) {
                [$colCodigo, $colQtd, $inicio] = [$c, $q, $i + 1];
                break;
            }
        }
        $linhas = [];
        foreach (array_slice($dados, $inicio, null, true) as $i => $linha) {
            $codigo = trim((string) ($linha[$colCodigo] ?? ''));
            $quantidade = $linha[$colQtd] ?? '';
            if ($codigo === '' && trim((string) $quantidade) === '') continue;
            // Código numérico lido como número (ex.: 7891234567890.0): volta ao texto sem casas
            if (preg_match('/^\d+\.0+$/', $codigo)) $codigo = preg_replace('/\.0+$/', '', $codigo);
            $linhas[] = ['linha' => $i + 1, 'codigo' => $codigo, 'quantidade' => is_numeric($quantidade) && !is_string($quantidade) ? $quantidade + 0 : trim((string) $quantidade)];
            if (count($linhas) > 20000) break;
        }
        if (!$linhas) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'A planilha não tem linhas com código e quantidade.']);
        }
        return $this->response->setJSON(['linhas' => $linhas, 'colunas' => ['codigo' => $colCodigo + 1, 'quantidade' => $colQtd + 1], 'cabecalho' => $inicio > 0]);
    }

    /* ------------------------------------------------------------------ apoio */

    private function erroApi($resposta, $dados, string $assunto)
    {
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dados->message ?? 'Filtro inválido.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody("Não foi possível gerar a exportação {$assunto} agora. Volte e tente novamente.");
        }
        return null;
    }

    public static function qtd($v): string
    {
        $t = number_format((float) $v, 4, ',', '.');
        return rtrim(rtrim($t, '0'), ',');
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    public static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' && substr((string) $data, 0, 4) < '9999' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    public static function dataHora($valor): string
    {
        $valor = (string) $valor;
        if (!$valor || substr($valor, 0, 4) <= '1900') return '';
        return self::data($valor) . (strlen($valor) > 10 ? ' ' . substr($valor, 11, 5) : '');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
