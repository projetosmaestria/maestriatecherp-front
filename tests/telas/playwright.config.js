// Configuração do teste genérico de telas do Maestria ERP (Playwright).
// Roda contra o ambiente de demonstração (dados fictícios): http://localhost:8095, ou o endereço em SAXWEB_URL.
const { defineConfig } = require('@playwright/test');

const URL_BASE = (process.env.SAXWEB_URL || 'http://localhost:8095').replace(/\/+$/, '');
// Navegador: vazio = o Chromium do Playwright (npx playwright install chromium); "chrome" ou "msedge" = o instalado
// na máquina, sem baixar nada
const NAVEGADOR = process.env.SAXWEB_NAVEGADOR || undefined;

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: '*.spec.js',
  globalSetup: require.resolve('./preparar-sessao.js'),
  outputDir: 'resultados',
  fullyParallel: true,
  workers: Number(process.env.SAXWEB_WORKERS) || 6,
  retries: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'relatorio', open: 'never' }],
    ['json', { outputFile: 'resultados/resultado.json' }],
  ],
  use: {
    baseURL: URL_BASE + '/',
    channel: NAVEGADOR,
    headless: true,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    {
      name: 'celular',
      use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    },
  ],
});
