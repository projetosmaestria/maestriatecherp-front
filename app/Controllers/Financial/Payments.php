<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use App\Libraries\TitulosPlanilha;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Pagamentos (contas a pagar): listagem em grade ou em cards (o essencial para pagar:
 * vencimento, valor, chave PIX do fornecedor e aprovação) e formulário único de criar/editar/visualizar.
 * Contrato da API: api/docs/faturamento_app_whatsapp.md (seção 2).
 */
class Payments extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Pagamentos > Lançamentos/baixas > 115 - Geral
    private const PERMISSAO_CONSULTAR = '115.01';
    private const PERMISSAO_NOVO = '115.02';
    private const PERMISSAO_ALTERAR = '115.03';
    private const PERMISSAO_EXCLUIR = '115.04';
    private const PERMISSAO_RELATORIOS = '115.05';
    private const PERMISSAO_APROVAR = '115.16';
    // Aba Financeiro > Pagamentos > 152 - Alterar tipos de pagamento (alteração dinâmica; 143.03/.04/.05 conferidas na API)
    private const PERMISSAO_ALTERACAO_DINAMICA = '152.01';

    private const SITUACOES = ['pendentes' => 'A pagar', 'pagos' => 'Pagos', 'perdidos' => 'Perdidos', 'todos' => 'Todos (a pagar, pagos e perdidos)'];
    private const ORDENACOES = ['codigo', 'documento', 'fornecedor', 'vencimento', 'valor', 'liberado_pagamento', 'filial'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Pagamentos",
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
            return redirect()->to(base_url('financial/payments'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/payments') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/financial/payments/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        $this->context['pode_alterar_lote'] = has_permission(self::PERMISSAO_ALTERACAO_DINAMICA);
        return $this->tela('financial/payments/index');
    }

    /**
     * Financeiro > Pagamentos > Alteração dinâmica (desktop: Pagamentos > Alterar tipos de pagamento, 152.01): a própria
     * listagem de Pagamentos com o painel da alteração aberto (marcados ou todos os filtrados). A API confere de novo.
     */
    public function alteracaoDinamica() {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERACAO_DINAMICA)) {
            return $negado;
        }
        $this->context['abrir_alteracao'] = true;
        $this->context['pagetitle'] = 'Alteração dinâmica dos pagamentos';
        return $this->index();
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/payments/create.js';
        return $this->tela('financial/payments/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/payments/edit.js';
        $this->context['id'] = (int) $id;
        return $this->tela('financial/payments/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/payments/view.js';
        $this->context['id'] = (int) $id;
        return $this->tela('financial/payments/form');
    }

    /**
     * Exporta os títulos com os mesmos filtros e ordem da listagem.
     * planilha=rateios (uma linha por parte do rateio) ou cheques (uma linha por cheque usado no pagamento): XLSX e CSV.
     * GET financial/payments/exportar/{csv|xlsx|pdf}?texto=&situacao=&aprovado=&filial=&data_inicial=&data_final=&ordem=&direcao=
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

        $filtros = $this->filtros();
        // Ordem: os campos fixos ou uma das colunas escolhidas na grade (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'vencimento';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $query = array_filter(array_diff_key($filtros, ['avancado_texto' => 1]), fn($v) => $v !== '');
        $query['situacao'] = $filtros['situacao'];
        if ($colunas !== '') $query['colunas'] = $colunas;
        if ($filtros['data_inicial'] !== '' || $filtros['data_final'] !== '') {
            $query['tipo_data'] = 'vencimento';
        }
        $planilha = (string) $this->request->getGet('planilha');
        if ($formato !== 'pdf' && in_array($planilha, ['rateios', 'cheques'], true)) {
            unset($query['colunas']);
            $query['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $direcao]]);
            return TitulosPlanilha::gerar($this->curl, $this->response, 'P', $planilha, $formato, $query, $this->descreverFiltros($filtros));
        }
        $resposta = $this->curl->request('GET', 'contas_pagar/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge($query, [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de pagamentos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'pagamentos-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Fornecedor', 'largura' => '27%'],
                ['titulo' => 'Documento', 'largura' => '13%'],
                ['titulo' => 'Vencimento', 'largura' => '9%'],
                ['titulo' => 'Valor', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Chave PIX', 'largura' => '15%'],
                ['titulo' => 'Aprovação', 'largura' => '12%'],
                ['titulo' => 'Situação', 'largura' => '8%'],
            ];
            $total = 0;
            $linhas = array_map(function ($t) use (&$total) {
                $total += (float) ($t->valor ?? 0);
                [$nome, $razao] = $this->fornecedor($t);
                return [
                    $t->codigo,
                    ['texto' => $nome, 'sub' => $razao !== $nome ? $razao : ''],
                    ['texto' => (string) ($t->documento ?? ''), 'sub' => !empty($t->numero_nf) ? 'NF ' . $t->numero_nf : ''],
                    self::data($t->vencimento ?? null),
                    self::moeda($t->valor ?? 0),
                    trim((string) ($t->chave_pix ?? '')),
                    ['texto' => $this->aprovacao($t), 'sub' => $this->aprovacaoDetalhe($t)],
                    $this->situacao($t),
                ];
            }, $dados->data);
            $descricaoFiltros .= ' · Total: ' . self::moeda($total);
            return $exportacao->pdf($arquivo, 'Relação de pagamentos', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grade
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contas_pagar', explode(',', $colunas), $dados->data, $colunasTexto, [
                'fornecedor'  => fn($c) => [
                    ['Fornecedor', fn($t) => $this->fornecedor($t)[0], false],
                    ['Razão social', fn($t) => $this->fornecedor($t)[1], false],
                    ['Documento', fn($t) => (string) ($t->documento ?? ''), true],
                ],
                'vencimento'  => fn($c) => [['Vencimento', fn($t) => self::data($t->vencimento ?? null), false], ['Situação', fn($t) => $this->situacao($t), false]],
                'valor'       => fn($c) => [['Valor', fn($t) => (float) ($t->valor ?? 0), false]],
                'aprovacao'   => fn($c) => [
                    ['Aprovação', fn($t) => $this->aprovacao($t), false],
                    ['Aprovado', fn($t) => !empty($t->aprovado) ? 'Sim' : 'Não', false],
                    ['Aprovado por', fn($t) => $t->aprovador->nome ?? '', false],
                    ['Data da aprovação', fn($t) => self::dataHora($t->data_aprovacao ?? null), false],
                ],
                'faturamento' => fn($c) => [['Faturamento (nº NF)', fn($t) => (string) ($t->numero_nf ?? ''), true]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Pagamentos', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [[
            'Código', 'Empresa', 'Fornecedor', 'Razão social', 'Chave PIX', 'Documento', 'Parcela', 'Faturamento (nº NF)',
            'Lançamento', 'Vencimento', 'Valor', 'Valor pago', 'Data do pagamento', 'Situação', 'Aprovação', 'Aprovado', 'Aprovado por', 'Data da aprovação',
            'Competência', 'Histórico',
        ]];
        foreach ($dados->data as $t) {
            [$nome, $razao] = $this->fornecedor($t);
            $linhas[] = [
                $t->codigo,
                is_object($t->filial ?? null) ? ($t->filial->codigo ?? '') : ($t->filial ?? ''),
                $nome,
                $razao,
                trim((string) ($t->chave_pix ?? '')),
                (string) ($t->documento ?? ''),
                $t->parcela ?? '',
                $t->numero_nf ?? '',
                self::data($t->data_lancamento ?? null),
                self::data($t->vencimento ?? null),
                (float) ($t->valor ?? 0),
                (float) ($t->valor_pago ?? 0),
                self::data($t->data_pagamento ?? null),
                $this->situacao($t),
                $this->aprovacao($t),
                !empty($t->aprovado) ? 'Sim' : 'Não',
                $t->aprovador->nome ?? '',
                self::dataHora($t->data_aprovacao ?? null),
                (string) ($t->competencia ?? ''),
                self::historico($t->historico ?? ''),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Pagamentos', $linhas, $descricaoFiltros, [5, 6], 'D2');
    }

    /** Detalhes da baixa em PDF (Mais ações > Detalhes da baixa > Imprimir). A API confere a 120.08 e a visibilidade. */
    public function baixa($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'contas_pagar/' . (int) $id . '/baixa', ['http_errors' => false, 'timeout' => 60]);
        $d = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($d->titulos)) {
            return $this->erroTexto($resposta->getStatusCode(), $d->message ?? 'Não foi possível montar os detalhes da baixa agora.');
        }
        $corpo = view('financial/payments/relatorio_baixa', ['d' => $d, 'moeda' => fn($v) => self::moeda($v), 'data' => fn($v) => self::data($v)]);
        $titulo = $d->titulos[0];
        $descricao = 'Título ' . $titulo->codigo . ($titulo->documento !== '' ? ' · documento ' . $titulo->documento : '') . ' · pago em ' . self::data($d->data_pagamento);
        return (new Exportacao($this->curl))->pdf('detalhes-baixa-' . (int) $id, 'Detalhes da baixa', [], [], $descricao, 'landscape', [
            'corpo' => $corpo, 'estilos' => Cash_summary::ESTILOS_RELATORIO, 'total' => count($d->titulos),
        ]);
    }

    /** Cheques de terceiros do pagamento, no CSV do SAX desktop (115.20): repassa o arquivo da API. */
    public function chequesCsv($id)
    {
        $resposta = $this->curl->request('GET', 'contas_pagar/' . (int) $id . '/cheques_csv', ['http_errors' => false, 'timeout' => 60]);
        if ($resposta->getStatusCode() !== 200) {
            $d = json_decode((string) $resposta->getBody());
            return $this->erroTexto($resposta->getStatusCode(), $d->message ?? 'Não foi possível exportar os cheques agora.');
        }
        $nome = preg_match('/filename="(CHEQUES_SAX_\d{6}\.csv)"/', $resposta->getHeaderLine('Content-Disposition'), $m) ? $m[1] : 'CHEQUES_SAX_' . date('dmy') . '.csv';
        return $this->response->setContentType('text/csv; charset=windows-1252')
            ->setHeader('Content-Disposition', 'attachment; filename="' . $nome . '"')
            ->setBody((string) $resposta->getBody());
    }

    private function erroTexto(int $status, string $mensagem)
    {
        return $this->response->setStatusCode($status === 200 ? 502 : $status)->setContentType('text/plain; charset=UTF-8')
            ->setBody(html_entity_decode(strip_tags(str_replace('<br>', ' ', $mensagem)), ENT_QUOTES, 'UTF-8'));
    }

    private function filtros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        return [
            'texto'        => $g('texto'),
            'situacao'     => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : 'pendentes',
            'aprovado'     => in_array($g('aprovado'), ['S', 'N'], true) ? $g('aprovado') : '',
            'filial'       => ctype_digit($g('filial')) ? $g('filial') : '',
            // Como o desktop: sem os títulos agrupados/desmembrados em outro título, salvo pedido
            'agrupamento'  => in_array($g('agrupamento'), ['originadores', 'todos'], true) ? $g('agrupamento') : 'gerado',
            'data_inicial' => $data('data_inicial'),
            'data_final'   => $data('data_final'),
            'avancado'     => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [self::SITUACOES[$f['situacao']]];
        if ($f['aprovado'] !== '') $partes[] = $f['aprovado'] === 'S' ? 'Aprovados' : 'Aguardando aprovação';
        if ($f['filial'] !== '') $partes[] = 'Empresa ' . $f['filial'];
        if ($f['agrupamento'] !== 'gerado') $partes[] = $f['agrupamento'] === 'originadores' ? 'Só os agrupados' : 'Com os agrupados';
        if ($f['data_inicial'] !== '' || $f['data_final'] !== '') {
            $partes[] = 'Vencimento ' . trim(self::data($f['data_inicial']) . ' a ' . self::data($f['data_final']), ' a');
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    /** [nome em destaque, razão social] do fornecedor do título. */
    private function fornecedor($t): array
    {
        $fantasia = self::textoValido($t->fornecedor_nome ?? ($t->fornecedor->nome_fantasia ?? ''));
        $razao = self::textoValido($t->fornecedor_razao_social ?? ($t->fornecedor->razao_social ?? ''));
        return [$fantasia ?: $razao, $razao];
    }

    // Aprovação por alçada (t->alcada na resposta de GET /contas_pagar): situação da cadeia no lugar de Aprovado/Aguardando
    private const SITUACOES_ALCADA = ['A' => 'A aprovar', 'P' => 'Pendente', 'R' => 'Reprovado', 'AP' => 'Autorizado', 'X' => 'Fora da alçada'];

    private function aprovacao($t): string
    {
        $a = $t->alcada ?? null;
        if (!empty($a->situacao)) {
            $texto = 'Alçada: ' . (self::SITUACOES_ALCADA[$a->situacao] ?? $a->situacao);
            if (in_array($a->situacao, ['A', 'P'], true) && (($a->nivel_atual ?? '') !== '' || ($a->nivel_exigido ?? '') !== '')) {
                $texto .= ' · ' . ($a->nivel_atual ?: '?') . '/' . ($a->nivel_exigido ?: '?');
            }
            if (!empty($a->sem_aprovador)) $texto .= ' · sem aprovador';
            if (!empty($a->prazo_vencido)) $texto .= ' · prazo vencido';
            return $texto;
        }
        return !empty($t->aprovado) ? 'Aprovado' : 'Aguardando';
    }

    /** Linha secundária da aprovação no PDF: quem aprovou (fora da alçada) ou o prazo de decisão (na alçada). */
    private function aprovacaoDetalhe($t): string
    {
        $a = $t->alcada ?? null;
        if (!empty($a->situacao)) {
            if (!empty($a->prazo_sla)) return 'decidir até ' . self::dataHora($a->prazo_sla);
            return $a->situacao === 'AP' ? self::dataHora($t->data_aprovacao ?? null) : '';
        }
        return !empty($t->aprovado) ? trim(($t->aprovador->nome ?? '') . ' ' . self::dataHora($t->data_aprovacao ?? null)) : '';
    }

    private function situacao($t): string
    {
        if ((float) ($t->valor_pago ?? 0) > 0 || self::data($t->data_pagamento ?? null) !== '') {
            return 'Pago';
        }
        if (self::data($t->inadimplencia ?? null) !== '') return 'Perdido';
        $venc = substr((string) ($t->vencimento ?? ''), 0, 10);
        if ($venc !== '' && $venc < date('Y-m-d')) return 'Vencido';
        if ($venc === date('Y-m-d')) return 'Vence hoje';
        return 'A vencer';
    }

    private static function historico($valor): string
    {
        if (is_object($valor) && isset($valor->data) && is_array($valor->data)) {
            return trim(implode('', array_map('chr', $valor->data)));
        }
        return trim((string) $valor);
    }

    private static function textoValido($texto): string
    {
        $texto = trim((string) $texto);
        return preg_match('/[\p{L}\p{N}]/u', $texto) ? $texto : '';
    }

    private static function data($data): string
    {
        $data = substr((string) $data, 0, 10);
        return $data && $data > '1900-01-01' && strtotime($data) ? date('d/m/Y', strtotime($data)) : '';
    }

    private static function dataHora($data): string
    {
        return $data && strtotime($data) ? date('d/m/Y H:i', strtotime($data)) : '';
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
