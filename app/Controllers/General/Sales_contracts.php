<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\DocumentoPdf;
use App\Libraries\Exportacao;
use App\Libraries\ListagemVendas;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Vendas > Contratos (cad_orca TIPO 4): listagem no padrão de telas sobre a infraestrutura de Pedidos/Orçamentos
 * (App\Libraries\ListagemVendas, API /pedidos_venda?tela=contratos). O cadastro é o formulário único de vendas
 * (sales/budget?tipo=4, com os cards de contrato). Aqui também o PDF do contrato (impressão e o arquivo enviado
 * para assinatura eletrônica).
 */
class Sales_contracts extends BaseController
{
    public function __construct()
    {
        helper(['url', 'Curl']);
    }

    public function index()
    {
        return ListagemVendas::tela('contratos');
    }

    public function exportar($formato = 'xlsx')
    {
        return ListagemVendas::exportar('contratos', (string) $formato, $this->request);
    }

    /** GET general/sales_contracts/pdf/{id} — PDF do contrato (017.08 em aberto / 019.07 finalizado: a API confere). */
    public function pdf($id)
    {
        if (!has_permission('017.08') && !has_permission('019.07') && ($negado = sem_permissao('017.08', 'general/sales_contracts'))) {
            return $negado;
        }
        [$status, $dados] = $this->dadosImpressao((int) $id);
        if ($status !== 200) {
            if ($status === 403 || $status === 404) {
                session()->setFlashdata('error_permissao', $dados->message ?? 'Contrato não encontrado.');
                return redirect()->to(base_url('general/sales_contracts'));
            }
            return $this->response->setStatusCode(502)->setBody('Não foi possível montar o contrato agora. Volte e tente novamente.');
        }
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="contrato-' . (int) $id . '.pdf"')
            ->setBody($this->gerarPdf($dados));
    }

