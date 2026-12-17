<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Relatórios gerenciais > Análise por centro de custo. No desktop: menu Financeiro > Análise por Centro de
 * Custo (FINANCEIRO/forms_relatorio/u_relAnaliseFinanceira.pas e relatorioPagarRecebCentroCusto.fr3). Recebimentos e
 * pagamentos do período com o resultado (recebimentos − pagamentos), por centro de custo, plano financeiro, projeto ou
 * sem agrupamento; o título com rateio entra dividido pelas linhas do rateio. Dados da API /analise_centro_custo.
 *
 * O desktop não pedia permissão. Aqui os recebimentos pedem a 375.01 (Relatório de recebimentos) e os pagamentos a
 * 386.01 (Relatório de pagamentos): a tela abre com qualquer uma das duas e a API mostra só a natureza liberada.
 */
class Cost_center_analysis extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public const PERMISSOES = ['375.01', '386.01'];
    private const TELA = 'financial/cost_center_analysis';
    private const FORMATOS = ['csv', 'xlsx', 'pdf'];
    private const NATUREZAS = ['recebimentos' => 'Recebimentos', 'pagamentos' => 'Pagamentos'];
    private const SITUACOES = ['baixado' => 'Pago/recebido', 'pendente' => 'Pendente', 'perdido' => 'Perdido'];
    // Filtros repassados à API (ela valida cada um), com o formato que cada um pode ter
    private const FILTROS = [
        'tipo' => '/^(analitico|sintetico)$/',
        'agrupar' => '/^[a-z_]{1,20}$/',
        'naturezas' => '/^[a-z,]{1,30}$/',
        'situacao' => '/^[a-z]{1,15}$/',
        'tipo_data' => '/^[a-z]{1,15}$/',
        'data_inicial' => '/^\d{4}-\d{2}-\d{2}$/',
        'data_final' => '/^\d{4}-\d{2}-\d{2}$/',
        'filial' => '/^[0-9]{1,6}$/',
        'planos' => '/^[0-9,]{1,2000}$/',
        'centros' => '/^[0-9,]{1,2000}$/',
        'projetos' => '/^[0-9,]{1,2000}$/',
        'nome' => '/^[RF]$/',
        'texto' => '/^.{1,80}$/u',
    ];
    private const ROTULOS = ['filial' => 'Empresa', 'planos' => 'Planos financeiros', 'centros' => 'Centros de custo', 'projetos' => 'Projetos', 'texto' => 'Busca'];
    private const TIPOS_DATA = ['lancamento' => 'Lançamento', 'vencimento' => 'Vencimento', 'pagamento' => 'Pagamento / recebimento', 'competencia' => 'Competência'];
    private const SITUACAO_FILTRO = ['todas' => '', 'baixados' => 'Só os pagos / recebidos', 'pendentes' => 'Só os pendentes'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Análise por centro de custo',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** A tela abre com a permissão de qualquer uma das naturezas. */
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
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSOES[0]) . '<br><small>Os pagamentos da análise pedem a 386.01 (Relatório de pagamentos).</small>');
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/financial/cost_center_analysis/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/cost_center_analysis/index', $this->context);
    }

    /**
     * Exporta o filtro todo, na visão escolhida.
     * GET financial/cost_center_analysis/exportar/{csv|xlsx|pdf}?tipo=&agrupar=&data_inicial=&... (+ *_nome para descrever os filtros)
     */
    public function exportar($formato = 'pdf')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, self::FORMATOS, true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }

        $filtros = $this->filtrosDaRequisicao();
        $dados = $this->consultar($filtros);
        if (!isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody(strip_tags($dados->message ?? 'Não foi possível montar a análise por centro de custo agora. Volte e tente novamente.'));
        }

        $exportacao = new Exportacao($this->curl);
        $sintetico = ($dados->tipo ?? '') === 'sintetico';
        $arquivo = 'analise-centro-de-custo-' . ($sintetico ? 'sintetico-' : '') . date('Ymd-Hi');
        $titulo = 'Análise por ' . mb_strtolower($dados->agrupamento ?? 'centro de custo');
        $descricao = $this->descreverFiltros($filtros, $dados);
        if ($formato === 'pdf') {
            return $sintetico
                ? $this->pdfSintetico($exportacao, $arquivo, $titulo, $dados, $descricao)
                : $this->pdfAnalitico($exportacao, $arquivo, $titulo, $dados, $descricao);
        }
        $linhas = $sintetico ? $this->linhasSintetico($dados) : $this->linhasAnalitico($dados);
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $sintetico ? [] : [5], 'B2');
    }

    /* ------------------------------------------------------------ planilhas */

    /** Uma linha por grupo: recebimentos, pagamentos e o resultado (só quando as duas naturezas aparecem). */
    private function linhasSintetico($dados): array
    {
        $naturezas = $dados->naturezas ?? [];
        $ambas = count($naturezas) === 2;
        $cab = [$dados->agrupamento ?? 'Grupo'];
        foreach ($naturezas as $nat) {
            $rotulo = self::NATUREZAS[$nat] ?? $nat;
            array_push($cab, "$rotulo: títulos", "$rotulo: valor", "$rotulo: pago/recebido", "$rotulo: em aberto");
        }
        if ($ambas) {
            array_push($cab, 'Resultado previsto', 'Resultado realizado');
        }
        $linhas = [$cab];
        $linha = function ($nome, $o) use ($naturezas, $ambas) {
            $l = [$nome];
            foreach ($naturezas as $nat) {
                $s = $o->$nat ?? null;
                array_push($l, (int) ($s->titulos ?? 0), (float) ($s->valor ?? 0), (float) ($s->valor_pago ?? 0), (float) ($s->em_aberto ?? 0));
            }
            if ($ambas) {
                array_push($l, (float) ($o->resultado->previsto ?? 0), (float) ($o->resultado->realizado ?? 0));
            }
            return $l;
        };
        foreach ($dados->data as $g) {
            $linhas[] = $linha($g->nome, $g);
        }
        $linhas[] = $linha('Total geral', $dados->resumo);
        return $linhas;
    }

    /** Uma linha por parte de título (o título com rateio aparece uma vez por linha do rateio). */
    private function linhasAnalitico($dados): array
    {
        $linhas = [['Natureza', $dados->agrupamento ?? 'Grupo', 'Título', 'Empresa', 'Documento', 'Cliente / fornecedor', 'Lançamento', 'Vencimento',
            'Competência', 'Pagamento', 'Situação', 'Plano financeiro', 'Centro de custo', 'Projeto / atividade', '% do rateio', 'Valor', 'Pago / recebido']];
        foreach ($dados->data as $t) {
            $linhas[] = [
                self::NATUREZAS[$t->natureza] ?? $t->natureza, $t->grupo_nome ?? '', (int) $t->codigo, $t->empresa_nome ?? '', $t->documento ?? '',
                $t->pessoa_nome ?? '', self::data($t->data_lancamento ?? ''), self::data($t->vencimento ?? ''), $t->competencia ?? '',
                self::data($t->data_pagamento ?? ''), self::SITUACOES[$t->situacao] ?? $t->situacao,
                self::codigoNome($t->plano_financeiro ?? 0, $t->plano_financeiro_nome ?? ''), self::codigoNome($t->centro_custo ?? 0, $t->centro_custo_nome ?? ''),
                $t->atividade_nome ?? '', isset($t->rateio_percentual) ? (float) $t->rateio_percentual : '', (float) $t->valor, (float) $t->valor_pago,
            ];
        }
        foreach (self::NATUREZAS as $nat => $rotulo) {
            if (isset($dados->resumo->$nat)) {
                $s = $dados->resumo->$nat;
                $linhas[] = ['Total de ' . mb_strtolower($rotulo), '', '', '', '', (int) $s->titulos . ' títulos', '', '', '', '', '', '', '', '', '', (float) $s->valor, (float) $s->valor_pago];
            }
        }
        if (!empty($dados->resumo->resultado)) {
            $r = $dados->resumo->resultado;
            $linhas[] = ['Resultado (recebimentos − pagamentos)', '', '', '', '', '', '', '', '', '', '', '', '', '', '', (float) $r->previsto, (float) $r->realizado];
        }
        return $linhas;
    }

    /* ------------------------------------------------------------ PDF */

    private const ESTILOS = '.tabela{width:100%;border-collapse:collapse;font-size:7.5px;margin-bottom:6px}.tabela th{background:#eef2f6;text-align:left;padding:3px}'
        . '.tabela th.num{text-align:right}.tabela td{padding:2px 3px;vertical-align:top;border-bottom:1px dotted #e2e8f0}.num{text-align:right}'
        . '.tabela small{color:#6b7280}.secao{font-size:10px;font-weight:bold;margin:8px 0 3px;color:#1f2937}.grupo td{background:#f8fafc;font-weight:bold}'
        . '.negativo{color:#b91c1c}.resumo{width:60%;border-collapse:collapse;font-size:8.5px;margin-top:8px}.resumo td{padding:3px;border-bottom:1px solid #e2e8f0}';

    /** PDF analítico: recebimentos e pagamentos, cada um com os grupos e o subtotal; resumo com o resultado no fim. */
    private function pdfAnalitico(Exportacao $exportacao, string $arquivo, string $titulo, $dados, string $descricao)
    {
        ini_set('memory_limit', '1024M');
        set_time_limit(300);
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $agrupado = ($dados->agrupar ?? '') !== 'nenhum';
        $cab = '<tr><th style="width:7%">Venc.</th><th style="width:9%">Documento</th><th>Cliente / fornecedor</th><th style="width:16%">Plano financeiro</th>'
            . '<th style="width:12%">Centro de custo</th><th style="width:12%">Projeto</th><th style="width:7%">Pagamento</th><th class="num" style="width:9%">Valor</th>'
            . '<th class="num" style="width:9%">Pago/receb.</th></tr>';

        // Linhas por natureza, com a linha do grupo antes da primeira parte e o subtotal depois da última
        $porNatureza = [];
        foreach ($dados->data as $t) {
            $porNatureza[$t->natureza][$t->grupo_chave ?? ''][] = $t;
        }
        $corpo = '';
        foreach (self::NATUREZAS as $nat => $rotulo) {
            if (!in_array($nat, $dados->naturezas ?? [], true)) {
                continue;
            }
            $corpo .= '<div class="secao">' . $e(mb_strtoupper($rotulo)) . '</div>';
            $linhas = [];
            foreach ($porNatureza[$nat] ?? [] as $itens) {
                $soma = ['valor' => 0, 'pago' => 0];
                if ($agrupado) {
                    $linhas[] = '<tr class="grupo"><td colspan="9">' . $e(($dados->agrupamento ?? '') . ': ' . $itens[0]->grupo_nome) . '</td></tr>';
                }
                foreach ($itens as $t) {
                    $soma['valor'] += (float) $t->valor;
                    $soma['pago'] += (float) $t->valor_pago;
                    $rateio = isset($t->rateio_percentual) ? ' <small>(' . self::numero($t->rateio_percentual) . '% rateado)</small>' : '';
                    $linhas[] = '<tr><td>' . self::data($t->vencimento ?? '') . '</td><td>' . $e($t->documento) . '</td><td>' . $e($t->pessoa_nome) . $rateio . '</td>'
                        . '<td>' . $e(self::codigoNome($t->plano_financeiro ?? 0, $t->plano_financeiro_nome ?? '')) . '</td><td>' . $e($t->centro_custo_nome ?: '-') . '</td>'
                        . '<td>' . $e($t->atividade_nome ?: '-') . '</td><td>' . self::data($t->data_pagamento ?? '') . '</td>'
                        . '<td class="num">' . self::moeda($t->valor) . '</td><td class="num">' . self::moeda($t->valor_pago) . '</td></tr>';
                }
                if ($agrupado) {
                    $linhas[] = '<tr class="grupo"><td colspan="7" class="num">Total do grupo (' . count($itens) . ')</td><td class="num">' . self::moeda($soma['valor'])
                        . '</td><td class="num">' . self::moeda($soma['pago']) . '</td></tr>';
                }
            }
            if (!$linhas) {
                $corpo .= '<p><small>Nenhum título no período.</small></p>';
                continue;
            }
            foreach (array_chunk($linhas, 50) as $bloco) {
                $corpo .= '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . implode('', $bloco) . '</tbody></table>';
            }
        }
        $corpo .= $this->resumoHtml($dados);
        return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', ['corpo' => $corpo, 'estilos' => self::ESTILOS, 'total' => (int) $dados->total]);
    }

    /** PDF sintético: uma linha por grupo com recebimentos, pagamentos e resultado. */
    private function pdfSintetico(Exportacao $exportacao, string $arquivo, string $titulo, $dados, string $descricao)
    {
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $naturezas = $dados->naturezas ?? [];
        $ambas = count($naturezas) === 2;
        $cab = '<tr><th>' . $e($dados->agrupamento ?? 'Grupo') . '</th>';
        foreach ($naturezas as $nat) {
            $cab .= '<th class="num">' . $e(self::NATUREZAS[$nat]) . '</th><th class="num">' . ($nat === 'recebimentos' ? 'Recebido' : 'Pago') . '</th>';
        }
        $cab .= ($ambas ? '<th class="num">Resultado previsto</th><th class="num">Resultado realizado</th>' : '') . '</tr>';
        $linha = function ($nome, $o, $negrito = false) use ($naturezas, $ambas, $e) {
            $html = '<tr' . ($negrito ? ' class="grupo"' : '') . '><td>' . $e($nome) . '</td>';
            foreach ($naturezas as $nat) {
                $html .= '<td class="num">' . self::moeda($o->$nat->valor ?? 0) . '</td><td class="num">' . self::moeda($o->$nat->valor_pago ?? 0) . '</td>';
            }
            if ($ambas) {
                $html .= self::celulaResultado($o->resultado->previsto ?? 0) . self::celulaResultado($o->resultado->realizado ?? 0);
            }
            return $html . '</tr>';
        };
        $linhas = array_map(fn($g) => $linha($g->nome, $g), $dados->data);
        $corpo = '';
        foreach (array_chunk($linhas, 50) as $bloco) {
            $corpo .= '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . implode('', $bloco) . '</tbody></table>';
        }
        $corpo .= '<table class="tabela"><tbody>' . $linha('Total geral', $dados->resumo, true) . '</tbody></table>';
        $corpo .= '<p><small>Valores dos títulos não agrupados em outro; o título com rateio entra dividido pelas linhas do rateio.</small></p>';
        return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'portrait', ['corpo' => $corpo, 'estilos' => self::ESTILOS, 'total' => (int) $dados->total]);
    }

    /** Quadro final: totais de cada natureza e o resultado previsto e realizado. */
    private function resumoHtml($dados): string
    {
        $html = '<table class="resumo"><tbody>';
        foreach (self::NATUREZAS as $nat => $rotulo) {
            if (isset($dados->resumo->$nat)) {
                $s = $dados->resumo->$nat;
                $html .= '<tr><td><b>Total de ' . mb_strtolower($rotulo) . '</b> (' . (int) $s->titulos . ' títulos)</td><td class="num">' . self::moeda($s->valor)
                    . '</td><td class="num">' . ($nat === 'recebimentos' ? 'recebido ' : 'pago ') . self::moeda($s->valor_pago) . '</td></tr>';
            }
        }
        if (!empty($dados->resumo->resultado)) {
            $r = $dados->resumo->resultado;
            $html .= '<tr><td><b>Resultado (recebimentos − pagamentos)</b></td>' . self::celulaResultado($r->previsto, 'previsto ')
                . self::celulaResultado($r->realizado, 'realizado ') . '</tr>';
        }
        return $html . '</tbody></table><p><small>Títulos não agrupados em outro. O título com rateio entra dividido pelas linhas do rateio.</small></p>';
    }

    /* ------------------------------------------------------------ apoio */

    private function filtrosDaRequisicao(): array
    {
        $filtros = [];
        foreach (self::FILTROS as $nome => $formato) {
            $valor = trim((string) $this->request->getGet($nome));
            if ($valor !== '' && preg_match($formato, $valor)) {
                $filtros[$nome] = $valor;
            }
        }
        return $filtros;
    }

    private function consultar(array $filtros)
    {
        $resposta = $this->curl->request('GET', 'analise_centro_custo/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge($filtros, ['offset' => 0, 'limit' => -1]),
        ]);
        $corpo = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 ? $corpo : (object) ['message' => $corpo->message ?? null];
    }

    private function descreverFiltros(array $f, $dados): string
    {
        $nome = fn($campo) => trim((string) $this->request->getGet($campo . '_nome'));
        $partes = [(self::TIPOS_DATA[$dados->tipo_data ?? ''] ?? 'Lançamento') . ': ' . self::data($dados->data_inicial ?? '') . ' a ' . self::data($dados->data_final ?? '')];
        $partes[] = implode(' e ', array_map(fn($n) => self::NATUREZAS[$n] ?? $n, $dados->naturezas ?? []));
        if (!empty(self::SITUACAO_FILTRO[$dados->situacao ?? ''])) {
            $partes[] = self::SITUACAO_FILTRO[$dados->situacao];
        }
        foreach (self::ROTULOS as $campo => $rotulo) {
            if (!empty($f[$campo])) {
                $partes[] = $rotulo . ': ' . ($nome($campo) ?: $f[$campo]);
            }
        }
        if (empty($f['filial'])) {
            $partes[] = 'Todas as empresas liberadas';
        }
        return implode(' · ', $partes);
    }

    private static function celulaResultado($v, string $prefixo = ''): string
    {
        return '<td class="num' . ((float) $v < 0 ? ' negativo' : '') . '">' . $prefixo . self::moeda($v) . '</td>';
    }

    private static function codigoNome($codigo, string $nome): string
    {
        return (int) $codigo ? trim((int) $codigo . ' - ' . $nome, ' -') : '';
    }

    private static function data(?string $iso): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $iso, $p) ? "{$p[3]}/{$p[2]}/{$p[1]}" : '';
    }

    private static function moeda($v): string
    {
        return 'R$ ' . number_format((float) $v, 2, ',', '.');
    }

    private static function numero($v): string
    {
        return rtrim(rtrim(number_format((float) $v, 2, ',', '.'), '0'), ',');
    }
}
