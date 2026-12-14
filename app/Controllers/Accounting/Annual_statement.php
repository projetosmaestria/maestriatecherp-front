<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil > Demonstrativo anual (SAX desktop: CONTABIL/forms_relatorio/u_relDemonstrativoAnualCondominio.pas, feito
 * para o ALAC; levantamento e decisões em ../api/docs/contabil/demonstrativo_anual/01_levantamento.md): o movimento das
 * contas de resultado mês a mês no ano, nas linhas configuradas em "Linhas do demonstrativo anual" (contas, líquido,
 * subtotal e informativa), com o total geral e o percentual de cada linha. Só leitura: a tela consulta a API
 * (/contabil_demonstrativo_anual) pelo JS e a exportação (PDF em paisagem, XLSX e CSV) sai daqui.
 *
 * Permissão: 169.02 (169 - Previsão e Realização de receitas e despesas > Relatórios); a API confere de novo.
 */
class Annual_statement extends BaseController
{
    protected $curl;

    private const PERMISSAO = '169.02';
    private const TELA = 'accounting/annual_statement';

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
        return view('accounting/annual_statement/index', [
            'pagetitle' => 'Demonstrativo anual',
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
            'scripts_m' => ['/dist/js/accounting/annual_statement/index.js'],
        ]);
    }

    /** Filtros da tela, já conferidos no formato; a API confere de novo (e responde 422 com a lista). */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        return [
            'filial'    => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'exercicio' => preg_match('/^\d{4}$/', $g('exercicio')) ? $g('exercicio') : '',
            'mes'       => preg_match('/^\d{1,2}$/', $g('mes')) ? $g('mes') : '',
            'zeradas'   => $g('zeradas') === 'S' ? 'S' : 'N',
        ];
    }

    /**
     * Exporta o demonstrativo com os filtros da tela.
     * GET accounting/annual_statement/exportar/{csv|xlsx|pdf}?filial=&exercicio=&mes=&zeradas=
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
        $resposta = $this->curl->request('GET', 'contabil_demonstrativo_anual', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_filter($f, fn($v) => $v !== ''),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->meses)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o demonstrativo anual agora. Volte e tente novamente.');
        }
        if (!empty($dados->sem_linhas)) {
            return $this->response->setStatusCode(422)->setBody('Nenhuma linha configurada. Configure em Contábil > Linhas do demonstrativo anual e exporte de novo.');
        }

        $arquivo = sprintf('demonstrativo-anual-%d-%04d-%s', (int) $dados->empresa->filial, (int) $dados->exercicio, date('Ymd-Hi'));
        $titulo = 'Demonstrativo anual ' . (int) $dados->exercicio;
        $descricao = $this->descreverFiltros($dados);
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', [
                'corpo' => view('accounting/annual_statement/relatorio_pdf', ['dados' => $dados]),
                'estilos' => self::ESTILOS_PDF,
                'total' => count($dados->linhas) + count($dados->informativas),
                'empresa' => $this->empresa($dados->empresa->filial ?? 0),
            ]);
        }

        // Layout do desktop: conta, descrição, um mês por coluna, total e %
        $cabecalho = ['Conta', 'Descrição'];
        foreach ($dados->meses as $m) {
            $cabecalho[] = $m->rotulo . (!empty($m->provisorio) ? ' (provisório)' : '');
        }
        $cabecalho[] = 'Total';
        $cabecalho[] = '%';
        $linha = function (object $l, string $descricao) {
            $saida = [$l->cod_contabil ?? '', $descricao];
            foreach ($l->valores as $v) {
                $saida[] = $v === null ? '' : (float) $v;
            }
            $saida[] = (float) $l->total;
            $saida[] = $l->percentual === null ? '' : (float) $l->percentual;
            return $saida;
        };
        $linhas = [$cabecalho];
        foreach ($dados->linhas as $l) {
            $linhas[] = $linha($l, $l->nome);
        }
        $linhas[] = $linha((object) (['cod_contabil' => ''] + (array) $dados->total), 'TOTAL GERAL');
        foreach ($dados->informativas as $l) {
            $linhas[] = $linha($l, $l->nome . ' (informativa, fora do total)');
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [1], 'C2');
    }

    // Layout do demonstrativo no PDF (por cima do modelo padrão includes/relatorio_pdf.php)
    private const ESTILOS_PDF = '
        table.demonstrativo { width: 100%; border-collapse: collapse; }
        table.demonstrativo th { background: #3d5170; color: #fff; font-size: 5.8pt; text-transform: uppercase; text-align: left; padding: 3px 2px; }
        table.demonstrativo td { padding: 2px 2px; border-bottom: 1px solid #e5e9ef; vertical-align: top; font-size: 6.2pt; }
        table.demonstrativo thead { display: table-header-group; }
        table.demonstrativo tr { page-break-inside: avoid; }
        table.demonstrativo tr.destaque td { background: #e8eef5; font-weight: bold; border-top: 1px solid #c9d3de; }
        table.demonstrativo tr.total td { background: #3d5170; color: #fff; font-weight: bold; }
        table.demonstrativo tr.informativa td { color: #4b5563; font-style: italic; }
        table.demonstrativo tr.separador td { border: 0; padding: 4px 0 1px; font-size: 6pt; color: #6b7785; text-transform: uppercase; }
        table.demonstrativo td.v, table.demonstrativo th.v { text-align: right; white-space: nowrap; }
        table.demonstrativo td.neg { color: #b42318; }
        table.demonstrativo tr.total td.neg { color: #ffd2cc; }
        table.demonstrativo .cod { color: #6b7785; font-size: 5.5pt; }
        .nota { margin-top: 6px; font-size: 6.5pt; color: #4b5563; }
    ';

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
        $partes = ['Empresa: ' . ($empresa ? $empresa->filial . (($empresa->nome ?? '') !== '' ? ' - ' . $empresa->nome : '') : '')];
        $partes[] = $dados->periodo_texto;
        $partes[] = ($dados->filtros->zeradas ?? 'N') === 'S' ? 'Com as linhas zeradas' : 'Sem as linhas zeradas';
        if (!empty($dados->provisorio)) {
            $partes[] = 'Há mês não encerrado: valores provisórios';
        }
        return implode(' · ', $partes);
    }
}
