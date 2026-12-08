<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Financeiro > Movimentação > Resumo de caixa/balcão (permissão 155): listagem das sessões de caixa com os saldos
 * calculados na hora, prévia, visualização com as seções do caixa, ações (transferências, encerrar, estornar o
 * encerramento, excluir) e os relatórios: detalhado, simplificado, recibo de resumo em 80 colunas, operações de cartão
 * (80 colunas e A4) (de uma sessão),
 * por tipo de recebimento e o saldo dos caixas (o PDF da exportação). Contrato: rota /caixa_balcao da API
 * (controllers/financeiro/caixa_balcao.js). O Movimento de caixa (Cash_movement) usa os relatórios daqui com a 156.02.
 */
class Cash_summary extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Permissões de Acesso > Aba Financeiro > Movimentação > 155 - Resumo dos caixas
    private const CONSULTAR = '155.01';
    private const TRANSFERIR = '155.02';
    private const ESTORNAR = '155.03';
    private const EXCLUIR = '155.04';
    // ... > 156 - Movimento de caixa
    private const RELATORIO_MOVIMENTO = '156.02';

    private const SITUACOES = ['A' => 'Aberto', 'F' => 'Fechado', 'E' => 'Encerrado'];
    private const TIPOS_DATA = ['abertura' => 'Abertura', 'fechamento' => 'Fechamento', 'encerramento' => 'Encerramento'];
    private const ESPECIES = [
        'dinheiro' => 'Dinheiro', 'cheque_recebido' => 'Cheques recebidos', 'cartao' => 'Cartão', 'pix' => 'Pix',
        'cheque_emitido' => 'Cheques emitidos', 'credito_cliente' => 'Crédito de clientes', 'credito_fornecedor' => 'Crédito com fornecedores',
    ];
    private const ORDENACOES = ['codigo', 'caixa', 'operador', 'situacao', 'empresa', 'data_abertura', 'data_fechamento', 'data_encerramento'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Resumo de caixa/balcão',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::CONSULTAR, 'financial/home')) {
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
        $this->scripts_m[] = '/dist/js/financial/cash_summary/index.js';
        $this->context['pode_excluir'] = has_permission(self::EXCLUIR);
        return $this->tela('financial/cash_summary/index');
    }

    public function view($id)
    {
        if ($negado = sem_permissao(self::CONSULTAR, 'financial/home')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/cash_summary/view.js';
        $this->context['id'] = (string) $id;
        return $this->tela('financial/cash_summary/view');
    }

    /**
     * Exporta as sessões com os filtros e a ordem da listagem. O PDF é o relatório "Saldo dos caixas".
     * GET financial/cash_summary/exportar/{csv|xlsx|pdf}?texto=&situacao=&tipo_data=&data_inicial=&data_final=&filial=&caixa=&operador=&avancado=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::CONSULTAR, 'financial/cash_summary')) {
            return $negado;
        }

        $filtros = $this->filtros();
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'codigo';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $query = $this->query($filtros);
        if ($colunas !== '') $query['colunas'] = $colunas;
        $resposta = $this->curl->request('GET', 'caixa_balcao/', [
            'http_errors' => false,
            'timeout' => 180,
            'query' => array_merge($query, ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() === 403) {
            return $this->response->setStatusCode(403)->setBody(strip_tags(str_replace('<br>', "\n", $dados->message ?? 'Sem permissão.')));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos caixas agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'caixas-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            return $this->pdfSaldos($exportacao, $arquivo, $dados, $descricao);
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('caixa_balcao', explode(',', $colunas), $dados->data, $colunasTexto, [
                'sessao' => fn($c) => [
                    ['Sessão', fn($s) => (int) $s->codigo, false],
                    ['Caixa', fn($s) => trim(($s->caixa ?? '') . ' - ' . ($s->caixa_nome ?? ''), ' -'), false],
                ],
                'operador' => fn($c) => [['Operador', fn($s) => (string) ($s->operador_nome ?? ''), false]],
                'situacao' => fn($c) => [['Situação', fn($s) => self::SITUACOES[$s->situacao ?? ''] ?? '', false]],
                'data_hora' => fn($c) => [[$c->rotulo, fn($s) => $c->dado === 'data_fechamento' && ($s->situacao ?? '') === 'A' ? '' : self::dataHora($s->{$c->dado} ?? null, $s->{str_replace('data_', 'hora_', $c->dado)} ?? null), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Caixas', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }

        $cabecalho = ['Sessão', 'Caixa', 'Empresa', 'Operador', 'Situação', 'Abertura', 'Fechamento', 'Encerramento'];
        foreach (self::ESPECIES as $rotulo) $cabecalho[] = $rotulo;
        array_push($cabecalho, 'Total do caixa', 'Transferências (líquido)', 'Transferido no encerramento');
        $linhas = [$cabecalho];
        foreach ($dados->data as $s) {
            $linha = [
                (int) $s->codigo,
                trim(($s->caixa ?? '') . ' - ' . ($s->caixa_nome ?? ''), ' -'),
                (string) ($s->empresa ?? ''),
                (string) ($s->operador_nome ?? ''),
                self::SITUACOES[$s->situacao ?? ''] ?? '',
                self::dataHora($s->data_abertura ?? null, $s->hora_abertura ?? null),
                ($s->situacao ?? '') === 'A' ? '' : self::dataHora($s->data_fechamento ?? null, $s->hora_fechamento ?? null),
                self::dataHora($s->data_encerramento ?? null, $s->hora_encerramento ?? null),
            ];
            foreach (array_keys(self::ESPECIES) as $k) $linha[] = (float) ($s->{'saldo_' . $k} ?? 0);
            $linha[] = (float) ($s->saldo_total ?? 0);
            $linha[] = (float) ($s->transferencias ?? 0);
            $linha[] = (float) ($s->transferido_encerramento ?? 0);
            $linhas[] = $linha;
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Caixas', $linhas, $descricao, [], 'C2');
    }

    /**
     * Relatórios de uma sessão (PDF): detalhado, simplificado, o recibo de resumo em 80 colunas e as operações de
     * cartão (comprovante em 80 colunas, como o resumo da maquininha, e a conferência em A4).
     * GET financial/cash_summary/relatorio/{id}/{detalhado|simplificado|recibo|cartoes|cartoes_a4}. Do Resumo (155.01)
     * ou do próprio caixa no Movimento (156.02); a API confere de novo (o caixa precisa ser do usuário sem a 155.01).
     */
    public function relatorio($id, $tipo = 'detalhado')
    {
        if (!in_array($tipo, ['detalhado', 'simplificado', 'recibo', 'cartoes', 'cartoes_a4'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (!has_permission(self::CONSULTAR) && ($negado = sem_permissao(self::RELATORIO_MOVIMENTO, 'financial/cash_movement'))) {
            return $negado;
        }
        if ($tipo === 'cartoes' || $tipo === 'cartoes_a4') {
            return $this->relatorioCartoes($id, $tipo === 'cartoes');
        }
        $resposta = $this->curl->request('GET', 'caixa_balcao/' . rawurlencode((string) $id) . '/relatorio', ['http_errors' => false, 'timeout' => 120]);
        $d = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || empty($d->sessao)) {
            return $this->falhaRelatorio($resposta->getStatusCode(), $d);
        }

        if ($tipo === 'recibo') {
            return $this->recibo80($d);
        }

        $s = $d->sessao;
        $titulo = $tipo === 'detalhado' ? 'Movimento do caixa (detalhado)' : 'Movimento do caixa (simplificado)';
        $corpo = view('financial/cash_summary/relatorio_sessao', ['d' => $d, 'detalhado' => $tipo === 'detalhado', 'especies' => self::ESPECIES]);
        $filtros = sprintf('Sessão %s · %s · operador %s · %s', $s->id ?? $s->codigo, $s->caixa_nome ?? '', $s->operador_nome ?? '', self::SITUACOES[$s->situacao] ?? '');
        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('caixa-' . ($s->id ?? 'sessao') . '-' . $tipo, $titulo, [], [], $filtros, 'portrait', [
            'corpo' => $corpo,
            'estilos' => self::ESTILOS_RELATORIO,
            'total' => 1,
        ]);
    }

    /** GET financial/cash_summary/tipo_recebimento?<filtros da listagem> — caixas por tipo de recebimento (PDF). */
    public function tipo_recebimento()
    {
        if ($negado = sem_permissao(self::CONSULTAR, 'financial/cash_summary')) {
            return $negado;
        }
        $filtros = $this->filtros();
        $resposta = $this->curl->request('GET', 'caixa_balcao/relatorios/tipo_recebimento', [
            'http_errors' => false, 'timeout' => 180, 'query' => $this->query($filtros),
        ]);
        $d = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($d->data)) {
            return $this->falhaRelatorio($resposta->getStatusCode(), $d);
        }
        $corpo = view('financial/cash_summary/relatorio_tipo_recebimento', ['d' => $d]);
        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('caixas-tipo-recebimento-' . date('Ymd-Hi'), 'Caixas por tipo de recebimento', [], [], $this->descreverFiltros($filtros), 'landscape', [
            'corpo' => $corpo,
            'estilos' => self::ESTILOS_RELATORIO,
            'total' => (int) $d->total,
        ]);
    }

    // ------------------------------------------------------------------ apoio

    public const ESTILOS_RELATORIO = '
        h2.secao { font-size: 10pt; color: #3d5170; margin: 12px 0 5px; border-bottom: 1px solid #dde2e8; padding-bottom: 2px; }
        table.dados { width: 100%; border-collapse: collapse; margin-bottom: 4px; }
        table.dados td { padding: 3px 6px; vertical-align: top; }
        table.dados td.rotulo { color: #6b7280; width: 18%; }
        table.saldos { width: 100%; border-collapse: collapse; }
        table.saldos td { border: 1px solid #dde2e8; padding: 5px 6px; width: 25%; }
        table.saldos td small { display: block; color: #6b7280; font-size: 7pt; }
        table.saldos td strong { font-size: 10pt; }
        tr.total td { font-weight: bold; background: #eef2f7 !important; border-top: 1px solid #9aa5b1; }
        .vazio { color: #6b7280; font-style: italic; margin: 2px 0 6px; }
        .neg { color: #b42318; }
    ';

    private function pdfSaldos(Exportacao $exportacao, string $arquivo, $dados, string $descricao)
    {
        $corpo = view('financial/cash_summary/relatorio_saldos', ['d' => $dados, 'especies' => self::ESPECIES]);
        return $exportacao->pdf($arquivo, 'Saldo dos caixas', [], [], $descricao, 'landscape', [
            'corpo' => $corpo,
            'estilos' => self::ESTILOS_RELATORIO,
            'total' => (int) ($dados->total ?? count($dados->data)),
        ]);
    }

    /**
     * Recibo de resumo do caixa em 80 colunas (impressora térmica, ~80 mm), no espírito do ReciboResumoCaixa.fr3 do
     * desktop: empresa, caixa, operador, abertura, fechamento, impressão e os saldos por espécie.
     */
    private function recibo80($d)
    {
        $html = view('financial/cash_summary/recibo_80', ['d' => $d, 'especies' => self::ESPECIES, 'usuario' => session()->get('user_data')['nome'] ?? '']);
        $opcoes = new Options();
        $opcoes->set('defaultFont', 'DejaVu Sans Mono');
        $opcoes->set('isRemoteEnabled', false);
        // Largura de 80 mm (226,77 pt); a altura acompanha o conteúdo (bobina contínua)
        $linhas = 30 + count(self::ESPECIES) + (empty($d->saldos) ? 2 : 0);
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper([0, 0, 226.77, max(330, $linhas * 11)]);
        $pdf->render();
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="recibo-caixa-' . ($d->sessao->id ?? '') . '.pdf"')
            ->setBody($pdf->output());
    }

    /**
     * Operações de cartão do caixa (GET /caixa_balcao/:id/cartoes): valor, NSU e autorização de cada operação,
     * agrupadas por cartão de cada conta. Em 80 colunas (bobina, como o resumo da maquininha) ou em A4 (com cliente e
     * título de cada operação, para a conferência).
     */
    private function relatorioCartoes($id, bool $bobina)
    {
        $resposta = $this->curl->request('GET', 'caixa_balcao/' . rawurlencode((string) $id) . '/cartoes', ['http_errors' => false, 'timeout' => 120]);
        $d = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || empty($d->sessao)) {
            return $this->falhaRelatorio($resposta->getStatusCode(), $d);
        }
        $s = $d->sessao;
        if ($bobina) {
            $html = view('financial/cash_summary/cartoes_80', ['d' => $d, 'usuario' => session()->get('user_data')['nome'] ?? '']);
            $opcoes = new Options();
            $opcoes->set('defaultFont', 'DejaVu Sans Mono');
            $opcoes->set('isRemoteEnabled', false);
            // 80 mm de largura; a altura acompanha o conteúdo (cabeçalho + 2 linhas por grupo + 3 por operação)
            $linhas = 34;
            foreach ($d->grupos ?? [] as $g) {
                $linhas += 4 + 3 * count($g->operacoes ?? []);
            }
            $pdf = new Dompdf($opcoes);
            $pdf->loadHtml($html, 'UTF-8');
            $pdf->setPaper([0, 0, 226.77, max(330, $linhas * 11)]);
            $pdf->render();
            return $this->response->setContentType('application/pdf')
                ->setHeader('Content-Disposition', 'inline; filename="cartoes-caixa-' . ($s->id ?? '') . '.pdf"')
                ->setBody($pdf->output());
        }
        $corpo = view('financial/cash_summary/relatorio_cartoes', ['d' => $d]);
        $filtros = sprintf('Sessão %s · %s · operador %s · %s', $s->id ?? $s->codigo, $s->caixa_nome ?? '', $s->operador_nome ?? '', self::SITUACOES[$s->situacao] ?? '');
        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('caixa-' . ($s->id ?? 'sessao') . '-cartoes', 'Operações de cartão do caixa', [], [], $filtros, 'portrait', [
            'corpo' => $corpo,
            'estilos' => self::ESTILOS_RELATORIO,
            'total' => (int) ($d->quantidade ?? 0),
        ]);
    }

    private function falhaRelatorio(int $status, $dados)
    {
        $mensagem = strip_tags(str_replace(['<br>', '<br/>', '&gt;'], ["\n", "\n", '>'], (string) ($dados->message ?? '')));
        if ($status === 403) return $this->response->setStatusCode(403)->setContentType('text/plain; charset=utf-8')->setBody($mensagem ?: 'Você não tem permissão para emitir este relatório.');
        if ($status === 404) return $this->response->setStatusCode(404)->setContentType('text/plain; charset=utf-8')->setBody($mensagem ?: 'Caixa não encontrado.');
        if ($status === 422) return $this->response->setStatusCode(422)->setContentType('text/plain; charset=utf-8')->setBody(($mensagem ?: 'Filtro inválido.') . ' Volte, ajuste o filtro e emita de novo.');
        return $this->response->setStatusCode(502)->setContentType('text/plain; charset=utf-8')->setBody('Não foi possível montar o relatório agora. Volte e tente novamente.');
    }

    private function filtros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        $lista = fn($nome) => implode(',', array_filter(array_map('intval', explode(',', $g($nome)))));
        $situacao = implode(',', array_intersect(array_map('trim', explode(',', strtoupper($g('situacao')))), array_keys(self::SITUACOES)));
        return [
            'texto' => $g('texto'),
            'situacao' => $situacao,
            'tipo_data' => array_key_exists($g('tipo_data'), self::TIPOS_DATA) ? $g('tipo_data') : 'abertura',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'filial' => $lista('filial'),
            'caixa' => $lista('caixa'),
            'operador' => $lista('operador'),
            'avancado' => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
    }

    /** Parâmetros da API a partir dos filtros (o texto do filtro avançado também vai, para a API descrever). */
    private function query(array $f): array
    {
        $q = array_filter($f, fn($v) => $v !== '');
        if ($f['data_inicial'] === '' && $f['data_final'] === '') unset($q['tipo_data']);
        return $q;
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        $partes[] = $f['situacao'] !== '' ? 'Situação: ' . implode(', ', array_map(fn($s) => self::SITUACOES[$s], explode(',', $f['situacao']))) : 'Todas as situações';
        if ($f['data_inicial'] !== '' || $f['data_final'] !== '') {
            $partes[] = self::TIPOS_DATA[$f['tipo_data']] . ' ' . trim(self::data($f['data_inicial']) . ' a ' . self::data($f['data_final']), ' a');
        }
        if ($f['filial'] !== '') $partes[] = 'Empresa ' . $f['filial'];
        if ($f['caixa'] !== '') $partes[] = 'Caixa ' . $f['caixa'];
        if ($f['operador'] !== '') $partes[] = 'Operador ' . $f['operador'];
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    public static function data($data): string
    {
        $data = substr((string) $data, 0, 10);
        return $data && $data > '1900-01-01' && strtotime($data) ? date('d/m/Y', strtotime($data)) : '';
    }

    public static function dataHora($data, $hora = null): string
    {
        $texto = self::data($data);
        return $texto !== '' ? trim($texto . ' ' . substr((string) $hora, 0, 5)) : '';
    }

    public static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
