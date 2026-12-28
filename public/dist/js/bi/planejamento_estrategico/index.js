import { api_requisicao } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import {
    escapar, base, mesExtenso, mesCurto, competenciaAtual, numero, formatar, SITUACOES, atingimento, situacaoDe,
    carregarEmpresas, opcoesEmpresas, estado, estadoCarregando, estadoDaResposta, memoria,
} from "./comum.js";

/*
 * BI > Planejamento estratégico > Painel de indicadores (GET /bi/planejamento/painel).
 * Três visões dos mesmos indicadores — mapa por nível de gestão com as linhas de influência, lista por nível e
 * catálogo — e o painel lateral de detalhe, com o gráfico de 12 meses e a simulação "e se melhorar X%", que
 * repassa a melhoria para os níveis acima pelos pesos de influência (cada ligação repassa peso ÷ 100 da melhoria).
 * A simulação é só na tela: nada é gravado.
 */

const MESES_NO_FILTRO = 36;
const NIVEIS_TEXTO = {
    DIRETORIA: ["Estratégico", "Resultado do negócio: o que sócios e diretores acompanham todo mês."],
    GERENCIA: ["Tático", "Resultado de cada área: o número pelo qual cada gerente responde."],
    SUPERVISAO: ["Tático-operacional", "Desempenho das equipes e dos processos, semana a semana."],
    OPERACAO: ["Operacional", "O que cada pessoa executa. Cada lançamento no sistema atualiza estes números."],
};
const ABAS = ["mapa", "nivel", "catalogo"];

const guardado = memoria("pe_painel");
const $tela = $("#pe_painel");
const urlMetas = $tela.data("url-metas");
const urlParametros = $tela.data("url-parametros");

let E = { filial: null, competencia: competenciaAtual(), aba: "mapa", nivel: "DIRETORIA", sel: null };
let sim = 0; // melhoria simulada (%) no indicador aberto
let empresas = [];
let dados = null; // resposta do painel
let por = new Map(); // chave -> indicador
let filhosDe = new Map(); // chave -> [{ origem, peso, padrao }]
let pedido = 0;
let grafico = null;

const I = (chave) => por.get(chave);
const nomeNivel = (chave) => ((dados && dados.niveis.find((n) => n.chave === chave)) || { nome: chave }).nome;
const nomePerspectiva = (chave) => ((dados && dados.perspectivas.find((p) => p.chave === chave)) || { nome: chave }).nome;
const emAndamento = () => !!dados && dados.competencia === competenciaAtual();

function guardar() {
    guardado.gravar({ filial: E.filial, competencia: E.competencia, aba: E.aba, nivel: E.nivel });
}

/* ------------------------------------------------------------------ influência e simulação */

function acima(chave, visto = new Set()) {
    for (const l of (I(chave) || { influencia: [] }).influencia) if (!visto.has(l.destino) && por.has(l.destino)) { visto.add(l.destino); acima(l.destino, visto); }
    return visto;
}
function abaixo(chave, visto = new Set()) {
    for (const f of filhosDe.get(chave) || []) if (!visto.has(f.origem)) { visto.add(f.origem); abaixo(f.origem, visto); }
    return visto;
}

/** Melhoria relativa de cada indicador com a simulação: a do escolhido e a parte repassada aos de cima. */
function deltas() {
    const d = {};
    if (!E.sel || !sim || !por.has(E.sel)) return d;
    // Ordem em que cada indicador vem depois de todos os que o influenciam (dentro do que o escolhido alcança)
    const ordem = [];
    const visto = new Set();
    const visitar = (chave) => {
        if (visto.has(chave)) return;
        visto.add(chave);
        for (const l of I(chave).influencia) if (por.has(l.destino)) visitar(l.destino);
        ordem.unshift(chave);
    };
    visitar(E.sel);
    d[E.sel] = sim / 100;
    for (const chave of ordem) {
        if (!d[chave]) continue;
        for (const l of I(chave).influencia) if (por.has(l.destino) && l.destino !== E.sel) d[l.destino] = (d[l.destino] || 0) + (Number(l.peso) / 100) * d[chave];
    }
    return d;
}

/** Valor do indicador com a melhoria simulada (melhorar é subir quando maior é melhor e descer quando menor é melhor). */
function valorCom(i, d) {
    if (i.valor === null || i.valor === undefined) return null;
    const x = d[i.chave] || 0;
    if (!x) return Number(i.valor);
    const passo = Math.abs(Number(i.valor)) * x;
    return i.sentido === "MENOR" ? Number(i.valor) - passo : Number(i.valor) + passo;
}
function situacaoCom(i, d) {
    return d[i.chave] ? situacaoDe(i, valorCom(i, d)) : i.situacao;
}

