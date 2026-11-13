// Sessão de supervisor do ambiente de demonstração, sem passar pela tela de login.
//
// O demo tem o script api/demo/sessao.sh, que grava no container do front uma sessão do CodeIgniter já
// logada (usuário "Demonstração", supervisor) com o módulo escolhido. Aqui ele é chamado uma vez para cada
// módulo e o cookie vira um "estado de sessão" do Playwright (.sessao/modulo-<id>.json).
//
// Por que uma sessão por módulo: o módulo selecionado fica na sessão do servidor. Se todos os testes
// dividissem a mesma sessão e trocassem de módulo abrindo /modulos/<id>, os testes em paralelo trocariam o
// módulo uns dos outros. Com uma sessão para cada módulo ninguém precisa trocar nada.
const { execFileSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const URL_BASE = (process.env.SAXWEB_URL || 'http://localhost:8095').replace(/\/+$/, '');
// Pasta api/demo (padrão: repositório "api" ao lado do saxweb3.0)
const PASTA_DEMO = process.env.SAXWEB_DEMO_DIR || path.resolve(__dirname, '..', '..', '..', 'api', 'demo');
const PASTA_SESSAO = path.join(__dirname, '.sessao');
const COOKIE = process.env.SAXWEB_COOKIE || 'ci_session';
const USUARIO = process.env.SAXWEB_USUARIO || '1'; // 1 = Demonstração (supervisor)

function arquivoSessao(modulo) {
  return path.join(PASTA_SESSAO, `modulo-${modulo}.json`);
}

/** Cria a sessão do supervisor no módulo e grava o estado para os testes. Não imprime o identificador. */
function criarSessao(modulo) {
  const script = path.join(PASTA_DEMO, 'sessao.sh');
  if (!fs.existsSync(script)) {
    throw new Error(`Não achei ${script}. Informe a pasta do demo em SAXWEB_DEMO_DIR (ex.: /caminho/api/demo).`);
  }
  // O CodeIgniter 4.7 só aceita identificador de sessão com 32 caracteres hexadecimais
  const sid = crypto.randomBytes(16).toString('hex');
  try {
    execFileSync('bash', [script, sid, USUARIO, String(modulo)], { stdio: ['ignore', 'ignore', 'pipe'] });
  } catch (e) {
    throw new Error(`Falha ao criar a sessão do demo (módulo ${modulo}). O demo está no ar? (bash ${path.join(PASTA_DEMO, 'subir.sh')})\n${String(e.stderr || e.message).slice(0, 500)}`);
  }
  const { hostname } = new URL(URL_BASE);
  const estado = {
    cookies: [{ name: COOKIE, value: sid, domain: hostname, path: '/', expires: -1, httpOnly: true, secure: false, sameSite: 'Lax' }],
    origins: [],
  };
  fs.mkdirSync(PASTA_SESSAO, { recursive: true });
  fs.writeFileSync(arquivoSessao(modulo), JSON.stringify(estado));
  return arquivoSessao(modulo);
}

module.exports = { URL_BASE, PASTA_SESSAO, arquivoSessao, criarSessao };
