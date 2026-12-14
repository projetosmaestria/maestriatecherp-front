<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Previsto x realizado (GET /previsto_realizado da API): previsão dos cenários (Financeiro > Cenários)
 * comparada com o realizado do plano financeiro, em três visões: por cenário (mês a mês), comparar cenários e por
 * centro de custo. Substitui as telas "Previsão e realização de receitas e despesas" e "Relatório comparativo de
 * cenários" do desktop. Permissões: 169.02 (por cenário e por centro de custo) e 170.01 (comparar); a API confere de novo.
 */
class Planned_actual extends BaseController
{
    private const PERMISSAO = '169.02';
    private const PERMISSAO_COMPARAR = '170.01';
    private const PARAMETROS = ['visao', 'cenario', 'cenarios', 'ano', 'filial', 'centros', 'regime', 'situacao', 'de', 'ate',
        'tipo_conta', 'todos_itens', 'zeradas', 'conta_vertical'];
    private const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    protected $context = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Previsto x realizado',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Sem nenhuma das duas permissões, o aviso é o da 169.02 (a tela principal). */
    private function semAcesso(string $visao = '')
    {
        if ($visao === 'comparar') {
            return sem_permissao(self::PERMISSAO_COMPARAR, 'financial/home');
        }
        if ($visao !== '') {
            return sem_permissao(self::PERMISSAO, 'financial/home');
        }
        if (has_permission(self::PERMISSAO) || has_permission(self::PERMISSAO_COMPARAR)) {
            return null;
        }
        return sem_permissao(self::PERMISSAO, 'financial/home');
    }

    public function index()
    {
        if ($negado = $this->semAcesso()) {
            return $negado;
        }
        $js = 'dist/js/financial/planned_actual/index.js';
        $css = 'dist/css/dashboards_financeiro.css';
        $this->context['styles'] = [
            '/plugins/toastr/toastr.min.css', '/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
            '/' . $css . '?' . @filemtime(FCPATH . $css),
        ];
        $this->context['scripts'] = ['/plugins/chart.js/Chart.min.js', '/plugins/toastr/toastr.min.js', '/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js'];
        $this->context['scripts_m'] = ['/' . $js . '?' . @filemtime(FCPATH . $js)];
        $this->context['podePrevisto'] = has_permission(self::PERMISSAO);
        $this->context['podeComparar'] = has_permission(self::PERMISSAO_COMPARAR);
        return view('financial/planned_actual/index', $this->context);
    }