/* ------------------------------------------------------------------ pedaços de HTML */

const ponto = (situacao) => `<span class="pe-ponto ${SITUACOES[situacao].classe}" aria-hidden="true"></span>`;

function selo(i, d) {
    const situacao = situacaoCom(i, d);
    const a = atingimento(valorCom(i, d), i.meta, i.sentido);
    const pct = a === null || ["SEM_META", "SEM_DADOS", "PENDENTE"].includes(situacao) ? "" : ` · ${numero(Math.min(a, 999), 0)}%`;
    return `<span class="pe-selo ${SITUACOES[situacao].classe}">${SITUACOES[situacao].nome}${pct}</span>`;
}

/** Variação sobre o mês anterior; só nos meses fechados (o mês em andamento ainda não é comparável). */
function tendencia(i) {
    if (emAndamento()) return '<span class="pe-tend">mês em andamento</span>';
    const h = i.historico || [];
    const atual = h.length ? h[h.length - 1].valor : null;
    const anterior = h.length > 1 ? h[h.length - 2].valor : null;
    if (atual === null || anterior === null || !Number(anterior)) return "";
    const dif = (Number(atual) - Number(anterior)) / Math.abs(Number(anterior));
    if (!dif) return '<span class="pe-tend">igual ao mês anterior</span>';
    const bom = (dif > 0) === (i.sentido !== "MENOR");
    return `<span class="pe-tend ${bom ? "bom" : "ruim"}"><i class="fas fa-arrow-${dif > 0 ? "up" : "down"}" aria-hidden="true"></i> ${numero(Math.abs(dif * 100), 1)}% sobre o mês anterior</span>`;
}

function mini(i) {
    const s = (i.historico || []).map((h) => h.valor).filter((v) => v !== null && v !== undefined).map(Number);
    if (s.length < 2) return '<span class="pe-mini-vazio">sem histórico</span>';
    const mn = Math.min(...s);
    const faixa = (Math.max(...s) - mn) || 1;
    const p = s.map((v, k) => `${(2 + (k * 106) / (s.length - 1)).toFixed(1)},${(30 - ((v - mn) * 26) / faixa).toFixed(1)}`).join(" ");
    return `<svg class="pe-mini" viewBox="0 0 110 34" aria-hidden="true"><polygon class="pe-g-area" points="2,33 ${p} 108,33"/><polyline class="pe-g-linha" points="${p}"/></svg>`;
}

function resumoHtml(d) {
    return `<div class="pe-resumo">${dados.niveis.map((n) => {
        const lista = dados.indicadores.filter((i) => i.nivel === n.chave);
        const conta = { NA_META: 0, ATENCAO: 0, FORA_DA_META: 0, SEM_META: 0, SEM_DADOS: 0, PENDENTE: 0 };
        let soma = 0;
        for (const i of lista) {
            const s = situacaoCom(i, d);
            conta[s]++;
            if (s === "NA_META" || s === "ATENCAO" || s === "FORA_DA_META") soma += Math.min(atingimento(valorCom(i, d), i.meta, i.sentido), 100);
        }
        const avaliados = conta.NA_META + conta.ATENCAO + conta.FORA_DA_META;
        const indice = avaliados ? soma / avaliados : null;
        const cor = indice === null ? "" : (indice >= 97 ? "ok" : indice >= 90 ? "at" : "fo");
        const fora = [
            conta.ATENCAO ? `${conta.ATENCAO} em atenção` : "",
            conta.FORA_DA_META ? `${conta.FORA_DA_META} fora da meta` : "",
            conta.SEM_META ? `${conta.SEM_META} sem meta` : "",
            conta.SEM_DADOS ? `${conta.SEM_DADOS} sem dados` : "",
            conta.PENDENTE ? `${conta.PENDENTE} ${conta.PENDENTE > 1 ? "pendentes" : "pendente"}` : "",
        ].filter(Boolean).join(" · ");
        return `<button type="button" class="pe-resumo-item" data-ir-nivel="${escapar(n.chave)}" title="Ver os indicadores da ${escapar(n.nome)}">
            <span><span class="pe-r-nivel">${escapar(n.nome)}</span> <span class="pe-r-tipo">· ${escapar((NIVEIS_TEXTO[n.chave] || [""])[0])}</span></span>
            <span class="pe-r-indice">${indice === null ? "—" : `${numero(Math.floor(indice), 0)}%`}</span>
            <span class="pe-barra"><i class="${cor}" style="width:${indice === null ? 0 : Math.min(100, indice)}%"></i></span>
            <span class="pe-r-conta">${lista.length ? `${conta.NA_META} de ${lista.length} ${lista.length > 1 ? "indicadores" : "indicador"} na meta` : "Nenhum indicador acompanhado"}</span>
            <span class="pe-r-conta">${fora || "&nbsp;"}</span></button>`;
    }).join("")}</div>`;
}

