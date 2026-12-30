<?php

/*
 * Troca de empresa pelo cabeçalho, sem voltar ao login (app/Common.php inclui este arquivo).
 *
 * Vale para quem entrou pelo "Acesso restrito" (todas as empresas habilitadas no Maestria ERP) ou pela conta MaestriaTech com mais de
 * uma empresa vinculada. A cada troca o login é refeito por trás na empresa escolhida (Auth::mudarEmpresa), com as
 * mesmas conferências do login: usuário ativo na MaestriaTech, unidade, colaborador vinculado e, no cliente com servidor
 * próprio (url_node), a API dele. Por isso o e-mail e a senha ficam guardados enquanto a sessão durar: a senha cifrada
 * na sessão do servidor e a chave só num cookie do navegador (um sem o outro não abre a senha). Sair, a inatividade e
 * um login novo apagam os dois.
 * Quem entrou com usuário e senha da empresa não troca: aquela senha só vale para ela.
 */

/** Sessão: ['tipo' => 'restrito' | 'xkey', 'usuario', 'senha' (cifrada), 'empresas' => [[cnpj, nome, contador]] ou null (consultar)] */
const TROCA_SESSAO = 'troca_empresa';
const TROCA_COOKIE = 'saxweb_troca';

/** AES-256-GCM: devolve o texto cifrado (para a sessão) e grava a chave no cookie; $segundos = 0 vale até fechar o navegador */
function senha_cifrar(string $senha, string $cookie, int $segundos): ?string
{
    try {
        $chave = random_bytes(32);
        $iv = random_bytes(12);
        $tag = '';
        $cifrado = openssl_encrypt($senha, 'aes-256-gcm', $chave, OPENSSL_RAW_DATA, $iv, $tag);
    } catch (\Throwable $e) {
        log_message('error', 'Login: falha ao cifrar a senha: ' . $e->getMessage());
        return null;
    }
    if ($cifrado === false) {
        return null;
    }
    $valor = base64_encode($chave);
    setcookie($cookie, $valor, empresa_opcoes_cookie($segundos > 0 ? time() + $segundos : 0));
    $_COOKIE[$cookie] = $valor;
    return base64_encode($iv . $tag . $cifrado);
}

function senha_decifrar(string $guardada, string $cookie): ?string
{
    $chave = base64_decode((string) ($_COOKIE[$cookie] ?? ''), true);
    $dados = base64_decode($guardada, true);
    if ($chave === false || strlen($chave) !== 32 || $dados === false || strlen($dados) <= 28) {
        return null;
    }
    $senha = openssl_decrypt(substr($dados, 28), 'aes-256-gcm', $chave, OPENSSL_RAW_DATA, substr($dados, 0, 12), substr($dados, 12, 16));
    return $senha === false ? null : $senha;
}

function senha_esquecer(string $cookie): void
{
    if (isset($_COOKIE[$cookie])) {
        setcookie($cookie, '', empresa_opcoes_cookie(time() - 3600));
        unset($_COOKIE[$cookie]);
    }
}

/** Depois do login: guarda o que a troca precisa. Com uma empresa só não há o que trocar. */
function troca_empresa_guardar(string $tipo, string $usuario, string $senha, ?array $empresas): void
{
    troca_empresa_esquecer();
    if ($usuario === '' || $senha === '' || ($empresas !== null && count($empresas) < 2)) {
        return;
    }
    $cifrada = senha_cifrar($senha, TROCA_COOKIE, 0);
    if ($cifrada === null) {
        return;
    }
    session()->set(TROCA_SESSAO, [
        'tipo' => $tipo,
        'usuario' => $usuario,
        'senha' => $cifrada,
        'empresas' => $empresas === null ? null : troca_empresa_lista($empresas),
    ]);
}

function troca_empresa_esquecer(): void
{
    session()->remove(TROCA_SESSAO);
    senha_esquecer(TROCA_COOKIE);
}

/** Só o que o seletor mostra e em quais o acesso é de contador (Painel do escritório) */
function troca_empresa_lista(array $empresas): array
{
    return array_values(array_map(static fn (array $e): array => ['cnpj' => $e['cnpj'], 'nome' => $e['nome'], 'contador' => !empty($e['contador'])], $empresas));
}

/**
 * IP de quem está usando o Maestria ERP. Com um proxy na frente (o endereço da conexão é de rede interna), vale o último do
 * X-Forwarded-For, que é o acrescentado pelo proxy: os anteriores vêm do navegador e podem ser inventados.
 */
function ip_visitante($request): string
{
    $conexao = (string) $request->getServer('REMOTE_ADDR');
    if (filter_var($conexao, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false) {
        return $conexao;
    }
    $partes = explode(',', (string) $request->getServer('HTTP_X_FORWARDED_FOR'));
    $ultimo = trim((string) end($partes));
    return filter_var($ultimo, FILTER_VALIDATE_IP) !== false ? $ultimo : $conexao;
}

/** O usuário logado pode trocar de empresa pelo cabeçalho? Não durante o "Acessar como" outro colaborador. */
function troca_empresa_pode(): bool
{
    $troca = session()->get(TROCA_SESSAO);
    return multi_empresa() && session()->has('logged_in') && is_array($troca) && !empty($_COOKIE[TROCA_COOKIE])
        && empty(session()->get('user_data')['acessado_por']);
}
