import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarColaborador, nomeColaborador } from "../../helpers/buscas/colaborador.js";
import {
    escapar, MESES_CURTOS, numero, UNIDADES, carregarEmpresas, opcoesEmpresas, estado, estadoCarregando, estadoDaResposta, memoria,
} from "./comum.js";

/*
 * BI > Planejamento estratégico > Metas e indicadores (GET /bi/planejamento/configuracao e as três gravações).
 * Por empresa e ano: quais indicadores do modelo a empresa acompanha, quem responde por cada um, a meta de cada mês
 * e o peso com que cada indicador influencia os de cima. Cada parte tem a sua permissão (1080.02 indicadores e
 * responsáveis, 1080.03 metas, 1080.04 pesos): sem ela os campos continuam na tela e o clique mostra o aviso.
 * O "Salvar" envia só o que mudou, uma chamada por parte; se uma falhar, o que já foi gravado fica gravado e o
 * restante continua na tela para corrigir.
 */

const PARTES = {
    indicadores: { titulo: "os indicadores e os responsáveis", aviso: "indicadores" },
    metas: { titulo: "as metas", aviso: "metas" },
    pesos: { titulo: "os pesos de influência", aviso: "pesos" },
};

const guardado = memoria("pe_metas");
const $tela = $("#pe_metas");
const urlParametros = $tela.data("url-parametros");
const aviso = (parte) => $tela.attr(`data-aviso-${PARTES[parte].aviso}`) || "";
const bloqueio = (parte) => (aviso(parte) ? ` data-sem-permissao="${escapar(aviso(parte))}"` : "");
const podeSalvar = !$("#pm_salvar").is("[data-sem-permissao]");

let E = { filial: null, ano: new Date().getFullYear() };
let empresas = [];
let config = null; // resposta da API
let O = new Map(); // chave -> indicador como está gravado
let T = new Map(); // chave -> indicador como está na tela
let pedido = 0;
let destacar = ""; // indicador pedido pela URL (?registro=<empresa>:<chave>)

const clonar = (x) => JSON.parse(JSON.stringify(x));
const meses = () => MESES_CURTOS.map((_, k) => `${E.ano}-${String(k + 1).padStart(2, "0")}`);
const nomeNivel = (chave) => ({ DIRETORIA: "Diretoria", GERENCIA: "Gerência", SUPERVISAO: "Supervisão", OPERACAO: "Operação" }[chave] || chave);
const ORDEM_NIVEIS = ["DIRETORIA", "GERENCIA", "SUPERVISAO", "OPERACAO"];

/* ------------------------------------------------------------------ números digitados */

/** "300.800,50" -> 300800.5; "" -> null; texto que não é número -> NaN. Sem vírgula, ponto seguido de 3 dígitos é milhar. */
function lerNumero(texto) {
    const t = String(texto ?? "").trim().replace(/\s/g, "").replace(/^R\$/i, "").replace(/%$/, "");
    if (t === "") return null;
    let n = t;
    if (n.includes(",")) n = n.replace(/\./g, "").replace(",", ".");
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(n)) n = n.replace(/\./g, "");
    return /^-?\d+(\.\d+)?$/.test(n) ? Number(n) : NaN;
}
const textoNumero = (v) => (v === null || v === undefined || Number.isNaN(v) ? "" : numero(v, 4));
const igual = (a, b) => (a === null || a === undefined ? (b === null || b === undefined) : (b !== null && b !== undefined && Math.abs(Number(a) - Number(b)) < 0.00005));

/* ------------------------------------------------------------------ o que mudou */

