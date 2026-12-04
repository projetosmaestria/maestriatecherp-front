<?php

/*
 * Empresa (cliente) do Maestria ERP: uma só instalação atende várias empresas (padrão).
 *
 * O login começa pelo CNPJ: a API localiza o banco da empresa e o CNPJ fica guardado neste navegador
 * (cookie saxweb_empresa) para o próximo login, com a opção "Trocar empresa". Depois do login a empresa
 * fica na sessão (cnpj, nome e prefixo do banco) e vai em toda chamada à API:
 *   - na URL: API_URL/cnpj/<cnpj>/rota (vale também para imagens e links da API no navegador);
 *   - no header x-empresa (curl_opts() em Curl_helper.php).
 * Cliente com servidor próprio (url_node na MaestriaTech, temporário até migrar): a API e o token-api-sax dele vêm
 * da consulta do CNPJ, e todas as chamadas vão para a API dele, com o header x-empresa. O /cnpj/<cnpj> só vai
 * quando a API dele atende várias empresas (o login devolveu a empresa: 'api_cnpj' na sessão); a API antiga,
 * de banco único, não entende o /cnpj/.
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

/**
 * Consulta o CNPJ na API padrão (API_URL, POST auth/empresa): [dados, null] ou [null, mensagem para o usuário].
 * Cliente com servidor próprio (url_node) vem com 'api' e 'token' da API dele.
 * $cache = true aceita os dados guardados pela API (até 10 min, conferência periódica da sessão);
 * o login consulta a MaestriaTech na hora.
 */
function empresa_consultar(string $cnpj, bool $cache = false): array
{
    try {
        // Sempre a API padrão, sem o /cnpj/ nem a API própria de um cliente (instância nova do CURLRequest)
        $client = \Config\Services::curlrequest([
            'baseURI' => rtrim((string) getenv('API_URL'), '/') . '/',
            'timeout' => 15,
            'connect_timeout' => 5,
            'verify' => false,
        ], null, null, false);
        $response = $client->request('POST', 'auth/empresa', [
            'json' => ['cnpj' => $cnpj, 'cache' => $cache],
            'headers' => ['Accept' => 'application/json'],
            'http_errors' => false, // 404/422 trazem a mensagem para o usuário
        ]);
        $body = json_decode($response->getBody());

        if ($response->getStatusCode() !== 200 || empty($body->cnpj)) {
            return [null, $body->message ?? 'Não foi possível consultar a empresa. Tente novamente ou entre em contato com o suporte.'];
        }
        return [$body, null];
    } catch (\Exception $e) {
        log_message('error', 'Erro ao consultar a empresa na API: ' . $e->getMessage());
        return [null, 'Não foi possível conectar ao servidor. Por favor, entre em contato com o suporte técnico.'];
    }
}

/**
 * "Acesso restrito" sem CNPJ: confere o e-mail e a senha na MaestriaTech pela API padrão (API_URL, POST auth/restrito)
 * e devolve [lista, null] com as empresas habilitadas no Maestria ERP ([cnpj, nome, servidor_proprio], ordenadas
 * pelo nome) ou [null, mensagem para o usuário].
 */
function empresa_listar_restrito(string $email, string $senha): array
{
    try {
        $client = \Config\Services::curlrequest([
            'baseURI' => rtrim((string) getenv('API_URL'), '/') . '/',
            'timeout' => 20,
            'connect_timeout' => 5,
            'verify' => false,
        ], null, null, false);
        $response = $client->request('POST', 'auth/restrito', [
            'json' => ['usuario' => $email, 'senha' => $senha],
            'headers' => ['Accept' => 'application/json'],
            'http_errors' => false, // 401/429/503 trazem a mensagem para o usuário
        ]);
        $body = json_decode((string) $response->getBody(), true);

        if ($response->getStatusCode() !== 200 || empty($body['auth']) || !isset($body['empresas']) || !is_array($body['empresas'])) {
            return [null, $body['mensagem'] ?? $body['message'] ?? 'Não foi possível conferir o acesso. Tente novamente ou entre em contato com o suporte.'];
        }
        $lista = [];
        foreach ($body['empresas'] as $empresa) {
            $cnpj = empresa_normalizar_cnpj((string) ($empresa['cnpj'] ?? ''));
            if (strlen($cnpj) !== 14) {
                continue;
            }
            $lista[] = [
                'cnpj' => $cnpj,
                'nome' => trim((string) ($empresa['nome'] ?? '')) ?: empresa_formatar_cnpj($cnpj),
                'servidor_proprio' => !empty($empresa['servidor_proprio']),
            ];
        }
        return [$lista, null];
    } catch (\Exception $e) {
        log_message('error', 'Erro ao conferir o acesso restrito na API: ' . $e->getMessage());
        return [null, 'Não foi possível conectar ao servidor. Por favor, entre em contato com o suporte técnico.'];
    }
}

