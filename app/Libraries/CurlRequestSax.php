<?php

namespace App\Libraries;

use CodeIgniter\HTTP\CURLRequest;
use CodeIgniter\HTTP\Exceptions\HTTPException;

/**
 * Cliente HTTP de todas as chamadas do front (Services::curlrequest): igual ao do CodeIgniter, mas a resposta que não
 * veio do servidor chamado lança ServidorForaDoAr, como já acontece quando a conexão é recusada. Sem isso, a página do
 * ngrok com o túnel desligado (404 em HTML) chegava às telas como resposta da API e virava "Login inválido",
 * "não encontrado" ou erro genérico.
 *
 * Com http_errors ligado (padrão), o cURL falharia no status >= 400 (CURLOPT_FAILONERROR, erro 22) sem deixar ler os
 * cabeçalhos: a resposta é pedida inteira, conferida e, se for da API, o mesmo erro 22 é lançado, como antes.
 */
class CurlRequestSax extends CURLRequest
{
    private const STATUS_PROXY = [502, 503, 504];

    public function send(string $method, string $url)
    {
        $tinha = array_key_exists('http_errors', $this->config);
        $falharNoErro = $tinha ? (bool) $this->config['http_errors'] : true;
        $original = $tinha ? $this->config['http_errors'] : null;
        $this->config['http_errors'] = false;
        try {
            $resposta = parent::send($method, $url);
        } finally {
            if ($tinha) {
                $this->config['http_errors'] = $original;
            } else {
                unset($this->config['http_errors']);
            }
        }

        $status = $resposta->getStatusCode();
        $ngrok  = $resposta->getHeaderLine('Ngrok-Error-Code');
        if ($ngrok !== '') {
            throw ServidorForaDoAr::naResposta($url, $status, "ngrok {$ngrok}");
        }
        if (in_array($status, self::STATUS_PROXY, true) && stripos($resposta->getHeaderLine('Content-Type'), 'json') === false) {
            throw ServidorForaDoAr::naResposta($url, $status, 'resposta sem JSON');
        }
        if ($falharNoErro && $status >= 400) {
            throw HTTPException::forCurlError('22', "The requested URL returned error: {$status}");
        }

        return $resposta;
    }
}
