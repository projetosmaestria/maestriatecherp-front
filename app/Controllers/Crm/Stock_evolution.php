<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Compras e Estoque > Evolução do estoque: saldo e valor do estoque no fim de cada mês (12 meses) e a
 * distribuição por marca, fornecedor, setor e grupo (GET /evolucao_estoque). Permissões 051 - Produtos nos setores:
 * .01 Consultar e .02 Relatórios (exportação); valores só com 009.11 (Visualizar custos).
 */
class Stock_evolution extends BaseController
{
    private const PERMISSAO_CONSULTAR = '051.01';
    private const PERMISSAO_RELATORIOS = '051.02';
    private const PARAMETROS = ['ano', 'mes', 'filial', 'setor', 'marca', 'grupo', 'fornecedor'];
    private const MESES = ['', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/chart.js/Chart.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Evolução do estoque',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'crm/home')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/estoque.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('crm/stock_evolution', $this->context);
    }

    /** Série mensal, distribuição (marca, fornecedor, setor, grupo) e produtos de maior valor em XLSX, CSV ou PDF. */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        foreach ([self::PERMISSAO_CONSULTAR, self::PERMISSAO_RELATORIOS] as $codigo) {
            if ($negado = sem_permissao($codigo, 'crm/home')) {
                return $negado;
            }
        }
        $query = [];
        foreach (self::PARAMETROS as $p) {
            $valor = trim((string) $this->request->getGet($p));
            if ($valor !== '') {
                $query[$p] = $valor;
            }
        }
        $resposta = $this->curl->request('GET', 'evolucao_estoque', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->serie)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody('Não foi possível gerar a exportação da evolução do estoque agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        $custos = !empty($dados->custos);
        $mesNome = fn($m) => self::MESES[(int) substr($m, 5, 2)] . '/' . substr($m, 2, 2);
        $linhas = [];
        foreach ($dados->serie as $s) {
            $linhas[] = ['Evolução mensal', 'Fim de ' . $mesNome($s->mes), '', $s->quantidade, $s->valor_medio, $s->valor_ultimo];
        }
        foreach (['setores_lista' => 'Por setor', 'marcas' => 'Por marca', 'fornecedores' => 'Por fornecedor', 'grupos' => 'Por grupo'] as $campo => $bloco) {
            foreach ($dados->$campo as $g) {
                $linhas[] = [$bloco, $g->nome, $g->produtos, $g->quantidade, $g->valor_medio, $g->valor_ultimo];
            }
        }
        foreach ($dados->produtos as $p) {
            $linhas[] = ['Produtos de maior valor', $p->produto . ' - ' . $p->descricao, '', $p->quantidade, $p->valor_medio, $p->valor_ultimo];
        }

        $filtros = 'Fim de ' . $mesNome(substr($dados->data_referencia, 0, 7)) . ' (' . self::data($dados->data_referencia) . ')';
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }
        if (!$custos) {
            $filtros .= ' · sem a permissão de ver custos: só quantidades';
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'evolucao-estoque-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            $colunas = [['titulo' => 'Bloco'], ['titulo' => 'Descrição'], ['titulo' => 'Produtos', 'classe' => 'num direita'],
                ['titulo' => 'Quantidade', 'classe' => 'num direita'], ['titulo' => 'Valor (custo médio)', 'classe' => 'num direita'],
                ['titulo' => 'Valor (último custo)', 'classe' => 'num direita']];
            $saida = array_map(fn($l) => [$l[0], $l[1], $l[2] === '' ? '' : $l[2], self::qtd($l[3]),
                $l[4] === null ? '—' : number_format($l[4], 2, ',', '.'), $l[5] === null ? '—' : number_format($l[5], 2, ',', '.')], $linhas);
            return $exportacao->pdf($arquivo, 'Evolução do estoque', $colunas, $saida, $filtros, 'landscape');
        }
        $tabela = [['Bloco', 'Descrição', 'Produtos', 'Quantidade', 'Valor (custo médio)', 'Valor (último custo)']];
        foreach ($linhas as $l) {
            $tabela[] = [$l[0], $l[1], $l[2], (float) $l[3], $l[4] === null ? '' : (float) $l[4], $l[5] === null ? '' : (float) $l[5]];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $tabela);
        }
        return $exportacao->xlsx($arquivo, 'Evolução do estoque', $tabela, $filtros);
    }

    private static function qtd($valor): string
    {
        return rtrim(rtrim(number_format((float) $valor, 4, ',', '.'), '0'), ',');
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 ? date('d/m/Y', strtotime($data)) : '';
    }
}
