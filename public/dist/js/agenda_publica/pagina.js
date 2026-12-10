/*
 * Link de agendamento da Agenda (agendar/<código>, sem login; App\Controllers\AgendaPublica). Quem recebe o link
 * escolhe o tipo de reunião, um horário livre e informa os dados; o pedido vai para o colaborador aceitar (ou é
 * confirmado na hora, conforme o tipo). No modo "cancelar" (link do e-mail), mostra o pedido e permite cancelar.
 * Tudo por POST com JSON para agendar/* (mesma origem); as gravações levam o token do formulário (X-Token-Form).
 * Sem bibliotecas e sem innerHTML com dados: os textos entram por textContent.
 */

const raiz = document.getElementById("ag");
const codigo = raiz.dataset.codigo;
const acoes = raiz.dataset.acoes || "./";
let formulario = "";
let dados = null;
let tipo = null;
let semana = "";
let escolhido = "";

/* ---------------------------------------------------------------- apoio */

/** Cria um elemento: h("div", { class: "x" }, "texto", filho...) */
function h(tag, atributos = {}, ...filhos) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(atributos)) {
        if (v === false || v === null || v === undefined) continue;
        if (k === "class") el.className = v;
        else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? "" : v);
    }
    for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) el.append(f instanceof Node ? f : String(f));
    return el;
}

async function chamar(rota, corpo, gravacao = false) {
    try {
        const r = await fetch(`${acoes}${rota}`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json", ...(gravacao ? { "X-Token-Form": formulario } : {}) },
            body: JSON.stringify({ codigo, ...corpo }),
            credentials: "same-origin",
        });
        let json = {};
        try { json = await r.json(); } catch (e) { json = {}; }
        return { ok: r.ok, status: r.status, dados: json };
    } catch (e) {
        return { ok: false, status: 0, dados: { message: "Sem conexão. Confira a internet e tente de novo." } };
    }
}

const p2 = (n) => String(n).padStart(2, "0");
const paraData = (iso) => new Date(`${iso.slice(0, 10)}T12:00:00Z`);
const somarDias = (iso, n) => { const d = paraData(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const diaCurto = (iso) => paraData(iso).toLocaleDateString("pt-BR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const diaLongo = (iso) => paraData(iso).toLocaleDateString("pt-BR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const horaDe = (sql) => String(sql).slice(11, 16);

function fimDaPagina(icone, titulo, ...texto) {
    raiz.replaceChildren(h("div", { class: "cf-card cf-fim" },
        icone ? h("div", { class: "cf-fim-icone ag-ok-icone", "aria-hidden": "true" }, "✓") : null,
        h("h1", {}, titulo), ...texto.map((t) => h("p", {}, t))));
    raiz.setAttribute("aria-busy", "false");
}

function erroGeral(r) {
    if (r.status === 404) return fimDaPagina(false, "Link inválido ou desativado", r.dados.message || "Peça um novo link a quem o enviou.");
    if (r.status === 429) return fimDaPagina(false, "Muitas tentativas", r.dados.message || "Aguarde alguns minutos e tente de novo.");
    return fimDaPagina(false, "Indisponível no momento", r.dados.message || "Tente de novo em alguns minutos.");
}

/* ---------------------------------------------------------------- agendar */

function topo() {
    return h("header", { class: "ag-topo" },
        h("h1", {}, dados.titulo),
        h("div", { class: "cf-sub" }, [dados.colaborador, dados.empresa].filter(Boolean).join(" · ")),
        dados.apresentacao ? h("p", { class: "ag-apresentacao" }, dados.apresentacao) : null);
}

function cartaoTipos() {
    const lista = h("div", { class: "ag-tipos", role: "group", "aria-label": "Tipo de reunião" },
        dados.tipos.map((t) => h("button", {
            type: "button", class: "ag-tipo", "aria-pressed": String(tipo && tipo.id === t.id),
            onclick: () => { tipo = t; escolhido = ""; semana = dados.hoje; carregarHorarios().then(desenharFormulario); },
        }, h("strong", {}, t.titulo), h("span", {}, [`${t.duracao} minutos`, t.local].filter(Boolean).join(" · ")), t.descricao ? h("span", {}, t.descricao) : null)));
    return h("section", { class: "cf-card" }, h("h2", { class: "ag-passo" }, h("span", { class: "ag-passo-num" }, "1"), "Tipo de reunião"), lista);
}

function cartaoHorarios() {
    const ultimaSemana = somarDias(semana, 7) > dados.ultimo_dia;
    return h("section", { class: "cf-card", id: "ag_horarios" },
        h("h2", { class: "ag-passo" }, h("span", { class: "ag-passo-num" }, "2"), "Dia e horário"),
        h("div", { class: "ag-semana" },
            h("button", { type: "button", class: "cf-btn", disabled: semana <= dados.hoje, onclick: () => { semana = somarDias(semana, -7); if (semana < dados.hoje) semana = dados.hoje; carregarHorarios(); }, "aria-label": "Semana anterior" }, "‹ Anterior"),
            h("div", { class: "ag-semana-titulo", id: "ag_semana" }, `${diaCurto(semana)} a ${diaCurto(somarDias(semana, 6))}`),
            h("button", { type: "button", class: "cf-btn", disabled: ultimaSemana, onclick: () => { semana = somarDias(semana, 7); carregarHorarios(); }, "aria-label": "Próxima semana" }, "Próxima ›")),
        h("div", { id: "ag_dias", class: "ag-dias", "aria-live": "polite" }, h("div", { class: "cf-carregando" }, h("span", { class: "cf-spinner" }), "Buscando horários livres…")),
        h("p", { class: "cf-muted" }, `Horários no ${dados.fuso.replace(/^H/, "h")}.`));
}

async function carregarHorarios() {
    desenhar();
    const r = await chamar("horarios", { tipo: tipo.id, inicio: semana });
    const caixa = document.getElementById("ag_dias");
    if (!caixa) return;
    if (!r.ok) {
        if (r.status === 404 || r.status === 429) return erroGeral(r);
        caixa.replaceChildren(h("div", { class: "ag-erro" }, r.dados.message || "Não foi possível buscar os horários."));
        return;
    }
    const dias = r.dados.dias || [];
    const algum = dias.some((d) => d.horarios.length);
    caixa.replaceChildren(...dias.map((d) => h("div", { class: "ag-dia" },
        h("h3", {}, diaCurto(d.data)),
        d.horarios.length
            ? h("div", { class: "ag-horarios" }, d.horarios.map((hora) => {
                const valor = `${d.data}T${hora}`;
                return h("button", {
                    type: "button", class: "ag-horario", "aria-pressed": String(valor === escolhido), "aria-label": `${diaLongo(d.data)}, ${hora}`,
                    onclick: (e) => {
                        escolhido = valor;
                        document.querySelectorAll(".ag-horario").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget)));
                        desenharFormulario();
                    },
                }, hora);
            }))
            : h("div", { class: "ag-dia-vazio" }, "Sem horários livres"))),
        algum ? "" : h("p", { class: "cf-muted largo" }, "Nenhum horário livre nesta semana. Veja a próxima."));
}

