<?php

use App\Controllers\Auth;
use CodeIgniter\Test\CIUnitTestCase;

/**
 * Troca de empresa pelo cabeçalho de ponta a ponta no front (Auth::mudarEmpresa), contra uma API de mentira
 * (tests/_support/Api/troca_empresa.php): a troca, a recusa e o registro da entrada no log do sistema.
 *
 * @internal
 */
final class TrocaEmpresaLoginTest extends CIUnitTestCase
{
    private const ANTES = '11111111000111';
    private const DEPOIS = '22222222000122';
    private const FORA_DO_AR = '33333333000133';
    private const API_ANTERIOR = '44444444000144';

    /** @var resource|null */
    private static $servidor;
    private static string $registro = '';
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
            [PHP_BINARY, '-S', $endereco, dirname(__DIR__) . '/_support/Api/troca_empresa.php'],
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
        foreach (['API_URL' => "http://{$endereco}", 'MULTI_EMPRESA' => 'S'] as $nome => $valor) {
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
        @salvar_empresa(self::ANTES, 'Empresa de antes');
        session()->set([
            'logged_in' => true,
            'token' => 'token-antes',
            'user_data' => ['id' => 1, 'nome' => 'Usuário de teste'],
            'empresa' => ['cnpj' => self::ANTES, 'nome' => 'Empresa de antes', 'prefixo' => 'teste', 'api' => '', 'token' => '', 'api_cnpj' => false],
        ]);
        @troca_empresa_guardar('restrito', 'equipe@exemplo.com', 'segredo', array_map(
            static fn (string $cnpj): array => ['cnpj' => $cnpj, 'nome' => "Empresa {$cnpj}"],
            [self::ANTES, self::DEPOIS, self::FORA_DO_AR, self::API_ANTERIOR]
        ));
    }

    protected function tearDown(): void
    {
        $_COOKIE = [];
        parent::tearDown();
    }

    /** [status, corpo] da troca. O @ cala só o setcookie(), que reclama da saída que o PHPUnit já imprimiu */
    private function trocar(string $cnpj): array
    {
        $pedido = service('incomingrequest', null, false);
        $pedido->setGlobal('server', ['REMOTE_ADDR' => '200.10.20.30', 'REQUEST_METHOD' => 'POST']);
        $pedido->setBody((string) json_encode(['cnpj' => $cnpj]));
        $auth = new Auth();
        $auth->initController($pedido, service('response', null, false), service('logger'));
        $resposta = @$auth->mudarEmpresa();
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody(), true)];
    }

    private function registros(): array
    {
        $linhas = array_map(static fn (string $l): array => json_decode($l, true), file(self::$registro, FILE_IGNORE_NEW_LINES));
        return array_values(array_filter($linhas, static fn (array $l): bool => $l['rota'] === '/auth/registro_acesso'));
    }

    public function testTrocaEntraNaEscolhidaERegistraUmaVez(): void
    {
        [$status, $corpo] = $this->trocar(self::DEPOIS);

        $this->assertSame(200, $status, json_encode($corpo));
        $this->assertTrue($corpo['ok']);
        $this->assertSame(self::DEPOIS, session()->get('empresa')['cnpj']);
        $this->assertSame('token-' . self::DEPOIS, session()->get('token'));
        $this->assertTrue(troca_empresa_pode(), 'depois da troca, dá para trocar de novo');

        $registros = $this->registros();
        $this->assertCount(1, $registros);
        // Registrado na empresa em que entrou, com o acesso dela e o IP de quem usa; nada sobre a empresa de antes
        $this->assertSame(self::DEPOIS, $registros[0]['cnpj']);
        $this->assertSame('token-' . self::DEPOIS, $registros[0]['token']);
        $this->assertSame('200.10.20.30', $registros[0]['ip']);
        $this->assertSame(['troca' => true], $registros[0]['corpo']);
    }

    public function testEmpresaForaDoArContinuaNaDeAntesSemRegistrar(): void
    {
        [$status, $corpo] = $this->trocar(self::FORA_DO_AR);

        $this->assertSame(409, $status);
        $this->assertStringContainsString('banco desta empresa', $corpo['mensagem']);
        $this->assertSame(self::ANTES, session()->get('empresa')['cnpj']);
        $this->assertSame('token-antes', session()->get('token'));
        $this->assertSame([], $this->registros());
    }

    public function testRecusaEmpresaForaDaLista(): void
    {
        [$status] = $this->trocar('99999999000199');

        $this->assertSame(422, $status);
        $this->assertSame(self::ANTES, session()->get('empresa')['cnpj']);
        $this->assertSame([], $this->registros());
    }

    public function testRecusaQuemNaoPodeTrocar(): void
    {
        @troca_empresa_esquecer();
        [$status] = $this->trocar(self::DEPOIS);

        $this->assertSame(403, $status);
        $this->assertSame(self::ANTES, session()->get('empresa')['cnpj']);
    }

    public function testApiAnteriorSemORegistroNaoImpedeATroca(): void
    {
        [$status] = $this->trocar(self::API_ANTERIOR);

        $this->assertSame(200, $status);
        $this->assertSame(self::API_ANTERIOR, session()->get('empresa')['cnpj']);
    }

    public function testIpDoVisitanteAtrasDeProxy(): void
    {
        $ip = static function (string $conexao, string $encaminhado): string {
            $pedido = service('incomingrequest', null, false);
            $pedido->setGlobal('server', ['REMOTE_ADDR' => $conexao, 'HTTP_X_FORWARDED_FOR' => $encaminhado]);
            return ip_visitante($pedido);
        };
        // Conexão direta: o cabeçalho vem do navegador e não vale
        $this->assertSame('200.10.20.30', $ip('200.10.20.30', '1.2.3.4'));
        // Atrás do proxy: vale o último, que ele acrescentou
        $this->assertSame('201.5.6.7', $ip('172.17.0.1', '1.2.3.4, 201.5.6.7'));
        $this->assertSame('172.17.0.1', $ip('172.17.0.1', ''));
        $this->assertSame('172.17.0.1', $ip('172.17.0.1', 'texto qualquer'));
    }
}