/*
 * Login pela conta MaestriaTech (primeiro passo do login com várias empresas): POST auth/xkey e auth/xkey/empresa na API
 * central (API_URL), sem empresa. Devolve [corpo (objeto da API) ou null, mensagem de erro ou null]. O corpo traz
 * auth (entrou: token, usuario, empresa), escolher (chave e empresas) ou sem_vinculo (mostra o login por usuário e senha).
 */
function empresa_login_xkey(string $rota, array $dados): array
{
    try {
        $client = \Config\Services::curlrequest([
            'baseURI' => rtrim((string) getenv('API_URL'), '/') . '/',
            'timeout' => 30,
            'connect_timeout' => 5,
            'verify' => false,
        ], null, null, false);
        $response = $client->request('POST', $rota, [
            'json' => $dados,
            'headers' => ['Accept' => 'application/json'],
            'http_errors' => false, // 401/403/429/503 trazem a mensagem para o usuário
        ]);
        $body = json_decode((string) $response->getBody());
        if (!is_object($body)) {
            return [null, 'Não foi possível conferir o acesso. Tente novamente ou entre em contato com o suporte.'];
        }
        if (empty($body->auth) && empty($body->escolher) && empty($body->sem_vinculo)) {
            return [null, $body->mensagem ?? $body->message ?? 'Não foi possível conferir o acesso. Tente novamente.'];
        }
        return [$body, null];
    } catch (\Exception $e) {
        log_message('error', 'Erro no login pela conta MaestriaTech na API: ' . $e->getMessage());
        return [null, 'Não foi possível conectar ao servidor. Por favor, entre em contato com o suporte técnico.'];
    }
}

/**
 * Jeito de entrar: a tela sempre começa pela conta MaestriaTech; 'usuario' (CNPJ, usuário e senha) só depois do clique em
 * "Acesso por usuário e senha", e vale só durante aquele login (sessão; o logout volta para a conta MaestriaTech).
 */
const LOGIN_MODO_SESSAO = 'modo_login';
/** Cookie de 180 dias que guardava o jeito de entrar no navegador (antigo): é apagado de quem ainda o tiver */
const LOGIN_MODO_COOKIE = 'saxweb_modo_login';

function login_modo(): string
{
    login_apagar_cookie_modo();
    return session()->get(LOGIN_MODO_SESSAO) === 'usuario' ? 'usuario' : 'xkey';
}

function login_definir_modo(string $modo): void
{
    login_apagar_cookie_modo();
    if ($modo === 'usuario') {
        session()->set(LOGIN_MODO_SESSAO, 'usuario');
        return;
    }
    session()->remove(LOGIN_MODO_SESSAO);
}

function login_apagar_cookie_modo(): void
{
    if (isset($_COOKIE[LOGIN_MODO_COOKIE])) {
        setcookie(LOGIN_MODO_COOKIE, '', empresa_opcoes_cookie(time() - 3600));
        unset($_COOKIE[LOGIN_MODO_COOKIE]);
    }
}

/** Recuperação da senha da conta MaestriaTech (saxwebv2) */
function login_xkey_recuperar_url(): string
{
    return (string) (getenv('XKEY_RECUPERAR_SENHA_URL') ?: 'https://app.xkeysti.com.br/v2/auth/forgot_password');
}

/** Intervalo da conferência do servidor da empresa durante a sessão (segundos) */
const EMPRESA_CONFERIR_SEG = 300;

