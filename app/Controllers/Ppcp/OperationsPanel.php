<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * PPCP > Operações/Apontamentos: a consulta de operações do SAX desktop (TFRM_ConsultaOperacao) em duas visões —
 * "Lista" (grid com filtros, filtro avançado, colunas escolhidas, exportação, prévia com apontamentos/entradas/paradas e
 * o menu "Mais ações") e "Kanban" (quadro por situação). Os dados vêm da API (controllers/ppcp/operacoes_apontamento.js:
 * GET /operacoes/painel/lista, /filtros, /:id/resumo; o quadro usa GET /operacoes/painel), que aplica as empresas
 * liberadas e, sem a 400.12, só as OPs do próprio usuário.
 *
 * Permissões (Aba PPCP > Cadastro > 400 - Lista de Operações): .01 Consultar, .03 Imprimir (exportar), .05 Apontamento
 * chão de fábrica (abrir o apontamento direto), .06 Alterar recurso, .07 Alterar célula, .08 Imprimir etiquetas,
 * .10 Iniciar/Finalizar (apontar selecionadas); 424.03 Substituir produto da OP e 424.05 Solicitar transferência.
 */
class OperationsPanel extends BaseController
{
    private const CONSULTAR = '400.01';
    private const IMPRIMIR = '400.03';
    private const SITUACOES = ['NAO INICIADA' => 'Não iniciada', 'EM ANDAMENTO' => 'Em andamento', 'PAUSADA' => 'Pausada', 'FINALIZADO' => 'Finalizada'];
    private const FILTRO_SITUACAO = ['' => 'Todas', 'nao_iniciada' => 'Não iniciadas', 'em_andamento' => 'Em andamento', 'pausada' => 'Pausadas', 'finalizada' => 'Finalizadas'];
    private const FILTRO_SITUACAO_OP = ['' => 'Todas as ordens', 'A' => 'Ordens abertas', 'E' => 'Ordens encerradas'];
    private const CAMPOS_DATA = ['inicio_previsto' => 'Início previsto', 'fim_previsto' => 'Fim previsto', 'inicio_real' => 'Início real', 'termino_real' => 'Término real'];
    private const ORDENACOES = ['producao', 'cod_producao', 'produto', 'produto_descricao', 'situacao', 'situacao_op', 'cod_barras', 'operacao', 'operacao_codigo', 'prioridade',
        'tempo_previsto', 'tempo_gasto', 'produzido', 'perdido', 'recurso', 'celula', 'quantidade_op', 'inicio_previsto', 'fim_previsto', 'inicio_real', 'termino_real'];

