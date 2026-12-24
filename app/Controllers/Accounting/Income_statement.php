<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil > DRE contábil (o desktop não tem; decisões em ../api/docs/contabil/balanco_dre_encerramento/01_levantamento.md):
 * a demonstração do resultado pelos lançamentos, ao lado do mesmo período do ano anterior. Só leitura: a tela consulta a
 * API (/contabil_dre) pelo JS e a exportação (PDF, XLSX e CSV) sai daqui.
 *
 * Permissão: 167.05 (167 - Relatório Balancete > DRE contábil); a API confere de novo.
 */
class Income_statement extends BaseController
{
    protected $curl;

    private const PERMISSAO = '167.05';
    private const TELA = 'accounting/income_statement';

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
        return view('accounting/income_statement/index', [
            'pagetitle' => 'DRE contábil',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/accounting/income_statement/index.js'],
        ]);
    }

    /**
     * Exporta o DRE com os filtros da tela.
     * GET accounting/income_statement/exportar/{csv|xlsx|pdf}?filial=&exercicio=&mes=&periodo=&comparar=&contas=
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

        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $numero = fn($nome) => preg_match('/^\d{1,9}$/', $g($nome)) ? $g($nome) : '';
        $comparar = $g('comparar') !== 'N';
        $contas = $g('contas') === 'S';
        $resposta = $this->curl->request('GET', 'contabil_dre', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_filter([
                'filial' => $numero('filial'), 'exercicio' => $numero('exercicio'), 'mes' => $numero('mes'),
                'periodo' => in_array($g('periodo'), ['mes', 'acumulado', 'anual'], true) ? $g('periodo') : '',
            ], fn($v) => $v !== ''),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->linhas)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o DRE agora. Volte e tente novamente.');
        }

        $arquivo = sprintf('dre-contabil-%04d-%02d-', $dados->exercicio, $dados->mes) . date('Ymd-Hi');
        $titulo = 'Demonstração do resultado';
        $empresa = $dados->empresa->filial . ($dados->empresa->nome !== '' ? ' - ' . $dados->empresa->nome : '');
        $coluna = fn($c) => $c->texto . ($c->provisorio ? ' (provisório)' : '');
        $descricao = implode(' · ', array_filter([
            'Empresa: ' . $empresa,
            $dados->periodo_texto . ': ' . $coluna($dados->atual),
            $comparar ? 'Comparado com ' . $coluna($dados->anterior) : '',
            $contas ? 'Com as contas de cada linha' : '',
        ]));
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'portrait', [
                'corpo' => view('accounting/income_statement/relatorio_pdf', ['dados' => $dados, 'comparar' => $comparar, 'contas' => $contas]),
                'estilos' => self::ESTILOS_PDF,
                'total' => count($dados->linhas),
                'empresa' => $this->empresa($dados->empresa->filial),
            ]);
        }

        $linha = fn($codigo, $nome, $x) => array_merge([(string) $codigo, $nome, (float) $x->valor],
            $comparar ? [(float) $x->anterior, $x->variacao === null ? '' : (float) $x->variacao] : []);
        $linhas = [array_merge(['Código contábil', 'Linha', $coluna($dados->atual)], $comparar ? [$coluna($dados->anterior), 'Variação (%)'] : [])];
        foreach ($dados->linhas as $l) {
            $linhas[] = $linha('', ($l->tipo === 'SUBTOTAL' ? '= ' : '') . $l->nome, $l);
            foreach ($contas ? $l->contas : [] as $c) {
                $linhas[] = $linha($c->cod_contabil, '   ' . $c->nome, $c);
            }
        }
        if (count($dados->fora)) {
            $linhas[] = $linha('', 'Contas de resultado fora das linhas (não somadas acima)', $dados->totais->fora);
            foreach ($dados->fora as $c) {
                $linhas[] = $linha($c->cod_contabil, '   ' . $c->nome . ' (' . $c->motivo . ')', $c);
            }
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [1], 'C2');
    }

    // Layout do DRE no PDF (por cima do modelo padrão includes/relatorio_pdf.php)
    private const ESTILOS_PDF = '
        table.dre { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
        table.dre th { background: #3d5170; color: #fff; font-size: 7.5pt; text-align: left; padding: 4px 6px; }
        table.dre td { padding: 2.5px 6px; border-bottom: 1px solid #e5e9ef; vertical-align: top; font-size: 7.5pt; }
        table.dre thead { display: table-header-group; }
        table.dre tr { page-break-inside: avoid; }
        table.dre tr.linha td { font-weight: bold; }
        table.dre tr.total td { font-weight: bold; background: #eef2f6; border-top: 1px solid #3d5170; }
        table.dre .v { text-align: right; white-space: nowrap; width: 16%; }
        table.dre .cod { width: 13%; }
        .aviso { margin-top: 6px; padding: 5px 8px; border: 1px solid #c9d3de; font-size: 7.5pt; }
        .aviso.erro { border-color: #b42318; color: #b42318; }
        table.assinaturas { width: 100%; margin-top: 45px; page-break-inside: avoid; }
        table.assinaturas td { width: 50%; text-align: center; padding: 0 25px; font-size: 7.5pt; }
        table.assinaturas div { border-top: 1px solid #333; padding-top: 3px; }
    ';

    /** Empresa do DRE, para o cabeçalho do PDF; null usa o padrão. */
    private function empresa($filial)
    {
        $resposta = $this->curl->request('GET', 'empresa/' . (int) $filial, ['http_errors' => false]);
        $empresa = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 && isset($empresa->codigo) ? $empresa : null;
    }
}
