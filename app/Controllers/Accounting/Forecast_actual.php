<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil > Previsão e realização (SAX desktop: CONTABIL/u_relPrevistoRealizadoContabil.pas, "Previsão e Realização de
 * Despesas Contábil"; levantamento e decisões em ../api/docs/contabil/previsto_realizado/01_levantamento.md): para a
 * competência, cada conta de resultado com o previsto no cenário, o realizado no mês, a diferença e o % realizado, e a
 * coluna opcional de outro mês/cenário com o quadro do rateio. Só leitura: a tela consulta a API
 * (/contabil_previsto_realizado) pelo JS e a exportação (PDF, XLSX e CSV) sai daqui com todas as contas dos filtros.
 *
 * Permissão: 169.02 (169 - Previsão e Realização de receitas e despesas > Relatórios), a que o menu do desktop confere;
 * a API confere de novo.
 */
class Forecast_actual extends BaseController
{
    protected $curl;

    private const PERMISSAO = '169.02';
    private const TELA = 'accounting/forecast_actual';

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
        return view('accounting/forecast_actual/index', [
            'pagetitle' => 'Previsão e realização',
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
            'scripts_m' => ['/dist/js/accounting/forecast_actual/index.js'],
        ]);
    }

    /** Filtros da tela, já conferidos no formato; a API confere de novo (e responde 422 com a lista). */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $sn = fn($nome) => $g($nome) === 'S' ? 'S' : 'N';
        $f = [
            'filial'    => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'exercicio' => preg_match('/^\d{4}$/', $g('exercicio')) ? $g('exercicio') : '',
            'mes'       => preg_match('/^\d{1,2}$/', $g('mes')) ? $g('mes') : '',
            'cenario'   => preg_match('/^\d+$/', $g('cenario')) ? $g('cenario') : '',
            'nivel'     => $g('nivel') === 'sintetico' ? 'sintetico' : 'analitico',
            'zeradas'   => $sn('zeradas'),
            'todos'     => $sn('todos'),
            'coluna'    => $sn('coluna'),
        ];
        if ($f['coluna'] === 'S') {
            $f['coluna_mes'] = preg_match('/^\d{4}-\d{2}$/', $g('coluna_mes')) ? $g('coluna_mes') : '';
            $f['coluna_cenario'] = preg_match('/^\d+$/', $g('coluna_cenario')) ? $g('coluna_cenario') : '';
        }
        return $f;
    }

    /** Opções só de exibição (não vão para a API). */
    private function lerExibicao(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        return [
            'reduzido' => $g('reduzido') === 'N' ? false : true,
            'codigo'   => $g('codigo') === 'N' ? false : true,
            'informacoes' => mb_substr($g('informacoes'), 0, 2000),
        ];
    }

    private static function valor($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    /**
     * Exporta o relatório com os filtros da tela: todas as contas.
     * GET accounting/forecast_actual/exportar/{csv|xlsx|pdf}?filial=&exercicio=&mes=&cenario=&nivel=&zeradas=&todos=
     *     &coluna=&coluna_mes=&coluna_cenario=&reduzido=&codigo=&informacoes=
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
        $resposta = $this->curl->request('GET', 'contabil_previsto_realizado', [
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
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a previsão e realização agora. Volte e tente novamente.');
        }

        $arquivo = sprintf('previsao-realizacao-%04d-%02d-', $dados->exercicio, $dados->mes) . date('Ymd-Hi');
        $titulo = 'Previsão e realização de receitas e despesas';
        $descricao = $this->descreverFiltros($dados);
        $exportacao = new Exportacao($this->curl);
        $coluna = $dados->coluna ?? null;

        if ($formato === 'pdf') {
            $corpo = view('accounting/forecast_actual/relatorio_pdf', ['dados' => $dados, 'exibir' => $exibir]);
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, $coluna ? 'landscape' : 'portrait', [
                'corpo' => $corpo,
                'estilos' => self::ESTILOS_PDF,
                'total' => (int) $dados->total,
                'empresa' => $this->empresa($dados->empresa->filial ?? 0),
            ]);
        }

        $cabecalho = [];
        if ($exibir['codigo']) {
            $cabecalho[] = 'Código contábil';
        }
        if ($exibir['reduzido']) {
            $cabecalho[] = 'Reduzido';
        }
        array_push($cabecalho, 'Conta', 'Tipo', 'R/D', 'Previsto', 'Realizado', 'Diferença', '% realizado');
        if ($coluna) {
            $cabecalho[] = 'Previsto ' . $coluna->rotulo;
        }
        $linhas = [$cabecalho];
        foreach ($dados->data as $c) {
            $linha = [];
            if ($exibir['codigo']) {
                $linha[] = (string) $c->cod_contabil;
            }
            if ($exibir['reduzido']) {
                $linha[] = (int) $c->conta;
            }
            $linha[] = str_repeat('   ', max(0, (int) $c->nivel)) . $c->nome . ($c->ativa ? '' : ' (inativa)');
            $linha[] = $c->sintetica ? 'Sintética' : 'Analítica';
            $linha[] = $c->receita_despesa === 'R' ? 'Receita' : 'Despesa';
            array_push($linha, (float) $c->previsto, (float) $c->realizado, (float) $c->diferenca, $c->percentual === null ? '' : (float) $c->percentual);
            if ($coluna) {
                $linha[] = (float) $c->coluna;
            }
            $linhas[] = $linha;
        }
        // Saldo final no fim da planilha
        $vazias = count($cabecalho) - 7 - ($coluna ? 1 : 0);
        $t = $dados->totais;
        foreach ([['Receitas', $t->receitas, false], ['Despesas', $t->despesas, false], ['Resultado (receitas − despesas)', $t->resultado, true]] as [$rotulo, $v, $comPercentual]) {
            $linha = array_merge(array_fill(0, $vazias, ''), [$rotulo, 'Total', '', (float) $v->previsto, (float) $v->realizado, (float) $v->diferenca, $comPercentual && $v->percentual !== null ? (float) $v->percentual : '']);
            if ($coluna) {
                $linha[] = (float) $v->coluna;
            }
            $linhas[] = $linha;
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $exibir['codigo'] ? [1] : [], 'A2');
    }

    // Layout do relatório no PDF (por cima do modelo padrão includes/relatorio_pdf.php)
    private const ESTILOS_PDF = '
        .cab-prev { width: 100%; border-collapse: collapse; background: #eef2f6; border: 1px solid #c9d3de; margin-bottom: 6px; }
        .cab-prev td { padding: 4px 6px; vertical-align: top; font-size: 7.5pt; }
        table.prev { width: 100%; border-collapse: collapse; }
        table.prev th { background: #3d5170; color: #fff; font-size: 6.5pt; text-transform: uppercase; text-align: left; padding: 3px 4px; }
        table.prev td { padding: 2px 4px; border-bottom: 1px solid #e5e9ef; vertical-align: top; font-size: 7pt; }
        table.prev .red { color: #6b7785; font-size: 6pt; font-weight: normal; }
        table.prev thead { display: table-header-group; }
        table.prev tr { page-break-inside: avoid; }
        table.prev tr.zebra td { background: #f6f8fb; }
        table.prev tr.sintetica td { font-weight: bold; }
        table.prev td.v, table.prev th.v { text-align: right; white-space: nowrap; }
        table.prev td.c, table.prev th.c { text-align: center; width: 3%; }
        table.prev td.neg { color: #b42318; }
        table.prev td.pos { color: #1e7b34; }
        table.saldo { width: 100%; border-collapse: collapse; margin-top: 8px; }
        table.saldo td, table.saldo th { padding: 3px 6px; font-size: 7.5pt; border: 1px solid #c9d3de; }
        table.saldo th { background: #e8eef5; text-align: left; }
        table.saldo td.v, table.saldo th.v { text-align: right; white-space: nowrap; }
        table.saldo tr.resultado td { font-weight: bold; background: #f3f6fa; }
        table.rateio { width: 60%; border-collapse: collapse; margin-top: 8px; }
        table.rateio td { padding: 3px 6px; font-size: 8pt; border: 1px solid #3d5170; }
        table.rateio td.v { text-align: right; font-weight: bold; white-space: nowrap; }
        .informacoes { margin-top: 8px; padding: 6px 8px; border: 1px solid #c9d3de; font-size: 7.5pt; white-space: pre-wrap; }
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
        $partes[] = $dados->periodo_texto . ' · ' . mb_strtolower($dados->situacao_texto) . ($dados->provisorio ? ' (valores provisórios)' : '');
        $partes[] = 'Cenário: ' . $dados->cenario_texto;
        if (!empty($dados->coluna)) {
            $partes[] = 'Coluna ' . $dados->coluna->rotulo . ' do cenário ' . $dados->coluna->cenario_texto;
        }
        $partes[] = $dados->filtros->nivel_texto;
        $partes[] = $dados->filtros->zeradas === 'S' ? 'Com as contas zeradas' : 'Sem as contas zeradas';
        if ($dados->filtros->todos === 'S') {
            $partes[] = 'Sintéticas com todos os itens da previsão';
        }
        $partes[] = number_format((int) $dados->total, 0, ',', '.') . ((int) $dados->total === 1 ? ' conta' : ' contas');
        return implode(' · ', $partes);
    }
}