function mudancas() {
    const m = { indicadores: [], metas: [], pesos: [], invalidos: [] };
    for (const [chave, t] of T) {
        const o = O.get(chave);
        const rt = t.responsavel ? Number(t.responsavel.id) : null;
        const ro = o.responsavel ? Number(o.responsavel.id) : null;
        if (t.ativo !== o.ativo || rt !== ro) m.indicadores.push({ chave, ativo: t.ativo, responsavel_id: rt });
        for (const mes of meses()) {
            const vt = t.metas[mes] === undefined ? null : t.metas[mes];
            const vo = o.metas[mes] === undefined ? null : o.metas[mes];
            if (Number.isNaN(vt)) { m.invalidos.push({ chave, campo: `m:${mes}`, texto: `${t.nome}: a meta de ${MESES_CURTOS[Number(mes.slice(5)) - 1]}/${E.ano} não é um número` }); continue; }
            if (!igual(vt, vo)) m.metas.push({ chave, competencia: mes, valor: vt });
        }
        t.influencia.forEach((l, k) => {
            const lo = o.influencia[k];
            if (Number.isNaN(l.peso) || l.peso === null || l.peso < 0 || l.peso > 100) {
                m.invalidos.push({ chave, campo: `p:${l.destino}`, texto: `${t.nome} › ${(T.get(l.destino) || { nome: l.destino }).nome}: o peso precisa ser um número de 0 a 100` });
                return;
            }
            if (!igual(l.peso, lo.peso)) m.pesos.push({ origem: chave, destino: l.destino, peso: igual(l.peso, l.peso_padrao) ? null : l.peso });
        });
    }
    return m;
}

function atualizarBarra() {
    const m = mudancas();
    const total = m.indicadores.length + m.metas.length + m.pesos.length + m.invalidos.length;
    const partes = [
        m.indicadores.length ? `${m.indicadores.length} em indicadores e responsáveis` : "",
        m.metas.length ? `${m.metas.length} em metas` : "",
        m.pesos.length ? `${m.pesos.length} em pesos` : "",
        m.invalidos.length ? `${m.invalidos.length} com valor inválido` : "",
    ].filter(Boolean).join(" · ");
    $("#pm_pendentes").html(total ? `<strong>${total} ${total > 1 ? "alterações não salvas" : "alteração não salva"}</strong>: ${partes}` : "");
    $("#pm_cancelar").prop("disabled", !total);
    if (podeSalvar) $("#pm_salvar").prop("disabled", !total);
    return total;
}

/** Marca na tela os campos que diferem do gravado (sem redesenhar: o que foi digitado continua como está). */
function marcarAlterados() {
    $("#pm_lista .pm-ind").each(function () {
        const chave = this.dataset.chave;
        const t = T.get(chave);
        const o = O.get(chave);
        if (!t || !o) return;
        $(this).toggleClass("inativo", t.ativo === "N");
        $(this).find("[data-mes]").each(function () {
            const vt = t.metas[this.dataset.mes] === undefined ? null : t.metas[this.dataset.mes];
            const vo = o.metas[this.dataset.mes] === undefined ? null : o.metas[this.dataset.mes];
            $(this).toggleClass("invalido", Number.isNaN(vt)).toggleClass("alterado", !Number.isNaN(vt) && !igual(vt, vo));
            // Mês sem meta mostra só um traço (o texto "sem meta" não cabia no campo): a explicação fica na dica
            if (vt === null) this.title = "Sem meta"; else this.removeAttribute("title");
        });
        $(this).find("[data-peso]").each(function () {
            const k = Number(this.dataset.peso);
            const l = t.influencia[k];
            const invalido = Number.isNaN(l.peso) || l.peso === null || l.peso < 0 || l.peso > 100;
            $(this).toggleClass("invalido", invalido).toggleClass("alterado", !invalido && !igual(l.peso, o.influencia[k].peso));
            $(this).closest(".pm-peso").find("[data-padrao]").prop("disabled", !invalido && igual(l.peso, l.peso_padrao));
            $(this).closest(".pm-peso").find(".pm-peso-estado").text(invalido ? "" : (igual(l.peso, l.peso_padrao) ? "igual ao padrão do modelo" : `padrão do modelo: ${numero(l.peso_padrao, 2)}`));
        });
    });
    atualizarBarra();
}

/* ------------------------------------------------------------------ desenho */

function responsavelHtml(t) {
    return `<i class="fas fa-user" aria-hidden="true"></i><span>${t.responsavel ? escapar(t.responsavel.nome) : "Sem responsável"}</span>`;
}

