<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cartões recebidos (Cartoes.pas do desktop), nas duas entradas do menu do desktop:
 *   - Movimento (Tag 3, permissão 159): consulta dos recebíveis de cartão, com as ações de cada lançamento;
 *   - Conciliar (Tag 4, permissão 158): a mesma grid, com a seleção dos lançamentos em aberto e a conciliação.
 * Dados e regras ficam na API /cartoes_recebidos; aqui só a tela e a exportação.
 */
class Received_cards extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Financeiro > Movimentação > Movimento de cartões
    private const MODOS = [
        'movimento' => ['titulo' => 'Cartões recebidos', 'consultar' => '159.01', 'relatorios' => '159.02', 'rota' => 'financial/received_cards'],
        'conciliar' => ['titulo' => 'Conciliar cartões recebidos', 'consultar' => '158.01', 'relatorios' => '158.04', 'rota' => 'financial/received_cards/conciliar'],
    ];
    // PDF (Dompdf) com muitas linhas estoura a memória: até este tanto; a planilha leva todas
    private const LIMITE_PDF = 500;

    public const SITUACOES = ['aberto' => 'Em aberto', 'conciliado' => 'Conciliado', 'antecipado' => 'Antecipado'];
    public const FILTRO_SITUACAO = ['abertos' => 'Em aberto', 'conciliados' => 'Conciliados', 'todos' => 'Todos'];
    public const FILTRO_ANTECIPACAO = ['sem' => 'Sem antecipação', 'com' => 'Só antecipados', 'todos' => 'Todos'];
    public const PERIODOS = ['lancamento' => 'Lançamento', 'credito' => 'Crédito', 'conciliacao' => 'Conciliação'];
    private const ORDENACOES = ['situacao', 'codigo', 'conta', 'cartao', 'parcela', 'bruto', 'taxa', 'valor_taxa', 'liquido', 'lancamento', 'credito',
        'conciliacao', 'nsu', 'autorizacao', 'controle', 'tipo_cartao', 'antecipacao', 'empresa_conta'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Movimento de cartões (159.01). */
    public function index()
    {
        return $this->tela('movimento');
    }

    /** Conciliação de cartões (158.01). */
    public function conciliar()
    {
        return $this->tela('conciliar');
    }

    private function tela(string $modo)
    {
        if ($negado = sem_permissao(self::MODOS[$modo]['consultar'])) {
            return $negado;
        }
        // select2: usado pelo painel do filtro avançado
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/financial/received_cards/index.js';

        return view('financial/received_cards/index', $this->context + [
            'pagetitle' => self::MODOS[$modo]['titulo'],
            'modo' => $modo,
            'permissoes' => self::MODOS[$modo],
            'situacoes' => self::FILTRO_SITUACAO,
            'antecipacoes' => self::FILTRO_ANTECIPACAO,
            'periodos' => self::PERIODOS,
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m,
        ]);
    }

    /** Filtros da listagem lidos do GET (os mesmos nomes da API), só com valores válidos. */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $valor = fn($c) => preg_match('/^\d+(\.\d{1,2})?$/', $g($c)) ? $g($c) : '';
        $numero = fn($c) => ctype_digit($g($c)) ? $g($c) : '';
        $filtros = [
            'situacao' => array_key_exists($g('situacao'), self::FILTRO_SITUACAO) ? $g('situacao') : 'abertos',
            'antecipacao' => array_key_exists($g('antecipacao'), self::FILTRO_ANTECIPACAO) ? $g('antecipacao') : 'sem',
            'texto' => mb_substr($g('texto'), 0, 100),
            'nsu' => mb_substr($g('nsu'), 0, 20),
            'autorizacao' => mb_substr($g('autorizacao'), 0, 20),
            'conta' => $numero('conta'),
            'cartao' => $numero('cartao'),
            'empresa' => $numero('empresa'),
            'valor_inicial' => $valor('valor_inicial'),
            'valor_final' => $valor('valor_final'),
            'avancado' => $g('avancado'),
        ];
        foreach (array_keys(self::PERIODOS) as $p) {
            $filtros["{$p}_inicial"] = $data("{$p}_inicial");
            $filtros["{$p}_final"] = $data("{$p}_final");
        }
        return array_filter($filtros, fn($v) => $v !== '');
    }

    /**
     * Exporta os lançamentos com os filtros, o filtro avançado e a ordem da grid.
     * GET financial/received_cards/exportar/{csv|xlsx|pdf}?modo=movimento|conciliar&<filtros>&colunas=&ordem=&direcao=&conta_texto=&cartao_texto=&empresa_texto=&avancado_texto=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $modo = array_key_exists($g('modo'), self::MODOS) ? $g('modo') : 'movimento';
        if ($negado = sem_permissao(self::MODOS[$modo]['relatorios'], self::MODOS[$modo]['rota'])) {
            return $negado;
        }
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = $this->filtros();
        $dados = $this->consultarApi(array_merge($filtros, [
            'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ]));
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $titulo = self::MODOS[$modo]['titulo'];
        $arquivo = ($modo === 'conciliar' ? 'conciliacao-cartoes-' : 'cartoes-recebidos-') . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros);
        $situacao = fn($r) => self::SITUACOES[$r->baixado === 'S' ? 'conciliado' : ((int) $r->antecipacao ? 'antecipado' : 'aberto')];

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . number_format(self::LIMITE_PDF, 0, ',', '.') . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' lançamentos (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '6%'], ['titulo' => 'Conta / cartão', 'largura' => '20%'], ['titulo' => 'Documento / cliente', 'largura' => '22%'],
                ['titulo' => 'Lançamento', 'largura' => '8%'], ['titulo' => 'Crédito', 'largura' => '8%'], ['titulo' => 'Situação', 'largura' => '9%'],
                ['titulo' => 'Bruto', 'largura' => '9%', 'classe' => 'num direita'], ['titulo' => 'Taxa', 'largura' => '9%', 'classe' => 'num direita'],
                ['titulo' => 'Líquido', 'largura' => '9%', 'classe' => 'num direita'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo,
                ['texto' => (string) $r->cartao_nome, 'sub' => $r->conta . ' - ' . $r->conta_nome . ($r->parcela ? ' · parc. ' . $r->parcela : '')],
                ['texto' => (string) ($r->documento ?: '—'), 'sub' => trim((string) $r->cliente_nome . ($r->nsu ? ' · NSU ' . $r->nsu : ''))],
                self::data($r->lancamento), self::data($r->credito),
                ['texto' => $situacao($r), 'sub' => $r->conciliacao ? self::data($r->conciliacao) : ''],
                self::moeda($r->bruto), ['texto' => self::moeda($r->valor_taxa), 'sub' => self::moeda($r->taxa) . '%'], self::moeda($r->liquido),
            ], $dados->data);
            $res = $dados->resumo;
            $linhas[] = ['', ['texto' => 'Total', 'sub' => number_format((int) $res->quantidade, 0, ',', '.') . ' lançamento(s)'], '', '', '', '',
                self::moeda($res->bruto), self::moeda($res->taxa), self::moeda($res->liquido)];
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao, 'landscape', ['total' => count($dados->data)]);
        }

        if ($colunas !== '') {
            $texto = fn($c) => [[$c->rotulo, fn($r) => (string) ($r->{$c->dado} ?? ''), false]];
            $linhas = $exportacao->linhasDasColunas('cartoes_recebidos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'situacao' => fn($c) => [[$c->rotulo, $situacao, false]],
                'conta' => fn($c) => [['Cód. conta', fn($r) => (int) $r->conta, false], [$c->rotulo, fn($r) => (string) $r->conta_nome, false]],
                'cartao' => $texto,
                'titulos' => $texto,
                'historico' => $texto,
                'moeda' => fn($c) => [[$c->rotulo, fn($r) => isset($r->{$c->dado}) ? (float) $r->{$c->dado} : '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        // Colunas da grid do desktop
        $linhas = [['Código', 'Documento', 'Conta', 'Cartão', 'Parcela', 'Bruto', 'Taxa %', 'Valor da taxa', 'Líquido', 'Lançamento', 'Crédito', 'Conciliação', 'NSU', 'Autorização', 'Cliente', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, (string) $r->documento, $r->conta . ' - ' . $r->conta_nome, (string) $r->cartao_nome, (int) $r->parcela,
                (float) $r->bruto, (float) $r->taxa, (float) $r->valor_taxa, (float) $r->liquido, self::data($r->lancamento), self::data($r->credito),
                self::data($r->conciliacao), (string) $r->nsu, (string) $r->autorizacao, (string) $r->cliente_nome, $situacao($r)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, ['B', 'M', 'N'], 'C2');
    }

    /** GET /cartoes_recebidos/; devolve os dados ou a resposta de erro pronta para o navegador. */
    private function consultarApi(array $query)
    {
        $resposta = $this->curl->request('GET', 'cartoes_recebidos/', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo dos cartões recebidos agora. Volte e tente novamente.');
        }
        return $dados;
    }

    private function descreverFiltros(array $f): string
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $partes = ['Situação: ' . self::FILTRO_SITUACAO[$f['situacao']], 'Antecipação: ' . mb_strtolower(self::FILTRO_ANTECIPACAO[$f['antecipacao']])];
        foreach (['conta' => 'Conta', 'cartao' => 'Cartão', 'empresa' => 'Empresa'] as $campo => $rotulo) {
            if (isset($f[$campo])) $partes[] = $rotulo . ': ' . ($g("{$campo}_texto") !== '' ? mb_substr($g("{$campo}_texto"), 0, 80) : $f[$campo]);
        }
        foreach (self::PERIODOS as $campo => $rotulo) {
            if (isset($f["{$campo}_inicial"]) || isset($f["{$campo}_final"])) {
                $partes[] = $rotulo . ': ' . (isset($f["{$campo}_inicial"]) ? self::data($f["{$campo}_inicial"]) : 'início') . ' a ' . (isset($f["{$campo}_final"]) ? self::data($f["{$campo}_final"]) : 'hoje');
            }
        }
        if (isset($f['valor_inicial']) || isset($f['valor_final'])) {
            $partes[] = 'Valor bruto' . (isset($f['valor_inicial']) ? ' de ' . self::moeda($f['valor_inicial']) : '') . (isset($f['valor_final']) ? ' até ' . self::moeda($f['valor_final']) : '');
        }
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['nsu'])) $partes[] = 'NSU: "' . $f['nsu'] . '"';
        if (isset($f['autorizacao'])) $partes[] = 'Autorização: "' . $f['autorizacao'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }

    // Datas "0000-00-00" do desktop ficam em branco
    public static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    public static function moeda($valor): string
    {
        return number_format((float) $valor, 2, ',', '.');
    }
}
