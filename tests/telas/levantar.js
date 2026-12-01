// Levanta as telas de listagem de verdade, para conferir/atualizar o rotas.js.
//
//   node levantar.js            mostra o que está no menu e ainda não está no rotas.js (e o contrário)
//   node levantar.js --tudo     mostra também o diagnóstico de cada tela do menu
//   LEVANTAR_JSON=arquivo.json node levantar.js   grava o diagnóstico em JSON
//
// Fonte: o menu lateral de cada módulo (a tela inicial /modulos traz a lista pronta em window.INICIO.telas,
// montada por App\Libraries\MapaTelas). Cada tela é aberta no demo e classificada:
//   listagem = tem <div class="content tela"> e uma <table class="grid-padrao"> (a grid é criada pelo JS).
const { chromium } = require('@playwright/test');
const { URL_BASE, criarSessao } = require('./sessao');
const ROTAS = require('./rotas');

(async () => {
  const tudo = process.argv.includes('--tudo');
  const navegador = await chromium.launch();
  const inicio = await navegador.newContext({ storageState: criarSessao(1) });
  const pagina = await inicio.newPage();
  await pagina.goto(`${URL_BASE}/modulos`);
  const telas = await pagina.evaluate(() => (window.INICIO && window.INICIO.telas) || []);
  await inicio.close();
  if (!telas.length) throw new Error('A tela inicial não trouxe a lista de telas (sessão inválida?).');

  // Uma rota pode estar no menu de vários módulos: fica o primeiro
  const porRota = new Map();
  for (const t of telas) if (!porRota.has(t.rota)) porRota.set(t.rota, t);

  const modulos = [...new Set([...porRota.values()].map((t) => t.m))];
  const contextos = {};
  for (const m of modulos) contextos[m] = await navegador.newContext({ storageState: criarSessao(m), viewport: { width: 1440, height: 900 } });

  const fila = [...porRota.values()];
  const achadas = [];
  async function operario() {
    for (let t = fila.shift(); t; t = fila.shift()) {
      const p = await contextos[t.m].newPage();
      const r = { rota: t.rota, modulo: t.m, nome: t.titulo, grupo: t.grupo };
      try {
        const resp = await p.goto(`${URL_BASE}/${t.rota}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
        r.status = resp ? resp.status() : 0;
        r.destino = new URL(p.url()).pathname.replace(/^\/+/, '');
        r.tela = await p.locator('.content.tela').count() > 0;
        r.grid = r.tela && await p.locator('table.grid-padrao').first().waitFor({ state: 'attached', timeout: 8000 }).then(() => true, () => false);
        if (r.grid) {
          r.busca = await p.locator('.tela-filtros input[type="search"], .tela-filtros .campo-busca-icone input').count() > 0;
          r.colunas = await p.locator('#btnColunasGrid').count() > 0;
          r.avancado = await p.locator('#btnFiltroAvancado').count() > 0;
          r.exportar = await p.locator('.btn-exportar, [data-formato]').count();
          r.selecao = await p.locator('table.grid-padrao thead input[type="checkbox"]').count() > 0;
        }
      } catch (e) {
        r.erro = String(e.message).split('\n')[0];
      }
      achadas.push(r);
      await p.close();
    }
  }
  await Promise.all(Array.from({ length: 6 }, operario));
  await navegador.close();

  achadas.sort((a, b) => a.modulo - b.modulo || a.rota.localeCompare(b.rota));
  if (tudo) console.table(achadas.map(({ grupo, ...r }) => r));
  if (process.env.LEVANTAR_JSON) require('fs').writeFileSync(process.env.LEVANTAR_JSON, JSON.stringify(achadas, null, 1));

  const listagens = achadas.filter((r) => r.grid);
  const noArquivo = new Set(ROTAS.map((r) => r.rota));
  const fora = new Set((ROTAS.FORA_DO_TESTE || []).map((r) => r.rota));
  const faltam = listagens.filter((r) => !noArquivo.has(r.rota) && !fora.has(r.rota));
  const sobram = ROTAS.filter((r) => !listagens.some((l) => l.rota === r.rota));
  console.log(`\nTelas no menu: ${achadas.length} · listagens (content tela + grid-padrao): ${listagens.length} · no rotas.js: ${ROTAS.length} (+ ${fora.size} fora do teste)`);
  if (faltam.length) {
    console.log('\nListagens do menu que NÃO estão no rotas.js (acrescente):');
    for (const r of faltam) console.log(`  { rota: '${r.rota}', modulo: ${r.modulo}, nome: '${r.nome.replace(/'/g, "\\'")}' },`);
  }
  if (sobram.length) {
    console.log('\nNo rotas.js, mas não apareceram como listagem do menu (confira a rota):');
    for (const r of sobram) console.log(`  ${r.rota} (${r.nome})`);
  }
  if (!faltam.length && !sobram.length) console.log('rotas.js está em dia com o menu.');
  process.exitCode = faltam.length || sobram.length ? 1 : 0;
})().catch((e) => { console.error(e.message); process.exit(1); });
