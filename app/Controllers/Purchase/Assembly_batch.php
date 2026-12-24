<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras e Estoque > Lotes de montagem: listagem (prévia, Mais ações, filtro avançado, colunas e exportação),
 * formulário (novo, alterar lote aberto e visualizar com o histórico) e a ficha do lote em PDF.
 * Como o desktop (VENDAS/forms_consulta/u_consultaLoteMontagem.pas e VENDAS/CadLote.pas): o lote aberto é alterado,
 * finalizado (o estoque entra no produto montado e sai dos componentes) ou excluído (sem produção); o finalizado é
 * reaberto (sem estornar o estoque).
 * API: /lote_montagem (api/controllers/compra/lote_montagem.js), estoque pela rotina única.
 */
class Assembly_batch extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Montagem > 063 - Lotes de montagem
    private const PERMISSAO_CONSULTAR = '063.01';
    private const PERMISSAO_NOVO = '063.02';
    private const PERMISSAO_ALTERAR = '063.03';
    private const PERMISSAO_RELATORIOS = '063.05';

    public const SITUACOES = ['A' => 'Aberto', 'F' => 'Finalizado'];
    private const ORDENACOES = ['codigo', 'data_abertura', 'data_fechamento', 'situacao', 'setor', 'usuario', 'empresa', 'itens', 'qtde_total', 'qtde_produzida'];
    private const ROTA = 'purchase/assembly_batch';
    private const COMPONENTES = ['produto' => 'por produto', 'somados' => 'somados no lote', 'sem' => 'não mostrados'];
    private const AGRUPAMENTOS = ['lote' => 'lote', 'produto' => 'produto', 'cliente' => 'cliente', 'pedido' => 'pedido'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Lotes de montagem',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Sem a permissão, volta com a mensagem padrão (para a listagem, se puder consultar). */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url(self::ROTA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::ROTA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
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
        $this->scripts_m[] = '/dist/js/purchase/assembly_batch/index.js';
        $this->context['setores'] = $this->setores();
        return $this->tela('purchase/assembly_batch/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/assembly_batch/create.js';
        return $this->tela('purchase/assembly_batch/form');
    }

    public function edit($codigo) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/assembly_batch/edit.js';
        $this->context['id'] = (int) $codigo;
        return $this->tela('purchase/assembly_batch/form');
    }

    public function view($codigo) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/assembly_batch/view.js';
        $this->context['id'] = (int) $codigo;
        return $this->tela('purchase/assembly_batch/form');
    }

    /** Setores do filtro: os das empresas liberadas, pela API do lote de montagem. */
    private function setores(): array
    {
        $resposta = $this->curl->request('GET', 'lote_montagem/setores', ['http_errors' => false]);
        $dados = json_decode((string) $resposta->getBody());
        $setores = [];
        foreach (($dados->data ?? []) as $s) {
            $setores[(int) $s->codigo] = trim((string) $s->nome) . (($s->ativo ?? 'S') === 'N' ? ' (inativo)' : '');
        }
        return $setores;
    }

    /**
     * Ficha do lote (botão Relatório da tela do lote no desktop): dados do lote, responsáveis, produtos com a quantidade
     * e o produzido e a composição de cada um. Custos só com 063.09 (a API confere).
     * Componentes por produto, somados no lote ou sem eles; estoque atual dos componentes opcional.
     * GET purchase/assembly_batch/imprimir?codigos=1,2&custos=1&componentes=produto|somados|sem&estoque=1
     */
    public function imprimir()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $codigos = preg_match('/^[\d,]+$/', (string) $this->request->getGet('codigos')) ? (string) $this->request->getGet('codigos') : '';
        if ($codigos === '') {
            throw PageNotFoundException::forPageNotFound();
        }
        $custos = $this->request->getGet('custos') === '1' ? '1' : '';
        $componentes = isset(self::COMPONENTES[(string) $this->request->getGet('componentes')]) ? (string) $this->request->getGet('componentes') : 'produto';
        $estoque = $componentes !== 'sem' && $this->request->getGet('estoque') === '1' ? '1' : '';
        $resposta = $this->curl->request('GET', 'lote_montagem/0/relatorio', ['http_errors' => false, 'query' => ['codigos' => $codigos, 'custos' => $custos, 'estoque' => $estoque]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($erro = $this->erroApi($resposta, $dados, 'a ficha do lote de montagem')) {
            return $erro;
        }
        $corpo = view('purchase/assembly_batch/relatorio_pdf', ['dados' => $dados, 'componentes' => $componentes]);
        $lista = $dados->data;
        $titulo = count($lista) === 1 ? 'Lote de montagem nº ' . $lista[0]->codigo : 'Lotes de montagem (' . count($lista) . ')';
        $filtro = $custos !== '' && empty($dados->custos)
            ? 'Sem custos: você não tem a permissão para ver os custos (063.09)'
            : (!empty($dados->custos) ? 'Custos pelo custo médio atual dos componentes' : 'Sem custos');
        $filtro .= ' · Componentes ' . self::COMPONENTES[$componentes] . ($estoque !== '' ? ' · Estoque atual somado nos setores do estoque atual das empresas liberadas' : '');
        return (new Exportacao($this->curl))->pdf('lote-montagem-' . str_replace(',', '-', mb_strimwidth($codigos, 0, 40, '')) . '-' . date('Ymd-Hi'), $titulo, [], [], $filtro, 'portrait', [
            'corpo' => $corpo,
            'total' => array_sum(array_map(fn($l) => count($l->produtos ?? []), $lista)),
            'estilos' => '.dados td { padding: 2px 6px; vertical-align: top; } .dados td.r { color: #6b7280; width: 18%; } h2.secao { font-size: 10pt; color: #3d5170; margin: 12px 0 4px; }
                .assinaturas { width: 100%; margin-top: 36px; } .assinaturas td { width: 50%; text-align: center; padding: 0 16px; } .assinaturas .linha { border-top: 1px solid #374151; padding-top: 4px; }
                .quebra { page-break-after: always; } .totais td { font-weight: bold; background: #e5e9f0 !important; } .comp td { color: #4b5563; font-size: 8pt; } .ficha { table-layout: fixed; } .ficha th { white-space: normal; }',
        ]);
    }

    /**
     * Exporta os lotes com os mesmos filtros, filtro avançado e ordem da listagem (063.05). XLSX/CSV com as colunas da
     * grid do usuário; o PDF é a lista (a ficha de cada lote sai pelo Imprimir).
     * GET purchase/assembly_batch/exportar/{csv|xlsx|pdf}?texto=&situacao=&automaticos=&setor=&produto=&responsavel=&tipo_data=
     *     &data_inicial=&data_final=&codigos=&avancado=&avancado_texto=&setor_texto=&produto_texto=&responsavel_texto=&colunas=&ordem=&direcao=
     * Com relatorio=relacao (&agrupar=lote|produto|cliente|pedido&composicao=1), a Relação de lotes: um produto por linha,
     * com subtotais (pela mesma rota, para a exportação grande também rodar em segundo plano).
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
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = array_filter([
            'texto' => $g('texto'),
            'situacao' => isset(self::SITUACOES[$g('situacao')]) ? $g('situacao') : '',
            'automaticos' => in_array($g('automaticos'), ['S', 'T'], true) ? $g('automaticos') : '',
            'setor' => ctype_digit($g('setor')) ? $g('setor') : '',
            'produto' => ctype_digit($g('produto')) ? $g('produto') : '',
            'responsavel' => ctype_digit($g('responsavel')) ? $g('responsavel') : '',
            'tipo_data' => $g('tipo_data') === 'finalizacao' ? 'finalizacao' : '',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'codigos' => preg_match('/^[\d,]+$/', $g('codigos')) ? $g('codigos') : '',
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
        $descricaoFiltros = $this->descreverFiltros($filtros, $g('setor_texto'), $g('produto_texto'), $g('responsavel_texto'), $g('avancado_texto'));
        $ordemApi = json_encode([['campo' => $ordem, 'ordem' => $direcao]]);
        $exportacao = new Exportacao($this->curl);

        if ($g('relatorio') === 'relacao') {
            return $this->relacao($exportacao, $formato, $filtros, isset(self::AGRUPAMENTOS[$g('agrupar')]) ? $g('agrupar') : 'lote', $g('composicao') === '1', $descricaoFiltros);
        }

        $resposta = $this->curl->request('GET', 'lote_montagem/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), ['offset' => 0, 'limit' => -1, 'ordem' => $ordemApi]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($erro = $this->erroApi($resposta, $dados, 'a exportação dos lotes de montagem')) {
            return $erro;
        }
        $arquivo = 'lotes-de-montagem-' . date('Ymd-Hi');
        $situacao = fn($r) => self::SITUACOES[$r->situacao ?? ''] ?? (string) ($r->situacao ?? '');
        $setor = fn($r) => !empty($r->origem) ? $r->origem . ' - ' . ($r->setor_nome ?? '') : 'Sem setor (automático do faturamento)';
        $dataHora = fn($d, $h) => self::data($d) !== '' ? self::data($d) . ($h ? ' ' . $h : '') : '';
        $produtos = fn($r) => trim((string) ($r->produtos ?? '')) . ((int) ($r->itens ?? 0) > 1 ? ' e mais ' . ((int) $r->itens - 1) : '');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Lote', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Abertura', 'largura' => '11%'], ['titulo' => 'Finalização', 'largura' => '11%'],
                ['titulo' => 'Setor', 'largura' => '16%'], ['titulo' => 'Usuário', 'largura' => '13%'], ['titulo' => 'Produtos'],
                ['titulo' => 'Produzido', 'largura' => '10%', 'classe' => 'num direita'], ['titulo' => 'Situação', 'largura' => '9%'],
            ];
            $cores = ['A' => '#2563eb', 'F' => '#15803d'];
            $linhas = array_map(fn($r) => [
                (int) $r->codigo, $dataHora($r->data_abertura ?? null, $r->hora_abertura ?? ''), $dataHora($r->data_fechamento ?? null, $r->hora_fechamento ?? ''),
                ['texto' => $setor($r), 'sub' => !empty($r->filial) ? 'Empresa ' . $r->filial : ''], (string) ($r->usuario_nome ?? ''),
                mb_strimwidth($produtos($r), 0, 160, '…'), self::qtd($r->qtde_produzida ?? 0) . ' de ' . self::qtd($r->qtde_total ?? 0),
                ['texto' => $situacao($r), 'cor' => $cores[$r->situacao ?? ''] ?? '#6b7280'],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Lotes de montagem', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('lotes_montagem', explode(',', $colunas), $dados->data, $colunasTexto, [
                'data_hora' => fn($c) => [[$c->rotulo, fn($r) => $c->dado === 'data_fechamento' ? $dataHora($r->data_fechamento ?? null, $r->hora_fechamento ?? '') : $dataHora($r->data_abertura ?? null, $r->hora_abertura ?? ''), false]],
                'situacao_lote' => fn($c) => [[$c->rotulo, $situacao, false]],
                'setor_lote' => fn($c) => [['Setor de origem', $setor, false], ['Empresa', fn($r) => !empty($r->filial) ? (int) $r->filial : '', false]],
                'produtos_lote' => fn($c) => [[$c->rotulo, $produtos, false], ['Qtde produzida', fn($r) => (float) ($r->qtde_produzida ?? 0), false], ['Qtde a montar', fn($r) => (float) ($r->qtde_total ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Lotes de montagem', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Lote', 'Abertura', 'Finalização', 'Situação', 'Setor de origem', 'Empresa', 'Usuário', 'Produtos', 'Itens', 'Qtde a montar', 'Qtde produzida']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, $dataHora($r->data_abertura ?? null, $r->hora_abertura ?? ''), $dataHora($r->data_fechamento ?? null, $r->hora_fechamento ?? ''),
                $situacao($r), $setor($r), !empty($r->filial) ? (int) $r->filial : '', (string) ($r->usuario_nome ?? ''), $produtos($r), (int) ($r->itens ?? 0),
                (float) ($r->qtde_total ?? 0), (float) ($r->qtde_produzida ?? 0)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Lotes de montagem', $linhas, $descricaoFiltros, [], 'B2');
    }

    /** Relação de lotes: PDF agrupado com subtotais; na planilha, os componentes vão em outra aba e, no CSV, no fim do arquivo. */
    private function relacao(Exportacao $exportacao, string $formato, array $filtros, string $agrupar, bool $composicao, string $descricaoFiltros)
    {
        ini_set('memory_limit', '1024M');
        set_time_limit(300);
        $resposta = $this->curl->request('GET', 'lote_montagem/relacao', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge($filtros, ['agrupar' => $agrupar], $composicao ? ['composicao' => 1] : []),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($erro = $this->erroApi($resposta, $dados, 'a relação de lotes de montagem')) {
            return $erro;
        }
        $arquivo = 'relacao-de-lotes-' . date('Ymd-Hi');
        $descricaoFiltros .= ' · Agrupado por ' . self::AGRUPAMENTOS[$agrupar];

        if ($formato === 'pdf') {
            return $exportacao->pdf($arquivo, 'Relação de lotes de montagem', [], [], $descricaoFiltros, 'landscape', [
                'corpo' => view('purchase/assembly_batch/relacao_pdf', ['dados' => $dados]),
                'total' => count($dados->data),
                'estilos' => 'h2.secao { font-size: 9.5pt; color: #3d5170; margin: 10px 0 4px; } .lista { table-layout: fixed; } .grupo td { font-weight: bold; color: #3d5170; background: #dbe4ee !important; } .grupo { page-break-after: avoid; } .totais { page-break-before: avoid; } .totais td { font-weight: bold; background: #e5e9f0 !important; }
                    .lista small { color: #6b7280; } .geral { font-weight: bold; text-align: right; margin: 10px 0; }',
            ]);
        }

        $linhas = [['Lote', 'Situação', 'Abertura', 'Finalização', 'Setor', 'Empresa', 'Item', 'Produto', 'Descrição', 'Unidade', 'Quantidade', 'Produzido',
            'Pedido', 'Emissão do pedido', 'Cliente', 'Nome do cliente', 'Cidade', 'UF', 'Responsáveis', 'Observação']];
        foreach ($dados->data as $l) {
            $linhas[] = [(int) $l->lote, self::SITUACOES[$l->situacao] ?? '', self::data($l->data_abertura), self::data($l->data_fechamento), $l->setor_nome, (int) $l->filial ?: '', (int) $l->item,
                (int) $l->produto, $l->descricao, $l->unidade, (float) $l->quantidade, (float) $l->produzido, (int) $l->pedido ?: '', self::data($l->emissao), (int) $l->cliente ?: '',
                $l->cliente_nome, $l->cidade, $l->estado, $l->responsaveis, $l->observacao];
        }
        $componentes = [['Componente', 'Descrição', 'Unidade', 'Quantidade', 'Montado', 'Estoque atual']];
        foreach ($dados->componentes ?? [] as $c) {
            $componentes[] = [(int) $c->subproduto, $c->descricao, $c->unidade, (float) $c->quantidade, (float) $c->montada, (float) $c->estoque];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $composicao ? array_merge($linhas, [['']], $componentes) : $linhas);
        }
        // Colunas de texto (a partir de 1), para o que foi digitado nunca virar fórmula ou número no Excel
        $abas = ['Relação de lotes' => ['linhas' => $linhas, 'texto' => [5, 9, 10, 16, 17, 18, 19, 20]]];
        if ($composicao) {
            $abas['Componentes'] = ['linhas' => $componentes, 'texto' => [2, 3]];
        }
        return $exportacao->xlsxAbas($arquivo, 'Relação de lotes de montagem', $abas, $descricaoFiltros);
    }

    private function erroApi($resposta, $dados, string $oque)
    {
        if (in_array($resposta->getStatusCode(), [403, 404, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar ' . $oque . ' agora. Volte e tente novamente.');
        }
        return null;
    }

    private function descreverFiltros(array $f, string $setor, string $produto, string $responsavel, string $avancado): string
    {
        $partes = [];
        if (isset($f['codigos'])) $partes[] = count(explode(',', $f['codigos'])) . ' lote(s) selecionado(s)';
        if (isset($f['situacao'])) $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        $partes[] = 'Lotes automáticos: ' . (($f['automaticos'] ?? '') === 'S' ? 'só eles' : (($f['automaticos'] ?? '') === 'T' ? 'incluídos' : 'ocultos'));
        if (isset($f['data_inicial']) || isset($f['data_final'])) {
            $partes[] = (($f['tipo_data'] ?? '') === 'finalizacao' ? 'Finalização' : 'Abertura') . ': '
                . (isset($f['data_inicial']) ? self::data($f['data_inicial']) : 'início') . ' a ' . (isset($f['data_final']) ? self::data($f['data_final']) : 'hoje');
        }
        if (isset($f['setor'])) $partes[] = 'Setor: ' . ($setor !== '' ? $setor : $f['setor']);
        if (isset($f['produto'])) $partes[] = 'Produto: ' . ($produto !== '' ? $produto : $f['produto']);
        if (isset($f['responsavel'])) $partes[] = 'Responsável: ' . ($responsavel !== '' ? $responsavel : $f['responsavel']);
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancado !== '' ? $avancado : 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todos os lotes de montagem';
    }

    public static function qtd($v): string
    {
        $t = number_format((float) $v, 4, ',', '.');
        return rtrim(rtrim($t, '0'), ',');
    }

    public static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    private function tela(string $view) {
        // Chave das preferências guardadas no navegador (opções da ficha e da relação): por empresa e usuário
        $this->context['chave_preferencias'] = empresa_cnpj() . ':' . (int) ((session()->get('user_data') ?? [])['id'] ?? 0);
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
