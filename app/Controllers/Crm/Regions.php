<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Vendas e Faturamento > Vendas por região: faturamento por estado, cidade (com mapa) e bairro, com a
 * comparação com o mesmo período do mês anterior (GET /regioes_vendas). Permissões 394 - Dashboard de Vendas:
 * .01 Acessar; .02/.03 ampliam o escopo; sem .05 o período é o mês atual; margem de lucro só com .04.
 */
class Regions extends BaseController
{
    private const PERMISSAO_ACESSAR = '394.01';
    private const PARAMETROS = ['data_inicial', 'data_final', 'filial', 'escopo', 'vendedor', 'uf', 'cidade', 'base'];
    private const ESTADOS = [
        'AC' => 'Acre', 'AL' => 'Alagoas', 'AP' => 'Amapá', 'AM' => 'Amazonas', 'BA' => 'Bahia', 'CE' => 'Ceará',
        'DF' => 'Distrito Federal', 'ES' => 'Espírito Santo', 'GO' => 'Goiás', 'MA' => 'Maranhão', 'MT' => 'Mato Grosso',
        'MS' => 'Mato Grosso do Sul', 'MG' => 'Minas Gerais', 'PA' => 'Pará', 'PB' => 'Paraíba', 'PR' => 'Paraná',
        'PE' => 'Pernambuco', 'PI' => 'Piauí', 'RJ' => 'Rio de Janeiro', 'RN' => 'Rio Grande do Norte',
        'RS' => 'Rio Grande do Sul', 'RO' => 'Rondônia', 'RR' => 'Roraima', 'SC' => 'Santa Catarina', 'SP' => 'São Paulo',
        'SE' => 'Sergipe', 'TO' => 'Tocantins', 'EX' => 'Exterior',
    ];

    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = [
            'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
            '/plugins/toastr/toastr.min.js',
        ];
        $this->context = [
            'pagetitle' => 'Vendas por região',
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
        $this->scripts_m[] = '/dist/js/crm/regioes.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['estados'] = self::ESTADOS;
        return view('crm/regions', $this->context);
    }

    /** Estados, cidades e (com uma cidade escolhida) bairros em XLSX, CSV ou PDF. */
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
        $resposta = $this->curl->request('GET', 'regioes_vendas', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->cidades)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody('Não foi possível gerar a exportação das vendas por região agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        // Linhas: estados, as cidades de cada um e, com cidade escolhida, os bairros dela
        $linhas = [];
        foreach ($dados->estados as $e) {
            if (!empty($dados->uf) && $e->uf !== $dados->uf) {
                continue;
            }
            $linhas[] = ['Estado', self::ESTADOS[$e->uf] ?? ($e->uf ?: 'Sem UF'), $e->uf, $e];
            foreach ($dados->cidades as $c) {
                if ($c->uf === $e->uf) {
                    $linhas[] = ['Cidade', $c->cidade, $c->uf, $c];
                    if (!empty($dados->bairros) && $dados->cidade && $dados->cidade->chave === $c->chave) {
                        foreach ($dados->bairros as $b) {
                            $linhas[] = ['Bairro', $b->bairro, $c->uf, $b];
                        }
                    }
                }
            }
        }

        $r = $dados->resumo;
        $filtros = 'Período: ' . self::data($dados->data_inicial) . ' a ' . self::data($dados->data_final)
            . ' · comparado com ' . self::data($dados->comparado_com->data_inicial) . ' a ' . self::data($dados->comparado_com->data_final)
            . ' · Faturamento ' . self::moeda($r->faturado->valor) . ' · ' . $r->notas->valor . ' venda(s)';
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'vendas-por-regiao-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            $colunas = [
                ['titulo' => 'Região'], ['titulo' => 'Faturamento', 'classe' => 'num direita'], ['titulo' => 'Mês anterior', 'classe' => 'num direita'],
                ['titulo' => '%', 'classe' => 'num direita'], ['titulo' => 'Ticket médio', 'classe' => 'num direita'],
                ['titulo' => 'Vendas', 'classe' => 'num direita'], ['titulo' => 'Clientes', 'classe' => 'num direita'],
            ];
            $saida = array_map(function ($l) {
                [$nivel, $nome, $uf, $v] = $l;
                $rotulo = $nivel === 'Estado' ? ['texto' => $nome, 'sub' => 'Estado'] : ($nivel === 'Cidade' ? $nome . ' - ' . $uf : '↳ ' . $nome);
                return [
                    $rotulo, number_format($v->faturado, 2, ',', '.'), number_format($v->faturado_anterior, 2, ',', '.'),
                    $v->variacao === null ? '—' : ['texto' => number_format($v->variacao, 1, ',', '.') . '%', 'cor' => $v->variacao < 0 ? '#b91c1c' : '#15803d'],
                    number_format($v->ticket, 2, ',', '.'), $v->notas, $v->clientes,
                ];
            }, array_slice($linhas, 0, 3000));
            return $exportacao->pdf($arquivo, 'Vendas por região', $colunas, $saida, $filtros, 'landscape');
        }

        $tabela = [['Nível', 'Região', 'UF', 'Código IBGE', 'Faturamento', 'Mesmo período do mês anterior', 'Variação %', 'Ticket médio', 'Vendas (notas)', 'Clientes']];
        foreach ($linhas as [$nivel, $nome, $uf, $v]) {
            $tabela[] = [$nivel, $nome, $uf, $nivel === 'Cidade' ? (string) ($v->ibge ?? '') : '', (float) $v->faturado, (float) $v->faturado_anterior,
                $v->variacao === null ? '' : (float) $v->variacao, (float) $v->ticket, $v->notas, $v->clientes];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $tabela);
        }
        return $exportacao->xlsx($arquivo, 'Vendas por região', $tabela, $filtros, [4]);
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