function blocoIndicador(t) {
    const unidade = UNIDADES[t.unidade] || "";
    const id = `pm_${t.chave}`;
    return `<div class="pm-ind${t.ativo === "N" ? " inativo" : ""}" data-chave="${escapar(t.chave)}" data-nivel="${escapar(t.nivel)}" id="${id}">
        <div class="pm-topo">
            <div class="custom-control custom-switch pm-acompanhar"${bloqueio("indicadores")}>
                <input type="checkbox" class="custom-control-input" id="${id}_ativo" data-ativo ${t.ativo === "S" ? "checked" : ""}>
                <label class="custom-control-label" for="${id}_ativo">Acompanhar</label>
            </div>
            <div class="pm-titulo">
                <span class="pm-nome">${escapar(t.nome)}</span>
                <span class="pm-sub">${t.sentido === "MENOR" ? "Quanto menor, melhor" : "Quanto maior, melhor"} · meta em ${escapar(unidade === "nº" ? "número" : unidade)}${t.pendente ? ` · <span class="pe-selo pe" title="${escapar(t.pendente)}">Ainda sem cálculo</span>` : ""}</span>
                ${t.pendente ? `<span class="pm-sub">${escapar(t.pendente)}.</span>` : ""}
            </div>
            <div class="pm-responsavel">
                <button type="button" class="pm-resp-nome${t.responsavel ? "" : " vazio"}" data-responsavel title="Escolher quem responde por este indicador"${bloqueio("indicadores")}>${responsavelHtml(t)}</button>
            </div>
        </div>
        <div class="pm-metas-caixa" tabindex="-1"><div class="pm-metas" role="group" aria-label="Metas de ${E.ano} de ${escapar(t.nome)}">
            ${meses().map((mes, k) => `<div><label for="${id}_${k}">${MESES_CURTOS[k]}</label><input type="text" inputmode="decimal" autocomplete="off" id="${id}_${k}" data-mes="${mes}" value="${escapar(textoNumero(t.metas[mes]))}" placeholder="—" aria-label="Meta de ${MESES_CURTOS[k]}/${E.ano}"${aviso("metas") ? ` readonly${bloqueio("metas")}` : ""}></div>`).join("")}
        </div></div>
        <div class="pm-rodape">
            <button type="button" class="btn btn-light border" data-repetir title="Copia a meta do mês em que você está (ou do primeiro mês preenchido) para os meses seguintes"${bloqueio("metas")}><i class="fas fa-angle-double-right mr-1"></i> Repetir para os meses seguintes</button>
            ${t.influencia.length ? `<button type="button" class="btn btn-light border" data-pesos aria-expanded="false" aria-controls="${id}_pesos"><i class="fas fa-project-diagram mr-1"></i> Pesos de influência (${t.influencia.length})</button>` : '<span class="pm-dica">Resultado final: não influencia outro indicador.</span>'}
        </div>
        ${t.influencia.length ? `<div class="pm-pesos" id="${id}_pesos" hidden>
            ${t.influencia.map((l, k) => {
                const alvo = T.get(l.destino) || { nome: l.destino, nivel: "" };
                return `<div class="pm-peso">
                    <div class="pm-peso-nome"><i class="fas fa-arrow-up" aria-hidden="true"></i> ${escapar(alvo.nome)}<small>${escapar(nomeNivel(alvo.nivel))} · <span class="pm-peso-estado"></span></small></div>
                    <input type="text" inputmode="decimal" autocomplete="off" data-peso="${k}" value="${escapar(textoNumero(l.peso))}" aria-label="Peso de ${escapar(t.nome)} sobre ${escapar(alvo.nome)} (0 a 100)"${aviso("pesos") ? ` readonly${bloqueio("pesos")}` : ""}>
                    <button type="button" class="btn btn-light border" data-padrao="${k}"${bloqueio("pesos")}><i class="fas fa-undo mr-1"></i> Voltar ao padrão</button>
                </div>`;
            }).join("")}
        </div>` : ""}
    </div>`;
}

function desenharLista() {
    const html = ORDEM_NIVEIS.filter((n) => [...T.values()].some((t) => t.nivel === n)).map((nivel) => {
        const lista = [...T.values()].filter((t) => t.nivel === nivel);
        return `<section class="card pm-nivel" data-nivel="${nivel}" aria-label="${escapar(nomeNivel(nivel))}">
            <div class="card-header"><h2>${escapar(nomeNivel(nivel))}</h2><span>${lista.length} ${lista.length > 1 ? "indicadores" : "indicador"} no modelo</span></div>
            <div class="card-body p-0">${lista.map(blocoIndicador).join("")}</div></section>`;
    }).join("");
    $("#pm_lista").html(html + '<p class="pe-nota">A meta vale para o mês inteiro, na unidade do indicador. Campo vazio é mês sem meta: o indicador aparece no painel como "Sem meta" e não entra na contagem do nível. O peso (de 0 a 100) é a parte da melhoria de um indicador que a simulação do painel repassa ao indicador de cima.</p>');
    marcarAlterados();
    filtrar();
}

