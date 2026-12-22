import { api_requisicao } from "../../helpers/api/requisicao.js";
import { horasMinutos } from "../../helpers/buscas/disciplina.js";

/*
 * Cadastro de disciplinas (app/Views/pedagogia/cadastros/campos/disciplinas.php): lista de aulas com nome, duração e
 * ordem, como no desktop (u_cadastrodisciplina.pas), e a prévia da listagem (GET /disciplina/:id/resumo).
 *
 *   A ordem da lista é a prioridade da aula. Cada aula gravada volta com o código: na alteração ele vai junto, para a
 *   API alterar a aula no lugar; aula sem código é nova.
 *   Conteúdos programáticos (u_cadastroaula.pas do desktop): lista por aula, em uma área que abre e fecha, com nome,
 *   ordem e o diferencial da aula. Colar uma lista inclui um conteúdo por linha. O que já foi dado em pauta (pautas > 0)
 *   não sai, nem a aula dele.
 * A API confere tudo de novo (422 com a lista dos problemas).
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const br = (v) => (String(v ?? "").trim() !== "" && Number.isFinite(Number(v)) ? Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");
/** "1.234,5" ou "45.00" -> número (NaN se vazio ou inválido). */
const numeroBr = (v) => {
    const t = String(v ?? "").trim();
    return t === "" ? NaN : Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
};
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const estado = { aulas: [] };
let leitura = false;
let integracaoSaxweb = false;
let alterou = () => {};

/** Duração digitada -> 'HH:MM' ("2" = 2 horas, "130" = 01:30, "1:5" = 01:05); '' se não der para entender. */
export function normalizarDuracao(valor) {
    const t = String(valor ?? "").trim();
    let h;
    let m;
    if (/^\d{1,2}:\d{1,2}$/.test(t)) [h, m] = t.split(":").map(Number);
    else if (/^\d{3,4}$/.test(t)) [h, m] = [Number(t.slice(0, -2)), Number(t.slice(-2))];
    else if (/^\d{1,2}$/.test(t)) [h, m] = [Number(t), 0];
    else return "";
    if (m > 59) return "";
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
const minutos = (hhmm) => {
    const [h, m] = String(hhmm || "").split(":").map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : 0;
};

/* ---------- aulas ---------- */

function atualizarCarga() {
    const itens = estado.aulas;
    const carga = itens.reduce((s, a) => s + minutos(normalizarDuracao(a.duracao)), 0);
    $("#qtd_aulas").text(itens.length || "");
    $("#resumo_carga").html(itens.length ? `<i class="fas fa-clock mr-1"></i>Carga horária: <strong>${horasMinutos(carga)}</strong>` : "");
}

const MAX_CONTEUDOS = 200;
const chaveTexto = (t) => String(t ?? "").trim().toLocaleLowerCase("pt-BR");
const quantos = (n, um, varios) => `${n} ${Number(n) === 1 ? um : varios}`;
const emPautas = (n) => quantos(n, "pauta de chamada", "pautas de chamada");
const usadosEm = (a) => (a.conteudos || []).filter((c) => Number(c.pautas));

/** Texto digitado ou colado -> um conteúdo por linha, sem marcadores ("•", "-") nem a numeração da lista. */
export function linhasDeConteudo(texto) {
    const linhas = String(texto ?? "").split(/\r?\n/).map((l) => l.replace(/^\s*[•▪*–—-]\s+/, "").trim()).filter(Boolean);
    const numeradas = linhas.length > 1 && linhas.every((l) => /^\d{1,3}[.)]\s+\S/.test(l));
    return numeradas ? linhas.map((l) => l.replace(/^\d{1,3}[.)]\s+/, "")) : linhas;
}

