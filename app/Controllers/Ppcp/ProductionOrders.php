<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * PPCP > Ordens de produção: listagem (filtros, filtro avançado, colunas, exportação), prévia, "Mais ações" e
 * visualização da OP, como a consulta de ordens de produção do SAX desktop (u_consultaOrdemProducao).
 * Os dados vêm de GET /ordens_producao/lista, /:id/resumo e das consultas do menu (API, controllers/ppcp/ordens_producao_*.js),
 * que aplicam as empresas liberadas e, sem 400.12, só as OPs do próprio usuário.
 *
 * Permissões (Aba PPCP > Cadastro > 424 - Ordem de Produção): .01 Consultar, .02 Inserir (Nova ordem, Duplicar e Gerador de
 * OPs), .03 Alterar (Editar), .04 Relatórios,
 * .05 Separar estoque, .06 Encerrar, .07 Estornar, .08/.09 Encerramento parcial e estorno, .10 Reimprimir, .11 Excluir;
 * 400.01 Consultar operações, 400.08 Imprimir etiquetas, 703.01 Etiquetas acima da quantidade da produção.
 */
class ProductionOrders extends BaseController
{
    private const CONSULTAR = '424.01';
    private const INSERIR = '424.02';
    private const ALTERAR = '424.03';
    private const RELATORIOS = '424.04';
    private const ETIQUETAS = '400.08';
    private const SITUACOES = ['A' => 'Não iniciada', 'N' => 'Em andamento', 'P' => 'Pausada', 'E' => 'Encerrada'];
    private const FILTRO_SITUACAO = ['abertas' => 'Abertas', 'A' => 'Não iniciadas', 'N' => 'Em andamento', 'P' => 'Pausadas', 'atrasadas' => 'Atrasadas', 'E' => 'Encerradas', '' => 'Todas'];
    private const ORDENACOES = ['codigo', 'cod_producao', 'produto_descricao', 'quantidade', 'situacao_calc', 'inicio', 'previsao', 'termino', 'urgente', 'responsavel_nome'];

