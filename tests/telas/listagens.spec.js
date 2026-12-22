// Teste genérico das telas de listagem do Maestria ERP.
//
// Para cada tela de rotas.js confere as regras do "Padrão visual de telas" (CLAUDE.md): abre sem erro,
// cabeçalho com Ajuda e Exportar, grid que carrega, busca e "Limpar", "Colunas", "Filtro avançado",
// exportação (XLSX, CSV e PDF), caixas de seleção na primeira coluna e, no celular, sem rolagem lateral.
//
// É só leitura: não cria, altera nem exclui registros. Cada regra é um passo (test.step) com a mensagem
// "[Tela] Regra: ..." para o relatório servir de lista de pendências. As conferências são "soft": uma regra
// violada não interrompe as seguintes, e o teste da tela falha no fim com todas elas.
const fs = require('fs');
const { test, expect } = require('@playwright/test');
const ROTAS = require('./rotas');
const { arquivoSessao } = require('./sessao');

const TEXTO_BUSCA = 'zzqxj'; // texto que não existe em nenhum cadastro: a busca tem de recarregar a grid
const LIMITE_EXPORTACAO_NA_HORA = 1000; // acima disso a tela agenda a exportação (grava notificação): não baixa
const ESPERA_GRID = 20_000;

/** Estado da grid principal da tela (a primeira <table class="grid-padrao"> visível). Roda dentro da página. */
function lerGrid() {
  const visivel = (e) => !!(e && e.getClientRects().length);
  const $ = window.jQuery;
  const tabelas = [...document.querySelectorAll('table.grid-padrao')];
  const eDataTable = (t) => !!($ && $.fn && $.fn.dataTable && $.fn.dataTable.isDataTable(t));
  // Com rolagem lateral o DataTables separa o cabeçalho em outra tabela: vale a que tem o corpo
  // (a que está visível; se a tela esconder a grid quando não há resultado, a que é DataTables)
  const comCorpo = (t) => eDataTable(t) && t.tBodies.length;
  const tabela = tabelas.find((t) => visivel(t) && comCorpo(t)) || tabelas.find((t) => visivel(t)) || tabelas.find(comCorpo) || null;
  const estado = {
    existe: tabelas.length > 0, visivel: visivel(tabela), dataTable: false, pronta: false, servidor: false,
    total: null, linhas: 0, desenhos: window.__saxDesenhos || 0, marcarTodos: false, caixaNaLinha: null, primeiraColuna: '',
  };
  if (!tabela) return estado;
  const caixa = 'input[type="checkbox"]';
  const area = tabela.closest('.dataTables_wrapper') || tabela;
  estado.marcarTodos = !!area.querySelector(`thead tr th:first-child ${caixa}`);
  const linhas = [...tabela.querySelectorAll('tbody tr')].filter((tr) => !tr.querySelector('td.dataTables_empty') && !tr.classList.contains('child') && !tr.classList.contains('dtrg-group')); // linhas de grupo (cabeçalho/subtotal) não são registros
  estado.linhas = linhas.length;
  if (linhas.length) {
    estado.caixaNaLinha = !!linhas[0].querySelector(`td:first-child ${caixa}`);
    const primeira = linhas[0].querySelector('td:first-child');
    estado.primeiraColuna = primeira ? primeira.textContent.trim().slice(0, 40) : '';
  }
  if (!eDataTable(tabela)) {
    estado.pronta = true; // grid sem DataTables: considera carregada quando aparece
    return estado;
  }
  const api = $(tabela).DataTable();
  const config = api.settings()[0];
  const info = api.page.info();
  const processando = [...area.querySelectorAll('.dataTables_processing')].some(visivel);
  estado.dataTable = true;
  estado.servidor = !!info.serverSide;
  estado.total = info.recordsDisplay;
  estado.pronta = !!config._bInitComplete && !processando;
  // Conta cada vez que uma grid é redesenhada (o evento sobe até o documento, mesmo se a tabela for recriada)
  if (!window.__saxContando) {
    window.__saxContando = true;
    window.__saxDesenhos = 0;
    $(document).on('draw.dt.saxteste', () => { window.__saxDesenhos += 1; });
  }
  return estado;
}

