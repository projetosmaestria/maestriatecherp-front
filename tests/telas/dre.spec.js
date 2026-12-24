// Contábil > DRE contábil (accounting/income_statement) e as linhas dele (income_statement_lines). Sem grid DataTables:
// não entram na lista de rotas.js. Dados do demo: empresa 31 e as linhas do modelo (../api/demo/dados/dre_contabil.js).
const { test, expect } = require('@playwright/test');
const { arquivoSessao } = require('./sessao');

const ROTA = 'accounting/income_statement';
const ANO = new Date().getFullYear();
const MES = String(new Date().getMonth() + 1).padStart(2, '0');

test.describe(`${ROTA} (DRE contábil)`, () => {
  test.use({ storageState: arquivoSessao(4) });

  test.beforeEach(async ({ page }) => {
    // Sem o modal de Novidades, que cobre a tela (nada é marcado como visto)
    await page.route('**/novidade/pendentes*', (rota) => rota.fulfill({ json: { data: [] } }));
    await page.addInitScript(([competencia, exercicio]) => {
      if (!sessionStorage.getItem('contabil_dre_filtros')) {
        sessionStorage.setItem('contabil_dre_filtros', JSON.stringify({ filial: '31', periodo: 'acumulado', competencia, exercicio, comparar: 'S', contas: 'N' }));
      }
    }, [`${ANO}-${MES}`, String(ANO)]);
    await page.goto(ROTA);
    await expect(page.locator('#dre table')).toBeVisible();
  });

  const linha = (page, nome) => page.locator('#dre tr', { has: page.getByText(nome, { exact: true }) }).first();
  const numero = async (page, nome) => {
    const texto = await linha(page, nome).locator('td').nth(1).evaluate((td) => td.firstChild.textContent.trim() || td.textContent.trim());
    const n = Number(texto.replace(/[().]/g, '').replace(',', '.'));
    return texto.startsWith('(') ? -n : n || 0;
  };

  test('os subtotais fecham com as linhas acima, e a conta sem linha é avisada', async ({ page }) => {
    const receita = await numero(page, 'Receita bruta de vendas e serviços');
    const deducoes = await numero(page, 'Deduções, abatimentos e impostos sobre vendas');
    const custo = await numero(page, 'Custo das mercadorias e dos serviços vendidos');
    expect(receita).toBeGreaterThan(0);
    expect(deducoes).toBeLessThan(0);
    expect(await numero(page, 'Receita líquida')).toBeCloseTo(receita + deducoes, 2);
    expect(await numero(page, 'Lucro bruto')).toBeCloseTo(receita + deducoes + custo, 2);
    await expect(page.locator('#alerta_dre')).toContainText('Perdas estimadas com clientes');
    await expect(page.locator('#alerta_dre')).toContainText('Provisório');
  });

  test('a linha abre as contas, e o período troca o campo da data', async ({ page }) => {
    await expect(page.locator('.conta-dre')).toHaveCount(0);
    await linha(page, 'Receita bruta de vendas e serviços').click();
    await expect(page.locator('.conta-dre')).toHaveCount(1);
    await page.selectOption('#filtro_periodo', 'anual', { force: true });
    await expect(page.locator('#filtro_exercicio')).toBeVisible();
    await expect(page.locator('#filtro_competencia')).toBeHidden();
    await expect(page.locator('#dre thead')).toContainText(`Exercício ${ANO}`);
  });

  test('exporta CSV, XLSX e PDF', async ({ page }) => {
    const filtros = `filial=31&periodo=acumulado&exercicio=${ANO}&mes=${Number(MES)}&comparar=S&contas=S`;
    for (const [formato, tipo] of [['csv', /csv/], ['xlsx', /spreadsheet/], ['pdf', /pdf/]]) {
      const r = await page.request.get(`${ROTA}/exportar/${formato}?${filtros}`);
      expect(r.status(), formato).toBe(200);
      expect(r.headers()['content-type'], formato).toMatch(tipo);
      if (formato === 'csv') expect(await r.text()).toContain('= Lucro bruto');
    }
  });

  for (const rota of [ROTA, `${ROTA}_lines`]) {
    test(`sem rolagem lateral: ${rota}`, async ({ page }) => {
      await page.goto(rota);
      await expect(page.locator('#dre table, #lista_linhas li').first()).toBeVisible();
      const larguras = await page.evaluate(() => {
        document.querySelectorAll('[id^=debug], #toolbarContainer').forEach((e) => e.remove());
        return { tela: document.documentElement.clientWidth, conteudo: document.documentElement.scrollWidth };
      });
      expect(larguras.conteudo).toBeLessThanOrEqual(larguras.tela);
    });
  }

  test('as linhas: nome obrigatório e contas sem linha à vista', async ({ page }) => {
    await page.goto(`${ROTA}_lines`);
    await expect(page.locator('#lista_linhas li')).toHaveCount(17);
    await expect(page.locator('#lista_livres')).toContainText('Perdas estimadas com clientes');
    await page.click('#btnNovaLinha');
    await page.click('#btnSalvarLinha');
    await expect(page.locator('.swal2-popup')).toContainText('Informe o nome da linha');
  });
});
