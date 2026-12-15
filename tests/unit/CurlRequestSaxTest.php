<?php

use App\Libraries\CurlRequestSax;
use App\Libraries\ServidorForaDoAr;
use CodeIgniter\HTTP\Exceptions\HTTPException;
use CodeIgniter\HTTP\Response;
use CodeIgniter\HTTP\URI;
use CodeIgniter\Test\CIUnitTestCase;
use Config\App;

/**
 * Servidor fora do ar: a página do ngrok (túnel desligado) e o 502/503/504 sem JSON do proxy lançam ServidorForaDoAr;
 * a resposta da API (inclusive 4xx) continua como antes.
 */
final class CurlRequestSaxTest extends CIUnitTestCase
{
    private function cliente(string $bruta, array $opcoes = []): CurlRequestSax
    {
        $config = new App();

        return new class ($config, new URI('https://api.teste/'), new Response($config), $opcoes, $bruta) extends CurlRequestSax {
            public function __construct($config, $uri, $response, $options, private string $bruta)
            {
                parent::__construct($config, $uri, $response, $options);
            }

            protected function sendRequest(array $curlOptions = []): string
            {
                return $this->bruta;
            }
        };
    }

    public function testTodasAsChamadasUsamOClienteNovo(): void
    {
        $this->assertInstanceOf(CurlRequestSax::class, \Config\Services::curlrequest(['baseURI' => 'https://api.teste/'], null, null, false));
        $this->assertInstanceOf(CurlRequestSax::class, \Config\Services::curlrequest(['baseURI' => 'https://api.teste/']));
    }

    public function testPaginaDoNgrokComTunelDesligado(): void
    {
        $this->expectException(ServidorForaDoAr::class);
        $this->cliente("HTTP/1.1 404 Not Found\r\nContent-Type: text/html\r\nNgrok-Error-Code: ERR_NGROK_3200\r\n\r\n<html>offline</html>", ['http_errors' => false])
            ->request('POST', 'auth');
    }

    public function testProxySemJson(): void
    {
        try {
            $this->cliente("HTTP/1.1 502 Bad Gateway\r\nContent-Type: text/html\r\n\r\n<html>502</html>")->request('GET', 'produto');
            $this->fail('deveria lançar ServidorForaDoAr');
        } catch (ServidorForaDoAr $e) {
            $this->assertTrue(ServidorForaDoAr::eh($e));
            $this->assertSame(ServidorForaDoAr::MENSAGEM, $e->getMessage());
        }
    }

    public function testRespostaDaApiContinuaIgual(): void
    {
        // 503 em JSON é a API respondendo (ex.: MaestriaTech fora): a tela recebe a mensagem dela
        $r = $this->cliente("HTTP/1.1 503 Service Unavailable\r\nContent-Type: application/json\r\n\r\n{\"message\":\"x\"}", ['http_errors' => false])
            ->request('GET', 'auth');
        $this->assertSame(503, $r->getStatusCode());

        $r = $this->cliente("HTTP/1.1 404 Not Found\r\nContent-Type: application/json\r\n\r\n{\"message\":\"y\"}", ['http_errors' => false])
            ->request('GET', 'produto/1');
        $this->assertSame(404, $r->getStatusCode());
    }

    public function testErroDaApiComHttpErrorsLigadoContinuaComoErro22(): void
    {
        try {
            $this->cliente("HTTP/1.1 403 Forbidden\r\nContent-Type: application/json\r\n\r\n{}")->request('GET', 'produto');
            $this->fail('deveria lançar HTTPException 22');
        } catch (HTTPException $e) {
            $this->assertNotInstanceOf(ServidorForaDoAr::class, $e);
            $this->assertStringStartsWith('22 : ', $e->getMessage());
            $this->assertFalse(ServidorForaDoAr::eh($e));
        }
    }

    public function testFalhaDeConexaoDoCurlContaComoForaDoAr(): void
    {
        $this->assertTrue(ServidorForaDoAr::eh(HTTPException::forCurlError('7', 'Failed to connect')));
        $this->assertTrue(ServidorForaDoAr::eh(HTTPException::forCurlError('28', 'Operation timed out')));
        $this->assertFalse(ServidorForaDoAr::eh(new RuntimeException('7 : outro erro')));
    }
}
