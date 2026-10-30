<?php

/*
 * Empresa (cliente) do SAX Web: uma só instalação atende várias empresas (padrão).
 *
 * O login começa pelo CNPJ: a API localiza o banco da empresa e o CNPJ fica guardado neste navegador
 * (cookie saxweb_empresa) para o próximo login, com a opção "Trocar empresa". Depois do login a empresa
 * fica na sessão (cnpj, nome e prefixo do banco) e vai em toda chamada à API:
 *   - na URL: API_URL/cnpj/<cnpj>/rota (vale também para imagens e links da API no navegador);
 *   - no header x-empresa (curl_opts() em Curl_helper.php).
 * Cliente com servidor próprio (url_node na Xkey, temporário até migrar): a API e o token-api-sax dele vêm
 * da consulta do CNPJ, e todas as chamadas vão para a API dele, sem o /cnpj/<cnpj>.
 * Com MULTI_EMPRESA = N (banco único, legado) tudo funciona como numa instalação por cliente.
 */

const EMPRESA_COOKIE = 'saxweb_empresa';

function multi_empresa(): bool
{
    return getenv('MULTI_EMPRESA') !== 'N';
}

// CNPJ só com letras e números (aceita o CNPJ alfanumérico)
function empresa_normalizar_cnpj($cnpj): string
{
    return preg_replace('/[^A-Z0-9]/', '', strtoupper((string) $cnpj));
}

function empresa_formatar_cnpj(string $cnpj): string
{
    $cnpj = empresa_normalizar_cnpj($cnpj);
    if (strlen($cnpj) !== 14) {
        return $cnpj;
    }
    return substr($cnpj, 0, 2) . '.' . substr($cnpj, 2, 3) . '.' . substr($cnpj, 5, 3) . '/' . substr($cnpj, 8, 4) . '-' . substr($cnpj, 12, 2);
}

/**
 * Empresa guardada neste navegador no último login: ['cnpj', 'nome', 'api', 'token'] ou null
 * ('api' e 'token' só para cliente com servidor próprio)
 */
function empresa_salva(): ?array
{
    $dados = json_decode($_COOKIE[EMPRESA_COOKIE] ?? '', true);
    if (!is_array($dados) || !preg_match('/^[A-Z0-9]{14}$/', $dados['cnpj'] ?? '')) {
        return null;
    }
    $api = (string) ($dados['api'] ?? '');
    return [
        'cnpj' => $dados['cnpj'],
        'nome' => (string) ($dados['nome'] ?? ''),
        'api' => preg_match('#^https?://#i', $api) ? rtrim($api, '/') : '',
        'token' => (string) ($dados['token'] ?? ''),
    ];
}

function salvar_empresa(string $cnpj, string $nome, string $api = '', string $token = ''): void
{
    $valor = json_encode(['cnpj' => empresa_normalizar_cnpj($cnpj), 'nome' => $nome, 'api' => $api, 'token' => $token]);
    setcookie(EMPRESA_COOKIE, $valor, empresa_opcoes_cookie(time() + 365 * 24 * 3600));
    $_COOKIE[EMPRESA_COOKIE] = $valor;
}

function esquecer_empresa(): void
{
    setcookie(EMPRESA_COOKIE, '', empresa_opcoes_cookie(time() - 3600));
    unset($_COOKIE[EMPRESA_COOKIE]);
}

function empresa_opcoes_cookie(int $expira): array
{
    $request = service('request');
    return [
        'expires'  => $expira,
        'path'     => '/',
        'secure'   => method_exists($request, 'isSecure') && $request->isSecure(),
        'httponly' => true,
        'samesite' => 'Lax',
    ];
}

/** Empresa da sessão (depois do login) ou, na tela de login, a guardada no navegador */
function empresa_atual(): ?array
{
    $empresa = session()->get('empresa');
    return !empty($empresa['cnpj']) ? $empresa : empresa_salva();
}

function empresa_cnpj(): string
{
    if (!multi_empresa()) {
        return '';
    }
    $empresa = empresa_atual();
    return $empresa['cnpj'] ?? '';
}

/**
 * URL da API com a empresa: api_url_empresa() para o servidor (API_URL) e api_url_empresa(true)
 * para o navegador (API_URL_PUBLICA, quando o endereço visto pelo navegador é outro).
 * Cliente com servidor próprio: a URL da API dele (url_node), igual para o servidor e o navegador.
 */
function api_url_empresa(bool $navegador = false): string
{
    $empresa = multi_empresa() ? empresa_atual() : null;
    if (!empty($empresa['api'])) {
        return $empresa['api'];
    }
    $base = $navegador ? (getenv('API_URL_PUBLICA') ?: getenv('API_URL')) : getenv('API_URL');
    $base = rtrim((string) $base, '/');
    $cnpj = empresa_cnpj();
    return $cnpj !== '' ? $base . '/cnpj/' . $cnpj : $base;
}

/**
 * token-api-sax enviado à API. Com várias empresas não vai nenhum: o token fica no banco de cada cliente
 * e o JWT do login já identifica a empresa (um token de um cliente seria recusado nas outras).
 * Cliente com servidor próprio: o token dele, que a API própria exige (como no api_config.js de antes).
 */
function api_token(): string
{
    if (!multi_empresa()) {
        return (string) getenv('API_TOKEN');
    }
    $empresa = empresa_atual();
    return !empty($empresa['api']) ? (string) ($empresa['token'] ?? '') : '';
}

/**
 * Recurso feito para uma empresa específica (lista em app/Config/Empresas.php).
 * Com várias empresas vale o prefixo do banco da empresa logada; senão, SCHEMA do .env.
 */
function empresa_recurso(string $recurso): bool
{
    $prefixos = config('Empresas')->recursos[$recurso] ?? [];
    if (multi_empresa()) {
        $empresa = session()->get('empresa');
        return in_array($empresa['prefixo'] ?? '', $prefixos, true);
    }
    return in_array((string) getenv('SCHEMA'), $prefixos, true);
}

/** Subpasta da empresa para arquivos gravados pelo front (ex.: writable/uploads/<prefixo>/) */
function empresa_pasta(): string
{
    if (!multi_empresa()) {
        return '';
    }
    $prefixo = preg_replace('/[^A-Za-z0-9_]/', '', (string) (session()->get('empresa')['prefixo'] ?? ''));
    return $prefixo !== '' ? $prefixo . '/' : 'sem_empresa/';
}
