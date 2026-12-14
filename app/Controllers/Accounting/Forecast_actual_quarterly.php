<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Cell\DataType;

/**
 * Contábil > Previsão e realização trimestral (SAX desktop: CONTABIL/u_TrimestralPrevistoRealizadoContabil.pas,
 * "Relatório Trimestral Previsto x Realizado"; levantamento e decisões em
 * ../api/docs/contabil/previsto_realizado/02_trimestral.md): até 3 meses do mesmo exercício, cada conta de resultado com
 * previsto, realizado e diferença em cada mês e o acumulado do ano. Só leitura: a tela consulta a API
 * (/contabil_previsto_realizado/trimestral) pelo JS e a exportação (PDF, XLSX e CSV) sai daqui com todas as contas.
 *
 * Permissão: 169.02 (169 - Previsão e Realização de receitas e despesas > Relatórios), a que o menu do desktop confere;
 * a API confere de novo.
 */
class Forecast_actual_quarterly extends BaseController
{
    protected $curl;

    private const PERMISSAO = '169.02';
    private const TELA = 'accounting/forecast_actual_quarterly';

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if (!has_permission(self::PERMISSAO)) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
        }
        return view('accounting/forecast_actual_quarterly/index', [
            'pagetitle' => 'Previsão e realização trimestral',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/accounting/forecast_actual_quarterly/index.js'],
        ]);
    }

    /** Filtros da tela, já conferidos no formato; a API confere de novo (e responde 422 com a lista). */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $sn = fn($nome) => $g($nome) === 'S' ? 'S' : 'N';
        return [
            'filial'      => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'exercicio'   => preg_match('/^\d{4}$/', $g('exercicio')) ? $g('exercicio') : '',
            'mes_inicial' => preg_match('/^\d{1,2}$/', $g('mes_inicial')) ? $g('mes_inicial') : '',
            'cenario'     => preg_match('/^\d+$/', $g('cenario')) ? $g('cenario') : '',
            'contas'      => in_array($g('contas'), ['todas', 'totalizadoras', 'operacionais'], true) ? $g('contas') : 'todas',
            'zeradas'     => $sn('zeradas'),
            'todos'       => $sn('todos'),
        ];
    }

    /** Opções só de exibição (não vão para a API). */
    private function lerExibicao(): array
    {
        return ['reduzido' => trim((string) $this->request->getGet('reduzido')) !== 'N'];
    }

    /**
     * Exporta o relatório com os filtros da tela: todas as contas.
     * GET accounting/forecast_actual_quarterly/exportar/{csv|xlsx|pdf}?filial=&exercicio=&mes_inicial=&cenario=&contas=
     *     &zeradas=&todos=&reduzido=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }

        $f = $this->lerFiltros();
        $exibir = $this->lerExibicao();
        $resposta = $this->curl->request('GET', 'contabil_previsto_realizado/trimestral', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_filter($f, fn($v) => $v !== ''),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a previsão e realização trimestral agora. Volte e tente novamente.');
        }

        $arquivo = sprintf('previsao-realizacao-trimestral-%04d-%02d-', $dados->exercicio, $dados->mes_inicial) . date('Ymd-Hi');
        $titulo = 'Previsão e realização trimestral';
        $descricao = $this->descreverFiltros($dados);
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $corpo = view('accounting/forecast_actual_quarterly/relatorio_pdf', ['dados' => $dados, 'exibir' => $exibir]);
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', [
                'corpo' => $corpo,
                'estilos' => self::ESTILOS_PDF,
                'total' => (int) $dados->total,
                'empresa' => $this->empresa($dados->empresa->filial ?? 0),
            ]);
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $this->linhasCsv($dados, $exibir));
        }
        return $exportacao->planilha($arquivo, $this->planilha($dados, $exibir, $titulo, $descricao));
    }

    /** Linhas de cada conta e os totais: [rótulo, tipo, R/D, conta, (mês: previsto, realizado, diferença)..., ano...]. */
    private function valoresDasLinhas(object $dados): array
    {
        $linhas = [];
        foreach ($dados->data as $c) {
            $valores = [];
            foreach ($c->meses as $m) {
                array_push($valores, (float) $m->previsto, (float) $m->realizado, (float) $m->diferenca);
            }
            array_push($valores, (float) $c->ano->previsto, (float) $c->ano->realizado, (float) $c->ano->diferenca, $c->ano->percentual === null ? '' : (float) $c->ano->percentual);
            $linhas[] = ['conta' => $c, 'valores' => $valores];
        }
        return $linhas;
    }

    private function totais(object $dados): array
    {
        $linhas = [];
        foreach (['receitas' => 'Receitas', 'despesas' => 'Despesas', 'resultado' => 'Resultado (receitas − despesas)'] as $chave => $rotulo) {
            $valores = [];
            foreach ($dados->totais->meses as $m) {
                array_push($valores, (float) $m->$chave->previsto, (float) $m->$chave->realizado, (float) $m->$chave->diferenca);
            }
            $ano = $dados->totais->ano->$chave;
            array_push($valores, (float) $ano->previsto, (float) $ano->realizado, (float) $ano->diferenca, isset($ano->percentual) && $ano->percentual !== null ? (float) $ano->percentual : '');
            $linhas[] = ['rotulo' => $rotulo, 'valores' => $valores];
        }
        return $linhas;
    }

    private function linhasCsv(object $dados, array $exibir): array
    {
        $cabecalho = ['Código contábil'];
        if ($exibir['reduzido']) {
            $cabecalho[] = 'Reduzido';
        }
        array_push($cabecalho, 'Conta', 'Tipo', 'R/D');
        foreach ($dados->meses as $m) {
            array_push($cabecalho, "{$m->rotulo} previsto", "{$m->rotulo} realizado", "{$m->rotulo} diferença");
        }
        array_push($cabecalho, 'Ano previsto', 'Ano realizado', 'Ano diferença', 'Ano % realizado');
        $linhas = [$cabecalho];
        foreach ($this->valoresDasLinhas($dados) as $l) {
            $c = $l['conta'];
            $linha = [(string) $c->cod_contabil];
            if ($exibir['reduzido']) {
                $linha[] = (int) $c->conta;
            }
            array_push($linha, $c->nome . ($c->ativa ? '' : ' (inativa)'), $c->sintetica ? 'Sintética' : 'Analítica', $c->receita_despesa === 'R' ? 'Receita' : 'Despesa');
            $linhas[] = array_merge($linha, $l['valores']);
        }
        foreach ($this->totais($dados) as $t) {
            $linhas[] = array_merge(array_fill(0, $exibir['reduzido'] ? 2 : 1, ''), [$t['rotulo'], 'Total', ''], $t['valores']);
        }
        return $linhas;
    }

    /** Planilha no layout do desktop: título, filtros, o mês sobre as suas três colunas e o acumulado do ano. */
    private function planilha(object $dados, array $exibir, string $titulo, string $descricao): Spreadsheet
    {
        $planilha = new Spreadsheet();
        $planilha->getProperties()->setTitle($titulo)->setDescription('Filtros: ' . $descricao);
        $aba = $planilha->getActiveSheet();
        $aba->setTitle('Trimestral');

        $fixas = $exibir['reduzido'] ? ['Código contábil', 'Reduzido', 'Conta', 'R/D'] : ['Código contábil', 'Conta', 'R/D'];
        $nFixas = count($fixas);
        $nMeses = count($dados->meses);
        $ultima = $nFixas + 3 * $nMeses + 4;
        $letra = fn($col) => \PhpOffice\PhpSpreadsheet\Cell\Coordinate::stringFromColumnIndex($col);
        $L = $letra($ultima);

        $aba->setCellValue('A1', $titulo . ' · ' . $dados->periodo_texto);
        $aba->mergeCells("A1:{$L}1");
        $aba->getStyle('A1')->getFont()->setBold(true)->setSize(12);
        $aba->setCellValue('A2', $descricao);
        $aba->mergeCells("A2:{$L}2");
        $aba->getStyle('A2')->getAlignment()->setWrapText(true);
        $aba->getRowDimension(2)->setRowHeight(30);

        // Linha 3: grupos (meses e acumulado); linha 4: colunas
        $col = $nFixas + 1;
        foreach ($dados->meses as $m) {
            $aba->setCellValue([$col, 3], $m->nome . ' ' . $dados->exercicio . ($m->provisorio ? ' (provisório)' : ''));
            $aba->mergeCells($letra($col) . '3:' . $letra($col + 2) . '3');
            $col += 3;
        }
        $aba->setCellValue([$col, 3], 'Acumulado no ano · ' . $dados->acumulado_texto);
        $aba->mergeCells($letra($col) . '3:' . $letra($col + 3) . '3');
        $cabecalho = $fixas;
        for ($i = 0; $i < $nMeses; $i++) {
            array_push($cabecalho, 'Previsto', 'Realizado', 'Diferença');
        }
        array_push($cabecalho, 'Previsto', 'Realizado', 'Diferença', '% realizado');
        foreach ($cabecalho as $j => $texto) {
            $aba->setCellValue([$j + 1, 4], $texto);
        }
        $estiloCab = $aba->getStyle("A3:{$L}4");
        $estiloCab->getFont()->setBold(true)->getColor()->setRGB('FFFFFF');
        $estiloCab->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('3D5170');
        $estiloCab->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        $linha = 5;
        $colunasDiferenca = [];
        for ($i = 0; $i < $nMeses; $i++) {
            $colunasDiferenca[] = $nFixas + 3 * $i + 3;
        }
        $colunasDiferenca[] = $nFixas + 3 * $nMeses + 3;
        $escrever = function (array $fixasValores, array $valores, bool $negrito) use ($aba, &$linha, $nFixas, $colunasDiferenca, $letra, $L) {
            foreach ($fixasValores as $j => $v) {
                if ($j === 0) {
                    $aba->setCellValueExplicit([1, $linha], (string) $v, DataType::TYPE_STRING);
                } else {
                    $aba->setCellValue([$j + 1, $linha], $v);
                }
            }
            foreach ($valores as $j => $v) {
                $col = $nFixas + 1 + $j;
                $aba->setCellValue([$col, $linha], $v);
                if ($v !== '' && in_array($col, $colunasDiferenca, true) && (float) $v !== 0.0) {
                    $aba->getStyle($letra($col) . $linha)->getFont()->getColor()->setRGB((float) $v > 0 ? '1E7B34' : 'B42318');
                }
            }
            if ($negrito) {
                $aba->getStyle("A{$linha}:{$L}{$linha}")->getFont()->setBold(true);
            }
            $linha++;
        };
        foreach ($this->valoresDasLinhas($dados) as $l) {
            $c = $l['conta'];
            $fixasValores = [(string) $c->cod_contabil];
            if ($exibir['reduzido']) {
                $fixasValores[] = (int) $c->conta;
            }
            array_push($fixasValores, str_repeat('   ', max(0, (int) $c->nivel)) . $c->nome . ($c->ativa ? '' : ' (inativa)'), $c->receita_despesa);
            $escrever($fixasValores, $l['valores'], (bool) $c->sintetica);
        }
        foreach ($this->totais($dados) as $t) {
            $fixasValores = array_fill(0, $nFixas, '');
            $fixasValores[$nFixas - 2] = $t['rotulo'];
            $escrever($fixasValores, $t['valores'], true);
        }
        $primeiraValor = $letra($nFixas + 1);
        $aba->getStyle("{$primeiraValor}5:{$L}" . max(5, $linha - 1))->getNumberFormat()->setFormatCode('#,##0.00');
        $aba->getStyle($letra($ultima) . "5:{$L}" . max(5, $linha - 1))->getNumberFormat()->setFormatCode('0.00"%"');
        for ($c = 1; $c <= $ultima; $c++) {
            $aba->getColumnDimensionByColumn($c)->setAutoSize(true);
        }
        $aba->getColumnDimension('A')->setAutoSize(false)->setWidth(16);
        $aba->freezePane($letra($nFixas + 1) . '5');
        return $planilha;
    }

    // Layout do relatório no PDF (por cima do modelo padrão includes/relatorio_pdf.php)
    private const ESTILOS_PDF = '
        .cab-prev { width: 100%; border-collapse: collapse; background: #eef2f6; border: 1px solid #c9d3de; margin-bottom: 6px; }
        .cab-prev td { padding: 4px 6px; vertical-align: top; font-size: 7.5pt; }
        table.prev { width: 100%; border-collapse: collapse; }
        table.prev th { background: #3d5170; color: #fff; font-size: 6pt; text-transform: uppercase; text-align: center; padding: 2px 3px; border-left: 1px solid #5b6f8e; }
        table.prev th.esq { text-align: left; }
        table.prev td { padding: 2px 3px; border-bottom: 1px solid #e5e9ef; vertical-align: top; font-size: 6.5pt; }
        table.prev .red { color: #6b7785; font-size: 5.5pt; font-weight: normal; }
        table.prev thead { display: table-header-group; }
        table.prev tr { page-break-inside: avoid; }
        table.prev tr.zebra td { background: #f6f8fb; }
        table.prev tr.sintetica td, table.prev tr.total td { font-weight: bold; }
        table.prev tr.total td { background: #eef2f6; border-top: 1px solid #c9d3de; }
        table.prev td.v { text-align: right; white-space: nowrap; }
        table.prev td.inicio { border-left: 1px solid #d5dbe3; }
        table.prev td.c { text-align: center; }
        table.prev td.neg { color: #b42318; }
        table.prev td.pos { color: #1e7b34; }
        .nota { margin-top: 4px; font-size: 6.5pt; color: #4b5563; }
    ';

    /** Empresa do relatório, para o cabeçalho do PDF; null usa o padrão. */
    private function empresa($filial)
    {
        if (!(int) $filial) {
            return null;
        }
        $resposta = $this->curl->request('GET', 'empresa/' . (int) $filial, ['http_errors' => false]);
        $empresa = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 && isset($empresa->codigo) ? $empresa : null;
    }

    private function descreverFiltros(object $dados): string
    {
        $empresa = $dados->empresa ?? null;
        $partes = ['Empresa: ' . ($empresa ? $empresa->filial . ($empresa->nome !== '' ? ' - ' . $empresa->nome : '') : '')];
        $partes[] = $dados->periodo_texto . ($dados->provisorio ? ' (com valores provisórios)' : '');
        $partes[] = 'Acumulado: ' . $dados->acumulado_texto;
        $partes[] = 'Cenário: ' . $dados->cenario_texto;
        $partes[] = $dados->filtros->contas_texto;
        $partes[] = $dados->filtros->zeradas === 'S' ? 'Com as contas zeradas' : 'Sem as contas zeradas';
        if ($dados->filtros->todos === 'S') {
            $partes[] = 'Sintéticas com todos os itens da previsão';
        }
        $partes[] = number_format((int) $dados->total, 0, ',', '.') . ((int) $dados->total === 1 ? ' conta' : ' contas');
        return implode(' · ', $partes);
    }
}
