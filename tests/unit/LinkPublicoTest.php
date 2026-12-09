<?php

use App\Libraries\LinkPublico;
use CodeIgniter\Test\CIUnitTestCase;

/**
 * Código opaco do link público da cotação (CNPJ + token cifrados com AES-256-GCM) e token do formulário.
 * @internal
 */
final class LinkPublicoTest extends CIUnitTestCase
{
    private string $chave;
    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        $this->chave = random_bytes(32);
        $this->token = LinkPublico::base64url(random_bytes(32));
    }

    public function testCifraEDecifraComCnpj(): void
    {
        $codigo = LinkPublico::cifrar('11.222.333/0001-81', $this->token, $this->chave);
        $this->assertMatchesRegularExpression('/^[A-Za-z0-9_-]{100}$/', $codigo);
        $this->assertStringNotContainsString('11222333000181', $codigo);
        $this->assertSame(['cnpj' => '11222333000181', 'token' => $this->token], LinkPublico::decifrar($codigo, $this->chave));
    }

    public function testBancoUnicoSemCnpj(): void
    {
        $codigo = LinkPublico::cifrar('', $this->token, $this->chave);
        $this->assertSame(['cnpj' => '', 'token' => $this->token], LinkPublico::decifrar($codigo, $this->chave));
    }

    public function testCadaCifragemEDiferente(): void
    {
        $this->assertNotSame(LinkPublico::cifrar('', $this->token, $this->chave), LinkPublico::cifrar('', $this->token, $this->chave));
    }

    public function testCodigoAlteradoEmQualquerPosicaoERecusado(): void
    {
        $codigo = LinkPublico::cifrar('11222333000181', $this->token, $this->chave);
        foreach ([0, 1, 20, 50, 80, 98, 99] as $i) {
            $alterado = $codigo;
            $alterado[$i] = $codigo[$i] === 'A' ? 'B' : 'A';
            $this->assertNull(LinkPublico::decifrar($alterado, $this->chave), "posição {$i}");
        }
    }

    public function testOutraChaveTamanhoErradoELixoSaoRecusados(): void
    {
        $codigo = LinkPublico::cifrar('11222333000181', $this->token, $this->chave);
        $this->assertNull(LinkPublico::decifrar($codigo, random_bytes(32)));
        $this->assertNull(LinkPublico::decifrar(substr($codigo, 0, 99), $this->chave));
        $this->assertNull(LinkPublico::decifrar($codigo . 'A', $this->chave));
        $this->assertNull(LinkPublico::decifrar(str_repeat('A', 100), $this->chave));
        $this->assertNull(LinkPublico::decifrar("../../etc/passwd", $this->chave));
    }

    public function testTokenOuChaveInvalidosNaoCifram(): void
    {
        $this->assertNull(LinkPublico::cifrar('', 'curto', $this->chave));
        $this->assertNull(LinkPublico::cifrar('', $this->token, 'chave-curta'));
        $this->assertNull(LinkPublico::cifrar('123', $this->token, $this->chave));
    }

    public function testChaveDoEnv(): void
    {
        $this->assertNull(LinkPublico::chave(''));
        $this->assertNull(LinkPublico::chave(base64_encode(random_bytes(16))));
        $this->assertSame(32, strlen(LinkPublico::chave(base64_encode(random_bytes(32)))));
    }

    public function testTokenDoFormularioLigadoAoCodigoEComValidade(): void
    {
        $codigo = LinkPublico::cifrar('', $this->token, $this->chave);
        $outro = LinkPublico::cifrar('', LinkPublico::base64url(random_bytes(32)), $this->chave);
        $agora = 1_800_000_000;
        $form = LinkPublico::tokenFormulario($codigo, $agora, $this->chave);
        $this->assertTrue(LinkPublico::conferirTokenFormulario($form, $codigo, $agora + 60, $this->chave));
        $this->assertFalse(LinkPublico::conferirTokenFormulario($form, $outro, $agora + 60, $this->chave));
        $this->assertFalse(LinkPublico::conferirTokenFormulario($form, $codigo, $agora + LinkPublico::VALIDADE_FORMULARIO + 1, $this->chave));
        $this->assertFalse(LinkPublico::conferirTokenFormulario($form, $codigo, $agora, random_bytes(32)));
        $alterado = $form;
        $alterado[20] = $form[20] === 'A' ? 'B' : 'A';
        $this->assertFalse(LinkPublico::conferirTokenFormulario($alterado, $codigo, $agora, $this->chave));
        $this->assertFalse(LinkPublico::conferirTokenFormulario('', $codigo, $agora, $this->chave));
    }

    public function testContextoDoPortalNaoAbreACotacaoENemOContrario(): void
    {
        $portal = LinkPublico::cifrar('11222333000181', $this->token, $this->chave, LinkPublico::CONTEXTO_PORTAL);
        $this->assertSame(LinkPublico::TAMANHO_CODIGO, strlen($portal));
        $this->assertSame(['cnpj' => '11222333000181', 'token' => $this->token], LinkPublico::decifrar($portal, $this->chave, LinkPublico::CONTEXTO_PORTAL));
        $this->assertNull(LinkPublico::decifrar($portal, $this->chave));
        $cotacao = LinkPublico::cifrar('11222333000181', $this->token, $this->chave);
        $this->assertNull(LinkPublico::decifrar($cotacao, $this->chave, LinkPublico::CONTEXTO_PORTAL));
        $this->assertNull(LinkPublico::cifrar('', $this->token, $this->chave, 'outro'));
        $this->assertNull(LinkPublico::decifrar($portal, $this->chave, 'outro'));

        $agora = 1_800_000_000;
        $form = LinkPublico::tokenFormulario($portal, $agora, $this->chave, LinkPublico::CONTEXTO_PORTAL);
        $this->assertTrue(LinkPublico::conferirTokenFormulario($form, $portal, $agora, $this->chave, LinkPublico::CONTEXTO_PORTAL));
        $this->assertFalse(LinkPublico::conferirTokenFormulario($form, $portal, $agora, $this->chave));
    }
}
