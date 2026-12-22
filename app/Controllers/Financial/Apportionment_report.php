<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Relatórios gerenciais > Relatório de rateios. No desktop: menu Financeiro > Relatório de Rateios
 * (_Shared/forms_relatorio/u_relatorioRateios.pas e relatorioRateios.fr3). As linhas do rateio dos títulos a receber e
 * a pagar, com o valor e o percentual gravados, analítico (com o subtotal de cada grupo) ou sintético (uma linha por
 * grupo). Recebimentos e pagamentos são totalizados separados. Dados da API /relatorio_rateios.
 *
 * O desktop exigia a 102.33 (ratear recebimentos) e a 115.21 (ratear pagamentos) juntas. Aqui a tela abre com qualquer
 * uma das duas, e a API mostra só o lado liberado, com a visibilidade das listagens de Recebimentos e de Pagamentos.
 */
class Apportionment_report extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public const PERMISSOES = ['102.33', '115.21'];
    private const TELA = 'financial/apportionment_report';
    private const NATUREZAS = ['recebimentos' => 'Recebimentos', 'pagamentos' => 'Pagamentos'];
    private const SITUACOES = ['baixado' => 'Baixado', 'aberto' => 'Em aberto', 'perdido' => 'Perdido'];
    // Filtros repassados à API (ela valida cada um), com o formato que cada um pode ter
    private const FILTROS = [
        'tipo' => '/^(analitico|sintetico)$/',
        'agrupar' => '/^[a-z_]{1,20}$/',
        'naturezas' => '/^[a-z,]{1,30}$/',
        'situacao' => '/^[a-z]{1,15}$/',
        'titulos' => '/^[a-z]{1,15}$/',
        'tipo_data' => '/^[a-z]{1,15}$/',
        'data_inicial' => '/^\d{4}-\d{2}-\d{2}$/',
        'data_final' => '/^\d{4}-\d{2}-\d{2}$/',
        'filial' => '/^\d{1,6}$/',
        'cliente' => '/^\d{1,9}$/',
        'fornecedor' => '/^\d{1,9}$/',
        'nome' => '/^[RF]$/',
        'texto' => '/^.{1,100}$/u',
        'ordem' => '/^[a-z_]{2,30}$/',
        'direcao' => '/^(asc|desc)$/',
        'colunas' => '/^[a-z_,]{1,600}$/',
        'avancado' => '/^.+$/su',
    ];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Relatório de rateios',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** A tela abre com a permissão de ratear recebimentos ou a de ratear pagamentos. */
    public static function liberada(): bool
    {
        foreach (self::PERMISSOES as $codigo) {
            if (has_permission($codigo)) {
                return true;
            }
        }
        return false;
    }

    private function semPermissao()
    {
        if (self::liberada()) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSOES[0]) . '<br><small>Para ver os pagamentos rateados, a permissão é a 115.21 (Pagamentos &gt; Ratear).</small>');
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado (select2)
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/financial/apportionment_report/index.js';
        $this->context += ['styles' => $this->styles, 'scripts' => $this->scripts, 'scripts_m' => $this->scripts_m];
        return view('financial/apportionment_report/index', $this->context);
    }

    /** Parâmetros da API a partir da querystring da tela (os mesmos da grid). */
    private function filtros(): array
    {
        $saida = [];
        foreach (self::FILTROS as $campo => $formato) {
            $valor = trim((string) $this->request->getGet($campo));
            if ($valor !== '' && preg_match($formato, $valor)) {
                $saida[$campo] = $valor;
            }
        }
        return $saida;
    }

    /**
     * Exporta o relatório com os filtros e a ordem da grid (ou só as linhas marcadas).
     * GET financial/apportionment_report/exportar/{csv|xlsx|pdf}?<filtros>&selecionados=&avancado_texto=&descricao=
     * XLSX e CSV do analítico com as colunas escolhidas pelo usuário; o PDF com o layout do desktop.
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

        $filtros = $this->filtros();
        $resposta = $this->curl->request('GET', 'relatorio_rateios/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => $filtros + ['offset' => 0, 'limit' => -1],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dados->message ?? 'Não foi possível exportar.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o relatório de rateios agora. Volte e tente novamente.');
        }

        $analitico = ($dados->tipo ?? '') === 'analitico';
        $registros = $dados->data;
        $selecionados = array_filter(explode('~', mb_substr(trim((string) $this->request->getGet('selecionados')), 0, 200000)), fn($v) => $v !== '');
        if ($selecionados) {
            $marcadas = array_flip($selecionados);
            $registros = array_values(array_filter($registros, fn($r) => isset($marcadas[(string) ($analitico ? $r->linha : $r->id)])));
        }
        // Totais de cada natureza (nunca somadas uma na outra): os da API ou os das linhas marcadas
        $totais = [];
        foreach (self::NATUREZAS as $natureza => $nome) {
            $doTipo = array_filter($registros, fn($r) => $r->natureza === $natureza);
            if (!$doTipo) continue;
            // Títulos dos grupos: o mesmo título pode estar em vários, por isso o total vem da API, e não da soma deles
            $totais[$natureza] = $selecionados ? self::somar($doTipo) : $dados->resumo->$natureza;
        }

        $exportacao = new Exportacao($this->curl);
        $agrupamento = (string) ($dados->agrupamento ?? '');
        $semGrupo = ($dados->agrupar ?? '') === 'nenhum';
        $titulo = 'Relatório de rateios ' . ($analitico ? 'analítico' : 'sintético') . ($semGrupo ? '' : ' por ' . mb_strtolower($agrupamento));
        $arquivo = 'relatorio-rateios-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, count($selecionados));

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $titulo, $analitico, $semGrupo, $agrupamento, $registros, $totais, $descricao);
        }

        if (!$analitico) {
            $linhas = [['Tipo', $semGrupo ? 'Grupo' : $agrupamento, 'Detalhe', 'Títulos', 'Linhas do rateio', 'Valor rateado', '% do total']];
            foreach ($registros as $r) {
                $linhas[] = [self::NATUREZAS[$r->natureza], (string) $r->nome, (string) ($r->sub ?? ''), (int) $r->titulos, (int) $r->linhas, (float) $r->valor, $r->participacao === null ? '' : (float) $r->participacao];
            }
            foreach ($totais as $natureza => $t) {
                $linhas[] = ['Total de ' . mb_strtolower(self::NATUREZAS[$natureza]), '', '', $t->titulos ?? '', (int) $t->linhas, (float) $t->valor, ''];
            }
            return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [0, 1, 2], 'C2');
        }

        // Analítico: o tipo, o grupo e as colunas da grid do usuário
        $chaves = isset($filtros['colunas']) ? explode(',', $filtros['colunas']) : (array) ($dados->colunas ?? []);
        $numero = fn($campo) => fn($r) => isset($r->$campo) ? (float) $r->$campo : '';
        $desenhos = [
            'titulo' => fn($c) => [[$c->rotulo, fn($r) => trim((string) ($r->documento ?? '')), true]],
            'pessoa' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->pessoa_nome ?? ''), true]],
            'percentual' => fn($c) => [[$c->rotulo, $numero('percentual'), false]],
            'rateado' => fn($c) => [[$c->rotulo, $numero('valor'), false], ['Rateio diferente do título', fn($r) => !empty($r->diferente) ? 'Sim' : '', true]],
            'situacao_titulo' => fn($c) => [[$c->rotulo, fn($r) => self::SITUACOES[$r->situacao ?? ''] ?? '', true]],
        ];
        $linhas = $exportacao->linhasDasColunas('relatorio_rateios', $chaves, $registros, $colunasTexto, $desenhos);
        if (!$linhas) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível carregar as colunas do relatório agora. Volte e tente novamente.');
        }
        $prefixo = $semGrupo ? 1 : 2;
        foreach ($linhas as $i => $l) {
            $r = $registros[$i - 1] ?? null;
            $inicio = $i === 0 ? ['Tipo', $agrupamento] : [self::NATUREZAS[$r->natureza], (string) ($r->grupo_nome ?? '')];
            $linhas[$i] = array_merge(array_slice($inicio, 0, $prefixo), $l);
        }
        $posicaoValor = array_search('Valor rateado', $linhas[0], true);
        foreach ($totais as $natureza => $t) {
            $linha = array_fill(0, count($linhas[0]), '');
            $linha[0] = 'Total de ' . mb_strtolower(self::NATUREZAS[$natureza]);
            $linha[$posicaoValor] = (float) $t->valor;
            $linhas[] = $linha;
        }
        $colunasTexto = array_merge(range(0, $prefixo - 1), array_map(fn($x) => $x + $prefixo, $colunasTexto));
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, $semGrupo ? 'B2' : 'C2');
    }

    /** Totais das linhas marcadas. No sintético a quantidade de títulos fica de fora: um título pode estar em vários grupos. */
    private static function somar(array $registros): object
    {
        $porGrupo = isset(reset($registros)->linhas);
        return (object) [
            'titulos' => $porGrupo ? null : count(array_unique(array_map(fn($r) => $r->codigo, $registros))),
            'linhas' => $porGrupo ? array_sum(array_map(fn($r) => (int) $r->linhas, $registros)) : count($registros),
            'valor' => array_sum(array_map(fn($r) => (float) $r->valor, $registros)),
        ];
    }

    /** PDF como o desktop: Recebimentos e Pagamentos separados, os grupos com o subtotal e o total de cada um. */
    private function pdf(Exportacao $exportacao, string $arquivo, string $titulo, bool $analitico, bool $semGrupo, string $agrupamento, array $registros, array $totais, string $descricao)
    {
        $e = fn($t) => esc((string) $t);
        $cab = $analitico
            ? ['Documento' => 10, 'Cliente/fornecedor' => 18, 'Lançamento' => 7, 'Vencimento' => 7, 'Pagamento' => 7, 'Valor do título' => 9, '% do rateio' => 6, 'Valor rateado' => 9, 'Plano financeiro' => 14, 'Centro de custo' => 13]
            : [($semGrupo ? 'Grupo' : $agrupamento) => 50, 'Títulos' => 10, 'Linhas do rateio' => 12, 'Valor rateado' => 16, '% do total' => 12];
        $direita = ['Valor do título', '% do rateio', 'Valor rateado', 'Títulos', 'Linhas do rateio', '% do total'];
        $colunas = count($cab);
        $thead = '<thead><tr>';
        foreach ($cab as $nome => $largura) {
            $thead .= '<th style="width:' . $largura . '%"' . (in_array($nome, $direita, true) ? ' class="num direita"' : '') . '>' . $e($nome) . '</th>';
        }
        $thead .= '</tr></thead>';
        $num = fn($t) => '<td class="num direita">' . $t . '</td>';
        $quantidade = fn($s) => ($s->titulos ?? null) === null ? '' : ' · ' . self::inteiro($s->titulos) . ((int) $s->titulos === 1 ? ' título' : ' títulos');
        $soma = fn(string $rotulo, $s, string $classe) => '<tr class="' . $classe . '"><td colspan="' . ($analitico ? 7 : 1) . '">' . $e($rotulo) . ($analitico ? $quantidade($s) : '') . '</td>'
            . ($analitico ? $num(self::numero($s->valor)) . '<td colspan="2"></td>' : $num(($s->titulos ?? null) === null ? '' : self::inteiro($s->titulos)) . $num(self::inteiro($s->linhas)) . $num(self::numero($s->valor)) . '<td></td>') . '</tr>';

        $partes = ['<table class="lista">' . $thead . '<tbody>'];
        $naTabela = 0;
        $total = count($registros);
        $grupo = [];
        foreach ($registros as $i => $r) {
            // Tabelas de até ~100 linhas: o Dompdf consome muita memória numa tabela única com milhares de linhas
            if ($naTabela >= 100) {
                $partes[] = '</tbody></table><table class="lista">' . $thead . '<tbody>';
                $naTabela = 0;
            }
            $anterior = $registros[$i - 1] ?? null;
            $proximo = $registros[$i + 1] ?? null;
            $chave = fn($x) => $x ? $x->natureza . '|' . ($x->grupo_chave ?? '') : null;
            if (!$anterior || $anterior->natureza !== $r->natureza) {
                $partes[] = '<tr class="ra-natureza"><td colspan="' . $colunas . '">' . self::NATUREZAS[$r->natureza] . '</td></tr>';
            }
            if ($analitico) {
                if (!$semGrupo && $chave($anterior) !== $chave($r)) {
                    $partes[] = '<tr class="ra-grupo"><td colspan="' . $colunas . '">' . $e($r->grupo_nome ?? '') . '</td></tr>';
                    $grupo = [];
                }
                $grupo[] = $r;
                $partes[] = '<tr><td>' . $e($r->documento ?? '') . '</td><td>' . $e($r->pessoa_nome ?? '') . '</td><td>' . self::dataBr($r->data_lancamento) . '</td><td>' . self::dataBr($r->vencimento)
                    . '</td><td>' . self::dataBr($r->data_pagamento) . '</td>' . $num(self::numero($r->valor_titulo) . (!empty($r->diferente) ? ' *' : '')) . $num(self::numero($r->percentual)) . $num(self::numero($r->valor))
                    . '<td>' . $e($r->plano_financeiro_nome ?? '') . '</td><td>' . $e($r->centro_custo_nome ?? '')
                    . (!empty($r->atividade_nome) ? '<br><span class="sub">' . $e($r->atividade_nome) . '</span>' : '') . '</td></tr>';
                if (!$semGrupo && $chave($proximo) !== $chave($r)) {
                    $partes[] = $soma('Subtotal de ' . ($r->grupo_nome ?? ''), self::somar($grupo), 'ra-subtotal');
                }
            } else {
                $partes[] = '<tr><td>' . $e($r->nome) . (!empty($r->sub) ? '<br><span class="sub">' . $e($r->sub) . '</span>' : '') . '</td>' . $num(self::inteiro($r->titulos)) . $num(self::inteiro($r->linhas))
                    . $num(self::numero($r->valor)) . $num($r->participacao === null ? '—' : self::numero($r->participacao) . '%') . '</tr>';
            }
            if (!$proximo || $proximo->natureza !== $r->natureza) {
                $partes[] = $soma('Total de ' . mb_strtolower(self::NATUREZAS[$r->natureza]), $totais[$r->natureza], 'ra-total');
            }
            $naTabela++;
        }
        if (!$total) {
            $partes[] = '<tr><td colspan="' . $colunas . '" style="text-align:center; padding: 16px">Nenhum rateio encontrado com os filtros aplicados.</td></tr>';
        }
        $partes[] = '</tbody></table>';
        if ($analitico && array_filter($registros, fn($r) => !empty($r->diferente))) {
            $partes[] = '<p class="sub">* A soma do rateio é diferente do valor do título.</p>';
        }
        $estilos = '.sub { font-weight: normal; color: #555; } .ra-natureza td { background: #375265; color: #fff; font-weight: bold; } .ra-grupo td { background: #e8eef3; font-weight: bold; }'
            . ' .ra-subtotal td { font-weight: bold; border-top: 1px solid #94a3b8; } .ra-total td { font-weight: bold; border-top: 2px solid #375265; background: #f3f6f9; }';
        return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, $analitico ? 'landscape' : 'portrait', ['corpo' => implode('', $partes), 'estilos' => $estilos, 'total' => $total]);
    }

    /** Descrição dos filtros para o cabeçalho do relatório (a tela manda o texto dos filtros em "descricao"). */
    private function descreverFiltros(array $f, int $marcadas): string
    {
        $g = fn($c) => mb_substr(trim((string) $this->request->getGet($c)), 0, 600);
        $partes = [$g('descricao')];
        if (!empty($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (!empty($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        if ($marcadas) $partes[] = $marcadas === 1 ? 'Só a linha marcada' : 'Só as ' . $marcadas . ' linhas marcadas';
        return implode(' · ', array_filter($partes));
    }

    private static function dataBr($valor): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $valor, $m) ? "{$m[3]}/{$m[2]}/{$m[1]}" : '';
    }

    private static function numero($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    private static function inteiro($v): string
    {
        return number_format((int) $v, 0, ',', '.');
    }
}
