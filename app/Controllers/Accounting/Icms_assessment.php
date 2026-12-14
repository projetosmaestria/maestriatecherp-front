<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Relatórios gerenciais > Apuração do ICMS (SAX desktop: CONTABIL/ApuracaoICMS.pas): registro de
 * apuração do ICMS de uma competência, por CFOP, em entradas e saídas, com subtotais, totais e saldo. Só leitura: a tela
 * consulta a API (/contabil_apuracao_icms) pelo JS e a exportação (XLSX, CSV e o PDF no layout do livro) sai daqui.
 *
 * Permissão: 313.01 (Apuração de ICMS > Acessar), item que o desktop já tinha no catálogo (o desktop não a conferia).
 */
class Icms_assessment extends BaseController
{
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Contábil e Escrita > Escrita Fiscal > Relatórios > 313 - Apuração de ICMS > 01 - Acessar
    private const PERMISSAO = '313.01';
    private const TELA = 'accounting/icms_assessment';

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
        return view('accounting/icms_assessment/index', [
            'pagetitle' => 'Apuração do ICMS',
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
            'scripts_m' => ['/dist/js/accounting/icms_assessment/index.js'],
        ]);
    }

    /**
     * Exporta a apuração da competência.
     * GET accounting/icms_assessment/exportar/{csv|xlsx|pdf}?filial=&competencia=AAAA-MM&livro=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO, 'modulos')) {
            return $negado;
        }

        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $filtros = [
            'filial' => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'competencia' => preg_match('/^\d{4}-\d{2}$/', $g('competencia')) ? $g('competencia') : '',
            'livro' => preg_match('/^\d{1,6}$/', $g('livro')) ? $g('livro') : '',
        ];
        $resposta = $this->curl->request('GET', 'contabil_apuracao_icms/', [
            'http_errors' => false,
            'timeout' => 600,
            'query' => array_filter($filtros, fn($v) => $v !== ''),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->entradas)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a apuração do ICMS agora. Volte e tente novamente.');
        }

        $arquivo = 'apuracao-icms-' . str_replace('-', '', $dados->competencia) . '-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($dados);
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $corpo = view('accounting/icms_assessment/livro_pdf', ['d' => $dados]);
            $quantidade = count($dados->entradas) + count($dados->saidas) + count($dados->outros);
            return $exportacao->pdf($arquivo, 'Registro de apuração do ICMS', [], [], $descricao, 'landscape', [
                'empresa' => $this->empresa($dados->empresa->filial ?? 0),
                'corpo' => $corpo,
                'estilos' => self::ESTILOS_PDF,
                'total' => $quantidade,
            ]);
        }

        $linhas = [['Bloco', 'CFOP', 'Natureza da operação', 'Notas', 'Valor contábil', 'Base de cálculo', 'Imposto', 'Isentas ou não tributadas', 'Outras']];
        $valores = fn($r) => [(float) $r->valor, (float) $r->base, (float) $r->imposto, (float) $r->isento, (float) $r->outras];
        $blocos = [
            'Entradas' => [$dados->entradas, [1, 2, 3], $dados->total_entradas],
            'Saídas' => [$dados->saidas, [5, 6, 7], $dados->total_saidas],
        ];
        foreach ($blocos as $bloco => [$registros, $grupos, $total]) {
            foreach ($registros as $r) {
                $linhas[] = array_merge([$bloco, (string) $r->cfop, (string) $r->descricao, (int) $r->notas], $valores($r));
            }
            foreach ($grupos as $grupo) {
                $s = $dados->subtotais->{$grupo};
                $linhas[] = array_merge([$bloco . ' - subtotal', $grupo . '.000', (string) $s->descricao, ''], $valores($s));
            }
            $linhas[] = array_merge([$bloco . ' - total', '', 'Totais', ''], $valores($total));
        }
        foreach ($dados->outros as $r) {
            $linhas[] = array_merge(['CFOP não identificado', (string) $r->cfop, (string) $r->descricao, (int) $r->notas], $valores($r));
        }
        $linhas[] = ['Saldo', '', (string) $dados->saldo_texto, '', '', '', (float) abs($dados->saldo), '', ''];

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Apuração do ICMS', $linhas, $descricao, [2], 'C2');
    }

    private const ESTILOS_PDF = '
        table.livro { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
        table.livro th { background: #3d5170; color: #fff; font-size: 7pt; text-align: center; padding: 4px 5px; border: 1px solid #fff; }
        table.livro th.bloco { font-size: 9pt; letter-spacing: 3px; }
        table.livro td { padding: 4px 5px; border-bottom: 1px solid #dde2e8; vertical-align: top; }
        table.livro tr.par td { background: #f3f6fa; }
        table.livro tr.subtotal td { background: #e7ecf3; font-weight: bold; }
        table.livro tr.total td { background: #d5deea; font-weight: bold; border-top: 2px solid #3d5170; }
        table.livro thead { display: table-header-group; }
        table.livro tr { page-break-inside: avoid; }
        table.livro.nova-pagina { page-break-before: always; }
        .saldo { margin-top: 6px; padding: 6px 8px; border: 2px solid #3d5170; font-size: 10pt; font-weight: bold; text-align: right; }
        .aviso { margin: 0 0 8px; padding: 5px 8px; border: 1px solid #f0c36d; background: #fff8e6; }
    ';

    /** Empresa escolhida, para o cabeçalho do PDF (no lugar da primeira ativa); null usa o padrão. */
    private function empresa($filial)
    {
        $resposta = $this->curl->request('GET', 'empresa/' . (int) $filial, ['http_errors' => false]);
        $empresa = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 && isset($empresa->codigo) ? $empresa : null;
    }

    private function descreverFiltros(object $d): string
    {
        $e = $d->empresa;
        $partes = ['Empresa: ' . $e->filial . ($e->nome !== '' ? ' - ' . $e->nome : '')];
        if (!empty($e->cnpj)) {
            $partes[] = 'CNPJ ' . $e->cnpj;
        }
        if (!empty($e->inscricao)) {
            $partes[] = 'Inscr. estadual ' . $e->inscricao;
        }
        $partes[] = 'Competência: ' . $d->competencia_texto;
        if ((int) $d->livro > 0) {
            $partes[] = 'Livro nº ' . str_pad((string) $d->livro, 6, '0', STR_PAD_LEFT);
        }
        $partes[] = 'Origem: ' . ($d->origem ?? 'Espelho fiscal');
        $partes[] = number_format((int) $d->notas, 0, ',', '.') . ' notas';
        if ((int) $d->notas_rateadas > 0) {
            $partes[] = number_format((int) $d->notas_rateadas, 0, ',', '.') . ' com a base e o ICMS rateados do total da nota';
        }
        return implode(' · ', $partes);
    }
}
