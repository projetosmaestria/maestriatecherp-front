// Página pública do portal do cliente do projeto (portal/<código>), sem login.
//
// O código de um link válido só aparece uma vez, ao ser gerado no Painel do projeto (o banco guarda o hash), então
// aqui só se confere o que não depende de um link: código inválido responde 404 com a mensagem genérica, sem dados
// do projeto, e a página cabe no celular sem rolagem lateral. O fluxo com um link válido (abrir, comentar, aprovar,
// pedir ajuste, revogar) está nos testes da API (test/geral/projeto_portal_publico.test.js).
const { test, expect } = require('@playwright/test');

test.describe('portal/ (portal do cliente)', () => {
  test('código inválido: 404 com a mensagem genérica, sem rolagem lateral', async ({ page }) => {
    const resposta = await page.goto('portal/AAAAcodigoQueNaoExisteAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');
    expect(resposta.status()).toBe(404);
    await expect(page.locator('main h1')).toHaveText('Link inválido ou expirado');
    await expect(page.locator('main')).not.toContainText('Feira');
    const larguras = await page.evaluate(() => {
      // A barra de depuração do CodeIgniter (só no ambiente de desenvolvimento) fica de fora
      document.querySelectorAll('[id^=debug], #toolbarContainer').forEach((e) => e.remove());
      return { tela: document.documentElement.clientWidth, conteudo: document.documentElement.scrollWidth };
    });
    expect(larguras.conteudo).toBeLessThanOrEqual(larguras.tela);
  });

  test('envio sem o código do formulário é recusado', async ({ request }) => {
    const r = await request.post('portal/dados', { data: { token: 'AAAA' } });
    expect([400, 403, 404]).toContain(r.status());
  });
});
