<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Vendas e Faturamento > Segmentação de produtos: faturamento por produto com Pareto e curva ABC,
 * faturamento mensal × média, clientes que mais compraram e o quadro do produto escolhido (GET /produtos_vendas).
 * Permissões 394 - Dashboard de Vendas: .01 Acessar; .02/.03 ampliam o escopo; sem .05 o período é o mês atual.
 */
class Products extends BaseController
{
    private const PERMISSAO_ACESSAR = '394.01';
    private const PARAMETROS = ['data_inicial', 'data_final', 'filial', 'escopo', 'vendedor', 'marca', 'grupo', 'pareto'];

    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/chart.js/Chart.min.js',
            '/plugins/toastr/toastr.min.js',
        ];
        $this->context = [
            'pagetitle' => 'Segmentação de produtos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO_ACESSAR, 'crm/home')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/produtos.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('crm/products', $this->context);
    }

    /** Ranking (com os filtros, a busca e a classe da tela) em XLSX, CSV ou PDF. */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO_ACESSAR, 'crm/home')) {
            return $negado;
        }

        $query = [];
        foreach (self::PARAMETROS as $p) {
            $valor = trim((string) $this->request->getGet($p));
            if ($valor !== '') {
                $query[$p] = $valor;
            }
        }
        $resposta = $this->curl->request('GET', 'produtos_vendas', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->ranking)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody('Não foi possível gerar a exportação da segmentação de produtos agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        // Mesma busca e classe da grid
        $texto = mb_strtolower(trim((string) $this->request->getGet('texto')));
        $classe = strtoupper(trim((string) $this->request->getGet('classe')));
        $lista = array_values(array_filter($dados->ranking, function ($c) use ($texto, $classe) {
            if ($classe !== '' && $c->classe !== $classe) {
                return false;
            }
            return $texto === '' || mb_strpos(mb_strtolower($c->nome . ' ' . $c->marca . ' ' . $c->grupo . ' ' . $c->produto), $texto) !== false;
        }));

        $r = $dados->resumo;
        $filtros = 'Período: ' . self::data($dados->data_inicial) . ' a ' . self::data($dados->data_final)
            . ' · ' . $r->produtos_pareto . ' produto(s) (' . self::pct($r->percentual_produtos_pareto) . ') representam ' . $dados->pareto
            . '% do faturamento, totalizando ' . self::moeda($r->faturado_pareto) . ' de ' . self::moeda($r->faturado)
            . (!empty($r->devolucoes->valor) ? ' (líquido de devoluções de venda: ' . self::moeda($r->devolucoes->valor) . ')' : '')
            . ' · Classe A até ' . $dados->pareto . '%, B até ' . $dados->limite_b . '%, C o restante';
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'segmentacao-produtos-' . date('Ymd-Hi');
        $cores = ['A' => '#15803d', 'B' => '#b45309', 'C' => '#64748b'];

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            $colunas = [
                ['titulo' => 'Pos.', 'classe' => 'num direita'], ['titulo' => 'Produto'], ['titulo' => 'Qtd.', 'classe' => 'num direita'],
                ['titulo' => 'Clientes', 'classe' => 'num direita'], ['titulo' => 'Faturamento', 'classe' => 'num direita'],
                ['titulo' => '% total', 'classe' => 'num direita'], ['titulo' => '% acum.', 'classe' => 'num direita'],
                ['titulo' => 'Classe'], ['titulo' => 'Última venda'],
            ];
            $linhas = array_map(fn($c) => [
                $c->posicao, ['texto' => $c->nome, 'sub' => implode(' · ', array_filter([(string) $c->produto, $c->marca, $c->grupo]))],
                rtrim(rtrim(number_format($c->quantidade, 4, ',', '.'), '0'), ','), $c->clientes,
                number_format($c->faturado, 2, ',', '.'), self::pct($c->percentual), self::pct($c->acumulado),
                ['texto' => $c->classe, 'cor' => $cores[$c->classe] ?? '#64748b'], self::data($c->ultima),
            ], array_slice($lista, 0, 3000));
            return $exportacao->pdf($arquivo, 'Segmentação de produtos', $colunas, $linhas, $filtros, 'landscape');
        }

        $linhas = [['Posição', 'Código', 'Produto', 'Marca', 'Grupo', 'Quantidade', 'Notas', 'Clientes', 'Faturamento', 'Preço médio', '% do total', '% acumulado', 'Classe', 'Última venda no período']];
        foreach ($lista as $c) {
            $linhas[] = [$c->posicao, (string) $c->produto, $c->nome, $c->marca, $c->grupo, (float) $c->quantidade, $c->notas, $c->clientes, (float) $c->faturado,
                (float) $c->preco_medio, (float) $c->percentual, (float) $c->acumulado, $c->classe, self::data($c->ultima)];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $linhas);
        }
        return $exportacao->xlsx($arquivo, 'Segmentação de produtos', $linhas, $filtros, [2]);
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private static function pct($valor): string
    {
        return number_format((float) $valor, 1, ',', '.') . '%';
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime($data)) : '';
    }
}
