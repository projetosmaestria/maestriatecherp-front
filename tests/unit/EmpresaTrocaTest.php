<?php

use CodeIgniter\Test\CIUnitTestCase;

/**
 * Troca de empresa pelo cabeçalho (app/Helpers/Empresa_troca_helper.php): a senha guardada só abre com a chave do
 * navegador, e o seletor só vale para quem tem mais de uma empresa e não está em "Acessar como".
 *
 * @internal
 */
final class EmpresaTrocaTest extends CIUnitTestCase
{
    private const EMPRESAS = [
        ['cnpj' => '11111111000111', 'nome' => 'Aurora', 'servidor_proprio' => true],
        ['cnpj' => '22222222000122', 'nome' => 'Boa Vista', 'servidor_proprio' => false],
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $this->mockSession();
        $_COOKIE = [];
        session()->set(['logged_in' => true, 'user_data' => ['id' => 1]]);
    }

    protected function tearDown(): void
    {
        $_COOKIE = [];
        parent::tearDown();
    }

    /** O setcookie() reclama da saída que o PHPUnit já imprimiu; aqui só interessa o $_COOKIE */
    private function guardar(?array $empresas, string $senha = 'segredo'): void
    {
        @troca_empresa_guardar('restrito', 'equipe@exemplo.com', $senha, $empresas);
    }

    public function testSenhaSoAbreComAChaveDoNavegador(): void
    {
        $this->guardar(self::EMPRESAS);
        $troca = session()->get(TROCA_SESSAO);

        $this->assertStringNotContainsString('segredo', json_encode($troca));
        $this->assertSame('segredo', senha_decifrar($troca['senha'], TROCA_COOKIE));

        $_COOKIE[TROCA_COOKIE] = base64_encode(random_bytes(32));
        $this->assertNull(senha_decifrar($troca['senha'], TROCA_COOKIE));
        unset($_COOKIE[TROCA_COOKIE]);
        $this->assertNull(senha_decifrar($troca['senha'], TROCA_COOKIE));
        $this->assertFalse(troca_empresa_pode());
    }

    public function testSeletorSoComMaisDeUmaEmpresa(): void
    {
        $this->guardar(self::EMPRESAS);
        $this->assertTrue(troca_empresa_pode());
        $this->assertSame(['cnpj', 'nome', 'contador'], array_keys(session()->get(TROCA_SESSAO)['empresas'][0]));

        // Acesso de contador (Painel do escritório): só quando a API informou
        $this->guardar([self::EMPRESAS[0], self::EMPRESAS[1] + ['contador' => true]]);
        $this->assertSame([false, true], array_column(session()->get(TROCA_SESSAO)['empresas'], 'contador'));

        // Uma empresa só, ou sem senha: nada fica guardado, nem o do login anterior
        $this->guardar([self::EMPRESAS[0]]);
        $this->assertFalse(troca_empresa_pode());
        $this->assertNull(session()->get(TROCA_SESSAO));
        $this->guardar(self::EMPRESAS, '');
        $this->assertFalse(troca_empresa_pode());
    }

    public function testNaoTrocaAcessandoComoOutroNemDepoisDeSair(): void
    {
        $this->guardar(self::EMPRESAS);
        session()->set('user_data', ['id' => 2, 'acessado_por' => ['codigo' => 1]]);
        $this->assertFalse(troca_empresa_pode());

        session()->set('user_data', ['id' => 1]);
        $this->assertTrue(troca_empresa_pode());
        @sessao_encerrar_por_inatividade();
        $this->assertNull(session()->get(TROCA_SESSAO));
        $this->assertArrayNotHasKey(TROCA_COOKIE, $_COOKIE);
    }
}
