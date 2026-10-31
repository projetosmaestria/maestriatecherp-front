<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Financeiro > Cartões: lançamentos de cartão de crédito e débito (os do Movimento de cartões do desktop)
 * pela data de lançamento ou de crédito — valor bruto, líquido, taxas, recebido, a receber e atrasado comparados com
 * o mês anterior, mês a mês, por cartão, por conta, crédito × débito, agenda das próximas semanas, atrasados por
 * faixa e a lista dos lançamentos (GET /analise_cartoes e /analise_cartoes/lancamentos).
 * Permissão 158 - Movimento de cartões: .01 Consultar (também para exportar); a API aplica as empresas liberadas.
 */
class Cards extends BaseController
{
    private const PERMISSAO = '158.01';
    private const PARAMETROS = ['data_inicial', 'data_final', 'data_base', 'filial', 'conta', 'cartao'];
    private const MESES = ['', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    private const INDICADORES = [
        'bruto' => 'Valor bruto', 'taxas' => 'Taxas', 'liquido' => 'Valor líquido', 'recebido' => 'Recebido',
        'a_receber' => 'A receber', 'atrasado' => 'Atrasado (crédito previsto sem baixa)',
    ];
    private const SITUACOES = ['recebido' => 'Recebido', 'a_receber' => 'A receber', 'atrasado' => 'Atrasado'];
    private const POR_PAGINA = 5000;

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
            'pagetitle' => 'Cartões',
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
        $this->scripts_m[] = '/dist/js/crm/cartoes.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('crm/cards', $this->context);
    }

    /** Indicadores, mês a mês, por cartão e conta, agenda e atrasados em XLSX, CSV ou PDF. */
    public function exportar($formato = 'xlsx')
    {
        $formato = $this->formato($formato);
        if ($negado = sem_permissao(self::PERMISSAO, 'crm/home')) {
            return $negado;
        }
        [$status, $dados] = $this->api('analise_cartoes', $this->query());
        if ($status !== 200 || !isset($dados->resumo)) {
            return $this->falha($status, $dados, 'a análise de cartões');
        }

        // [bloco, descrição, valor, anterior / líquido / pendente, detalhe]
        $linhas = [];
        $r = $dados->resumo;
        foreach (self::INDICADORES as $chave => $nome) {
            $i = $r->$chave;
            $linhas[] = ['Indicadores', $nome, $i->valor, $i->anterior, $i->variacao === null ? '' : self::percentual($i->variacao) . ' vs período anterior'];
        }
        $linhas[] = ['Indicadores', 'Lançamentos (parcelas)', null, null, number_format($r->lancamentos, 0, ',', '.')];
        $linhas[] = ['Indicadores', 'Taxa média', null, null, $r->taxa_media === null ? '' : self::percentual($r->taxa_media)];
        $linhas[] = ['Indicadores', 'Prazo médio de crédito (dias)', null, null, $r->prazo_medio === null ? '' : number_format((float) $r->prazo_medio, 1, ',', '.')];
        foreach ($dados->tipos as $t) {
            $linhas[] = ['Crédito × débito', $t->nome, $t->bruto, null, ''];
        }
        foreach ($dados->mensal as $m) {
            $linhas[] = ['Mês a mês', self::MESES[(int) substr($m->mes, 5, 2)] . '/' . substr($m->mes, 0, 4), $m->bruto, $m->liquido, 'Taxas ' . self::moeda($m->taxas) . ', recebido ' . self::moeda($m->recebido)];
        }
        foreach (['cartoes' => 'Por cartão', 'contas' => 'Por conta'] as $lista => $bloco) {
            foreach ($dados->$lista as $x) {
                $linhas[] = [$bloco, $x->nome, $x->bruto, $x->liquido, 'Taxas ' . self::moeda($x->taxas) . ($x->taxa_media === null ? '' : ' (' . self::percentual($x->taxa_media) . ')')
                    . ', a receber ' . self::moeda($x->pendente) . ', ' . $x->lancamentos . ' lançamento(s)'];
            }
        }
        foreach ($dados->proximas_semanas as $x) {
            $linhas[] = ['A receber nas próximas semanas', self::data($x->inicio) . ' a ' . self::data($x->fim), $x->valor, null, $x->lancamentos . ' lançamento(s)'];
        }
        foreach ($dados->atrasados as $x) {
            $linhas[] = ['Atrasados (dias desde o crédito previsto)', $x->nome, $x->valor, null, $x->lancamentos . ' lançamento(s)'];
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'analise-cartoes-' . date('Ymd-Hi');
        $num = fn($v) => $v === null ? '' : number_format($v, 2, ',', '.');
        $titulos = ['Bloco', 'Descrição', 'Valor (bruto)', 'Anterior / líquido', 'Detalhe'];
        $filtros = $this->descreverFiltros($dados);
        if ($formato === 'pdf') {
            $colunas = [['titulo' => $titulos[0]], ['titulo' => $titulos[1]], ['titulo' => $titulos[2], 'classe' => 'num direita'],
                ['titulo' => $titulos[3], 'classe' => 'num direita'], ['titulo' => $titulos[4]]];
            $saida = array_map(fn($l) => [$l[0], $l[1], $num($l[2]), $num($l[3]), $l[4]], $linhas);
            return $exportacao->pdf($arquivo, 'Análise de cartões', $colunas, $saida, $filtros, 'landscape');
        }
        $tabela = [$titulos];
        foreach ($linhas as $l) {
            $tabela[] = [$l[0], $l[1], $l[2] === null ? '' : (float) $l[2], $l[3] === null ? '' : (float) $l[3], $l[4]];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $tabela);
        }
        return $exportacao->xlsx($arquivo, 'Cartões', $tabela, $filtros);
    }

