<?php

namespace App\Controllers;

/**
 * Autorização do assistente de IA (Claude, ChatGPT) que quer consultar o Maestria ERP: o assistente abre
 * assistente/autorizar?client_id=...&redirect_uri=... no navegador do usuário, que entra com o login de sempre e escolhe
 * autorizar ou recusar. Quem confere o pedido, grava a conexão e monta o endereço de volta é a API (/assistentes/pedido e
 * /assistentes/autorizacao; docs/mcp/decisoes.md da API). As conexões ficam em Param\Assistentes.
 */
class Assistente extends BaseController
{
    /** Parâmetros que o assistente manda na URL. */
    private const PARAMETROS = ['client_id', 'redirect_uri', 'response_type', 'code_challenge', 'code_challenge_method', 'state', 'resource'];
    /** Pedidos abertos ao mesmo tempo (abas) guardados na sessão. */
    private const MAXIMO_PEDIDOS = 5;

    /** GET assistente/autorizar */
    public function autorizar()
    {
        if (!empty(empresa_atual()['api'])) {
            return $this->tela(['erro' => 'Os assistentes de IA ainda não estão disponíveis para empresas com servidor próprio.']);
        }
        $pedido = [];
        foreach (self::PARAMETROS as $nome) {
            $valor = $this->request->getGet($nome);
            $pedido[$nome] = is_string($valor) ? $valor : '';
        }
        [$status, $dados] = $this->api('assistentes/pedido', ['pedido' => $pedido]);
        if ($status !== 200) {
            return $this->tela(['erro' => $this->mensagem($status, $dados)]);
        }
        if (!empty($dados['recusa'])) {
            return $this->voltarAoAssistente($dados['recusa']);
        }

        // O pedido fica na sessão: o formulário leva só uma chave, que vale uma vez e só neste login
        $chave = bin2hex(random_bytes(16));
        $pedidos = array_slice((array) session()->get('assistente_pedidos'), -(self::MAXIMO_PEDIDOS - 1), null, true);
        session()->set('assistente_pedidos', $pedidos + [$chave => ['pedido' => $pedido, 'quem' => sessao_identidade()]]);
        return $this->tela(['chave' => $chave] + $dados);
    }

    /** POST assistente/responder: chave, autorizar (S ou N) */
    public function responder()
    {
        $chave = (string) $this->request->getPost('chave');
        $pedidos = (array) session()->get('assistente_pedidos');
        $guardado = $pedidos[$chave] ?? null;
        unset($pedidos[$chave]);
        session()->set('assistente_pedidos', $pedidos);
        if (!$guardado || $guardado['quem'] !== sessao_identidade()) {
            return $this->tela(['erro' => 'Este pedido já foi respondido ou venceu. Volte ao assistente e conecte de novo.']);
        }
        $autorizar = $this->request->getPost('autorizar') === 'S' ? 'S' : 'N';
        [$status, $dados] = $this->api('assistentes/autorizacao', ['pedido' => $guardado['pedido'], 'autorizar' => $autorizar]);
        if ($status !== 200 || empty($dados['retorno'])) {
            return $this->tela(['erro' => $this->mensagem($status, $dados)]);
        }
        return $this->voltarAoAssistente($dados['retorno']);
    }

    /** O endereço vem da API, que só aceita os do Claude e do ChatGPT. */
    private function voltarAoAssistente(string $endereco)
    {
        return $this->response->redirect($endereco, 'auto', 303)->setHeader('Cache-Control', 'no-store')->setHeader('Referrer-Policy', 'no-referrer');
    }

    /** @return array{0: int, 1: array} */
    private function api(string $rota, array $corpo): array
    {
        helper('Curl');
        try {
            $opcoes = curl_opts();
            // IP de quem autoriza, para o registro da conexão e o log de alterações
            $opcoes['headers']['X-Forwarded-For'] = $this->request->getIPAddress();
            $resposta = \Config\Services::curlrequest($opcoes, null, null, false)->request('POST', $rota, ['http_errors' => false, 'timeout' => 30, 'json' => $corpo]);
            return [$resposta->getStatusCode(), (array) json_decode((string) $resposta->getBody(), true)];
        } catch (\Throwable $e) {
            log_message('error', 'Autorização do assistente de IA: ' . $e->getMessage());
            return [0, []];
        }
    }

    private function mensagem(int $status, array $dados): string
    {
        if ($status === 401) {
            return 'A sua sessão expirou. Entre de novo no Maestria ERP, volte ao assistente e conecte outra vez.';
        }
        $conhecido = in_array($status, [403, 409, 422], true) && !empty($dados['message']);
        return $conhecido ? strip_tags((string) $dados['message']) : 'Não foi possível conferir o pedido agora. Volte ao assistente e tente de novo.';
    }

    private function tela(array $dados)
    {
        // Ninguém pode mostrar esta página dentro de outra para o usuário autorizar sem perceber
        $this->response->setHeader('X-Frame-Options', 'DENY')->setHeader('Content-Security-Policy', "frame-ancestors 'none'")
            ->setHeader('Cache-Control', 'no-store')->setHeader('Referrer-Policy', 'no-referrer');
        $usuario = (array) session()->get('user_data');
        return view('assistente/autorizar', $dados + [
            'erro' => '', 'chave' => '', 'impedimento' => null, 'assistente' => null,
            'usuario' => (string) ($usuario['nome'] ?? $usuario['usuario'] ?? ''), 'empresa' => (string) (empresa_atual()['nome'] ?? ''),
        ]);
    }
}
