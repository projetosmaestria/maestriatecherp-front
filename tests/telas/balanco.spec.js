// Contábil > Balanço patrimonial (accounting/balance_sheet). É um demonstrativo, sem grid DataTables: não entra na lista
// de rotas.js. Dados do demo: empresa 31, com o exercício anterior encerrado e o atual em aberto
// (../api/demo/dados/balanco_patrimonial.js).
const { test, expect } = require('@playwright/test');
const { arquivoSessao } = require('./sessao');

const ROTA = 'accounting/balance_sheet';
const ANO = new Date().getFullYear();
const MES = String(new Date().getMonth() + 1).padStart(2, '0');

test.describe(`${ROTA} (Balanço patrimonial)`, () => {
  test.use({ storageState: arquivoSessao(4) });

  test.beforeEach(async ({ page }) => {
    // Sem o modal de Novidades, que cobre a tela (nada é marcado como visto)
    await page.route('**/novidade/pendentes*', (rota) => rota.fulfill({ json: { data: [] } }));
    await page.addInitScript((competencia) => {
      if (!sessionStorage.getItem('contabil_balanco_filtros')) {
        sessionStorage.setItem('contabil_balanco_filtros', JSON.stringify({ filial: '31', competencia, nivel: '3', comparar: 'S', zeradas: 'N' }));
      }
    }, `${ANO}-${MES}`);
    await page.goto(ROTA);
    await expect(page.locator('#lado_passivo table')).toHaveCount(2);
  });

  // Coluna: 0 = posição, 1 = exercício anterior
  const total = (page, texto, coluna) => page.locator('#balanco tr.table-active', { hasText: texto }).first().locator('td.text-right').nth(coluna)
    .evaluate((td) => td.firstChild.textContent.trim());

  test('ativo igual a passivo com patrimônio líquido nas duas datas; período aberto é provisório', async ({ page }) => {
    for (const coluna of [0, 1]) {
      const ativo = await total(page, 'Total: Ativo', coluna);
      expect(ativo).toMatch(/^\d[\d.]*,\d{2}$/);
      expect(await total(page, 'Total do passivo e do patrimônio líquido', coluna)).toBe(ativo);
    }
    await expect(page.locator('#lado_passivo')).toContainText('Resultado do período');
    await expect(page.locator('#alerta_balanco')).toContainText('Provisório');
    await expect(page.locator('#alerta_balanco')).not.toContainText('não fecha');
  });

  test('o detalhe muda as contas, não o total; "Limpar" volta ao padrão', async ({ page }) => {
    const antes = await total(page, 'Total: Ativo', 0);
    await expect(page.locator('.conta-analitica', { hasText: 'Depreciação acumulada' })).toHaveCount(0);
    await page.selectOption('#filtro_nivel', '0');
    await expect(page.locator('.conta-analitica', { hasText: 'Depreciação acumulada' })).toHaveCount(1);
    expect(await total(page, 'Total: Ativo', 0)).toBe(antes);
    await page.click('#btnLimparFiltros');
    await expect(page.locator('#filtro_nivel')).toHaveValue('3');
  });

  test('conferência do plano aponta a conta com o tipo errado', async ({ page }) => {
    await page.click('#btnConferencia');
    await expect(page.locator('#modal-acao-registro')).toContainText('Reserva legal');
  });

  test('exporta CSV, XLSX e PDF', async ({ page }) => {
    const filtros = `filial=31&exercicio=${ANO}&mes=${Number(MES)}&nivel=0&comparar=S`;
    for (const [formato, tipo] of [['csv', /csv/], ['xlsx', /spreadsheet/], ['pdf', /pdf/]]) {
      const r = await page.request.get(`${ROTA}/exportar/${formato}?${filtros}`);
      expect(r.status(), formato).toBe(200);
      expect(r.headers()['content-type'], formato).toMatch(tipo);
      if (formato === 'csv') expect(await r.text()).toContain('Total do passivo e do patrimônio líquido');
    }
  });

  test('sem rolagem lateral', async ({ page }) => {
    const larguras = await page.evaluate(() => {
      document.querySelectorAll('[id^=debug], #toolbarContainer').forEach((e) => e.remove());
      return { tela: document.documentElement.clientWidth, conteudo: document.documentElement.scrollWidth };
    });
    expect(larguras.conteudo).toBeLessThanOrEqual(larguras.tela);
  });
});
