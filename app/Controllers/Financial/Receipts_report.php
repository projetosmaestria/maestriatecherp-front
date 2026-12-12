<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Relatórios gerenciais > Relatório de recebimentos. No desktop: Relatório Gerencial > Relatório de
 * recebimentos (FINANCEIRO/forms_relatorio/u_relRecebimentos.pas, menu 375). Dados da API /relatorio_recebimentos:
 * títulos do contas a receber filtrados pela situação, período e filtro avançado, totalizados pelo que o usuário escolher
 * (cliente, plano, centro de custo, tipo de recebimento, vencimento...), sintético (uma linha por grupo) ou analítico
 * (os títulos com o subtotal de cada grupo), com juros e multa até hoje ou até a "Posição em".
 *
 * Permissão 375 - Relatório de recebimentos: .01 Visualizar vale para a consulta e a exportação (o desktop só tem essa
 * função). A API confere de novo e aplica a visibilidade da listagem de Recebimentos (empresas liberadas e vendedores).
 */
class Receipts_report extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '375.01';
    private const TELA = 'financial/receipts_report';

    public const SITUACOES = ['recebidos' => 'Recebidos', 'pendentes' => 'Pendentes', 'perdidos' => 'Perdidos', 'caucao' => 'Em caução', 'cartorio' => 'Em cartório'];
    public const AGRUPAMENTO = ['gerados' => 'Sem os agrupados', 'originadores' => 'Só os originais (sem os gerados por agrupamento)', 'todos' => 'Todos'];
    public const VENCIDOS = ['' => 'Todos os clientes', 'considerar' => 'Só clientes com títulos vencidos', 'desconsiderar' => 'Sem os clientes com títulos vencidos'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Relatório de recebimentos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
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
            '/plugins/select2/js/i18n/pt-BR.js',
            '/plugins/chart.js/Chart.min.js'
        );
        $this->scripts_m[] = '/dist/js/financial/receipts_report/index.js';
        $this->context += [
            'situacoes' => self::SITUACOES,
            'agrupamento' => self::AGRUPAMENTO,
            'vencidos' => self::VENCIDOS,
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m,
        ];
        return view('financial/receipts_report/index', $this->context);
    }

    /** Parâmetros da API a partir da querystring da tela (os mesmos da grid). */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $inteiro = fn($c) => preg_match('/^\d{1,9}$/', $g($c)) ? $g($c) : '';
        $lista = fn($c, $padrao) => preg_match($padrao, $g($c)) ? $g($c) : '';
        return array_filter([
            'tipo' => $g('tipo') === 'analitico' ? 'analitico' : 'sintetico',
            'agrupar' => $lista('agrupar', '/^[a-z_]{2,30}$/'),
            'situacoes' => $lista('situacoes', '/^[a-z]+(,[a-z]+)*$/'),
            'cartorio_pendente' => $g('cartorio_pendente') === 'S' ? 'S' : '',
            'tipo_data' => $lista('tipo_data', '/^[a-z]{2,20}$/'),
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'posicao' => $data('posicao'),
            'filial' => $inteiro('filial'),
            'cliente' => $inteiro('cliente'),
            'agrupamento' => array_key_exists($g('agrupamento'), self::AGRUPAMENTO) ? $g('agrupamento') : '',
            'vencidos' => array_key_exists($g('vencidos'), self::VENCIDOS) ? $g('vencidos') : '',
            'fora_resultado' => $g('fora_resultado') === 'S' ? 'S' : '',
            'nome' => in_array($g('nome'), ['R', 'F'], true) ? $g('nome') : '',
            'texto' => mb_substr($g('texto'), 0, 100),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta o relatório com os filtros e a ordem da grid (ou só as linhas marcadas).
     * GET financial/receipts_report/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&selecionados=&avancado_texto=&descricao=
     * Sintético: uma linha por grupo com o total geral. Analítico: planilha e CSV com as colunas escolhidas pelo usuário
     * mais o grupo de cada título; o PDF com o layout do desktop (linha do grupo, títulos e subtotal).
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

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $filtros = $this->filtros();
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $resposta = $this->curl->request('GET', 'relatorio_recebimentos/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1,
                'ordem' => preg_match('/^[a-z_]{2,30}$/', $g('ordem')) ? $g('ordem') : '',
                'direcao' => $g('direcao') === 'asc' ? 'asc' : ($g('direcao') === 'desc' ? 'desc' : ''),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dados->message ?? 'Não foi possível exportar.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o relatório de recebimentos agora. Volte e tente novamente.');
        }

        $analitico = ($dados->tipo ?? '') === 'analitico';
        $campoChave = $analitico ? 'linha' : 'chave';
        $linhasDados = $dados->data;
        $resumo = $dados->resumo ?? null;
        $selecionados = array_values(array_filter(explode('|', mb_substr($g('selecionados'), 0, 200000)), fn($v) => $v !== ''));
        if ($selecionados) {
            $marcadas = array_flip($selecionados);
            $linhasDados = array_values(array_filter($linhasDados, fn($r) => isset($marcadas[(string) ($r->$campoChave ?? '')])));
            $resumo = self::somar($linhasDados);
        }

        $exportacao = new Exportacao($this->curl);
        $agrupamento = (string) ($dados->agrupamento ?? 'Cliente');
        $semGrupo = ($dados->agrupar ?? '') === 'nenhum';
        $titulo = 'Relatório de recebimentos ' . ($analitico ? 'analítico' : 'sintético') . ($semGrupo ? '' : ' por ' . mb_strtolower($agrupamento));
        $arquivo = 'relatorio-recebimentos-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $dados, count($selecionados));
        $nomeTotal = $selecionados ? 'Total das linhas marcadas' : 'Total geral';

        if ($formato === 'pdf') {
            return $analitico
                ? $this->pdfAnalitico($exportacao, $arquivo, $titulo, $dados, $linhasDados, $resumo, $descricaoFiltros, $agrupamento, $nomeTotal)
                : $this->pdfSintetico($exportacao, $arquivo, $titulo, $linhasDados, $resumo, $descricaoFiltros, $agrupamento, $nomeTotal);
        }

        if (!$analitico) {
            $cabecalho = [$agrupamento, 'Detalhe', 'Títulos', 'Valor', 'Desconto', 'Acréscimo', 'Juros', 'Multa', 'Valor recebido', 'Total c/ juros e multa', '% do total'];
            $linha = fn($r) => [(string) ($r->nome ?? ''), (string) ($r->sub ?? ''), (int) ($r->titulos ?? 0), (float) ($r->valor ?? 0), (float) ($r->desconto ?? 0),
                (float) ($r->acrescimo ?? 0), (float) ($r->juros ?? 0), (float) ($r->multa ?? 0), (float) ($r->valor_pago ?? 0), (float) ($r->total_atualizado ?? 0),
                isset($r->participacao) && $r->participacao !== null ? (float) $r->participacao : ''];
            $linhas = array_merge([$cabecalho], array_map($linha, $linhasDados));
            if ($resumo) {
                $linhas[] = $linha((object) array_merge((array) $resumo, ['nome' => $nomeTotal, 'sub' => '', 'participacao' => null]));
            }
            return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricaoFiltros, [0, 1], 'C2');
        }

        // Analítico: o grupo de cada título e as colunas da grid do usuário
        $chaves = $colunas !== '' ? explode(',', $colunas) : (array) ($dados->colunas ?? []);
        $desenhos = [
            'titulo' => fn($c) => [[$c->rotulo, fn($r) => trim((string) ($r->documento ?? '')) . (!empty($r->rateio_percentual) ? ' (rateio ' . self::numero($r->rateio_percentual) . '%)' : ''), true]],
            'cliente' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->cliente_nome ?? ''), true]],
            'situacao_titulo' => fn($c) => [[$c->rotulo, fn($r) => self::situacao($r->situacao ?? ''), true]],
        ];
        $linhas = $exportacao->linhasDasColunas('relatorio_recebimentos', $chaves, $linhasDados, $colunasTexto, $desenhos);
        if (!$linhas) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível carregar as colunas do relatório agora. Volte e tente novamente.');
        }
        if (!$semGrupo) {
            foreach ($linhas as $i => $l) {
                array_unshift($linhas[$i], $i === 0 ? $agrupamento : (string) ($linhasDados[$i - 1]->grupo_nome ?? ''));
            }
            $colunasTexto = array_merge([0], array_map(fn($x) => $x + 1, $colunasTexto));
        }
        if ($resumo) {
            $total = $exportacao->linhasDasColunas('relatorio_recebimentos', $chaves, [(object) array_merge((array) $resumo, ['documento' => $nomeTotal, 'cliente_nome' => '', 'situacao' => ''])], $semUso, $desenhos);
            if (count($total) > 1) {
                $linhas[] = $semGrupo ? $total[1] : array_merge([$nomeTotal], $total[1]);
            }
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricaoFiltros, $colunasTexto, $semGrupo ? 'B2' : 'C2');
    }

    /** Soma das linhas marcadas (o total da exportação só delas). */
    private static function somar(array $linhas)
    {
        $soma = ['titulos' => 0];
        foreach (['valor', 'desconto', 'acrescimo', 'juros', 'multa', 'valor_pago', 'total_atualizado'] as $c) {
            $soma[$c] = array_sum(array_map(fn($r) => (float) ($r->$c ?? 0), $linhas));
        }
        $soma['titulos'] = array_sum(array_map(fn($r) => isset($r->titulos) ? (int) $r->titulos : 1, $linhas));
        return (object) $soma;
    }

    /** PDF sintético: uma linha por grupo e o total geral. */
    private function pdfSintetico(Exportacao $exportacao, string $arquivo, string $titulo, array $linhasDados, $resumo, string $filtros, string $agrupamento, string $nomeTotal)
    {
        $colunas = [
            ['titulo' => $agrupamento, 'largura' => '27%'],
            ['titulo' => 'Títulos', 'largura' => '6%', 'classe' => 'num direita'],
            ['titulo' => 'Valor', 'largura' => '10%', 'classe' => 'num direita'],
            ['titulo' => 'Desconto', 'largura' => '8%', 'classe' => 'num direita'],
            ['titulo' => 'Juros', 'largura' => '8%', 'classe' => 'num direita'],
            ['titulo' => 'Multa', 'largura' => '8%', 'classe' => 'num direita'],
            ['titulo' => 'Recebido', 'largura' => '10%', 'classe' => 'num direita'],
            ['titulo' => 'Total c/ juros e multa', 'largura' => '12%', 'classe' => 'num direita'],
            ['titulo' => '% do total', 'largura' => '7%', 'classe' => 'num direita'],
        ];
        $linha = fn($r) => [
            ['texto' => (string) ($r->nome ?? ''), 'sub' => (string) ($r->sub ?? '')],
            number_format((int) ($r->titulos ?? 0), 0, ',', '.'),
            self::moeda($r->valor ?? 0), self::moeda($r->desconto ?? 0), self::moeda($r->juros ?? 0), self::moeda($r->multa ?? 0),
            self::moeda($r->valor_pago ?? 0), self::moeda($r->total_atualizado ?? 0),
            isset($r->participacao) && $r->participacao !== null ? self::numero($r->participacao) . '%' : '—',
        ];
        $linhas = array_map($linha, $linhasDados);
        if ($resumo) {
            $linhas[] = $linha((object) array_merge((array) $resumo, ['nome' => $nomeTotal, 'sub' => '', 'participacao' => null]));
        }
        return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $filtros, 'landscape', ['total' => count($linhasDados)]);
    }

    /** PDF analítico (como o desktop): a linha do grupo, os títulos dele e o subtotal; no fim, o total geral. */
    private function pdfAnalitico(Exportacao $exportacao, string $arquivo, string $titulo, $dados, array $linhasDados, $resumo, string $filtros, string $agrupamento, string $nomeTotal)
    {
        $semGrupo = ($dados->agrupar ?? '') === 'nenhum';
        $cab = ['Documento' => '13%', 'Cliente' => '25%', 'Vencimento' => '7%', 'Recebimento' => '7%', 'Valor' => '9%', 'Desconto' => '7%',
            'Juros + multa' => '8%', 'Recebido' => '9%', 'Total atualizado' => '10%', 'Atraso' => '5%'];
        $num = ['Valor', 'Desconto', 'Juros + multa', 'Recebido', 'Total atualizado', 'Atraso'];
        $e = fn($t) => esc((string) $t);
        $thead = '<thead><tr>' . implode('', array_map(fn($t, $w) => '<th style="width:' . $w . '"' . (in_array($t, $num, true) ? ' class="num direita"' : '') . '>' . $e($t) . '</th>', array_keys($cab), $cab)) . '</tr></thead>';
        $valores = fn($r) => '<td class="num direita">' . self::moeda($r->valor ?? 0) . '</td><td class="num direita">' . self::moeda($r->desconto ?? 0) . '</td>'
            . '<td class="num direita">' . self::moeda((float) ($r->juros ?? 0) + (float) ($r->multa ?? 0)) . '</td><td class="num direita">' . self::moeda($r->valor_pago ?? 0) . '</td>'
            . '<td class="num direita">' . self::moeda($r->total_atualizado ?? 0) . '</td>';
        $somaLinha = fn(string $rotulo, $s, string $classe) => '<tr class="' . $classe . '"><td colspan="4">' . $e($rotulo) . ' · ' . number_format((int) ($s->titulos ?? 0), 0, ',', '.') . ((int) ($s->titulos ?? 0) === 1 ? ' título' : ' títulos') . '</td>' . $valores($s) . '<td></td></tr>';

        $partes = [];
        $atual = null;
        $linhasNaTabela = 0;
        $abrir = function () use (&$partes, $thead, &$linhasNaTabela) {
            $partes[] = '<table class="lista">' . $thead . '<tbody>';
            $linhasNaTabela = 0;
        };
        $fechar = function () use (&$partes) {
            $partes[] = '</tbody></table>';
        };
        $abrir();
        $subtotais = (array) ($dados->subtotais ?? []);
        $porGrupo = [];
        foreach ($linhasDados as $r) {
            $porGrupo[(string) ($r->grupo_chave ?? '')][] = $r;
        }
        foreach ($linhasDados as $i => $r) {
            $grupo = (string) ($r->grupo_chave ?? '');
            // Tabelas de até ~100 linhas: o Dompdf consome muita memória numa tabela única com milhares de linhas
            if ($linhasNaTabela >= 100) {
                $fechar();
                $abrir();
            }
            if (!$semGrupo && $grupo !== $atual) {
                $partes[] = '<tr class="rr-grupo"><td colspan="10">' . $e($r->grupo_nome ?? '') . (!empty($r->grupo_sub) ? ' <span class="sub">' . $e($r->grupo_sub) . '</span>' : '') . '</td></tr>';
                $atual = $grupo;
                $linhasNaTabela++;
            }
            $doc = trim((string) ($r->documento ?? '')) . (!empty($r->rateio_percentual) ? ' (' . self::numero($r->rateio_percentual) . '%)' : '');
            $partes[] = '<tr><td>' . $e($doc) . '</td><td>' . $e($r->cliente_nome ?? '') . '</td><td>' . self::dataBr((string) ($r->vencimento ?? '')) . '</td><td>'
                . self::dataBr((string) ($r->data_pagamento ?? '')) . '</td>' . $valores($r) . '<td class="num direita">' . ((int) ($r->dias_atraso ?? 0) > 0 ? (int) $r->dias_atraso : '') . '</td></tr>';
            $linhasNaTabela++;
            $proximo = $linhasDados[$i + 1] ?? null;
            if (!$semGrupo && (!$proximo || (string) ($proximo->grupo_chave ?? '') !== $grupo)) {
                $s = count($linhasDados) === count($dados->data) && isset($subtotais[$grupo]) ? $subtotais[$grupo] : self::somar($porGrupo[$grupo]);
                $partes[] = $somaLinha('Subtotal de ' . ($r->grupo_nome ?? ''), $s, 'rr-subtotal');
                $linhasNaTabela++;
            }
        }
        if ($resumo) {
            $partes[] = $somaLinha($nomeTotal, $resumo, 'rr-total');
        }
        if (!$linhasDados) {
            $partes[] = '<tr><td colspan="10" style="text-align:center; padding: 16px">Nenhum registro encontrado com os filtros aplicados.</td></tr>';
        }
        $fechar();
        $estilos = '.rr-grupo td { background: #e8eef3; font-weight: bold; } .rr-grupo .sub { font-weight: normal; color: #555; }'
            . ' .rr-subtotal td { font-weight: bold; border-top: 1px solid #94a3b8; } .rr-total td { font-weight: bold; border-top: 2px solid #375265; background: #f3f6f9; }';
        return $exportacao->pdf($arquivo, $titulo, [], [], $filtros, 'landscape', ['corpo' => implode('', $partes), 'estilos' => $estilos, 'total' => count($linhasDados)]);
    }

    /** Descrição dos filtros aplicados para o cabeçalho do relatório (a tela manda o texto dos filtros em "descricao"). */
    private function descreverFiltros(array $f, $dados, int $marcadas): string
    {
        $g = fn($c) => mb_substr(trim((string) $this->request->getGet($c)), 0, 600);
        $partes = [];
        if (($dados->agrupar ?? '') !== 'nenhum') $partes[] = 'Totalizado por ' . mb_strtolower((string) ($dados->agrupamento ?? ''));
        if ($g('descricao') !== '') $partes[] = $g('descricao');
        if (!empty($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (!empty($f['avancado'])) {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $partes[] = !empty($dados->posicao) ? 'Juros e multa até ' . self::dataBr((string) $dados->posicao) : 'Juros e multa dos títulos em aberto até hoje';
        if (!empty($dados->rateio)) $partes[] = 'Títulos com rateio divididos na proporção';
        if ($marcadas) $partes[] = 'Só as ' . $marcadas . ' linhas marcadas';
        return implode(' · ', array_filter($partes));
    }

    private static function situacao(string $s): string
    {
        return ['recebido' => 'Recebido', 'pendente' => 'Pendente', 'perdido' => 'Perdido', 'caucao' => 'Em caução', 'cartorio' => 'Em cartório'][$s] ?? '';
    }

    private static function dataBr(string $valor): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $valor, $m) ? "{$m[3]}/{$m[2]}/{$m[1]}" : '';
    }

    private static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    private static function numero($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }
}