    protected $context = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Operações/Apontamentos',
            'controller' => '\App\Controllers\Ppcp\OperationsPanel',
            'method' => service('router')->methodName(),
            'situacoes' => self::FILTRO_SITUACAO,
            'situacoesOp' => self::FILTRO_SITUACAO_OP,
            'camposData' => self::CAMPOS_DATA,
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Listagem (visões Lista e Kanban). */
    public function index()
    {
        if ($negado = sem_permissao(self::CONSULTAR, 'ppcp/home')) {
            return $negado;
        }
        $versao = fn($arquivo) => $arquivo . '?v=' . (@filemtime(FCPATH . ltrim($arquivo, '/')) ?: time());
        $this->context['styles'] = [
            '/plugins/toastr/toastr.min.css',
            '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
            '/plugins/select2/css/select2.min.css',
            '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
            $versao('/dist/css/ppcp_operacoes.css'),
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
        $this->context['scripts_m'] = [$versao('/dist/js/ppcp/operations_panel/index.js')];
        return view('ppcp/operations_panel', $this->context);
    }

    /**
     * Exporta as operações com os filtros e a ordem da listagem (todos os registros, não só a página).
     * GET ppcp/operations_panel/exportar/{csv|xlsx|pdf}?texto=&celula=&recurso=&situacao=&situacao_op=&etapa_atual=&produto=
     *     &cod_producao=&producao=&campo_data=&data_inicial=&data_final=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::IMPRIMIR, 'ppcp/operations_panel')) {
            return $negado;
        }

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunasGrid = preg_match('/^[a-z_,]+$/', $g('colunas')) ? explode(',', $g('colunas')) : [];
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), $colunasGrid, true) ? $g('ordem') : 'producao';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $situacao = array_key_exists($g('situacao'), self::FILTRO_SITUACAO) ? $g('situacao') : '';
        $situacaoOp = array_key_exists($g('situacao_op'), self::FILTRO_SITUACAO_OP) ? $g('situacao_op') : '';
        $campoData = array_key_exists($g('campo_data'), self::CAMPOS_DATA) ? $g('campo_data') : 'inicio_previsto';
        $query = [
            'texto' => $g('texto'), 'situacao' => $situacao, 'situacao_op' => $situacaoOp, 'campo_data' => $campoData,
            'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ];
        foreach (['celula', 'recurso', 'etapa_atual', 'produto', 'cod_producao', 'producao', 'data_inicial', 'data_final', 'avancado'] as $campo) {
            if ($g($campo) !== '') $query[$campo] = $g($campo);
        }
        if ($colunasGrid) $query['colunas'] = implode(',', $colunasGrid);

        $resposta = $this->curl->request('GET', 'operacoes/painel/lista', ['http_errors' => false, 'timeout' => 180, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() === 403) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::CONSULTAR));
            return redirect()->to(base_url('ppcp/home'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das operações agora. Volte e tente novamente.');
        }

        // Filtros aplicados, na mesma ordem da tela
        $partes = [];
        if ($g('texto') !== '') $partes[] = 'Busca: "' . $g('texto') . '"';
        if ($g('celula') !== '') $partes[] = 'Célula: ' . ($g('celula_nome') !== '' ? $g('celula_nome') : $g('celula'));
        if ($g('recurso') !== '') $partes[] = 'Recurso: ' . ($g('recurso_nome') !== '' ? $g('recurso_nome') : $g('recurso'));
        $partes[] = 'Situação: ' . self::FILTRO_SITUACAO[$situacao];
        $partes[] = self::FILTRO_SITUACAO_OP[$situacaoOp];
        if (in_array($g('etapa_atual'), ['S', '1', 'true'], true)) $partes[] = 'Somente a etapa atual';
        if ($g('produto') !== '') $partes[] = 'Produto: ' . ($g('produto_nome') !== '' ? $g('produto_nome') : $g('produto'));
        if ($g('producao') !== '') $partes[] = 'Ordem ' . $g('producao');
        if ($g('cod_producao') !== '') $partes[] = 'Código da produção: ' . $g('cod_producao');
        if ($g('data_inicial') !== '' || $g('data_final') !== '') {
            $data = fn($d) => $d !== '' ? date('d/m/Y', strtotime($d)) : '…';
            $partes[] = self::CAMPOS_DATA[$campoData] . ' de ' . $data($g('data_inicial')) . ' a ' . $data($g('data_final'));
        }
        if ($g('avancado') !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        $descricaoFiltros = implode(' · ', $partes);

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'operacoes-apontamentos-' . date('Ymd-Hi');
        $quantidade = fn($v) => rtrim(rtrim(number_format((float) $v, 3, ',', '.'), '0'), ',');
        $dataHora = fn($v) => !empty($v) && substr((string) $v, 0, 4) > '1900' ? date('d/m/Y H:i', strtotime($v)) : '';
        $situacaoTexto = fn($r) => self::SITUACOES[$r->situacao ?? ''] ?? ($r->situacao ?? '');
        $situacaoOpTexto = fn($r) => ($r->situacao_op ?? '') === 'E' ? 'Encerrada' : 'Aberta';

        if ($formato === 'pdf') {
            $cores = ['NAO INICIADA' => '#6c757d', 'EM ANDAMENTO' => '#0069d9', 'PAUSADA' => '#d39e00', 'FINALIZADO' => '#28a745'];
            $colunas = [
                ['titulo' => 'Produção', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Produto', 'largura' => '25%'],
                ['titulo' => 'Situação', 'largura' => '9%'],
                ['titulo' => 'Operação', 'largura' => '19%'],
                ['titulo' => 'Previsto', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Realizado', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Produzido', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Perdido', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Recurso / célula', 'largura' => '15%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->producao, 'sub' => !empty($r->cod_producao) && (string) $r->cod_producao !== (string) $r->producao ? 'Prod. ' . $r->cod_producao : ''],
                ['texto' => $r->produto_descricao ?? '', 'sub' => 'Cód. ' . $r->produto . (!empty($r->referencia) ? ' · Ref. ' . $r->referencia : '')],
                ['texto' => $situacaoTexto($r), 'cor' => $cores[$r->situacao ?? ''] ?? '#6c757d'],
                ['texto' => ($r->prioridade ?? '') . '. ' . ($r->operacao ?? ''), 'sub' => 'Cód. barras ' . ($r->cod_barras ?? '') . ' · Operação ' . ($r->operacao_codigo ?? '')],
                $r->tempo_previsto ?? '',
                $r->tempo_gasto ?? '',
                $quantidade($r->produzido ?? 0),
                $quantidade($r->perdido ?? 0),
                ['texto' => $r->recurso ?? '', 'sub' => $r->celula ?? ''],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Operações/Apontamentos', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem da grid do usuário
        if ($colunasGrid) {
            $linhas = $exportacao->linhasDasColunas('ppcp_operacoes', $colunasGrid, $dados->data, $colunasTexto, [
                'ordem' => fn($c) => [['Produção', fn($r) => (int) $r->producao, false]],
                'produto_op' => fn($c) => [['Descrição do produto', fn($r) => $r->produto_descricao ?? '', false]],
                'situacao_operacao' => fn($c) => [['Situação', $situacaoTexto, false]],
                'situacao_op' => fn($c) => [['Situação da ordem', $situacaoOpTexto, false]],
                'data' => fn($c) => [[$c->rotulo, fn($r) => $dataHora($r->{$c->dado} ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Operações e apontamentos', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Produção', 'Código da produção', 'Produto', 'Descrição do produto', 'Situação', 'Cód. barras', 'Operação', 'Descrição da operação', 'Prioridade',
            'Previsto', 'Realizado', 'Produzido', 'Perdido', 'Recurso', 'Célula', 'Situação da ordem']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                (int) $r->producao, $r->cod_producao ?? '', (int) $r->produto, $r->produto_descricao ?? '', $situacaoTexto($r), $r->cod_barras ?? '',
                (int) ($r->operacao_codigo ?? 0), $r->operacao ?? '', (int) ($r->prioridade ?? 0), $r->tempo_previsto ?? '', $r->tempo_gasto ?? '',
                (float) ($r->produzido ?? 0), (float) ($r->perdido ?? 0), $r->recurso ?? '', $r->celula ?? '', $situacaoOpTexto($r),
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Operações e apontamentos', $linhas, $descricaoFiltros, [2, 6], 'B2');
    }

    private const RELATORIOS = [
        'operacoes' => 'Relatório de operações',
        'producao_final' => 'Relatório de produção final',
        'externa_pendente' => 'Produção externa pendente',
        'externa_pagamentos' => 'Produção externa com dados financeiros',
    ];
    private const ESTILOS_RELATORIO = '
        .grupo { margin-bottom: 10px; page-break-inside: auto; }
        table.cab-grupo { width: 100%; border-collapse: collapse; background: #e3f5f4; margin-bottom: 2px; }
        table.cab-grupo td { padding: 4px 6px; }
        table.cab-grupo tr.sub td { font-size: 7pt; color: #4b5563; padding-top: 0; }
        table.cab-grupo.fornecedor { margin-bottom: 8px; }
        tr.movimentos td { background: #fff !important; }
        table.mini { width: 100%; border-collapse: collapse; margin: 2px 0 4px; font-size: 7pt; }
        table.lista table.mini th, table.mini th { background: none; text-align: left; color: #3d5170; font-size: 7pt; text-transform: none; letter-spacing: 0; border-bottom: 1px solid #c4c9d0; padding: 2px 4px; }
        table.lista table.mini th.direita { text-align: right; }
        table.lista table.mini td, table.mini td { background: #fff !important; padding: 2px 4px; border-bottom: 1px dotted #dde2e8; }
        .totais { text-align: right; padding: 4px 6px; border-top: 1px solid #3d5170; }
        .resumo { margin-top: 8px; padding: 6px 8px; border: 1px solid #3d5170; background: #f3f6fa; }
        .vazio { text-align: center; padding: 12px; color: #6b7280; }';

    /**
     * Os 4 relatórios do SAX desktop (u_relOperacoes), em PDF com o modelo includes/relatorio_pdf.php (400.03), sem corte
     * de linhas. Até 1.000 linhas a tela abre o PDF na hora; acima disso agenda pelo padrão das exportações
     * (Notificacoes::exportar → processarExportacao, que chama este mesmo método com Exportacao::$destinoPadrao, grava o
     * arquivo e avisa pelo sino).
     * GET ppcp/operations_panel/exportar/relatorio/pdf?tipo=operacoes|producao_final|externa_pendente|externa_pagamentos
     *     &filial=&tipo_celula=&producao=&situacao_operacao=&fornecedor=&celula=&tipo_apontamento=&situacao_op=&apon_inicio=
     *     &apon_fim=&produto=&prod_inicio=&prod_fim=&recurso=&contrato_pedido= (+ *_nome para descrever os filtros)
     */
    public function relatorio()
    {
        if ($negado = sem_permissao(self::IMPRIMIR, 'ppcp/operations_panel')) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $tipo = $g('tipo');
        if (!isset(self::RELATORIOS[$tipo])) {
            throw PageNotFoundException::forPageNotFound();
        }
        $campos = ['filial', 'tipo_celula', 'producao', 'situacao_operacao', 'fornecedor', 'celula', 'tipo_apontamento', 'situacao_op',
            'apon_inicio', 'apon_fim', 'produto', 'prod_inicio', 'prod_fim', 'recurso', 'contrato_pedido'];
        $query = [];
        foreach ($campos as $campo) {
            if ($g($campo) !== '') $query[$campo] = $g($campo);
        }
        // Em segundo plano (arquivo gravado em disco) não há navegador esperando: a API pode levar mais tempo
        $segundoPlano = Exportacao::$destinoPadrao !== null;
        $resposta = $this->curl->request('GET', 'operacoes/relatorio/' . $tipo, ['http_errors' => false, 'timeout' => $segundoPlano ? 1800 : 180, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar o relatório.')) . ' Volte, ajuste os filtros e gere de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || empty($dados->success)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o relatório agora. Volte e tente novamente.');
        }

        // Filtros aplicados, como o "Filtro:" do desktop
        $data = fn($d) => $d !== '' ? date('d/m/Y', strtotime($d)) : '…';
        $nome = fn($c) => $g($c . '_nome') !== '' ? $g($c . '_nome') : $g($c);
        $partes = [];
        if ($g('filial') !== '') $partes[] = 'Empresa: ' . $nome('filial');
        if ($g('producao') !== '') $partes[] = 'Ordem de produção: ' . $g('producao');
        $partes[] = 'Tipo de célula: ' . (['I' => 'interna', 'E' => 'externa'][$g('tipo_celula')] ?? 'todas');
        if ($g('celula') !== '') $partes[] = 'Célula: ' . $nome('celula');
        if ($g('situacao_op') !== '') $partes[] = 'Situação da ordem: ' . (['A' => 'aberta', 'E' => 'encerrada'][$g('situacao_op')] ?? $g('situacao_op'));
        if ($g('situacao_operacao') !== '') $partes[] = 'Situação da operação: ' . mb_strtolower(self::SITUACOES[$g('situacao_operacao')] ?? $g('situacao_operacao'));
        if ($g('fornecedor') !== '') $partes[] = 'Fornecedor: ' . $nome('fornecedor');
        if ($tipo !== 'producao_final') $partes[] = ['entrada' => 'Somente entradas', 'saida' => 'Somente saídas'][$g('tipo_apontamento')] ?? 'Entradas e saídas';
        if ($g('apon_inicio') !== '' || $g('apon_fim') !== '') $partes[] = 'Apontamento de ' . $data($g('apon_inicio')) . ' a ' . $data($g('apon_fim'));
        if ($g('prod_inicio') !== '' || $g('prod_fim') !== '') $partes[] = 'Produção de ' . $data($g('prod_inicio')) . ' a ' . $data($g('prod_fim'));
        if ($g('produto') !== '') $partes[] = 'Produto: ' . $nome('produto');
        if ($g('recurso') !== '') $partes[] = 'Recurso: ' . $nome('recurso');
        if ($g('contrato_pedido') !== '') $partes[] = 'Contrato/pedido: ' . $g('contrato_pedido');

        // O Dompdf precisa de mais memória e tempo que o padrão. Na hora (até 1.000 linhas) bastam 1 GB e 5 min; em
        // segundo plano o processarExportacao() já liberou mais (2 GB, sem limite de tempo) e não é reduzido aqui.
        if (!$segundoPlano) {
            ini_set('memory_limit', '1024M');
            set_time_limit(300);
        }
        $total = $tipo === 'operacoes' ? count($dados->ordens ?? []) : ($tipo === 'producao_final' ? count($dados->produtos ?? []) : count($dados->linhas ?? []));
        $corpo = view('ppcp/relatorio_operacoes_corpo', ['tipo' => $tipo, 'dados' => $dados]);
        return (new Exportacao($this->curl))->pdf(
            str_replace('_', '-', 'relatorio-' . $tipo) . '-' . date('Ymd-Hi'),
            self::RELATORIOS[$tipo],
            [],
            [],
            implode(' · ', $partes),
            $tipo === 'producao_final' ? 'portrait' : 'landscape',
            ['corpo' => $corpo, 'estilos' => self::ESTILOS_RELATORIO, 'total' => $total]
        );
    }

    /**
     * PDF (100 × 70 mm) das etiquetas dos retalhos apontados no fechamento da operação. O nome no topo é o da empresa da
     * ordem de produção (vem da API em nome_fantasia); sem ele, o da empresa do login.
     */
    public function etiquetaRetalho()
    {
        if ($negado = sem_permissao(self::CONSULTAR, 'ppcp/home')) {
            return $negado;
        }
        $rawRetalhos = $this->request->getPost('retalhos') ?? $this->request->getGet('retalhos');
        $retalhosList = [];

        if (!empty($rawRetalhos)) {
            if (is_string($rawRetalhos)) {
                $decoded = json_decode($rawRetalhos, true);
                if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                    $retalhosList = $decoded;
                }
            } elseif (is_array($rawRetalhos)) {
                $retalhosList = $rawRetalhos;
            }
        }

        $empresaSessao = trim((string) (session()->get('empresa')['nome'] ?? ''));
        $etiquetas = [];
        foreach ($retalhosList as $item) {
            $codigo = trim((string)($item['codigo'] ?? ''));
            $descricao = trim((string)($item['descricao'] ?? 'Retalho de produção'));

            // Código - Nome do Cliente
            $codCli = trim((string)($item['cliente_codigo'] ?? ''));
            $nomeCli = trim((string)($item['cliente_nome'] ?? ''));
            $clienteCompleto = '';
            if ($codCli !== '' && $nomeCli !== '') {
                $clienteCompleto = $codCli . ' - ' . $nomeCli;
            } elseif ($nomeCli !== '') {
                $clienteCompleto = $nomeCli;
            } elseif ($codCli !== '') {
                $clienteCompleto = $codCli;
            } elseif (!empty($item['cliente'])) {
                $clienteCompleto = trim((string)$item['cliente']);
            }
            if (mb_strlen($clienteCompleto) > 36) {
                $clienteCompleto = mb_substr($clienteCompleto, 0, 33) . '...';
            }

            $obra = trim((string)($item['obra'] ?? ''));
            if (mb_strlen($obra) > 52) {
                $obra = mb_substr($obra, 0, 49) . '...';
            }

            $cidade = trim((string)($item['cliente_cidade'] ?? ($item['cidade'] ?? '')));
            if (mb_strlen($cidade) > 32) {
                $cidade = mb_substr($cidade, 0, 29) . '...';
            }

            // Código e descrição do produto dividida de forma segura em 2 linhas
            if ($codigo !== '' && $descricao !== '') {
                $descProdCompleta = $codigo . ' - ' . $descricao;
            } else {
                $descProdCompleta = $descricao !== '' ? $descricao : $codigo;
            }

            $descParts = explode("\n", wordwrap($descProdCompleta, 38, "\n"));
            $descLinha1 = $descParts[0] ?? '';
            if (mb_strlen($descLinha1) > 46) {
                $descLinha1 = mb_substr($descLinha1, 0, 43) . '...';
            }
            $descLinha2 = '';
            if (count($descParts) > 1) {
                $descLinha2 = trim(implode(' ', array_slice($descParts, 1)));
                if (mb_strlen($descLinha2) > 58) {
                    $descLinha2 = mb_substr($descLinha2, 0, 55) . '...';
                }
            }

            // Empresa da OP (decisão 4: sem nome fixo); sem ela, a empresa do login
            $nomeFantasia = trim((string)($item['nome_fantasia'] ?? ($item['empresa_nome_fantasia'] ?? ($item['empresa'] ?? ''))));
            if ($nomeFantasia === '') {
                $nomeFantasia = $empresaSessao;
            }

            $etiquetas[] = [
                'nome_fantasia' => $nomeFantasia,
                'empresa_nome_fantasia' => $nomeFantasia,
                'cliente' => $clienteCompleto,
                'op' => trim((string)($item['producao'] ?? ($item['op'] ?? ''))),
                'obra' => $obra,
                'cidade' => $cidade,
                'uf' => trim((string)($item['cliente_uf'] ?? ($item['uf'] ?? ''))),
                'codigo_produto' => $codigo,
                'descricao_produto' => $descProdCompleta,
                'desc_linha1' => $descLinha1,
                'desc_linha2' => $descLinha2,
                'quantidade' => (float)($item['quantidade'] ?? 1),
                'unidade' => (string)($item['unidade'] ?? 'UN')
            ];
        }

        $html = view('ppcp/etiqueta_retalho', ['etiquetas' => $etiquetas, 'nome_fantasia' => $empresaSessao]);

        $options = new Options();
        $options->set('isHtml5ParserEnabled', true);
        $options->set('isRemoteEnabled', true);
        $options->set('defaultFont', 'Helvetica');

        $dompdf = new Dompdf($options);
        // Dimensões 100mm x 70mm em pontos (283.46pt x 198.42pt)
        $dompdf->setPaper([0, 0, 283.46, 198.42], 'portrait');
        $dompdf->loadHtml($html);
        $dompdf->render();

        return $this->response
            ->setHeader('Content-Type', 'application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="etiqueta_retalho.pdf"')
            ->setBody($dompdf->output());
    }
}
