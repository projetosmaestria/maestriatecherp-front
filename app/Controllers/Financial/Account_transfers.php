<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Financeiro > Movimentação > Transferência entre contas ("Efetuar transferência de valores" do desktop,
 * FINANCEIRO/TRANSFERENCIAS.pas): tira um valor de uma conta movimento e põe em outra. A tela grava pela API
 * (POST /transferencia_contas) e este controller também gera o recibo em PDF (relatorioReciboTransferenciaContas.fr3)
 * com os dados que a API devolve dos dois lançamentos gravados. Permissão 125.01.
 */
class Account_transfers extends BaseController
{
    private const PERMISSAO = '125.01';
    protected $curl;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO, 'financial/home')) {
            return $negado;
        }
        return view('financial/account_transfers/index', [
            'pagetitle' => 'Transferência entre contas',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/financial/account_transfers/index.js'],
        ]);
    }

    /** GET financial/account_transfers/recibo?debito=&credito= — recibo da transferência em PDF. */
    public function recibo()
    {
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setBody(strip_tags(str_replace('<br>', ' ', aviso_permissao(self::PERMISSAO))));
        }
        $debito = (int) $this->request->getGet('debito');
        $credito = (int) $this->request->getGet('credito');
        if ($debito <= 0 || $credito <= 0) {
            return $this->response->setStatusCode(422)->setBody('Informe os dois lançamentos da transferência.');
        }
        $resposta = $this->curl->request('GET', 'transferencia_contas/recibo', [
            'http_errors' => false,
            'query' => ['debito' => $debito, 'credito' => $credito],
        ]);
        $dados = json_decode((string) $resposta->getBody(), true) ?: [];
        if ($resposta->getStatusCode() !== 200) {
            return $this->response->setStatusCode($resposta->getStatusCode() ?: 500)
                ->setBody(strip_tags(str_replace('<br>', ' ', (string) ($dados['message'] ?? 'Não foi possível gerar o recibo.'))));
        }

        $logo = null;
        $filial = (int) ($dados['empresa']['filial'] ?? 0);
        if ($filial > 0) {
            $l = $this->curl->request('GET', 'empresa/' . $filial . '/logo', ['http_errors' => false]);
            if ($l->getStatusCode() === 200) {
                $json = json_decode((string) $l->getBody());
                $logo = Exportacao::logoDataUri($json->mime ?? '', $json->base64 ?? '');
            }
        }

        $html = view('financial/account_transfers/recibo_pdf', ['r' => $dados, 'logo' => $logo, 'emitido' => date('d/m/Y H:i')]);
        $opcoes = new Options();
        $opcoes->set('defaultFont', 'DejaVu Sans');
        $opcoes->set('isRemoteEnabled', false);
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper('A4', 'portrait');
        $pdf->render();
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="recibo-transferencia-' . $debito . '.pdf"')
            ->setBody($pdf->output());
    }
}
