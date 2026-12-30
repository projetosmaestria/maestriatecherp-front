<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Pagamentos > Pagamentos por remessa (1024): remessas de pagamento a fornecedor (CNAB 240 no Sicredi, API no Sicoob),
 * títulos a enviar, retorno do banco e convênios. Monta a página e a exportação da listagem de remessas; a listagem,
 * a geração, a liberação, o arquivo, o retorno e os convênios são feitos pelo JS na API (/pagamento_remessa), que
 * confere as permissões de novo. Regras em api/services/financeiro/remessa_pagamento/index.js.
 */
class Payment_remittance extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Pagamentos > 1024 - Pagamentos por remessa
    private const PERMISSAO_CONSULTAR = '1024.01';
    private const PERMISSAO_RELATORIOS = '1024.07';

    private const SITUACOES = [
        'G' => 'Aguardando liberação',
        'L' => 'Liberada para envio',
        'E' => 'Enviada ao banco',
        'R' => 'Com retorno',
        'D' => 'Descartada',
        'todas' => 'Todas (inclusive descartadas)',
    ];
    private const TIPOS = ['I' => 'Pagamentos', 'C' => 'Cancelamento'];
    private const ORDENACOES = ['id', 'gerada_em', 'nsa', 'conta_nome', 'situacao', 'qtd', 'valor', 'tipo'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Pagamentos por remessa",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index() {
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'financial/home')) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado e tipos de pagamento do convênio: escolha com busca (select2)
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
        $this->scripts_m[] = '/dist/js/financial/payment_remittance/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/payment_remittance/index', $this->context);
    }

    /**
     * Exporta as remessas com os mesmos filtros e ordem da listagem (XLSX/CSV com as colunas do usuário).
     * GET financial/payment_remittance/exportar/{csv|xlsx|pdf}?texto=&situacao=&tipo=&convenio=&gerada_de=&gerada_ate=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO_RELATORIOS, 'financial/payment_remittance')) {
            return $negado;
        }

        $filtros = $this->filtros();
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'gerada_em';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $query = array_filter(array_diff_key($filtros, ['avancado_texto' => 1]), fn($v) => $v !== '');
        if ($colunas !== '') $query['colunas'] = $colunas;
        $resposta = $this->curl->request('GET', 'pagamento_remessa', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge($query, [
                'offset' => 0,
                'limit'  => 0,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 403) {
            return $this->response->setStatusCode(403)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Sem permissão para consultar as remessas.')));
        }
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação das remessas agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'remessas-pagamento-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Gerada em', 'largura' => '12%'],
                ['titulo' => 'Arquivo', 'largura' => '13%'],
                ['titulo' => 'Conta', 'largura' => '19%'],
                ['titulo' => 'Tipo', 'largura' => '9%'],
                ['titulo' => 'Pagam.', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Valor', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Retorno do banco', 'largura' => '17%'],
                ['titulo' => 'Situação', 'largura' => '13%'],
            ];
            $total = 0;
            $linhas = array_map(function ($r) use (&$total) {
                $total += (float) ($r->valor ?? 0);
                return [
                    ['texto' => self::dataHora($r->gerada_em ?? null), 'sub' => (string) ($r->gerada_por_nome ?? '')],
                    ['texto' => (string) ($r->nome_arquivo ?? ''), 'sub' => 'Nº ' . ($r->nsa ?? '')],
                    ['texto' => (string) ($r->conta_nome ?? ''), 'sub' => 'Convênio ' . ($r->convenio ?? '')],
                    (string) ($r->tipo_nome ?? ''),
                    (int) ($r->qtd ?? 0),
                    self::moeda($r->valor ?? 0),
                    self::retorno($r),
                    ['texto' => (string) ($r->situacao_nome ?? ''), 'cor' => self::corSituacao($r->situacao ?? '')],
                ];
            }, $dados->data);
            $descricaoFiltros .= ' · Total: ' . self::moeda($total);
            return $exportacao->pdf($arquivo, 'Remessas de pagamento', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('pagamento_remessa', explode(',', $colunas), $dados->data, $colunasTexto, [
                'data_hora' => fn($c) => [[$c->rotulo, fn($r) => self::dataHora($r->{$c->dado} ?? null), false]],
                'arquivo' => fn($c) => [
                    [$c->rotulo, fn($r) => (string) ($r->nome_arquivo ?? ''), true],
                    ['Nº do arquivo (NSA)', fn($r) => (int) ($r->nsa ?? 0), false],
                ],
                'tipo_remessa' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->tipo_nome ?? ''), false]],
                'retorno' => fn($c) => [
                    ['Agendados', fn($r) => (int) ($r->agendados ?? 0), false],
                    ['Pagos', fn($r) => (int) ($r->pagos ?? 0), false],
                    ['Recusados', fn($r) => (int) ($r->recusados ?? 0), false],
                    ['Cancelados', fn($r) => (int) ($r->cancelados ?? 0), false],
                ],
                'situacao_remessa' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->situacao_nome ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Remessas de pagamento', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [[
            'Código', 'Gerada em', 'Gerada por', 'Arquivo', 'Nº do arquivo (NSA)', 'Conta', 'Convênio', 'Tipo', 'Pagamentos', 'Valor',
            'Agendados', 'Pagos', 'Recusados', 'Cancelados', 'Situação', 'Liberada em', 'Liberada por', 'Enviada em', 'Observação',
        ]];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->id ?? '',
                self::dataHora($r->gerada_em ?? null),
                (string) ($r->gerada_por_nome ?? ''),
                (string) ($r->nome_arquivo ?? ''),
                (int) ($r->nsa ?? 0),
                (string) ($r->conta_nome ?? ''),
                (string) ($r->convenio ?? ''),
                (string) ($r->tipo_nome ?? ''),
                (int) ($r->qtd ?? 0),
                (float) ($r->valor ?? 0),
                (int) ($r->agendados ?? 0),
                (int) ($r->pagos ?? 0),
                (int) ($r->recusados ?? 0),
                (int) ($r->cancelados ?? 0),
                (string) ($r->situacao_nome ?? ''),
                self::dataHora($r->liberada_em ?? null),
                (string) ($r->liberada_por_nome ?? ''),
                self::dataHora($r->enviada_em ?? null),
                (string) ($r->observacao ?? ''),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Remessas de pagamento', $linhas, $descricaoFiltros, [4, 7], 'C2');
    }

    private function filtros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        return [
            'texto'          => $g('texto'),
            'situacao'       => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            'tipo'           => array_key_exists($g('tipo'), self::TIPOS) ? $g('tipo') : '',
            'convenio'       => ctype_digit($g('convenio')) ? $g('convenio') : '',
            'gerada_de'      => $data('gerada_de'),
            'gerada_ate'     => $data('gerada_ate'),
            'avancado'       => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
            // Remessas selecionadas na grid (a exportação leva só elas, ainda dentro dos filtros)
            'ids'            => preg_match('/^\d+(,\d+){0,999}$/', $g('ids')) ? $g('ids') : '',
        ];
    }

    private function descreverFiltros(array $f): string
    {
        if ($f['ids'] !== '') {
            $n = count(explode(',', $f['ids']));
            return $n === 1 ? 'Somente a remessa selecionada' : "Somente as {$n} remessas selecionadas";
        }
        $partes = [$f['situacao'] !== '' ? self::SITUACOES[$f['situacao']] : 'Todas, sem as descartadas'];
        if ($f['tipo'] !== '') $partes[] = self::TIPOS[$f['tipo']];
        if ($f['convenio'] !== '') $partes[] = 'Convênio ' . $f['convenio'];
        if ($f['gerada_de'] !== '' || $f['gerada_ate'] !== '') {
            $partes[] = 'Gerada ' . trim(self::data($f['gerada_de']) . ' a ' . self::data($f['gerada_ate']), ' a');
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    /** Resumo do retorno do banco: "2 agendados · 1 pago · 1 recusado". */
    private static function retorno($r): string
    {
        $partes = [];
        foreach (['agendados' => ['agendado', 'agendados'], 'pagos' => ['pago', 'pagos'], 'recusados' => ['recusado', 'recusados'], 'cancelados' => ['cancelado', 'cancelados']] as $campo => [$um, $varios]) {
            $n = (int) ($r->$campo ?? 0);
            if ($n) $partes[] = $n . ' ' . ($n === 1 ? $um : $varios);
        }
        return $partes ? implode(' · ', $partes) : 'Sem retorno';
    }

    private static function corSituacao(string $situacao): string
    {
        return ['G' => '#b54708', 'L' => '#175cd3', 'E' => '#475467', 'R' => '#157f3d', 'D' => '#98a2b3'][$situacao] ?? '#475467';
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
}
