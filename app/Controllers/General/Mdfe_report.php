<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Relatórios gerenciais > Relatórios MDF-e (TFrm_RelatoriosMDFe do desktop): consulta dos manifestos com os filtros do
 * desktop, a prévia de cada MDF-e, a planilha (o botão Excel do desktop não fazia nada) e o relatório em PDF com o
 * agrupamento escolhido (o Imprimir, relatorioMdfe.fr3). Os dados ficam na API /relatorio_mdfe.
 *
 * O desktop não conferia permissão; aqui vale a do MDF-e (033.01).
 */
class Mdfe_report extends BaseController
{
    protected $curl;

    private const PERMISSAO = '033.01';
    /** Filtros aceitos da tela, repassados à API. */
    private const FILTROS = ['empresa', 'de', 'ate', 'situacoes', 'agrupar', 'periodicidade', 'texto'];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/mdfe_report') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        return view('general/mdfe_report/index', [
            'pagetitle' => 'Relatórios MDF-e',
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
            'scripts_m' => ['/dist/js/general/mdfe_report/index.js'],
        ]);
    }

    /** MDF-e dos filtros na ordem do agrupamento, com condutores, documentos e totais; ou a resposta de erro pronta. */
    private function dadosDoRelatorio()
    {
        $query = [];
        foreach (self::FILTROS as $f) {
            $query[$f] = mb_substr(trim((string) $this->request->getGet($f)), 0, 100);
        }
        $resposta = $this->curl->request('GET', 'relatorio_mdfe/relatorio', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->linhas)) {
            $status = in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502;
            return $this->response->setStatusCode($status)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar o relatório agora.')) . ' Volte e tente de novo.');
        }
        return $dados;
    }

    public static function data($v): string
    {
        return $v ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
    }

    public static function dataHora($d, $h): string
    {
        return trim(self::data($d) . ($d && $h ? ' ' . $h : ''));
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    public static function peso($v): string
    {
        $texto = number_format((float) $v, 4, ',', '.');
        return preg_replace('/,?0{1,2}$/', '', $texto);
    }

    public static function documentos(array $docs): string
    {
        return implode(', ', array_map(fn($d) => $d->tipo . ' ' . trim(($d->serie !== '' ? $d->serie . '-' : '') . $d->numero, '-'), $docs));
    }

    public static function condutores(array $lista): string
    {
        return implode('; ', array_map(fn($c) => trim($c->nome . ($c->cpf ? ' (CPF ' . $c->cpf . ')' : '') . ($c->cnh ? ' CNH ' . $c->cnh : '')), $lista));
    }

    /** Relatório com o agrupamento escolhido e os totais (o Imprimir do desktop). */
    private function relatorioPdf(object $dados)
    {
        $descricao = $dados->descricao . ($dados->limitado ? ' · Só os primeiros ' . count($dados->linhas) . ' de ' . $dados->total . ' MDF-e: refine os filtros.' : '');
        $corpo = view('general/mdfe_report/relatorio_pdf', ['dados' => $dados]);
        return (new Exportacao($this->curl))->pdf('relatorio-mdfe-' . date('Ymd-Hi'), 'Relatório de Manifestos - MDF-e', [], [], $descricao, 'landscape', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS, 'total' => count($dados->linhas),
        ]);
    }

    /**
     * Relatório em PDF (o Imprimir do desktop), planilha ou CSV.
     * GET general/mdfe_report/exportar/{pdf|xlsx|csv}?filtros (acima de 1.000 MDF-e, gerado em segundo plano).
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['pdf', 'csv', 'xlsx'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $dados = $this->dadosDoRelatorio();
        if ($dados instanceof ResponseInterface) {
            return $dados;
        }
        if ($formato === 'pdf') {
            return $this->relatorioPdf($dados);
        }
        $agrupado = $dados->agrupar !== 'nenhum';
        $cabecalho = ['Empresa', 'Número', 'Situação', 'Emissão', 'Transmissão', 'Encerramento', 'Dias até o encerramento', 'UF carregamento', 'UF descarregamento',
            'CEP carregamento', 'CEP descarregamento', 'Placa', 'UF veículo', 'Reboque', 'Condutores', 'Carga (R$)', 'Peso bruto', 'Documentos', 'Protocolo', 'Chave'];
        $linhas = [$agrupado ? array_merge(['Grupo'], $cabecalho) : $cabecalho];
        $grupos = [];
        foreach ($dados->grupos as $g) {
            $grupos[$g->chave] = $g->rotulo;
        }
        foreach ($dados->linhas as $r) {
            $linha = [
                trim(str_pad((string) $r->empresa, 3, '0', STR_PAD_LEFT) . ' - ' . $r->empresa_nome), (int) $r->numero, $r->situacao_nome, self::dataHora($r->emissao, $r->hora_emissao),
                self::dataHora($r->transmissao, $r->hora_transmissao), self::dataHora($r->encerramento, $r->hora_encerramento), $r->dias === null ? '' : (int) $r->dias,
                $r->uf_carregamento, $r->uf_descarregamento, $r->cep_carregamento, $r->cep_descarregamento, $r->placa, $r->veiculo_uf, $r->reboque_placa,
                self::condutores($r->condutores), (float) $r->valor_carga, (float) $r->peso_bruto, self::documentos($r->documentos), $r->protocolo, $r->chave,
            ];
            $linhas[] = $agrupado ? array_merge([$grupos[$r->grupo] ?? ''], $linha) : $linha;
        }
        $arquivo = 'relatorio-mdfe-' . date('Ymd-Hi');
        // CEPs, protocolo e chave como texto (o Excel tiraria os zeros e arredondaria a chave)
        $texto = array_map(fn($i) => $i + ($agrupado ? 1 : 0), [10, 11, 19, 20]);
        return $formato === 'csv' ? (new Exportacao($this->curl))->csv($arquivo, $linhas)
            : (new Exportacao($this->curl))->xlsx($arquivo, 'MDF-e', $linhas, $dados->descricao, $texto, $agrupado ? 'D2' : 'C2');
    }

    public const ESTILOS = 'table.mdfe{width:100%;border-collapse:collapse;margin-bottom:10px;font-size:7.5pt;table-layout:fixed}
        table.mdfe th{background:#eef2f6;text-align:left;padding:3px 4px;font-size:7pt}table.mdfe td{padding:2px 4px;vertical-align:top}
        table.mdfe td.mdfe-celula{padding:0;border-top:1px solid #d9dee5}table.mdfe tr.mdfe-bloco{page-break-inside:avoid}
        table.mdfe-interno{width:100%;border-collapse:collapse;table-layout:fixed;font-size:7.5pt}table.mdfe-interno td{padding:2px 4px;vertical-align:top}
        table.mdfe tr.mdfe-det td{color:#4b5563;font-size:7pt;padding-top:0}
        table.mdfe .num{text-align:right;white-space:nowrap}table.mdfe tr.mdfe-cancelado td{color:#9ca3af}
        .mdfe-grupo{font-weight:bold;font-size:9pt;margin:8px 0 3px;color:#3d5170}
        table.mdfe tr.mdfe-total td{border-top:1.5px solid #3d5170;font-weight:bold;padding-top:4px}
        table.mdfe-geral{width:100%;border-collapse:collapse;font-size:8.5pt;margin-top:4px}table.mdfe-geral td{padding:4px;font-weight:bold;border-top:2px solid #3d5170}';
}
