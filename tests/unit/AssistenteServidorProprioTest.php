<?php

use App\Controllers\Assistente;
use CodeIgniter\Test\CIUnitTestCase;

/**
 * Autorização do assistente de IA (App\Controllers\Assistente) na empresa com servidor próprio: o pedido e a volta são da
 * API central; o usuário e a conexão, da API do cliente. As duas são de mentira (tests/_support/Api/assistente_servidor_proprio.php).
 *
 * @internal
 */
final class AssistenteServidorProprioTest extends CIUnitTestCase
{
    private const CNPJ = '11111111000111';
    private const RETORNO = 'https://claude.ai/api/mcp/auth_callback';

    /** @var resource|null */
    private static $servidor;
    private static string $registro = '';
    private static string $api = '';
    private static array $ambiente = [];

    public static function setUpBeforeClass(): void
    {
        parent::setUpBeforeClass();
        $livre = stream_socket_server('tcp://127.0.0.1:0');
        $endereco = stream_socket_get_name($livre, false);
        fclose($livre);
        self::$registro = (string) tempnam(sys_get_temp_dir(), 'api_falsa_');
        $nulo = PHP_OS_FAMILY === 'Windows' ? 'NUL' : '/dev/null';
        self::$servidor = proc_open(
            [PHP_BINARY, '-S', $endereco, dirname(__DIR__) . '/_support/Api/assistente_servidor_proprio.php'],
            [1 => ['file', $nulo, 'w'], 2 => ['file', $nulo, 'w']],
            $canos,
            null,
            ['API_FALSA_REGISTRO' => self::$registro] + getenv()
        );
        for ($i = 0; $i < 50 && !($conexao = @stream_socket_client("tcp://{$endereco}", $n, $t, 0.2)); $i++) {
            usleep(100000);
        }
        if (!empty($conexao)) {
            fclose($conexao);
        }
        self::$api = "http://{$endereco}";
        foreach (['API_URL' => self::$api, 'MULTI_EMPRESA' => 'S'] as $nome => $valor) {
            self::$ambiente[$nome] = getenv($nome);
            putenv("{$nome}={$valor}");
        }
    }

    public static function tearDownAfterClass(): void
    {
        foreach (self::$ambiente as $nome => $valor) {
            putenv($valor === false ? $nome : "{$nome}={$valor}");
        }
        if (is_resource(self::$servidor)) {
            proc_terminate(self::$servidor);
            proc_close(self::$servidor);
        }
        @unlink(self::$registro);
        parent::tearDownAfterClass();
    }

    protected function setUp(): void
    {
        parent::setUp();
        $this->mockSession();
        $_COOKIE = [];
        file_put_contents(self::$registro, '');
        $this->entrar(self::$api . '/cliente');
    }

    private function entrar(string $api): void
    {
        session()->set([
            'logged_in' => true, 'token' => 'login-do-usuario', 'user_data' => ['id' => 7, 'nome' => 'Ana'],
            'empresa' => ['cnpj' => self::CNPJ, 'nome' => 'Loja', 'prefixo' => 'teste', 'api' => $api, 'token' => $api === '' ? '' : 'aplicacao-do-cliente', 'api_cnpj' => false],
        ]);
    }

    private function chamar(string $acao, string $metodo, array $dados = [])
    {
        $pedido = service('incomingrequest', null, false);
        $pedido->setGlobal('server', ['REMOTE_ADDR' => '200.10.20.30', 'REQUEST_METHOD' => strtoupper($metodo)]);
        $pedido->setGlobal($metodo, $dados);
        $c = new Assistente();
        $c->initController($pedido, service('response', null, false), service('logger'));
        return $c->{$acao}();
    }

    private function abrir(string $situacao = 'x')
    {
        return $this->chamar('autorizar', 'get', ['client_id' => 'c', 'redirect_uri' => self::RETORNO, 'response_type' => 'code', 'code_challenge' => 'd', 'code_challenge_method' => 'S256', 'state' => $situacao]);
    }

    private function responder(string $autorizar)
    {
        return $this->chamar('responder', 'post', ['chave' => (string) array_key_last(session()->get('assistente_pedidos')), 'autorizar' => $autorizar]);
    }

    private function chamadas(): array
    {
        return array_map(static fn (string $l): array => json_decode($l, true), file(self::$registro, FILE_IGNORE_NEW_LINES));
    }

    public function testAutorizaNoClienteEVoltaPelaCentral(): void
    {
        $this->assertStringContainsString('Conectar o Claude ao Maestria ERP', $this->abrir());
        $this->assertSame(self::RETORNO . '?code=codigo-do-cliente', $this->responder('S')->getHeaderLine('Location'));

        $chamadas = $this->chamadas();
        $this->assertSame(['/mcp/central/pedido', '/cliente/assistentes/pedido', '/cliente/assistentes/autorizacao', '/mcp/central/retorno'], array_column($chamadas, 'rota'));
        // A central não recebe o login nem o token da empresa
        $this->assertSame(['', 'login-do-usuario', 'login-do-usuario', ''], array_column($chamadas, 'login'));
        $this->assertSame(['', 'aplicacao-do-cliente', 'aplicacao-do-cliente', ''], array_column($chamadas, 'aplicacao'));
        $this->assertSame([true, self::CNPJ], [$chamadas[2]['corpo']['central'], $chamadas[2]['corpo']['cnpj']]);
    }

    public function testRecusarNaoGravaNoCliente(): void
    {
        $this->abrir();
        $this->assertSame(self::RETORNO . '?error=access_denied', $this->responder('N')->getHeaderLine('Location'));
        $this->assertNotContains('/cliente/assistentes/autorizacao', array_column($this->chamadas(), 'rota'));
    }

    public function testServidorDesatualizadoPedidoErradoESemPermissao(): void
    {
        $this->assertStringContainsString('precisa ser atualizado', $this->abrir('antiga'));
        $this->assertSame(self::RETORNO . '?error=invalid_request', $this->abrir('errado')->getHeaderLine('Location'));
        $this->assertSame(['/mcp/central/pedido', '/mcp/central/pedido'], array_column($this->chamadas(), 'rota'));
        $this->abrir('sem-permissao');
        $this->assertStringContainsString('1073.01', $this->responder('S'));
        $this->assertNotContains('/mcp/central/retorno', array_column($this->chamadas(), 'rota'));
    }

    public function testEnderecoDasTelas(): void
    {
        $ler = fn (): array => json_decode((string) $this->chamar('endereco', 'get')->getBody(), true);
        $this->assertSame(['proprio' => true, 'endereco' => 'https://central.exemplo.com.br/mcp', 'falha' => null], $ler());
        $this->entrar('');
        $this->assertSame(['proprio' => false, 'endereco' => null, 'falha' => null], $ler());
    }

    public function testEmpresaDaCentralContinuaComoAntes(): void
    {
        $this->entrar('');
        $this->abrir();
        $this->assertSame(self::RETORNO . '?code=da-central', $this->responder('S')->getHeaderLine('Location'));
        $chamadas = $this->chamadas();
        $this->assertSame(['/cnpj/' . self::CNPJ . '/assistentes/pedido', '/cnpj/' . self::CNPJ . '/assistentes/autorizacao'], array_column($chamadas, 'rota'));
        $this->assertArrayNotHasKey('central', $chamadas[1]['corpo']);
    }
}
