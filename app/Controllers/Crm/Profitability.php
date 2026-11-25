<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Vendas e Faturamento > Lucratividade de pedidos: itens das notas de venda (transações com "Gerar BI")
 * com custo médio, lucro e % lucro, agrupáveis por nota, produto, marca, grupo, vendedor ou cliente
 * (GET /lucratividade_vendas). Permissões 394 - Dashboard de Vendas: .01 Acessar e .04 Visualizar valores
 * financeiros (a tela é só de valores); .02/.03 ampliam o escopo; sem .05 o período é o mês atual.
 */
class Profitability extends BaseController
{
    private const PERMISSAO_ACESSAR = '394.01';
    private const PERMISSAO_FINANCEIRO = '394.04';
    private const LIMITE_PDF = 1500;

    // Colunas de cada visão na exportação: [título, campo, tipo]
    private const COLUNAS = [
        'itens' => [
            ['Data', 'data', 'data'], ['NF', 'numero_nf', 'texto'], ['Cliente', 'cliente', 'texto'], ['Vendedor', 'vendedor', 'texto'],
            ['Marca', 'marca', 'texto'], ['Grupo', 'grupo', 'texto'], ['Cód. produto', 'produto', 'texto'], ['Produto', 'descricao', 'texto'],
            ['Qtd.', 'quantidade', 'qtd'], ['Valor unitário', 'unitario', 'moeda'], ['Custo médio', 'custo_medio', 'moeda'],
            ['Total custo médio', 'custo', 'moeda'], ['Desconto', 'desconto', 'moeda'], ['Vl. líquido', 'liquido', 'moeda'],
            ['Vl. lucro', 'resultado_mktp', 'moeda'], ['Lucro antes do marketplace', 'lucro', 'moeda'], ['Frete', 'frete', 'moeda'],
            ['Canal', 'canal', 'texto'], ['Pedido', 'pedido', 'texto'], ['Comissões e tarifas', 'marketplace', 'moeda'],
            ['% Lucro', 'margem_mktp', 'pct'],
        ],
        'notas' => [
            ['Data', 'data', 'data'], ['NF', 'numero_nf', 'texto'], ['Cliente', 'cliente', 'texto'], ['Vendedor', 'vendedor', 'texto'],
            ['Itens', 'itens', 'qtd'], ['Qtd.', 'quantidade', 'qtd'], ['Vl. bruto', 'bruto', 'moeda'], ['Desconto', 'desconto', 'moeda'],
            ['Vl. líquido', 'liquido', 'moeda'], ['Custo médio', 'custo', 'moeda'], ['Vl. lucro', 'resultado_mktp', 'moeda'], ['% Lucro', 'margem_mktp', 'pct'], ['Frete', 'frete', 'moeda'],
            ['Canal', 'canal', 'texto'], ['Pedido', 'pedido', 'texto'], ['Comissões e tarifas', 'marketplace', 'moeda'],
            ['Lucro antes do marketplace', 'lucro', 'moeda'],
        ],
        // Rentabilidade por canal (venda direta e cada marketplace)
        'canais' => [
            ['Canal', 'nome', 'texto'], ['Notas', 'notas', 'qtd'], ['Vl. líquido', 'liquido', 'moeda'], ['Custo médio', 'custo', 'moeda'],
            ['Comissões e tarifas', 'comissoes', 'moeda'], ['Frete do marketplace', 'frete_mktp', 'moeda'], ['Outros descontos/acréscimos', 'outros_mktp', 'moeda'],
            ['Vl. lucro', 'resultado_mktp', 'moeda'], ['% Lucro', 'margem_mktp', 'pct'], ['Lucro antes do marketplace', 'lucro', 'moeda'], ['% antes do marketplace', 'margem', 'pct'],
        ],
        'produtos' => [
            ['Cód.', 'chave', 'texto'], ['Produto', 'nome', 'texto'], ['Marca', 'marca', 'texto'], ['Grupo', 'grupo', 'texto'], ['Notas', 'notas', 'qtd'],
            ['Qtd.', 'quantidade', 'qtd'], ['Desconto', 'desconto', 'moeda'], ['Vl. líquido', 'liquido', 'moeda'], ['Custo médio', 'custo', 'moeda'],
            ['Vl. lucro', 'resultado_mktp', 'moeda'], ['% Lucro', 'margem_mktp', 'pct'], ['Frete', 'frete', 'moeda'],
        ],
        'clientes' => [
            ['Cód.', 'chave', 'texto'], ['Cliente', 'nome', 'texto'], ['Cidade', 'cidade', 'texto'], ['Notas', 'notas', 'qtd'], ['Qtd.', 'quantidade', 'qtd'],
            ['Desconto', 'desconto', 'moeda'], ['Vl. líquido', 'liquido', 'moeda'], ['Custo médio', 'custo', 'moeda'], ['Vl. lucro', 'resultado_mktp', 'moeda'],
            ['% Lucro', 'margem_mktp', 'pct'], ['Frete', 'frete', 'moeda'],
        ],
    ];
    private const AGRUPADA = [
        ['Notas', 'notas', 'qtd'], ['Qtd.', 'quantidade', 'qtd'], ['Desconto', 'desconto', 'moeda'], ['Vl. líquido', 'liquido', 'moeda'],
        ['Custo médio', 'custo', 'moeda'], ['Vl. lucro', 'resultado_mktp', 'moeda'], ['% Lucro', 'margem_mktp', 'pct'], ['Frete', 'frete', 'moeda'],
    ];
    private const VISOES = [
        'itens' => 'Itens', 'notas' => 'Notas', 'produtos' => 'Produtos', 'marcas' => 'Marcas',
        'grupos' => 'Grupos', 'vendedores' => 'Vendedores', 'clientes' => 'Clientes', 'canais' => 'Canais',
    ];
    private const PARAMETROS = ['data_inicial', 'data_final', 'filial', 'escopo', 'visao', 'vendedor', 'marca', 'grupo', 'cliente', 'produto', 'nota', 'texto', 'margem_abaixo', 'ordem', 'direcao', 'canal'];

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
            '/plugins/toastr/toastr.min.js',
        ];
        $this->context = [
            'pagetitle' => 'Lucratividade de pedidos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        foreach ([self::PERMISSAO_ACESSAR, self::PERMISSAO_FINANCEIRO] as $codigo) {
            if ($negado = sem_permissao($codigo)) {
                return $negado;
            }
        }
        $this->scripts_m[] = '/dist/js/crm/lucratividade.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['visoes'] = self::VISOES;
        return view('crm/profitability', $this->context);
    }

    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        foreach ([self::PERMISSAO_ACESSAR, self::PERMISSAO_FINANCEIRO] as $codigo) {
            if ($negado = sem_permissao($codigo)) {
                return $negado;
            }
        }

        $query = ['offset' => 0, 'limit' => -1];
        foreach (self::PARAMETROS as $p) {
            $valor = trim((string) $this->request->getGet($p));
            if ($valor !== '') {
                $query[$p] = $valor;
            }
        }
        $visao = array_key_exists($query['visao'] ?? '', self::VISOES) ? $query['visao'] : 'itens';
        $resposta = $this->curl->request('GET', 'lucratividade_vendas', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody('Não foi possível gerar a exportação da lucratividade agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        $colunas = self::COLUNAS[$visao] ?? array_merge([[rtrim(self::VISOES[$visao], 's'), 'nome', 'texto']], self::AGRUPADA);
        if ($visao === 'vendedores') {
            $colunas[0][0] = 'Vendedor';
        }
        $titulo = 'Lucratividade de pedidos — ' . self::VISOES[$visao];
        $filtros = 'Período: ' . self::data($dados->data_inicial) . ' a ' . self::data($dados->data_final);
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }
        $r = $dados->resumo;
        $filtros .= ' · Vl. líquido ' . self::moeda($r->liquido) . ' · Custo ' . self::moeda($r->custo) . ' · Lucro ' . self::moeda($r->lucro)
            . ' (' . ($r->margem === null ? '—' : number_format($r->margem, 1, ',', '.') . '%') . ')';
        if (!empty($r->marketplace)) {
            $filtros .= ' · Comissões e tarifas do marketplace ' . self::moeda($r->marketplace) . ' · Resultado após o marketplace ' . self::moeda($r->resultado_mktp);
        }
        if (!empty($dados->limitado)) {
            $filtros .= ' · Exportados os primeiros ' . number_format(count($dados->data), 0, ',', '.') . ' de ' . number_format($dados->total, 0, ',', '.') . ' registros';
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'lucratividade-' . $visao . '-' . date('Ymd-Hi');

        if ($formato === 'pdf') {
            // O Dompdf consome bastante memória por célula: o PDF leva as colunas essenciais e até 1.500 linhas;
            // a planilha traz todas as colunas e linhas
            ini_set('memory_limit', '512M');
            set_time_limit(180);
            if ($visao === 'itens') {
                $colunas = array_values(array_filter($colunas, fn($c) => !in_array($c[1], ['vendedor', 'marca', 'grupo', 'produto', 'custo', 'frete', 'canal', 'pedido'], true)));
            } elseif ($visao === 'notas') {
                $colunas = array_values(array_filter($colunas, fn($c) => !in_array($c[1], ['vendedor', 'frete', 'pedido'], true)));
            }
            $lista = array_slice($dados->data, 0, self::LIMITE_PDF);
            if (count($dados->data) > self::LIMITE_PDF) {
                $filtros .= ' · PDF com as primeiras ' . number_format(self::LIMITE_PDF, 0, ',', '.') . ' linhas (use a planilha para todas)';
            }
            $referencia = is_numeric($this->request->getGet('referencia')) ? (float) $this->request->getGet('referencia') : 20.0;
            $cabecalho = array_map(fn($c) => ['titulo' => $c[0], 'classe' => $c[2] === 'texto' || $c[2] === 'data' ? '' : 'num direita'], $colunas);
            $linhas = array_map(function ($l) use ($colunas, $referencia) {
                return array_map(function ($c) use ($l, $referencia) {
                    $valor = $l->{$c[1]} ?? null;
                    if ($c[2] === 'pct') {
                        return $valor === null ? '—' : ['texto' => number_format($valor, 1, ',', '.') . '%', 'cor' => $valor < 0 ? '#b91c1c' : ($valor < $referencia ? '#b45309' : '#15803d')];
                    }
                    return self::formatar($valor, $c[2]);
                }, $colunas);
            }, $lista);
            return $exportacao->pdf($arquivo, $titulo, $cabecalho, $linhas, $filtros, 'landscape');
        }

        $linhas = [array_column($colunas, 0)];
        foreach ($dados->data as $l) {
            $linhas[] = array_map(function ($c) use ($l) {
                $valor = $l->{$c[1]} ?? null;
                if ($c[2] === 'data') {
                    return self::data($valor);
                }
                if ($c[2] === 'texto') {
                    return (string) $valor;
                }
                return $valor === null ? '' : (float) $valor;
            }, $colunas);
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $linhas);
        }
        return $exportacao->xlsx($arquivo, $titulo, $linhas, $filtros);
    }

    private static function formatar($valor, string $tipo): string
    {
        if ($valor === null || $valor === '') {
            return '—';
        }
        switch ($tipo) {
            case 'data':
                return self::data($valor);
            case 'moeda':
                return number_format((float) $valor, 2, ',', '.');
            case 'qtd':
                return rtrim(rtrim(number_format((float) $valor, 4, ',', '.'), '0'), ',');
            default:
                return (string) $valor;
        }
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime($data)) : '';
    }
}
