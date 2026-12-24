<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil > Condomínio e publicidade a receber (SAX desktop: CONTABIL/u_CondominioPublicidadeReceber.pas; regras em
 * ../api/docs/contabil/condominio_publicidade_receber): total em aberto, vencido, a vencer, recebido antecipado e
 * vencido dos últimos 12 meses no fim do mês, uma coluna por empresa mais o total. Só leitura: a tela consulta a API
 * (/contabil_condominio_publicidade) pelo JS e a exportação sai daqui.
 *
 * Permissão: 169.02, a mesma da Taxa de inadimplência. Os títulos seguem também a 102.01, conferida pela API.
 */
class Condominium_receivable extends BaseController
{
    protected $curl;

    private const PERMISSAO = '169.02';
    private const TELA = 'accounting/condominium_receivable';
    private const ESTILOS_PDF = '
        table.lista .valor { text-align: right; white-space: nowrap; }
        table.lista tr.total td { font-weight: bold; }
        .nota { margin-top: 8px; font-size: 7pt; color: #4b5563; }
    ';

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
        return view(self::TELA . '/index', [
            'pagetitle' => 'Condomínio e publicidade a receber',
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
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/accounting/condominium_receivable/index.js'],
        ]);
    }

    /** GET accounting/condominium_receivable/exportar/{csv|xlsx|pdf}?filiais=&mes= */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $g = fn($nome, $regra) => preg_match($regra, (string) $this->request->getGet($nome)) ? $this->request->getGet($nome) : '';
        $resposta = $this->curl->request('GET', 'contabil_condominio_publicidade', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['filiais' => $g('filiais', '/^\d+(,\d+)*$/'), 'mes' => $g('mes', '/^\d{4}-\d{2}$/')]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->linhas)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível calcular os valores agora. Volte e tente novamente.');
        }

        $arquivo = sprintf('condominio-publicidade-receber-%s-%s', str_replace('-', '', $dados->filtros->mes), date('Ymd-Hi'));
        $titulo = 'Condomínio e publicidade a receber';
        $empresas = array_map(fn($e) => $e->filial . ' - ' . $e->nome, $dados->empresas);
        $descricao = (count($empresas) > 1 ? 'Empresas: ' : 'Empresa: ') . implode(', ', $empresas) . ' · Mês: ' . $dados->rotulo
            . ' · Posição em ' . date('d/m/Y', strtotime($dados->data_posicao));
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $extra = ['corpo' => view(self::TELA . '/relatorio_pdf', ['dados' => $dados]), 'estilos' => self::ESTILOS_PDF, 'total' => false];
            if (count($dados->empresas) === 1 && ($empresa = $this->empresa((int) $dados->empresas[0]->filial))) {
                $extra['empresa'] = $empresa;
            }
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, count($empresas) > 3 ? 'landscape' : 'portrait', $extra);
        }

        $linhas = [['Situação', ...$empresas, 'Total', 'Títulos']];
        foreach ($dados->linhas as $l) {
            $linhas[] = [$l->rotulo, ...array_map(fn($e) => (float) ($l->valores->{$e->filial} ?? 0), $dados->empresas), (float) $l->total, (int) $l->titulos];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [1], 'B2');
    }

    private function empresa(int $filial)
    {
        $resposta = $this->curl->request('GET', 'empresa/' . $filial, ['http_errors' => false]);
        $empresa = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 && isset($empresa->codigo) ? $empresa : null;
    }
}
