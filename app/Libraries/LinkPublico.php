<?php

namespace App\Libraries;

/**
 * Código opaco do link público da cotação de compra (página do fornecedor, sem login).
 *
 * O código leva o CNPJ da empresa compradora e o token do link (32 bytes aleatórios gerados pela API, que guarda só o
 * SHA-256), cifrados juntos com AES-256-GCM e a chave LINK_PUBLICO_CHAVE do .env deste front (32 bytes em base64;
 * gere com `openssl rand -base64 32`). Assim a URL não mostra CNPJ, número de cotação nem nada sequencial, e qualquer
 * alteração no código é recusada pela tag do GCM.
 *
 *   formato: base64url( versão (1 byte) | IV (12) | cifrado (14 do CNPJ + 32 do token) | tag (16) ) = 100 caracteres
 *   CNPJ "00000000000000" = instalação de banco único (MULTI_EMPRESA = N)
 *
 * Também gera o token do formulário da página (HMAC com uma chave derivada da mesma, ligado ao código e com validade),
 * exigido nas gravações junto com a origem conferida, para impedir envio a partir de outro site.
 *
 * Contexto: o mesmo formato serve à cotação (padrão, CONTEXTO_COTACAO), ao portal do cliente do projeto
 * (CONTEXTO_PORTAL, App\Controllers\PortalCliente), ao link de agendamento da Agenda (CONTEXTO_AGENDA,
 * App\Controllers\AgendaPublica) e ao orçamento online (CONTEXTO_ORCAMENTO, App\Controllers\OrcamentoCliente). Cada
 * contexto tem o seu AAD e a sua chave do formulário, então o código de um não abre o outro.
 * Testes: tests/unit/LinkPublicoTest.php.
 */
class LinkPublico
{
    private const VERSAO = "\x01";
    public const CONTEXTO_COTACAO = 'cotacao';
    public const CONTEXTO_PORTAL = 'portal';
    public const CONTEXTO_AGENDA = 'agenda';
    public const CONTEXTO_ORCAMENTO = 'orcamento';
    private const AAD = [
        self::CONTEXTO_COTACAO => 'saxweb-cotacao-v1', self::CONTEXTO_PORTAL => 'saxweb-portal-v1', self::CONTEXTO_AGENDA => 'saxweb-agenda-v1',
        self::CONTEXTO_ORCAMENTO => 'saxweb-orcamento-v1',
    ];
    private const INFO_FORMULARIO = [
        self::CONTEXTO_COTACAO => 'saxweb-cotacao-formulario', self::CONTEXTO_PORTAL => 'saxweb-portal-formulario',
        self::CONTEXTO_AGENDA => 'saxweb-agenda-formulario', self::CONTEXTO_ORCAMENTO => 'saxweb-orcamento-formulario',
    ];
    private const CNPJ_VAZIO = '00000000000000';
    public const TAMANHO_CODIGO = 100;
    /** Validade do token do formulário (segundos) */
    public const VALIDADE_FORMULARIO = 12 * 3600;

    /** Chave do .env (32 bytes) ou null se não configurada. */
    public static function chave(?string $valor = null): ?string
    {
        $bruto = trim((string) ($valor ?? getenv('LINK_PUBLICO_CHAVE')));
        if ($bruto === '') {
            return null;
        }
        $chave = base64_decode($bruto, true);
        return $chave !== false && strlen($chave) === 32 ? $chave : null;
    }

    public static function configurado(): bool
    {
        return self::chave() !== null;
    }

    public static function base64url(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }

    public static function deBase64url(string $texto): ?string
    {
        if (!preg_match('/^[A-Za-z0-9_-]*$/', $texto)) {
            return null;
        }
        $bytes = base64_decode(strtr($texto, '-_', '+/') . str_repeat('=', (4 - strlen($texto) % 4) % 4), true);
        return $bytes === false ? null : $bytes;
    }