function areaConteudos(a, i) {
    const lista = a.conteudos;
    if (leitura) {
        const itens = lista.length
            ? `<ol class="mb-0 pl-4">${lista.map((c) => `<li>${esc(c.descricao)}${Number(c.pautas) ? ` <small class="text-muted">dado em ${emPautas(c.pautas)}</small>` : ""}</li>`).join("")}</ol>`
            : '<p class="text-muted mb-0">Nenhum conteúdo.</p>';
        return itens + (a.diferencial ? `<div class="mt-2"><small class="text-muted d-block">Diferencial da aula</small><div style="white-space:pre-wrap">${esc(a.diferencial)}</div></div>` : "");
    }
    return `${lista.map((c, j) => `
        <div class="d-flex align-items-start flex-wrap mb-1" style="gap:.5rem">
            <span class="text-muted small text-right pt-2" style="width:1.5rem">${j + 1}.</span>
            <div style="flex:1 1 12rem">
                <label class="sr-only" for="conteudo_${i}_${j}">Conteúdo ${j + 1} da aula ${i + 1}</label>
                <input type="text" class="form-control form-control-sm conteudo-descricao" id="conteudo_${i}_${j}" data-indice="${i}" data-conteudo="${j}" maxlength="100" value="${esc(c.descricao)}">
                ${Number(c.pautas) ? `<div class="ajuda conteudo-uso">${avisoUso(c)}</div>` : ""}
            </div>
            <div class="btn-group btn-group-sm flex-shrink-0 ml-auto">
                <button type="button" class="btn btn-light border mover-conteudo" data-indice="${i}" data-conteudo="${j}" data-passo="-1" title="Subir na ordem" aria-label="Subir o conteúdo ${j + 1}" ${j === 0 ? "disabled" : ""}><i class="fas fa-arrow-up"></i></button>
                <button type="button" class="btn btn-light border mover-conteudo" data-indice="${i}" data-conteudo="${j}" data-passo="1" title="Descer na ordem" aria-label="Descer o conteúdo ${j + 1}" ${j === lista.length - 1 ? "disabled" : ""}><i class="fas fa-arrow-down"></i></button>
                <button type="button" class="btn btn-light border text-danger remover-conteudo" data-indice="${i}" data-conteudo="${j}" title="Retirar o conteúdo" aria-label="Retirar o conteúdo ${j + 1}"><i class="fas fa-times"></i></button>
            </div>
        </div>`).join("")}
        <label class="mb-1 mt-1" for="novo_conteudo_${i}">Novo conteúdo</label>
        <div class="input-group input-group-sm">
            <input type="text" class="form-control form-control-sm novo-conteudo" id="novo_conteudo_${i}" data-indice="${i}" maxlength="100" autocomplete="off" placeholder="Ex.: Referência absoluta">
            <div class="input-group-append"><button type="button" class="btn btn-outline-primary add-conteudo" data-indice="${i}"><i class="fas fa-plus mr-1"></i> Adicionar</button></div>
        </div>
        <div class="ajuda">Para incluir vários de uma vez, cole uma lista com um conteúdo por linha.</div>
        <div class="form-group mt-2 mb-0">
            <label for="diferencial_${i}">Diferencial da aula</label>
            <textarea class="form-control form-control-sm aula-diferencial" id="diferencial_${i}" data-indice="${i}" rows="2" maxlength="5000" placeholder="Opcional">${esc(a.diferencial)}</textarea>
        </div>`;
}
const avisoUso = (c) => `Dado em ${emPautas(c.pautas)}.${chaveTexto(c.descricao) !== chaveTexto(c.original) ? " <b>O nome novo aparece também nas pautas já lançadas.</b>" : ""}`;

/** Inclui os conteúdos na aula, pulando os repetidos; devolve quantos entraram. */
function incluirConteudos(i, textos) {
    const a = estado.aulas[i];
    const nomes = new Set(a.conteudos.map((c) => chaveTexto(c.descricao)));
    const repetidos = [];
    let entraram = 0;
    textos.forEach((t) => {
        if (nomes.has(chaveTexto(t))) return repetidos.push(t);
        nomes.add(chaveTexto(t));
        a.conteudos.push({ codigo: 0, descricao: t, original: t, pautas: 0 });
        entraram += 1;
    });
    if (repetidos.length) toastr["info"](esc(repetidos.length === 1 ? `${repetidos[0]} já está nesta aula.` : `${repetidos.length} conteúdos já estavam nesta aula e não foram repetidos.`));
    if (entraram) alterou();
    return entraram;
}

function adicionarConteudo(i) {
    const textos = linhasDeConteudo($(`#novo_conteudo_${i}`).val());
    if (textos.length) {
        incluirConteudos(i, textos);
        desenharAulas();
    }
    $(`#novo_conteudo_${i}`).trigger("focus");
}

/** O que foi digitado em "Novo conteúdo" e não foi adicionado entra ao salvar. */
function incluirDigitados() {
    let mudou = false;
    $(".novo-conteudo").each(function () {
        const textos = linhasDeConteudo(this.value);
        if (!textos.length) return;
        incluirConteudos(Number($(this).data("indice")), textos);
        mudou = true;
    });
    if (mudou) desenharAulas();
}