/**
 * Confere, no máximo a cada EMPRESA_CONFERIR_SEG, se a API e o token da empresa logada continuam os mesmos
 * (ex.: url_node incluído, alterado ou retirado na MaestriaTech). Se mudaram, atualiza o cookie da empresa e devolve
 * true: a sessão precisa entrar de novo (o JWT é da API antiga), só com usuário e senha, sem refazer o CNPJ.
 * Sessão de antes desta conferência (sem conferida_em) é conferida no primeiro acesso.
 * API padrão fora do ar não derruba ninguém: confere de novo no próximo intervalo.
 */
function empresa_conferir_sessao(): bool
{
    $empresa = session()->get('empresa');
    if (!multi_empresa() || empty($empresa['cnpj'])) {
        return false;
    }
    if (time() - (int) ($empresa['conferida_em'] ?? 0) < EMPRESA_CONFERIR_SEG) {
        return false;
    }
    $empresa['conferida_em'] = time();
    session()->set('empresa', $empresa);

    [$dados] = empresa_consultar($empresa['cnpj'], true);
    if (!$dados) {
        return false;
    }
    $api = (string) ($dados->api ?? '');
    $api = preg_match('#^https?://#i', $api) ? rtrim($api, '/') : '';
    $token = $api !== '' ? (string) ($dados->token ?? '') : '';
    if ($api === (string) ($empresa['api'] ?? '') && $token === (string) ($empresa['token'] ?? '')) {
        return false;
    }
    log_message('info', 'Servidor da empresa ' . $empresa['cnpj'] . ' mudou: de "' . ($empresa['api'] ?? '') . '" para "' . $api . '". Sessão encerrada para novo login.');
    salvar_empresa($empresa['cnpj'], (string) ($dados->nome ?? $empresa['nome'] ?? ''), $api, $token);
    return true;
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
 * Cliente com servidor próprio: a URL da API dele (url_node), igual para o servidor e o navegador, com o
 * /cnpj/<cnpj> quando ela atende várias empresas (fotos e links abertos no navegador não levam o x-empresa).
 */
function api_url_empresa(bool $navegador = false): string
{
    $empresa = multi_empresa() ? empresa_atual() : null;
    if (!empty($empresa['api'])) {
        return !empty($empresa['api_cnpj']) ? $empresa['api'] . '/cnpj/' . $empresa['cnpj'] : $empresa['api'];
    }
    $base = $navegador ? (getenv('API_URL_PUBLICA') ?: getenv('API_URL')) : getenv('API_URL');
    $base = rtrim((string) $base, '/');
    if ($navegador && !getenv('API_URL_PUBLICA')) {
        $base = api_url_rede_local($base);
    }
    $cnpj = empresa_cnpj();
    return $cnpj !== '' ? $base . '/cnpj/' . $cnpj : $base;
}

/**
 * Em desenvolvimento, se API_URL aponta para localhost/127.0.0.1 e o navegador acessou o front
 * por um IP da rede local (ex.: 192.168.x.x), troca o host da API para o mesmo IP da requisição.
 */
function api_url_rede_local(string $base, ?string $httpHost = null): string
{
    if ($base === '') {
        return $base;
    }
    if ($httpHost === null) {
        if (php_sapi_name() === 'cli' || empty($_SERVER['HTTP_HOST'])) {
            return $base;
        }
        $httpHost = (string) $_SERVER['HTTP_HOST'];
    }
    $reqHost = \Config\App::nomeHost($httpHost);
    if ($reqHost === '' || $reqHost === 'localhost' || $reqHost === '127.0.0.1' || !\Config\App::ehHostLocal($reqHost)) {
        return $base;
    }
    $partes = parse_url($base);
    $apiHost = strtolower((string) ($partes['host'] ?? ''));
    if ($apiHost !== 'localhost' && $apiHost !== '127.0.0.1') {
        return $base;
    }
    $esquema = $partes['scheme'] ?? 'http';
    $porta = isset($partes['port']) ? ':' . $partes['port'] : '';
    $caminho = $partes['path'] ?? '';
    return $esquema . '://' . $reqHost . $porta . $caminho;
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
