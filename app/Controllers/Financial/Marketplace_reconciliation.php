<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Conciliação marketplace (Mercado Livre, Shopee, Pagar.me e Mercado Pago): recebimentos do arquivo
 * ou da API, vendas agrupadas pelo pedido com a situação, baixa em lote, lançamentos avulsos, vínculo manual,
 * lotes e estorno. As regras e gravações ficam na API (/conciliacao_marketplace, services/marketplace/mercado_livre).
 *
 * Permissão 465 - Conciliação de Arquivos MarketPlace (Aba Financeiro > Recebimentos): .01 Acessar, .02 Processar,
 * .03 Estornar, .04 Conectar conta (cadastro da conta e dos parâmetros).
 */
class Marketplace_reconciliation extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO_CONSULTAR = '465.01';

    private const SITUACOES = [
        'CONCILIAVEL' => 'Conciliável',
        'DIFERENCA' => 'Diferença de valor',
        'SEM_PEDIDO' => 'Sem pedido no Maestria ERP',
        'DEVOLVIDA' => 'Devolvida',
        'DEVOLUCAO_PARCIAL' => 'Devolução parcial',
        'JA_BAIXADA' => 'Já baixada',
        'VERIFICAR' => 'Verificar no Maestria ERP',
        'OUTROS' => 'Outros créditos/débitos',
        'CONCILIADA' => 'Conciliada',
        'IGNORADA' => 'Ignorada',
    ];
    /** Filtro à parte das situações: tarifa do relatório diferente da comissão do pedido (só com o parâmetro ligado). */
    private const COMISSAO_DIFERE = 'COMISSAO_DIFERE';

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css',
            '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
        ];
        $this->scripts = [
            '/plugins/sweetalert2/sweetalert2.all.min.js',
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/toastr/toastr.min.js',
        ];

        $this->context = [
            'pagetitle' => 'Conciliação marketplace',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'financial/home')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/marketplace_reconciliation/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/marketplace_reconciliation/index', $this->context);
    }

    /**
     * Exporta as vendas do período, da situação e da busca atuais.
     * GET financial/marketplace_reconciliation/exportar/{csv|xlsx|pdf}?conta=&data_inicial=&data_final=&situacao=&texto=&selecionados=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'financial/marketplace_reconciliation')) {
            return $negado;
        }
        $conta = (int) $this->request->getGet('conta');
        $situacao = (string) $this->request->getGet('situacao');
        $texto = trim((string) $this->request->getGet('texto'));
        $selecionados = array_filter(explode(',', (string) $this->request->getGet('selecionados')));
        $resposta = $this->curl->request('GET', 'conciliacao_marketplace/contas/' . $conta . '/vendas', [
            'http_errors' => false,
            'query' => [
                'data_inicial' => (string) $this->request->getGet('data_inicial'),
                'data_final' => (string) $this->request->getGet('data_final'),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->vendas)) {
            $mensagem = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : 'Não foi possível consultar as vendas agora.';
            return $this->response->setStatusCode($resposta->getStatusCode() === 200 ? 502 : $resposta->getStatusCode())
                ->setBody(esc($mensagem) . ' Volte e tente novamente.');
        }

        $vendas = array_values(array_filter($dados->vendas, function ($v) use ($situacao, $texto, $selecionados) {
            if ($selecionados) {
                return in_array((string) $v->chave, $selecionados, true);
            }
            if ($situacao === self::COMISSAO_DIFERE && empty($v->comissoes->difere)) {
                return false;
            }
            if ($situacao !== '' && isset(self::SITUACOES[$situacao]) && $v->situacao !== $situacao) {
                return false;
            }
            return $texto === '' || mb_stripos(self::textoBusca($v), $texto) !== false;
        }));
        usort($vendas, fn($a, $b) => [$a->data, $a->chave] <=> [$b->data, $b->chave]);

        $conferir = !empty($dados->conferir_comissoes);
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'conciliacao-marketplace-' . date('Ymd-Hi');
        $filtros = $this->descreverFiltros($dados, $situacao, $texto, count($selecionados));

        if ($formato === 'pdf') {
            $cores = ['CONCILIAVEL' => '#16a34a', 'DIFERENCA' => '#d97706', 'SEM_PEDIDO' => '#dc2626', 'DEVOLVIDA' => '#7c3aed', 'DEVOLUCAO_PARCIAL' => '#a855f7',
                'JA_BAIXADA' => '#6b7280', 'VERIFICAR' => '#b45309', 'OUTROS' => '#0369a1', 'CONCILIADA' => '#1e1d3f', 'IGNORADA' => '#94a3b8'];
            $colunas = [
                ['titulo' => 'Liberação', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Venda / movimento', 'largura' => '24%'],
                ['titulo' => 'Título', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Tarifas e despesas', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Líquido', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Pedido no Maestria ERP', 'largura' => '15%'],
                ['titulo' => 'Situação', 'largura' => '18%'],
            ];
            $linhas = array_map(fn($v) => [
                self::data($v->data),
                ['texto' => $v->numero !== '' ? 'Pedido ' . $v->numero : $v->tipo_texto, 'sub' => $v->numero !== '' ? $v->tipo_texto . (self::parcelas($v) !== '' ? ' · parcela ' . self::parcelas($v) : '') : ($v->referencia ?: '')],
                self::moeda($v->valor_titulo),
                ['texto' => self::moeda($v->total_despesas), 'sub' => empty($v->comissoes->difere) ? '' : 'Comissão difere'],
                self::moeda($v->liquido),
                isset($v->pedido) && $v->pedido ? ['texto' => 'Pedido ' . $v->pedido->id, 'sub' => (string) ($v->pedido->cliente_nome ?? '')] : '—',
                ['texto' => self::SITUACOES[$v->situacao] ?? $v->situacao, 'cor' => $cores[$v->situacao] ?? '#6b7280'],
            ], $vendas);
            return $exportacao->pdf($arquivo, 'Conciliação marketplace', $colunas, $linhas, $filtros, 'landscape');
        }

        $linhas = [[
            'Data de liberação', 'Pedido do marketplace', 'Parcela', 'Tipo', 'Referência', 'Valor bruto', 'Desconto', 'Valor do título',
            'Tarifa de venda', 'Frete', 'Parcelamento', 'Impostos', 'Custo de desconto (despesa)', 'Líquido', 'Situação', 'Motivo', 'Pedido no Maestria ERP', 'Cliente', 'Títulos', 'Lotes',
        ]];
        if ($conferir) {
            array_push($linhas[0], 'Comissão calculada (pedido)', 'Diferença da comissão');
        }
        foreach ($vendas as $v) {
            $titulos = implode(', ', array_map(fn($t) => ($t->documento ?: $t->id), (array) ($v->titulos ?? [])));
            $linhas[] = [
                self::data($v->data), $v->numero, self::parcelas($v), $v->tipo_texto, $v->referencia, $v->valor_bruto, $v->desconto, $v->valor_titulo,
                $v->despesas->comissao ?? 0, $v->despesas->frete ?? 0, $v->despesas->parcelamento ?? 0, $v->despesas->impostos ?? 0, $v->despesas->cupom ?? 0, $v->liquido,
                self::SITUACOES[$v->situacao] ?? $v->situacao, strip_tags($v->motivo), isset($v->pedido) && $v->pedido ? $v->pedido->id : '',
                isset($v->pedido) && $v->pedido ? ($v->pedido->cliente_nome ?? '') : '', $titulos, implode(', ', (array) ($v->lotes ?? [])),
            ];
            if ($conferir) {
                $itens = (array) ($v->comissoes->itens ?? []);
                array_push($linhas[count($linhas) - 1],
                    $itens ? round(array_sum(array_column($itens, 'calculado')), 2) : '',
                    $itens ? round(array_sum(array_column($itens, 'diferenca')), 2) : '');
            }
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Conciliação marketplace', $linhas, $filtros, [2, 3]);
    }

    private function descreverFiltros($dados, string $situacao, string $texto, int $selecionados): string
    {
        $conta = $dados->conta ?? null;
        $partes = [];
        if ($conta) {
            $partes[] = 'Conta ' . ($conta->apelido ?: $conta->usuario_externo_id) . ' (' . $conta->usuario_externo_id . ')';
        }
        $partes[] = 'Liberações de ' . self::data($dados->periodo->inicio ?? '') . ' a ' . self::data($dados->periodo->fim ?? '');
        if ($selecionados) {
            $partes[] = $selecionados . ' venda(s) selecionada(s)';
        } else {
            $partes[] = $situacao === self::COMISSAO_DIFERE ? 'Comissão difere' : (self::SITUACOES[$situacao] ?? 'Todas as situações');
            if ($texto !== '') {
                $partes[] = 'Busca: "' . $texto . '"';
            }
        }
        return implode(' · ', $partes);
    }

    /** "2/6" ou "1 a 6/6", quando a venda foi recebida em parcelas (Pagar.me). */
    private static function parcelas($v): string
    {
        $p = $v->parcelas ?? null;
        return $p ? $p->inicio . ($p->fim > $p->inicio ? ' a ' . $p->fim : '') . '/' . $p->total : '';
    }

    private static function textoBusca($v): string
    {
        $pedido = isset($v->pedido) && $v->pedido ? $v->pedido->id . ' ' . ($v->pedido->cliente_nome ?? '') : '';
        $titulos = implode(' ', array_map(fn($t) => $t->documento . ' ' . $t->id, (array) ($v->titulos ?? [])));
        return implode(' ', [$v->chave, $v->numero, $v->referencia, $v->tipo_texto, $v->descricao, $pedido, $titulos]);
    }

    private static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    private static function data($data): string
    {
        return $data ? date('d/m/Y', strtotime($data)) : '';
    }
}
