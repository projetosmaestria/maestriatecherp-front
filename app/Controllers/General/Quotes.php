<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\ListagemVendas;

/**
 * Vendas > Orçamentos: listagem no padrão de telas, comum a Pedidos, Orçamentos e OS (App\Libraries\ListagemVendas).
 * Novo, editar e visualizar continuam nas telas antigas de Vendas.
 */
class Quotes extends BaseController
{
    public function __construct() {
        helper(['url']);
    }

    public function index() {
        return ListagemVendas::tela('orcamentos');
    }

    public function exportar($formato = 'xlsx') {
        return ListagemVendas::exportar('orcamentos', (string) $formato, $this->request);
    }

    /**
     * "Enviar por e-mail" com o PDF do orçamento/pedido anexo (RELATORIO_ORCAMENTO_ANEXO_EMAIL da empresa, como o
     * desktop): o PDF é o do modelo de documento padrão (o mesmo do "Imprimir com modelo (PDF)", POST
     * /documento_modelo/render + Dompdf) e vai no corpo de POST /pedidos_venda/:id/email, que confere a visibilidade e a
     * permissão de impressão (017.09 / 019.08). Sem modelo, o e-mail sai sem o anexo e a resposta avisa.
     * POST general/quotes/email_pdf/{id}  { email }
     */
    public function emailPdf($id)
    {
        helper(['Curl']);
        $corpo = $this->request->getJSON(true) ?: $this->request->getPost();
        $email = trim((string) ($corpo['email'] ?? ''));
        $curl = \Config\Services::curlrequest(curl_opts());
        $aviso = '';
        $anexo = null;
        $doc = $curl->request('POST', 'documento_modelo/render', ['http_errors' => false, 'timeout' => 120, 'json' => ['registro' => (int) $id]]);
        $montado = json_decode((string) $doc->getBody());
        if ($doc->getStatusCode() === 200 && !empty($montado->html)) {
            ini_set('memory_limit', '512M');
            try {
                $pdf = \App\Libraries\DocumentoPdf::gerar($montado->html, $montado->orientacao ?? 'retrato');
                $anexo = ['nome' => ($montado->nome_arquivo ?? ('orcamento-' . (int) $id)) . '.pdf', 'conteudo' => base64_encode($pdf)];
            } catch (\Throwable $e) {
                log_message('error', 'PDF do e-mail da venda {id}: {erro}', ['id' => (int) $id, 'erro' => $e->getMessage()]);
                $aviso = 'O PDF não pôde ser gerado; o e-mail foi sem o anexo.';
            }
        } elseif (in_array($doc->getStatusCode(), [403, 404], true) && stripos((string) ($montado->message ?? ''), 'permiss') !== false) {
            return $this->response->setStatusCode($doc->getStatusCode())->setJSON(['message' => $montado->message ?? 'Sem permissão.']);
        } else {
            $aviso = 'Sem modelo de documento para este registro (Parâmetros > Modelos de documentos); o e-mail foi sem o PDF.';
        }
        $resposta = $curl->request('POST', 'pedidos_venda/' . (int) $id . '/email', [
            'http_errors' => false,
            'timeout'     => 120,
            'json'        => array_filter(['email' => $email, 'anexo' => $anexo]),
        ]);
        $dados = json_decode((string) $resposta->getBody(), true) ?: ['message' => 'O servidor não respondeu.'];
        if ($resposta->getStatusCode() === 200 && $aviso !== '') {
            $dados['aviso'] = $aviso;
            $dados['message'] = trim(($dados['message'] ?? '') . ' ' . $aviso);
        }
        return $this->response->setStatusCode($resposta->getStatusCode())->setJSON($dados);
    }

    /** Planilha dos produtos e serviços dos registros (filtrados, selecionados ou um só), 017.64 em orçamentos. */
    public function exportarItens($formato = 'xlsx') {
        return ListagemVendas::exportarItens('orcamentos', (string) $formato, $this->request);
    }

    /** Relatório personalizado (botão Imprimir do desktop, 017.08): página, geração na hora e em segundo plano. */
    public function relatorio() {
        return \App\Libraries\RelatorioOrcamentos::pagina('orcamentos', $this->request);
    }

    public function relatorioGerar($formato = 'pdf') {
        return \App\Libraries\RelatorioOrcamentos::gerarNaHora('orcamentos', (string) $formato, $this->request);
    }

    public function relatorioAgendar() {
        return \App\Libraries\RelatorioOrcamentos::agendar('orcamentos', $this->request);
    }

    public function relatorioProcessar($id) {
        return \App\Libraries\RelatorioOrcamentos::processar('orcamentos', (int) $id);
    }
}
