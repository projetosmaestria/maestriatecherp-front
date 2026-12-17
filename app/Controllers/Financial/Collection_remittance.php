<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Recebimentos > Remessas de cobrança: remessas CNAB da cobrança registrada pelo Maestria ERP (Sicoob,
 * Caixa, Bradesco e Sicredi) e os retornos importados. Monta a página e a exportação das duas listagens; a listagem, a geração, o arquivo,
 * o descarte e a importação do retorno são feitos pelo JS na API (/cobranca_remessas e /cobranca_bancaria), que confere
 * as permissões de novo. Permissões: 113.01 (remessas), 113.03 (gerar, baixar, descartar) e 145.01 (retornos).
 */
class Collection_remittance extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Financeiro > Recebimentos > Cobrança > 113 - Bloquetos e arquivos de remessa para cobrança / 145 - Processamento de arquivos de retorno
    private const PERMISSAO_CONSULTAR = '113.01';
    private const PERMISSAO_RETORNO = '145.01';

    private const SITUACOES = [
        'GERADA' => 'Geradas (arquivo ainda não baixado)',
        'BAIXADA' => 'Arquivo baixado',
        'DESCARTADA' => 'Descartadas',
        'todas' => 'Todas (inclusive descartadas)',
    ];
    private const ORDENACOES = ['id', 'gerada_em', 'nsa', 'tipo_nome', 'situacao', 'titulos', 'valor', 'baixada_em'];
    private const ORDENACOES_RETORNO = ['importado_em', 'nsa', 'tipo_nome', 'ocorrencias', 'baixados', 'valor_pago'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Remessas de cobrança",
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
        // Filtro avançado: escolha com busca (select2)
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
        $this->scripts_m[] = '/dist/js/financial/collection_remittance/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/collection_remittance/index', $this->context);
    }

    /**
     * Exporta as remessas (ou, com visao=retornos, os retornos) com os mesmos filtros e ordem da listagem.
     * GET financial/collection_remittance/exportar/{csv|xlsx|pdf}?visao=&texto=&situacao=&tipo=&gerada_de=&gerada_ate=&avancado=&avancado_texto=&colunas=&ordem=&direcao=&ids=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($this->request->getGet('visao') === 'retornos') {
            return $this->exportarRetornos($formato);
        }
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'financial/collection_remittance')) {
            return $negado;
        }

        $filtros = $this->filtros();
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'gerada_em';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $query = array_filter(array_diff_key($filtros, ['avancado_texto' => 1, 'tipo_nome' => 1]), fn($v) => $v !== '');
        if ($colunas !== '') $query['colunas'] = $colunas;
        $dados = $this->consultar('cobranca_remessas', array_merge($query, [
            'offset' => 0,
            'limit'  => 0,
            'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ]), $erro);
        if ($erro) return $erro;

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'remessas-cobranca-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Gerada em', 'largura' => '12%'],
                ['titulo' => 'Remessa', 'largura' => '13%'],
                ['titulo' => 'Tipo de recebimento', 'largura' => '19%'],
                ['titulo' => 'Títulos', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Valor', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Movimentos', 'largura' => '13%'],
                ['titulo' => 'Retorno do banco', 'largura' => '14%'],
                ['titulo' => 'Situação', 'largura' => '12%'],
            ];
            $total = 0;
            $linhas = array_map(function ($r) use (&$total) {
                $total += (float) ($r->valor ?? 0);
                return [
                    ['texto' => self::dataHora($r->gerada_em ?? null), 'sub' => (string) ($r->gerada_por_nome ?? '')],
                    ['texto' => (string) ($r->nome_arquivo ?? ''), 'sub' => 'Nº ' . ($r->nsa ?? '')],
                    ['texto' => (string) ($r->tipo_nome ?? ''), 'sub' => (string) ($r->banco_nome ?? '')],
                    (int) ($r->titulos ?? 0),
                    self::moeda($r->valor ?? 0),
                    self::movimentos($r),
                    self::retorno($r),
                    ['texto' => (string) ($r->situacao_nome ?? ''), 'cor' => self::corSituacao($r->situacao ?? '')],
                ];
            }, $dados->data);
            $descricaoFiltros .= ' · Total das entradas: ' . self::moeda($total);
            return $exportacao->pdf($arquivo, 'Remessas de cobrança', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('cobranca_remessa', explode(',', $colunas), $dados->data, $colunasTexto, [
                'data_hora' => fn($c) => [[$c->rotulo, fn($r) => self::dataHora($r->{$c->dado} ?? null), false]],
                'arquivo' => fn($c) => [
                    [$c->rotulo, fn($r) => (string) ($r->nome_arquivo ?? ''), true],
                    ['Nº da remessa (NSA)', fn($r) => (int) ($r->nsa ?? 0), false],
                ],
                'tipo_banco' => fn($c) => [
                    [$c->rotulo, fn($r) => (string) ($r->tipo_nome ?? ''), false],
                    ['Banco', fn($r) => (string) ($r->banco_nome ?? ''), false],
                ],
                'movimentos' => fn($c) => [
                    ['Entradas', fn($r) => (int) ($r->entradas ?? 0), false],
                    ['Alterações', fn($r) => (int) ($r->alteracoes ?? 0), false],
                    ['Pedidos de baixa', fn($r) => (int) ($r->baixas ?? 0), false],
                ],
                'retorno' => fn($c) => [
                    ['Aguardando o banco', fn($r) => (int) ($r->aguardando ?? 0), false],
                    ['Confirmados', fn($r) => (int) ($r->confirmados ?? 0), false],
                    ['Rejeitados', fn($r) => (int) ($r->rejeitados ?? 0), false],
                ],
                'situacao_remessa' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->situacao_nome ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Remessas de cobrança', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [[
            'Código', 'Gerada em', 'Gerada por', 'Arquivo', 'Nº da remessa (NSA)', 'Tipo de recebimento', 'Banco', 'Títulos', 'Valor das entradas',
            'Entradas', 'Alterações', 'Pedidos de baixa', 'Aguardando o banco', 'Confirmados', 'Rejeitados', 'Situação', 'Arquivo baixado em', 'Motivo do descarte',
        ]];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->id ?? '',
                self::dataHora($r->gerada_em ?? null),
                (string) ($r->gerada_por_nome ?? ''),
                (string) ($r->nome_arquivo ?? ''),
                (int) ($r->nsa ?? 0),
                (string) ($r->tipo_nome ?? ''),
                (string) ($r->banco_nome ?? ''),
                (int) ($r->titulos ?? 0),
                (float) ($r->valor ?? 0),
                (int) ($r->entradas ?? 0),
                (int) ($r->alteracoes ?? 0),
                (int) ($r->baixas ?? 0),
                (int) ($r->aguardando ?? 0),
                (int) ($r->confirmados ?? 0),
                (int) ($r->rejeitados ?? 0),
                (string) ($r->situacao_nome ?? ''),
                self::dataHora($r->baixada_em ?? null),
                (string) ($r->observacao ?? ''),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Remessas de cobrança', $linhas, $descricaoFiltros, [4], 'C2');
    }

    /** Retornos importados (colunas fixas), com os filtros da visão "Retornos". */
    private function exportarRetornos(string $formato)
    {
        if ($negado = sem_permissao(self::PERMISSAO_RETORNO, 'financial/collection_remittance')) {
            return $negado;
        }
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        $filtros = [
            'texto' => $g('texto'),
            'tipo' => ctype_digit($g('tipo')) ? $g('tipo') : '',
            'importado_de' => $data('importado_de'),
            'importado_ate' => $data('importado_ate'),
            'com_rejeitados' => $g('com_rejeitados') === 'S' ? 'S' : '',
            'ids' => preg_match('/^\d+(,\d+){0,999}$/', $g('ids')) ? $g('ids') : '',
        ];
        $ordem = in_array($g('ordem'), self::ORDENACOES_RETORNO, true) ? $g('ordem') : 'importado_em';
        $dados = $this->consultar('cobranca_remessas/retornos', array_merge(array_filter($filtros, fn($v) => $v !== ''), [
            'offset' => 0, 'limit' => 0, 'ordem' => $ordem, 'direcao' => $g('direcao') === 'asc' ? 'asc' : 'desc',
        ]), $erro);
        if ($erro) return $erro;

        $partes = [];
        if ($filtros['ids'] !== '') {
            $n = count(explode(',', $filtros['ids']));
            $partes[] = $n === 1 ? 'Somente o retorno selecionado' : "Somente os {$n} retornos selecionados";
        } else {
            $partes[] = 'Retornos importados';
            if ($filtros['tipo'] !== '') $partes[] = 'Tipo de recebimento: ' . ($g('tipo_nome') !== '' ? $g('tipo_nome') : $filtros['tipo']);
            if ($filtros['importado_de'] !== '' || $filtros['importado_ate'] !== '') {
                $partes[] = 'Importado ' . trim(self::data($filtros['importado_de']) . ' a ' . self::data($filtros['importado_ate']), ' a');
            }
            if ($filtros['com_rejeitados'] === 'S') $partes[] = 'Com rejeitados';
            if ($filtros['texto'] !== '') $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        $descricao = implode(' · ', $partes);
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'retornos-cobranca-' . date('Ymd-Hi');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Importado em', 'largura' => '13%'],
                ['titulo' => 'Arquivo', 'largura' => '17%'],
                ['titulo' => 'Tipo de recebimento', 'largura' => '19%'],
                ['titulo' => 'Ocorr.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Baixados', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Rejeitados', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Valor pago', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Ocorrências do banco', 'largura' => '17%'],
            ];
            $total = 0;
            $linhas = array_map(function ($r) use (&$total) {
                $total += (float) ($r->valor_pago ?? 0);
                return [
                    ['texto' => self::dataHora($r->importado_em ?? null), 'sub' => (string) ($r->importado_por_nome ?? '')],
                    ['texto' => (string) ($r->nome_arquivo ?? ''), 'sub' => 'Nº ' . ($r->nsa ?? '')],
                    ['texto' => (string) ($r->tipo_nome ?? ''), 'sub' => (string) ($r->banco_nome ?? '')],
                    (int) ($r->ocorrencias ?? 0),
                    (int) ($r->baixados ?? 0),
                    (int) ($r->rejeitados ?? 0),
                    self::moeda($r->valor_pago ?? 0),
                    self::resumoOcorrencias($r->resumo ?? null),
                ];
            }, $dados->data);
            return $exportacao->pdf($arquivo, 'Retornos de cobrança', $colunasPdf, $linhas, $descricao . ' · Total pago: ' . self::moeda($total), 'landscape');
        }

        $linhas = [['Código', 'Importado em', 'Importado por', 'Arquivo', 'Nº do arquivo (NSA)', 'Gerado pelo banco em', 'Tipo de recebimento', 'Banco',
            'Ocorrências', 'Títulos baixados', 'Rejeitados', 'Ignorados ou com erro', 'Valor pago', 'Ocorrências do banco']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->id ?? '', self::dataHora($r->importado_em ?? null), (string) ($r->importado_por_nome ?? ''), (string) ($r->nome_arquivo ?? ''),
                (int) ($r->nsa ?? 0), self::data($r->data_geracao ?? null), (string) ($r->tipo_nome ?? ''), (string) ($r->banco_nome ?? ''),
                (int) ($r->ocorrencias ?? 0), (int) ($r->baixados ?? 0), (int) ($r->rejeitados ?? 0), (int) ($r->ignorados ?? 0),
                (float) ($r->valor_pago ?? 0), self::resumoOcorrencias($r->resumo ?? null),
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Retornos de cobrança', $linhas, $descricao, [4], 'C2');
    }

    /** GET na API com o tratamento de erro das exportações; $erro recebe a resposta pronta quando falha. */
    private function consultar(string $caminho, array $query, &$erro)
    {
        $erro = null;
        $resposta = $this->curl->request('GET', $caminho, ['http_errors' => false, 'timeout' => 120, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 403) {
            $erro = $this->response->setStatusCode(403)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Sem permissão para consultar.')));
            return null;
        }
        if ($resposta->getStatusCode() === 422) {
            $erro = $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
            return null;
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $erro = $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação agora. Volte e tente novamente.');
            return null;
        }
        return $dados;
    }

    private function filtros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        return [
            'texto'          => $g('texto'),
            'situacao'       => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            'tipo'           => ctype_digit($g('tipo')) ? $g('tipo') : '',
            'tipo_nome'      => $g('tipo_nome'),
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
        if ($f['tipo'] !== '') $partes[] = 'Tipo de recebimento: ' . ($f['tipo_nome'] !== '' ? $f['tipo_nome'] : $f['tipo']);
        if ($f['gerada_de'] !== '' || $f['gerada_ate'] !== '') {
            $partes[] = 'Gerada ' . trim(self::data($f['gerada_de']) . ' a ' . self::data($f['gerada_ate']), ' a');
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    /** "3 entradas · 1 alteração · 1 baixa". */
    private static function movimentos($r): string
    {
        $partes = [];
        foreach (['entradas' => ['entrada', 'entradas'], 'alteracoes' => ['alteração', 'alterações'], 'baixas' => ['baixa', 'baixas']] as $campo => [$um, $varios]) {
            $n = (int) ($r->$campo ?? 0);
            if ($n) $partes[] = $n . ' ' . ($n === 1 ? $um : $varios);
        }
        return $partes ? implode(' · ', $partes) : '—';
    }

    /** "2 aguardando · 3 confirmados · 1 rejeitado" (só as entradas da remessa). */
    private static function retorno($r): string
    {
        $partes = [];
        foreach (['aguardando' => ['aguardando', 'aguardando'], 'confirmados' => ['confirmado', 'confirmados'], 'rejeitados' => ['rejeitado', 'rejeitados']] as $campo => [$um, $varios]) {
            $n = (int) ($r->$campo ?? 0);
            if ($n) $partes[] = $n . ' ' . ($n === 1 ? $um : $varios);
        }
        return $partes ? implode(' · ', $partes) : '—';
    }

    /** Resumo do retorno por ocorrência: "02 Entrada confirmada (3) · 06 Liquidação (1)". */
    private static function resumoOcorrencias($resumo): string
    {
        $partes = [];
        foreach ((array) $resumo as $ocorrencia => $n) {
            $partes[] = $ocorrencia . ' (' . (int) $n . ')';
        }
        return implode(' · ', $partes);
    }

    private static function corSituacao(string $situacao): string
    {
        return ['GERADA' => '#b54708', 'BAIXADA' => '#157f3d', 'DESCARTADA' => '#98a2b3'][$situacao] ?? '#475467';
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
