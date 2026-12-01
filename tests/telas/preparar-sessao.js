// Preparação (global setup): confere se o demo está no ar e cria uma sessão de supervisor para cada módulo
// usado em rotas.js (ver sessao.js). Os testes abrem as telas já logados, sem passar pela tela de login.
const { request } = require('@playwright/test');
const ROTAS = require('./rotas');
const { URL_BASE, criarSessao, arquivoSessao } = require('./sessao');

module.exports = async () => {
  const modulos = [...new Set(ROTAS.map((r) => r.modulo))];
  for (const modulo of modulos) criarSessao(modulo);

  // Confere uma sessão de verdade: uma tela protegida tem de abrir sem cair no login
  const api = await request.newContext({ baseURL: URL_BASE + '/', storageState: arquivoSessao(modulos[0]) });
  let resposta;
  try {
    resposta = await api.get(ROTAS[0].rota, { maxRedirects: 0 });
  } catch (e) {
    throw new Error(`O front do demo não respondeu em ${URL_BASE}. Suba o ambiente: bash api/demo/subir.sh\n${e.message}`);
  } finally {
    await api.dispose();
  }
  if (resposta.status() !== 200) {
    throw new Error(`A sessão do demo não foi aceita: ${ROTAS[0].rota} respondeu ${resposta.status()} `
      + `(${resposta.headers().location || 'sem redirecionamento'}). Confira o api/demo/sessao.sh e o nome do cookie.`);
  }
};