function cartao(i, d, cadeia) {
    const situacao = situacaoCom(i, d);
    const classe = SITUACOES[situacao].classe;
    const v = valorCom(i, d);
    const rodape = situacao === "PENDENTE" ? "ainda sem cálculo"
        : (i.meta === null ? "sem meta no mês" : `meta ${escapar(formatar(i.meta, i.unidade, { curto: true }))}`);
    return `<button type="button" class="pe-ind ${classe}${E.sel === i.chave ? " sel" : ""}${cadeia && !cadeia.has(i.chave) ? " apagado" : ""}" data-ind="${escapar(i.chave)}" id="pe-c-${escapar(i.chave)}"
        title="${escapar(i.nome)}: ${SITUACOES[situacao].nome}${v === null ? "" : ` (${escapar(formatar(v, i.unidade))})`}">
        ${d[i.chave] ? '<span class="pe-i-sim">simulado</span>' : ""}
        <span class="pe-i-nome">${escapar(i.nome)}</span>
        <span class="pe-i-valor">${escapar(formatar(v, i.unidade, { curto: true }))}</span>
        <span class="pe-i-meta">${ponto(situacao)}${rodape}</span></button>`;
}

function vistaMapa() {
    const d = deltas();
    const cadeia = E.sel && por.has(E.sel) ? new Set([E.sel, ...acima(E.sel), ...abaixo(E.sel)]) : null;
    return `${resumoHtml(d)}
    <div class="pe-legenda">
        <span>${ponto("NA_META")}Na meta</span><span>${ponto("ATENCAO")}Atenção (de 90% a 99% da meta)</span><span>${ponto("FORA_DA_META")}Fora da meta</span>
        <span>${ponto("SEM_META")}Sem meta ou sem dados</span><span>${ponto("PENDENTE")}Ainda sem cálculo</span>
        <span class="pe-so-linha"><span class="pe-traco" aria-hidden="true"></span>O indicador de baixo influencia o de cima (linha mais grossa, mais peso)</span>
        ${E.sel ? '<button type="button" class="btn btn-light border btn-sm" data-fechar>Limpar seleção</button>' : ""}
    </div>
    <section class="card pe-mapa" id="pe_mapa" aria-label="Mapa de indicadores"><svg class="pe-ligacoes" id="pe_ligacoes" aria-hidden="true"></svg>
    ${dados.niveis.map((n) => {
        const lista = dados.indicadores.filter((i) => i.nivel === n.chave);
        const [tipo, descricao] = NIVEIS_TEXTO[n.chave] || ["", ""];
        return `<div class="pe-faixa"><div class="pe-faixa-titulo"><div class="pe-tipo">${escapar(tipo)}</div><h3>${escapar(n.nome)}</h3><p>${escapar(descricao)}</p></div>
            <div class="pe-faixa-cartoes">${lista.length ? lista.map((i) => cartao(i, d, cadeia)).join("") : '<p class="pe-vazio">Nenhum indicador acompanhado neste nível.</p>'}</div></div>`;
    }).join("")}
    </section>
    <p class="pe-nota">Leia de baixo para cima: o que a operação lança no sistema forma os indicadores da supervisão, que explicam os da gerência, que explicam o resultado da diretoria. Clique num indicador para destacar toda a cadeia dele.</p>`;
}

function desenharLigacoes() {
    const svg = document.getElementById("pe_ligacoes");
    const mapa = document.getElementById("pe_mapa");
    if (!svg || !mapa || getComputedStyle(svg).display === "none") return;
    const origem = mapa.getBoundingClientRect();
    let ac = null;
    let ab = null;
    if (E.sel && por.has(E.sel)) { ac = acima(E.sel); ac.add(E.sel); ab = abaixo(E.sel); ab.add(E.sel); }
    let h = "";
    for (const i of dados.indicadores) {
        for (const l of i.influencia) {
            const a = document.getElementById(`pe-c-${i.chave}`);
            const b = document.getElementById(`pe-c-${l.destino}`);
            if (!a || !b) continue;
            const ra = a.getBoundingClientRect();
            const rb = b.getBoundingClientRect();
            const classe = E.sel ? ((ac.has(i.chave) && ac.has(l.destino)) || (ab.has(i.chave) && ab.has(l.destino)) ? "forte" : "fraca") : "";
            const largura = (1 + (Math.min(100, Math.max(0, Number(l.peso))) / 100) * 3.5).toFixed(2);
            let x1 = ra.left + ra.width / 2 - origem.left;
            let y1 = ra.top - origem.top;
            let x2 = rb.left + rb.width / 2 - origem.left;
            let y2 = rb.bottom - origem.top;
            if (y1 < y2) {
                // Os dois na mesma faixa (ou em linhas trocadas): liga pelas laterais, com um arco por cima
                y1 = ra.top + ra.height / 2 - origem.top;
                y2 = rb.top + rb.height / 2 - origem.top;
                x1 = ra.left < rb.left ? ra.right - origem.left : ra.left - origem.left;
                x2 = ra.left < rb.left ? rb.left - origem.left : rb.right - origem.left;
                h += `<path class="${classe}" stroke-width="${largura}" d="M${x1.toFixed(1)},${y1.toFixed(1)} Q${((x1 + x2) / 2).toFixed(1)},${(Math.min(y1, y2) - 26).toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}"/>`;
                continue;
            }
            const ym = ((y1 + y2) / 2).toFixed(1);
            h += `<path class="${classe}" stroke-width="${largura}" d="M${x1.toFixed(1)},${y1.toFixed(1)} C${x1.toFixed(1)},${ym} ${x2.toFixed(1)},${ym} ${x2.toFixed(1)},${y2.toFixed(1)}"/>`;
        }
    }
    svg.innerHTML = h;
}