    /** Lançamentos dos filtros (todos, em páginas da API), em XLSX, CSV ou PDF; acima de 1.000 vai para o segundo plano. */
    public function exportarLancamentos($formato = 'xlsx')
    {
        $formato = $this->formato($formato);
        if ($negado = sem_permissao(self::PERMISSAO, 'crm/home')) {
            return $negado;
        }
        $query = $this->query();
        $situacao = (string) $this->request->getGet('situacao');
        if (isset(self::SITUACOES[$situacao])) {
            $query['situacao'] = $situacao;
        }
        $lancamentos = [];
        $offset = 0;
        do {
            [$status, $pagina] = $this->api('analise_cartoes/lancamentos', $query + ['limit' => self::POR_PAGINA, 'offset' => $offset]);
            if ($status !== 200 || !isset($pagina->data)) {
                return $this->falha($status, $pagina, 'os lançamentos de cartão');
            }
            array_push($lancamentos, ...$pagina->data);
            $offset += self::POR_PAGINA;
        } while ($offset < $pagina->total && $pagina->data);

        [, $painel] = $this->api('analise_cartoes', $this->query());
        $filtros = $this->descreverFiltros($painel) . (isset(self::SITUACOES[$situacao]) ? ' · Situação: ' . self::SITUACOES[$situacao] : '');
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'lancamentos-cartao-' . date('Ymd-Hi');
        $titulos = ['Lançamento', 'Crédito', 'Conta', 'Cartão', 'Tipo', 'Parcela', 'NSU', 'Autorização', 'Bruto', 'Taxa (%)', 'Taxas (R$)', 'Líquido', 'Situação'];
        $linha = fn($l) => [self::data($l->lancamento), self::data($l->credito), $l->conta_nome, $l->cartao, $l->tipo, $l->parcela, $l->nsu, $l->autorizacao,
            $l->bruto, $l->taxa, $l->taxas, $l->liquido, self::SITUACOES[$l->situacao] ?? ''];
        if ($formato === 'pdf') {
            $direita = ['classe' => 'num direita'];
            $colunas = [['titulo' => 'Lançamento'], ['titulo' => 'Crédito'], ['titulo' => 'Conta'], ['titulo' => 'Cartão'], ['titulo' => 'Parcela'] + $direita,
                ['titulo' => 'NSU'], ['titulo' => 'Bruto'] + $direita, ['titulo' => 'Taxas'] + $direita, ['titulo' => 'Líquido'] + $direita, ['titulo' => 'Situação']];
            $num = fn($v) => number_format((float) $v, 2, ',', '.');
            $saida = array_map(fn($l) => [self::data($l->lancamento), self::data($l->credito), $l->conta_nome, $l->cartao, $l->parcela, $l->nsu,
                $num($l->bruto), $num($l->taxas), $num($l->liquido), self::SITUACOES[$l->situacao] ?? ''], $lancamentos);
            return $exportacao->pdf($arquivo, 'Lançamentos de cartão', $colunas, $saida, $filtros, 'landscape');
        }
        $tabela = [$titulos];
        foreach ($lancamentos as $l) {
            $tabela[] = $linha($l);
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $tabela);
        }
        return $exportacao->xlsx($arquivo, 'Lançamentos', $tabela, $filtros);
    }

    private function formato($formato): string
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        return $formato;
    }

    private function query(): array
    {
        $query = [];
        foreach (self::PARAMETROS as $p) {
            $valor = trim((string) $this->request->getGet($p));
            if ($valor !== '') {
                $query[$p] = $valor;
            }
        }
        return $query;
    }

    private function api(string $rota, array $query): array
    {
        $resposta = $this->curl->request('GET', $rota, ['http_errors' => false, 'query' => $query]);
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
    }

    private function falha(int $status, $dados, string $oque)
    {
        $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', html_entity_decode($dados->message))) : '';
        return $this->response->setStatusCode($status === 403 ? 403 : 502)
            ->setBody("Não foi possível exportar {$oque} agora. " . ($motivo ?: 'Volte e tente novamente.'));
    }

    private function descreverFiltros($dados): string
    {
        if (!isset($dados->data_inicial)) {
            return '';
        }
        $filtros = ($dados->data_base === 'credito' ? 'Crédito previsto' : 'Lançamento') . ': ' . self::data($dados->data_inicial) . ' a ' . self::data($dados->data_final)
            . ' · Comparado com ' . self::data($dados->comparado_com->data_inicial) . ' a ' . self::data($dados->comparado_com->data_final)
            . ' · Posição em ' . self::data($dados->hoje);
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }
        return $filtros;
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
