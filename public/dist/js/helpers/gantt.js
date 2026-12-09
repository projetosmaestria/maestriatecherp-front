/*
 * Gantt em SVG, sem biblioteca (gestão de projetos, etapa 4, decisão 15; CSS em dist/css/gantt.css).
 *
 *   const g = criarGantt(elemento, { aoMover, aoClicar });
 *   g.desenhar({ linhas, dependencias, periodo: { inicio, fim }, hoje, feriados, escala: 'dia'|'semana'|'mes',
 *                mostrarBase, mostrarCritico, tituloColuna });
 *
 * linhas: [{ id, tipo, nivel, titulo, subtitulo, link, inicio, fim, percentual, classe, critica, arrastavel, dica,
 *            base: { inicio, fim }, barras: [...] (tipo 'pessoa'), dias: [...] (tipo 'carga') }]
 *   tipo 'grupo'  linha de atividade (barra-resumo fina)        tipo 'mae'   tarefa com subtarefas (colchete)
 *   tipo 'tarefa' barra com o % concluído                       tipo 'marco' losango num dia
 *   tipo 'pessoa' barras das tarefas da pessoa em faixas         tipo 'carga' um quadrado por dia ({ data, classe, dica, texto })
 * dependencias: [{ de, para, tipo: 'TI'|'II'|'TT'|'IT', critica }] (ids das linhas)
 *
 * Arrastar (mouse ou caneta; no toque não arrasta — decisão 15): a barra inteira move as duas datas, a ponta direita
 * muda só o fim. Ao soltar chama aoMover(linha, inicio, fim): a tela mostra a prévia e devolve true para manter (e
 * desenha de novo com os dados gravados) ou false para voltar a barra. Clique sem arrastar: aoClicar(linha, barra).
 */

const DIA_MS = 86400000;
const PX_DIA = { dia: 30, semana: 12, mes: 4 };
const ALTURA = 34;
const CAB = 46;
const NS = 'http://www.w3.org/2000/svg';
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export const paraDia = (s) => (s ? Math.round(Date.parse(`${String(s).slice(0, 10)}T00:00:00Z`) / DIA_MS) : null);
export const paraData = (n) => new Date(n * DIA_MS).toISOString().slice(0, 10);
export const dataBr = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '');
const diaSemana = (n) => new Date(n * DIA_MS).getUTCDay();
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function el(nome, atributos = {}, pai = null) {
    const e = document.createElementNS(NS, nome);
    for (const [k, v] of Object.entries(atributos)) if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v);
    if (pai) pai.appendChild(e);
    return e;
}

function dica(elemento, texto) {
    if (texto) el('title', {}, elemento).textContent = texto;
}

/** Distribui barras que se sobrepõem em faixas (linha da pessoa). */
function faixas(barras) {
    const fins = [];
    const ordenadas = [...barras].filter((b) => b.inicio && b.fim).sort((a, b) => paraDia(a.inicio) - paraDia(b.inicio));
    for (const b of ordenadas) {
        const ini = paraDia(b.inicio);
        let f = fins.findIndex((fim) => fim < ini);
        if (f < 0) { f = fins.length; fins.push(0); }
        fins[f] = paraDia(b.fim);
        b._faixa = f;
    }
    return Math.max(1, fins.length);
}

