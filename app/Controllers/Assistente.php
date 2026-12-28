<?php

namespace App\Controllers;

/**
 * Autorização do assistente de IA (Claude, ChatGPT) que quer consultar o Maestria ERP: o assistente abre
 * assistente/autorizar?client_id=...&redirect_uri=... no navegador do usuário, que entra com o login de sempre e escolhe
 * autorizar ou recusar. Quem confere o pedido, grava a conexão e monta o endereço de volta é a API (/assistentes/pedido e
 * /assistentes/autorizacao; docs/mcp/decisoes.md da API). As conexões ficam em Param\Assistentes.
 *
 * Empresa com servidor próprio: o assistente conecta na API central (API_URL), que confere o pedido e monta o endereço de
 * volta (mcp/central/*); a API do cliente confere o usuário e grava a conexão no banco dela.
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
        $pedido = [];
        foreach (self::PARAMETROS as $nome) {
            $valor = $this->request->getGet($nome);
            $pedido[$nome] = is_string($valor) ? $valor : '';
        }
        if ($this->servidorProprio()) {
            [$status, $dados] = $this->central('pedido', ['pedido' => $pedido, 'cnpj' => empresa_cnpj()]);
            $erro = $status !== 200 ? $this->mensagem($status, $dados) : (string) ($dados['erro'] ?? $dados['falha'] ?? '');
            if ($erro !== '') {
                return $this->tela(['erro' => $erro]);
            }
            if (!empty($dados['recusa'])) {
                return $this->voltarAoAssistente($dados['recusa']);
            }
        }
        [$status, $dados] = $this->api('assistentes/pedido', ['pedido' => $pedido] + $this->daCentral());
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
        if ($this->servidorProprio()) {
            $codigo = null;
            if ($autorizar === 'S') {
                [$status, $dados] = $this->api('assistentes/autorizacao', ['pedido' => $guardado['pedido'], 'autorizar' => 'S'] + $this->daCentral());
                if ($status !== 200 || empty($dados['codigo'])) {
                    return $this->tela(['erro' => $this->mensagem($status, $dados)]);
                }
                $codigo = $dados['codigo'];
            }
            [$status, $dados] = $this->central('retorno', ['pedido' => $guardado['pedido'], 'codigo' => $codigo]);
        } else {
            [$status, $dados] = $this->api('assistentes/autorizacao', ['pedido' => $guardado['pedido'], 'autorizar' => $autorizar]);
        }
        if ($status !== 200 || empty($dados['retorno'])) {
            return $this->tela(['erro' => $this->mensagem($status, $dados)]);
        }
        return $this->voltarAoAssistente($dados['retorno']);
    }

    /**
     * GET assistente/endereco: { proprio, endereco, falha } para as telas de configuração. Só a empresa com servidor próprio
     * precisa: o endereço para colar no assistente é o da API central, e falha diz se o servidor dela atende.
     */
    public function endereco()
    {
        if (!$this->servidorProprio()) {
            return $this->response->setJSON(['proprio' => false, 'endereco' => null, 'falha' => null]);
        }
        [$status, $dados] = $this->central('situacao', ['cnpj' => empresa_cnpj()]);
        return $this->response->setHeader('Cache-Control', 'no-store')->setJSON([
            'proprio' => true,
            'endereco' => $status === 200 ? ($dados['endereco'] ?? null) : null,
            'falha' => $status === 200 ? ($dados['falha'] ?? null) : 'Os assistentes de IA não estão disponíveis agora. Tente de novo ou fale com o suporte da MaestriaTech.',
        ]);
    }

    private function servidorProprio(): bool
    {
        return !empty(empresa_atual()['api']);
    }

    /** Diz à API do cliente que o pedido já foi conferido pela central, e qual é a empresa. */
    private function daCentral(): array
    {
        return $this->servidorProprio() ? ['central' => true, 'cnpj' => empresa_cnpj()] : [];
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
        return $this->enviar(curl_opts(), $rota, $corpo);
    }

    /** API central, mesmo na empresa com servidor próprio. Vai só o pedido: nem o login nem o token da empresa. */
    private function central(string $rota, array $corpo): array
    {
        $base = rtrim((string) getenv('API_URL'), '/') . '/';
        return $this->enviar(['baseURI' => $base, 'verify' => false, 'headers' => ['Accept' => 'application/json']], 'mcp/central/' . $rota, $corpo);
    }

    private function enviar(array $opcoes, string $rota, array $corpo): array
    {
        try {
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
