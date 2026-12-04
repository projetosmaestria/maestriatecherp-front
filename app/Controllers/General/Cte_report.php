<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Relatórios gerenciais > Relatório de CT-e (TFrm_RelatorioCTE do desktop): consulta dos conhecimentos de transporte
 * com os filtros do desktop, a prévia de cada CT-e, a planilha (o botão Excel) e o relatório em PDF agrupado por
 * empresa (o Imprimir, relatorioCTE.fr3). Os dados ficam na API /relatorio_cte.
 *
 * Sem permissão própria, como no desktop: vale o login.
 */
class Cte_report extends BaseController
{
    protected $curl;

    /** Filtros aceitos da tela, repassados à API. */
    private const FILTROS = ['empresa', 'de', 'ate', 'papel', 'cliente', 'origem_tomador', 'origem_cte', 'situacoes', 'texto'];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        return view('general/cte_report/index', [
            'pagetitle' => 'Relatório de CT-e',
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
            'scripts_m' => ['/dist/js/general/cte_report/index.js'],
        ]);
    }

    /** CT-e dos filtros na ordem do desktop, com os totais por empresa; ou a resposta de erro pronta (ResponseInterface). */
    private function dadosDoRelatorio()
    {
        $query = [];
        foreach (self::FILTROS as $f) {
            $query[$f] = mb_substr(trim((string) $this->request->getGet($f)), 0, 100);
        }
        $resposta = $this->curl->request('GET', 'relatorio_cte/relatorio', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->linhas)) {
            $status = $resposta->getStatusCode() === 422 ? 422 : 502;
            return $this->response->setStatusCode($status)->setBody(strip_tags($dados->message ?? 'Não foi possível gerar o relatório agora.') . ' Volte e tente de novo.');
        }
        return $dados;
    }

    public static function data($v): string
    {
        return $v ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    public static function numeroCte($r): string
    {
        return trim(($r->serie ? $r->serie . '-' : '') . str_pad((string) $r->numero, 8, '0', STR_PAD_LEFT));
    }

    public static function cidade(string $nome, $uf): string
    {
        return trim($nome . ($uf ? '-' . $uf : ''), '-');
    }

    /** Relatório agrupado por empresa, com os totais (o Imprimir do desktop). */
    private function relatorioPdf(object $dados)
    {
        $descricao = $dados->descricao . ($dados->limitado ? ' · Só os primeiros ' . count($dados->linhas) . ' de ' . $dados->total . ' CT-e: refine os filtros.' : '');
        $corpo = view('general/cte_report/relatorio_pdf', ['dados' => $dados]);
        return (new Exportacao($this->curl))->pdf('relatorio-cte-' . date('Ymd-Hi'), 'Relatório de CT-e', [], [], $descricao, 'landscape', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS, 'total' => count($dados->linhas),
        ]);
    }

    /**
     * Relatório em PDF agrupado por empresa (o Imprimir do desktop), planilha (o botão Excel, com mais colunas) ou CSV.
     * GET general/cte_report/exportar/{pdf|xlsx|csv}?filtros (acima de 1.000 CT-e, gerado em segundo plano).
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['pdf', 'csv', 'xlsx'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $dados = $this->dadosDoRelatorio();
        if ($dados instanceof ResponseInterface) {
            return $dados;
        }
        if ($formato === 'pdf') {
            return $this->relatorioPdf($dados);
        }
        $linhas = [['Empresa', 'Nr. CT-e', 'Nota', 'Emissão', 'Remetente', 'Destinatário', 'Cidade início', 'Cidade destino', 'Tomador é', 'Tomador', 'CPF/CNPJ do tomador',
            'Emitente', 'Tipo', 'Modal', 'Tipo de serviço', 'Situação', 'CFOP', 'Transação', 'Prestação de serviço', 'Carga', 'A receber', 'Motorista', 'Placa', 'Renavan',
            'Origem', 'Chave']];
        foreach ($dados->linhas as $r) {
            $linhas[] = [
                trim(str_pad((string) $r->empresa, 3, '0', STR_PAD_LEFT) . '/' . $r->empresa_nome), self::numeroCte($r), (string) $r->nota, self::data($r->emissao),
                (string) $r->remetente_nome, (string) $r->destinatario_nome, self::cidade($r->municipio_inicio_nome, $r->uf_inicio), self::cidade($r->municipio_fim_nome, $r->uf_fim),
                $r->tomador_papel_nome, (string) $r->tomador_nome, (string) $r->tomador_documento, (string) $r->emitente_nome, $r->tipo_nome, $r->modal_nome, $r->servico_nome,
                $r->situacao_nome, (string) $r->cfop, (string) $r->transacao, (float) $r->total_prestacao, (float) $r->total_carga, (float) $r->total_receber,
                (string) $r->motorista, (string) $r->placa, (string) $r->renavan, $r->importado ? 'Importado do XML' : 'Emitido no Maestria ERP', (string) $r->chave,
            ];
        }
        $arquivo = 'relatorio-cte-' . date('Ymd-Hi');
        // Número, nota, CPF/CNPJ, CFOP, Renavan e chave como texto (o Excel tiraria os zeros e arredondaria a chave)
        return $formato === 'csv' ? (new Exportacao($this->curl))->csv($arquivo, $linhas)
            : (new Exportacao($this->curl))->xlsx($arquivo, 'CT-e', $linhas, $dados->descricao, [2, 3, 11, 17, 24, 26], 'C2');
    }

    public const ESTILOS = 'table.cte{width:100%;border-collapse:collapse;margin-bottom:10px;font-size:7.5pt}
        table.cte th{background:#eef2f6;text-align:left;padding:3px 4px;font-size:7pt}table.cte td{padding:2px 4px;vertical-align:top}
        table.cte tr.cte-linha td{border-top:1px solid #d9dee5}table.cte tr.cte-det td{color:#4b5563;font-size:7pt;padding-top:0}
        table.cte .num{text-align:right;white-space:nowrap}table.cte tr.cte-cancelado td{color:#9ca3af}
        .cte-grupo{font-weight:bold;font-size:9pt;margin:8px 0 3px;color:#3d5170}
        table.cte tbody.cte-bloco{page-break-inside:avoid}table.cte tr.cte-total td{border-top:1.5px solid #3d5170;font-weight:bold;padding-top:4px}
        table.cte-geral{width:100%;border-collapse:collapse;font-size:8.5pt;margin-top:4px}table.cte-geral td{padding:4px;font-weight:bold;border-top:2px solid #3d5170}';
}
