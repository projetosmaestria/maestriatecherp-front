<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\ListagemVendas;
use App\Libraries\LinkPublico;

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
     * Com link = true, o e-mail leva também o botão "Ver online" (o link do orçamento online, o mesmo do "Link do
     * orçamento"); pdf = false manda sem o anexo.
     * POST general/quotes/email_pdf/{id}  { email, link, pdf }
     */
    public function emailPdf($id)
    {
        helper(['Curl']);
        $corpo = $this->request->getJSON(true) ?: $this->request->getPost();
        $email = trim((string) ($corpo['email'] ?? ''));
        $comLink = !empty($corpo['link']);
        $comPdf = !array_key_exists('pdf', $corpo) || !empty($corpo['pdf']);
        $curl = \Config\Services::curlrequest(curl_opts());
        $aviso = '';
        $anexo = null;
        $url = '';
        if ($comLink) {
            [$status, $gerado] = $this->gerarLink($curl, (int) $id, false);
            if ($status >= 400) {
                return $this->response->setStatusCode($status)->setJSON($gerado);
            }
            $url = $gerado['url'];
        }
        $doc = null;
        $montado = null;
        if ($comPdf) {
            $doc = $curl->request('POST', 'documento_modelo/render', ['http_errors' => false, 'timeout' => 120, 'json' => ['registro' => (int) $id]]);
            $montado = json_decode((string) $doc->getBody());
        }
        if (!$comPdf) {
            // só o link (ou só o texto do e-mail): sem anexo, sem aviso
        } elseif ($doc->getStatusCode() === 200 && !empty($montado->html)) {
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
            'json'        => array_filter(['email' => $email, 'anexo' => $anexo, 'link' => $url]),
        ]);
        $dados = json_decode((string) $resposta->getBody(), true) ?: ['message' => 'O servidor não respondeu.'];
        if ($resposta->getStatusCode() === 200 && $aviso !== '') {
            $dados['aviso'] = $aviso;
            $dados['message'] = trim(($dados['message'] ?? '') . ' ' . $aviso);
        }
        return $this->response->setStatusCode($resposta->getStatusCode())->setJSON($dados);
    }

    /**
     * "Link do orçamento" (Mais ações de Orçamentos e Pedidos): o orçamento online que o cliente abre sem login em
     * orcamento/<código> (App\Controllers\OrcamentoCliente). A API (POST /pedidos_venda/:id/link) confere a permissão de
     * imprimir/enviar (017.09 / 019.08) e devolve o código do link ativo (o mesmo enquanto valer) ou de um novo; aqui ele
     * é cifrado com o CNPJ da empresa (LinkPublico, contexto "orcamento") e vira o endereço.
     * POST general/quotes/link/{id}  { acao: situacao | gerar | novo | envio | whatsapp | revogar | acessos, canal, para, link, mensagem }
     */
    public function link($id)
    {
        helper(['Curl']);
        $id = (int) $id;
        $corpo = json_decode((string) $this->request->getBody(), true) ?: [];
        $acao = (string) ($corpo['acao'] ?? '');
        $curl = \Config\Services::curlrequest(curl_opts());
        $repassar = function (string $metodo, string $rota, ?array $json = null) use ($curl) {
            $opcoes = ['http_errors' => false, 'timeout' => 60];
            if ($json !== null) {
                $opcoes['json'] = (object) $json;
            }
            $resposta = $curl->request($metodo, $rota, $opcoes);
            $dados = json_decode((string) $resposta->getBody(), true) ?: ['message' => 'O servidor não respondeu.'];
            return $this->response->setStatusCode($resposta->getStatusCode())->setJSON($dados);
        };

        switch ($acao) {
            case 'situacao':
                return $repassar('GET', "pedidos_venda/{$id}/link");
            case 'acessos':
                return $repassar('GET', "pedidos_venda/{$id}/link/acessos");
            case 'revogar':
                return $repassar('POST', "pedidos_venda/{$id}/link/revogar", []);
            case 'envio':
                return $repassar('POST', "pedidos_venda/{$id}/link/envio", [
                    'canal' => mb_substr((string) ($corpo['canal'] ?? ''), 0, 1),
                    'para' => mb_substr((string) ($corpo['para'] ?? ''), 0, 255),
                ]);
            case 'whatsapp':
                // Pelo MaestriaTech Chat da empresa do registro (a API responde 409 com sem_xkeychat quando ele não está ativo)
                $url = trim((string) ($corpo['link'] ?? ''));
                $prefixo = base_url('orcamento/');
                $link = strpos($url, $prefixo) === 0 ? LinkPublico::decifrar(substr($url, strlen($prefixo)), null, LinkPublico::CONTEXTO_ORCAMENTO) : null;
                if (!$link || $link['cnpj'] !== empresa_cnpj()) {
                    return $this->response->setStatusCode(422)->setJSON(['message' => 'Link inválido. Gere o link de novo.']);
                }
                return $repassar('POST', "pedidos_venda/{$id}/link/whatsapp", [
                    'link' => $url,
                    'para' => mb_substr((string) ($corpo['para'] ?? ''), 0, 20),
                    'mensagem' => mb_substr((string) ($corpo['mensagem'] ?? ''), 0, 2000),
                ]);
            case 'gerar':
            case 'novo':
                [$status, $dados] = $this->gerarLink($curl, $id, $acao === 'novo');
                return $this->response->setStatusCode($status)->setJSON($dados);
            default:
                return $this->response->setStatusCode(422)->setJSON(['message' => 'Ação inválida.']);
        }
    }

    /** Link ativo (ou novo) do registro, já como endereço: [status, dados] (dados com url, mensagem e whatsapp_url). */
    private function gerarLink($curl, int $id, bool $novo): array
    {
        if (!LinkPublico::configurado() || strlen((string) getenv('LINK_PUBLICO_CHAVE_FRONT')) < 32) {
            return [503, ['message' => 'O link online ainda não está configurado nesta instalação (LINK_PUBLICO_CHAVE e LINK_PUBLICO_CHAVE_FRONT no .env do Maestria ERP e da API). Fale com o suporte.']];
        }
        $resposta = $curl->request('POST', "pedidos_venda/{$id}/link", ['http_errors' => false, 'timeout' => 60, 'json' => ['novo' => $novo]]);
        $dados = json_decode((string) $resposta->getBody(), true) ?: [];
        $status = $resposta->getStatusCode();
        if (!in_array($status, [200, 201], true) || empty($dados['link']['codigo'])) {
            return [$status >= 400 ? $status : 502, ['message' => $dados['message'] ?? 'Não foi possível gerar o link.'] + array_intersect_key($dados, ['erros' => 1])];
        }
        $codigo = LinkPublico::cifrar(empresa_cnpj(), (string) $dados['link']['codigo'], null, LinkPublico::CONTEXTO_ORCAMENTO);
        if ($codigo === null) {
            return [500, ['message' => 'Não foi possível montar o link (chave LINK_PUBLICO_CHAVE inválida).']];
        }
        $url = base_url('orcamento/' . $codigo);
        $modelo = (string) ($dados['mensagem'] ?? '');
        $mensagem = strpos($modelo, '{link}') === false ? trim($modelo . "\n" . $url) : str_replace('{link}', $url, $modelo);
        $whatsapp = (string) ($dados['cliente']['whatsapp'] ?? '');
        $resultado = [
            'url' => $url,
            'expira_em' => $dados['link']['expira_em'] ?? null,
            'novo' => !empty($dados['link']['novo']),
            'cliente' => $dados['cliente'] ?? [],
            'mensagem' => $mensagem,
            'mensagem_modelo' => $modelo,
            'xkeychat' => !empty($dados['xkeychat']),
            'whatsapp_url' => 'https://wa.me/' . $whatsapp . '?text=' . rawurlencode($mensagem),
        ];
        return [$status, $resultado];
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