function resumo() {
    if (!config || !T.size) return $("#pm_resumo").text("");
    const lista = [...O.values()];
    const acompanhados = lista.filter((i) => i.ativo === "S").length;
    const comMeta = lista.filter((i) => i.ativo === "S" && Object.keys(i.metas).some((m) => m.startsWith(`${E.ano}-`))).length;
    return $("#pm_resumo").html(`<strong>${escapar(config.perfil.nome)}</strong> · ${lista.length} indicadores no modelo · ${acompanhados} ${acompanhados === 1 ? "acompanhado" : "acompanhados"} · ${comMeta} com meta em ${E.ano}`);
}

function filtrar() {
    const texto = String($("#pm_busca").val() || "").trim().toLocaleLowerCase("pt-BR");
    const nivel = $("#pm_nivel").val();
    let visiveis = 0;
    $("#pm_lista .pm-ind").each(function () {
        const t = T.get(this.dataset.chave);
        const mostra = (!nivel || t.nivel === nivel)
            && (!texto || t.nome.toLocaleLowerCase("pt-BR").includes(texto) || (t.responsavel && t.responsavel.nome.toLocaleLowerCase("pt-BR").includes(texto)));
        $(this).toggleClass("d-none", !mostra);
        if (mostra) visiveis++;
    });
    $("#pm_lista .pm-nivel").each(function () { $(this).toggleClass("d-none", !$(this).find(".pm-ind:not(.d-none)").length); });
    $("#pm_sem_resultado").remove();
    if (T.size && !visiveis) $("#pm_lista").prepend(`<div id="pm_sem_resultado">${estado({ icone: "fa-search", titulo: "Nenhum indicador encontrado", html: "Mude a busca ou o nível de gestão." })}</div>`);
}

function receber(dados) {
    config = dados;
    O = new Map((dados.indicadores || []).map((i) => [i.chave, i]));
}

/* ------------------------------------------------------------------ carregar e gravar */

async function carregar() {
    const meu = ++pedido;
    guardado.gravar({ filial: E.filial, ano: E.ano, nivel: $("#pm_nivel").val() });
    config = null;
    O = new Map();
    T = new Map();
    atualizarBarra();
    $("#pm_resumo").text("");
    if (!E.filial) {
        $("#pm_lista").html(estado({ icone: "fa-building", titulo: "Nenhuma empresa liberada para você", html: "Peça a um supervisor a liberação em <b>Cadastros &gt; Colaboradores &gt; Liberação de filial</b>." }));
        return;
    }
    $("#pm_lista").html(estadoCarregando());
    const resultado = await api_requisicao("GET", `/bi/planejamento/configuracao?filial=${encodeURIComponent(E.filial)}&ano=${encodeURIComponent(E.ano)}`, null, { silencioso: true });
    if (meu !== pedido) return;
    const avisoEstado = estadoDaResposta(resultado, { filial: E.filial, urlParametros });
    if (avisoEstado) {
        $("#pm_lista").html(avisoEstado);
        return;
    }
    receber(resultado.dados);
    T = new Map([...O].map(([chave, i]) => [chave, clonar(i)]));
    resumo();
    desenharLista();
    if (destacar && T.has(destacar)) {
        const bloco = document.getElementById(`pm_${destacar}`);
        bloco.classList.add("destaque");
        $(bloco).find("[data-pesos]").trigger("click");
        bloco.scrollIntoView({ block: "center" });
    }
    destacar = "";
}