function vistaNivel() {
    const d = deltas();
    if (!dados.niveis.some((n) => n.chave === E.nivel)) E.nivel = dados.niveis[0].chave;
    const lista = dados.indicadores.filter((i) => i.nivel === E.nivel);
    const [tipo, descricao] = NIVEIS_TEXTO[E.nivel] || ["", ""];
    return `<div class="pe-nivel-topo">
        <div class="pilulas" role="group" aria-label="Nível de gestão">${dados.niveis.map((n) => `<button type="button" class="btn btn-sm ${n.chave === E.nivel ? "btn-secondary" : "btn-outline-secondary"}" data-nivel="${escapar(n.chave)}" aria-pressed="${n.chave === E.nivel}">${escapar(n.nome)}</button>`).join("")}</div>
        <p><strong>${escapar(tipo)}.</strong> ${escapar(descricao)}</p></div>
    <section class="card pe-lista" aria-label="Indicadores da ${escapar(nomeNivel(E.nivel))}">${lista.length ? lista.map((i) => {
        const destinos = i.influencia.filter((l) => por.has(l.destino)).map((l) => I(l.destino).nome);
        const fs = filhosDe.get(i.chave) || [];
        const elos = [
            destinos.length ? `<i class="fas fa-arrow-up" aria-hidden="true"></i> Influencia: ${destinos.map(escapar).join(", ")}` : "Resultado final do negócio",
            fs.length ? `<i class="fas fa-arrow-down" aria-hidden="true"></i> Depende de ${fs.length} ${fs.length > 1 ? "indicadores" : "indicador"}` : "",
        ].filter(Boolean).join("<br>");
        return `<button type="button" class="pe-linha${E.sel === i.chave ? " sel" : ""}" data-ind="${escapar(i.chave)}">
            <span class="pe-c-nome"><span class="pe-l-nome">${escapar(i.nome)}</span><span class="pe-l-sub">${escapar(i.area || "")}${i.responsavel ? ` · ${escapar(i.responsavel.nome)}` : " · sem responsável"}</span></span>
            <span class="pe-c-mini">${mini(i)}</span>
            <span><span class="pe-l-rotulo">Realizado${d[i.chave] ? " (simulado)" : ""}</span><span class="pe-l-valor">${escapar(formatar(valorCom(i, d), i.unidade))}</span></span>
            <span><span class="pe-l-rotulo">${i.meta === null ? "Sem meta no mês" : `Meta ${escapar(formatar(i.meta, i.unidade))}`}</span>${selo(i, d)}<br>${i.situacao === "PENDENTE" ? "" : tendencia(i)}</span>
            <span class="pe-c-elos pe-l-sub">${elos}</span>
        </button>`;
    }).join("") : '<p class="pe-vazio p-3 mb-0">Nenhum indicador acompanhado neste nível.</p>'}</section>`;
}