function campo(id, rotulo, atributos = {}, obrigatorio = false, largo = false) {
    const entrada = atributos.tag === "textarea" ? h("textarea", { id, name: id, ...atributos, tag: null }) : h("input", { id, name: id, type: "text", ...atributos });
    return h("div", { class: `cf-campo${largo ? " largo" : ""}` }, h("label", { for: id, class: obrigatorio ? "obrigatorio" : "" }, rotulo), entrada);
}

function desenharFormulario() {
    let cartao = document.getElementById("ag_form");
    if (!escolhido) {
        // Sem horário (trocou o tipo ou o horário foi ocupado): o formulário fica, com o que já foi digitado
        if (cartao) { cartao.querySelector(".ag-escolha").textContent = "Escolha um horário livre acima."; document.getElementById("ag_enviar").disabled = true; }
        return;
    }
    const resumo = `${tipo.titulo} (${tipo.duracao} min) · ${diaLongo(escolhido)} às ${escolhido.slice(11, 16)}`;
    if (cartao) {
        cartao.querySelector(".ag-escolha").textContent = resumo;
        document.getElementById("ag_enviar").disabled = false;
        return;
    }
    cartao = h("section", { class: "cf-card", id: "ag_form" },
        h("h2", { class: "ag-passo" }, h("span", { class: "ag-passo-num" }, "3"), "Seus dados"),
        h("div", { class: "ag-escolha" }, resumo),
        h("form", { id: "ag_formulario", novalidate: true, onsubmit: (e) => { e.preventDefault(); enviar(); } },
            h("div", { class: "ag-campos" },
                campo("nome", "Nome", { autocomplete: "name", maxlength: 150, required: true }, true),
                campo("email", "E-mail", { type: "email", autocomplete: "email", maxlength: 150, required: true }, true),
                campo("telefone", "Telefone", { type: "tel", autocomplete: "tel", maxlength: 30 }),
                campo("empresa", "Empresa", { autocomplete: "organization", maxlength: 150 }),
                campo("assunto", "Assunto", { maxlength: 100 }, false, true),
                campo("mensagem", "Mensagem", { tag: "textarea", maxlength: 2000, rows: 4 }, false, true)),
            h("div", { class: "ag-escondido", "aria-hidden": "true" }, h("label", { for: "site" }, "Não preencha"), h("input", { id: "site", name: "site", type: "text", tabindex: "-1", autocomplete: "off" })),
            h("div", { id: "ag_erro", class: "ag-erro", hidden: true, role: "alert" }),
            h("div", { class: "ag-acoes" }, h("button", { type: "submit", class: "cf-btn primario", id: "ag_enviar" }, "Pedir reunião"))));
    raiz.append(cartao);
    cartao.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => document.getElementById("nome").focus({ preventScroll: true }), 300);
}

function mostrarErro(texto) {
    const e = document.getElementById("ag_erro");
    e.textContent = texto;
    e.hidden = !texto;
}