    /**
     * GET general/sales_contracts/carne?ids=1,2 — carnê de pagamento de até 10 contratos (módulo Pedagógico): um canhoto
     * por parcela em aberto (017.08 em aberto / 019.07 finalizado: a API confere).
     */
    public function carne()
    {
        if (!has_permission('017.08') && !has_permission('019.07') && ($negado = sem_permissao('017.08', 'general/sales_contracts'))) {
            return $negado;
        }
        $ids = array_filter(array_map('intval', explode(',', (string) $this->request->getGet('ids'))));
        $curl = \Config\Services::curlrequest(curl_opts());
        $resposta = $curl->request('GET', 'pedidos_venda/contratos/carne', ['http_errors' => false, 'timeout' => 60, 'query' => ['ids' => implode(',', $ids)]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || empty($dados->contratos)) {
            session()->setFlashdata('error_permissao', $dados->message ?? 'Não foi possível montar o carnê agora. Tente novamente.');
            return redirect()->to(base_url('general/sales_contracts'));
        }
        $logos = [];
        foreach ($dados->contratos as $c) {
            $logos[(int) $c->filial] ??= $this->logo((int) $c->filial);
        }
        $html = view('general/sales_contracts/carne_pdf', [
            'contratos' => $dados->contratos,
            'logos'     => $logos,
            'usuario'   => session()->get('user_data')['nome'] ?? '',
            'emissao'   => date('d/m/Y H:i'),
        ]);
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="carne-' . (count($ids) === 1 ? 'contrato-' . reset($ids) : 'contratos') . '.pdf"')
            ->setBody($this->pdfDoHtml($html)->output());
    }

    /**
     * POST general/sales_contracts/assinatura/{id} (e general/sales/assinatura/{id}, de orçamentos e pedidos)
     * { signatarios: [{ nome, email, celular }], modelo?, cofre?, pasta? } — gera o PDF com o modelo de documento escolhido
     * (sem ele, o PDF padrão do contrato) e envia para a assinatura eletrônica pela API (POST /pedidos_venda/:id/assinatura;
     * 017.86, o tipo do registro e a plataforma da empresa são conferidos lá).
     */
    public function assinatura($id)
    {
        if (!has_permission('017.86')) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao('017.86')]);
        }
        $corpo = $this->request->getJSON(true) ?: $this->request->getPost();
        $curl = \Config\Services::curlrequest(curl_opts());
        $modelo = (string) ($corpo['modelo'] ?? '');
        if (ctype_digit($modelo)) {
            // Modelo de documento (Parâmetros > Modelos de documentos): a API monta o HTML e confere a liberação do modelo
            $r = $curl->request('POST', 'documento_modelo/render', ['http_errors' => false, 'timeout' => 120, 'json' => ['registro' => (int) $id, 'modelo' => (int) $modelo]]);
            $doc = json_decode((string) $r->getBody());
            if ($r->getStatusCode() !== 200 || empty($doc->html)) {
                return $this->response->setStatusCode($r->getStatusCode() ?: 502)->setJSON(['message' => $doc->message ?? 'Não foi possível montar o contrato com o modelo escolhido.']);
            }
            $pdf = DocumentoPdf::gerar($doc->html, $doc->orientacao ?? 'retrato');
        } else {
            // Sem modelo: o PDF padrão do contrato (orçamento e pedido precisam de um modelo de documento)
            [$status, $dados] = $this->dadosImpressao((int) $id);
            if ($status === 409) {
                return $this->response->setStatusCode(422)->setJSON(['message' => 'Escolha o modelo de documento que vai para assinatura (cadastre em Parâmetros > Modelos de documentos).']);
            }
            if ($status !== 200) {
                return $this->response->setStatusCode($status ?: 502)->setJSON(['message' => $dados->message ?? 'Não foi possível montar o contrato.']);
            }
            $pdf = $this->gerarPdf($dados);
        }
        $resposta = $curl->request('POST', 'pedidos_venda/' . (int) $id . '/assinatura', [
            'http_errors' => false,
            'timeout'     => 120,
            'json'        => [
                'pdf'         => base64_encode($pdf),
                'signatarios' => array_values(array_filter((array) ($corpo['signatarios'] ?? []), 'is_array')),
                // D4Sign: cofre e pasta escolhidos no envio (vazios = os padrões da empresa)
                'cofre'       => (string) ($corpo['cofre'] ?? ''),
                'pasta'       => (string) ($corpo['pasta'] ?? ''),
            ],
        ]);
        return $this->response->setStatusCode($resposta->getStatusCode())
            ->setContentType('application/json')
            ->setBody((string) $resposta->getBody());
    }

    private function dadosImpressao(int $id): array
    {
        $curl = \Config\Services::curlrequest(curl_opts());
        $resposta = $curl->request('GET', 'pedidos_venda/' . $id . '/contrato/impressao', ['http_errors' => false, 'timeout' => 60]);
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
    }

    /** PDF padrão do contrato (Dompdf): partes, vigência, itens, parcelas, representante, testemunhas e assinaturas. */
    private function gerarPdf($dados): string
    {
        $html = view('general/sales_contracts/contrato_pdf', [
            'c'       => $dados,
            'logo'    => $this->logo((int) ($dados->filial ?? 0)),
            'usuario' => session()->get('user_data')['nome'] ?? '',
            'emissao' => date('d/m/Y H:i'),
        ]);
        $pdf = $this->pdfDoHtml($html);
        $canvas = $pdf->getCanvas();
        $fonte = $pdf->getFontMetrics()->getFont('DejaVu Sans');
        $canvas->page_text($canvas->get_width() - 110, $canvas->get_height() - 24, 'Página {PAGE_NUM} de {PAGE_COUNT}', $fonte, 7, [0.42, 0.45, 0.5]);
        return $pdf->output();
    }

    /** Logo da empresa como data URI (null sem logo). */
    private function logo(int $filial): ?string
    {
        $r = \Config\Services::curlrequest(curl_opts())->request('GET', 'empresa/' . $filial . '/logo', ['http_errors' => false]);
        if ($r->getStatusCode() !== 200) {
            return null;
        }
        $l = json_decode((string) $r->getBody());
        return Exportacao::logoDataUri($l->mime ?? '', $l->base64 ?? '') ?: null;
    }

    private function pdfDoHtml(string $html): Dompdf
    {
        $opcoes = new Options();
        $opcoes->set('defaultFont', 'DejaVu Sans');
        $opcoes->set('isRemoteEnabled', false);
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper('A4', 'portrait');
        $pdf->render();
        return $pdf;
    }
}
