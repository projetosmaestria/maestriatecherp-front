<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Conciliação bancária: uma tela com as abas Extrato (arquivo OFX e Open Finance) e Lançamentos da conta,
 * por conta e período. Sugestões, confirmação em lote (tudo ou nada), baixas, saldos e permissões ficam na API
 * (rota /conciliacao_bancaria; services/financeiro/conciliacao/). Aqui só a página e a exportação.
 */
class Conciliations extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Movimentação > Movimento de contas >
    // 120 - Conciliação / Lançamentos (as demais funções são conferidas na API e mostradas no clique)
    private const PERMISSAO_CONSULTAR = '120.01';
    private const PERMISSAO_RELATORIOS = '120.05';

    private const SITUACOES_EXTRATO = [
        'pendentes' => 'Pendentes', 'sugeridas' => 'Sugeridas', 'revisar' => 'Para revisar', 'sem_par' => 'Sem par',
        'conciliadas' => 'Conciliadas', 'ignoradas' => 'Ignoradas', 'todas' => 'Todas',
    ];
    private const SITUACOES_LANC = ['pendentes' => 'Não conciliados', 'conciliados' => 'Conciliados', 'todos' => 'Todos'];
    private const ACOES = ['L' => 'Lançamento já existente', 'T' => 'Baixa de título', 'N' => 'Título novo', 'D' => 'Lançamento direto (regra)', 'P' => 'Conta a pagar da regra', 'X' => 'Transferência'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Conciliação bancária',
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
        $this->scripts_m[] = '/dist/js/financial/conciliations/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/conciliations/index', $this->context);
    }

    /**
     * Exporta a aba (extrato ou lançamentos) da conta com os filtros e a ordem atuais.
     * Aba saldos: exportarSaldos() (aba=saldos&conta=&data_inicial=&data_final=&comparar=&so_diferenca=&colunas=).
     * GET financial/conciliations/exportar/{csv|xlsx|pdf}?aba=extrato|lancamentos&conta=&situacao=&data_inicial=&data_final=&texto=&avancado=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (!has_permission(self::PERMISSAO_RELATORIOS)) {
            return $this->response->setStatusCode(403)->setBody(strip_tags(str_replace(['<br>', '<br/>'], ' ', aviso_permissao(self::PERMISSAO_RELATORIOS))));
        }
        $g = fn($n) => trim((string) $this->request->getGet($n));
        $data = fn($n) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($n)) ? $g($n) : '';
        if ($g('aba') === 'saldos') {
            return $this->exportarSaldos($formato, $g, $data);
        }
        $aba = $g('aba') === 'lancamentos' ? 'lancamentos' : 'extrato';
        $situacoes = $aba === 'extrato' ? self::SITUACOES_EXTRATO : self::SITUACOES_LANC;
        $f = [
            'conta' => ctype_digit($g('conta')) ? $g('conta') : '',
            'situacao' => array_key_exists($g('situacao'), $situacoes) ? $g('situacao') : 'pendentes',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'texto' => $g('texto'),
            'tipo' => in_array($g('tipo'), ['C', 'D'], true) ? $g('tipo') : '',
            'avancado' => $g('avancado'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = preg_match('/^[a-z_]+$/', $g('ordem')) ? $g('ordem') : 'data';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'conciliacao_bancaria/' . $aba, [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge(array_filter($f, fn($v) => $v !== ''), [
                'offset' => 0, 'limit' => -1,
                'ordem' => json_encode([['campo' => $ordem === 'data' && $aba === 'lancamentos' ? 'data_mvto' : $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags(str_replace(['<br>', '<br/>'], ' ', $dados->message ?? 'Não foi possível exportar.')) . ' Volte e ajuste os filtros.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação da conciliação agora. Volte e tente novamente.');
        }
        $conta = $dados->conta->nome ?? ('Conta ' . $f['conta']);
        $filtros = implode(' · ', array_filter([
            'Conta: ' . $conta,
            $situacoes[$f['situacao']],
            ($f['data_inicial'] || $f['data_final']) ? 'Período ' . trim(self::data($f['data_inicial']) . ' a ' . self::data($f['data_final']), ' a') : '',
            $f['texto'] !== '' ? 'Busca: "' . $f['texto'] . '"' : '',
            $f['avancado'] !== '' ? 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…') : '',
        ]));
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'conciliacao-' . $aba . '-' . date('Ymd-His');
        return $aba === 'extrato'
            ? $this->exportarExtrato($exportacao, $formato, $arquivo, $dados, $filtros, $colunas)
            : $this->exportarLancamentos($exportacao, $formato, $arquivo, $dados, $filtros, $colunas);
    }

    private function exportarExtrato(Exportacao $exportacao, string $formato, string $arquivo, $dados, string $filtros, string $colunas)
    {
        $titulo = 'Conciliação bancária - extrato';
        $totalC = 0;
        $totalD = 0;
        foreach ($dados->data as $l) {
            if (($l->tipo ?? '') === 'C') $totalC += (float) $l->valor; else $totalD += (float) $l->valor;
        }
        $filtros .= ' · Entradas: ' . self::moeda($totalC) . ' · Saídas: ' . self::moeda($totalD);
        if (isset($dados->saldos->banco) && $dados->saldos->banco !== null) {
            $filtros .= ' · Saldo do banco em ' . self::data($dados->saldos->data_banco) . ': ' . self::moeda($dados->saldos->banco) . ' · Conciliado no Maestria ERP: ' . self::moeda($dados->saldos->conciliado_sax);
        }
        if ($formato === 'pdf') {
            $cols = [
                ['titulo' => 'Data', 'largura' => '9%'], ['titulo' => 'Histórico do banco', 'largura' => '33%'], ['titulo' => 'Valor', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '11%'], ['titulo' => 'Sugestão / vínculo', 'largura' => '35%'],
            ];
            $linhas = array_map(fn($l) => [
                self::data($l->data),
                ['texto' => (string) $l->descricao, 'sub' => trim(($l->documento ?? '') . (!empty($l->cnpj_cpf) ? ' · ' . $l->cnpj_cpf : ''), ' ·')],
                (($l->tipo ?? '') === 'D' ? '−' : '+') . self::moeda($l->valor),
                self::situacao($l),
                self::sugestaoTexto($l),
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $cols, $linhas, $filtros, 'landscape');
        }
        $colunasTexto = [];
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('conciliacao_extrato', explode(',', $colunas), $dados->data, $colunasTexto, [
                'extrato_descricao' => fn($c) => [['Histórico do banco', fn($l) => (string) $l->descricao, true]],
                'extrato_valor' => fn($c) => [['Entrada/saída', fn($l) => ($l->tipo ?? '') === 'D' ? 'Saída' : 'Entrada', false], ['Valor', fn($l) => (($l->tipo ?? '') === 'D' ? -1 : 1) * (float) $l->valor, false]],
                'sugestao' => fn($c) => [['Situação', fn($l) => self::situacao($l), false], ['Sugestão / vínculo', fn($l) => self::sugestaoTexto($l), false]],
                'origem_extrato' => fn($c) => [['Origem', fn($l) => ($l->origem ?? '') === 'F' ? 'Open Finance' : 'Arquivo OFX', false]],
                'acao_conciliacao' => fn($c) => [['Como foi conciliada', fn($l) => self::ACOES[$l->acao ?? ''] ?? '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $filtros, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Data', 'Histórico do banco', 'Documento', 'CPF/CNPJ', 'Entrada/saída', 'Valor', 'Situação', 'Sugestão / vínculo', 'Origem']];
        foreach ($dados->data as $l) {
            $linhas[] = [self::data($l->data), (string) $l->descricao, (string) ($l->documento ?? ''), (string) ($l->cnpj_cpf ?? ''), ($l->tipo ?? '') === 'D' ? 'Saída' : 'Entrada',
                (($l->tipo ?? '') === 'D' ? -1 : 1) * (float) $l->valor, self::situacao($l), self::sugestaoTexto($l), ($l->origem ?? '') === 'F' ? 'Open Finance' : 'Arquivo OFX'];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $filtros, [2, 3, 4], 'C2');
    }

    private function exportarLancamentos(Exportacao $exportacao, string $formato, string $arquivo, $dados, string $filtros, string $colunas)
    {
        $titulo = 'Conciliação bancária - lançamentos';
        $filtros .= ' · Entradas: ' . self::moeda($dados->totais->entradas ?? 0) . ' · Saídas: ' . self::moeda($dados->totais->saidas ?? 0);
        $origem = fn($l) => ['R' => 'Recebimento', 'P' => 'Pagamento'][$l->origem ?? ''] ?? 'Lançamento direto';
        // Situação "Conciliados": a API devolve o saldo inicial da conta e o saldo acumulado de cada lançamento
        $comSaldo = isset($dados->saldo_inicial);
        if ($comSaldo) {
            $filtros .= ' · Saldo inicial da conta' . (!empty($dados->data_saldo_inicial) ? ' (antes de ' . self::data($dados->data_saldo_inicial) . ')' : '') . ': ' . self::moeda($dados->saldo_inicial)
                . ' · Saldo conciliado no fim do período: ' . self::moeda($dados->saldo_final ?? 0);
        }
        if ($formato === 'pdf') {
            $cols = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Data', 'largura' => '8%'], ['titulo' => 'Histórico', 'largura' => $comSaldo ? '28%' : '34%'],
                ['titulo' => 'Plano financeiro', 'largura' => $comSaldo ? '14%' : '16%'], ['titulo' => 'Entrada', 'largura' => '10%', 'classe' => 'num'], ['titulo' => 'Saída', 'largura' => '10%', 'classe' => 'num'],
                ...($comSaldo ? [['titulo' => 'Saldo', 'largura' => '10%', 'classe' => 'num']] : []),
                ['titulo' => 'Conciliação', 'largura' => $comSaldo ? '14%' : '16%'],
            ];
            $linhas = array_map(fn($l) => [
                $l->codigo, self::data($l->data_mvto),
                ['texto' => (string) $l->historico, 'sub' => trim($origem($l) . (!empty($l->documento) ? ' · doc. ' . $l->documento : '') . (!empty($l->pessoa) ? ' · ' . $l->pessoa : ''))],
                (string) ($l->plano_nome ?? ''), (float) $l->entrada ? self::moeda($l->entrada) : '', (float) $l->saida ? self::moeda($l->saida) : '',
                ...($comSaldo ? [isset($l->saldo) ? self::moeda($l->saldo) : ''] : []),
                ($l->conciliado ?? 'N') === 'S' ? 'Conciliado em ' . self::data($l->data_conciliacao) : 'Não conciliado',
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $cols, $linhas, $filtros, 'landscape');
        }
        $colunasTexto = [];
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('conciliacao_lancamentos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'lanc_historico' => fn($c) => [['Histórico', fn($l) => (string) $l->historico, false], ['Cliente/fornecedor', fn($l) => (string) ($l->pessoa ?? ''), false]],
                'lanc_origem' => fn($c) => [['Origem', $origem, false]],
                'lanc_conciliacao' => fn($c) => [['Conciliado', fn($l) => ($l->conciliado ?? 'N') === 'S' ? 'Sim' : 'Não', false], ['Data da conciliação', fn($l) => self::data($l->data_conciliacao ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $filtros, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Código', 'Data', 'Histórico', 'Origem', 'Documento', 'Cliente/fornecedor', 'Plano financeiro', 'Centro de custo', 'Entrada', 'Saída', ...($comSaldo ? ['Saldo'] : []), 'Conciliado', 'Data da conciliação']];
        foreach ($dados->data as $l) {
            $linhas[] = [$l->codigo, self::data($l->data_mvto), (string) $l->historico, $origem($l), (string) ($l->documento ?? ''), (string) ($l->pessoa ?? ''), (string) ($l->plano_nome ?? ''),
                (string) ($l->centro_nome ?? ''), (float) $l->entrada, (float) $l->saida, ...($comSaldo ? [isset($l->saldo) ? (float) $l->saldo : ''] : []),
                ($l->conciliado ?? 'N') === 'S' ? 'Sim' : 'Não', self::data($l->data_conciliacao ?? '')];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $filtros, [4], 'C2');
    }

    private const SELOS = ['informado' => 'Informado', 'calculado' => 'Calculado', 'estimado' => 'Estimado', 'sem_dado' => 'Sem saldo'];
    private const CATEGORIAS = [
        'sem_par' => 'No banco e não no sistema', 'sugerida' => 'Sugerida, não confirmada', 'so_sistema' => 'No sistema e não no banco',
        'sem_extrato' => 'Conciliado sem extrato', 'valor' => 'Valor diferente', 'data' => 'Data trocada', 'ignorada' => 'Ignorada',
        'pendente' => 'Pendente no banco', 'incompleto' => 'Extrato incompleto', 'anterior' => 'Diferença anterior',
    ];

    /**
     * Aba Saldos: um dia por linha, com todas as datas do período (filtros: conta, período, comparar, só com diferença).
     * XLSX/CSV seguem as colunas escolhidas pelo usuário (tela conciliacao_saldos); o PDF traz conta, período, totais e os dias.
     */
    private function exportarSaldos(string $formato, callable $g, callable $data)
    {
        $comparar = $g('comparar') === 'lancado' ? 'lancado' : 'conciliado';
        $f = ['conta' => ctype_digit($g('conta')) ? $g('conta') : '', 'data_inicial' => $data('data_inicial'), 'data_final' => $data('data_final'), 'comparar' => $comparar];
        if ($g('so_diferenca') === '1') {
            $f['so_diferenca'] = '1';
        }
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $resposta = $this->curl->request('GET', 'conciliacao_bancaria/saldos', ['http_errors' => false, 'timeout' => 120, 'query' => array_filter($f, fn($v) => $v !== '')]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 404, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags(str_replace(['<br>', '<br/>'], ' ', $dados->message ?? 'Não foi possível exportar.')) . ' Volte e ajuste os filtros.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos saldos agora. Volte e tente novamente.');
        }
        $r = $dados->resumo ?? null;
        $fim = $r->no_fim ?? null;
        $filtros = implode(' · ', array_filter([
            'Conta: ' . ($dados->conta->nome ?? $f['conta']),
            'Período ' . self::data($dados->periodo->data_inicial ?? '') . ' a ' . self::data($dados->periodo->data_final ?? ''),
            'Comparando com o ' . ($comparar === 'lancado' ? 'lançado' : 'conciliado'),
            isset($f['so_diferenca']) ? 'Só dias com diferença' : '',
            $fim && $fim->banco_saldo !== null ? 'Em ' . self::data($fim->data) . ': banco ' . self::moeda($fim->banco_saldo) . ', ' . ($comparar === 'lancado' ? 'lançado ' . self::moeda($fim->lanc_saldo) : 'conciliado ' . self::moeda($fim->conc_saldo)) . ', diferença ' . self::moeda($fim->diferenca) : '',
            $r ? ($r->dias_com_diferenca ?? 0) . ' de ' . ($r->dias ?? 0) . ' dias com diferença' . (!empty($r->dias_sem_extrato) ? ', ' . $r->dias_sem_extrato . ' sem extrato' : '') : '',
        ]));
        $titulo = 'Conciliação bancária - saldos';
        $arquivo = 'conciliacao-saldos-' . date('Ymd-His');
        $selo = fn($d) => (self::SELOS[$d->selo ?? ''] ?? '') . (($d->selo ?? '') === 'informado' && !empty($d->ponto) ? ' (' . ['O' => 'OFX', 'F' => 'Open Finance', 'M' => 'à mão'][$d->ponto->origem] . ')' : '');
        $pend = fn($d) => implode(', ', array_map(fn($k, $n) => (self::CATEGORIAS[$k] ?? $k) . ($n > 1 ? " ($n)" : ''), array_keys((array) ($d->pendencias ?? [])), (array) ($d->pendencias ?? [])));
        $num = fn($v) => $v === null ? '' : (float) $v;
        $exportacao = new Exportacao($this->curl);
        if ($formato === 'pdf') {
            $cols = [
                ['titulo' => 'Data', 'largura' => '9%'], ['titulo' => 'Entradas do banco', 'largura' => '10%', 'classe' => 'num'], ['titulo' => 'Saídas do banco', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Saldo do banco', 'largura' => '14%', 'classe' => 'num'], ['titulo' => $comparar === 'lancado' ? 'Lançado' : 'Saldo conciliado', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Diferença', 'largura' => '11%', 'classe' => 'num'], ['titulo' => 'Pendências', 'largura' => '34%'],
            ];
            $linhas = array_map(fn($d) => [
                self::data($d->data), (float) $d->banco_entradas ? self::moeda($d->banco_entradas) : '', (float) $d->banco_saidas ? self::moeda($d->banco_saidas) : '',
                ['texto' => $d->banco_saldo === null ? '—' : self::moeda($d->banco_saldo), 'sub' => $selo($d)],
                self::moeda($comparar === 'lancado' ? $d->lanc_saldo : $d->conc_saldo), $d->diferenca === null ? '—' : self::moeda($d->diferenca), $pend($d),
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $cols, $linhas, $filtros, 'landscape');
        }
        $colunasTexto = [];
        $linhas = $colunas !== '' ? $exportacao->linhasDasColunas('conciliacao_saldos', explode(',', $colunas), $dados->data, $colunasTexto, [
            'saldo_banco' => fn($c) => [['Saldo do banco', fn($d) => $num($d->banco_saldo), false], ['Origem do saldo do banco', $selo, false]],
            'diferenca' => fn($c) => [[$c->rotulo, fn($d) => $num($d->{$c->dado} ?? null), false]],
            'pendencias' => fn($c) => [['Pendências', $pend, false]],
        ]) : [];
        if (!$linhas) {
            $linhas = [['Data', 'Entradas do banco', 'Saídas do banco', 'Saldo do banco', 'Origem do saldo do banco', 'Saldo conciliado', 'Lançado no sistema', 'A conciliar', 'Diferença', 'Mudança no dia', 'Pendências']];
            foreach ($dados->data as $d) {
                $linhas[] = [self::data($d->data), (float) $d->banco_entradas, (float) $d->banco_saidas, $num($d->banco_saldo), $selo($d), (float) $d->conc_saldo, (float) $d->lanc_saldo,
                    (float) $d->a_conciliar, $num($d->diferenca), $num($d->mudanca), $pend($d)];
            }
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $filtros, $colunasTexto, 'B2');
    }

    private static function situacao($l): string
    {
        return ['conciliada' => 'Conciliada', 'ignorada' => 'Ignorada', 'sugerida' => 'Sugerida', 'revisar' => 'Revisar', 'sem_par' => 'Sem par'][$l->situacao ?? ''] ?? '';
    }

    /** Texto da sugestão (pendente) ou do vínculo (conciliada). */
    private static function sugestaoTexto($l): string
    {
        if (($l->situacao ?? '') === 'conciliada') {
            $v = $l->vinculo ?? null;
            $titulos = $v && !empty($v->titulos) ? implode(', ', array_map(fn($t) => ($t->tipo === 'R' ? 'Receber ' : 'Pagar ') . ($t->documento ?: $t->codigo), $v->titulos)) : '';
            return trim((self::ACOES[$l->acao ?? ''] ?? 'Conciliada') . ($titulos ? ': ' . $titulos : ''));
        }
        if (($l->situacao ?? '') === 'ignorada') {
            return 'Ignorada: ' . ($l->ignorada_motivo ?? '');
        }
        return isset($l->sugestao) && $l->sugestao ? (string) ($l->sugestao->motivo ?? '') : 'Sem par';
    }

    private static function data($data): string
    {
        $data = substr((string) $data, 0, 10);
        return $data && $data > '1900-01-01' && strtotime($data) ? date('d/m/Y', strtotime($data)) : '';
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }
}
