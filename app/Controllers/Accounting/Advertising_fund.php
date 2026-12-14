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
 * Contábil > Planejamento e realização em publicidade (SAX desktop: CONTABIL/u_PlanejamentoRealizacaoPublicidade.pas,
 * a planilha do botão Excel; levantamento e decisões em ../api/docs/contabil/previsto_realizado/03_publicidade.md):
 * realizado de janeiro até a competência das contas marcadas para a empresa, mês a mês, com o saldo do mês e o
 * acumulado a partir do saldo anterior. A tela consulta e grava pela API (/contabil_publicidade) no JS; a exportação
 * (PDF, XLSX e CSV) sai daqui.
 *
 * Permissões: 169.02 (169 - Previsão e Realização de receitas e despesas > Relatórios) para abrir e exportar, a que o
 * menu do desktop confere; 169.01 (Lançamentos) para gravar as contas e o saldo anterior. A API confere de novo.
 */
class Advertising_fund extends BaseController
{
    protected $curl;

    private const PERMISSAO = '169.02';
    private const TELA = 'accounting/advertising_fund';
    private const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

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
        return view('accounting/advertising_fund/index', [
            'pagetitle' => 'Planejamento e realização em publicidade',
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
            'scripts_m' => ['/dist/js/accounting/advertising_fund/index.js'],
        ]);
    }

    /** Filtros da tela, já conferidos no formato; a API confere de novo (e responde 422 com a lista). */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        return [
            'filial'    => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'exercicio' => preg_match('/^\d{4}$/', $g('exercicio')) ? $g('exercicio') : '',
            'ate'       => preg_match('/^\d{1,2}$/', $g('ate')) ? $g('ate') : '',
            'contas'    => in_array($g('contas'), ['todas', 'totalizadoras', 'operacionais'], true) ? $g('contas') : 'todas',
            'zeradas'   => $g('zeradas') === 'S' ? 'S' : 'N',
        ];
    }

    /**
     * Exporta o relatório com os filtros da tela: todas as contas marcadas, de janeiro a dezembro (os meses depois da
     * competência ficam em branco, como na planilha do desktop).
     * GET accounting/advertising_fund/exportar/{csv|xlsx|pdf}?filial=&exercicio=&ate=&contas=&zeradas=&reduzido=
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
        $reduzido = trim((string) $this->request->getGet('reduzido')) !== 'N';
        $resposta = $this->curl->request('GET', 'contabil_publicidade', [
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
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o planejamento e realização em publicidade agora. Volte e tente novamente.');
        }

        $arquivo = sprintf('publicidade-%04d-%02d-', $dados->exercicio, $dados->ate) . date('Ymd-Hi');
        $titulo = 'Planejamento e realização em publicidade';
        $descricao = $this->descreverFiltros($dados);
        $linhas = $this->linhas($dados, $reduzido);
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $corpo = view('accounting/advertising_fund/relatorio_pdf', ['dados' => $dados, 'linhas' => $linhas, 'reduzido' => $reduzido, 'meses' => self::MESES]);
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', [
                'corpo' => $corpo,
                'estilos' => self::ESTILOS_PDF,
                'total' => (int) $dados->total,
                'empresa' => $this->empresa($dados->empresa->filial ?? 0),
            ]);
        }
        if ($formato === 'csv') {
            $cabecalho = $reduzido ? ['Código contábil', 'Reduzido', 'Conta', 'D/C'] : ['Código contábil', 'Conta', 'D/C'];
            $csv = [array_merge($cabecalho, self::MESES, ['Total'])];
            foreach ($linhas as $l) {
                if ($l['tipo'] === 'branco') {
                    continue;
                }
                $fixas = [$l['cod']];
                if ($reduzido) {
                    $fixas[] = $l['reduzido'];
                }
                array_push($fixas, $l['nome'], $l['dc']);
                $csv[] = array_merge($fixas, $l['valores'], [$l['total']]);
            }
            return $exportacao->csv($arquivo, $csv);
        }
        return $exportacao->planilha($arquivo, $this->planilha($dados, $linhas, $reduzido, $titulo, $descricao));
    }

    /** Valores dos 12 meses: os da API até a competência e '' depois. */
    private function doze(array $valores, int $ate): array
    {
        $saida = [];
        for ($i = 0; $i < 12; $i++) {
            $saida[] = $i < $ate && isset($valores[$i]) ? (float) $valores[$i] : '';
        }
        return $saida;
    }

    /**
     * Linhas do relatório, na ordem da planilha do desktop: bloco das receitas, bloco das despesas (com as recuperações
     * de despesa), totais, saldo do mês, saldo anterior e saldo acumulado. tipo: titulo, conta, total, saldo, branco.
     */
    private function linhas(object $dados, bool $reduzido): array
    {
        $ate = (int) $dados->ate;
        $meses = $dados->totais->meses;
        $total = fn($campo) => ['tipo' => 'total', 'cod' => '', 'reduzido' => '', 'dc' => '', 'nivel' => 0];
        $linhas = [];
        foreach (['R' => 'Receitas', 'D' => 'Despesas'] as $bloco => $nomeBloco) {
            $linhas[] = ['tipo' => 'titulo', 'cod' => '', 'reduzido' => '', 'nome' => mb_strtoupper($nomeBloco), 'dc' => '', 'nivel' => 0, 'valores' => array_fill(0, 12, ''), 'total' => ''];
            foreach ($dados->data as $c) {
                if ($c->bloco !== $bloco) {
                    continue;
                }
                $linhas[] = [
                    'tipo' => 'conta', 'sintetica' => (bool) $c->sintetica, 'cod' => (string) $c->cod_contabil, 'reduzido' => (int) $c->conta,
                    'nome' => $c->nome . ($c->recuperacao ? ' (recuperação de despesa)' : '') . ($c->ativa ? '' : ' (inativa)'),
                    'dc' => $c->natureza, 'nivel' => (int) $c->nivel, 'valores' => $this->doze($c->meses, $ate), 'total' => (float) $c->total,
                ];
            }
            $campo = $bloco === 'R' ? 'receitas' : 'despesas';
            $linhas[] = $total($campo) + [
                'nome' => 'Total das ' . mb_strtolower($nomeBloco),
                'valores' => $this->doze(array_map(fn($m) => $m->$campo, $meses), $ate), 'total' => (float) $dados->totais->ano->$campo,
            ];
            if ($bloco === 'D' && $dados->tem_recuperacao) {
                $linhas[] = $total('recuperacoes') + [
                    'nome' => 'Recuperação de despesas',
                    'valores' => $this->doze(array_map(fn($m) => $m->recuperacoes, $meses), $ate), 'total' => (float) $dados->totais->ano->recuperacoes,
                ];
            }
            $linhas[] = ['tipo' => 'branco', 'cod' => '', 'reduzido' => '', 'nome' => '', 'dc' => '', 'nivel' => 0, 'valores' => array_fill(0, 12, ''), 'total' => ''];
        }
        $linhas[] = ['tipo' => 'saldo', 'cod' => '', 'reduzido' => '', 'dc' => '', 'nivel' => 0, 'nome' => 'Saldo do mês' . ($dados->tem_recuperacao ? ' (receitas + recuperações − despesas)' : ' (receitas − despesas)'),
            'valores' => $this->doze(array_map(fn($m) => $m->saldo, $meses), $ate), 'total' => (float) $dados->totais->ano->saldo];
        $linhas[] = ['tipo' => 'saldo', 'cod' => '', 'reduzido' => '', 'dc' => '', 'nivel' => 0, 'nome' => 'Saldo acumulado anterior (' . $dados->saldo_anterior->competencia . ')',
            'valores' => array_fill(0, 12, ''), 'total' => (float) $dados->saldo_anterior->valor];
        $linhas[] = ['tipo' => 'saldo', 'cod' => '', 'reduzido' => '', 'dc' => '', 'nivel' => 0, 'nome' => 'Saldo acumulado do ano',
            'valores' => $this->doze(array_map(fn($m) => $m->acumulado, $meses), $ate), 'total' => (float) $dados->totais->ano->acumulado];
        return $linhas;
    }

    /** Planilha no layout do desktop: título, filtros, CONTA, D/C, DESCRIÇÃO, CÓDIGO, JAN a DEZ e TOTAL. */
    private function planilha(object $dados, array $linhas, bool $reduzido, string $titulo, string $descricao): Spreadsheet
    {
        $planilha = new Spreadsheet();
        $planilha->getProperties()->setTitle($titulo)->setDescription('Filtros: ' . $descricao);
        $aba = $planilha->getActiveSheet();
        $aba->setTitle('Publicidade ' . $dados->exercicio);

        $fixas = $reduzido ? ['Conta', 'D/C', 'Descrição', 'Reduzido'] : ['Conta', 'D/C', 'Descrição'];
        $nFixas = count($fixas);
        $ultima = $nFixas + 13;
        $letra = fn($col) => \PhpOffice\PhpSpreadsheet\Cell\Coordinate::stringFromColumnIndex($col);
        $L = $letra($ultima);

        $aba->setCellValue('A1', $titulo . ' ' . $dados->exercicio . ' · ' . $dados->periodo_texto);
        $aba->mergeCells("A1:{$L}1");
        $aba->getStyle('A1')->getFont()->setBold(true)->setSize(12);
        $aba->setCellValue('A2', $descricao);
        $aba->mergeCells("A2:{$L}2");
        $aba->getStyle('A2')->getAlignment()->setWrapText(true);
        $aba->getRowDimension(2)->setRowHeight(30);

        $cabecalho = array_merge($fixas, array_map(fn($m) => mb_strtoupper($m), self::MESES), ['TOTAL']);
        foreach ($cabecalho as $j => $texto) {
            $aba->setCellValue([$j + 1, 3], $texto);
        }
        $estiloCab = $aba->getStyle("A3:{$L}3");
        $estiloCab->getFont()->setBold(true)->getColor()->setRGB('FFFFFF');
        $estiloCab->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('3D5170');
        $estiloCab->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        $linha = 4;
        foreach ($linhas as $l) {
            if ($l['tipo'] !== 'branco') {
                $aba->setCellValueExplicit([1, $linha], (string) $l['cod'], DataType::TYPE_STRING);
                $aba->setCellValue([2, $linha], $l['dc']);
                $aba->setCellValue([3, $linha], str_repeat('   ', max(0, (int) $l['nivel'])) . $l['nome']);
                if ($reduzido) {
                    $aba->setCellValue([4, $linha], $l['reduzido']);
                }
                foreach ($l['valores'] as $j => $v) {
                    $aba->setCellValue([$nFixas + 1 + $j, $linha], $v);
                }
                $aba->setCellValue([$ultima, $linha], $l['total']);
                if ($l['tipo'] === 'saldo') {
                    foreach (array_merge($l['valores'], [$l['total']]) as $j => $v) {
                        if ($v !== '' && (float) $v < 0) {
                            $aba->getStyle($letra($nFixas + 1 + $j) . $linha)->getFont()->getColor()->setRGB('B42318');
                        }
                    }
                }
                if ($l['tipo'] !== 'conta' || !empty($l['sintetica'])) {
                    $aba->getStyle("A{$linha}:{$L}{$linha}")->getFont()->setBold(true);
                }
                if (in_array($l['tipo'], ['titulo', 'total', 'saldo'], true)) {
                    $aba->getStyle("A{$linha}:{$L}{$linha}")->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('E0E0E0');
                }
            }
            $linha++;
        }
        $aba->getStyle($letra($nFixas + 1) . "4:{$L}" . max(4, $linha - 1))->getNumberFormat()->setFormatCode('#,##0.00');
        for ($c = 1; $c <= $ultima; $c++) {
            $aba->getColumnDimensionByColumn($c)->setAutoSize(true);
        }
        $aba->getColumnDimension('A')->setAutoSize(false)->setWidth(14);
        $aba->freezePane($letra($nFixas + 1) . '4');
        return $planilha;
    }

    // Layout do relatório no PDF (por cima do modelo padrão includes/relatorio_pdf.php)
    private const ESTILOS_PDF = '
        .cab-prev { width: 100%; border-collapse: collapse; background: #eef2f6; border: 1px solid #c9d3de; margin-bottom: 6px; }
        .cab-prev td { padding: 4px 6px; vertical-align: top; font-size: 7.5pt; }
        table.prev { width: 100%; border-collapse: collapse; }
        table.prev th { background: #3d5170; color: #fff; font-size: 6pt; text-transform: uppercase; text-align: center; padding: 2px 3px; border-left: 1px solid #5b6f8e; }
        table.prev th.esq { text-align: left; }
        table.prev td { padding: 2px 3px; border-bottom: 1px solid #e5e9ef; vertical-align: top; font-size: 6.3pt; }
        table.prev .red { color: #6b7785; font-size: 5.5pt; font-weight: normal; }
        table.prev thead { display: table-header-group; }
        table.prev tr { page-break-inside: avoid; }
        table.prev tr.zebra td { background: #f6f8fb; }
        table.prev tr.sintetica td, table.prev tr.titulo td, table.prev tr.total td, table.prev tr.saldo td { font-weight: bold; }
        table.prev tr.titulo td, table.prev tr.total td, table.prev tr.saldo td { background: #eef2f6; }
        table.prev tr.total td, table.prev tr.saldo td { border-top: 1px solid #c9d3de; }
        table.prev td.v { text-align: right; white-space: nowrap; }
        table.prev td.c { text-align: center; }
        table.prev td.neg { color: #b42318; }
        table.prev td.vazio { color: #9aa4b1; }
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
        $partes[] = 'Saldo acumulado anterior: ' . number_format((float) $dados->saldo_anterior->valor, 2, ',', '.');
        $partes[] = $dados->filtros->contas_texto;
        $partes[] = $dados->filtros->zeradas === 'S' ? 'Com as contas sem movimento' : 'Sem as contas sem movimento';
        $partes[] = number_format((int) $dados->total, 0, ',', '.') . ((int) $dados->total === 1 ? ' conta' : ' contas');
        return implode(' · ', $partes);
    }
}