function removerConteudo(i, j) {
    const c = estado.aulas[i].conteudos[j];
    if (Number(c.pautas)) {
        Swal.fire({ icon: "warning", title: "Conteúdo já dado", html: `<b>${esc(c.original)}</b> já foi dado em ${emPautas(c.pautas)} e não pode ser retirado. Se o nome estiver errado, corrija o texto.` });
        return;
    }
    estado.aulas[i].conteudos.splice(j, 1);
    desenharAulas();
    alterou();
    $(`#novo_conteudo_${i}`).trigger("focus");
}

function desenharAulas() {
    const itens = estado.aulas;
    atualizarCarga();
    if (!itens.length) {
        $("#lista_aulas").html(`<p class="text-muted mb-2">${leitura ? "Nenhuma aula." : "Nenhuma aula. Informe o nome e a duração abaixo e use \"Adicionar aula\"."}</p>`);
        return;
    }
    const dis = leitura ? "disabled" : "";
    $("#lista_aulas").html(`<ul class="list-group mb-2">${itens.map((a, i) => `
        <li class="list-group-item">
            <div class="d-flex align-items-center flex-wrap" style="gap:.5rem">
                <span class="badge badge-light border" title="Ordem da aula">${i + 1}ª</span>
                <div class="flex-grow-1" style="min-width:12rem">
                    ${leitura
                        ? `<div class="grid-titulo">${esc(a.descricao)}</div>`
                        : `<label class="sr-only" for="aula_descricao_${i}">Nome da aula ${i + 1}</label>
                           <input type="text" class="form-control form-control-sm aula-descricao" id="aula_descricao_${i}" data-indice="${i}" maxlength="100" value="${esc(a.descricao)}" ${dis}>`}
                </div>
                <div class="d-flex align-items-center ml-auto" style="gap:.5rem">
                <div style="width:5.5rem">
                    ${leitura
                        ? `<span class="grid-numero">${esc(normalizarDuracao(a.duracao) || a.duracao)}</span>`
                        : `<label class="sr-only" for="aula_duracao_${i}">Duração da aula ${i + 1}</label>
                           <input type="text" class="form-control form-control-sm aula-duracao text-center" id="aula_duracao_${i}" data-indice="${i}" inputmode="numeric" maxlength="5" placeholder="hh:mm" value="${esc(a.duracao)}" ${dis}>`}
                </div>
                ${leitura ? "" : `<div class="btn-group btn-group-sm flex-shrink-0">
                    <button type="button" class="btn btn-light border mover-aula" data-indice="${i}" data-passo="-1" title="Subir na ordem" aria-label="Subir a aula ${i + 1}" ${i === 0 ? "disabled" : ""}><i class="fas fa-arrow-up"></i></button>
                    <button type="button" class="btn btn-light border mover-aula" data-indice="${i}" data-passo="1" title="Descer na ordem" aria-label="Descer a aula ${i + 1}" ${i === itens.length - 1 ? "disabled" : ""}><i class="fas fa-arrow-down"></i></button>
                    <button type="button" class="btn btn-light border text-danger remover-aula" data-indice="${i}" title="Retirar a aula" aria-label="Retirar a aula ${i + 1}"><i class="fas fa-times"></i></button>
                </div>`}
                </div>
            </div>
            <button type="button" class="btn btn-sm btn-link px-0 abrir-conteudos" data-indice="${i}" aria-expanded="${a.aberta ? "true" : "false"}" aria-controls="conteudos_${i}">
                <i class="fas fa-chevron-${a.aberta ? "down" : "right"} mr-1"></i>Conteúdos${a.conteudos.length ? ` (${a.conteudos.length})` : ""}${a.diferencial ? " e diferencial" : ""}
            </button>
            <div id="conteudos_${i}" class="${a.aberta ? "" : "d-none"}">${areaConteudos(a, i)}</div>
        </li>`).join("")}</ul>`);
}

function adicionarAula() {
    const descricao = String($("#nova_aula_descricao").val() || "").trim();
    const duracao = normalizarDuracao($("#nova_aula_duracao").val());
    $("#nova_aula_descricao, #nova_aula_duracao").removeClass("is-invalid");
    if (!descricao || !duracao || minutos(duracao) <= 0) {
        if (!descricao) $("#nova_aula_descricao").addClass("is-invalid");
        if (!duracao || minutos(duracao) <= 0) $("#nova_aula_duracao").addClass("is-invalid");
        Swal.fire({ icon: "warning", title: "Revise a aula", text: !descricao ? "Informe o nome da aula." : "Informe a duração em horas e minutos, maior que zero (ex.: 01:30)." })
            .then(() => $(descricao ? "#nova_aula_duracao" : "#nova_aula_descricao").trigger("focus"));
        return;
    }
    estado.aulas.push({ codigo: 0, descricao, duracao, conteudos: [], diferencial: "", aberta: false });
    $("#nova_aula_descricao, #nova_aula_duracao").val("");
    desenharAulas();
    alterou();
    $("#nova_aula_descricao").trigger("focus");
}

