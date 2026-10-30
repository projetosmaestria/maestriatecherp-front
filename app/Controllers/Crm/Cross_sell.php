<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Vendas e Faturamento > Cross-sell: o que é vendido junto com um grupo, marca ou produto (cesta de
 * compras), com a força da associação (GET /cross_sell_vendas). Permissões 394 - Dashboard de Vendas: .01 Acessar;
 * .02/.03 ampliam o escopo; sem .05 o período é o mês atual.
 */
class Cross_sell extends BaseController
{
    private const PERMISSAO_ACESSAR = '394.01';
    private const PARAMETROS = ['data_inicial', 'data_final', 'filial', 'escopo', 'vendedor', 'tipo', 'item', 'dimensao'];
    private const TIPOS = ['grupo' => 'Grupo', 'marca' => 'Marca', 'produto' => 'Produto'];

    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = [
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/chart.js/Chart.min.js',
            '/plugins/toastr/toastr.min.js',
        ];
        $this->context = [
            'pagetitle' => 'Cross-sell',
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
        $this->scripts_m[] = '/dist/js/crm/cross_sell.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('crm/cross_sell', $this->context);
    }

    /** O que vai junto com o item analisado (grupos ou marcas, depois produtos) em XLSX, CSV ou PDF. */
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
        $resposta = $this->curl->request('GET', 'cross_sell_vendas', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !property_exists((object) $dados, 'associados')) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody('Não foi possível gerar a exportação do cross-sell agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        $item = $dados->item;
        $dimensao = $dados->dimensao === 'marca' ? 'Marca' : 'Grupo';
        $filtros = 'Período: ' . self::data($dados->data_inicial) . ' a ' . self::data($dados->data_final);
        if ($item) {
            $filtros .= ' · ' . self::TIPOS[$dados->tipo] . ' analisado: ' . $item->nome . ' · ' . $item->notas . ' de ' . $dados->total_notas
                . ' venda(s) (' . self::pct($item->percentual_vendas) . ') · faturamento dessas vendas ' . self::moeda($item->faturado);
        }
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'cross-sell-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Vai junto'], ['titulo' => 'Tipo'], ['titulo' => 'Vendas juntas', 'classe' => 'num direita'],
                ['titulo' => '% das vendas com o item', 'classe' => 'num direita'], ['titulo' => '% em todas as vendas', 'classe' => 'num direita'],
                ['titulo' => 'Força', 'classe' => 'num direita'],
            ];
            $linhas = [];
            foreach ($dados->associados as $a) {
                $linhas[] = [$a->nome, $dimensao, $a->notas, self::pct($a->percentual), self::pct($a->presenca_geral), self::forca($a->lift)];
            }
            foreach ($dados->produtos as $p) {
                $linhas[] = [$p->nome, 'Produto', $p->notas, self::pct($p->percentual), '', ''];
            }
            return $exportacao->pdf($arquivo, 'Cross-sell' . ($item ? ' — ' . $item->nome : ''), $colunas, $linhas, $filtros, 'landscape');
        }

        $tabela = [['Vai junto', 'Tipo', 'Código', 'Vendas juntas', '% das vendas com o item', 'Vendas com ele no período', '% em todas as vendas', 'Força (lift)']];
        foreach ($dados->associados as $a) {
            $tabela[] = [$a->nome, $dimensao, (string) $a->id, $a->notas, (float) $a->percentual, $a->notas_geral, (float) $a->presenca_geral, $a->lift === null ? '' : (float) $a->lift];
        }
        foreach ($dados->produtos as $p) {
            $tabela[] = [$p->nome, 'Produto', (string) $p->id, $p->notas, (float) $p->percentual, '', '', ''];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $tabela);
        }
        return $exportacao->xlsx($arquivo, 'Cross-sell', $tabela, $filtros, [3]);
    }

    private static function forca($lift)
    {
        if ($lift === null) {
            return '—';
        }
        $cor = $lift >= 1.5 ? '#15803d' : ($lift >= 1 ? '#3d5170' : '#64748b');
        return ['texto' => number_format($lift, 2, ',', '.') . '×', 'cor' => $cor];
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