function vistaCatalogo() {
    return `<section class="card pe-catalogo-card" aria-label="Catálogo de indicadores"><table class="pe-catalogo">
        <thead><tr><th>Indicador</th><th>Área e responsável</th><th>Como é calculado</th><th>De onde vem</th><th class="text-right">Meta do mês</th><th>Influencia</th></tr></thead><tbody>
    ${dados.niveis.map((n) => {
        const lista = dados.indicadores.filter((i) => i.nivel === n.chave);
        if (!lista.length) return "";
        return `<tr class="pe-grupo"><td colspan="6">${escapar(n.nome)} · ${escapar((NIVEIS_TEXTO[n.chave] || [""])[0])}</td></tr>${lista.map((i) => `<tr>
            <td data-rotulo="Indicador"><button type="button" data-ind="${escapar(i.chave)}">${escapar(i.nome)}</button><div class="pe-sub">${i.sentido === "MENOR" ? "Quanto menor, melhor" : "Quanto maior, melhor"}</div>${i.pendente ? '<div><span class="pe-selo pe">Pendente</span></div>' : ""}</td>
            <td data-rotulo="Área e responsável">${escapar(i.area || "")}<div class="pe-sub">${i.responsavel ? escapar(i.responsavel.nome) : "Sem responsável"}</div></td>
            <td data-rotulo="Como é calculado">${escapar(i.formula || "")}</td>
            <td data-rotulo="De onde vem">${escapar(i.origem || "")}${i.pendente ? `<div class="pe-sub">${escapar(i.pendente)}</div>` : ""}</td>
            <td data-rotulo="Meta do mês" class="pe-num text-right">${i.meta === null ? '<span class="pe-sub">sem meta</span>' : escapar(formatar(i.meta, i.unidade))}</td>
            <td data-rotulo="Influencia" class="pe-sub">${i.influencia.filter((l) => por.has(l.destino)).map((l) => `${escapar(I(l.destino).nome)} (${numero(l.peso, 2)}%)`).join("; ") || "Resultado final"}</td></tr>`).join("")}`;
    }).join("")}
    </tbody></table></section>
    <p class="pe-nota">${dados.indicadores.length} ${dados.indicadores.length > 1 ? "indicadores acompanhados" : "indicador acompanhado"} no modelo ${escapar(dados.perfil.nome)}. Os valores saem dos lançamentos que o sistema já recebe: ninguém digita o realizado. Para escolher os indicadores, os responsáveis, as metas e os pesos, use Metas e indicadores.</p>`;
}

/* ------------------------------------------------------------------ painel de detalhe */

function impactosHtml() {
    const d = deltas();
    const i = I(E.sel);
    const lista = [...acima(E.sel)].map(I);
    if (!lista.length) return '<p class="pe-vazio">Este indicador é um resultado final: não há níveis acima dele.</p>';
    const linha = (x) => `<div class="pe-sim-linha"><span>${escapar(x.nome)} <span class="pe-e-nivel">· ${escapar(nomeNivel(x.nivel))}</span></span>
        <span class="pe-num">${x.valor === null ? "sem valor no mês" : `${escapar(formatar(x.valor, x.unidade))} → ${escapar(formatar(valorCom(x, d), x.unidade))}`}</span></div>`;
    return (sim ? `<div class="pe-sim-linha"><span><strong>${escapar(i.nome)}</strong></span><span class="pe-num">${escapar(formatar(i.valor, i.unidade))} → ${escapar(formatar(valorCom(i, d), i.unidade))}</span></div>` : "") + lista.map(linha).join("");
}

function elo(x, peso, padrao) {
    return `<button type="button" data-ind="${escapar(x.chave)}"><span class="pe-e-nome">${ponto(x.situacao)}${escapar(x.nome)}</span>
        <span class="pe-e-nivel">${escapar(nomeNivel(x.nivel))} · ${escapar(formatar(x.valor, x.unidade))}</span>
        <span class="pe-e-peso"><b>${numero(peso, 2)}%</b>${padrao ? "peso do modelo" : "peso da empresa"}</span></button>`;
}

