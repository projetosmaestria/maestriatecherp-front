<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use App\Libraries\TextoConfigurado;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Pagamentos > Holerites (SAX desktop: Financeiro > Gestão de Pessoal > Holerites, TFRM_ConsultaHolerite
 * com o cadastro, o pagamento e o pagamento em lote).
 * Monta a página e a exportação; a listagem, o cadastro, o pagamento e os estornos são feitos pelo JS na API
 * (/holerite), que confere as permissões de novo. Como o desktop: a tela exige a 138.01; Novo 138.02, Alterar 138.03,
 * Excluir 138.04 (também o estorno da importação da planilha), Gerar o pagamento 138.07 e Estornar pagamento 138.08.
 * A exportação (o relatório de holerites do desktop) e a impressão do holerite ficam com a consulta.
 */
class Payslips extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Financeiro > Pagamentos > Holerites > 138 - Cadastro
    private const PERMISSAO_CONSULTAR = '138.01';

    private const ORDENACOES = ['codigo', 'funcionario', 'competencia', 'liquido', 'situacao', 'salario_base', 'inss', 'fgts', 'irrf',
        'centro', 'plano', 'vencimentos', 'descontos', 'data_cadastro', 'vencimento'];
    private const SITUACOES = ['TODOS' => 'Todos', 'SEM_PAGAMENTO' => 'Sem pagamento gerado', 'COM_PAGAMENTO' => 'Com pagamento gerado', 'PAGOS' => 'Pagamento baixado'];
    private const SITUACOES_PAGAMENTO = ['SEM_PAGAMENTO' => 'Sem pagamento', 'EM_ABERTO' => 'Título em aberto', 'PAGO' => 'Pago', 'TITULO_EXCLUIDO' => 'Título excluído'];
    // O PDF com os vencimentos/descontos de cada holerite fica limitado (Dompdf); sem os itens vale o limite da API
    private const LIMITE_PDF_ITENS = 3000;

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Holerites",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index() {
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'financial/home')) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado: escolha de campos e valores com busca (select2)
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
        $this->scripts_m[] = '/dist/js/financial/payslips/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/payslips/index', $this->context);
    }

    /**
     * Exporta os holerites com os mesmos filtros e ordem da listagem. O PDF é o relatório de holerites do desktop:
     * agrupado por competência, com os totais e, com itens=1, os vencimentos/descontos de cada holerite.
     * GET financial/payslips/exportar/{csv|xlsx|pdf}?texto=&competencia=&situacao=&avancado=&avancado_texto=&colunas=&ordem=&direcao=&itens=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (!has_permission(self::PERMISSAO_CONSULTAR)) {
            return $this->response->setStatusCode(403)->setBody(strip_tags(str_replace(['<br>', '&gt;'], ["\n", '>'], aviso_permissao(self::PERMISSAO_CONSULTAR))));
        }
        ini_set('memory_limit', '512M');
        set_time_limit(300);

        $situacao = (string) $this->request->getGet('situacao');
        $filtros = [
            'texto'       => trim((string) $this->request->getGet('texto')),
            'competencia' => preg_match('/^\d{2}\/\d{4}$/', (string) $this->request->getGet('competencia')) ? (string) $this->request->getGet('competencia') : '',
            'situacao'    => isset(self::SITUACOES[$situacao]) ? $situacao : 'TODOS',
            'avancado'    => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        $comItens = $formato === 'pdf' && $this->request->getGet('itens') === '1';
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) ? $ordem : 'codigo';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';
        // O relatório agrupa por competência (mais antiga primeiro, como o desktop) e, dentro dela, pelo funcionário
        $ordemApi = $formato === 'pdf' ? [['campo' => 'competencia', 'ordem' => 'asc']] : [['campo' => $ordem, 'ordem' => $direcao]];

        $resposta = $this->curl->request('GET', 'holerite/', [
            'http_errors' => false,
            'timeout' => 180,
            'query' => array_filter([
                'texto' => $filtros['texto'], 'competencia' => $filtros['competencia'], 'avancado' => $filtros['avancado'],
                'colunas' => $formato === 'pdf' ? '' : $colunas, 'com_itens' => $comItens ? '1' : '',
            ], fn($v) => $v !== '') + [
                'situacao' => $filtros['situacao'],
                'offset' => 0,
                'limit' => $comItens ? self::LIMITE_PDF_ITENS + 1 : -1,
                'ordem' => json_encode($ordemApi),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if (in_array($status, [403, 409, 422], true)) {
            $mensagem = strip_tags(str_replace(['<br>', '&gt;'], ["\n", '>'], $dados->message ?? 'Não foi possível exportar.'));
            return $this->response->setStatusCode($status)->setBody($status === 422 ? $mensagem . ' Volte, ajuste o filtro e exporte de novo.' : $mensagem);
        }
        if ($status !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos holerites agora. Volte e tente novamente.');
        }
        if ($comItens && count($dados->data) > self::LIMITE_PDF_ITENS) {
            return $this->response->setStatusCode(422)->setBody('O relatório com os vencimentos/descontos vai até ' . number_format(self::LIMITE_PDF_ITENS, 0, ',', '.')
                . ' holerites. Filtre por competência ou exporte sem os itens.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'holerites-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $comItens);

        if ($formato === 'pdf') {
            $lista = $dados->data;
            // Dentro da competência, pelo nome do funcionário (como o relatório do desktop)
            usort($lista, fn($a, $b) => [substr($a->competencia, 3) . substr($a->competencia, 0, 2), $a->funcionario_nome, $a->numero]
                <=> [substr($b->competencia, 3) . substr($b->competencia, 0, 2), $b->funcionario_nome, $b->numero]);
            return $exportacao->pdf($arquivo, 'Relatório de holerites', [], [], $descricao, 'portrait', [
                'corpo' => $this->corpoRelatorio($lista, $comItens),
                'estilos' => $this->estilosRelatorio(),
                'total' => count($lista),
            ]);
        }

        $situacaoTexto = fn($h) => self::SITUACOES_PAGAMENTO[$h->situacao] ?? '';
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('holerites', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'      => fn($c) => [['Código', fn($h) => (int) $h->numero, false]],
                'funcionario' => fn($c) => [['Cód. funcionário', fn($h) => (int) $h->funcionario, false], ['Funcionário', fn($h) => (string) $h->funcionario_nome, true]],
                'pagamento'   => fn($c) => [['Pagamento', $situacaoTexto, true], ['Título a pagar', fn($h) => $h->titulo ? (int) $h->titulo : '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Holerites', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Funcionário', 'Competência', 'Vencimentos', 'Descontos', 'Valor líquido', 'Pagamento', 'Título a pagar', 'Vencimento do título', 'Pago em', 'Observação']];
        foreach ($dados->data as $h) {
            $linhas[] = [(int) $h->numero, $h->funcionario . ' - ' . $h->funcionario_nome, $h->competencia, (float) $h->total_vencimentos, (float) $h->total_descontos,
                (float) $h->liquido, $situacaoTexto($h), $h->titulo ?: '', $this->data($h->vencimento), $this->data($h->data_pagamento), $h->observacao];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Holerites', $linhas, $descricao, [2, 3, 7, 11], 'C2');
    }

    /**
     * Recibo de pagamento do funcionário em PDF, com o texto configurado na empresa (Parâmetros > Configuração do holerite).
     * GET financial/payslips/imprimir/{codigo}?empresa=
     */
    public function imprimir($codigo)
    {
        if (!has_permission(self::PERMISSAO_CONSULTAR)) {
            return $this->response->setStatusCode(403)->setBody(strip_tags(str_replace(['<br>', '&gt;'], ["\n", '>'], aviso_permissao(self::PERMISSAO_CONSULTAR))));
        }
        $resposta = $this->curl->request('GET', 'holerite/' . rawurlencode((string) $codigo) . '/impressao', [
            'http_errors' => false,
            'query' => ['empresa' => (int) $this->request->getGet('empresa')],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if ($status !== 200 || !isset($dados->texto)) {
            $conhecido = in_array($status, [403, 404, 409, 422], true);
            return $this->response->setStatusCode($conhecido ? $status : 502)
                ->setBody($conhecido ? strip_tags(str_replace(['<br>', '&gt;'], ["\n", '>'], $dados->message ?? '')) : 'Não foi possível imprimir o holerite agora. Feche esta aba e tente novamente.');
        }
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="holerite-' . (int) $dados->numero . '.pdf"')
            ->setBody(TextoConfigurado::pdf($dados->texto, $dados->forma, 'Holerite ' . (int) $dados->numero));
    }

    private function data($iso): string
    {
        return $iso ? date('d/m/Y', strtotime($iso)) : '';
    }

    private function moeda($valor): string
    {
        return number_format((float) $valor, 2, ',', '.');
    }

    private function descreverFiltros(array $filtros, bool $comItens): string
    {
        $partes = [];
        if ($filtros['competencia'] !== '') {
            $partes[] = 'Competência: ' . $filtros['competencia'];
        }
        if ($filtros['situacao'] !== 'TODOS') {
            $partes[] = self::SITUACOES[$filtros['situacao']];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        if ($comItens) {
            $partes[] = 'com os vencimentos/descontos';
        }
        return $partes ? implode(' · ', $partes) : 'Todos os holerites';
    }

    private function estilosRelatorio(): string
    {
        return '.hl-comp { font-weight: bold; font-size: 9pt; margin: 10px 0 3px; color: #1f2937; }
            table.hl { width: 100%; border-collapse: collapse; table-layout: fixed; }
            table.hl th { background: #f3f4f6; font-size: 7pt; text-align: left; padding: 3px 4px; border-bottom: 1px solid #d1d5db; }
            table.hl td { font-size: 7.5pt; padding: 3px 4px; border-bottom: 1px solid #eef0f3; vertical-align: top; }
            table.hl .num { text-align: right; white-space: nowrap; }
            table.hl .itens { color: #4b5563; font-size: 6.8pt; padding-top: 0; }
            table.hl tr.vazio th { padding: 0; height: 0; border: 0; font-size: 0; }
            .hl-total { text-align: right; font-size: 7.5pt; font-weight: bold; padding: 4px; border-top: 1px solid #9ca3af; }
            .hl-geral { margin-top: 12px; font-size: 8.5pt; }';
    }

    /**
     * Corpo do relatório: um bloco por competência com os holerites (tabelas de até 50 linhas, sem aninhar, para o
     * Dompdf não esgotar a memória), o total da competência e o total geral.
     */
    private function corpoRelatorio(array $lista, bool $comItens): string
    {
        $larguras = ['8%', '36%', '13%', '15%', '14%', '14%'];
        $colgroup = '<colgroup>' . implode('', array_map(fn($l) => '<col style="width:' . $l . '">', $larguras)) . '</colgroup>';
        $titulos = ['Código', 'Funcionário', 'Cadastro', 'Título / documento', 'Pago em', 'Valor líquido'];
        $cabecalho = fn(bool $visivel) => '<tr' . ($visivel ? '' : ' class="vazio"') . '>' . implode('', array_map(
            fn($t, $i) => '<th' . ($i === 5 ? ' class="num"' : '') . '>' . ($visivel ? esc($t) : '') . '</th>', $titulos, array_keys($titulos))) . '</tr>';

        $grupos = [];
        foreach ($lista as $h) {
            $grupos[$h->competencia][] = $h;
        }
        $html = '';
        $geral = ['qtd' => 0, 'liquido' => 0, 'venc' => 0, 'desc' => 0];
        foreach ($grupos as $competencia => $holerites) {
            $html .= '<div class="hl-comp">Competência: ' . esc($competencia) . '</div>';
            $total = ['liquido' => 0, 'venc' => 0, 'desc' => 0];
            foreach (array_chunk($holerites, 50) as $i => $bloco) {
                $html .= '<table class="hl">' . $colgroup . '<thead>' . $cabecalho($i === 0) . '</thead><tbody>';
                foreach ($bloco as $h) {
                    $titulo = $h->titulo ? $h->titulo . ($h->documento !== '' ? ' / ' . $h->documento : '') : (self::SITUACOES_PAGAMENTO[$h->situacao] ?? '');
                    $html .= '<tr><td>' . (int) $h->numero . '</td><td>' . esc($h->funcionario . ' / ' . $h->funcionario_nome)
                        . ($h->planilha === 'S' ? ' <span style="color:#6b7280">(planilha)</span>' : '') . '</td><td>' . $this->data($h->data_cadastro) . '</td><td>'
                        . esc($titulo) . '</td><td>' . $this->data($h->data_pagamento) . '</td><td class="num">' . $this->moeda($h->liquido) . '</td></tr>';
                    if ($comItens && !empty($h->itens)) {
                        $itens = array_map(fn($x) => esc($x->item . ' ' . $x->descricao) . ': ' . ($x->desconto > 0 ? '-' . $this->moeda($x->desconto) : $this->moeda($x->vencimento)), $h->itens);
                        $html .= '<tr><td></td><td colspan="5" class="itens">' . implode(' · ', $itens) . '</td></tr>';
                    }
                    $total['liquido'] += $h->liquido;
                    $total['venc'] += $h->total_vencimentos;
                    $total['desc'] += $h->total_descontos;
                }
                $html .= '</tbody></table>';
            }
            $qtd = count($holerites);
            $html .= '<div class="hl-total">Total da competência (' . esc($competencia) . '): ' . $qtd . ($qtd === 1 ? ' registro' : ' registros')
                . ' · Vencimentos: ' . $this->moeda($total['venc']) . ' · Descontos: ' . $this->moeda($total['desc']) . ' · Líquido: ' . $this->moeda($total['liquido']) . '</div>';
            $geral['qtd'] += $qtd;
            $geral['liquido'] += $total['liquido'];
            $geral['venc'] += $total['venc'];
            $geral['desc'] += $total['desc'];
        }
        if (!$grupos) {
            return '<p>Nenhum holerite atende aos filtros.</p>';
        }
        return $html . '<div class="hl-total hl-geral">Total geral: ' . $geral['qtd'] . ($geral['qtd'] === 1 ? ' registro' : ' registros')
            . ' · Vencimentos: ' . $this->moeda($geral['venc']) . ' · Descontos: ' . $this->moeda($geral['desc']) . ' · Líquido: ' . $this->moeda($geral['liquido']) . '</div>';
    }
}
