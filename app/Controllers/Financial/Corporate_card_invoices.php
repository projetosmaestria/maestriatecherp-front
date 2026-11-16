<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cartões corporativos > Faturas: listagem das faturas dos cartões e a tela da fatura (itens, fechar,
 * reabrir, encargos/tarifas/estornos, pagar total ou parcial, estornar o pagamento, conferir pelo arquivo do banco e o
 * PDF da fatura). Os dados vêm da API /cartao_corporativo/faturas; as regras e as permissões são conferidas lá.
 */
class Corporate_card_invoices extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Pagamentos > 1035 - Cartões corporativos
    private const PERMISSAO_CONSULTAR = '1035.01';
    private const PERMISSAO_RELATORIOS = '1035.05';

    private const ORDENACOES = ['codigo', 'competencia', 'fechamento', 'vencimento', 'total', 'pago', 'saldo_levado', 'situacao'];
    public const SITUACOES = ['aberta' => 'Aberta', 'fechada' => 'Fechada', 'parcial' => 'Paga em parte', 'paga' => 'Paga'];
    public const TIPOS = ['compra' => 'Compra', 'parcela' => 'Parcela', 'encargo' => 'Encargo', 'tarifa' => 'Tarifa/anuidade', 'estorno' => 'Estorno/crédito', 'saldo' => 'Saldo anterior'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Faturas do cartão corporativo',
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
            return redirect()->to(base_url('financial/corporate_card_invoices'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/corporate_card_invoices') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/financial/corporate_card_invoices/index.js';
        return $this->tela('financial/corporate_card_invoices/index');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/corporate_card_invoices/view.js';
        $this->context['id'] = (int) $id;
        return $this->tela('financial/corporate_card_invoices/view');
    }

    /**
     * Exporta as faturas com os mesmos filtros, filtro avançado e ordem da listagem.
     * GET financial/corporate_card_invoices/exportar/{csv|xlsx|pdf}?texto=&cartao=&cartao_texto=&situacao=&vencimento_inicial=
     *     &vencimento_final=&avancado=&avancado_texto=&colunas=&ordem=&direcao=&ids=
     * `ids` (selecionados na grid) limita a exportação a essas faturas.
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
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'vencimento';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $ids = array_values(array_filter(array_map('intval', explode(',', $g('ids'))), fn($v) => $v > 0));
        $filtros = array_filter([
            'texto' => $g('texto'),
            'cartao' => ctype_digit($g('cartao')) ? $g('cartao') : '',
            'situacao' => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            'vencimento_inicial' => $data('vencimento_inicial'),
            'vencimento_final' => $data('vencimento_final'),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');

        $consulta = $formato === 'pdf' ? '' : $colunas;
        $resposta = $this->curl->request('GET', 'cartao_corporativo/faturas', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $consulta]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das faturas agora. Volte e tente novamente.');
        }
        $registros = $ids ? array_values(array_filter($dados->data, fn($r) => in_array((int) $r->id, $ids, true))) : $dados->data;

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'faturas-cartao-corporativo-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $g('cartao_texto'), $g('avancado_texto'), count($ids));
        $situacao = fn($r) => self::SITUACOES[$r->situacao ?? ''] ?? (string) ($r->situacao ?? '');
        $competencia = fn($r) => self::competencia($r->competencia ?? '');
        $periodo = fn($r) => self::data($r->inicio ?? null) . ' a ' . self::data($r->fechamento ?? null);

        if ($formato === 'pdf') {
            $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
            $colunasPdf = [
                ['titulo' => 'Fatura', 'largura' => '30%'],
                ['titulo' => 'Período das compras', 'largura' => '17%'],
                ['titulo' => 'Vencimento', 'largura' => '9%'],
                ['titulo' => 'Situação', 'largura' => '11%'],
                ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Pago', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Saldo levado', 'largura' => '11%', 'classe' => 'num'],
            ];
            $soma = ['total' => 0, 'pago' => 0, 'saldo' => 0];
            $linhas = array_map(function ($r) use ($moeda, $situacao, $competencia, $periodo, &$soma) {
                $soma['total'] += (float) $r->total;
                $soma['pago'] += (float) $r->pago;
                $soma['saldo'] += (float) $r->saldo_levado;
                return [
                    ['texto' => 'Fatura ' . $competencia($r), 'sub' => (string) ($r->cartao_nome ?? '') . ($r->titulo ? ' · título ' . $r->titulo : '')],
                    $periodo($r), self::data($r->vencimento ?? null), $situacao($r), $moeda($r->total), $moeda($r->pago),
                    (float) $r->saldo_levado != 0 ? $moeda($r->saldo_levado) : '',
                ];
            }, $registros);
            $linhas[] = [['texto' => 'Totais', 'sub' => count($registros) . ' fatura(s)'], '', '', '', $moeda($soma['total']), $moeda($soma['pago']), $moeda($soma['saldo'])];
            return $exportacao->pdf($arquivo, 'Faturas do cartão corporativo', $colunasPdf, $linhas, $descricaoFiltros, 'landscape', ['total' => count($registros)]);
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('cartoes_corporativos_faturas', explode(',', $colunas), $registros, $colunasTexto, [
                'fatura' => fn($c) => [['Fatura', $competencia, false], ['Cartão', fn($r) => (string) ($r->cartao_nome ?? ''), false]],
                'periodo' => fn($c) => [[$c->rotulo, $periodo, false]],
                'situacao_fatura' => fn($c) => [[$c->rotulo, $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Faturas do cartão corporativo', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Cartão', 'Fatura', 'Início', 'Fechamento', 'Vencimento', 'Situação', 'Total', 'Pago', 'Saldo levado', 'Título']];
        foreach ($registros as $r) {
            $linhas[] = [(int) $r->id, (string) ($r->cartao_nome ?? ''), $competencia($r), self::data($r->inicio ?? null), self::data($r->fechamento ?? null),
                self::data($r->vencimento ?? null), $situacao($r), (float) $r->total, (float) $r->pago, (float) $r->saldo_levado, $r->titulo ? (int) $r->titulo : ''];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Faturas do cartão corporativo', $linhas, $descricaoFiltros, [], 'C2');
    }

    /**
     * PDF da fatura (GET financial/corporate_card_invoices/pdf/{id}): cabeçalho padrão dos relatórios (logo e dados da
     * empresa), período, fechamento, vencimento, situação, itens por data e os totais por tipo, pagamento e saldo levado.
     */
    public function pdf($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'cartao_corporativo/faturas/' . (int) $id, ['http_errors' => false]);
        $f = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 404) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($resposta->getStatusCode() !== 200 || !isset($f->itens)) {
            return $this->response->setStatusCode($resposta->getStatusCode() ?: 502)->setBody(strip_tags($f->message ?? 'Não foi possível gerar o PDF da fatura agora.'));
        }
        $cartao = $f->cartao_dados ?? null;
        $nomeCartao = trim(($cartao->descricao ?? 'Cartão') . (!empty($cartao->final) ? ' final ' . $cartao->final : ''));
        $titulo = 'Fatura ' . self::competencia($f->competencia) . ' - ' . $nomeCartao;
        $corpo = view('financial/corporate_card_invoices/pdf_corpo', [
            'f' => $f, 'cartao' => $cartao, 'nomeCartao' => $nomeCartao,
            'situacao' => self::SITUACOES[$f->situacao] ?? $f->situacao, 'tipos' => self::TIPOS,
            'data' => fn($d) => self::data($d), 'moeda' => fn($v) => number_format((float) $v, 2, ',', '.'),
            'competencia' => fn($c) => self::competencia($c),
        ]);
        $estilos = '.fat-resumo{width:100%;border-collapse:collapse;margin-bottom:8px}.fat-resumo td{border:1px solid #d1d5db;padding:4px 6px;vertical-align:top}'
            . '.fat-resumo .rot{color:#6b7280;font-size:7pt}.fat-resumo .val{font-size:9pt;font-weight:bold}.neg{color:#b91c1c}.fat-aviso{margin:6px 0;color:#6b7280}';
        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('fatura-' . ($cartao->final ?? $f->cartao) . '-' . $f->competencia, $titulo, [], [],
            'Período das compras: ' . self::data($f->inicio) . ' a ' . self::data($f->fechamento), 'portrait',
            ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($f->itens)]);
    }

    private function descreverFiltros(array $f, string $cartaoTexto, string $avancadoTexto, int $selecionadas): string
    {
        $partes = [];
        if ($selecionadas) $partes[] = $selecionadas . ' fatura(s) selecionada(s)';
        if (isset($f['cartao'])) $partes[] = 'Cartão: ' . ($cartaoTexto !== '' ? $cartaoTexto : $f['cartao']);
        if (isset($f['situacao'])) $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        if (isset($f['vencimento_inicial']) || isset($f['vencimento_final'])) {
            $partes[] = 'Vencimento: ' . (isset($f['vencimento_inicial']) ? self::data($f['vencimento_inicial']) : 'início') . ' a ' . (isset($f['vencimento_final']) ? self::data($f['vencimento_final']) : 'hoje');
        }
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todas as faturas';
    }

    // AAAA-MM -> MM/AAAA
    private static function competencia($c): string
    {
        return preg_match('/^(\d{4})-(\d{2})$/', (string) $c, $m) ? $m[2] . '/' . $m[1] : (string) $c;
    }

    // Datas "0000-00-00" ficam em branco
    private static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