function detalheHtml() {
    const i = I(E.sel);
    const destinos = i.influencia.filter((l) => por.has(l.destino));
    const fs = filhosDe.get(i.chave) || [];
    const semValor = i.valor === null;
    const bloqueioMetas = $tela.attr("data-aviso-metas");
    return `<div class="painel-detalhe-topo">
            <div class="pe-d-titulo"><h2>${escapar(i.nome)}</h2>
                <div class="pe-chips"><span class="pe-chip">${escapar(nomeNivel(i.nivel))}</span>${i.area ? `<span class="pe-chip linha">${escapar(i.area)}</span>` : ""}<span class="pe-chip linha">${escapar(nomePerspectiva(i.perspectiva))}</span></div></div>
            <button type="button" class="btn btn-light border btn-sm btn-fechar-detalhe" data-fechar aria-label="Fechar detalhe"><i class="fas fa-times" aria-hidden="true"></i></button>
        </div>
        <div class="painel-detalhe-corpo pe-d-corpo">
            <div class="pe-d-numeros">
                <div><span class="pe-l-rotulo">Realizado em ${escapar(mesExtenso(dados.competencia))}</span><span class="pe-d-grande">${escapar(formatar(i.valor, i.unidade))}</span></div>
                <div><span class="pe-l-rotulo">Meta</span><span class="pe-l-valor">${i.meta === null ? "sem meta" : escapar(formatar(i.meta, i.unidade))}</span></div>
                <div>${selo(i, {})}<br>${i.situacao === "PENDENTE" ? "" : tendencia(i)}</div>
            </div>
            ${i.pendente ? `<div class="pe-aviso"><i class="fas fa-hourglass-half" aria-hidden="true"></i><span><strong>Indicador ainda sem cálculo.</strong> ${escapar(i.pendente)}.</span></div>` : ""}
            ${!i.pendente && semValor ? '<div class="pe-aviso"><i class="fas fa-info-circle" aria-hidden="true"></i><span><strong>Sem dados neste mês.</strong> Não há lançamentos no período para calcular o indicador.</span></div>' : ""}
            ${!i.pendente && !semValor && i.meta === null ? `<div class="pe-aviso"><i class="fas fa-bullseye" aria-hidden="true"></i><span><strong>Sem meta em ${escapar(mesExtenso(dados.competencia))}.</strong> Informe a meta em Metas e indicadores para o indicador entrar na contagem do nível.</span></div>` : ""}
            <div class="pe-bloco"><h3>Responsável</h3><p>${i.responsavel ? `<i class="fas fa-user" aria-hidden="true"></i> <strong>${escapar(i.responsavel.nome)}</strong>` : "Sem responsável definido."}</p></div>
            <div class="pe-bloco"><h3>Últimos 12 meses</h3>${i.historico.some((h) => h.valor !== null) ? '<div class="pe-grafico"><canvas id="pe_grafico" role="img" aria-label="Evolução dos últimos 12 meses"></canvas></div>' : '<p class="pe-vazio">Sem valores nos últimos 12 meses.</p>'}</div>
            <div class="pe-bloco"><h3>Como é calculado</h3><p><strong>${escapar(i.formula || "")}</strong>. ${i.sentido === "MENOR" ? "Quanto menor, melhor." : "Quanto maior, melhor."}</p></div>
            <div class="pe-bloco"><h3>De onde vem</h3><p><i class="fas fa-database" aria-hidden="true"></i> ${escapar(i.origem || "")}. Atualiza sozinho a cada lançamento; ninguém digita o valor.</p></div>
            <div class="pe-bloco"><h3>Influencia (níveis acima)</h3><div class="pe-elos">${destinos.length ? destinos.map((l) => elo(I(l.destino), l.peso, l.padrao)).join("") : '<p class="pe-vazio">Resultado final do negócio.</p>'}</div></div>
            <div class="pe-bloco"><h3>É influenciado por (níveis abaixo)</h3><div class="pe-elos">${fs.length ? fs.map((f) => elo(I(f.origem), f.peso, f.padrao)).join("") : '<p class="pe-vazio">Indicador de execução: vem direto dos lançamentos da equipe.</p>'}</div></div>
            <div class="pe-bloco"><h3>E se este indicador melhorar?</h3><div class="pe-sim">
                ${semValor ? '<p class="pe-vazio mb-0">Sem valor no mês para simular.</p>' : `<label for="pe_simulador"><span>Melhoria simulada</span><span class="pe-num" id="pe_sim_valor">${sim}%</span></label>
                <input type="range" id="pe_simulador" min="0" max="30" step="1" value="${sim}">
                <div id="pe_impactos">${impactosHtml()}</div>
                <small>Estimativa pelos pesos de influência: cada ligação repassa o peso (%) da melhoria ao indicador de cima. Os valores simulados aparecem também no mapa e não são gravados.</small>`}</div></div>
        </div>
        <div class="painel-detalhe-rodape">
            <a class="btn btn-outline-secondary" ${bloqueioMetas ? `href="#" data-sem-permissao="${escapar(bloqueioMetas)}"` : `href="${escapar(urlMetas)}?registro=${encodeURIComponent(`${dados.filial}:${i.chave}`)}"`}><i class="fas fa-bullseye mr-1"></i> Meta, responsável e pesos</a>
        </div>`;
}

