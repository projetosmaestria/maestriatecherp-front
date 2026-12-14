<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil > Resumo do balancete (SAX desktop: CONTABIL/u_relResumoBalancete.pas; levantamento e decisões em
 * ../api/docs/contabil/resumo_balancete/01_levantamento.md): os blocos configurados em "Blocos do resumo do balancete",
 * cada um com o total e as contas, e as linhas de diferença. Mensal: uma coluna por empresa e o total; anual: um mês
 * por coluna. Só leitura: a tela consulta a API (/contabil_resumo_balancete) pelo JS e a exportação (PDF, XLSX e CSV)
 * sai daqui com todos os blocos.
 *
 * Permissão: 167.02 (167 - Relatório Balancete > Resumo do balancete); a API confere de novo.
 */
class Trial_balance_summary extends BaseController
{
    protected $curl;

    private const PERMISSAO = '167.02';
    private const TELA = 'accounting/trial_balance_summary';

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
        return view('accounting/trial_balance_summary/index', [
            'pagetitle' => 'Resumo do balancete',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css', '/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css'],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/toastr/toastr.min.js',
                '/plugins/select2/js/select2.full.min.js',
            ],
            'scripts_m' => ['/dist/js/accounting/trial_balance_summary/index.js'],
        ]);
    }

    /** Filtros da tela, já conferidos no formato; a API confere de novo (e responde 422 com a lista). */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        return [
            'modo'      => $g('modo') === 'anual' ? 'anual' : 'mensal',
            'exercicio' => preg_match('/^\d{4}$/', $g('exercicio')) ? $g('exercicio') : '',
            'mes'       => preg_match('/^\d{1,2}$/', $g('mes')) ? $g('mes') : '',
            'filiais'   => preg_match('/^\d+(,\d+)*$/', $g('filiais')) ? $g('filiais') : '',
        ];
    }

    private static function valor($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    /**
     * Exporta o resumo com os filtros da tela.
     * GET accounting/trial_balance_summary/exportar/{csv|xlsx|pdf}?modo=&exercicio=&mes=&filiais=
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
        $resposta = $this->curl->request('GET', 'contabil_resumo_balancete', [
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
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o resumo do balancete agora. Volte e tente novamente.');
        }
        if (!empty($dados->sem_blocos)) {
            return $this->response->setStatusCode(422)->setBody('Nenhum bloco configurado. Configure em Contábil > Blocos do resumo do balancete e exporte de novo.');
        }

        $anual = $dados->modo === 'anual';
        $arquivo = 'resumo-balancete-' . ($anual ? $dados->exercicio : sprintf('%04d-%02d', $dados->exercicio, $dados->mes)) . '-' . date('Ymd-Hi');
        $titulo = $anual ? 'Resumo do balancete anual' : 'Resumo do balancete';
        $descricao = $this->descreverFiltros($dados);
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $corpo = view('accounting/trial_balance_summary/relatorio_pdf', ['dados' => $dados]);
            $orientacao = $anual || count($dados->colunas) > 4 ? 'landscape' : 'portrait';
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, $orientacao, [
                'corpo' => $corpo,
                'estilos' => self::ESTILOS_PDF,
                'total' => (int) $dados->total,
            ]);
        }

        $cabecalho = ['Linha', 'Código contábil', 'Reduzido', 'Descrição'];
        foreach ($dados->colunas as $c) {
            $cabecalho[] = $c->rotulo . (!empty($c->provisorio) ? ' (provisório)' : '');
        }
        $linhas = [$cabecalho];
        foreach ($dados->data as $l) {
            $tipo = ['bloco' => 'Bloco', 'conta' => 'Conta', 'diferenca' => 'Diferença'][$l->tipo] ?? '';
            $linha = [
                $tipo,
                $l->tipo === 'conta' ? (string) $l->cod_contabil : '',
                $l->tipo === 'conta' ? (int) $l->conta : '',
                $l->tipo === 'conta' ? '   ' . $l->nome . ($l->sintetica ? ' (sintética)' : '') : $l->nome . ($l->tipo === 'bloco' ? ' · ' . self::operacao($l->operacao) : ''),
            ];
            foreach ($l->valores as $v) {
                $linha[] = (float) $v;
            }
            $linhas[] = $linha;
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [2], 'E2');
    }

    private static function operacao(string $operacao): string
    {
        return ['+' => 'soma no resultado', '-' => 'subtrai do resultado', 'N' => 'não entra no resultado'][$operacao] ?? '';
    }

    // Layout do resumo no PDF (por cima do modelo padrão includes/relatorio_pdf.php)
    private const ESTILOS_PDF = '
        table.resumo { width: 100%; border-collapse: collapse; }
        table.resumo th { background: #3d5170; color: #fff; font-size: 6.5pt; text-transform: uppercase; text-align: left; padding: 3px 4px; }
        table.resumo td { padding: 2px 4px; border-bottom: 1px solid #e5e9ef; vertical-align: top; font-size: 7pt; }
        table.resumo thead { display: table-header-group; }
        table.resumo tr { page-break-inside: avoid; }
        table.resumo tr.bloco td { background: #e8eef5; font-weight: bold; border-top: 1px solid #c9d3de; }
        table.resumo tr.diferenca td { background: #fff7e6; font-weight: bold; border-top: 1px solid #e0b252; border-bottom: 1px solid #e0b252; }
        table.resumo tr.conta td.nome { padding-left: 12px; }
        table.resumo tr.conta.sintetica td { font-weight: bold; }
        table.resumo td.v, table.resumo th.v { text-align: right; white-space: nowrap; }
        table.resumo td.neg { color: #b42318; }
        table.resumo .cod { color: #6b7785; font-size: 6pt; }
        table.resumo.largo td { font-size: 6.3pt; padding: 2px 2px; }
        table.resumo.largo th { font-size: 5.8pt; padding: 3px 2px; }
        .nota { margin-top: 6px; font-size: 6.5pt; color: #4b5563; }
    ';

    private function descreverFiltros(object $dados): string
    {
        $partes = [$dados->periodo_texto];
        $partes[] = 'Empresas: ' . implode(', ', array_map(fn($e) => $e->filial . ' - ' . $e->nome, $dados->empresas));
        $partes[] = (int) $dados->blocos . ((int) $dados->blocos === 1 ? ' bloco' : ' blocos');
        if (!empty($dados->provisorio)) {
            $partes[] = 'Há competência não encerrada: valores provisórios';
        }
        return implode(' · ', $partes);
    }
}
