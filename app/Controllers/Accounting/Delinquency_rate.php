<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil > Taxa de inadimplência (SAX desktop: CONTABIL/u_relTaxaInadimplencia.pas, feito para o ALAC; levantamento e
 * decisões em ../api/docs/contabil/taxa_inadimplencia/01_levantamento.md): mês a mês, o faturamento das empresas
 * escolhidas (contas do parâmetro da empresa), o faturamento e o vencido dos 12 meses que terminam no mês, a taxa, o
 * vencido total no fim do mês e o vencido total sobre o faturamento médio. Só leitura: a tela consulta a API
 * (/contabil_taxa_inadimplencia) pelo JS e a exportação (PDF em paisagem, XLSX e CSV) sai daqui.
 *
 * Permissão: 169.02 (169 - Previsão e Realização de receitas e despesas > Relatórios); a API confere de novo. Os
 * títulos de um mês (janela) seguem também as permissões de Recebimentos (102.01), conferidas pela API.
 */
class Delinquency_rate extends BaseController
{
    protected $curl;

    private const PERMISSAO = '169.02';
    private const TELA = 'accounting/delinquency_rate';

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
        return view('accounting/delinquency_rate/index', [
            'pagetitle' => 'Taxa de inadimplência',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css', '/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css'],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/select2/js/select2.full.min.js',
                '/plugins/select2/js/i18n/pt-BR.js',
                '/plugins/chart.js/Chart.min.js',
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/accounting/delinquency_rate/index.js'],
        ]);
    }

    /** Filtros da tela, já conferidos no formato; a API confere de novo (e responde 422 com a lista). */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        return [
            'filiais' => preg_match('/^\d+(,\d+)*$/', $g('filiais')) ? $g('filiais') : '',
            'inicio'  => preg_match('/^\d{4}-\d{2}$/', $g('inicio')) ? $g('inicio') : '',
            'fim'     => preg_match('/^\d{4}-\d{2}$/', $g('fim')) ? $g('fim') : '',
        ];
    }

    /**
     * Exporta a taxa com os filtros da tela.
     * GET accounting/delinquency_rate/exportar/{csv|xlsx|pdf}?filiais=&inicio=&fim=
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
        $resposta = $this->curl->request('GET', 'contabil_taxa_inadimplencia', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_filter($f, fn($v) => $v !== ''),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->linhas)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível calcular a taxa de inadimplência agora. Volte e tente novamente.');
        }

        $arquivo = sprintf('taxa-inadimplencia-%s-%s-%s', str_replace('-', '', $dados->filtros->inicio), str_replace('-', '', $dados->filtros->fim), date('Ymd-Hi'));
        $titulo = 'Taxa de inadimplência';
        $descricao = $this->descreverFiltros($dados);
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $empresas = $dados->empresas ?? [];
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', [
                'corpo' => view('accounting/delinquency_rate/relatorio_pdf', ['dados' => $dados]),
                'estilos' => self::ESTILOS_PDF,
                'total' => count($dados->linhas),
                'empresa' => count($empresas) === 1 ? $this->empresa($empresas[0]->filial) : null,
            ]);
        }

        $cabecalho = ['Mês'];
        foreach ($dados->empresas as $e) {
            $cabecalho[] = 'Faturamento ' . $e->filial . ' - ' . $e->nome;
        }
        array_push($cabecalho, 'Faturamento do mês', 'Faturamento 12 meses', 'Vencido 12 meses', 'Taxa (%)', 'Vencido total', 'Vencido total ÷ faturamento médio (%)', 'Títulos vencidos', 'Situação');
        $linhas = [$cabecalho];
        foreach ($dados->linhas as $l) {
            $linha = [$l->rotulo];
            foreach ($dados->empresas as $e) {
                $linha[] = (float) ($l->faturamento_empresas->{$e->filial} ?? 0);
            }
            array_push($linha, (float) $l->faturamento, (float) $l->faturamento_12m, (float) $l->vencido_12m,
                $l->taxa === null ? '' : (float) $l->taxa, (float) $l->vencido_total, $l->indice === null ? '' : (float) $l->indice,
                (int) $l->titulos_vencidos, !empty($l->provisorio) ? 'Provisório' : 'Encerrado');
            $linhas[] = $linha;
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [1], 'B2');
    }

    // Layout da taxa no PDF (por cima do modelo padrão includes/relatorio_pdf.php)
    private const ESTILOS_PDF = '
        table.taxa { width: 100%; border-collapse: collapse; }
        table.taxa th { background: #3d5170; color: #fff; font-size: 6.2pt; text-transform: uppercase; text-align: right; padding: 3px 3px; }
        table.taxa th:first-child { text-align: left; }
        table.taxa td { padding: 3px 3px; border-bottom: 1px solid #e5e9ef; font-size: 7pt; text-align: right; white-space: nowrap; }
        table.taxa td:first-child { text-align: left; }
        table.taxa thead { display: table-header-group; }
        table.taxa tr { page-break-inside: avoid; }
        table.taxa td.taxa { font-weight: bold; }
        table.taxa .prov { color: #b45309; }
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
        $empresas = array_map(fn($e) => $e->filial . ' - ' . $e->nome, $dados->empresas ?? []);
        $partes = [(count($empresas) > 1 ? 'Empresas: ' : 'Empresa: ') . implode(', ', $empresas)];
        $partes[] = 'Período: ' . $dados->periodo_texto;
        if (!empty($dados->provisorio)) {
            $partes[] = 'Há mês não encerrado: valores provisórios';
        }
        return implode(' · ', $partes);
    }
}
