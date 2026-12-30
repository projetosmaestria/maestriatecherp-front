<?php

/*
 * API central (na raiz) e API do cliente (em /cliente) de mentira, do teste tests/unit/AssistenteServidorProprioTest.php,
 * servidas pelo `php -S`. Guarda cada chamada em $API_FALSA_REGISTRO. O `state` do pedido escolhe a situação.
 */
$rota = (string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$corpo = json_decode((string) file_get_contents('php://input'), true) ?: [];
$situacao = (string) ($corpo['pedido']['state'] ?? '');
file_put_contents((string) getenv('API_FALSA_REGISTRO'), json_encode([
    'rota' => $rota, 'corpo' => $corpo, 'login' => $_SERVER['HTTP_X_ACCESS_TOKEN'] ?? '', 'aplicacao' => $_SERVER['HTTP_TOKEN_API_SAX'] ?? '',
]) . "\n", FILE_APPEND);

$retorno = 'https://claude.ai/api/mcp/auth_callback';
$respostas = [
    '/mcp/central/pedido' => $situacao === 'antiga' ? ['falha' => 'O servidor desta empresa precisa ser atualizado.'] : ($situacao === 'errado' ? ['recusa' => "{$retorno}?error=invalid_request"] : ['falha' => null]),
    '/mcp/central/retorno' => ['retorno' => $retorno . (empty($corpo['codigo']) ? '?error=access_denied' : '?code=' . $corpo['codigo'])],
    '/mcp/central/situacao' => ['endereco' => 'https://central.exemplo.com.br/mcp', 'falha' => null],
    '/cliente/assistentes/pedido' => ['assistente' => ['nome' => 'Claude', 'empresa' => 'Anthropic'], 'impedimento' => null, 'dias_sem_uso' => 30, 'dias_total' => 180],
    '/cliente/assistentes/autorizacao' => $situacao === 'sem-permissao' ? ['message' => 'Você não tem a permissão 1073.01'] : ['codigo' => 'codigo-do-cliente'],
    '/assistentes/pedido' => ['assistente' => ['nome' => 'Claude', 'empresa' => 'Anthropic'], 'impedimento' => null, 'dias_sem_uso' => 30, 'dias_total' => 180],
    '/assistentes/autorizacao' => ['retorno' => "{$retorno}?code=da-central"],
];
$chave = preg_replace('#^/cnpj/[A-Z0-9]{14}#', '', $rota);
http_response_code(!isset($respostas[$chave]) ? 404 : ($situacao === 'sem-permissao' && $chave === '/cliente/assistentes/autorizacao' ? 403 : 200));
header('Content-Type: application/json');
echo json_encode($respostas[$chave] ?? ['message' => 'Não existe']);