async function salvar() {
    const m = mudancas();
    if (m.invalidos.length) {
        await Swal.fire({ icon: "warning", title: "Corrija antes de salvar", html: `<ul style="text-align:left;margin:0">${m.invalidos.map((i) => `<li>${escapar(i.texto)}</li>`).join("")}</ul>`, confirmButtonColor: "#375265" });
        const primeiro = m.invalidos[0];
        const bloco = $(`#pm_lista .pm-ind[data-chave="${primeiro.chave}"]`);
        if (primeiro.campo.startsWith("p:")) bloco.find(".pm-pesos").prop("hidden", false);
        bloco.removeClass("d-none").find(".invalido").first().trigger("focus");
        return;
    }
    let gravou = false;
    for (const parte of Object.keys(PARTES)) {
        if (!m[parte].length) continue;
        const r = await api_requisicao("PUT", `/bi/planejamento/configuracao/${parte}`, { filial: E.filial, ano: E.ano, [parte]: m[parte] });
        if (!r.ok) {
            marcarAlterados();
            if (gravou) resumo();
            await avisarErroApi(r, `Não foi possível salvar ${PARTES[parte].titulo}`);
            return;
        }
        gravou = true;
        receber(r.dados); // o que acabou de ser gravado deixa de ser diferença; o resto continua na tela
    }
    if (!gravou) return;
    // Tudo gravado: a tela passa a mostrar o que a API devolveu (inclusive o nome do responsável e os pesos padrão)
    T = new Map([...O].map(([chave, i]) => [chave, clonar(i)]));
    const abertos = $("#pm_lista .pm-pesos:not([hidden])").map(function () { return this.id; }).get();
    resumo();
    desenharLista();
    abertos.forEach((id) => { $(`#${id}`).prop("hidden", false); $(`[aria-controls="${id}"]`).attr("aria-expanded", "true"); });
    toastr["success"]("Metas e indicadores salvos.");
}

async function confirmarDescarte(texto) {
    if (!atualizarBarra()) return true;
    const r = await Swal.fire({
        icon: "warning", title: "Há alterações não salvas", text: texto, showCancelButton: true,
        confirmButtonText: "Descartar", cancelButtonText: "Continuar editando", confirmButtonColor: "#b42318",
    });
    return r.isConfirmed;
}

/* ------------------------------------------------------------------ eventos */