    /** O relatório com os filtros da tela em XLSX (resumo + uma aba por coluna, mês a mês), CSV (uma linha por conta e mês) ou PDF. */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $query = [];
        foreach (self::PARAMETROS as $p) {
            $valor = trim((string) $this->request->getGet($p));
            if ($valor !== '') {
                $query[$p] = $valor;
            }
        }
        $visao = in_array($query['visao'] ?? '', ['cenario', 'comparar', 'centros'], true) ? $query['visao'] : 'cenario';
        if ($negado = $this->semAcesso($visao)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'previsto_realizado', ['http_errors' => false, 'query' => $query, 'timeout' => 180]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->linhas)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : '';
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody('Não foi possível gerar a exportação do previsto x realizado agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        $titulo = ['cenario' => 'Previsto x realizado', 'comparar' => 'Comparativo de cenários', 'centros' => 'Previsto x realizado por centro de custo'][$visao];
        $filtros = $this->textoFiltros($dados);
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }
        $arquivo = 'previsto-x-realizado-' . $visao . '-' . $dados->ano . '-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $this->linhasCsv($dados));
        }
        if ($formato === 'xlsx') {
            return $exportacao->xlsxAbas($arquivo, $titulo, $this->abasXlsx($dados), $filtros);
        }
        return $exportacao->pdf($arquivo, $titulo, [], [], $filtros, 'landscape', [
            'corpo' => $this->corpoPdf($dados), 'estilos' => $this->estilosPdf(), 'total' => count($dados->linhas),
        ]);
    }

    // ---------------------------------------------------------------------------------------------------------------

    private static function rd(string $rd): string
    {
        return ['R' => 'Receita', 'D' => 'Despesa'][$rd] ?? '';
    }

    private static function moeda($v): string
    {
        $n = (float) $v;
        return ($n < 0 ? '-' : '') . number_format(abs($n), 2, ',', '.');
    }

    private static function pct($v): string
    {
        return $v === null ? '–' : number_format((float) $v, 1, ',', '.') . '%';
    }

    private function nomesMeses(object $dados): array
    {
        return array_map(fn($m) => self::MESES[(int) $m->mes - 1] ?? (string) $m->mes, $dados->meses);
    }

    private function textoFiltros(object $dados): string
    {
        $partes = [];
        if ($dados->visao === 'centros') {
            $partes[] = 'Ano ' . $dados->ano;
        }
        $partes[] = ($dados->visao === 'cenario' ? 'Cenário: ' : ($dados->visao === 'comparar' ? 'Cenários: ' : 'Centros de custo: '))
            . implode(', ', array_map(fn($c) => $c->titulo, $dados->colunas));
        $partes[] = $dados->regime === 'caixa' ? 'Realizado pelo caixa (lançamentos conciliados)' : 'Realizado pela competência dos títulos';
        if ($dados->regime === 'competencia' && $dados->situacao !== 'todos') {
            $partes[] = $dados->situacao === 'pagos' ? 'Só os títulos pagos/recebidos' : 'Só os títulos em aberto';
        }
        $meses = $this->nomesMeses($dados);
        $partes[] = 'Período: ' . (count($meses) === 12 ? 'ano inteiro' : $meses[0] . ' a ' . end($meses)) . '/' . $dados->ano;
        if (!empty($dados->tipo_conta)) {
            $partes[] = 'Contas de ' . (['A' => 'ativo', 'P' => 'passivo', 'R' => 'resultado'][$dados->tipo_conta] ?? $dados->tipo_conta);
        }
        foreach ($dados->avisos ?? [] as $aviso) {
            $partes[] = $aviso;
        }
        return implode(' · ', $partes);
    }

    /** As linhas de totais (receitas, despesas e resultado) no mesmo formato das contas. */
    private function linhasTotais(object $dados): array
    {
        $linhas = [];
        foreach (['receita' => 'Total de receitas', 'despesa' => 'Total de despesas', 'resultado' => 'Resultado'] as $campo => $rotulo) {
            $linhas[] = (object) [
                'cod_contabil' => '', 'nome' => $rotulo, 'sintetica' => true, 'receita_despesa' => $campo === 'despesa' ? 'D' : 'R', 'nivel' => 1, 'total' => true,
                'colunas' => array_map(fn($t) => $t->$campo, $dados->totais),
            ];
        }
        return $linhas;
    }

    private function linhasCsv(object $dados): array
    {
        $meses = $this->nomesMeses($dados);
        $saida = [['Coluna', 'Código contábil', 'Conta', 'Tipo', 'Receita/Despesa', 'Mês', 'Previsto', 'Realizado', 'Diferença', '% atingido']];
        foreach (array_merge($dados->linhas, $this->linhasTotais($dados)) as $l) {
            foreach ($dados->colunas as $k => $col) {
                $c = $l->colunas[$k];
                foreach ($meses as $i => $mes) {
                    $prev = (float) $c->previsto[$i];
                    $real = (float) $c->realizado[$i];
                    $saida[] = [$col->titulo, (string) $l->cod_contabil, $l->nome, !empty($l->total) ? 'Total' : ($l->sintetica ? 'Sintética' : 'Analítica'),
                        self::rd((string) $l->receita_despesa), $mes . '/' . $dados->ano, $prev, $real, (float) $c->diferenca[$i],
                        abs($prev) > 0.004 ? round($real / $prev * 100, 1) : ''];
                }
            }
        }
        return $saida;
    }

    private function abasXlsx(object $dados): array
    {
        $meses = $this->nomesMeses($dados);
        $todas = array_merge($dados->linhas, $this->linhasTotais($dados));
        $abas = [];

        // Resumo: total do período de cada coluna
        $cab = ['Código contábil', 'Conta', 'Receita/Despesa'];
        foreach ($dados->colunas as $col) {
            array_push($cab, "{$col->titulo} - previsto", "{$col->titulo} - realizado", "{$col->titulo} - diferença", "{$col->titulo} - % atingido");
        }
        $resumo = [$cab];
        foreach ($todas as $l) {
            $linha = [(string) $l->cod_contabil, str_repeat('   ', max(0, (int) $l->nivel - 1)) . $l->nome, self::rd((string) $l->receita_despesa)];
            foreach ($l->colunas as $c) {
                array_push($linha, (float) $c->total->previsto, (float) $c->total->realizado, (float) $c->total->diferenca,
                    $c->total->percentual === null ? '' : (float) $c->total->percentual);
            }
            $resumo[] = $linha;
        }
        $abas['Resumo'] = ['linhas' => $resumo, 'texto' => [1], 'congelar' => 'C2'];

        // Uma aba por coluna, mês a mês
        foreach ($dados->colunas as $k => $col) {
            $cab = ['Código contábil', 'Conta', 'Receita/Despesa'];
            foreach ($meses as $mes) {
                array_push($cab, "$mes previsto", "$mes realizado", "$mes diferença");
            }
            array_push($cab, 'Total previsto', 'Total realizado', 'Total diferença', '% atingido');
            $planilha = [$cab];
            foreach ($todas as $l) {
                $c = $l->colunas[$k];
                $linha = [(string) $l->cod_contabil, str_repeat('   ', max(0, (int) $l->nivel - 1)) . $l->nome, self::rd((string) $l->receita_despesa)];
                foreach ($meses as $i => $mes) {
                    array_push($linha, (float) $c->previsto[$i], (float) $c->realizado[$i], (float) $c->diferenca[$i]);
                }
                array_push($linha, (float) $c->total->previsto, (float) $c->total->realizado, (float) $c->total->diferenca,
                    $c->total->percentual === null ? '' : (float) $c->total->percentual);
                $planilha[] = $linha;
            }
            $nome = trim(preg_replace('/[\[\]:*?\/\\\\]/', ' ', ($k + 1) . ' - ' . $col->titulo));
            $abas[mb_substr($nome, 0, 31)] = ['linhas' => $planilha, 'texto' => [1], 'congelar' => 'C2'];
        }
        return $abas;
    }

    /** PDF: visão por cenário mês a mês (realizado com o previsto embaixo); comparação e centros com o total do período de cada coluna. */
    private function corpoPdf(object $dados): string
    {
        $todas = array_merge($dados->linhas, $this->linhasTotais($dados));
        $classe = fn($l) => !empty($l->total) ? 'pr-total' : ($l->sintetica ? 'pr-sintetica' : '');
        $conta = fn($l) => '<td class="pr-conta" style="padding-left:' . (2 + max(0, (int) $l->nivel - 1) * 8) . 'px">'
            . ($l->cod_contabil !== '' ? '<span class="pr-cod">' . esc($l->cod_contabil) . '</span> ' : '') . esc($l->nome) . '</td>';
        $celula = function ($real, $prev, $dif = null) {
            $cor = $dif === null ? '' : ((float) $dif < -0.004 ? ' pr-ruim' : '');
            return '<td class="num' . $cor . '">' . self::moeda($real) . '<div class="sub">' . self::moeda($prev) . '</div></td>';
        };

        if ($dados->visao === 'cenario') {
            $meses = $this->nomesMeses($dados);
            $h = '<table class="pr"><thead><tr><th>Conta</th>';
            foreach ($meses as $m) {
                $h .= '<th class="num">' . esc($m) . '</th>';
            }
            $h .= '<th class="num">Total</th><th class="num">Diferença</th><th class="num">%</th></tr></thead><tbody>';
            foreach ($todas as $l) {
                $c = $l->colunas[0];
                $h .= '<tr class="' . $classe($l) . '">' . $conta($l);
                foreach ($meses as $i => $m) {
                    $h .= $celula($c->realizado[$i], $c->previsto[$i], $c->diferenca[$i]);
                }
                $h .= $celula($c->total->realizado, $c->total->previsto, $c->total->diferenca)
                    . '<td class="num' . ((float) $c->total->diferenca < -0.004 ? ' pr-ruim' : '') . '">' . self::moeda($c->total->diferenca) . '</td>'
                    . '<td class="num">' . self::pct($c->total->percentual) . '</td></tr>';
            }
            return $h . '</tbody></table><p class="pr-nota">Em cada célula: realizado e, embaixo, o previsto. Diferença negativa (em vermelho) = desfavorável: receita abaixo ou despesa acima do previsto.</p>';
        }

        $h = '<table class="pr"><thead><tr><th>Conta</th>';
        foreach ($dados->colunas as $col) {
            $h .= '<th class="num">' . esc($col->titulo) . '</th>';
        }
        $h .= '</tr></thead><tbody>';
        foreach ($todas as $l) {
            $h .= '<tr class="' . $classe($l) . '">' . $conta($l);
            foreach ($l->colunas as $c) {
                $h .= '<td class="num' . ((float) $c->total->diferenca < -0.004 ? ' pr-ruim' : '') . '">' . self::moeda($c->total->realizado)
                    . '<div class="sub">prev. ' . self::moeda($c->total->previsto) . ' · ' . self::pct($c->total->percentual) . '</div></td>';
            }
            $h .= '</tr>';
        }
        return $h . '</tbody></table><p class="pr-nota">Em cada célula: realizado do período e, embaixo, o previsto e o % atingido. Em vermelho, o desfavorável: receita abaixo ou despesa acima do previsto.</p>';
    }

    private function estilosPdf(): string
    {
        return '.pr { width: 100%; border-collapse: collapse; font-size: 6.5pt; }
            .pr th { background: #1e1d3f; color: #fff; padding: 3px 2px; font-weight: bold; }
            .pr td { border-bottom: 0.5px solid #e5e7eb; padding: 2px; vertical-align: top; }
            .pr .num { text-align: right; white-space: nowrap; }
            .pr .sub { font-size: 5.5pt; }
            .pr-conta { width: 18%; }
            .pr-cod { color: #6b7280; }
            .pr-sintetica td { font-weight: bold; background: #f3f4f6; }
            .pr-total td { font-weight: bold; background: #e5e7eb; }
            .pr-ruim { color: #b91c1c; }
            .pr-nota { font-size: 6.5pt; color: #6b7280; margin-top: 6px; }';
    }
}