    /**
     * Cifra CNPJ + token. $cnpj vazio = banco único; $token = 43 caracteres base64url (32 bytes).
     * Devolve o código (100 caracteres) ou null se a chave ou o token forem inválidos.
     */
    public static function cifrar(string $cnpj, string $token, ?string $chave = null, string $contexto = self::CONTEXTO_COTACAO): ?string
    {
        $chave = $chave ?? self::chave();
        $aad = self::AAD[$contexto] ?? null;
        $cnpj = preg_replace('/[^A-Z0-9]/', '', strtoupper($cnpj));
        $cnpj = $cnpj === '' ? self::CNPJ_VAZIO : $cnpj;
        $bytesToken = preg_match('/^[A-Za-z0-9_-]{43}$/', $token) ? self::deBase64url($token) : null;
        if ($aad === null || $chave === null || strlen($chave) !== 32 || strlen($cnpj) !== 14 || $bytesToken === null || strlen($bytesToken) !== 32) {
            return null;
        }
        $iv = random_bytes(12);
        $tag = '';
        $cifrado = openssl_encrypt($cnpj . $bytesToken, 'aes-256-gcm', $chave, OPENSSL_RAW_DATA, $iv, $tag, $aad, 16);
        if ($cifrado === false) {
            return null;
        }
        return self::base64url(self::VERSAO . $iv . $cifrado . $tag);
    }

    /**
     * Decifra o código: ['cnpj' => '' (banco único) ou 14 caracteres, 'token' => 43 caracteres] ou null se o código
     * estiver alterado, for de outra chave ou não tiver o formato.
     */
    public static function decifrar(string $codigo, ?string $chave = null, string $contexto = self::CONTEXTO_COTACAO): ?array
    {
        $chave = $chave ?? self::chave();
        $aad = self::AAD[$contexto] ?? null;
        if ($aad === null || $chave === null || strlen($codigo) !== self::TAMANHO_CODIGO || !preg_match('/^[A-Za-z0-9_-]+$/', $codigo)) {
            return null;
        }
        $bytes = self::deBase64url($codigo);
        if ($bytes === null || strlen($bytes) !== 1 + 12 + 46 + 16 || $bytes[0] !== self::VERSAO) {
            return null;
        }
        $iv = substr($bytes, 1, 12);
        $cifrado = substr($bytes, 13, 46);
        $tag = substr($bytes, 59, 16);
        $claro = openssl_decrypt($cifrado, 'aes-256-gcm', $chave, OPENSSL_RAW_DATA, $iv, $tag, $aad);
        if ($claro === false || strlen($claro) !== 46) {
            return null;
        }
        $cnpj = substr($claro, 0, 14);
        if (!preg_match('/^[A-Z0-9]{14}$/', $cnpj)) {
            return null;
        }
        return [
            'cnpj'  => $cnpj === self::CNPJ_VAZIO ? '' : $cnpj,
            'token' => self::base64url(substr($claro, 14, 32)),
        ];
    }

    private static function chaveFormulario(string $chave, string $contexto = self::CONTEXTO_COTACAO): string
    {
        return hash_hkdf('sha256', $chave, 32, self::INFO_FORMULARIO[$contexto] ?? 'saxweb-' . $contexto . '-formulario');
    }

    /** Token do formulário ligado ao código do link (emitido ao abrir a página). */
    public static function tokenFormulario(string $codigo, ?int $agora = null, ?string $chave = null, string $contexto = self::CONTEXTO_COTACAO): ?string
    {
        $chave = $chave ?? self::chave();
        if ($chave === null) {
            return null;
        }
        $emitido = $agora ?? time();
        $mac = hash_hmac('sha256', 'form|' . hash('sha256', $codigo) . '|' . $emitido, self::chaveFormulario($chave, $contexto), true);
        return self::base64url(pack('J', $emitido) . $mac);
    }

    /** Confere o token do formulário: mesmo código, dentro da validade, sem alteração. */
    public static function conferirTokenFormulario(string $token, string $codigo, ?int $agora = null, ?string $chave = null, string $contexto = self::CONTEXTO_COTACAO): bool
    {
        $chave = $chave ?? self::chave();
        $bytes = strlen($token) <= 60 ? self::deBase64url($token) : null;
        if ($chave === null || $bytes === null || strlen($bytes) !== 40) {
            return false;
        }
        $emitido = unpack('J', substr($bytes, 0, 8))[1];
        $agora = $agora ?? time();
        if ($emitido > $agora + 60 || $agora - $emitido > self::VALIDADE_FORMULARIO) {
            return false;
        }
        $esperado = hash_hmac('sha256', 'form|' . hash('sha256', $codigo) . '|' . $emitido, self::chaveFormulario($chave, $contexto), true);
        return hash_equals($esperado, substr($bytes, 8));
    }
}
