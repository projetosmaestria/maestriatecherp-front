<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Vendas e Faturamento > Serviços: serviços faturados nas notas (GET /analise_servicos) — indicadores
 * comparados com o mês e o ano anterior, evolução, faturamento × ano anterior, serviços e grupos, Pareto/curva ABC dos
 * clientes com a posição no ano anterior e serviços recorrentes (mensalidades).
 * Permissões 394 - Dashboard de Vendas, como o painel de vendas: .01 Acessar (também para exportar); .02/.03 ampliam o
 * escopo; .04 lucro e margem; sem .05 o período é o mês atual. A API aplica as empresas liberadas.
 */
class Services extends BaseController
{
    private const PERMISSAO = '394.01';
    private const PARAMETROS = ['data_inicial', 'data_final', 'filial', 'escopo', 'vendedor', 'cliente', 'servico', 'grupo', 'pareto'];
    private const MESES = ['', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    private const INDICADORES = [
        'faturado' => ['Faturamento de serviços', 'moeda'], 'quantidade' => ['Quantidade de serviços', 'numero'], 'notas' => ['Notas com serviço', 'inteiro'],
        'ticket' => ['Ticket médio por nota', 'moeda'], 'clientes' => ['Clientes atendidos', 'inteiro'], 'novos' => ['Clientes novos', 'inteiro'],
        'recorrentes' => ['Clientes que já tinham serviço', 'inteiro'], 'recompra' => ['% de clientes que voltaram', 'pct'],
        'lucro' => ['Lucro (custo do serviço)', 'moeda'], 'margem' => ['Margem', 'pct'],
    ];
    private const MOVIMENTO = ['subiu' => 'Subiu', 'desceu' => 'Desceu', 'manteve' => 'Manteve', 'novo' => 'Novo no ranking'];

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
            'pagetitle' => 'Serviços',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO, 'crm/home')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/servicos.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('crm/services', $this->context);
    }

    /** Indicadores, mês a mês × ano anterior, serviços, grupos, clientes (Pareto) e recorrentes em XLSX, CSV ou PDF. */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO, 'crm/home')) {
            return $negado;
        }
        $query = [];
        foreach (self::PARAMETROS as $p) {
            $valor = trim((string) $this->request->getGet($p));
            if ($valor !== '') {
                $query[$p] = $valor;
            }
        }
        $resposta = $this->curl->request('GET', 'analise_servicos', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->indicadores)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', html_entity_decode($dados->message))) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody('Não foi possível exportar a análise de serviços agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        // [bloco, descrição, valor, mesmo período do mês anterior, mesmo período do ano anterior, detalhe]
        $linhas = [];
        foreach (self::INDICADORES as $chave => [$nome, $tipo]) {
            if (!isset($dados->indicadores->$chave)) {
                continue;
            }
            $i = $dados->indicadores->$chave;
            $pct = $tipo === 'pct';
            $var = fn($v) => $v === null ? 'sem base' : ($pct ? self::numero($v, 1) . ' p.p.' : self::numero($v, 1) . '%');
            $linhas[] = ['Indicadores', $nome, $i->valor, $i->anterior, $i->ano_anterior,
                'vs. mês anterior: ' . $var($pct ? $i->pontos : $i->variacao) . ' · vs. ano anterior: ' . $var($pct ? $i->pontos_ano : $i->variacao_ano)];
        }
        $c = $dados->comparativo_anual;
        foreach ($c->meses as $m) {
            $linhas[] = ["Faturamento {$c->ano} × {$c->anterior}", self::MESES[$m->mes], $m->faturado, null, $m->faturado_anterior,
                $m->faturado_anterior ? self::numero(($m->faturado - $m->faturado_anterior) / $m->faturado_anterior * 100, 1) . '%' : ''];
        }
        foreach ($dados->servicos as $s) {
            $linhas[] = ['Serviços', $s->nome, $s->faturado, null, $s->faturado_ano_anterior, 'Qtd. ' . self::numero($s->quantidade, 2) . ' · ' . $s->notas
                . ' nota(s) · ' . $s->clientes . ' cliente(s) · ticket ' . self::moeda($s->ticket) . ' · ' . self::numero($s->percentual, 1) . '% do total'
                . ($s->lucro !== null ? ' · lucro ' . self::moeda($s->lucro) . ' (' . self::numero($s->margem, 1) . '%)' : '')];
        }
        foreach ($dados->grupos as $g) {
            $linhas[] = ['Grupos de serviço', $g->nome, $g->faturado, null, $g->faturado_ano_anterior, 'Qtd. ' . self::numero($g->quantidade, 2) . ' · ' . self::numero($g->percentual, 1) . '% do total'];
        }
        foreach ($dados->clientes->ranking as $cl) {
            $linhas[] = ['Clientes (Pareto)', $cl->posicao . 'º ' . $cl->nome, $cl->faturado, null, $cl->faturado_anterior,
                'Classe ' . $cl->classe . ' · ' . self::numero($cl->acumulado, 1) . '% acumulado · '
                . ($cl->posicao_anterior ? 'era ' . $cl->posicao_anterior . 'º no ano anterior (' . self::MOVIMENTO[$cl->movimento] . ')' : 'sem serviço no mesmo período do ano anterior')];
        }
        foreach ($dados->recorrentes->lista as $x) {
            $linhas[] = ['Serviços recorrentes (mensalidade)', $x->cliente_nome . ' · ' . $x->servico_nome, $x->mensalidade, null, null,
                self::moeda($x->faturado) . ' em ' . $x->meses . ' de ' . $dados->recorrentes->janela->meses . ' meses · último ' . self::data($x->ultima) . ($x->ativo ? '' : ' · parado')];
        }

        $r = $dados->clientes;
        $filtros = 'Período: ' . self::data($dados->data_inicial) . ' a ' . self::data($dados->data_final)
            . ' · Comparado com ' . self::data($dados->comparado_com->data_inicial) . ' a ' . self::data($dados->comparado_com->data_final)
            . ' e com ' . self::data($dados->comparado_com_ano->data_inicial) . ' a ' . self::data($dados->comparado_com_ano->data_final)
            . ' · ' . $r->clientes_pareto . ' cliente(s) representam ' . $dados->pareto . '% do faturamento de serviços';
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'analise-servicos-' . date('Ymd-Hi');
        $titulos = ['Bloco', 'Descrição', 'Valor', 'Mês anterior', 'Ano anterior', 'Detalhe'];
        $num = fn($v) => $v === null ? '' : number_format((float) $v, 2, ',', '.');
        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            $colunas = [['titulo' => 'Bloco'], ['titulo' => 'Descrição'], ['titulo' => 'Valor', 'classe' => 'num direita'],
                ['titulo' => 'Mês anterior', 'classe' => 'num direita'], ['titulo' => 'Ano anterior', 'classe' => 'num direita'], ['titulo' => 'Detalhe']];
            $saida = array_map(fn($l) => [$l[0], $l[1], $num($l[2]), $num($l[3]), $num($l[4]), $l[5]], array_slice($linhas, 0, 3000));
            return $exportacao->pdf($arquivo, 'Análise de serviços', $colunas, $saida, $filtros, 'landscape');
        }
        $tabela = [$titulos];
        foreach ($linhas as $l) {
            $tabela[] = [$l[0], $l[1], $l[2] === null ? '' : (float) $l[2], $l[3] === null ? '' : (float) $l[3], $l[4] === null ? '' : (float) $l[4], $l[5]];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $tabela);
        }
        return $exportacao->xlsx($arquivo, 'Serviços', $tabela, $filtros);
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private static function numero($valor, int $casas): string
    {
        return number_format((float) $valor, $casas, ',', '.');
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime($data)) : '';
    }
}
