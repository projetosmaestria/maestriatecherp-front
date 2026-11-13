// Resumo da última execução, agrupado por regra violada (lê resultados/resultado.json, gravado pelo teste).
//   node resumo.js            regra → telas (com o projeto: desktop, celular)
//   node resumo.js --telas    tela → regras
const fs = require('fs');
const path = require('path');

const arquivo = path.join(__dirname, 'resultados', 'resultado.json');
if (!fs.existsSync(arquivo)) {
  console.error('Não achei resultados/resultado.json. Rode o teste antes: npx playwright test');
  process.exit(1);
}
const dados = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
const semCor = (t) => String(t || '').replace(/\u001b\[[0-9;]*m/g, '');

const contagem = {};
const porRegra = new Map();
const porTela = new Map();
(function percorrer(suites) {
  for (const suite of suites || []) {
    for (const spec of suite.specs || []) {
      for (const teste of spec.tests || []) {
        const projeto = teste.projectName;
        contagem[projeto] = contagem[projeto] || { passou: 0, falhou: 0, instavel: 0 };
        const situacao = teste.status === 'expected' ? 'passou' : teste.status === 'flaky' ? 'instavel' : 'falhou';
        contagem[projeto][situacao] += 1;
        if (situacao !== 'falhou') continue;
        const ultimo = teste.results[teste.results.length - 1];
        for (const erro of ultimo.errors || []) {
          const linha = semCor(erro.message).split('\n')[0].replace(/^Error:\s*/, '');
          const partes = linha.match(/^\[(.+?) · (.+?)\] Regra: (.*)$/);
          const tela = partes ? `${partes[2]} (${partes[1]})` : spec.title;
          const texto = partes ? partes[3] : linha;
          // Agrupa pela regra, sem a evidência (o que vem depois de ":" ou entre parênteses)
          const regra = texto.replace(/:.*$/, '').replace(/\s*\((?!#)[^)]*\)?\s*$/, '').trim();
          const evidencia = texto.length > regra.length ? texto.slice(regra.length).replace(/^[\s:]+/, '') : '';
          if (!porRegra.has(regra)) porRegra.set(regra, new Map());
          const telas = porRegra.get(regra);
          if (!telas.has(tela)) telas.set(tela, { projetos: new Set(), evidencia });
          telas.get(tela).projetos.add(projeto);
          if (!porTela.has(tela)) porTela.set(tela, new Set());
          porTela.get(tela).add(regra);
        }
      }
    }
    percorrer(suite.suites);
  }
})(dados.suites);

console.log('Resultado por projeto:');
for (const [projeto, c] of Object.entries(contagem)) {
  console.log(`  ${projeto}: ${c.passou} passaram, ${c.falhou} falharam${c.instavel ? `, ${c.instavel} instáveis (passaram na segunda tentativa)` : ''}`);
}
console.log(`Duração: ${Math.round((dados.stats && dados.stats.duration || 0) / 1000)}s\n`);

if (process.argv.includes('--telas')) {
  for (const [tela, regras] of [...porTela].sort()) console.log(`${tela}\n${[...regras].map((r) => `  - ${r}`).join('\n')}`);
} else {
  for (const [regra, telas] of [...porRegra].sort((a, b) => b[1].size - a[1].size)) {
    console.log(`■ ${regra} — ${telas.size} tela(s)`);
    for (const [tela, t] of [...telas].sort()) console.log(`    ${tela} [${[...t.projetos].join(', ')}]${t.evidencia ? ` → ${t.evidencia.slice(0, 220)}` : ''}`);
  }
}