async function enviar() {
    const valor = (id) => document.getElementById(id).value.trim();
    const faltas = [];
    if (!valor("nome")) faltas.push("o nome");
    if (!valor("email")) faltas.push("o e-mail");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor("email"))) faltas.push("um e-mail válido");
    if (faltas.length) {
        mostrarErro(`Informe ${faltas.join(" e ")}.`);
        document.getElementById(!valor("nome") ? "nome" : "email").focus();
        return;
    }
    mostrarErro("");
    const botao = document.getElementById("ag_enviar");
    botao.disabled = true;
    botao.textContent = "Enviando…";
    const r = await chamar("solicitar", {
        tipo: tipo.id, inicio: escolhido, nome: valor("nome"), email: valor("email"), telefone: valor("telefone"), empresa: valor("empresa"),
        assunto: valor("assunto"), mensagem: valor("mensagem"), site: valor("site"),
    }, true);
    botao.disabled = false;
    botao.textContent = "Pedir reunião";
    if (r.ok) {
        const quando = `${diaLongo(escolhido)}, às ${escolhido.slice(11, 16)} (horário de Brasília)`;
        return r.dados.situacao === "A"
            ? fimDaPagina(true, "Reunião confirmada", `${tipo.titulo} com ${dados.colaborador}: ${quando}.`, "Enviamos o convite para o seu e-mail.")
            : fimDaPagina(true, "Pedido enviado", `${tipo.titulo} com ${dados.colaborador}: ${quando}.`, "Você recebe um e-mail assim que o horário for confirmado.");
    }
    if (r.status === 409) {
        escolhido = "";
        await carregarHorarios();
        desenharFormulario();
        mostrarErro(r.dados.message || "Esse horário não está mais disponível. Escolha outro horário.");
        document.getElementById("ag_horarios").scrollIntoView({ behavior: "smooth", block: "start" });
        return;
    }
    if (r.dados.recarregar) { mostrarErro(r.dados.message); return; }
    if (r.status === 404) return erroGeral(r);
    mostrarErro(r.dados.message || "Não foi possível enviar o pedido. Tente de novo.");
}

function desenhar() {
    const form = document.getElementById("ag_form");
    raiz.replaceChildren(topo(), cartaoTipos(), tipo ? cartaoHorarios() : "");
    if (form) raiz.append(form);
    raiz.setAttribute("aria-busy", "false");
}

/* ---------------------------------------------------------------- cancelar */

async function iniciarCancelamento() {
    const cancelar = raiz.dataset.cancelar;
    const r = await chamar("cancelamento", { cancelar });
    if (!r.ok) return erroGeral(r);
    formulario = r.dados.formulario || "";
    const s = r.dados;
    if (!s.pode_cancelar) {
        return fimDaPagina(false, s.situacao === "C" ? "Reunião já cancelada" : "Não é possível cancelar por aqui",
            `${s.tipo}: ${s.quando}.`, s.situacao === "C" ? "Nada mais a fazer." : `Situação: ${s.situacao_nome}.`);
    }
    raiz.replaceChildren(h("section", { class: "cf-card" },
        h("h1", { class: "ag-topo" }, "Cancelar reunião"),
        h("div", { class: "ag-escolha" }, `${s.tipo}: ${s.quando}${s.local ? ` · ${s.local}` : ""}`),
        h("p", { class: "cf-sub" }, `Pedido de ${s.nome} (${s.situacao_nome.toLowerCase()}).`),
        h("form", { novalidate: true, onsubmit: (e) => { e.preventDefault(); confirmarCancelamento(cancelar); } },
            campo("motivo", "Motivo (opcional)", { tag: "textarea", maxlength: 500, rows: 3 }, false, true),
            h("div", { id: "ag_erro", class: "ag-erro", hidden: true, role: "alert" }),
            h("div", { class: "ag-acoes" }, h("button", { type: "submit", class: "cf-btn perigo", id: "ag_enviar" }, "Cancelar a reunião")))));
    raiz.setAttribute("aria-busy", "false");
}

async function confirmarCancelamento(cancelar) {
    const botao = document.getElementById("ag_enviar");
    botao.disabled = true;
    const r = await chamar("cancelar", { cancelar, motivo: document.getElementById("motivo").value.trim() }, true);
    botao.disabled = false;
    if (r.ok) return fimDaPagina(true, "Reunião cancelada", `${r.dados.tipo}: ${r.dados.quando}.`, "Avisamos quem ia participar.");
    if (r.status === 404) return erroGeral(r);
    mostrarErro(r.dados.message || "Não foi possível cancelar. Tente de novo.");
}

/* ---------------------------------------------------------------- início */

(async function () {
    if (raiz.dataset.modo === "cancelar") return iniciarCancelamento();
    const r = await chamar("dados", {});
    if (!r.ok) return erroGeral(r);
    dados = r.dados;
    formulario = dados.formulario || "";
    if (dados.tipos.length === 1) { tipo = dados.tipos[0]; semana = dados.hoje; carregarHorarios(); return; }
    desenhar();
})();