/** Espera a grid terminar de carregar (ou de recarregar, quando `depoisDe` é a contagem anterior de desenhos). */
async function esperarGrid(page, depoisDe = null) {
  const inicio = Date.now();
  let estado = await page.evaluate(lerGrid);
  while (Date.now() - inicio < ESPERA_GRID) {
    // Ao abrir, a grid tem de estar visível; ao recarregar basta o novo desenho (há tela que troca a grid
    // por um aviso quando a busca não acha nada)
    const carregou = depoisDe === null ? estado.visivel && estado.pronta : estado.pronta && estado.desenhos > depoisDe;
    if (carregou) return { ...estado, ok: true };
    await page.waitForTimeout(150);
    estado = await page.evaluate(lerGrid).catch(() => estado); // a página pode estar navegando
  }
  return { ...estado, ok: false };
}

for (const tela of ROTAS) {
  test.describe(`${tela.rota}`, () => {
    test.use({ storageState: arquivoSessao(tela.modulo) });

    test(`${tela.nome}: padrão de listagem`, async ({ page }, info) => {
      const celular = info.project.name === 'celular';
      const regra = (texto) => `[${tela.nome} · ${tela.rota}] Regra: ${texto}`;
      const naoSeAplica = (marca, oQue) => {
        if (!tela[marca]) return false;
        info.annotations.push({ type: 'não se aplica', description: `${oQue}: ${tela[marca]}` });
        return true;
      };

      // ---- Coletores: erro de JS, respostas 5xx (front, proxy /api/request e API) e alertas do navegador ----
      const { hostname } = new URL(info.project.use.baseURL);
      const errosJs = [];
      const respostas5xx = [];
      const alertas = [];
      const requisicoes = [];
      page.on('pageerror', (erro) => errosJs.push(String(erro.message || erro).split('\n')[0]));
      page.on('response', (resposta) => {
        if (resposta.status() < 500) return;
        const endereco = new URL(resposta.url());
        if (endereco.hostname !== hostname) return; // só o Maestria ERP e a API dele (wiki, chat etc. ficam de fora)
        if (endereco.search.includes('debugbar')) return; // barra de depuração do CodeIgniter (só existe em desenvolvimento)
        const pedido = resposta.request();
        let detalhe = '';
        if (/\/api\/request/.test(endereco.pathname)) {
          try { const corpo = JSON.parse(pedido.postData() || '{}'); detalhe = ` → ${corpo.method || ''} ${corpo.url || ''}`; } catch (e) { /* sem corpo */ }
        }
        const item = { texto: `${resposta.status()} ${pedido.method()} ${endereco.port ? ':' + endereco.port : ''}${endereco.pathname}${detalhe} (${pedido.resourceType()})` };
        respostas5xx.push(item);
        // Começo da resposta, para a mensagem dizer qual foi o erro
        resposta.text().then((corpo) => {
          const trecho = corpo.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
          if (trecho) item.texto += ` «${trecho}»`;
        }).catch(() => {});
      });
      page.on('request', (pedido) => requisicoes.push(pedido));
      // O DataTables avisa erro de carga com alert(): registra e fecha, para o teste não travar
      page.on('dialog', async (dialogo) => {
        alertas.push(`${dialogo.type()}: ${dialogo.message().slice(0, 200)}`);
        await dialogo.dismiss().catch(() => {});
      });
      // O modal de Novidades (aberto ao entrar num módulo com novidade não vista) fica por cima da tela e
      // intercepta os cliques: responde "sem novidades", sem marcar nada como visto (o teste é só leitura)
      await page.route('**/novidade/pendentes*', (rota) => rota.fulfill({ json: { data: [] } }));

      // ---- 1. Abertura ----
      await test.step('Abre com HTTP 200, sem voltar para o login', async () => {
        // Preparação da aba pedida pela rota (ex.: abrir na visão em lista): gravada só na primeira abertura
        if (tela.sessionStorage) {
          await page.addInitScript((itens) => {
            if (sessionStorage.getItem('__teste_preparado')) return;
            Object.entries(itens).forEach(([chave, valor]) => sessionStorage.setItem(chave, valor));
            sessionStorage.setItem('__teste_preparado', '1');
          }, tela.sessionStorage);
        }
        const resposta = await page.goto(tela.rota, { waitUntil: 'domcontentloaded' });
        const caminho = new URL(page.url()).pathname.replace(/^\/+|\/+$/g, '');
        // Sem sessão ou sem módulo não há o que conferir: interrompe o teste desta tela
        expect(caminho, regra(`a tela tem de abrir na própria rota, mas foi parar em "${caminho}" (login, módulos ou acesso negado)`)).toBe(tela.rota);
        expect.soft(resposta && resposta.status(), regra('a página tem de responder HTTP 200')).toBe(200);
        if (tela.telaInicial) {
          expect.soft(await page.locator('.tela-inicial').count(), regra('a tela inicial tem de usar <div class="tela-inicial">')).toBe(1);
        } else {
          expect.soft(await page.locator('.content.tela').count(), regra('a página tem de usar <div class="content tela">')).toBe(1);
        }
      });

      // ---- Tela inicial de módulo (sem grid): cabeçalho com Ajuda; o resto do padrão de listagem não se aplica ----
      if (naoSeAplica('telaInicial', 'Padrão de listagem (grid, busca, colunas, filtro avançado, exportação)')) {
        await test.step('Tela inicial: cabeçalho com título e botão Ajuda', async () => {
          const topo = page.locator('.ti-cabecalho').first();
          await expect.soft(topo.locator('h1').first(), regra('o cabeçalho .ti-cabecalho tem de ter o título em <h1>')).toHaveText(/\S/);
          const ajuda = topo.locator('a.btn-ajuda');
          expect.soft(await ajuda.count(), regra('botão "Ajuda" no cabeçalho, criado por botao_ajuda()')).toBe(1);
          if (await ajuda.count()) {
            await expect.soft(ajuda.first(), regra('o botão "Ajuda" tem de abrir o post da wiki (slug saxweb-...)'))
              .toHaveAttribute('href', /xkeysti\.com\.br\/wiki\/sax(web|app)-[^/]+\//);
          }
          await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {}); // os números da tela
        });
      }

      // ---- 2. Cabeçalho ----
      const cabecalho = page.locator('.tela-cabecalho').first();
      const menuExportar = cabecalho.locator('.dropdown-toggle', { hasText: 'Exportar' }).first();
      await test.step('Cabeçalho com título, botão Ajuda e menu Exportar', async () => {
        if (tela.telaInicial) return;
        await expect.soft(cabecalho, regra('cabeçalho .tela-cabecalho visível')).toBeVisible();
        await expect.soft(cabecalho.locator('h1').first(), regra('o cabeçalho tem de ter o título em <h1>')).toHaveText(/\S/);
        const ajuda = cabecalho.locator('a.btn-ajuda');
        expect.soft(await ajuda.count(), regra('botão "Ajuda" no cabeçalho, criado por botao_ajuda()')).toBe(1);
        if (await ajuda.count()) {
          await expect.soft(ajuda.first(), regra('o botão "Ajuda" tem de abrir o post da wiki (slug saxweb-...)'))
            .toHaveAttribute('href', /xkeysti\.com\.br\/wiki\/sax(web|app)-[^/]+\//);
        }
        if (!naoSeAplica('semExportar', 'Menu Exportar')) {
          const outros = (await cabecalho.locator('.dropdown-toggle').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
          expect.soft(await menuExportar.count(), regra(`menu "Exportar" no cabeçalho (menus encontrados: ${outros.join(', ') || 'nenhum'})`)).toBe(1);
        }
      });

      // ---- Celular: rolagem lateral e painel em tela cheia ----
      const semRolagemLateral = async (onde) => {
        const medida = await page.evaluate(() => {
          const raiz = document.documentElement;
          // Quem passa da largura da tela (para a mensagem apontar o culpado)
          const culpados = [...document.querySelectorAll('body *')]
            .filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > raiz.clientWidth + 1)
            .slice(0, 3)
            .map((e) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.classList.length ? '.' + [...e.classList].slice(0, 3).join('.') : ''}`);
          return { rolagem: raiz.scrollWidth, largura: raiz.clientWidth, culpados };
        });
        expect.soft(medida.rolagem, regra(`no celular não pode haver rolagem lateral: ${onde} tem ${medida.rolagem}px `
          + `para ${medida.largura}px de tela (passam da largura: ${medida.culpados.join(', ') || 'não identificado'})`)).toBeLessThanOrEqual(medida.largura);
      };
      // Painel que abre em tela cheia por cima da listagem (ex.: alteração dinâmica): o usuário precisa fechá-lo para
      // chegar aos filtros, à troca Grade / Cards e à grid
      if (celular && tela.fecharNoCelular) {
        await test.step('Celular: fecha o painel em tela cheia para chegar à listagem', async () => {
          const fechar = page.locator(tela.fecharNoCelular);
          await expect(fechar, regra(`no celular a tela tem de abrir com o painel e o botão de fechar (${tela.fecharNoCelular})`)).toBeVisible();
          await semRolagemLateral('a página, com o painel aberto,');
          await fechar.click();
          await expect(fechar, regra('o botão "Fechar" tem de fechar o painel e mostrar a listagem')).toBeHidden();
        });
      }

      // ---- 3. Grid ----
      let grid = { ok: false, total: null };
      await test.step('Grid table.grid-padrao termina de carregar', async () => {
        if (tela.telaInicial) return;
        // Tela com duas formas de exibição (Grade / Cards) pode abrir em cartões no celular: passa para a grade
        const verGrade = page.locator('.alternar-visao [data-visao="grade"]:not(.active)');
        if (await verGrade.count()) {
          await page.locator('table.grid-padrao').first().waitFor({ state: 'attached', timeout: ESPERA_GRID }).catch(() => {});
          if (!(await page.evaluate(lerGrid)).visivel && await verGrade.isVisible()) await verGrade.click();
        }
        grid = await esperarGrid(page);
        expect.soft(grid.existe, regra('a tela tem de ter <table class="table grid-padrao">')).toBe(true);
        expect.soft(grid.ok, regra(`a grid tem de terminar de carregar em ${ESPERA_GRID / 1000}s `
          + `(visível: ${grid.visivel}, DataTables: ${grid.dataTable}, carregada: ${grid.pronta})`)).toBe(true);
      });
      const totalInicial = grid.total;

      // ---- 4. Caixas de seleção (antes de mexer nos filtros, com os registros iniciais) ----
      await test.step('Primeira coluna com caixa de seleção e "marcar todos"', async () => {
        if (tela.telaInicial) return;
        if (naoSeAplica('semSelecao', 'Caixas de seleção')) return;
        if (!grid.ok) { expect.soft(false, regra('seleção não conferida: a grid não carregou')).toBe(true); return; }
        expect.soft(grid.marcarTodos, regra('o cabeçalho da primeira coluna tem de ter a caixa "marcar todos"')).toBe(true);
        if (grid.linhas > 0) {
          expect.soft(grid.caixaNaLinha, regra(`a primeira coluna de cada linha tem de ser a caixa de seleção (veio "${grid.primeiraColuna}")`)).toBe(true);
        } else {
          info.annotations.push({ type: 'sem dados no demo', description: 'A grid veio vazia: a caixa de seleção das linhas não foi conferida (só a do cabeçalho).' });
        }
      });

      // ---- 5. Celular: sem rolagem lateral ----
      if (celular) {
        await test.step('Celular (390px): sem rolagem lateral', async () => {
          await semRolagemLateral('a página');
        });
      }

      // ---- 6. Busca e Limpar ----
      const campoBusca = page.locator('.tela-filtros input[type="search"]:visible').first();
      const botaoLimpar = page.locator('#btnLimparFiltros, .tela-filtros button:has-text("Limpar")').first();
      await test.step('Busca: digitar recarrega a grid', async () => {
        if (tela.telaInicial) return;
        if (naoSeAplica('semBusca', 'Campo de busca')) return;
        await expect.soft(campoBusca, regra('campo de busca (input type="search") em .tela-filtros')).toBeVisible();
        if (!grid.ok || !(await campoBusca.isVisible())) return;
        const antes = (await page.evaluate(lerGrid)).desenhos;
        const pedidosAntes = requisicoes.length;
        await campoBusca.fill(TEXTO_BUSCA);
        const depois = await esperarGrid(page, antes);
        expect.soft(depois.ok, regra(`digitar na busca tem de recarregar a grid sozinha (não recarregou em ${ESPERA_GRID / 1000}s)`)).toBe(true);
        if (depois.ok && depois.servidor) {
          // Grid paginada no servidor: o texto digitado tem de ir na requisição
          const levouTexto = requisicoes.slice(pedidosAntes).some((p) => `${p.url()} ${p.postData() || ''}`.includes(TEXTO_BUSCA));
          expect.soft(levouTexto, regra('a busca tem de enviar o texto digitado na requisição da grid')).toBe(true);
        }
        grid = depois.ok ? depois : grid;
      });

      await test.step('Limpar: restaura os filtros e a grid', async () => {
        if (tela.telaInicial) return;
        if (naoSeAplica('semLimpar', 'Botão Limpar')) return;
        await expect.soft(botaoLimpar, regra('botão "Limpar" na barra de filtros (#btnLimparFiltros)')).toBeVisible();
        if (!grid.ok || !(await botaoLimpar.isVisible())) return;
        const antes = (await page.evaluate(lerGrid)).desenhos;
        await botaoLimpar.click();
        const depois = await esperarGrid(page, antes);
        expect.soft(depois.ok, regra('"Limpar" tem de recarregar a grid')).toBe(true);
        if (await campoBusca.count()) await expect.soft(campoBusca, regra('"Limpar" tem de esvaziar o campo de busca')).toHaveValue('');
        if (depois.ok && totalInicial !== null) {
          expect.soft(depois.total, regra(`"Limpar" tem de voltar ao padrão da tela: abriu com ${totalInicial} registro(s) e, depois de limpar, ficou com ${depois.total}`)).toBe(totalInicial);
        }
        grid = depois.ok ? depois : grid;
      });

      // ---- 7. Colunas ----
      await test.step('Botão "Colunas" abre o seletor de colunas', async () => {
        if (tela.telaInicial) return;
        if (naoSeAplica('semColunas', 'Botão Colunas')) return;
        const botao = page.locator('#btnColunasGrid');
        expect.soft(await botao.count(), regra('botão "Colunas" na barra de filtros (#btnColunasGrid)')).toBe(1);
        if (!(await botao.count())) return;
        await botao.click();
        const modal = page.locator('#modal-colunas-grid');
        await expect.soft(modal, regra('o botão "Colunas" tem de abrir o seletor (abrirSeletorColunas)')).toBeVisible();
        if (await modal.isVisible()) {
          expect.soft(await modal.locator('#lista_colunas_grid input[type="checkbox"]').count(), regra('o seletor de colunas tem de listar as colunas da tela')).toBeGreaterThan(0);
          await modal.locator('[data-dismiss="modal"]', { hasText: 'Cancelar' }).click(); // fecha sem gravar
          await expect(modal, regra('o seletor de colunas tem de fechar em "Cancelar"')).toBeHidden();
        }
      });

      // ---- 8. Filtro avançado ----
      await test.step('Botão "Filtro avançado" abre o painel', async () => {
        if (tela.telaInicial) return;
        if (naoSeAplica('semFiltroAvancado', 'Filtro avançado')) return;
        const botao = page.locator('#btnFiltroAvancado');
        expect.soft(await botao.count(), regra('botão "Filtro avançado" na barra de filtros (#btnFiltroAvancado)')).toBe(1);
        if (!(await botao.count())) return;
        await botao.click();
        const painel = page.locator('#painel_filtro_avancado');
        await expect.soft(painel, regra('o botão "Filtro avançado" tem de abrir o painel #painel_filtro_avancado')).toBeVisible();
        await expect.soft(painel, regra('o painel do filtro avançado tem de trazer os campos (catálogo da API)')).not.toBeEmpty();
        if (await painel.isVisible()) {
          // Fecha sem aplicar. O painel abre com a lista de campos (select2) por cima do botão: Esc fecha a
          // lista e o clique vai direto no botão
          await page.keyboard.press('Escape');
          await botao.evaluate((b) => b.click());
          await expect.soft(painel, regra('o botão "Filtro avançado" tem de fechar o painel no segundo clique')).toBeHidden();
        }
      });

      // ---- 9. Exportação ----
      await test.step('Menu Exportar com XLSX, CSV e PDF', async () => {
        if (tela.telaInicial) return;
        if (tela.semExportar) return;
        for (const formato of ['xlsx', 'csv', 'pdf']) {
          expect.soft(await cabecalho.locator(`[data-formato="${formato}"]`).count(),
            regra(`o menu Exportar do cabeçalho tem de ter o item ${formato.toUpperCase()} (data-formato="${formato}")`)).toBeGreaterThan(0);
        }
      });

      // Baixa o CSV só no desktop (o arquivo é o mesmo no celular) e só quando sai na hora
      if (!celular && !tela.semExportar && !tela.telaInicial) {
        await test.step('Exportar CSV baixa um arquivo com conteúdo', async () => {
          if (naoSeAplica('semBaixarCsv', 'Baixar o CSV')) return;
          const itemCsv = cabecalho.locator('[data-formato="csv"]').first();
          if (!grid.ok || !(await menuExportar.count()) || !(await itemCsv.count())) return; // já apontado acima
          if (grid.total !== null && grid.total > LIMITE_EXPORTACAO_NA_HORA) {
            info.annotations.push({ type: 'CSV não baixado', description: `${grid.total} registros: acima de ${LIMITE_EXPORTACAO_NA_HORA} a exportação é agendada (gravaria uma notificação).` });
            return;
          }
          await menuExportar.click();
          const espera = page.waitForEvent('download', { timeout: 30_000 }).catch(() => null);
          await itemCsv.click();
          const arquivo = await espera;
          // Sem download: mostra o aviso que a tela abriu no lugar (se abriu) e onde a página ficou
          const aviso = arquivo ? '' : (await page.locator('.swal2-popup:visible, body:not(:has(.tela-cabecalho))').first().innerText({ timeout: 2000 }).catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 160);
          expect.soft(!!arquivo, regra(`"Exportar > CSV" tem de baixar o arquivo: não baixou em 30s, a página ficou em ${new URL(page.url()).pathname}${aviso ? ` com a mensagem «${aviso}»` : ''}`)).toBe(true);
          if (!arquivo) return;
          const caminho = await arquivo.path();
          const tamanho = caminho ? fs.statSync(caminho).size : 0;
          expect.soft(arquivo.suggestedFilename(), regra('o arquivo exportado tem de ter extensão .csv')).toMatch(/\.csv$/i);
          expect.soft(tamanho, regra('o CSV exportado não pode vir vazio')).toBeGreaterThan(0);
        });
      }

      // ---- 10. Erros acumulados durante tudo o que foi feito na tela ----
      await test.step('Sem erro de JavaScript, sem resposta 5xx e sem alerta de erro', async () => {
        await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {}); // respostas ainda a caminho
        expect.soft(errosJs, regra(`a tela não pode ter erro de JavaScript: ${errosJs.join(' | ')}`)).toEqual([]);
        // A barra de depuração do CodeIgniter (ambiente de desenvolvimento) às vezes falha ao apagar o próprio
        // histórico quando há várias telas abertas ao mesmo tempo: é ruído do ambiente, não defeito da tela
        const ruido = respostas5xx.filter((r) => /writable\/debugbar/.test(r.texto));
        if (ruido.length) info.annotations.push({ type: 'ruído do ambiente', description: `Ignorado: ${ruido.map((r) => r.texto).join(' | ').slice(0, 300)}` });
        const lista5xx = respostas5xx.filter((r) => !ruido.includes(r)).map((r) => r.texto);
        expect.soft(lista5xx, regra(`nenhuma requisição pode responder 5xx: ${lista5xx.join(' | ')}`)).toEqual([]);
        expect.soft(alertas, regra(`a tela não pode abrir alerta do navegador (erro de carga da grid): ${alertas.join(' | ')}`)).toEqual([]);
      });
    });
  });
}