export function criarGantt(container, eventos = {}) {
    let estado = null;
    container.classList.add('gantt-area');

    function desenhar(dados) {
        estado = { ...dados, escala: PX_DIA[dados.escala] ? dados.escala : 'dia' };
        const px = PX_DIA[estado.escala];
        const linhas = estado.linhas || [];

        // Período visível: um pouco antes e depois, alinhado à semana (segunda) ou ao mês
        let d0 = paraDia(estado.periodo && estado.periodo.inicio) ?? paraDia(estado.hoje);
        let d1 = paraDia(estado.periodo && estado.periodo.fim) ?? d0 + 30;
        const hoje = paraDia(estado.hoje);
        if (hoje !== null && hoje < d0) d0 = hoje;
        if (hoje !== null && hoje > d1) d1 = hoje;
        d0 -= estado.escala === 'mes' ? 15 : 3;
        d1 += estado.escala === 'mes' ? 45 : estado.escala === 'semana' ? 21 : 10;
        if (estado.escala === 'semana') d0 -= (diaSemana(d0) + 6) % 7;
        if (estado.escala === 'mes') { const p = new Date(d0 * DIA_MS); d0 = paraDia(`${p.getUTCFullYear()}-${String(p.getUTCMonth() + 1).padStart(2, '0')}-01`); }
        estado.d0 = d0;
        const largura = (d1 - d0 + 1) * px;
        const x = (d) => (d - d0) * px;
        estado.x = x;
        estado.px = px;

        // Alturas (a linha da pessoa cresce com as faixas)
        let y = 0;
        estado.pos = linhas.map((l) => {
            let h = ALTURA;
            if (l.tipo === 'pessoa') h = Math.max(ALTURA, faixas(l.barras || []) * 16 + 12);
            if (l.tipo === 'carga') h = 26;
            if (l.tipo === 'grupo') h = 30;
            const p = { y, h };
            y += h;
            return p;
        });
        const altura = Math.max(y, ALTURA * 3);

        // Desenhar de novo (filtro, barra que voltou) mantém a rolagem; quem quiser outra posição chama rolarPara()
        const anterior = container.querySelector('.gantt');
        const rolagem = anterior ? { left: anterior.scrollLeft, top: anterior.scrollTop } : null;
        container.innerHTML = `<div class="gantt" role="region" aria-label="Cronograma">
            <div class="gantt-grade" style="width: calc(var(--gantt-esquerda) + ${largura}px)">
                <div class="gantt-canto">${esc(estado.tituloColuna || 'Tarefa')}</div>
                <div class="gantt-cabecalho"></div>
                <div class="gantt-nomes" role="list"></div>
                <div class="gantt-corpo"></div>
            </div>
        </div>`;
        const raiz = container.querySelector('.gantt');
        estado.raiz = raiz;

        // ---- Cabeçalho
        const cab = el('svg', { width: largura, height: CAB, class: 'gantt-svg-cab' }, container.querySelector('.gantt-cabecalho'));
        const linhaMeses = el('g', {}, cab);
        const linhaDias = el('g', {}, cab);
        let inicioGrupo = d0;
        const rotuloGrupo = (d) => {
            const p = new Date(d * DIA_MS);
            return estado.escala === 'mes' ? String(p.getUTCFullYear()) : `${MESES[p.getUTCMonth()]} de ${p.getUTCFullYear()}`;
        };
        const chaveGrupo = (d) => { const p = new Date(d * DIA_MS); return estado.escala === 'mes' ? p.getUTCFullYear() : `${p.getUTCFullYear()}-${p.getUTCMonth()}`; };
        for (let d = d0; d <= d1 + 1; d++) {
            if (d === d1 + 1 || chaveGrupo(d) !== chaveGrupo(inicioGrupo)) {
                el('rect', { x: x(inicioGrupo), y: 0, width: (d - inicioGrupo) * px, height: 22, class: 'gantt-cab-grupo' }, linhaMeses);
                const t = el('text', { x: x(inicioGrupo) + 6, y: 15, class: 'gantt-cab-texto' }, linhaMeses);
                const largo = (d - inicioGrupo) * px;
                const r = rotuloGrupo(inicioGrupo);
                t.textContent = largo > r.length * 7 ? r : largo > 40 ? r.slice(0, 3) : '';
                inicioGrupo = d;
            }
        }
        for (let d = d0; d <= d1; d++) {
            const p = new Date(d * DIA_MS);
            if (estado.escala === 'dia') {
                const fds = [0, 6].includes(p.getUTCDay());
                el('rect', { x: x(d), y: 22, width: px, height: 24, class: `gantt-cab-dia${fds ? ' fds' : ''}${d === hoje ? ' hoje' : ''}` }, linhaDias);
                const t = el('text', { x: x(d) + px / 2, y: 33, class: 'gantt-cab-num', 'text-anchor': 'middle' }, linhaDias);
                t.textContent = p.getUTCDate();
                const s = el('text', { x: x(d) + px / 2, y: 43, class: 'gantt-cab-sem', 'text-anchor': 'middle' }, linhaDias);
                s.textContent = SEMANA[p.getUTCDay()];
            } else if (estado.escala === 'semana' && p.getUTCDay() === 1) {
                el('rect', { x: x(d), y: 22, width: 7 * px, height: 24, class: 'gantt-cab-dia' }, linhaDias);
                const t = el('text', { x: x(d) + 4, y: 38, class: 'gantt-cab-num' }, linhaDias);
                t.textContent = `${String(p.getUTCDate()).padStart(2, '0')}/${String(p.getUTCMonth() + 1).padStart(2, '0')}`;
            } else if (estado.escala === 'mes' && p.getUTCDate() === 1) {
                const dias = new Date(Date.UTC(p.getUTCFullYear(), p.getUTCMonth() + 1, 0)).getUTCDate();
                el('rect', { x: x(d), y: 22, width: dias * px, height: 24, class: 'gantt-cab-dia' }, linhaDias);
                const t = el('text', { x: x(d) + 4, y: 38, class: 'gantt-cab-num' }, linhaDias);
                t.textContent = MESES[p.getUTCMonth()].slice(0, 3);
            }
        }
        if (hoje !== null && hoje >= d0 && hoje <= d1) {
            const h = el('g', { class: 'gantt-hoje-cab' }, cab);
            el('rect', { x: x(hoje) + px / 2 - 17, y: 0, width: 34, height: 14, rx: 3 }, h);
            const t = el('text', { x: x(hoje) + px / 2, y: 10.5, 'text-anchor': 'middle' }, h);
            t.textContent = 'hoje';
        }

        // ---- Corpo
        const svg = el('svg', { width: largura, height: altura, class: 'gantt-svg' }, container.querySelector('.gantt-corpo'));
        const defs = el('defs', {}, svg);
        const seta = el('marker', { id: 'gantt-seta', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
        el('path', { d: 'M0,0 L8,4 L0,8 z', class: 'gantt-seta' }, seta);
        const setaCritica = el('marker', { id: 'gantt-seta-critica', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
        el('path', { d: 'M0,0 L8,4 L0,8 z', class: 'gantt-seta critica' }, setaCritica);

        const fundo = el('g', { class: 'gantt-fundo' }, svg);
        linhas.forEach((l, i) => {
            const p = estado.pos[i];
            el('rect', { x: 0, y: p.y, width: largura, height: p.h, class: `gantt-faixa${i % 2 ? ' par' : ''}${l.tipo === 'grupo' ? ' grupo' : ''}`, 'data-i': i }, fundo);
        });
        // Fins de semana e feriados
        if (estado.escala !== 'mes') {
            for (let d = d0; d <= d1; d++) {
                if ([0, 6].includes(diaSemana(d))) el('rect', { x: x(d), y: 0, width: px, height: altura, class: 'gantt-fds' }, fundo);
            }
        }
        for (const f of estado.feriados || []) {
            const a = Math.max(paraDia(f.inicio), d0);
            const b = Math.min(paraDia(f.fim), d1);
            if (a > b) continue;
            const r = el('rect', { x: x(a), y: 0, width: (b - a + 1) * px, height: altura, class: 'gantt-feriado' }, fundo);
            dica(r, `Feriado: ${f.descricao}${f.empresa_nome ? ` (${f.empresa_nome})` : ''} — ${dataBr(f.inicio)}${f.fim !== f.inicio ? ` a ${dataBr(f.fim)}` : ''}`);
        }
        if (hoje !== null && hoje >= d0 && hoje <= d1) el('line', { x1: x(hoje) + px / 2, x2: x(hoje) + px / 2, y1: 0, y2: altura, class: 'gantt-linha-hoje' }, fundo);

        const camadaDep = el('g', { class: 'gantt-dependencias' }, svg);
        const camadaBarras = el('g', { class: 'gantt-barras' }, svg);
        estado.barraPorId = new Map();
        linhas.forEach((l, i) => desenharLinha(camadaBarras, l, i));
        desenharDependencias(camadaDep);

        // ---- Coluna de nomes
        const nomes = container.querySelector('.gantt-nomes');
        nomes.style.height = `${altura}px`;
        nomes.innerHTML = linhas.map((l, i) => {
            const p = estado.pos[i];
            const icone = { grupo: 'fa-layer-group', mae: 'fa-folder-open', marco: 'fa-gem', pessoa: 'fa-user', carga: 'fa-chart-bar' }[l.tipo] || '';
            const titulo = l.link ? `<a href="${esc(l.link)}" class="gantt-nome-link">${esc(l.titulo)}</a>` : `<span>${esc(l.titulo)}</span>`;
            return `<div class="gantt-nome tipo-${esc(l.tipo)}${l.critica && estado.mostrarCritico ? ' critica' : ''}" role="listitem" data-i="${i}"
                style="top:${p.y}px;height:${p.h}px;padding-left:${8 + (Number(l.nivel) || 0) * 16}px" title="${esc(l.dica || l.titulo)}">
                ${icone ? `<i class="fas ${icone}" aria-hidden="true"></i>` : ''}
                <div class="gantt-nome-textos"><div class="gantt-nome-titulo">${titulo}</div>${l.subtitulo ? `<div class="gantt-nome-sub">${esc(l.subtitulo)}</div>` : ''}</div>
            </div>`;
        }).join('');

        // Realce da linha (nomes e barras)
        const realcar = (i, ligar) => raiz.querySelectorAll(`[data-i="${i}"]`).forEach((e) => e.classList.toggle('realce', ligar));
        raiz.addEventListener('mouseover', (e) => { const a = e.target.closest('[data-i]'); if (a) realcar(a.dataset.i, true); });
        raiz.addEventListener('mouseout', (e) => { const a = e.target.closest('[data-i]'); if (a) realcar(a.dataset.i, false); });
        if (rolagem) { raiz.scrollLeft = rolagem.left; raiz.scrollTop = rolagem.top; }
    }

    function desenharLinha(camada, l, i) {
        const { x, px } = estado;
        const p = estado.pos[i];
        const ini = paraDia(l.inicio);
        const fim = paraDia(l.fim);
        const g = el('g', { class: `gantt-linha tipo-${l.tipo} ${l.classe || ''}${l.critica && estado.mostrarCritico ? ' critica' : ''}`, 'data-i': i }, camada);

        if (l.tipo === 'carga') {
            for (const d of l.dias || []) {
                const n = paraDia(d.data);
                if (n < estado.d0) continue;
                const r = el('rect', { x: x(n) + 1, y: p.y + 4, width: Math.max(px - 2, 1), height: p.h - 8, rx: 2, class: `gantt-carga ${d.classe || ''}` }, g);
                dica(r, d.dica);
                if (estado.escala === 'dia' && d.texto) {
                    const t = el('text', { x: x(n) + px / 2, y: p.y + p.h / 2 + 4, 'text-anchor': 'middle', class: 'gantt-carga-texto' }, g);
                    t.textContent = d.texto;
                }
            }
            return;
        }
        if (l.tipo === 'pessoa') {
            for (const b of l.barras || []) {
                const a = paraDia(b.inicio);
                const z = paraDia(b.fim);
                if (a === null || z === null) continue;
                const yb = p.y + 6 + (b._faixa || 0) * 16;
                const r = el('rect', { x: x(a), y: yb, width: Math.max((z - a + 1) * px, 4), height: 13, rx: 3, class: `gantt-barra-pessoa ${b.classe || ''}`, 'data-barra': b.id }, g);
                dica(r, b.dica || b.titulo);
                r.addEventListener('click', () => eventos.aoClicar && eventos.aoClicar(l, b));
                if ((z - a + 1) * px > 60) {
                    const t = el('text', { x: x(a) + 4, y: yb + 10, class: 'gantt-texto-pessoa' }, g);
                    t.textContent = b.titulo;
                    t.style.pointerEvents = 'none';
                }
            }
            return;
        }
        if (ini === null || fim === null) {
            if (l.tipo !== 'grupo') {
                const t = el('text', { x: estado.x(paraDia(estado.hoje) ?? estado.d0) + 4, y: p.y + p.h / 2 + 4, class: 'gantt-sem-prazo' }, g);
                t.textContent = 'sem prazo';
            }
            return;
        }
        // Linha de base (barra fina embaixo)
        if (estado.mostrarBase && l.base && l.base.inicio && l.base.fim && l.tipo !== 'grupo') {
            const a = paraDia(l.base.inicio);
            const z = paraDia(l.base.fim);
            const r = el('rect', { x: x(a), y: p.y + p.h - 8, width: Math.max((z - a + 1) * px, 3), height: 4, rx: 1, class: 'gantt-base' }, g);
            dica(r, `Linha de base: ${dataBr(l.base.inicio)} a ${dataBr(l.base.fim)}`);
        }
        const larg = Math.max((fim - ini + 1) * px, 3);
        let barra;
        if (l.tipo === 'marco') {
            const cx = x(fim) + px / 2;
            const cy = p.y + p.h / 2 - 2;
            const t = Math.min(9, Math.max(6, px / 2.5));
            barra = el('polygon', { points: `${cx},${cy - t} ${cx + t},${cy} ${cx},${cy + t} ${cx - t},${cy}`, class: 'gantt-marco' }, g);
        } else if (l.tipo === 'mae' || l.tipo === 'grupo') {
            const yb = p.y + p.h / 2 - 5;
            barra = el('path', { d: `M${x(ini)},${yb + 10} L${x(ini)},${yb} L${x(ini) + larg},${yb} L${x(ini) + larg},${yb + 10} L${x(ini) + larg - 5},${yb + 5} L${x(ini) + 5},${yb + 5} Z`, class: l.tipo === 'grupo' ? 'gantt-grupo' : 'gantt-mae' }, g);
        } else {
            const yb = p.y + 8;
            const hb = p.h - 18;
            barra = el('rect', { x: x(ini), y: yb, width: larg, height: hb, rx: 4, class: 'gantt-barra' }, g);
            const pct = Math.min(Math.max(Number(l.percentual) || 0, 0), 100);
            if (pct > 0) el('rect', { x: x(ini), y: yb, width: larg * pct / 100, height: hb, rx: 4, class: 'gantt-progresso' }, g).style.pointerEvents = 'none';
            if (l.arrastavel) {
                const alca = el('rect', { x: x(ini) + larg - 6, y: yb, width: 6, height: hb, class: 'gantt-alca' }, g);
                alca.dataset.modo = 'fim';
                ligarArraste(alca, l, i, 'fim');
            }
        }
        dica(barra, l.dica);
        if (l.arrastavel) { barra.classList.add('arrastavel'); ligarArraste(barra, l, i, 'mover'); } else barra.addEventListener('click', () => eventos.aoClicar && eventos.aoClicar(l));
        estado.barraPorId.set(String(l.id), { linha: l, i, ini, fim });
        // Título ao lado da barra (dia e semana)
        if (estado.escala !== 'mes' || l.tipo === 'marco') {
            const t = el('text', { x: x(fim) + px + 6, y: p.y + p.h / 2 + 4, class: 'gantt-texto' }, g);
            t.textContent = l.rotuloBarra || '';
        }
    }

    function desenharDependencias(camada) {
        if (!estado.dependencias) return;
        const { x, px } = estado;
        for (const d of estado.dependencias) {
            const a = estado.barraPorId.get(String(d.de));
            const b = estado.barraPorId.get(String(d.para));
            if (!a || !b) continue;
            const pa = estado.pos[a.i];
            const pb = estado.pos[b.i];
            const tipo = d.tipo || 'TI';
            const saiDoFim = tipo === 'TI' || tipo === 'TT';
            const chegaNoInicio = tipo === 'TI' || tipo === 'II';
            const x1 = saiDoFim ? x(a.fim) + px : x(a.ini);
            const x2 = chegaNoInicio ? x(b.ini) : x(b.fim) + px;
            const y1 = pa.y + pa.h / 2;
            const y2 = pb.y + pb.h / 2;
            const ax = x1 + (saiDoFim ? 8 : -8);
            const bx = x2 + (chegaNoInicio ? -8 : 8);
            const ym = y2 + (y2 > y1 ? -pb.h / 2 : pb.h / 2);
            const caminho = Math.abs(y2 - y1) < 2 ? `M${x1},${y1} L${x2},${y2}` : `M${x1},${y1} H${ax} V${ym} H${bx} V${y2} H${x2}`;
            const critica = d.critica && estado.mostrarCritico;
            el('path', { d: caminho, class: `gantt-dep${critica ? ' critica' : ''}`, 'marker-end': `url(#${critica ? 'gantt-seta-critica' : 'gantt-seta'})` }, camada);
        }
    }

    // ---- Arrastar
    function ligarArraste(alvo, linha, i, modo) {
        alvo.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            const { px } = estado;
            const ini = paraDia(linha.inicio);
            const fim = paraDia(linha.fim);
            const toque = e.pointerType === 'touch';
            const g = alvo.closest('g');
            const inicioX = e.clientX;
            let dias = 0;
            let moveu = false;
            const balao = document.createElement('div');
            balao.className = 'gantt-balao';
            const mover = (ev) => {
                if (toque) return;
                const dx = ev.clientX - inicioX;
                if (!moveu && Math.abs(dx) < 4) return;
                if (!moveu) { moveu = true; estado.raiz.appendChild(balao); g.classList.add('arrastando'); }
                dias = Math.round(dx / px);
                if (modo === 'fim' && fim + dias < ini) dias = ini - fim;
                g.setAttribute('transform', modo === 'mover' ? `translate(${dias * px},0)` : '');
                if (modo === 'fim') {
                    const barra = g.querySelector('.gantt-barra');
                    if (barra) barra.setAttribute('width', Math.max((fim + dias - ini + 1) * px, 3));
                }
                const novoIni = modo === 'mover' ? ini + dias : ini;
                const novoFim = fim + dias;
                balao.textContent = linha.tipo === 'marco' ? dataBr(paraData(novoFim)) : `${dataBr(paraData(novoIni))} a ${dataBr(paraData(novoFim))}`;
                const caixa = estado.raiz.getBoundingClientRect();
                balao.style.left = `${ev.clientX - caixa.left + estado.raiz.scrollLeft + 12}px`;
                balao.style.top = `${ev.clientY - caixa.top + estado.raiz.scrollTop - 30}px`;
            };
            const soltar = async () => {
                window.removeEventListener('pointermove', mover);
                window.removeEventListener('pointerup', soltar);
                balao.remove();
                g.classList.remove('arrastando');
                if (!moveu || dias === 0) {
                    g.removeAttribute('transform');
                    if (!moveu && eventos.aoClicar) eventos.aoClicar(linha);
                    return;
                }
                const novoIni = modo === 'mover' ? ini + dias : ini;
                const novoFim = fim + dias;
                let manter = false;
                try { manter = eventos.aoMover ? await eventos.aoMover(linha, paraData(novoIni), paraData(novoFim)) : false; } catch (erro) { manter = false; }
                if (!manter && estado) desenhar({ ...estado, linhas: estado.linhas });
            };
            window.addEventListener('pointermove', mover);
            window.addEventListener('pointerup', soltar);
            e.preventDefault();
        });
    }

    /** Rola a área do tempo até o dia (padrão: hoje), deixando alguns dias à esquerda. */
    function rolarPara(data) {
        if (!estado || !estado.raiz) return;
        const d = paraDia(data || estado.hoje);
        if (d === null) return;
        estado.raiz.scrollLeft = Math.max(0, estado.x(d) - estado.px * 5);
    }

    return { desenhar, rolarPara, get estado() { return estado; } };
}
