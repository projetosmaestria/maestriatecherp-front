import { api_requisicao } from "../../helpers/api/requisicao.js";
import { horasMinutos } from "../../helpers/buscas/disciplina.js";

/*
 * Cadastro de disciplinas (app/Views/pedagogia/cadastros/campos/disciplinas.php): lista de aulas com nome, duração e
 * ordem, como no desktop (u_cadastrodisciplina.pas), e a prévia da listagem (GET /disciplina/:id/resumo).
 *
 *   A ordem da lista é a prioridade da aula. Cada aula gravada volta com o código: na alteração ele vai junto, para a
 *   API alterar a aula no lugar (os conteúdos programáticos dela continuam ligados); aula sem código é nova.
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
                    ${Number(a.qtd_conteudos) ? `<div class="grid-subtitulo"><i class="fas fa-list-ul mr-1"></i>${a.qtd_conteudos} conteúdo(s) programático(s)</div>` : ""}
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
    estado.aulas.push({ codigo: 0, descricao, duracao, qtd_conteudos: 0 });
    $("#nova_aula_descricao, #nova_aula_duracao").val("");
    desenharAulas();
    alterou();
    $("#nova_aula_descricao").trigger("focus");
}

async function removerAula(indice) {
    const a = estado.aulas[indice];
    if (Number(a.qtd_conteudos)) {
        const { isConfirmed } = await Swal.fire({
            icon: "warning", title: "Retirar a aula?",
            html: `A aula <b>${esc(a.descricao)}</b> tem ${a.qtd_conteudos} conteúdo(s) programático(s), que serão apagados junto ao salvar.`,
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
        if (leitura) return;
        const $f = $("#form-cadastro");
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
        $f.on("click", ".remover-aula", function () { removerAula(Number($(this).data("indice"))); });
        $f.on("blur", "#valor_hora", function () {
            const n = numeroBr(this.value);
            if (Number.isFinite(n)) this.value = br(n);
        });
    },
    preencher(r) {
        estado.aulas = (r.aulas || []).map((a) => ({ codigo: Number(a.codigo) || 0, descricao: a.descricao, duracao: a.duracao, qtd_conteudos: Number(a.qtd_conteudos) || 0 }));
        $("#valor_hora").val(br(r.valor_hora));
        $("#id_saxweb").val(Number(r.id_saxweb) ? String(r.id_saxweb) : "");
        desenharAulas();
    },
    /** Duplicar disciplina (Mais ações): as aulas entram como novas, sem os conteúdos da original. */
    aoDuplicar() {
        estado.aulas = estado.aulas.map((a) => ({ ...a, codigo: 0, qtd_conteudos: 0 }));
        desenharAulas();
    },
    coletar() {
        const dados = {
            aulas: estado.aulas.map((a) => ({ ...(a.codigo ? { codigo: a.codigo } : {}), descricao: String(a.descricao || "").trim(), duracao: normalizarDuracao(a.duracao) || String(a.duracao || "").trim() })),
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
        ? `<ol class="mb-0 pl-3">${(d.aulas || []).map((a) => `<li>${esc(a.descricao)} <small class="text-muted">${esc(a.duracao)}${Number(a.qtd_conteudos) ? ` · ${a.qtd_conteudos} conteúdo(s)` : ""}</small></li>`).join("")}</ol>`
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
