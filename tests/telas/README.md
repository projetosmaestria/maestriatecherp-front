# Teste automatizado das telas de listagem

Teste genérico, feito com [Playwright](https://playwright.dev/), que abre cada tela de listagem do SAX Web e
confere as regras do **Padrão visual de telas** (ver `CLAUDE.md` na raiz). O relatório serve de lista de
pendências: cada falha diz a tela e a regra violada.

Roda contra o **ambiente de demonstração** (dados fictícios, `api/demo/`), nunca contra a base de testes. É
**só leitura**: não cria, altera nem exclui registros.

## O que é conferido em cada tela

| Passo | Regra |
|---|---|
| Abertura | HTTP 200, na própria rota (sem voltar para o login, módulos ou "Acesso Negado"), com `<div class="content tela">` |
| Cabeçalho | `.tela-cabecalho` com `<h1>`, botão **Ajuda** (link da wiki) e menu **Exportar** |
| Grid | `<table class="table grid-padrao">` que termina de carregar |
| Seleção | primeira coluna com caixa de seleção e "marcar todos" no cabeçalho |
| Celular | sem rolagem lateral em 390px (só no projeto `celular`) |
| Busca | digitar no campo de busca recarrega a grid; nas grids paginadas no servidor, o texto vai na requisição |
| Limpar | o botão "Limpar" esvazia a busca e a grid volta ao total com que abriu |
| Colunas | `#btnColunasGrid` abre o seletor de colunas, com as colunas da tela |
| Filtro avançado | `#btnFiltroAvancado` abre (e fecha) o painel `#painel_filtro_avancado` |
| Exportar | o menu tem XLSX, CSV e PDF; no projeto `desktop`, baixa o CSV e confere que o arquivo não veio vazio (acima de 1.000 registros não baixa, porque a tela agenda a exportação) |
| Erros | nenhum erro de JavaScript, nenhuma resposta 5xx (front, proxy `/api/request` e API) e nenhum alerta do navegador durante tudo isso |

Cada tela roda em dois projetos: `desktop` (1440×900) e `celular` (390×844).

## Instalar (uma vez)

```bash
cd tests/telas
npm install
npx playwright install chromium   # dispensável com o Google Chrome instalado (ver SAXWEB_NAVEGADOR)
```

Com o Google Chrome já instalado na máquina não é preciso baixar o Chromium do Playwright: rode com
`SAXWEB_NAVEGADOR=chrome` (ou `npm run chrome`).

## Subir o ambiente de demonstração

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8095/auth   # 200 = já está no ar
bash /Users/rodneyfarias/api/demo/subir.sh                            # sobe a API (3030) e o front (8095)
```

Se os bancos `demo_*` ainda não existem, use `api/demo/recriar.sh` (ver `api/demo/README.md`).

O teste não passa pela tela de login: antes de começar, `preparar-sessao.js` chama `api/demo/sessao.sh` e
cria uma sessão do supervisor "Demonstração" para cada módulo (Vendas, Compras, Financeiro...). O cookie
fica em `.sessao/` (fora do git) e vale só para o navegador do próprio Playwright.

## Rodar

```bash
cd tests/telas
npx playwright test                              # tudo (≈ 250 testes, poucos minutos)
npx playwright test --project=desktop            # só o desktop
npx playwright test -g "general/providers"       # uma tela só (pela rota)
npx playwright test -g "general/providers" --project=celular --retries=0
npx playwright test -g "financial/"              # todas as telas de um grupo de rotas
npx playwright test --headed -g "general/brands" # vendo o navegador
```

Variáveis (todas opcionais):

| Variável | Padrão | Para quê |
|---|---|---|
| `SAXWEB_URL` | `http://localhost:8095` | endereço do front a testar |
| `SAXWEB_DEMO_DIR` | `../../../api/demo` | pasta do `sessao.sh` do demo |
| `SAXWEB_WORKERS` | `6` | telas abertas ao mesmo tempo |
| `SAXWEB_USUARIO` | `1` | colaborador do demo (1 = supervisor) |
| `SAXWEB_NAVEGADOR` | (Chromium do Playwright) | `chrome` ou `msedge` usa o navegador instalado na máquina |
| `SAXWEB_COOKIE` | `ci_session` | nome do cookie de sessão do front (o `session.cookieName` do `.env` dele) |

O modal de Novidades não atrapalha: o teste responde "sem novidades" à consulta dele, sem marcar nada como visto.

## Ler o resultado

```bash
node resumo.js            # regra → telas que a violam (com a evidência)
node resumo.js --telas    # tela → regras violadas
npx playwright show-report relatorio   # relatório HTML, com print, passos e trace de cada falha
```

- No relatório HTML, cada tela mostra os passos na ordem da tabela acima; o passo com erro traz a mensagem
  `[Tela · rota] Regra: ...` com a evidência (o que veio no lugar, a requisição que respondeu 500 etc.).
- Um teste que falha é repetido uma vez. "Flaky" (instável) quer dizer que passou na segunda tentativa.
- Anotações do teste: **não se aplica** (marcação do `rotas.js`, com o motivo), **sem dados no demo** (grid
  vazia, a caixa de seleção das linhas não foi conferida), **CSV não baixado** (mais de 1.000 registros) e
  **ruído do ambiente** (falha da barra de depuração do CodeIgniter, ignorada).
- **Falha é pendência da tela, não do teste**: corrija a tela. Não mascare a regra no teste.

## Acrescentar uma tela (obrigatório ao criar ou refazer uma listagem)

1. Abra `rotas.js` e acrescente uma linha no bloco do módulo:

   ```js
   { rota: 'general/minha_tela', modulo: 1, nome: 'Minha tela' },
   ```

   - `rota`: o caminho de `app/Config/Routes.php`, sem barra no início;
   - `modulo`: o módulo em cujo menu a tela está — 1 Venda e Faturamento, 2 Compra e Estoque, 3 Financeiro, 4 Contábil e Escrita,
     7 Projetos, 8 Imobiliária, 9 PPCP, 11 Parâmetros e Configurações;
   - `nome`: o nome da tela no menu.
2. Se alguma regra **não se aplica** à tela, marque com o motivo (ele aparece no relatório):
   `semBusca`, `semLimpar`, `semColunas`, `semFiltroAvancado`, `semExportar`, `semSelecao`, `semBaixarCsv`.
   Tela inicial de módulo (`.tela-inicial`, sem grid): `telaInicial: 'motivo'` confere só a abertura, o cabeçalho com
   Ajuda, o celular sem rolagem lateral e os erros (ex.: `project/home`).

   ```js
   { rota: 'general/minha_tela', modulo: 1, nome: 'Minha tela', semSelecao: 'consulta sem ação sobre os registros' },
   ```

   Marcação não é para esconder pendência: recurso obrigatório que ainda falta continua falhando até ser feito.
   Tela que no celular abre com um painel em tela cheia por cima da listagem: `fecharNoCelular: '#botao'`, o botão que
   fecha o painel (ex.: as alterações dinâmicas do Financeiro). O teste confere que ele fecha e segue com a listagem.
3. Garanta que o demo tem registros para a tela (`api/demo/gerar_dados.js`); com a grid vazia, parte das
   conferências fica sem evidência.
4. Rode só ela: `npx playwright test -g "general/minha_tela"`.

Para conferir se alguma listagem do menu ficou de fora:

```bash
node levantar.js          # abre todas as telas do menu no demo e compara com o rotas.js
```

Telas do menu que têm `grid-padrao` mas não são listagens (painéis do CRM, relatórios, utilitários e telas
de operação) ficam em `FORA_DO_TESTE`, no fim do `rotas.js`, cada uma com o motivo.

## Arquivos

| Arquivo | Para quê |
|---|---|
| `rotas.js` | as telas percorridas (e as que ficam de fora, com o motivo) |
| `listagens.spec.js` | o teste, um por tela, com um passo para cada regra |
| `balanco.spec.js` | Balanço patrimonial: totais das duas datas, detalhe, conferência do plano, exportação e celular |
| `dre.spec.js` | DRE contábil: subtotais, conta sem linha, contas da linha, períodos, exportação, linhas do DRE e celular |
| `playwright.config.js` | endereço, projetos `desktop` e `celular`, relatório e repetição |
| `preparar-sessao.js`, `sessao.js` | sessão de supervisor do demo, uma por módulo |
| `resumo.js` | resumo da última execução por regra ou por tela |
| `levantar.js` | levantamento das listagens a partir do menu, para manter o `rotas.js` em dia |

## Limitações

- Confere a presença e o funcionamento básico de cada recurso, não o conteúdo (colunas certas, valores,
  PDF/XLSX gerados, prévia do registro, "Mais ações", permissões de usuário sem supervisor).
- Grid vazia no demo: busca, "Limpar" e seleção passam sem prova real. Acrescente dados em `api/demo/`.
- O demo roda o CodeIgniter em modo de desenvolvimento; a barra de depuração pode responder 500 quando há
  muitas telas abertas ao mesmo tempo. O teste ignora essas respostas e a repetição cobre o resto.
