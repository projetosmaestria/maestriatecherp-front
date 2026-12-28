<?php

/*
 * API de mentira do teste da troca de empresa (tests/unit/TrocaEmpresaLoginTest.php), servida pelo `php -S`.
 * Guarda cada chamada em $API_FALSA_REGISTRO (uma linha JSON) e responde como a API:
 *   - CNPJ 11111111000111 e 22222222000122: entram; 33333333000133: o banco não responde (503);
 *   - CNPJ 44444444000144: entra, mas a API é anterior e não tem o registro de acesso (404).
 */
$caminho = (string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$corpo = json_decode((string) file_get_contents('php://input'), true) ?: [];
$cnpj = preg_match('#^/cnpj/([A-Z0-9]{14})(/.*)$#', $caminho, $m) ? $m[1] : (string) ($corpo['cnpj'] ?? '');
$rota = $m[2] ?? $caminho;
unset($corpo['senha']);
file_put_contents((string) getenv('API_FALSA_REGISTRO'), json_encode([
    'metodo' => $_SERVER['REQUEST_METHOD'], 'rota' => $rota, 'cnpj' => $cnpj, 'corpo' => $corpo,
    'token' => $_SERVER['HTTP_X_ACCESS_TOKEN'] ?? '', 'ip' => $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '',
]) . "\n", FILE_APPEND);

$responder = static function (int $status, $dados): void {
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode($dados);
};
$usuario = ['codigo' => 1, 'nome' => 'Usuário de teste', 'tipo' => 'V', 'cpf' => '', 'supervisor' => 'S', 'restrito' => true];

if ($rota === '/auth/empresa') {
    $cnpj === '33333333000133'
        ? $responder(503, ['message' => 'Não foi possível acessar o banco desta empresa.'])
        : $responder(200, ['cnpj' => $cnpj, 'nome' => "Empresa {$cnpj}"]);
} elseif ($rota === '/auth/registro_acesso') {
    $cnpj === '44444444000144' ? $responder(404, ['message' => 'Não existe']) : $responder(200, ['ok' => true]);
} elseif ($rota === '/auth' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $responder(200, ['auth' => true, 'token' => "token-{$cnpj}", 'usuario' => $usuario, 'empresa' => ['cnpj' => $cnpj, 'prefixo' => 'teste']]);
} else {
    $responder(200, []);
}
