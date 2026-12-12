<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil > Balancete (SAX desktop: CONTABIL/forms_relatorio/u_relBalanceteContabil.pas e relatorioBalanceteContabil.fr3;
 * levantamento e decisões em ../api/docs/contabil/balancete/01_levantamento.md): mensal (saldo anterior, débitos,
 * créditos e saldo atual de cada conta) e anual (saldo de cada conta no fim de cada mês). Só leitura: a tela consulta a
 * API (/contabil_balancete) pelo JS e a exportação (PDF como o do desktop, XLSX e CSV) sai daqui, com todas as contas
 * dos filtros. Diferente do desktop, nada é gravado ao consultar (o desktop regravava os saldos do mês em aberto).
 *
 * Permissão: 167.01 (167 - Relatório Balancete > Visualizar), a única do item no desktop; a API confere de novo.
 */
class Trial_balance extends BaseController
{
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Contábil e Escrita > Contábil > 167 - Relatório Balancete > Visualizar
    private const PERMISSAO = '167.01';
    private const TELA = 'accounting/trial_balance';
    private const MODOS = ['mensal', 'anual'];
    private const NIVEIS = ['analitico', 'sintetico'];
    private const TIPOS_CONTA = ['todas', 'A', 'P', 'L', 'patrimoniais', 'R', 'C'];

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
        return view('accounting/trial_balance/index', [
            'pagetitle' => 'Balancete',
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
            'scripts_m' => ['/dist/js/accounting/trial_balance/index.js'],
        ]);
    }

    /** Filtros da tela, já conferidos no formato; a API confere de novo (e responde 422 com a lista). */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $sn = fn($nome) => $g($nome) === 'S' ? 'S' : 'N';
        return [
            'filial'     => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'modo'       => in_array($g('modo'), self::MODOS, true) ? $g('modo') : 'mensal',
            'exercicio'  => preg_match('/^\d{4}$/', $g('exercicio')) ? $g('exercicio') : '',
            'mes'        => preg_match('/^\d{1,2}$/', $g('mes')) ? $g('mes') : '',
            'nivel'      => in_array($g('nivel'), self::NIVEIS, true) ? $g('nivel') : 'analitico',
            'tipo_conta' => in_array($g('tipo_conta'), self::TIPOS_CONTA, true) ? $g('tipo_conta') : 'todas',
            'zeradas'    => $sn('zeradas'),
            'resultado'  => $sn('resultado'),
            'reduzido'   => $g('reduzido') === 'N' ? 'N' : 'S',
        ];
    }

    private static function valor($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    /**
     * Exporta o balancete com os filtros da tela: todas as contas.
     * GET accounting/trial_balance/exportar/{csv|xlsx|pdf}?filial=&modo=&exercicio=&mes=&nivel=&tipo_conta=&zeradas=&resultado=&reduzido=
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
        $consulta = $f;
        unset($consulta['reduzido']);
        $resposta = $this->curl->request('GET', 'contabil_balancete', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_filter($consulta, fn($v) => $v !== ''),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o balancete agora. Volte e tente novamente.');
        }

        $anual = $dados->modo === 'anual';
        $reduzido = $f['reduzido'] === 'S';
        $arquivo = 'balancete-' . ($anual ? $dados->exercicio : sprintf('%04d-%02d', $dados->exercicio, $dados->mes)) . '-' . date('Ymd-Hi');
        $titulo = $anual ? 'Balancete anual' : 'Balancete';
        $descricao = $this->descreverFiltros($f, $dados);
        $exportacao = new Exportacao($this->curl);
        $meses = array_values(array_filter($dados->meses, fn($m) => $m->calculado));

        if ($formato === 'pdf') {
            $corpo = view('accounting/trial_balance/relatorio_pdf', ['dados' => $dados, 'reduzido' => $reduzido, 'meses' => $meses]);
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, $anual ? 'landscape' : 'portrait', [
                'corpo' => $corpo,
                'estilos' => self::ESTILOS_PDF,
                'total' => (int) $dados->total,
                'empresa' => $this->empresa($dados->empresa->filial ?? 0),
            ]);
        }

        // Planilha e CSV: o nome da conta recuado pelo nível, como no relatório
        $cabecalho = ['Código contábil'];
        if ($reduzido) {
            $cabecalho[] = 'Reduzido';
        }
        $cabecalho[] = 'Conta';
        $cabecalho[] = 'Tipo';
        if ($anual) {
            foreach ($meses as $m) {
                $cabecalho[] = $m->rotulo . ($m->situacao === 'E' ? '' : ' (aberto)');
            }
            $cabecalho[] = 'Total (saldo do último mês)';
        } else {
            array_push($cabecalho, 'Saldo anterior', 'D/C', 'Débitos', 'Créditos', 'Saldo atual', 'D/C');
        }
        $linhas = [$cabecalho];
        foreach ($dados->data as $c) {
            $linha = [(string) $c->cod_contabil];
            if ($reduzido) {
                $linha[] = (int) $c->conta;
            }
            $linha[] = str_repeat('   ', max(0, (int) $c->nivel)) . $c->nome . ($c->ativa ? '' : ' (inativa)');
            $linha[] = $c->sintetica ? 'Sintética' : 'Analítica';
            if ($anual) {
                foreach ($c->meses as $saldo) {
                    $linha[] = (float) $saldo;
                }
                $linha[] = (float) $c->saldo_atual_sinal;
            } else {
                array_push($linha, (float) $c->saldo_anterior, $c->saldo_anterior_dc, (float) $c->debitos, (float) $c->creditos,
                    (float) $c->saldo_atual, $c->saldo_atual_dc);
            }
            $linhas[] = $linha;
        }
        if (!$anual) {
            // Linha do total: o rótulo na primeira coluna e os totais embaixo de Débitos e Créditos
            $antes = count($cabecalho) - 6;
            $linhas[] = array_merge(['Total dos lançamentos'], array_fill(0, $antes - 1, ''),
                ['', '', (float) $dados->totais->debitos, (float) $dados->totais->creditos, '', '']);
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [1], $reduzido ? 'D2' : 'C2');
    }

    // Layout do balancete no PDF (por cima do modelo padrão includes/relatorio_pdf.php)
    private const ESTILOS_PDF = '
        .cab-balancete { width: 100%; border-collapse: collapse; background: #eef2f6; border: 1px solid #c9d3de; margin-bottom: 6px; }
        .cab-balancete td { padding: 4px 6px; vertical-align: top; font-size: 7.5pt; }
        table.balancete { width: 100%; border-collapse: collapse; }
        table.balancete th { background: #3d5170; color: #fff; font-size: 6.5pt; text-transform: uppercase; text-align: left; padding: 3px 4px; }
        table.balancete td { padding: 2px 4px; border-bottom: 1px solid #e5e9ef; vertical-align: top; font-size: 7pt; }
        table.balancete.anual td.v { font-size: 6.3pt; padding: 2px 2px; }
        table.balancete .red { color: #6b7785; font-size: 6pt; font-weight: normal; }
        table.balancete thead { display: table-header-group; }
        table.balancete tr { page-break-inside: avoid; }
        table.balancete tr.zebra td { background: #f6f8fb; }
        table.balancete tr.sintetica td { font-weight: bold; }
        table.balancete td.v, table.balancete th.v { text-align: right; white-space: nowrap; }
        table.balancete td.dc, table.balancete th.dc { text-align: center; width: 3%; }
        table.balancete.anual td { font-size: 6.3pt; padding: 2px 3px; }
        table.balancete.anual th { font-size: 5.8pt; padding: 3px 3px; }
        .totais { margin-top: 8px; padding: 6px 8px; border: 1px solid #3d5170; background: #f3f6fa; font-weight: bold; }
        .totais .alerta { color: #b42318; }
        .nota { margin-top: 4px; font-size: 6.5pt; color: #4b5563; }
    ';

    /** Empresa do balancete, para o cabeçalho do PDF; null usa o padrão. */
    private function empresa($filial)
    {
        if (!(int) $filial) {
            return null;
        }
        $resposta = $this->curl->request('GET', 'empresa/' . (int) $filial, ['http_errors' => false]);
        $empresa = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 && isset($empresa->codigo) ? $empresa : null;
    }

    private function descreverFiltros(array $f, object $dados): string
    {
        $empresa = $dados->empresa ?? null;
        $partes = ['Empresa: ' . ($empresa ? $empresa->filial . ($empresa->nome !== '' ? ' - ' . $empresa->nome : '') : $f['filial'])];
        $partes[] = $dados->periodo_texto . ($dados->situacao_texto ? ' · ' . mb_strtolower($dados->situacao_texto) : '');
        $partes[] = $dados->filtros->nivel_texto;
        $partes[] = 'Contas: ' . $dados->filtros->tipo_conta_texto;
        $partes[] = $f['zeradas'] === 'S' ? 'Com as contas zeradas' : 'Sem as contas zeradas';
        $partes[] = $f['resultado'] === 'S' ? 'Contas de resultado acumulando o saldo' : 'Contas de resultado partindo do zero';
        $partes[] = number_format((int) $dados->total, 0, ',', '.') . ((int) $dados->total === 1 ? ' conta' : ' contas');
        if ($dados->modo === 'mensal') {
            $partes[] = 'Débitos ' . self::valor($dados->totais->debitos) . ' · Créditos ' . self::valor($dados->totais->creditos);
        }
        return implode(' · ', $partes);
    }
}
