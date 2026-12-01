<?php

namespace App\Controllers\Sales;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Relatórios gerenciais > Resumo de faturamentos. No desktop: Relatório Gerencial > Relatório de resumo de
 * faturamentos (VENDAS/RelResumoFatur.pas). Dados da API /resumo_faturamentos: notas do período agrupadas pelo que o
 * usuário escolher (cliente/fornecedor, vendedor, transação, forma de pagamento, mês, produto...), com produtos,
 * serviços, descontos, total com desconto, IPI, ICMS ST e o gráfico dos maiores grupos.
 *
 * Permissão 342 - Relatório de resumo de faturamentos: .01 Acessar vale para a consulta e a exportação (o desktop só
 * tem essa função). A API confere de novo em cada chamada e só considera as empresas liberadas ao usuário.
 */
class Billing_summary extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '342.01';
    private const TELA = 'sales/billing_summary';

    public const SITUACOES = ['normais' => 'Normais', 'canceladas' => 'Canceladas'];
    public const ENT_SAI = ['' => 'Entradas e saídas', 'S' => 'Só saídas', 'E' => 'Só entradas'];
    public const PESSOAS = ['' => 'Todas', 'F' => 'Física', 'J' => 'Jurídica'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Resumo de faturamentos',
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
        // Filtro avançado e listas de múltipla escolha (select2)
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
        $this->scripts_m[] = '/dist/js/sales/billing_summary/index.js';
        $this->context += [
            'situacoes' => self::SITUACOES,
            'ent_sai' => self::ENT_SAI,
            'pessoas' => self::PESSOAS,
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m,
        ];
        return view('sales/billing_summary/index', $this->context);
    }

    /** Parâmetros da API a partir da querystring da tela (os mesmos da grid). */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $inteiro = fn($c) => preg_match('/^\d{1,9}$/', $g($c)) ? $g($c) : '';
        $lista = fn($c, $padrao) => preg_match($padrao, $g($c)) ? $g($c) : '';
        return array_filter([
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'agrupar' => $lista('agrupar', '/^[a-z_]{2,30}$/'),
            'filial' => $inteiro('filial'),
            'tipo_transacao' => $lista('tipo_transacao', '/^[VDCTOLHP]$/'),
            'ent_sai' => $lista('ent_sai', '/^[ES]$/'),
            'transacoes' => $lista('transacoes', '/^\d{1,4}\/\d{1,6}(,\d{1,4}\/\d{1,6})*$/'),
            'series' => $lista('series', '/^\d+(,\d+)*$/'),
            'centros' => $lista('centros', '/^\d+(,\d+)*$/'),
            'cliente' => $inteiro('cliente'),
            'fornecedor' => $inteiro('fornecedor'),
            'forma_pagamento' => $inteiro('forma_pagamento'),
            'vendedor' => $inteiro('vendedor'),
            'pessoa' => $lista('pessoa', '/^[FJ]$/'),
            'situacao' => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            // nfe vazio = nenhuma situação marcada (vale como filtro); ausente = as quatro
            'nfe' => $this->request->getGet('nfe') !== null ? ($lista('nfe', '/^[ANDR](,[ANDR])*$/') ?: '-') : '',
            'produto' => $inteiro('produto'),
            'grupo' => $inteiro('grupo'),
            'so_bi' => $g('so_bi') === 'S' ? 'S' : '',
            'com_sem_estoque' => $g('com_sem_estoque') === 'S' ? 'S' : '',
            'primeiros' => $inteiro('primeiros'),
            'texto' => mb_substr($g('texto'), 0, 100),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta as linhas com os filtros, o agrupamento e a ordem da grid (ou só as marcadas).
     * GET sales/billing_summary/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&selecionados=&avancado_texto=&descricao=
     * Planilha e CSV seguem as colunas escolhidas pelo usuário (com o total geral no fim); o PDF tem um layout fixo com
     * as colunas do desktop e o total geral.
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
        $resposta = $this->curl->request('GET', 'resumo_faturamentos/', [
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
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o resumo de faturamentos agora. Volte e tente novamente.');
        }

        // Só as linhas marcadas na grid (chaves separadas por "|"), com o total delas
        $linhasDados = $dados->data;
        $resumo = $dados->resumo ?? null;
        $selecionados = array_values(array_filter(explode('|', mb_substr($g('selecionados'), 0, 200000)), fn($v) => $v !== ''));
        if ($selecionados) {
            $marcadas = array_flip($selecionados);
            $linhasDados = array_values(array_filter($linhasDados, fn($r) => isset($marcadas[(string) $r->chave])));
            $resumo = self::somar($linhasDados, $resumo);
        }

        $exportacao = new Exportacao($this->curl);
        $agrupamento = (string) ($dados->agrupamento ?? 'Agrupamento');
        $titulo = 'Resumo de faturamentos por ' . mb_strtolower($agrupamento);
        $arquivo = 'resumo-faturamentos-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $dados, count($selecionados));

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $titulo, $dados, $linhasDados, $resumo, $descricaoFiltros, $agrupamento);
        }

        // Planilha/CSV: as colunas da grid do usuário; a do agrupamento vira nome + detalhe
        $chaves = $colunas !== '' ? explode(',', $colunas) : (array) ($dados->colunas ?? []);
        $desenhos = [
            'agrupamento' => fn($c) => [
                [$agrupamento, fn($r) => (string) ($r->nome ?? ''), true],
                ['Detalhe', fn($r) => (string) ($r->sub ?? ''), true],
            ],
            'percentual' => fn($c) => [[$c->rotulo, fn($r) => isset($r->{$c->dado}) && $r->{$c->dado} !== null ? (float) $r->{$c->dado} : '', false]],
        ];
        $linhas = $exportacao->linhasDasColunas('resumo_faturamentos', $chaves, $linhasDados, $colunasTexto, $desenhos);
        if (!$linhas) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível carregar as colunas do relatório agora. Volte e tente novamente.');
        }
        if ($resumo) {
            $total = $exportacao->linhasDasColunas('resumo_faturamentos', $chaves, [(object) array_merge((array) $resumo, ['nome' => $selecionados ? 'Total das linhas marcadas' : 'Total geral', 'sub' => '', 'codigo' => '', 'unidade' => ''])], $semUso, $desenhos);
            if (count($total) > 1) {
                $linhas[] = $total[1];
            }
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricaoFiltros, $colunasTexto, 'C2');
    }

    /** Soma das linhas marcadas (o total da exportação só delas). */
    private static function somar(array $linhas, $resumo)
    {
        $campos = ['notas', 'produtos', 'desc_prod', 'servicos', 'desc_serv', 'total', 'ipi', 'icms_st', 'frete', 'seguro', 'outras_despesas', 'total_nf', 'saidas', 'entradas', 'quantidade', 'quantidade_nota'];
        $soma = [];
        foreach ($campos as $c) {
            $soma[$c] = array_sum(array_map(fn($r) => (float) ($r->$c ?? 0), $linhas));
        }
        $geral = (float) ($resumo->total ?? 0);
        $soma['participacao'] = $geral != 0 ? round($soma['total'] / $geral * 100, 2) : null;
        $soma['ticket'] = $soma['notas'] ? round($soma['total'] / $soma['notas'], 2) : null;
        return (object) $soma;
    }

    /** PDF: as colunas do desktop (com a quantidade nos agrupamentos de produto) e o total geral. */
    private function pdf(Exportacao $exportacao, string $arquivo, string $titulo, $dados, array $linhasDados, $resumo, string $filtros, string $agrupamento)
    {
        $item = !empty($dados->item);
        $colunas = array_values(array_filter([
            ['titulo' => $agrupamento, 'largura' => $item ? '32%' : '28%'],
            ['titulo' => 'Notas', 'largura' => '6%', 'classe' => 'num direita'],
            $item ? ['titulo' => 'Qtde.', 'largura' => '7%', 'classe' => 'num direita'] : null,
            ['titulo' => 'Produtos', 'largura' => '9%', 'classe' => 'num direita'],
            ['titulo' => 'Desc. prod.', 'largura' => '8%', 'classe' => 'num direita'],
            // Serviços não existem nos itens de produto: nos agrupamentos por item as colunas sairiam zeradas
            $item ? null : ['titulo' => 'Serviços', 'largura' => '8%', 'classe' => 'num direita'],
            $item ? null : ['titulo' => 'Desc. serv.', 'largura' => '7%', 'classe' => 'num direita'],
            ['titulo' => 'Total com desconto', 'largura' => '10%', 'classe' => 'num direita'],
            ['titulo' => 'IPI', 'largura' => '7%', 'classe' => 'num direita'],
            ['titulo' => 'ICMS ST', 'largura' => '7%', 'classe' => 'num direita'],
            ['titulo' => '% do total', 'largura' => '6%', 'classe' => 'num direita'],
        ]));
        $linha = function ($r, bool $total = false) use ($item) {
            $celulas = [
                ['texto' => ($total ? '' : ((($r->codigo ?? '') !== '' && ($r->codigo ?? '') !== ($r->nome ?? '') && ($r->codigo ?? '') !== '0') ? $r->codigo . ' - ' : '')) . ($r->nome ?? ''), 'sub' => (string) ($r->sub ?? '')],
                number_format((int) ($r->notas ?? 0), 0, ',', '.'),
            ];
            if ($item) {
                $celulas[] = self::qtd($r->quantidade ?? 0) . (!empty($r->unidade) ? ' ' . $r->unidade : '');
            }
            foreach ($item ? ['produtos', 'desc_prod', 'total', 'ipi', 'icms_st'] : ['produtos', 'desc_prod', 'servicos', 'desc_serv', 'total', 'ipi', 'icms_st'] as $c) {
                $celulas[] = self::moeda($r->$c ?? 0);
            }
            $celulas[] = self::pct($r->participacao ?? null);
            return $celulas;
        };
        $linhas = array_map(fn($r) => $linha($r), $linhasDados);
        if ($resumo) {
            $nome = count($linhasDados) !== count($dados->data) ? 'Total das linhas marcadas' : 'Total geral';
            $linhas[] = $linha((object) array_merge((array) $resumo, ['nome' => $nome, 'sub' => self::subTotal($resumo)]), true);
        }
        return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $filtros, 'landscape', ['total' => count($linhasDados)]);
    }

    private static function subTotal($resumo): string
    {
        $partes = [];
        if (isset($resumo->saidas) && (float) $resumo->saidas) $partes[] = 'saídas ' . self::moeda($resumo->saidas);
        if (isset($resumo->entradas) && (float) $resumo->entradas) $partes[] = 'entradas ' . self::moeda($resumo->entradas);
        if (isset($resumo->total_nf) && (float) $resumo->total_nf) $partes[] = 'valor das notas ' . self::moeda($resumo->total_nf);
        return implode(' · ', $partes);
    }

    /** Descrição dos filtros aplicados para o cabeçalho do relatório (a tela manda o texto dos filtros em "descricao"). */
    private function descreverFiltros(array $f, $dados, int $marcadas): string
    {
        $g = fn($c) => mb_substr(trim((string) $this->request->getGet($c)), 0, 600);
        $partes = [];
        $partes[] = 'Data de saída/entrada: ' . self::dataBr($dados->data_inicial ?? '') . ' a ' . self::dataBr($dados->data_final ?? '');
        $partes[] = 'Agrupado por ' . mb_strtolower((string) ($dados->agrupamento ?? ''));
        $partes[] = 'Situação: ' . (self::SITUACOES[$dados->situacao ?? 'normais'] ?? 'Normais');
        if ($g('descricao') !== '') $partes[] = $g('descricao');
        if (!empty($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (!empty($f['avancado'])) {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        if (!empty($dados->primeiros)) $partes[] = 'Só os ' . (int) $dados->primeiros . ' primeiros';
        if ($marcadas) $partes[] = 'Só as ' . $marcadas . ' linhas marcadas';
        if (($dados->sinal ?? '') === 'so_entradas') $partes[] = 'Só entradas: valores positivos';
        return implode(' · ', array_filter($partes));
    }

    private static function dataBr(string $valor): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $valor, $m) ? "{$m[3]}/{$m[2]}/{$m[1]}" : '';
    }

    private static function qtd($v): string
    {
        $texto = number_format((float) $v, 3, ',', '.');
        return rtrim(rtrim($texto, '0'), ',');
    }

    private static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    private static function pct($v): string
    {
        return $v === null ? '—' : number_format((float) $v, 2, ',', '.') . '%';
    }
}
