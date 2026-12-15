<?php

namespace App\Libraries;

use CodeIgniter\HTTP\Exceptions\HTTPException;
use Throwable;

/**
 * O servidor chamado (a API da empresa ou a MaestriaTech) está fora do ar ou sem acesso: a conexão falhou ou quem respondeu foi
 * o túnel/proxy no lugar dele (ngrok com o túnel desligado, ERR_NGROK_3200; 502/503/504 sem JSON).
 *
 * Herda de HTTPException para os `catch (HTTPException $e)` que já tratam a conexão recusada valerem também aqui. O que
 * não for tratado na tela vira a página (ou o JSON) de servidor fora do ar em App\Libraries\TratadorErros.
 */
class ServidorForaDoAr extends HTTPException
{
    public const MENSAGEM = 'O servidor da empresa está fora do ar ou sem acesso. Tente novamente em instantes ou entre em contato com o suporte.';

    public static function naResposta(string $url, int $status, string $detalhe): self
    {
        log_message('error', "Servidor fora do ar: {$url} respondeu {$status} ({$detalhe})");

        return new self(self::MENSAGEM, 503);
    }

    /**
     * A exceção é de servidor fora do ar: esta classe ou falha de conexão do cURL ("<número> : <erro>"). O erro 22 não
     * conta: é a API que respondeu com status de erro (403, 404, 422...).
     */
    public static function eh(Throwable $erro): bool
    {
        if ($erro instanceof self) {
            return true;
        }

        return $erro instanceof HTTPException
            && preg_match('/^(\d+) : /', $erro->getMessage(), $m) === 1
            && $m[1] !== '22';
    }
}