function desenharGrafico() {
    if (grafico) { grafico.destroy(); grafico = null; }
    const tela = document.getElementById("pe_grafico");
    if (!tela || !window.Chart || !E.sel) return;
    const i = I(E.sel);
    const series = [{
        label: "Realizado", data: i.historico.map((h) => h.valor), borderColor: "#375265", backgroundColor: "rgba(55, 82, 101, .10)",
        borderWidth: 2, pointRadius: 2.5, pointBackgroundColor: "#375265", lineTension: 0.25, spanGaps: true, fill: true,
    }];
    if (i.meta !== null) {
        series.push({
            label: `Meta de ${mesCurto(dados.competencia)}`, data: i.historico.map(() => i.meta), borderColor: "#8796a5",
            borderWidth: 1.5, borderDash: [5, 4], pointRadius: 0, pointHitRadius: 0, fill: false,
        });
    }
    grafico = new window.Chart(tela.getContext("2d"), {
        type: "line",
        data: { labels: i.historico.map((h) => mesCurto(h.competencia)), datasets: series },
        options: {
            responsive: true, maintainAspectRatio: false, animation: { duration: 0 },
            legend: { display: i.meta !== null, position: "bottom", labels: { boxWidth: 18, fontSize: 11, fontFamily: "Poppins, sans-serif" } },
            tooltips: { mode: "index", intersect: false, callbacks: { label: (t, d) => `${d.datasets[t.datasetIndex].label}: ${formatar(t.yLabel, i.unidade)}` } },
            scales: {
                xAxes: [{ gridLines: { display: false }, ticks: { fontSize: 10, maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } }],
                yAxes: [{ gridLines: { color: "#eef1f4" }, ticks: { fontSize: 10, maxTicksLimit: 5, callback: (v) => formatar(v, i.unidade, { curto: true }) } }],
            },
        },
    });
}

/* ------------------------------------------------------------------ controle */

function desenharVista() {
    if (!dados) return;
    $("#pe_vista").html(({ mapa: vistaMapa, nivel: vistaNivel, catalogo: vistaCatalogo })[E.aba]());
    if (E.aba === "mapa") requestAnimationFrame(desenharLigacoes);
}

function desenharAbas() {
    $("#pe_abas [data-aba]").each(function () { $(this).attr("aria-selected", String($(this).data("aba") === E.aba)); });
}

function desenharDetalhe() {
    const aberto = !!(dados && E.sel && por.has(E.sel));
    const $painel = $("#pe_detalhe");
    document.body.classList.toggle("com-painel-detalhe", aberto);
    $painel.toggleClass("aberto", aberto).attr("aria-hidden", String(!aberto));
    if (!aberto) {
        if (grafico) { grafico.destroy(); grafico = null; }
        $painel.empty();
        return;
    }
    $painel.html(detalheHtml());
    desenharGrafico();
}

function desenhar() {
    desenharAbas();
    desenharDetalhe();
    desenharVista();
}

function abrir(chave) {
    if (!por.has(chave)) return;
    if (E.sel !== chave) sim = 0;
    E.sel = chave;
    desenhar();
    $("#pe_detalhe .painel-detalhe-corpo").scrollTop(0);
}

function fechar() {
    E.sel = null;
    sim = 0;
    desenhar();
}

function resumoFiltros() {
    const data = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
    if (!dados) return $("#pe_resumo_filtros").text("");
    const partes = [];
    if (dados.perfil) partes.push(`<strong>${escapar(dados.perfil.nome)}</strong>`);
    partes.push(`de ${data(dados.inicio)} a ${data(dados.fim)}${emAndamento() ? " (mês em andamento)" : ""}`);
    if (dados.indicadores.length) partes.push(`${dados.indicadores.length} ${dados.indicadores.length > 1 ? "indicadores" : "indicador"}`);
    return $("#pe_resumo_filtros").html(partes.join(" · "));
}

async function carregar() {
    const meu = ++pedido;
    guardar();
    dados = null;
    por = new Map();
    filhosDe = new Map();
    desenharDetalhe();
    $("#pe_resumo_filtros").text("");
    if (!E.filial) {
        $("#pe_vista").html(estado({ icone: "fa-building", titulo: "Nenhuma empresa liberada para você", html: "Peça a um supervisor a liberação em <b>Cadastros &gt; Colaboradores &gt; Liberação de filial</b>." }));
        return;
    }
    $("#pe_vista").html(estadoCarregando());
    const resultado = await api_requisicao("GET", `/bi/planejamento/painel?filial=${encodeURIComponent(E.filial)}&competencia=${encodeURIComponent(E.competencia)}`, null, { silencioso: true });
    if (meu !== pedido) return;
    const aviso = estadoDaResposta(resultado, { filial: E.filial, urlParametros });
    if (aviso) {
        if (resultado.ok) { dados = { ...resultado.dados, indicadores: [] }; resumoFiltros(); dados = null; }
        $("#pe_vista").html(aviso);
        return;
    }
    dados = resultado.dados;
    por = new Map(dados.indicadores.map((i) => [i.chave, i]));
    for (const i of dados.indicadores) {
        for (const l of i.influencia) {
            if (!por.has(l.destino)) continue;
            if (!filhosDe.has(l.destino)) filhosDe.set(l.destino, []);
            filhosDe.get(l.destino).push({ origem: i.chave, peso: l.peso, padrao: l.padrao });
        }
    }
    if (E.sel && !por.has(E.sel)) { E.sel = null; sim = 0; }
    resumoFiltros();
    if (!dados.indicadores.length) {
        const bloqueio = $tela.attr("data-aviso-metas");
        $("#pe_vista").html(estado({
            icone: "fa-sliders-h", titulo: "Nenhum indicador acompanhado",
            html: "Todos os indicadores do modelo estão desmarcados para esta empresa. Marque os que ela acompanha em Metas e indicadores.",
            acoes: `<a class="btn btn-primary" ${bloqueio ? `href="#" data-sem-permissao="${escapar(bloqueio)}"` : `href="${escapar(urlMetas)}"`}><i class="fas fa-bullseye mr-1"></i> Metas e indicadores</a>`,
        }));
        return;
    }
    desenhar();
}

