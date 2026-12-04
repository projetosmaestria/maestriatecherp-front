/*
 * Peças comuns das telas iniciais dos módulos (Compras, Financeiro e PPCP) no visual aprovado para a tela inicial de
 * Vendas (dist/js/sales/home_nova.js, que segue com as suas próprias cópias). Usado só por essas telas.
 * - formatação (R$, números, datas) e a paleta da marca dos gráficos (Chart.js 2.9), configurada em cada gráfico:
 *   o Chart.defaults global das outras telas não é alterado;
 * - comparação justa com o período anterior: sem base (zero ou sem dado) e período em andamento ficam em cinza,
 *   sem "▼ 100%" em vermelho;
 * - cartões de indicador (com o cadeado de "sem permissão"), seletores segmentados e a lista de empresas liberadas.
 */
import { api_get } from "./api/get.js";

export const base = () => window.base_url || "";
export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const brl = (v) => "R$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const brlCurto = (v) => {
    const n = Number(v || 0);
    if (Math.abs(n) >= 1e6) return "R$ " + (n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi";
    if (Math.abs(n) >= 1e3) return "R$ " + (n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil";
    return brl(n);
};
export const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 0 });
export const num = (v, casas = 2) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
export const pct = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
const p2 = (n) => String(n).padStart(2, "0");
export const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const hoje = () => iso(new Date());
export const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
export const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const rotuloMes = (m) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`;

// Paleta da marca: azul petróleo (atual), tom claro do mesmo azul (anterior) e um neutro
export const COR = {
    atual: "#1e1d3f", anterior: "#a9bccd", neutro: "#8fa3b5",
    grade: "rgba(30, 29, 63, .07)", texto: "#5b6b7c", tooltip: "#1e1d3f",
};
export const FONTE = '"Poppins", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const DIAS_EM_ANDAMENTO = 3;

// ---------- Períodos ----------

const data = (v) => new Date(`${v}T12:00:00`);
const ultimoDia = (a, m) => new Date(a, m + 1, 0).getDate(); // m: 0-11

/** Período fechado (do dia 1º ao último dia de um mês)? */
function mesesInteiros(ini, fim) {
    const i = data(ini), f = data(fim);
    return i.getDate() === 1 && f.getDate() === ultimoDia(f.getFullYear(), f.getMonth());
}

/**
 * Mesmo período deslocado (comparação justa, a regra de Vendas): 01/11 a 05/11 → 01/10 a 05/10 (ou 01/11/2025 a
 * 05/11/2025 com "ano"); meses inteiros vão para os meses inteiros anteriores (setembro inteiro → agosto inteiro).
 */
export function periodoAnterior(ini, fim, unidade = "mes") {
    const i = data(ini), f = data(fim);
    const meses = unidade === "ano" ? 12 : 1;
    const mover = (d) => {
        const alvo = new Date(d.getFullYear(), d.getMonth() - meses, 1);
        return new Date(alvo.getFullYear(), alvo.getMonth(), Math.min(d.getDate(), ultimoDia(alvo.getFullYear(), alvo.getMonth())));
    };
    if (mesesInteiros(ini, fim)) {
        const qtd = unidade === "ano" ? 12 : (f.getFullYear() - i.getFullYear()) * 12 + f.getMonth() - i.getMonth() + 1;
        const ni = new Date(i.getFullYear(), i.getMonth() - qtd, 1);
        const nf = new Date(i.getFullYear(), i.getMonth() - qtd + (f.getFullYear() - i.getFullYear()) * 12 + f.getMonth() - i.getMonth() + 1, 0);
        return { ini: iso(ni), fim: iso(nf) };
    }
    return { ini: iso(mover(i)), fim: iso(mover(f)) };
}

/**
 * Situação do período em relação a hoje: em curso (hoje dentro dele), dias já passados e "curto" (em curso há até
 * 3 dias, quando a comparação em % ainda não diz nada).
 */
export function andamento(ini, fim) {
    const h = hoje();
    const emCurso = ini <= h && h <= fim;
    const dias = emCurso ? Math.round((data(h) - data(ini)) / 86400000) + 1 : 0;
    return { emCurso, dias, curto: emCurso && dias <= DIAS_EM_ANDAMENTO, futuro: fim > h };
}

// ---------- Comparação justa ----------

/**
 * Linha de comparação de um indicador.
 *  atual/anterior: valores; rotulo: "mês anterior", "ano anterior"...; formato: função de exibição;
 *  sentido: "bom" (subir é melhor), "ruim" (subir é pior) ou "neutro"; pontos: diferença em p.p. (indicador em %);
 *  situacao: andamento(ini, fim); realizado: o valor ainda cresce até o fim do período (recebido, pago, vencido...),
 *  então, com o período em curso, não se compara em % com um período já fechado.
 * Sem base (zero ou sem dado no período de comparação) e período em andamento: cinza, só com o valor de comparação.
 * Vermelho e verde só quando há base.
 */
export function comparar({ atual, anterior, rotulo, formato = num, sentido = "bom", pontos = false, situacao = null, realizado = false, semBase = false }) {
    const vazio = anterior === null || anterior === undefined || atual === null || atual === undefined;
    if (vazio || semBase || (!pontos && !Number(anterior))) return { classe: "ti-neutro", html: `<b>sem base</b> no ${rotulo}` };
    if (situacao && (situacao.curto || (realizado && situacao.emCurso && situacao.futuro))) {
        return { classe: "ti-neutro", html: `${rotulo}: ${escapar(formato(anterior))}` };
    }
    const v = pontos ? Number(atual) - Number(anterior) : ((Number(atual) - Number(anterior)) / Math.abs(Number(anterior))) * 100;
    const arred = Math.round(v * 10) / 10;
    const seta = arred > 0 ? "▲" : arred < 0 ? "▼" : "■";
    let classe = "ti-neutro";
    if (arred !== 0 && sentido !== "neutro") classe = (sentido === "bom" ? arred > 0 : arred < 0) ? "ti-sobe" : "ti-desce";
    return {
        classe,
        html: `<b>${seta} ${Math.abs(arred).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}${pontos ? " p.p." : "%"}</b> vs. ${rotulo}`,
        dica: `${rotulo}: ${formato(anterior)}`,
    };
}

/** Linha "mês em andamento · N dias" (só quando o período está em curso e ainda curto, ou com indicadores realizados). */
export function linhaAndamento(situacao, nome = "mês") {
    if (!situacao || !situacao.emCurso) return null;
    const dias = situacao.dias === 1 ? "1º dia" : `${situacao.dias} dias`;
    return { classe: "ti-neutro ti-andamento", html: `<b>${nome} em andamento</b><span class="ti-andamento-dias"> · ${dias}</span>` };
}

/** Variação em % como a API calcula (null sem base). */
export const variacao = (a, b) => (Number(b) ? Math.round(((Number(a) - Number(b)) / Math.abs(Number(b))) * 1000) / 10 : null);

// ---------- Cartões ----------

export function cartao(icone, titulo, valor, linhas = [], dica = "") {
    const lista = (Array.isArray(linhas) ? linhas : [linhas]).filter(Boolean);
    return `<div class="ti-kpi"${dica ? ` title="${escapar(dica)}"` : ""}>
        <div class="ti-kpi-topo"><i class="fas ${icone} ti-kpi-icone" aria-hidden="true"></i><span class="ti-kpi-titulo">${escapar(titulo)}</span></div>
        <div class="ti-kpi-valor">${valor}</div>
        ${lista.map((l) => `<div class="ti-kpi-var ${l.classe || "ti-neutro"}"${l.dica ? ` title="${escapar(l.dica)}"` : ""}>${l.html}</div>`).join("")}
    </div>`;
}

/** Cartão sem permissão: o indicador continua no lugar, com o cadeado; o clique mostra o aviso (data-aviso). */
export function cartaoBloqueado(icone, titulo, aviso) {
    return `<div class="ti-kpi ti-kpi-sem-acesso">
        <div class="ti-kpi-topo"><i class="fas ${icone} ti-kpi-icone" aria-hidden="true"></i><span class="ti-kpi-titulo">${escapar(titulo)}</span></div>
        <div class="ti-kpi-valor" aria-hidden="true"><i class="fas fa-lock"></i></div>
        <button type="button" class="ti-kpi-bloqueado" data-aviso="${escapar(aviso)}">Sem permissão para ver</button></div>`;
}

export function avisar(html, titulo = "Acesso Negado") {
    Swal.fire({ icon: "error", title: titulo, html, confirmButtonColor: "#1e1d3f", confirmButtonText: "Entendi" });
}

// ---------- Gráficos (Chart.js 2.9) ----------

export function tooltipMarca(extra = {}) {
    return {
        backgroundColor: COR.tooltip, cornerRadius: 8, xPadding: 10, yPadding: 8, caretSize: 5, displayColors: false,
        titleFontFamily: FONTE, titleFontStyle: "600", bodyFontFamily: FONTE, footerFontFamily: FONTE, footerFontStyle: "400",
        ...extra,
    };
}
export const eixoX = (ticks = {}, extra = {}) => [{ gridLines: { display: false, drawBorder: false }, ticks: { fontFamily: FONTE, fontColor: COR.texto, fontSize: 11, ...ticks }, ...extra }];
export const eixoY = (ticks = {}, extra = {}) => [{
    gridLines: { color: COR.grade, drawBorder: false, zeroLineColor: COR.grade, borderDash: [3, 3] },
    ticks: { fontFamily: FONTE, fontColor: COR.texto, fontSize: 11, beginAtZero: true, padding: 6, ...ticks },
    ...extra,
}];
/** Largura fixa do eixo Y: gráficos empilhados (valor em cima, quantidade embaixo) ficam com as barras alinhadas. */
export const larguraEixo = (px = 64) => ({ afterFit: (escala) => { escala.width = px; } });
export const legendaMarca = (extra = {}) => ({ position: "top", align: "end", labels: { boxWidth: 10, fontFamily: FONTE, fontColor: COR.texto, fontSize: 12 }, ...extra });

const graficos = {};
export function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    const el = document.getElementById(id);
    if (!el) return null;
    graficos[id] = new Chart(el.getContext("2d"), config);
    return graficos[id];
}
export function apagarGrafico(id) {
    if (graficos[id]) { graficos[id].destroy(); delete graficos[id]; }
}

// ---------- Filtros ----------

/** Seletor segmentado: marca o botão escolhido (aria-pressed) e chama aoEscolher(valor). */
export function ligarSegmentos(seletor, atributo, aoEscolher) {
    $(document).on("click", seletor, function () {
        const valor = $(this).data(atributo);
        marcarSegmento(seletor, atributo, valor);
        aoEscolher(valor);
    });
}
export function marcarSegmento(seletor, atributo, valor) {
    $(seletor).each(function () { $(this).attr("aria-pressed", String($(this).data(atributo)) === String(valor)); });
}

/** Empresas liberadas para o usuário (a API já devolve só elas; supervisor vê todas). */
export async function carregarEmpresas(select, salva) {
    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $(select).append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salva && $(select).find(`option[value="${salva}"]`).length) $(select).val(salva);
    } catch (e) { /* segue com "Todas as minhas" */ }
}

export function lerSalvos(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null") || {}; } catch (e) { return {}; }
}
export function guardarSalvos(chave, dados) {
    try { sessionStorage.setItem(chave, JSON.stringify(dados)); } catch (e) { /* armazenamento indisponível */ }
}

/** GET na API sem o spinner de tela cheia (os cartões mostram o próprio "Calculando…"); devolve status e mensagem. */
export async function consultar(caminho) {
    try {
        const resposta = await fetch(`${window.api_url}${caminho}`, { headers: window.headers });
        const dados = await resposta.json().catch(() => null);
        return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && dados.message) || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "" };
    }
}

// Clique no cartão/elemento bloqueado: mostra o aviso com o caminho da permissão
$(document).on("click", ".tela-inicial .ti-kpi-bloqueado[data-aviso]", function () { avisar($(this).attr("data-aviso")); });
