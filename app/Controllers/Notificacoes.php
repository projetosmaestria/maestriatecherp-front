<?php

namespace App\Controllers;

use App\Libraries\ArquivosGerados;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Sino de notificações da barra superior (public/dist/js/helpers/notificacoes.js).
 * As notificações ficam na API (GET/PUT /notificacao, sempre do usuário do token); aqui ficam o download
 * dos arquivos gerados em segundo plano e a limpeza dos vencidos.
 */
class Notificacoes extends BaseController
{
    protected $curl;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function api(string $metodo, string $caminho, array $opcoes = [])
    {
        $resposta = $this->curl->request($metodo, $caminho, ['http_errors' => false] + $opcoes);
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
    }

    /** GET notificacoes — últimas notificações e quantidade não lida (o sino consulta a cada minuto). */
    public function listar()
    {
        // Arquivos vencidos (2 dias) saem aqui, no máximo uma vez por hora, sem depender de cron
        ArquivosGerados::limparVencidos(true);
        [$status, $dados] = $this->api('GET', 'notificacao', ['query' => ['limit' => 30]]);
        return $this->response->setStatusCode($status === 200 ? 200 : 502)->setJSON($dados ?? ['message' => 'Não foi possível consultar as notificações.']);
    }

    /** POST notificacoes/lida/{id} */
    public function lida($id)
    {
        [$status, $dados] = $this->api('PUT', 'notificacao/' . (int) $id . '/lida');
        return $this->response->setStatusCode($status)->setJSON($dados ?? []);
    }

    /** POST notificacoes/lidas */
    public function lidas()
    {
        [$status, $dados] = $this->api('PUT', 'notificacao/lidas');
        return $this->response->setStatusCode($status)->setJSON($dados ?? []);
    }

    /**
     * GET notificacoes/baixar/{id} — entrega o arquivo da notificação. Só funciona logado (filtro auth), na
     * empresa da sessão e para o dono da notificação: a API responde 404 para notificação de outro usuário.
     */
    public function baixar($id)
    {
        [$status, $n] = $this->api('GET', 'notificacao/' . (int) $id);
        if ($status !== 200 || empty($n->arquivo)) {
            throw PageNotFoundException::forPageNotFound('Arquivo não encontrado.');
        }
        $caminho = ArquivosGerados::caminho((string) $n->arquivo);
        if (!empty($n->expirado) || !$caminho) {
            return $this->response->setStatusCode(410)->setBody(view('errors/html/arquivo_expirado'));
        }
        $this->api('PUT', 'notificacao/' . (int) $id . '/lida');

        $nome = preg_replace('/[^\p{L}\p{N} ._-]/u', '', (string) ($n->nome_arquivo ?? '')) ?: $n->arquivo;
        $extensao = pathinfo($caminho, PATHINFO_EXTENSION);
        if (pathinfo($nome, PATHINFO_EXTENSION) !== $extensao) {
            $nome .= '.' . $extensao;
        }
        $tipos = ['pdf' => 'application/pdf', 'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'csv' => 'text/csv; charset=UTF-8'];
        return $this->response->download($caminho, null)->setFileName($nome)->setContentType($tipos[$extensao])
            ->setHeader('Cache-Control', 'private, no-store');
    }
}