function opcoesMeses() {
    const [ano, mes] = competenciaAtual().split("-").map(Number);
    const lista = [];
    for (let k = 0; k < MESES_NO_FILTRO; k++) {
        const d = new Date(ano, mes - 1 - k, 1);
        const c = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        lista.push(`<option value="${c}">${mesExtenso(c)}</option>`);
    }
    return lista.join("");
}

async function iniciar() {
    const salvo = guardado.ler();
    $("#pe_competencia").html(opcoesMeses());
    if (salvo.competencia && $(`#pe_competencia option[value="${salvo.competencia}"]`).length) E.competencia = salvo.competencia;
    if (ABAS.includes(salvo.aba)) E.aba = salvo.aba;
    if (salvo.nivel) E.nivel = String(salvo.nivel);
    $("#pe_competencia").val(E.competencia);
    desenharAbas();

    try {
        empresas = await carregarEmpresas();
    } catch (erro) {
        console.error(erro);
        empresas = [];
    }
    $("#pe_filial").html(opcoesEmpresas(empresas));
    E.filial = empresas.some((e) => e.codigo === Number(salvo.filial)) ? Number(salvo.filial) : (empresas.length ? empresas[0].codigo : null);
    if (E.filial) $("#pe_filial").val(String(E.filial));

    $("#pe_filial").on("change", function () { E.filial = Number($(this).val()) || null; E.sel = null; sim = 0; carregar(); });
    $("#pe_competencia").on("change", function () { E.competencia = $(this).val(); sim = 0; carregar(); });
    $("#pe_limpar").on("click", () => {
        E = { ...E, filial: empresas.length ? empresas[0].codigo : null, competencia: competenciaAtual(), aba: "mapa", nivel: "DIRETORIA", sel: null };
        sim = 0;
        $("#pe_filial").val(E.filial ? String(E.filial) : "");
        $("#pe_competencia").val(E.competencia);
        carregar();
    });

    $(document).on("click", "#pe_painel [data-aba], #pe_painel [data-ind], #pe_painel [data-nivel], #pe_painel [data-ir-nivel], #pe_painel [data-fechar], #pe_detalhe [data-ind], #pe_detalhe [data-fechar], .pe-tentar", function (e) {
        const el = e.currentTarget;
        if (el.classList.contains("pe-tentar")) { carregar(); return; }
        if (el.dataset.ind) { abrir(el.dataset.ind); return; }
        if (el.dataset.aba) { E.aba = el.dataset.aba; guardar(); desenharAbas(); desenharVista(); return; }
        if (el.dataset.nivel) { E.nivel = el.dataset.nivel; guardar(); desenharVista(); return; }
        if (el.dataset.irNivel) { E.nivel = el.dataset.irNivel; E.aba = "nivel"; guardar(); desenharAbas(); desenharVista(); document.getElementById("pe_abas").scrollIntoView({ block: "nearest" }); return; }
        fechar();
    });
    $(document).on("input", "#pe_simulador", function () {
        sim = Number(this.value) || 0;
        $("#pe_sim_valor").text(`${sim}%`);
        $("#pe_impactos").html(impactosHtml());
        desenharVista();
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && E.sel && !document.querySelector(".swal2-container, .modal.show")) fechar(); });

    const vista = document.getElementById("pe_vista");
    if (window.ResizeObserver) new ResizeObserver(() => { if (dados && E.aba === "mapa") desenharLigacoes(); }).observe(vista);
    else window.addEventListener("resize", () => { if (dados && E.aba === "mapa") desenharLigacoes(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (dados && E.aba === "mapa") desenharLigacoes(); });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (!dados || !dados.indicadores.length) {
            toastr["warning"]("Não há indicadores para exportar nesta empresa e neste mês.");
            return;
        }
        const formato = $(this).data("formato");
        const params = new URLSearchParams({ filial: E.filial, competencia: E.competencia, empresa_texto: $("#pe_filial option:selected").text() });
        abrirExportacao({ url: `${base()}/bi/planejamento_estrategico/exportar/${formato}?${params}`, formato, total: dados.indicadores.length, titulo: "Planejamento estratégico" });
    });

    carregar();
}

iniciar();
