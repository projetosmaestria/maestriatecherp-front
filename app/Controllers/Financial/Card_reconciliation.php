<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Movimentação > Conciliação de cartões (Conciliadora).
 * Fase 2: prévia somente leitura — pagamentos da Conciliadora no período e o lançamento de cartão localizado
 * para cada um (regras do SAX desktop, na API: GET /conciliacao_cartao/previa). Ainda não concilia.
 * A prévia também pode vir da planilha de movimento da Iugu (POST /conciliacao_cartao/arquivo).
 */
class Card_reconciliation extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Aba Venda e Faturamento > Configurações > 433 - Integrações Maestria ERP
    // (.87 Conciliar Dados MaestriaTech Conciliação: a mesma da tela do desktop, também para exportar a prévia)
    private const PERMISSAO_CONSULTAR = '433.87';

    private const GRUPOS = [
        'prontos' => 'Prontos para conciliar',
        'atencao' => 'Atenção',
        'nao_localizados' => 'Não localizados',
        'ajustes' => 'Ajustes da adquirente',
        'baixados' => 'Já baixados',
    ];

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
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js',
        ];

        $this->context = [
            'pagetitle' => "Conciliação de cartões",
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
        $this->scripts_m[] = '/dist/js/financial/card_reconciliation/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/card_reconciliation/index', $this->context);
    }

    /**
     * Exporta a prévia (todos os pagamentos do grupo e da busca atuais).
     * GET financial/card_reconciliation/exportar/{csv|xlsx|pdf}?empresa=&data_inicial=&data_final=&grupo=&texto=
     * Planilha da Iugu importada: arquivo=<chave da prévia> no lugar das datas.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'financial/card_reconciliation')) {
            return $negado;
        }

        $grupo = (string) $this->request->getGet('grupo');
        $texto = trim((string) $this->request->getGet('texto'));
        $resposta = $this->curl->request('GET', 'conciliacao_cartao/previa', [
            'http_errors' => false,
            'query' => [
                'empresa' => (int) $this->request->getGet('empresa'),
                'arquivo' => (string) $this->request->getGet('arquivo'),
                'data_inicial' => (string) $this->request->getGet('data_inicial'),
                'data_final' => (string) $this->request->getGet('data_final'),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->itens)) {
            $mensagem = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : 'Não foi possível consultar a Conciliadora agora.';
            return $this->response->setStatusCode($resposta->getStatusCode() === 200 ? 502 : $resposta->getStatusCode())
                ->setBody(esc($mensagem) . ' Volte e tente novamente.');
        }

        $itens = array_values(array_filter($dados->itens, function ($i) use ($grupo, $texto) {
            if ($grupo !== '' && isset(self::GRUPOS[$grupo]) && $i->grupo !== $grupo) {
                return false;
            }
            return $texto === '' || mb_stripos(self::textoBusca($i), $texto) !== false;
        }));
        usort($itens, fn($a, $b) => [$a->data_pagamento, $a->nsu] <=> [$b->data_pagamento, $b->nsu]);

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'conciliacao-de-cartoes-' . date('Ymd-Hi');
        $filtros = $this->descreverFiltros($dados, $grupo, $texto);

        if ($formato === 'pdf') {
            $cores = ['prontos' => '#16a34a', 'atencao' => '#d97706', 'nao_localizados' => '#dc2626', 'ajustes' => '#7c3aed', 'baixados' => '#6b7280'];
            $colunas = [
                ['titulo' => 'Pagamento', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Cartão', 'largura' => '22%'],
                ['titulo' => 'NSU / Autorização', 'largura' => '13%', 'classe' => 'num'],
                ['titulo' => 'Bruto', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Taxa', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Lançamento no Maestria ERP', 'largura' => '22%'],
                ['titulo' => 'Situação', 'largura' => '15%'],
            ];
            $linhas = array_map(fn($i) => [
                ['texto' => self::data($i->data_pagamento), 'sub' => 'Parcela ' . self::parcela($i)],
                ['texto' => $i->produto ?: $i->modalidade, 'sub' => $i->adquirente . (!empty($i->resumo_venda) ? ' · RV ' . $i->resumo_venda : '')],
                ['texto' => $i->nsu ?: '—', 'sub' => $i->autorizacao],
                self::moeda($i->valor_bruto),
                self::moeda($i->valor_taxa),
                isset($i->lancamento)
                    ? ['texto' => self::documento($i->lancamento), 'sub' => $i->lancamento->conta . ' · ' . $i->lancamento->cartao]
                    : '—',
                ['texto' => self::situacao($i), 'cor' => $cores[$i->grupo] ?? '#6b7280'],
            ], $itens);
            return $exportacao->pdf($arquivo, 'Conciliação de cartões (prévia)', $colunas, $linhas, $filtros, 'landscape');
        }

        $iugu = ($dados->origem ?? '') === 'iugu';
        $linhas = [[
            'Data pagamento', 'Data venda', 'Parcela', 'Adquirente', 'Produto', 'Modalidade', 'NSU', 'Autorização', 'Resumo de venda', 'Valor bruto',
            'Taxa (%)', 'Valor taxa', 'Outras despesas', 'Valor líquido', 'Antecipação', 'Situação', 'Motivo / pendência',
            'Lançamento', 'Documento', 'Conta movimento', 'Cartão Maestria ERP', 'Valor bruto no Maestria ERP', 'Diferença', $iugu ? 'Referência Iugu' : 'ID Conciliadora', $iugu ? 'Código da fatura' : 'TID',
        ]];
        foreach ($itens as $i) {
            $l = $i->lancamento ?? null;
            $linhas[] = [
                self::data($i->data_pagamento), self::data($i->data_venda), self::parcela($i), $i->adquirente, $i->produto, $i->modalidade,
                $i->nsu, $i->autorizacao, $i->resumo_venda ?? '', $i->valor_bruto, $i->taxa, $i->valor_taxa, $i->outras_despesas, $i->valor_liquido,
                $i->valor_antecipacao, self::situacao($i), self::detalhe($i),
                $l ? $l->id : '', $l ? self::documento($l) : '', $l ? $l->conta_id . ' - ' . $l->conta : '', $l ? $l->cartao : '',
                $l ? $l->valor_bruto : '', isset($i->diferenca) ? $i->diferenca : '', $iugu ? str_replace('IUGU:', '', $i->id) : $i->id, $i->tid ?? '',
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Conciliação de cartões', $linhas, $filtros, [7, 8, 9, 24, 25]);
    }

    private function descreverFiltros($dados, string $grupo, string $texto): string
    {
        $partes = ['Empresa ' . $dados->empresa, 'Pagamentos de ' . self::data($dados->data_inicial) . ' a ' . self::data($dados->data_final)];
        $partes[] = self::GRUPOS[$grupo] ?? 'Todas as situações';
        if ($texto !== '') {
            $partes[] = 'Busca: "' . $texto . '"';
        }
        $partes[] = ($dados->origem ?? '') === 'iugu'
            ? 'Planilha da Iugu ' . $dados->arquivo_nome . ' (conta ' . $dados->conta->id . ' - ' . $dados->conta->nome . ')'
            : 'Consulta à Conciliadora em ' . date('d/m/Y H:i', strtotime($dados->consultado_em));
        return implode(' · ', $partes);
    }

    private static function textoBusca($i): string
    {
        $l = $i->lancamento ?? null;
        return implode(' ', [$i->nsu, $i->autorizacao, $i->produto, $i->modalidade, $i->adquirente, $i->id,
            $i->tid ?? '', $i->resumo_venda ?? '', $i->tipo_transacao ?? '', $i->observacao ?? '',
            $l ? self::documento($l) . ' ' . $l->conta . ' ' . $l->cartao : '']);
    }

    private static function situacao($i): string
    {
        if ($i->grupo === 'prontos') {
            return empty($i->pendencias) ? 'Pronto para conciliar' : 'Pronto, com pendência';
        }
        return self::GRUPOS[$i->grupo] ?? '';
    }

    private static function detalhe($i): string
    {
        $pendencias = [
            'sem_plano_titulo' => 'título sem plano financeiro',
            'conta_sem_taxa' => 'conta sem fornecedor/plano/tipo da taxa',
            'conta_sem_antecipacao' => 'conta sem plano da antecipação',
            'base_sem_campos' => 'base sem os campos da Conciliadora',
        ];
        if (!empty($i->pendencias)) {
            return implode('; ', array_map(fn($p) => $pendencias[$p] ?? $p, $i->pendencias));
        }
        if ($i->grupo === 'baixados' && !empty($i->despesa)) {
            return 'Ajuste lançado como despesa no lote ' . $i->despesa->lote . ' (conta a pagar ' . $i->despesa->ct_pagar . ')'
                . (!empty($i->despesa->lote_estornado) ? ', lote estornado no SAX desktop' : '');
        }
        if ($i->grupo === 'baixados') {
            return !empty($i->conciliacao_id) ? 'Conciliado no lote ' . $i->conciliacao_id : 'Lançamento já baixado';
        }
        switch ($i->motivo ?? '') {
            case 'ajuste_adquirente': return trim(implode(' · ', array_filter([$i->tipo_transacao ?? '', $i->observacao ?? ''])) ?: 'Ajuste sem venda');
            case 'sem_lancamento': return 'Nenhum lançamento de cartão com este NSU/autorização (ou código da Iugu) e parcela';
            case 'parcela_diferente': return 'Venda localizada, sem esta parcela';
            case 'lancamento_disputado': return 'O mesmo lançamento serve para outra fatura da planilha';
            case 'varios_lancamentos': return ($i->ocorrencias ?? 0) . ' lançamentos possíveis';
            case 'diferenca_valor': return 'Diferença de ' . self::moeda(abs($i->diferenca ?? 0)) . ' no valor bruto';
        }
        return '';
    }

    private static function documento($l): string
    {
        return $l->documento !== '' ? $l->documento : 'Lançamento ' . $l->id;
    }

    private static function parcela($i): string
    {
        return $i->total_parcelas ? $i->parcela . '/' . $i->total_parcelas : (string) $i->parcela;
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
