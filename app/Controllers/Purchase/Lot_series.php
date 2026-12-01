<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Estoque > Lotes e séries: saldo por lote/série e setor, validade (vencido, a vencer), rastreio de cada lote
 * (entradas e saídas com nota, fornecedor/cliente) e as divergências entre o saldo do produto e a soma dos lotes.
 * Somente consulta: os lotes nascem e se movimentam pelas notas (rotina única de estoque da API).
 * API: GET /lotes_series, /lotes_series/filtros, /lotes_series/divergencias e /lotes_series/:id/rastreio
 * (api/controllers/compra/lote_serie.js).
 */
class Lot_series extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Estoque
    private const PERMISSAO_CONSULTAR = '051.03';  // 051 - Produtos nos setores > Distribuição do estoque nas séries/lotes
    private const PERMISSAO_RELATORIOS = '059.01'; // Relatórios > 059 - Movimentação de produtos/séries/lotes

    private const SALDOS = ['com_saldo' => 'Com saldo', 'zerado' => 'Zerados', 'todos' => 'Todos'];
    private const VALIDADES = ['vencido' => 'Vencidos', 'a_vencer' => 'Vencem em até 30 dias', 'valido' => 'Dentro da validade', 'sem_validade' => 'Sem validade'];
    private const ORDENACOES = ['produto', 'lote', 'validade', 'saldo', 'fornecedor', 'divergencia', 'fabricacao', 'codigo'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Lotes e séries',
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
            return redirect()->to(base_url('purchase/lot_series'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/lot_series') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/lot_series/index.js';
        $this->context['saldos'] = self::SALDOS;
        $this->context['validades'] = self::VALIDADES;
        $this->context['setores'] = $this->setores();
        return $this->tela('purchase/lot_series/index');
    }

    /** Setores de estoque ativos (o filtro só lista os das empresas liberadas: a API filtra os saldos). */
    private function setores(): array
    {
        $resposta = $this->curl->request('GET', 'setor/', ['http_errors' => false, 'query' => ['limit' => -1, 'ativo' => 'S']]);
        $dados = json_decode((string) $resposta->getBody());
        $lista = is_object($dados) && isset($dados->data) ? $dados->data : (is_array($dados) ? $dados : []);
        $setores = [];
        foreach ($lista as $s) {
            if (isset($s->codigo)) $setores[(int) $s->codigo] = trim((string) ($s->nome ?? $s->descricao ?? $s->codigo));
        }
        return $setores;
    }

    /**
     * Exporta os lotes com os mesmos filtros, filtro avançado e ordem da listagem.
     * GET purchase/lot_series/exportar/{csv|xlsx|pdf}?texto=&setor=&setor_texto=&saldo=&validade=&divergencia=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'validade';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = array_filter([
            'texto' => $g('texto'),
            'setor' => ctype_digit($g('setor')) ? $g('setor') : '',
            'saldo' => array_key_exists($g('saldo'), self::SALDOS) ? $g('saldo') : 'com_saldo',
            'validade' => array_key_exists($g('validade'), self::VALIDADES) ? $g('validade') : '',
            'divergencia' => $g('divergencia') === 'S' ? 'S' : '',
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'lotes_series/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos lotes e séries agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'lotes-e-series-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $g('setor_texto'), $g('avancado_texto'));
        $nomeLote = fn($r) => implode(' / ', array_filter([($r->lote ?? '') !== '' ? 'Lote ' . $r->lote : '', ($r->serie ?? '') !== '' ? 'Série ' . $r->serie : '']));
        $situacao = function ($r) {
            if (empty($r->validade)) return 'Sem validade';
            $dias = (int) ($r->dias_para_vencer ?? 0);
            if ($dias < 0) return 'Vencido';
            return $dias <= 30 ? "Vence em {$dias} dia(s)" : 'Válido';
        };
        $setores = fn($r) => implode('; ', array_map(fn($s) => $s->nome . ': ' . self::qtd($s->saldo), $r->setores ?? []));
        $produto = fn($r) => $r->produto . ' - ' . ($r->produto_descricao ?? '');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Produto', 'largura' => '30%'],
                ['titulo' => 'Lote / série', 'largura' => '16%'],
                ['titulo' => 'Validade', 'largura' => '13%'],
                ['titulo' => 'Saldo', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Saldo por setor', 'largura' => '17%'],
                ['titulo' => 'Fornecedor', 'largura' => '15%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => $produto($r), 'sub' => ($r->divergencia ?? 'N') === 'S' ? 'Divergência: saldo do produto difere da soma dos lotes' : ''],
                $nomeLote($r),
                ['texto' => self::data($r->validade ?? null) ?: '—', 'sub' => $situacao($r)],
                self::qtd($r->saldo ?? 0), $setores($r), (string) ($r->fornecedor_nome ?? ''),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Lotes e séries', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('lotes_series', explode(',', $colunas), $dados->data, $colunasTexto, [
                'produto' => fn($c) => [['Cód. produto', fn($r) => (int) $r->produto, false], ['Produto', fn($r) => (string) ($r->produto_descricao ?? ''), false]],
                'lote' => fn($c) => [['Lote', fn($r) => (string) ($r->lote ?? ''), true], ['Série', fn($r) => (string) ($r->serie ?? ''), true]],
                'validade' => fn($c) => [['Validade', fn($r) => self::data($r->validade ?? null), false], ['Situação da validade', $situacao, false]],
                'setores' => fn($c) => [[$c->rotulo, $setores, false]],
                'divergencia' => fn($c) => [[$c->rotulo, fn($r) => ($r->divergencia ?? 'N') === 'S' ? 'Sim' : 'Não', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Lotes e séries', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Cód. produto', 'Produto', 'Lote', 'Série', 'Validade', 'Situação da validade', 'Saldo', 'Saldo por setor', 'Fornecedor', 'Divergência']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->produto, (string) ($r->produto_descricao ?? ''), (string) ($r->lote ?? ''), (string) ($r->serie ?? ''),
                self::data($r->validade ?? null), $situacao($r), (float) ($r->saldo ?? 0), $setores($r), (string) ($r->fornecedor_nome ?? ''),
                ($r->divergencia ?? 'N') === 'S' ? 'Sim' : 'Não'];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Lotes e séries', $linhas, $descricaoFiltros, [3, 4], 'C2');
    }

    private function descreverFiltros(array $f, string $setorTexto, string $avancadoTexto): string
    {
        $partes = [self::SALDOS[$f['saldo'] ?? 'com_saldo'] ?? 'Com saldo'];
        if (isset($f['setor'])) $partes[] = 'Setor: ' . ($setorTexto !== '' ? $setorTexto : $f['setor']);
        if (isset($f['validade'])) $partes[] = self::VALIDADES[$f['validade']];
        if (isset($f['divergencia'])) $partes[] = 'Com divergência produto × lotes';
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }

    private static function qtd($v): string
    {
        $t = number_format((float) $v, 4, ',', '.');
        return rtrim(rtrim($t, '0'), ',');
    }

    // Datas "0000-00-00" do desktop ficam em branco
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