async function removerAula(indice) {
    const a = estado.aulas[indice];
    const usados = usadosEm(a);
    if (usados.length) {
        Swal.fire({
            icon: "warning", title: "Aula com conteúdo já dado",
            html: `A aula <b>${esc(a.descricao)}</b> não pode ser retirada, porque estes conteúdos já foram dados:<ul class="text-left mb-0 mt-2">${usados.map((c) => `<li>${esc(c.original)}: ${emPautas(c.pautas)}</li>`).join("")}</ul>`,
        });
        return;
    }
    if (a.conteudos.length) {
        const { isConfirmed } = await Swal.fire({
            icon: "warning", title: "Retirar a aula?",
            html: `A aula <b>${esc(a.descricao)}</b> tem ${quantos(a.conteudos.length, "conteúdo, que será apagado", "conteúdos, que serão apagados")} junto ao salvar.`,
            showCancelButton: true, confirmButtonText: "Retirar", cancelButtonText: "Cancelar",
        });
        if (!isConfirmed) return;
    }
    estado.aulas.splice(indice, 1);
    desenharAulas();
    alterou();
}

export const extrasDisciplina = {
    async iniciar({ modo, marcarAlterado, opcoes: dados }) {
        leitura = modo === "view";
        alterou = marcarAlterado;
        integracaoSaxweb = !!(dados && dados.integracao_saxweb);
        $("#grupo_id_saxweb").toggleClass("d-none", !integracaoSaxweb);
        desenharAulas();
        const $f = $("#form-cadastro");
        $f.on("click", ".abrir-conteudos", function () {
            const i = Number($(this).data("indice"));
            const a = estado.aulas[i];
            a.aberta = !a.aberta;
            $(`#conteudos_${i}`).toggleClass("d-none", !a.aberta);
            $(this).attr("aria-expanded", String(a.aberta)).find("i").toggleClass("fa-chevron-down", a.aberta).toggleClass("fa-chevron-right", !a.aberta);
            if (a.aberta && !leitura && !a.conteudos.length) $(`#novo_conteudo_${i}`).trigger("focus");
        });
        if (leitura) return;
        $f.on("click", "#btn_add_aula", adicionarAula);
        $f.on("keydown", "#nova_aula_descricao, #nova_aula_duracao", (e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            if (e.target.id === "nova_aula_descricao" && !$("#nova_aula_duracao").val()) $("#nova_aula_duracao").trigger("focus");
            else adicionarAula();
        });
        $f.on("blur", "#nova_aula_duracao", function () { if (normalizarDuracao(this.value)) this.value = normalizarDuracao(this.value); });
        $f.on("input", ".aula-descricao", function () { estado.aulas[Number($(this).data("indice"))].descricao = this.value; });
        $f.on("input", ".aula-duracao", function () { estado.aulas[Number($(this).data("indice"))].duracao = this.value; });
        // Sem redesenhar a lista: o foco já está indo para o próximo campo
        $f.on("blur", ".aula-duracao", function () {
            const normal = normalizarDuracao(this.value);
            if (normal) {
                this.value = normal;
                estado.aulas[Number($(this).data("indice"))].duracao = normal;
                atualizarCarga();
            }
        });
        $f.on("click", ".mover-aula", function () {
            const i = Number($(this).data("indice"));
            const j = i + Number($(this).data("passo"));
            if (j < 0 || j >= estado.aulas.length) return;
            [estado.aulas[i], estado.aulas[j]] = [estado.aulas[j], estado.aulas[i]];
            desenharAulas();
            alterou();
            $(`.mover-aula[data-indice="${j}"][data-passo="${$(this).data("passo")}"]`).trigger("focus");
        });
        $f.on("input", ".conteudo-descricao", function () {
            const c = estado.aulas[Number($(this).data("indice"))].conteudos[Number($(this).data("conteudo"))];
            c.descricao = this.value;
            if (Number(c.pautas)) $(this).siblings(".conteudo-uso").html(avisoUso(c));
        });
        $f.on("input", ".aula-diferencial", function () { estado.aulas[Number($(this).data("indice"))].diferencial = this.value; });
        $f.on("click", ".add-conteudo", function () { adicionarConteudo(Number($(this).data("indice"))); });
        $f.on("keydown", ".novo-conteudo", function (e) {
            if (e.key !== "Enter") return;
            e.preventDefault();
            adicionarConteudo(Number($(this).data("indice")));
        });
        // Colar uma lista: o campo de uma linha juntaria tudo; aqui cada linha vira um conteúdo
        $f.on("paste", ".novo-conteudo", function (e) {
            const dados = e.originalEvent.clipboardData;
            const textos = linhasDeConteudo(dados ? dados.getData("text") : "");
            if (textos.length < 2) return;
            e.preventDefault();
            const i = Number($(this).data("indice"));
            incluirConteudos(i, textos);
            desenharAulas();
            $(`#novo_conteudo_${i}`).trigger("focus");
        });
        $f.on("click", ".mover-conteudo", function () {
            const i = Number($(this).data("indice"));
            const passo = Number($(this).data("passo"));
            const j = Number($(this).data("conteudo"));
            const lista = estado.aulas[i].conteudos;
            if (j + passo < 0 || j + passo >= lista.length) return;
            [lista[j], lista[j + passo]] = [lista[j + passo], lista[j]];
            desenharAulas();
            alterou();
            $(`.mover-conteudo[data-indice="${i}"][data-conteudo="${j + passo}"][data-passo="${passo}"]`).trigger("focus");
        });
        $f.on("click", ".remover-conteudo", function () { removerConteudo(Number($(this).data("indice")), Number($(this).data("conteudo"))); });
        $f.on("click", ".remover-aula", function () { removerAula(Number($(this).data("indice"))); });
        $f.on("blur", "#valor_hora", function () {
            const n = numeroBr(this.value);
            if (Number.isFinite(n)) this.value = br(n);
        });
    },
    preencher(r) {
        estado.aulas = (r.aulas || []).map((a) => ({ codigo: Number(a.codigo) || 0, descricao: a.descricao, duracao: a.duracao, diferencial: a.diferencial || "",
            conteudos: (a.conteudos || []).map((c) => ({ codigo: Number(c.codigo) || 0, descricao: c.descricao, original: c.descricao, pautas: Number(c.pautas) || 0 })),
            aberta: leitura && !!((a.conteudos || []).length || a.diferencial) }));
        $("#valor_hora").val(br(r.valor_hora));
        $("#id_saxweb").val(Number(r.id_saxweb) ? String(r.id_saxweb) : "");
        desenharAulas();
    },
    /** Duplicar disciplina (Mais ações): as aulas entram como novas, com os conteúdos e o diferencial da original. */
    aoDuplicar() {
        estado.aulas = estado.aulas.map((a) => ({ ...a, codigo: 0, conteudos: a.conteudos.map((c) => ({ ...c, codigo: 0, pautas: 0 })) }));
        desenharAulas();
    },
    coletar() {
        if (!leitura) incluirDigitados();
        const dados = {
            aulas: estado.aulas.map((a) => ({ ...(a.codigo ? { codigo: a.codigo } : {}), descricao: String(a.descricao || "").trim(), duracao: normalizarDuracao(a.duracao) || String(a.duracao || "").trim(),
                diferencial: String(a.diferencial || "").trim(),
                conteudos: a.conteudos.map((c) => ({ ...(c.codigo ? { codigo: c.codigo } : {}), descricao: String(c.descricao || "").trim() })) })),
        };
        if (integracaoSaxweb) dados.id_saxweb = String($("#id_saxweb").val() || "").trim();
        return dados;
    },
    validar(d) {
        const p = [];
        const valor = String(d.valor_hora || "").trim();
        const numero = numeroBr(valor);
        if (valor && !(numero >= 0 && numero <= 999.99)) p.push({ campo: "#valor_hora", texto: "Valor da hora-aula: de R$ 0,00 a R$ 999,99" });
        if (integracaoSaxweb && d.id_saxweb && !/^\d{1,9}$/.test(d.id_saxweb)) p.push({ campo: "#id_saxweb", texto: "Código no SAXWeb: só números" });
        if (!d.aulas.length) p.push({ campo: "#nova_aula_descricao", texto: "Inclua ao menos uma aula" });
        d.aulas.forEach((a, i) => {
            if (!a.descricao) p.push({ campo: `#aula_descricao_${i}`, texto: `Aula ${i + 1}: informe o nome` });
            const normal = normalizarDuracao(a.duracao);
            if (!normal || minutos(normal) <= 0) p.push({ campo: `#aula_duracao_${i}`, texto: `Aula ${i + 1}${a.descricao ? ` (${a.descricao})` : ""}: informe a duração (hh:mm), maior que zero` });
            const nomes = new Set();
            const doConteudo = [];
            a.conteudos.forEach((c, j) => {
                const nome = `Aula ${i + 1}${a.descricao ? ` (${a.descricao})` : ""}`;
                const campo = `#conteudo_${i}_${j}`;
                if (!c.descricao) doConteudo.push({ campo, texto: `${nome}: informe o conteúdo ${j + 1}` });
                else if (c.descricao.length > 100) doConteudo.push({ campo, texto: `${nome}: o conteúdo ${j + 1} deve ter até 100 caracteres` });
                else if (nomes.has(chaveTexto(c.descricao))) doConteudo.push({ campo, texto: `${nome}: o conteúdo ${c.descricao} está repetido` });
                nomes.add(chaveTexto(c.descricao));
            });
            if (a.conteudos.length > MAX_CONTEUDOS) doConteudo.push({ campo: `#novo_conteudo_${i}`, texto: `Aula ${i + 1}: até ${MAX_CONTEUDOS} conteúdos por aula` });
            // O campo a corrigir precisa estar à vista
            if (doConteudo.length && !estado.aulas[i].aberta) {
                estado.aulas[i].aberta = true;
                desenharAulas();
            }
            p.push(...doConteudo);
        });
        return p;
    },
};

