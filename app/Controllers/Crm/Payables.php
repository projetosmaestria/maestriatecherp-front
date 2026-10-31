<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Financeiro > Contas a pagar: títulos pelo vencimento — a pagar, pago, a vencer, vencido, provisão,
 * juros e descontos, comparados com o mês anterior, mês a mês, por plano financeiro, centro de custo, forma e tipo
 * de pagamento, posição de hoje por atraso, próximas semanas e maiores fornecedores (GET /analise_contas_pagar).
 * Permissão 115 - Pagamentos (Lançamentos/baixas): .01 Consultar (também para exportar); a API aplica .23
 * (sem ela, só os títulos aprovados), as empresas liberadas e a lista de fornecedores do colaborador.
 */
class Payables extends BaseController
{
    private const PERMISSAO = '115.01';
    private const PARAMETROS = ['data_inicial', 'data_final', 'filial'];
    private const MESES = ['', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    private const INDICADORES = [
        'a_pagar' => 'A pagar', 'pago' => 'Pago', 'a_vencer' => 'A vencer', 'vencido' => 'Vencido',
        'provisao' => 'Provisão', 'juros' => 'Juros pagos', 'descontos' => 'Descontos obtidos',
    ];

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
            'pagetitle' => 'Contas a pagar',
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
        $this->scripts_m[] = '/dist/js/crm/contas_pagar.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('crm/payables', $this->context);
    }

    /** Indicadores, mês a mês, agrupamentos, posição de hoje, próximas semanas e fornecedores em XLSX, CSV ou PDF. */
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
        $resposta = $this->curl->request('GET', 'analise_contas_pagar', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->resumo)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', html_entity_decode($dados->message))) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody('Não foi possível gerar a exportação do contas a pagar agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        // [bloco, descrição, valor, comparação/pendente, detalhe]
        $linhas = [];
        $r = $dados->resumo;
        foreach (self::INDICADORES as $chave => $nome) {
            $i = $r->$chave;
            $linhas[] = ['Indicadores', $nome, $i->valor, $i->anterior, $i->variacao === null ? '' : self::percentual($i->variacao) . ' vs período anterior'];
        }
        $linhas[] = ['Indicadores', '% pago', null, null, $r->percentual_pago === null ? '' : self::percentual($r->percentual_pago)];
        $linhas[] = ['Indicadores', '% pago em dia', null, null, $r->percentual_em_dia === null ? '' : self::percentual($r->percentual_em_dia)];
        $linhas[] = ['Indicadores', 'Atraso médio nos pagamentos (dias)', null, null, $r->atraso_medio === null ? '' : number_format((float) $r->atraso_medio, 1, ',', '.')];
        foreach ($dados->mensal as $m) {
            $linhas[] = ['Mês a mês', self::MESES[(int) substr($m->mes, 5, 2)] . '/' . substr($m->mes, 0, 4), $m->a_pagar, $m->pago, 'Vencido ' . self::moeda($m->vencido)];
        }
        $grupos = ['planos' => 'Por plano financeiro', 'centros' => 'Por centro de custo', 'formas' => 'Por forma de pagamento', 'tipos' => 'Por tipo de pagamento'];
        foreach ($grupos as $lista => $bloco) {
            foreach ($dados->$lista as $x) {
                $linhas[] = [$bloco, $x->nome, $x->valor, $x->pendente, ''];
            }
        }
        foreach ($dados->posicao_hoje as $x) {
            $linhas[] = ['Posição hoje', $x->nome, $x->valor, null, $x->titulos . ' título(s)'];
        }
        foreach ($dados->proximas_semanas as $x) {
            $linhas[] = ['Próximas semanas', self::data($x->inicio) . ' a ' . self::data($x->fim), $x->valor, null, $x->titulos . ' título(s)'];
        }
        foreach ($dados->fornecedores as $x) {
            $detalhe = $x->titulos . ' título(s)';
            if ($x->vencido > 0) {
                $detalhe .= ', vencido ' . self::moeda($x->vencido) . ', maior atraso ' . $x->maior_atraso . ' dia(s)';
            }
            if ($x->proximo_vencimento) {
                $detalhe .= ', próximo vencimento ' . self::data($x->proximo_vencimento);
            }
            $linhas[] = ['Maiores fornecedores em aberto', $x->nome . ($x->razao && $x->razao !== $x->nome ? ' — ' . $x->razao : ''), $x->valor, $x->vencido, $detalhe];
        }

        $filtros = 'Vencimento: ' . self::data($dados->data_inicial) . ' a ' . self::data($dados->data_final)
            . ' · Comparado com ' . self::data($dados->comparado_com->data_inicial) . ' a ' . self::data($dados->comparado_com->data_final)
            . ' · Posição em ' . self::data($dados->hoje);
        if ($dados->somente_aprovados) {
            $filtros .= ' · Só os títulos aprovados para pagamento (sem a permissão 115.23)';
        }
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'analise-contas-a-pagar-' . date('Ymd-Hi');
        $num = fn($v) => $v === null ? '' : number_format($v, 2, ',', '.');
        $titulos = ['Bloco', 'Descrição', 'Valor', 'Anterior / pago / pendente / vencido', 'Detalhe'];
        if ($formato === 'pdf') {
            $colunas = [['titulo' => $titulos[0]], ['titulo' => $titulos[1]], ['titulo' => $titulos[2], 'classe' => 'num direita'],
                ['titulo' => $titulos[3], 'classe' => 'num direita'], ['titulo' => $titulos[4]]];
            $saida = array_map(fn($l) => [$l[0], $l[1], $num($l[2]), $num($l[3]), $l[4]], $linhas);
            return $exportacao->pdf($arquivo, 'Análise do contas a pagar', $colunas, $saida, $filtros, 'landscape');
        }
        $tabela = [$titulos];
        foreach ($linhas as $l) {
            $tabela[] = [$l[0], $l[1], $l[2] === null ? '' : (float) $l[2], $l[3] === null ? '' : (float) $l[3], $l[4]];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $tabela);
        }
        return $exportacao->xlsx($arquivo, 'Contas a pagar', $tabela, $filtros);
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private static function percentual($valor): string
    {
        return number_format((float) $valor, 1, ',', '.') . '%';
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime($data)) : '';
    }
}
