<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use App\Libraries\TextoConfigurado;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Financeiro > Utilitários > Emissão de recibo (Recibo.pas do desktop): recibo avulso, sem título e sem gravar nada.
 * A tela monta o pagador e o recebedor (dados da API /recibo_avulso) e este controller gera o PDF (uma ou duas vias,
 * com ou sem a logo da empresa), no modelo padrão ou com o texto configurado na empresa (Parâmetros > Configuração do
 * recibo). Permissão 071.01.
 */
class Receipt_issue extends BaseController
{
    private const PERMISSAO = '071.01';
    protected $curl;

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
            return redirect()->to($anterior && strpos($anterior, 'receipt_issue') === false ? $anterior : base_url('modulos'));
        }
        return view('financial/receipt_issue/index', [
            'pagetitle' => 'Emissão de recibo',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/financial/receipt_issue/index.js'],
        ]);
    }

    /** POST financial/receipt_issue/pdf (campo "dados" com o JSON da tela) — recibo em PDF. */
    public function pdf()
    {
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setBody(strip_tags(str_replace('<br>', ' ', aviso_permissao(self::PERMISSAO))));
        }
        $d = json_decode((string) $this->request->getPost('dados'), true) ?: [];
        $txt = fn($v) => trim((string) ($v ?? ''));
        $pagador = is_array($d['pagador'] ?? null) ? $d['pagador'] : [];
        $recebedor = is_array($d['recebedor'] ?? null) ? $d['recebedor'] : [];
        $valor = round((float) ($d['valor'] ?? 0), 2);
        $faltam = [];
        if ($valor <= 0) $faltam[] = 'valor';
        if ($txt($d['referente'] ?? '') === '') $faltam[] = 'referente a';
        if ($txt($pagador['nome'] ?? '') === '') $faltam[] = 'nome de quem paga';
        if ($txt($recebedor['nome'] ?? '') === '') $faltam[] = 'nome de quem recebe';
        if ($faltam) {
            return $this->response->setStatusCode(422)->setBody('Preencha: ' . implode(', ', $faltam) . '.');
        }

        $vias = (int) ($d['vias'] ?? 1) === 2 ? 2 : 1;
        if (($d['configurado'] ?? false) === true) {
            return $this->pdfConfigurado(['valor' => $valor] + $d, $vias);
        }

        $logo = null;
        $empresa = (int) ($d['empresa'] ?? 0);
        if (($d['logo'] ?? 'S') === 'S' && $empresa > 0) {
            $resposta = $this->curl->request('GET', 'empresa/' . $empresa . '/logo', ['http_errors' => false]);
            if ($resposta->getStatusCode() === 200) {
                $l = json_decode((string) $resposta->getBody());
                $logo = Exportacao::logoDataUri($l->mime ?? '', $l->base64 ?? '');
            }
        }
        $html = view('financial/receipt_issue/pdf', [
            'valor' => $valor,
            'extenso' => $txt($d['extenso'] ?? ''),
            'referente' => $txt($d['referente'] ?? ''),
            'data' => $txt($d['data'] ?? ''),
            'dataExtenso' => $txt($d['data_extenso'] ?? ''),
            'pagador' => $pagador,
            'recebedor' => $recebedor,
            'logo' => $logo,
            'vias' => $vias,
        ]);
        $opcoes = new Options();
        $opcoes->set('defaultFont', 'DejaVu Sans');
        $opcoes->set('isRemoteEnabled', false);
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper('A4', 'portrait');
        $pdf->render();
        return $this->entregar($pdf->output());
    }

    /** Recibo com o texto configurado na empresa: a API troca as tags pelos dados da tela. */
    private function pdfConfigurado(array $dados, int $vias)
    {
        $resposta = $this->curl->request('POST', 'recibo_avulso/documento', ['http_errors' => false, 'json' => $dados]);
        $recibo = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($recibo->texto)) {
            $conhecido = in_array($resposta->getStatusCode(), [403, 409, 422], true);
            return $this->response->setStatusCode($conhecido ? $resposta->getStatusCode() : 502)
                ->setBody($conhecido ? strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $recibo->message ?? '')) : 'Não foi possível montar o recibo agora. Feche esta aba e tente novamente.');
        }
        return $this->entregar(TextoConfigurado::pdf($recibo->texto, $recibo->forma, 'Recibo', $vias));
    }

    private function entregar(string $pdf)
    {
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="recibo.pdf"')
            ->setBody($pdf);
    }
}