/* ---------- prévia na listagem ---------- */

export async function carregarResumoDisciplina(codigo) {
    const r = await api_requisicao("GET", `/disciplina/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");

export function desenharResumoDisciplina(d) {
    const selo = d.ativo === "N" ? '<span class="badge badge-secondary ml-1">Inativa</span>' : '<span class="badge badge-success ml-1">Ativa</span>';
    const titulo = `${esc(d.descricao)} ${selo}`;
    const subtitulo = `${esc(d.sigla)} · Cód. ${esc(d.codigo)}`;
    const aulas = (d.aulas || []).length
        ? `<ol class="mb-0 pl-3">${(d.aulas || []).map((a) => `<li>${esc(a.descricao)} <small class="text-muted">${esc(a.duracao)}${Number(a.qtd_conteudos) ? ` · ${quantos(a.qtd_conteudos, "conteúdo", "conteúdos")}` : ""}</small></li>`).join("")}</ol>`
        : '<p class="text-muted mb-0">Nenhuma aula.</p>';
    const pacote = (c) => [c.nome_pacote, c.nome_sub_pacote].filter(Boolean).join(" > ");
    const cursos = (d.cursos || []).length
        ? (d.cursos || []).map((c) => `<div class="mb-1"><div>${esc(c.descricao)} <small class="text-muted">${esc(c.sigla)}</small>${c.ativo === "N" ? ' <span class="badge badge-secondary">Inativo</span>' : ""}</div>
            <div class="grid-subtitulo">${pacote(c) ? `${esc(pacote(c))} · ` : ""}média ${Number(c.media).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} · frequência ${Number(c.frequencia).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%</div></div>`).join("")
        : '<p class="text-muted mb-0">Nenhum curso usa esta disciplina.</p>';
    const corpo = `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Carga horária</small><strong>${horasMinutos(d.carga_minutos)}</strong><small>${(d.aulas || []).length} aula(s)</small></div>
            <div class="pd-indicador"><small>Hora-aula</small><strong>${moeda(d.valor_hora)}</strong><small>&nbsp;</small></div>
            <div class="pd-indicador"><small>Cursos</small><strong>${Number(d.qtd_cursos) || 0}</strong><small>${Number(d.qtd_turmas) ? `${d.qtd_turmas} turma(s)` : "&nbsp;"}</small></div>
        </div>
        <section class="pd-secao"><h3>Aulas</h3>${aulas}</section>
        <section class="pd-secao"><h3>Cursos com a disciplina</h3>${cursos}</section>
        <section class="pd-secao">
            <h3>Uso</h3>
            ${linha("Turmas dos cursos", String(Number(d.qtd_turmas) || 0))}
            ${linha("Contratos de aluno", String(Number(d.qtd_contratos) || 0))}
            ${linha("Pautas de chamada", String(Number(d.qtd_pautas) || 0))}
        </section>`;
    return { titulo, subtitulo, corpo };
}