function ligarEventos() {
    const $lista = $("#pm_lista");
    const de = (el) => T.get($(el).closest(".pm-ind").data("chave"));

    $lista.on("change", "[data-ativo]", function () {
        de(this).ativo = $(this).is(":checked") ? "S" : "N";
        marcarAlterados();
    });

    $lista.on("click", "[data-responsavel]", function () {
        const t = de(this);
        const $botao = $(this);
        const aplicar = (responsavel) => {
            t.responsavel = responsavel;
            $botao.toggleClass("vazio", !responsavel).html(responsavelHtml(t));
            marcarAlterados();
        };
        buscarColaborador({
            titulo: `Responsável por ${t.nome}`,
            aoSelecionar: (r) => aplicar({ id: Number(r.codigo), nome: nomeColaborador(r) }),
            aoLimpar: () => aplicar(null),
            temValor: () => !!t.responsavel,
        });
    });

    $lista.on("focus", "[data-mes]", function () { $(this).closest(".pm-ind").data("ultimo", this.dataset.mes); });
    $lista.on("input", "[data-mes]", function () {
        de(this).metas[this.dataset.mes] = lerNumero(this.value);
        marcarAlterados();
    });
    $lista.on("blur", "[data-mes]", function () {
        const v = de(this).metas[this.dataset.mes];
        if (!Number.isNaN(v) && !this.readOnly) this.value = textoNumero(v);
    });

    $lista.on("click", "[data-repetir]", function () {
        const $bloco = $(this).closest(".pm-ind");
        const t = de(this);
        const lista = meses();
        let origem = $bloco.data("ultimo");
        const valido = (mes) => t.metas[mes] !== undefined && t.metas[mes] !== null && !Number.isNaN(t.metas[mes]);
        if (!origem || !valido(origem)) origem = lista.find(valido);
        if (!origem) { toastr["info"]("Preencha a meta de um mês e clique de novo para repetir nos meses seguintes."); return; }
        const seguintes = lista.filter((mes) => mes > origem);
        if (!seguintes.length) { toastr["info"]("Dezembro é o último mês do ano: não há meses seguintes."); return; }
        for (const mes of seguintes) {
            t.metas[mes] = t.metas[origem];
            $bloco.find(`[data-mes="${mes}"]`).val(textoNumero(t.metas[mes]));
        }
        marcarAlterados();
        toastr["success"](`Meta de ${MESES_CURTOS[Number(origem.slice(5)) - 1]} repetida até dezembro.`);
    });

    $lista.on("click", "[data-pesos]", function () {
        const $caixa = $(`#${$(this).attr("aria-controls")}`);
        const abrir = $caixa.prop("hidden");
        $caixa.prop("hidden", !abrir);
        $(this).attr("aria-expanded", String(abrir));
    });
    $lista.on("input", "[data-peso]", function () {
        de(this).influencia[Number(this.dataset.peso)].peso = lerNumero(this.value);
        marcarAlterados();
    });
    $lista.on("click", "[data-padrao]", function () {
        const l = de(this).influencia[Number(this.dataset.padrao)];
        l.peso = l.peso_padrao;
        $(this).closest(".pm-peso").find("[data-peso]").val(textoNumero(l.peso));
        marcarAlterados();
    });
    $lista.on("click", ".pe-tentar", () => carregar());

    let espera = null;
    $("#pm_busca").on("input", () => { clearTimeout(espera); espera = setTimeout(filtrar, 200); });
    $("#pm_nivel").on("change", () => { guardado.gravar({ filial: E.filial, ano: E.ano, nivel: $("#pm_nivel").val() }); filtrar(); });
    $("#pm_limpar").on("click", () => { $("#pm_busca").val(""); $("#pm_nivel").val("").trigger("change"); });

    $("#pm_filial").on("change", async function () {
        if (!(await confirmarDescarte("Ao trocar de empresa, o que não foi salvo é descartado."))) { $(this).val(String(E.filial)); return; }
        E.filial = Number($(this).val()) || null;
        carregar();
    });
    $("#pm_ano").on("change", async function () {
        if (!(await confirmarDescarte("Ao trocar o ano, o que não foi salvo é descartado."))) { $(this).val(String(E.ano)); return; }
        E.ano = Number($(this).val());
        carregar();
    });

    $("#pm_cancelar").on("click", async () => {
        if (!(await confirmarDescarte("As alterações desta tela voltam ao que está gravado."))) return;
        T = new Map([...O].map(([chave, i]) => [chave, clonar(i)]));
        desenharLista();
    });
    $("#pm_salvar").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        salvar();
    });

    window.addEventListener("beforeunload", (e) => {
        if (!config || !atualizarBarra()) return;
        e.preventDefault();
        e.returnValue = "";
    });
}

async function iniciar() {
    const salvo = guardado.ler();
    const painel = memoria("pe_painel").ler();
    const atual = new Date().getFullYear();
    $("#pm_ano").html([atual + 1, atual, atual - 1, atual - 2].map((a) => `<option value="${a}">${a}</option>`).join(""));
    $("#pm_nivel").append(ORDEM_NIVEIS.map((n) => `<option value="${n}">${nomeNivel(n)}</option>`).join(""));
    if ([atual + 1, atual, atual - 1, atual - 2].includes(Number(salvo.ano))) E.ano = Number(salvo.ano);
    if (ORDEM_NIVEIS.includes(salvo.nivel)) $("#pm_nivel").val(salvo.nivel);
    $("#pm_ano").val(String(E.ano));

    try {
        empresas = await carregarEmpresas();
    } catch (erro) {
        console.error(erro);
        empresas = [];
    }
    $("#pm_filial").html(opcoesEmpresas(empresas));

    // Aberta pelo painel ou pelo log de usuário: ?registro=<empresa>:<indicador>
    const registro = String(new URLSearchParams(location.search).get("registro") || "");
    const [filialPedida, chavePedida] = registro.split(":");
    const preferida = [Number(filialPedida), Number(salvo.filial), Number(painel.filial)].find((f) => empresas.some((e) => e.codigo === f));
    E.filial = preferida || (empresas.length ? empresas[0].codigo : null);
    if (chavePedida && Number(filialPedida) === E.filial) { destacar = chavePedida; $("#pm_nivel").val(""); }
    if (E.filial) $("#pm_filial").val(String(E.filial));

    ligarEventos();
    carregar();
}

iniciar();
