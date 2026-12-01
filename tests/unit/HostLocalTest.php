<?php

use CodeIgniter\Test\CIUnitTestCase;
use Config\App;

/**
 * Detecção de host local/rede privada e ajuste da URL pública da API em desenvolvimento.
 * @internal
 */
final class HostLocalTest extends CIUnitTestCase
{
    protected function tearDown(): void
    {
        unset($_SERVER['HTTPS'], $_SERVER['HTTP_X_FORWARDED_PROTO']);
        parent::tearDown();
    }

    public function testReconheceHostsLocaisERedePrivada(): void
    {
        $this->assertTrue(App::ehHostLocal('localhost'));
        $this->assertTrue(App::ehHostLocal('localhost:8080'));
        $this->assertTrue(App::ehHostLocal('127.0.0.1:8080'));
        $this->assertTrue(App::ehHostLocal('[::1]:8080'));
        $this->assertTrue(App::ehHostLocal('192.168.100.14:8080'));
        $this->assertTrue(App::ehHostLocal('10.0.0.15:8080'));
        $this->assertTrue(App::ehHostLocal('172.16.5.20:8080'));
        $this->assertTrue(App::ehHostLocal('servidor.local:8080'));

        $this->assertFalse(App::ehHostLocal('erp.xkeysti.com.br'));
        $this->assertFalse(App::ehHostLocal('200.150.10.5'));
    }

    public function testProtocoloAtualNaoForcaHttpsEmIpLocal(): void
    {
        unset($_SERVER['HTTPS'], $_SERVER['HTTP_X_FORWARDED_PROTO']);
        $this->assertSame('http', App::protocoloAtual('localhost:8080', true));
        $this->assertSame('http', App::protocoloAtual('192.168.100.14:8080', true));
        $this->assertSame('https', App::protocoloAtual('erp.xkeysti.com.br', true));
        $this->assertSame('http', App::protocoloAtual('erp.xkeysti.com.br', false));

        $_SERVER['HTTPS'] = 'on';
        $this->assertSame('https', App::protocoloAtual('192.168.100.14:8443', true));
    }

    public function testApiUrlRedeLocalTrocaApenasLocalhostPorIpPrivado(): void
    {
        $this->assertSame('http://localhost:3010', api_url_rede_local('http://localhost:3010', 'localhost:8080'));
        $this->assertSame('http://192.168.100.14:3010', api_url_rede_local('http://localhost:3010', '192.168.100.14:8080'));
        $this->assertSame('http://192.168.100.14:3010', api_url_rede_local('http://127.0.0.1:3010', '192.168.100.14:8080'));
        $this->assertSame('https://api.xkeysti.com.br', api_url_rede_local('https://api.xkeysti.com.br', '192.168.100.14:8080'));
        $this->assertSame('http://localhost:3010', api_url_rede_local('http://localhost:3010', 'erp.xkeysti.com.br'));
    }
}
