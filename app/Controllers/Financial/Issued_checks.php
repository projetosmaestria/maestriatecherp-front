<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Financeiro > Cheques emitidos (TForm_ChequesEmitidos do desktop, permissão 117): listagem com os filtros do desktop,
 * preenchimento das folhas do talão (Novo), alteração, cancelamento, exclusão, desconto, devolução, reapresentação,
 * destino e o relatório agrupado. Os dados e as regras ficam na API /cheque_emitido.
 */
class Issued_checks extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Financeiro > Pagamentos > 117 - Cheques emitidos
    private const PERMISSAO_CONSULTAR = '117.01';
    private const PERMISSAO_NOVO = '117.02';
    private const PERMISSAO_ALTERAR = '117.03';
    private const PERMISSAO_RELATORIOS = '117.05';
    // PDF (Dompdf) com muitas linhas estoura a memória: até este tanto; a planilha leva todas
    private const LIMITE_PDF = 500;
    private const LIMITE_PDF_DETALHADO = 200;

    public const SITUACOES = ['A' => 'Aberto', 'B' => 'Baixado', 'C' => 'Cancelado', 'D' => 'Descontado', 'R' => 'Devolvido', 'S' => 'Substituído por pag./créd.'];
    private const ORDENACOES = ['situacao', 'agencia', 'conta_corrente', 'numero', 'valor', 'emissao', 'vencimento', 'favorecido', 'alinea', 'conta_nome', 'banco', 'codigo', 'baixa'];
    // Agrupamentos do relatório (RadioGroupAgrupar do desktop) e a ordem de cada um
    public const AGRUPAMENTOS = [
        'conta' => ['Conta', 'conta_nome'], 'baixa' => ['Data da baixa', 'baixa'], 'emissao' => ['Data de emissão', 'emissao'],
        'vencimento' => ['Vencimento', 'vencimento'], 'favorecido' => ['Fornecedor', 'favorecido'],
    ];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Cheques emitidos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('financial/issued_checks'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/issued_checks') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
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
        $this->scripts_m[] = '/dist/js/financial/issued_checks/index.js';
        $this->context['situacoes'] = self::SITUACOES;
        $this->context['agrupamentos'] = self::AGRUPAMENTOS;
        return $this->tela('financial/issued_checks/index');
    }

    /** Novo: preenche uma folha em branco do talão (?folha= já escolhe a folha, vindo da listagem). */
    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/issued_checks/create.js';
        $this->context['folha'] = (int) $this->request->getGet('folha');
        return $this->tela('financial/issued_checks/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/issued_checks/edit.js';
        $this->context['id'] = $id;
        return $this->tela('financial/issued_checks/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/issued_checks/view.js';
        $this->context['id'] = $id;
        return $this->tela('financial/issued_checks/form');
    }

    /** Filtros da listagem lidos do GET (os mesmos nomes da API), só com valores válidos. */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $valor = fn($c) => preg_match('/^\d+(\.\d{1,2})?$/', $g($c)) ? $g($c) : '';
        $situacoes = array_values(array_intersect(explode(',', strtoupper($g('situacoes'))), array_keys(self::SITUACOES)));
        return array_filter([
            'situacoes' => $situacoes ? implode(',', $situacoes) : 'A',
            'texto' => $g('texto'),
            'historico' => $g('historico'),
            'conta' => ctype_digit($g('conta')) ? $g('conta') : '',
            'alinea' => ctype_digit($g('alinea')) ? $g('alinea') : '',
            'vencimento_inicial' => $data('vencimento_inicial'),
            'vencimento_final' => $data('vencimento_final'),
            'emissao_inicial' => $data('emissao_inicial'),
            'emissao_final' => $data('emissao_final'),
            'valor_inicial' => $valor('valor_inicial'),
            'valor_final' => $valor('valor_final'),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta os cheques com os filtros, o filtro avançado e a ordem da grid.
     * GET financial/issued_checks/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&conta_texto=&avancado_texto=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'vencimento';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = $this->filtros();
        $dados = $this->consultarApi('cheque_emitido/', array_merge($filtros, array_filter(['colunas' => $colunas]), [
            'offset' => 0, 'limit' => -1, 'sem_resumo' => 1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ]));
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'cheques-emitidos-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $g('conta_texto'), $g('avancado_texto'));
        $favorecido = fn($r) => trim((string) ($r->favorecido ?? ''));

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . number_format(self::LIMITE_PDF, 0, ',', '.') . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' cheques (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Número', 'largura' => '9%'], ['titulo' => 'Conta', 'largura' => '20%'], ['titulo' => 'Fornecedor / histórico', 'largura' => '33%'],
                ['titulo' => 'Emissão', 'largura' => '8%'], ['titulo' => 'Vencimento', 'largura' => '8%'], ['titulo' => 'Situação', 'largura' => '11%'],
                ['titulo' => 'Valor', 'largura' => '11%', 'classe' => 'num'],
            ];
            $total = 0.0;
            $linhas = array_map(function ($r) use (&$total, $favorecido) {
                $total += (float) $r->valor;
                return [
                    $r->numero, ['texto' => (string) ($r->conta_nome ?? ''), 'sub' => trim('Ag. ' . ($r->agencia ?? '') . ' · C/C ' . ($r->conta_corrente ?? ''))],
                    ['texto' => $favorecido($r) ?: '—', 'sub' => mb_strimwidth((string) ($r->historico ?? ''), 0, 140, '…')],
                    self::data($r->emissao ?? null), self::data($r->vencimento ?? null),
                    ['texto' => self::SITUACOES[$r->situacao] ?? $r->situacao, 'sub' => (string) ($r->alinea_texto ?? '')], self::moeda($r->valor),
                ];
            }, $dados->data);
            $linhas[] = ['', '', ['texto' => 'Total', 'sub' => count($dados->data) . ' cheque(s)'], '', '', '', self::moeda($total)];
            return $exportacao->pdf($arquivo, 'Cheques emitidos', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('cheques_emitidos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => self::SITUACOES[$r->situacao] ?? $r->situacao, false]],
                'favorecido' => fn($c) => [['Cód. favorecido', fn($r) => (int) ($r->fornecedor ?: $r->cliente), false], [$c->rotulo, $favorecido, false]],
                'alinea' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->alinea_texto ?? ''), false]],
                'historico' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->historico ?? ''), false]],
                'moeda' => fn($c) => [[$c->rotulo, fn($r) => isset($r->{$c->dado}) ? (float) $r->{$c->dado} : '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Cheques emitidos', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        // Colunas da planilha do desktop (GerarExcel)
        $linhas = [['Agência', 'Conta', 'Número', 'Valor', 'Emissão', 'Vencimento', 'Fornecedor', 'Alínea', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(string) ($r->agencia ?? ''), (string) ($r->conta_corrente ?? ''), (string) $r->numero, (float) $r->valor, self::data($r->emissao ?? null),
                self::data($r->vencimento ?? null), $favorecido($r), (int) $r->alinea, self::SITUACOES[$r->situacao] ?? $r->situacao];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Cheques emitidos', $linhas, $descricao, ['A', 'B', 'C'], 'C2');
    }

    /**
     * Relatório de cheques emitidos (Rel_ChequesEmitidos do desktop): agrupado por conta, baixa, emissão, vencimento
     * ou fornecedor, com subtotal por grupo; o detalhado lista os títulos pagos/recebidos com cada cheque.
     * GET financial/issued_checks/relatorio?<filtros>&agrupar=&tipo=sintetico|detalhado&conta_texto=&avancado_texto=
     */
    public function relatorio()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $agrupar = array_key_exists($g('agrupar'), self::AGRUPAMENTOS) ? $g('agrupar') : 'conta';
        $detalhado = $g('tipo') === 'detalhado';
        $filtros = $this->filtros();
        ini_set('memory_limit', '512M');
        $dados = $this->consultarApi('cheque_emitido/relatorio', array_merge($filtros, [
            'detalhado' => $detalhado ? 1 : 0, 'limit' => $detalhado ? self::LIMITE_PDF_DETALHADO : self::LIMITE_PDF, 'ordem' => json_encode([['campo' => self::AGRUPAMENTOS[$agrupar][1], 'ordem' => 'asc']]),
        ]));
        if (!is_object($dados)) {
            return $dados;
        }
        $total = (int) $dados->total;
        $grupos = [];
        foreach ($dados->data as $r) {
            $chave = match ($agrupar) {
                'conta' => trim(($r->conta ?? '') . ' - ' . ($r->conta_nome ?? '')),
                'favorecido' => trim((string) ($r->favorecido ?? '')) ?: '(sem fornecedor)',
                default => self::data($r->{self::AGRUPAMENTOS[$agrupar][1]} ?? null) ?: '(sem data)',
            };
            $grupos[$chave][] = $r;
        }
        $descricao = $this->descreverFiltros($filtros, $g('conta_texto'), $g('avancado_texto'))
            . ' · Agrupado por ' . mb_strtolower(self::AGRUPAMENTOS[$agrupar][0]) . ($detalhado ? ' · detalhado' : '');
        if ($total > count($dados->data)) {
            $descricao .= ' · Mostrando os primeiros ' . number_format(count($dados->data), 0, ',', '.') . ' de ' . number_format($total, 0, ',', '.') . ' cheques: refine os filtros';
        }
        $corpo = view('financial/issued_checks/relatorio', ['grupos' => $grupos, 'detalhado' => $detalhado, 'agrupar' => $agrupar]);
        return (new Exportacao($this->curl))->pdf('relatorio-cheques-emitidos-' . date('Ymd-Hi'), 'Relatório de cheques emitidos', [], [], $descricao, 'landscape', [
            'corpo' => $corpo, 'estilos' => Cash_summary::ESTILOS_RELATORIO, 'total' => count($dados->data),
        ]);
    }

    /**
     * Cheque em PDF para imprimir na folha (Mais ações > Imprimir): letra de largura fixa na posição do texto configurado
     * em Contas movimento, 10 letras por polegada (17 na condensada) e 6 ou 8 linhas por polegada, sem margem.
     * GET financial/issued_checks/imprimir/{id}?topo=&esquerda= (ajuste em milímetros, -50 a 200). A API confere a 117.08.
     */
    public function imprimir($id)
    {
        $resposta = $this->curl->request('GET', 'cheque_emitido/' . (int) $id . '/impressao', ['http_errors' => false, 'timeout' => 60]);
        $d = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($d->linhas)) {
            return $this->response->setStatusCode($resposta->getStatusCode() === 200 ? 502 : $resposta->getStatusCode())->setContentType('text/plain; charset=UTF-8')
                ->setBody(html_entity_decode(strip_tags(str_replace('<br>', ' ', $d->message ?? 'Não foi possível montar o cheque agora.')), ENT_QUOTES, 'UTF-8'));
        }
        $milimetros = fn($nome) => max(-50, min(200, (float) str_replace(',', '.', (string) $this->request->getGet($nome)))) * 72 / 25.4;
        $html = view('financial/issued_checks/cheque', ['d' => $d, 'topo' => $milimetros('topo'), 'esquerda' => $milimetros('esquerda')]);
        $opcoes = new Options();
        $opcoes->set('defaultFont', 'Courier');
        $opcoes->set('isRemoteEnabled', false);
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper('A4', 'portrait');
        $pdf->render();
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="cheque-' . (int) $id . '.pdf"')
            ->setBody($pdf->output());
    }

    /** GET na API; devolve os dados ou a resposta de erro pronta para o navegador. */
    private function consultarApi(string $rota, array $query)
    {
        $resposta = $this->curl->request('GET', $rota, ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo dos cheques emitidos agora. Volte e tente novamente.');
        }
        return $dados;
    }

    private function descreverFiltros(array $f, string $contaTexto, string $avancadoTexto): string
    {
        $partes = ['Situação: ' . implode(', ', array_map(fn($s) => self::SITUACOES[$s], explode(',', $f['situacoes'])))];
        if (isset($f['conta'])) $partes[] = 'Conta: ' . ($contaTexto !== '' ? $contaTexto : $f['conta']);
        foreach (['vencimento' => 'Vencimento', 'emissao' => 'Emissão'] as $campo => $rotulo) {
            if (isset($f["{$campo}_inicial"]) || isset($f["{$campo}_final"])) {
                $partes[] = $rotulo . ': ' . (isset($f["{$campo}_inicial"]) ? self::data($f["{$campo}_inicial"]) : 'início') . ' a ' . (isset($f["{$campo}_final"]) ? self::data($f["{$campo}_final"]) : 'hoje');
            }
        }
        if (isset($f['valor_inicial']) || isset($f['valor_final'])) {
            $partes[] = 'Valor' . (isset($f['valor_inicial']) ? ' de ' . self::moeda($f['valor_inicial']) : '') . (isset($f['valor_final']) ? ' até ' . self::moeda($f['valor_final']) : '');
        }
        if (isset($f['alinea'])) $partes[] = 'Alínea ' . $f['alinea'];
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['historico'])) $partes[] = 'Histórico: "' . $f['historico'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }

    // Datas "0000-00-00" do desktop ficam em branco
    public static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    public static function moeda($valor): string
    {
        return number_format((float) $valor, 2, ',', '.');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