    protected $context = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Ordens de produção',
            'controller' => '\App\Controllers\Ppcp\ProductionOrders',
            'method' => service('router')->methodName(),
            'situacoes' => self::FILTRO_SITUACAO,
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::CONSULTAR, 'ppcp/home')) {
            return $negado;
        }
        $this->context['styles'] = [
            '/plugins/toastr/toastr.min.css',
            '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
            '/plugins/select2/css/select2.min.css',
            '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
        ];
        $this->context['scripts'] = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js',
            '/plugins/toastr/toastr.min.js',
        ];
        $this->context['scripts_m'] = ['/dist/js/ppcp/production_orders/index.js'];
        return view('ppcp/production_orders/index', $this->context);
    }

    public function view($id)
    {
        if ($negado = sem_permissao(self::CONSULTAR, 'ppcp/production_orders')) {
            return $negado;
        }
        $this->context['id'] = (int) $id;
        $this->context['styles'] = ['/plugins/toastr/toastr.min.css'];
        $this->context['scripts'] = ['/plugins/toastr/toastr.min.js'];
        $this->context['scripts_m'] = ['/dist/js/ppcp/production_orders/view.js'];
        return view('ppcp/production_orders/view', $this->context);
    }

    /**
     * Nova ordem de produção (424.02), nos moldes do cadastro de produção do desktop (CadProducao): produto, roteiro do
     * produto ou do grupo, componentes, operações e pedidos numa página só. Grava pela API (POST /ordens_producao), o
     * mesmo serviço do Gerador de OPs (a segunda forma de criar, a partir do pedido de venda).
     */
    public function create()
    {
        if ($negado = sem_permissao(self::INSERIR, 'ppcp/production_orders')) {
            return $negado;
        }
        return $this->formulario('create');
    }

    /** Editar a ordem (424.03): PUT /ordens_producao/:id; com apontamento, a quantidade e os componentes ficam travados. */
    public function edit($id)
    {
        if ($negado = sem_permissao(self::ALTERAR, 'ppcp/production_orders')) {
            return $negado;
        }
        return $this->formulario('edit', (int) $id);
    }

    /** Duplicar (424.02): o formulário de nova ordem com o produto, a quantidade, o roteiro, os componentes e as operações da ordem, sem os pedidos. */
    public function duplicate($id)
    {
        if ($negado = sem_permissao(self::INSERIR, 'ppcp/production_orders')) {
            return $negado;
        }
        return $this->formulario('duplicate', (int) $id);
    }

    private function formulario(string $modo, int $id = 0)
    {
        $this->context['modo'] = $modo;
        $this->context['id'] = $id;
        $this->context['pagetitle'] = ['create' => 'Nova ordem de produção', 'edit' => 'Editar ordem de produção', 'duplicate' => 'Duplicar ordem de produção'][$modo];
        $this->context['styles'] = ['/plugins/toastr/toastr.min.css'];
        $this->context['scripts'] = ['/plugins/toastr/toastr.min.js'];
        $this->context['scripts_m'] = ['/dist/js/ppcp/production_orders/' . ($modo === 'edit' ? 'edit' : ($modo === 'duplicate' ? 'duplicate' : 'create')) . '.js'];
        return view('ppcp/production_orders/form', $this->context);
    }

    /**
     * Exporta as ordens com os filtros e a ordem da listagem.
     * GET ppcp/production_orders/exportar/{csv|xlsx|pdf}?texto=&situacao=&filial=&data_inicial=&data_final=&avancado=&colunas=&ordem=&direcao=
     * Com relatorio=periodo, o PDF é o "Produções por período" do desktop (u_relOrdemProducao): ver relatorioPeriodo().
     * Com relatorio=planilha (PDF e XLSX), a "Planilha diária de controle" do desktop: ver planilhaDiaria().
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::RELATORIOS, 'ppcp/production_orders')) {
            return $negado;
        }

        $g = fn($c) => trim((string) $this->request->getGet($c));
        if ($g('relatorio') === 'planilha') {
            return $this->planilhaDiaria($formato, $g);
        }
        $colunasGrid = preg_match('/^[a-z_,]+$/', $g('colunas')) ? explode(',', $g('colunas')) : [];
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), $colunasGrid, true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $situacao = array_key_exists($g('situacao'), self::FILTRO_SITUACAO) ? $g('situacao') : 'abertas';
        $query = [
            'texto' => $g('texto'), 'situacao' => $situacao, 'offset' => 0, 'limit' => -1,
            'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ];
        foreach (['filial', 'data_inicial', 'data_final', 'avancado'] as $campo) {
            if ($g($campo) !== '') $query[$campo] = $g($campo);
        }
        $porPeriodo = $formato === 'pdf' && $g('relatorio') === 'periodo';
        if ($porPeriodo) {
            $query['colunas'] = 'pedidos,clientes,vendedores';
        } elseif ($colunasGrid) {
            $query['colunas'] = implode(',', $colunasGrid);
        }

        $resposta = $this->curl->request('GET', 'ordens_producao/lista', ['http_errors' => false, 'timeout' => 120, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() === 403) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::CONSULTAR));
            return redirect()->to(base_url('ppcp/home'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das ordens de produção agora. Volte e tente novamente.');
        }

        $partes = [self::FILTRO_SITUACAO[$situacao]];
        if ($g('filial') !== '') $partes[] = 'Empresa: ' . ($g('filial_nome') !== '' ? $g('filial_nome') : $g('filial'));
        if ($g('data_inicial') !== '' || $g('data_final') !== '') {
            $data = fn($d) => $d !== '' ? date('d/m/Y', strtotime($d)) : '…';
            $partes[] = 'Início de ' . $data($g('data_inicial')) . ' a ' . $data($g('data_final'));
        }
        if ($g('texto') !== '') $partes[] = 'Busca: "' . $g('texto') . '"';
        if ($g('avancado') !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        $descricaoFiltros = implode(' · ', $partes);

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'ordens-de-producao-' . date('Ymd-Hi');
        $quantidade = fn($v) => number_format((float) $v, 3, ',', '.');
        $quantidadeCurta = fn($v) => rtrim(rtrim(number_format((float) $v, 3, ',', '.'), '0'), ',');
        $dataHora = fn($v) => !empty($v) ? date('d/m/Y H:i', strtotime($v)) : '';
        $situacaoTexto = fn($r) => (self::SITUACOES[$r->situacao_calc ?? ''] ?? '') . (($r->atrasada ?? 'N') === 'S' ? ' (atrasada)' : '');

        if ($porPeriodo) {
            return $this->relatorioPeriodo($exportacao, $dados->data, $descricaoFiltros, $situacaoTexto, $quantidadeCurta, $dataHora);
        }

        if ($formato === 'pdf') {
            $cores = ['A' => '#6c757d', 'N' => '#0069d9', 'P' => '#d39e00', 'E' => '#28a745'];
            $colunas = [
                ['titulo' => 'OP', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Produto', 'largura' => '33%'],
                ['titulo' => 'Quantidade', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '12%'],
                ['titulo' => 'Operações', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Início', 'largura' => '10%'],
                ['titulo' => 'Previsão', 'largura' => '10%'],
                ['titulo' => 'Responsável', 'largura' => '11%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo,
                ['texto' => $r->produto_descricao ?? '', 'sub' => 'Cód. ' . $r->produto . (!empty($r->referencia) ? ' · Ref. ' . $r->referencia : '') . (($r->urgente ?? 'N') === 'S' ? ' · URGENTE' : '')],
                $quantidadeCurta($r->quantidade) . ' ' . ($r->unidade ?? ''),
                ['texto' => $situacaoTexto($r), 'cor' => ($r->atrasada ?? 'N') === 'S' ? '#dc3545' : ($cores[$r->situacao_calc ?? 'A'] ?? '#6c757d')],
                ($r->ops_concluidas ?? 0) . '/' . ($r->ops_total ?? 0),
                $dataHora($r->inicio ?? ''),
                ($r->situacao ?? 'A') === 'E' ? $dataHora($r->termino ?? '') . ' (término)' : $dataHora($r->previsao ?? ''),
                $r->responsavel_nome ?? '',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Ordens de produção', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem da grid do usuário
        if ($colunasGrid) {
            $linhas = $exportacao->linhasDasColunas('ordens_producao', $colunasGrid, $dados->data, $colunasTexto, [
                'ordem' => fn($c) => [['OP', fn($r) => (int) $r->codigo, false]],
                'produto_op' => fn($c) => [
                    ['Cód. produto', fn($r) => (int) $r->produto, false],
                    ['Produto', fn($r) => $r->produto_descricao ?? '', false],
                    ['Unidade', fn($r) => $r->unidade ?? '', false],
                ],
                'situacao_op' => fn($c) => [['Situação', $situacaoTexto, false]],
                'progresso' => fn($c) => [
                    ['Operações finalizadas', fn($r) => (int) ($r->ops_concluidas ?? 0), false],
                    ['Total de operações', fn($r) => (int) ($r->ops_total ?? 0), false],
                ],
                'previsao' => fn($c) => [['Previsão', fn($r) => $dataHora($r->previsao ?? ''), false]],
                'data' => fn($c) => [[$c->rotulo, fn($r) => $dataHora($r->{$c->dado} ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Ordens de produção', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['OP', 'Código da produção', 'Cód. produto', 'Produto', 'Unidade', 'Quantidade', 'Situação', 'Urgente', 'Operações finalizadas', 'Total de operações', 'Início', 'Previsão', 'Término', 'Responsável']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                (int) $r->codigo, $r->cod_producao ?? '', (int) $r->produto, $r->produto_descricao ?? '', $r->unidade ?? '', (float) $r->quantidade,
                $situacaoTexto($r), ($r->urgente ?? 'N') === 'S' ? 'Sim' : 'Não', (int) ($r->ops_concluidas ?? 0), (int) ($r->ops_total ?? 0),
                $dataHora($r->inicio ?? ''), $dataHora($r->previsao ?? ''), $dataHora($r->termino ?? ''), $r->responsavel_nome ?? '',
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Ordens de produção', $linhas, $descricaoFiltros, [2], 'B2');
    }

    /**
     * Relatório por período em PDF, como o "Produções por período" do desktop: uma linha por ordem, com os pedidos,
     * clientes e vendedores de origem juntos, e os totais no fim (ordens abertas e encerradas e a quantidade a
     * produzir por unidade; unidades diferentes não são somadas).
     */
    private function relatorioPeriodo(Exportacao $exportacao, array $ordens, string $filtros, callable $situacao, callable $quantidade, callable $dataHora)
    {
        $encerradas = 0;
        $porUnidade = [];
        foreach ($ordens as $r) {
            $encerradas += ($r->situacao ?? 'A') === 'E' ? 1 : 0;
            $unidade = trim((string) ($r->unidade ?? '')) ?: 'sem unidade';
            $porUnidade[$unidade] = ($porUnidade[$unidade] ?? 0) + (float) $r->quantidade;
        }
        ksort($porUnidade);

        $corpo = view('ppcp/production_orders/relatorio_periodo_pdf', [
            'ordens' => $ordens, 'encerradas' => $encerradas, 'porUnidade' => $porUnidade,
            'situacao' => $situacao, 'quantidade' => $quantidade, 'dataHora' => $dataHora,
        ]);
        return $exportacao->pdf('ordens-de-producao-por-periodo-' . date('Ymd-Hi'), 'Ordens de produção por período', [], $ordens, $filtros, 'landscape', ['corpo' => $corpo]);
    }

    /**
     * Planilha diária de controle (relatorioPlanilhaDiariaPCP do desktop), com os dados da janela da listagem:
     * tipo_data (previsao, inicio, termino), data_inicial, data_final e celula, mais a busca, a empresa e o filtro
     * avançado da tela. Uma linha por pedido da ordem; os totais contam cada ordem uma vez.
     */
    private function planilhaDiaria(string $formato, callable $g)
    {
        if ($formato === 'csv') {
            throw PageNotFoundException::forPageNotFound();
        }
        $query = [];
        foreach (['tipo_data', 'data_inicial', 'data_final', 'celula', 'texto', 'filial', 'avancado'] as $campo) {
            if ($g($campo) !== '') $query[$campo] = $g($campo);
        }
        $resposta = $this->curl->request('GET', 'ordens_producao/planilha_diaria', ['http_errors' => false, 'timeout' => 120, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if ($status === 422 || $status === 403) {
            return $this->response->setStatusCode($status)->setBody(esc(strip_tags($dados->message ?? 'Não foi possível gerar a planilha com esses dados.')));
        }
        if ($status !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a planilha diária agora. Volte e tente novamente.');
        }

        $dia = fn($v) => !empty($v) ? date('d/m/Y', strtotime($v)) : '';
        $tipos = ['previsao' => 'Previsão', 'inicio' => 'Início', 'termino' => 'Término'];
        $partes = [($tipos[$g('tipo_data')] ?? 'Previsão') . ' de ' . $dia($g('data_inicial')) . ' a ' . $dia($g('data_final'))];
        if ($g('celula') !== '') $partes[] = 'Célula: ' . ($g('celula_nome') !== '' ? $g('celula_nome') : $g('celula'));
        if ($g('filial') !== '') $partes[] = 'Empresa: ' . ($g('filial_nome') !== '' ? $g('filial_nome') : $g('filial'));
        if ($g('texto') !== '') $partes[] = 'Busca: "' . $g('texto') . '"';
        if ($g('avancado') !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        $filtros = implode(' · ', $partes);

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'planilha-diaria-de-controle-' . date('Ymd-Hi');
        $titulo = 'Planilha diária de controle';
        if ($formato === 'pdf') {
            $corpo = view('ppcp/production_orders/planilha_diaria_pdf', [
                'linhas' => $dados->data, 'ordens' => (int) $dados->ordens, 'unidades' => $dados->unidades, 'data' => $dia,
                'outraData' => ['previsao' => ['campo' => 'previsao', 'rotulo' => 'Prev.'], 'termino' => ['campo' => 'termino', 'rotulo' => 'Térm.']][$g('tipo_data') ?: 'previsao'] ?? null,
                'quantidade' => fn($v) => rtrim(rtrim(number_format((float) $v, 3, ',', '.'), '0'), ','),
            ]);
            return $exportacao->pdf($arquivo, $titulo, [], [], $filtros, 'landscape', [
                'corpo' => $corpo, 'total' => false,
                'estilos' => 'table.lista td { padding: 3px 5px; font-size: 7pt; } table.lista th { padding: 4px 5px; font-size: 6.5pt; } .sub { font-size: 6pt; }',
            ]);
        }

        $linhas = [['Cliente', 'Marca', 'Pedido', 'Id. interna', 'Ordem', 'Cód. produto', 'Produto', 'Referência', 'Unidade', 'Quantidade', 'Célula de trabalho', 'Início', 'Previsão', 'Término']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->cliente ?? '', $r->marca ?? '', isset($r->pedido) ? (int) $r->pedido : '', isset($r->id_interna) ? (int) $r->id_interna : '', (int) $r->codigo,
                (int) $r->produto, $r->produto_descricao ?? '', $r->referencia ?? '', $r->unidade ?? '', (float) $r->quantidade,
                $r->celula ?? '', $dia($r->inicio ?? ''), $dia($r->previsao ?? ''), $dia($r->termino ?? ''),
            ];
        }
        // Os totais ficam em outra aba: ordem com mais de um pedido repete na lista e conta uma vez aqui
        $totais = [['Totais', 'Quantidade'], ['Total de produções', (int) $dados->ordens]];
        foreach ($dados->unidades as $u) {
            $totais[] = ['A produzir (' . ($u->unidade ?: 'sem unidade') . ')', (float) $u->quantidade];
        }
        return $exportacao->xlsxAbas($arquivo, $titulo, [
            'Planilha diária' => ['linhas' => $linhas, 'texto' => [1, 2, 7, 8, 9, 11], 'congelar' => 'A2'],
            'Totais' => ['linhas' => $totais, 'texto' => [1], 'congelar' => 'A2'],
        ], $filtros);
    }

    /**
     * Relatório da OP em PDF (como o relatorioModeloOrdemDeProducao do desktop): cabeçalho, componentes, roteiro de
     * operações com o código de barras de cada uma e o quadro de fechamento para preencher à mão.
     * A API registra a emissão e exige 424.10 na reimpressão.
     */
    public function relatorio($id)
    {
        if ($negado = sem_permissao(self::RELATORIOS, 'ppcp/production_orders')) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'ordens_producao/' . (int) $id . '/relatorio', ['http_errors' => false, 'timeout' => 60]);
        $op = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 403) {
            return $this->paginaAviso('Acesso negado', $op->message ?? 'Você não tem permissão para emitir este relatório.');
        }
        if ($resposta->getStatusCode() !== 200 || empty($op->codigo)) {
            return $this->paginaAviso('Relatório indisponível', strip_tags($op->message ?? 'Não foi possível montar o relatório da ordem de produção agora.'));
        }

        $corpo = view('ppcp/production_orders/relatorio_op', ['op' => $op, 'situacoes' => self::SITUACOES, 'barras' => fn($t) => self::codigoBarras($t)]);
        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('ordem-de-producao-' . $op->codigo, 'Ordem de produção ' . $op->codigo, [], [],
            'Ordem ' . $op->codigo . ' · ' . (($op->reimpressao ?? false) ? 'reimpressão' : 'primeira emissão'), 'portrait',
            ['corpo' => $corpo, 'estilos' => self::ESTILOS_RELATORIO, 'total' => 1]);
    }

    /**
     * Etiquetas do produto da OP em PDF (como uImpressaoEtiquetaOrdemProducao do desktop). Só gera o PDF: a impressão é
     * registrada (etiquetas_producoes) quando o usuário confirma na tela. Exige 703.01 quando as já impressas + as novas
     * passam da quantidade da OP.
     * GET ppcp/production_orders/etiquetas/:id?quantidade=&por_etiqueta=&modelo=a4|termica
     */
    public function etiquetas($id)
    {
        if ($negado = sem_permissao(self::ETIQUETAS, 'ppcp/production_orders')) {
            return $negado;
        }
        $quantidade = max(1, min(10000, (int) $this->request->getGet('quantidade')));
        $porEtiqueta = (float) str_replace(',', '.', (string) $this->request->getGet('por_etiqueta'));
        $modelo = $this->request->getGet('modelo') === 'termica' ? 'termica' : 'a4';

        $info = $this->curl->request('GET', 'ordens_producao/' . (int) $id . '/etiquetas', ['http_errors' => false]);
        $op = json_decode((string) $info->getBody());
        if ($info->getStatusCode() !== 200 || empty($op->codigo)) {
            return $this->paginaAviso('Etiquetas indisponíveis', strip_tags($op->message ?? 'Não foi possível carregar a ordem de produção agora.'));
        }
        // Gerar o PDF não registra nada: a impressão só é registrada no "Confirmar impressão" da tela (POST /ordens_producao/:id/etiquetas).
        // A regra do 703.01 vale também para gerar o PDF.
        if (empty($op->pode_exceder) && ((int) ($op->impressas ?? 0) + $quantidade) > (float) ($op->quantidade ?? 0)) {
            return $this->paginaAviso('Acesso negado', 'As etiquetas já impressas (' . (int) $op->impressas . ') mais as que deseja imprimir (' . $quantidade . ') passam da quantidade da produção.<br><br>' . aviso_permissao('703.01'));
        }

        $html = view('ppcp/production_orders/etiquetas_pdf', [
            'op' => $op, 'quantidade' => $quantidade, 'porEtiqueta' => $porEtiqueta > 0 ? $porEtiqueta : 1, 'modelo' => $modelo,
            'barras' => fn($t) => self::codigoBarras($t, $modelo === 'termica' ? 1.1 : 1.2, 34),
        ]);
        $opcoes = new Options();
        $opcoes->set('defaultFont', 'DejaVu Sans');
        $opcoes->set('isRemoteEnabled', false);
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        // Térmica: 100 x 70 mm por etiqueta; A4: 2 colunas x 7 linhas
        $pdf->setPaper($modelo === 'termica' ? [0, 0, 283.46, 198.43] : 'A4', 'portrait');
        $pdf->render();
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="etiquetas-op-' . (int) $id . '.pdf"')
            ->setBody($pdf->output());
    }

    private function paginaAviso(string $titulo, string $mensagem)
    {
        $voltar = base_url('ppcp/production_orders');
        return $this->response->setStatusCode(200)->setBody('<!doctype html><html lang="pt-br"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' . esc($titulo) . '</title>'
            . '<style>body{font-family:system-ui,Arial,sans-serif;background:#f4f6f9;color:#343a40;margin:0;padding:24px}.c{max-width:640px;margin:40px auto;background:#fff;border-radius:8px;padding:24px;box-shadow:0 1px 3px rgba(0,0,0,.12)}h1{font-size:1.25rem;margin-top:0}a{color:#3d5170}</style></head>'
            . '<body><div class="c"><h1>' . esc($titulo) . '</h1><p>' . strip_tags($mensagem, '<br><b><small><strong>') . '</p><p><a href="' . $voltar . '">Voltar para as ordens de produção</a></p></div></body></html>');
    }

    /**
     * Código de barras Code 128 (conjunto B) em HTML para o Dompdf: uma tabela de barras pretas e brancas.
     * $modulo é a largura de cada módulo em pt e $altura a altura das barras em pt.
     */
    public static function codigoBarras(string $texto, float $modulo = 0.9, float $altura = 28): string
    {
        $padroes = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112'];
        $texto = preg_replace('/[^\x20-\x7E]/', '', $texto);
        $codigos = [104];
        $soma = 104;
        foreach (str_split($texto) as $i => $c) {
            $v = ord($c) - 32;
            $codigos[] = $v;
            $soma += $v * ($i + 1);
        }
        $codigos[] = $soma % 103;
        $codigos[] = 106;
        $celulas = '';
        foreach ($codigos as $codigo) {
            foreach (str_split($padroes[$codigo]) as $j => $largura) {
                $cor = $j % 2 === 0 ? '#000' : '#fff';
                $celulas .= '<td style="width:' . round($largura * $modulo, 2) . 'pt;background:' . $cor . ';height:' . $altura . 'pt;padding:0"></td>';
            }
        }
        $quieta = '<td style="width:' . (10 * $modulo) . 'pt;padding:0"></td>';
        return '<table class="barras" style="border-collapse:collapse;border-spacing:0;margin:0 auto"><tr>' . $quieta . $celulas . $quieta . '</tr></table>';
    }

    private const ESTILOS_RELATORIO = '
        .op-bloco { margin-bottom: 10px; }
        .op-bloco h3 { font-size: 9pt; text-transform: uppercase; color: #3d5170; border-bottom: 1px solid #3d5170; margin: 8px 0 4px; padding-bottom: 2px; }
        .op-dados td { padding: 2px 6px 2px 0; vertical-align: top; font-size: 8pt; }
        .op-dados .rot { color: #6c757d; width: 22%; }
        .op-tabela { width: 100%; border-collapse: collapse; font-size: 7.5pt; }
        .op-tabela th { background: #eef1f5; text-align: left; padding: 3px 4px; border-bottom: 1px solid #c9d1db; }
        .op-tabela td { padding: 3px 4px; border-bottom: 1px solid #e3e7ec; vertical-align: middle; }
        .op-tabela .num { text-align: right; white-space: nowrap; }
        .op-preencher td { border: 1px solid #adb5bd; height: 18pt; font-size: 7.5pt; padding: 2px 4px; vertical-align: top; color: #6c757d; }
        .barras-texto { font-size: 6.5pt; text-align: center; letter-spacing: 1px; }
        .assinatura { border-top: 1px solid #343a40; text-align: center; font-size: 7pt; padding-top: 2px; }
    ';
}
