// Listagens dos módulos contratados à parte instalados ao lado do front (repositório saxweb-modulos), para o teste
// genérico (rotas.js). Cada módulo lista as telas dele em <pasta>/web/testes/rotas_telas.js, no mesmo formato de rotas.js
// ({ rota, modulo, nome, ...marcações }), com o número do módulo dele (o do web/modulo.php). Sem a pasta, nenhuma tela entra.
// A pasta vem de MODULOS_DIR (relativa à raiz do front ou absoluta), como no front; padrão ../saxweb-modulos.
// O demo precisa estar com o módulo licenciado (ex.: FOOD_ATIVO=S bash api/demo/subir.sh).
const fs = require('fs');
const path = require('path');

module.exports = function rotasDosModulos() {
  const raiz = path.resolve(__dirname, '../..');
  const informada = process.env.MODULOS_DIR;
  if (informada !== undefined && String(informada).trim() === '') return [];
  const pasta = path.resolve(raiz, informada || '../saxweb-modulos');
  let entradas = [];
  try { entradas = fs.readdirSync(pasta, { withFileTypes: true }); } catch (e) { return []; }
  const rotas = [];
  for (const e of entradas) {
    if (!e.isDirectory() || e.name.startsWith('.')) continue;
    const arquivo = path.join(pasta, e.name, 'web', 'testes', 'rotas_telas.js');
    if (!fs.existsSync(arquivo)) continue;
    try {
      const lista = require(arquivo);
      for (const r of Array.isArray(lista) ? lista : []) {
        if (r && r.rota && Number(r.modulo) > 0 && r.nome) rotas.push({ ...r, nome: `${r.nome} (${e.name})` });
      }
    } catch (erro) {
      console.error(`[Módulos] Rotas de teste de ${e.name} ignoradas:`, erro.message);
    }
  }
  return rotas;
};
