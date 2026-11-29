<?php

namespace App\Controllers\Sales;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Relatórios gerenciais > Vendas, custos e lucros. No desktop: Relatório Gerencial > Relatório de
 * venda/custo/lucro - Produtos (VENDAS/RelVendaCustoLucroProd.pas) e - Serviços (RelVendaCustoLucroServ.pas), juntos
 * pelo seletor "Itens" (produtos, serviços ou tudo). Dados da API /vendas_custos_lucros: itens de produto
 * das notas do período agrupados pelo que o usuário escolher (produto, marca, grupo, cliente, vendedor, mês...), com
 * faturamento, custo, lucro, lucro esperado pelo preço de tabela, impostos, comissão e curva ABC.
 *
 * Permissões 321 - Relatório de venda/custo/lucro - Produtos e 337 - ... - Serviços (.01 Acessar, a única função no
 * desktop): a tela e a exportação abrem com qualquer uma; produtos exige a 321, serviços a 337 e tudo as duas. A API
 * confere de novo em cada chamada e só considera as empresas liberadas ao usuário.
 */
class Sales_cost_profit extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '321.01';
    // Relatório de venda/custo/lucro - Serviços (337): os itens "Serviços" e "Tudo"; a tela abre com a 321 ou a 337
    private const PERMISSAO_SERVICOS = '337.01';
    private const TELA = 'sales/sales_cost_profit';

    public const CUSTOS = ['medio' => 'Custo médio', 'ultimo' => 'Último custo'];
    public const ITENS = ['produtos' => 'Só produtos', 'servicos' => 'Só serviços', 'tudo' => 'Produtos e serviços'];
    public const TRANSACOES = ['bi' => 'Transações com "Gerar BI" e devoluções', 'todas' => 'Todas as transações de venda e devoluções'];
    public const DATAS = ['saida' => 'Data de saída / entrada', 'emissao' => 'Data de emissão'];
    public const BASES_ABC = ['liquido' => 'Faturamento líquido', 'lucro' => 'Lucro bruto', 'quantidade' => 'Quantidade'];
    public const COMPARACOES = ['anterior' => 'Período anterior (mesmo número de dias)', 'ano' => 'Mesmo período do ano anterior', 'nao' => 'Não comparar'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Vendas, custos e lucros',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO) || has_permission(self::PERMISSAO_SERVICOS)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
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
            '/plugins/select2/js/i18n/pt-BR.js',
            '/plugins/chart.js/Chart.min.js'
        );
        $this->scripts_m[] = '/dist/js/sales/sales_cost_profit/index.js';
        $this->context += [
            'custos' => self::CUSTOS,
            'transacoes' => self::TRANSACOES,
            'datas' => self::DATAS,
            'bases_abc' => self::BASES_ABC,
            'comparacoes' => self::COMPARACOES,
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m,
        ];
        return view('sales/sales_cost_profit/index', $this->context);
    }

    /** Parâmetros da API a partir da querystring da tela (os mesmos da grid). */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $numero = fn($c) => preg_match('/^\d{1,3}(\.\d+)?$/', $g($c)) ? $g($c) : '';
        return array_filter([
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'tipo_data' => array_key_exists($g('tipo_data'), self::DATAS) ? $g('tipo_data') : '',
            'itens' => array_key_exists($g('itens'), self::ITENS) ? $g('itens') : '',
            'filial' => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'agrupar' => preg_match('/^[a-z_]{2,30}$/', $g('agrupar')) ? $g('agrupar') : '',
            'custo' => array_key_exists($g('custo'), self::CUSTOS) ? $g('custo') : '',
            'transacoes' => array_key_exists($g('transacoes'), self::TRANSACOES) ? $g('transacoes') : '',
            'somar_frete' => $g('somar_frete') === 'S' ? 'S' : '',
            'abc_base' => array_key_exists($g('abc_base'), self::BASES_ABC) ? $g('abc_base') : '',
            'abc_a' => $numero('abc_a'),
            'abc_b' => $numero('abc_b'),
            'texto' => mb_substr($g('texto'), 0, 100),
            'avancado' => $g('avancado'),
            // Caminho do detalhamento (JSON; a API confere cada nível)
            'detalhe' => mb_strlen($g('detalhe')) <= 4000 ? $g('detalhe') : '',
            'comparar' => 'nao',
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta todas as linhas com os filtros, o agrupamento e a ordem da grid.
     * GET sales/sales_cost_profit/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&avancado_texto=&filial_nome=
     * Planilha e CSV seguem as colunas escolhidas pelo usuário (com o total geral no fim); o PDF tem um layout fixo com
     * os principais números e o total geral.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $filtros = $this->filtros();
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $resposta = $this->curl->request('GET', 'vendas_custos_lucros/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1,
                'ordem' => preg_match('/^[a-z_]{2,30}$/', $g('ordem')) ? $g('ordem') : '',
                'direcao' => $g('direcao') === 'asc' ? 'asc' : ($g('direcao') === 'desc' ? 'desc' : ''),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dados->message ?? 'Não foi possível exportar.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o relatório de vendas, custos e lucros agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $agrupamento = (string) ($dados->agrupamento ?? 'Agrupamento');
        $titulo = 'Vendas, custos e lucros por ' . mb_strtolower($agrupamento);
        $arquivo = 'vendas-custos-lucros-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $dados);

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $titulo, $dados, $descricaoFiltros, $agrupamento);
        }

        // Planilha/CSV: as colunas da grid do usuário; a do agrupamento vira código + nome + detalhe
        $chaves = $colunas !== '' ? explode(',', $colunas) : (array) ($dados->colunas ?? []);
        $desenhos = [
            'agrupamento' => fn($c) => [
                [$agrupamento, fn($r) => (string) ($r->nome ?? ''), true],
                ['Detalhe', fn($r) => (string) ($r->sub ?? ''), true],
            ],
            'percentual' => fn($c) => [[$c->rotulo, fn($r) => isset($r->{$c->dado}) && $r->{$c->dado} !== null ? (float) $r->{$c->dado} : '', false]],
            'abc' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->abc ?? ''), false]],
        ];
        $linhas = $exportacao->linhasDasColunas('vendas_custos_lucros', $chaves, $dados->data, $colunasTexto, $desenhos);
        if (!$linhas) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível carregar as colunas do relatório agora. Volte e tente novamente.');
        }
        // Total geral no fim (mesmas colunas, com os percentuais calculados sobre os totais)
        $total = $exportacao->linhasDasColunas('vendas_custos_lucros', $chaves, [(object) array_merge((array) $dados->resumo, ['nome' => 'Total geral', 'sub' => '', 'codigo' => '', 'abc' => '', 'unidade' => ''])], $semUso, $desenhos);
        if (count($total) > 1) {
            $linhas[] = $total[1];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricaoFiltros, $colunasTexto, 'C2');
    }

    /** PDF: uma linha por agrupamento com os principais números e o total geral. */
    private function pdf(Exportacao $exportacao, string $arquivo, string $titulo, $dados, string $filtros, string $agrupamento)
    {
        $colunas = [
            ['titulo' => $agrupamento, 'largura' => '27%'],
            ['titulo' => 'ABC', 'largura' => '4%', 'classe' => 'num'],
            ['titulo' => 'Qtde.', 'largura' => '8%', 'classe' => 'num direita'],
            ['titulo' => 'Faturamento líquido', 'largura' => '11%', 'classe' => 'num direita'],
            ['titulo' => 'Custo', 'largura' => '10%', 'classe' => 'num direita'],
            ['titulo' => 'Lucro bruto', 'largura' => '10%', 'classe' => 'num direita'],
            ['titulo' => '% lucro', 'largura' => '7%', 'classe' => 'num direita'],
            ['titulo' => '% esperado', 'largura' => '7%', 'classe' => 'num direita'],
            ['titulo' => 'Deixou de ganhar no desconto', 'largura' => '9%', 'classe' => 'num direita'],
            ['titulo' => '% do fatur.', 'largura' => '7%', 'classe' => 'num direita'],
        ];
        $linha = fn($r, bool $total = false) => [
            ['texto' => ($total ? '' : (($r->codigo ?? '') !== '' && ($r->codigo ?? '') !== ($r->nome ?? '') ? $r->codigo . ' - ' : '')) . ($r->nome ?? ''), 'sub' => (string) ($r->sub ?? '')],
            (string) ($r->abc ?? ''),
            self::qtd($r->quantidade ?? 0), self::moeda($r->liquido ?? 0), self::moeda($r->custo ?? 0), self::moeda($r->lucro ?? 0),
            self::pct($r->margem ?? null), self::pct($r->margem_esperada ?? null), isset($r->perda_desconto) ? self::moeda($r->perda_desconto) : '—', $total ? '100%' : self::pct($r->participacao ?? null),
        ];
        $linhas = array_map(fn($r) => $linha($r), $dados->data);
        $resumo = $dados->resumo ?? null;
        if ($resumo) {
            $linhas[] = $linha((object) array_merge((array) $resumo, ['nome' => 'Total geral', 'sub' => self::subTotal($resumo)]), true);
        }
        return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $filtros, 'landscape', ['total' => (int) ($dados->total ?? 0)]);
    }

    private static function subTotal($resumo): string
    {
        $partes = [];
        if (isset($resumo->notas) && $resumo->notas !== null) $partes[] = number_format((int) $resumo->notas, 0, ',', '.') . ' notas';
        if ((float) ($resumo->devolvido ?? 0) > 0) $partes[] = 'devoluções ' . self::moeda($resumo->devolvido);
        return implode(' · ', $partes);
    }

    /** Descrição dos filtros aplicados para o cabeçalho do relatório. */
    private function descreverFiltros(array $f, $dados): string
    {
        $g = fn($c) => mb_substr(trim((string) $this->request->getGet($c)), 0, 200);
        $partes = [];
        $partes[] = 'Período: ' . self::dataBr($dados->data_inicial ?? '') . ' a ' . self::dataBr($dados->data_final ?? '') . ' (' . mb_strtolower(self::DATAS[$dados->tipo_data ?? 'saida'] ?? '') . ')';
        $partes[] = self::ITENS[$dados->itens ?? 'produtos'] ?? '';
        $partes[] = 'Agrupado por ' . mb_strtolower((string) ($dados->agrupamento ?? ''));
        $partes[] = self::CUSTOS[$dados->custo ?? 'medio'] ?? '';
        $partes[] = self::TRANSACOES[$dados->transacoes ?? 'bi'] ?? '';
        if (($dados->somar_frete ?? 'N') === 'S') $partes[] = 'Frete somado ao faturamento';
        if (!empty($f['filial'])) $partes[] = 'Empresa: ' . ($g('filial_nome') !== '' ? $g('filial_nome') : $f['filial']);
        if (!empty($f['detalhe'])) $partes[] = 'Detalhamento: ' . ($g('detalhe_texto') !== '' ? $g('detalhe_texto') : 'sim');
        if (!empty($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (!empty($f['avancado'])) {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $abc = $dados->abc ?? null;
        if ($abc) {
            $partes[] = 'Curva ABC por ' . mb_strtolower(self::BASES_ABC[$abc->base] ?? '') . ' (A até ' . (float) $abc->a . '%, B até ' . ((float) $abc->a + (float) $abc->b) . '%)';
        }
        return implode(' · ', array_filter($partes));
    }

    private static function dataBr(string $valor): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $valor, $m) ? "{$m[3]}/{$m[2]}/{$m[1]}" : '';
    }

    private static function qtd($v): string
    {
        $texto = number_format((float) $v, 3, ',', '.');
        return rtrim(rtrim($texto, '0'), ',');
    }

    private static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    private static function pct($v): string
    {
        return $v === null ? '—' : number_format((float) $v, 2, ',', '.') . '%';
    }
}
