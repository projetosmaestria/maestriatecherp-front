import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { buscarColaborador, nomeColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarProduto } from "../../helpers/buscas/produto.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, dataBr } from "../../helpers/acoes_registro.js";
import { iniciarLink, eventosPedidos, abrirPedido } from "./link.js";
import { iniciarGoogle, eventosGoogle, abrirEventoGoogle } from "./google.js";

/*
 * Agenda (GET /agenda), como o TfrmAgenda do desktop: as agendas dos colaboradores (ou dos departamentos) num
 * calendário (FullCalendar) e o cadastro do compromisso (TFRM_CadastroCompromisso): responsável, envolvidos, lead,
 * "relativo a", cor e lembrete. Sem a 578.05 só a própria agenda. O link de agendamento e os pedidos de reunião
 * (578.06) ficam em link.js; os pedidos pendentes aparecem tracejados na própria agenda. O Google Agenda fica em
 * google.js: os eventos do Google aparecem cinza, só para leitura.
 * Vindo do lead (CRM > Leads > Mais ações > Novo compromisso): ?lead=N&lead_nome=...&voltar=crm/leads/view/N abre o
 * compromisso novo já com o lead, grava com origem "lead" (a API também confere a 191.06) e volta para o lead.
 * ?compromisso=ID abre o compromisso (cartão "Compromissos" do lead).
 */

const CHAVE = "agenda_selecao";
const MINUTOS = [[0, "Na hora"], [5, "5 minutos antes"], [10, "10 minutos antes"], [15, "15 minutos antes"], [30, "30 minutos antes"], [60, "1 hora antes"],
    [120, "2 horas antes"], [240, "4 horas antes"], [480, "8 horas antes"], [1439, "1 dia antes"]];
let tela = null;
let calendario = null;
let atual = null; // compromisso aberto no modal (null = novo)
let envolvidos = [];
const pedido = new URLSearchParams(location.search);
const doLead = Number(pedido.get("lead")) || 0;
// Só volta para telas do CRM (nunca para um endereço de fora)
const voltarPara = /^crm\/[a-z_/0-9]+$/.test(pedido.get("voltar") || "") ? pedido.get("voltar") : "";

const lerSelecao = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null"); } catch (e) { return null; } };
const guardarSelecao = (s) => { try { sessionStorage.setItem(CHAVE, JSON.stringify(s)); } catch (e) { /* sem armazenamento */ } };
const p2 = (n) => String(n).padStart(2, "0");
const local = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
const somarMinutos = (iso, min) => { const d = new Date(iso); d.setMinutes(d.getMinutes() + min); return local(d); };

// ---------------------------------------------------------------- agendas (colaboradores / departamentos)

function selecao() {
    if (!tela.pode.outros) return { modo: "colaborador", colaboradores: [], departamentos: [] };
    const modo = $("input[name=modo_agenda]:checked").val() || "colaborador";
    const marcados = (classe) => $(`.${classe}:checked`).toArray().map((c) => Number(c.value));
    return { modo, colaboradores: modo === "colaborador" ? marcados("agenda-colab") : [], departamentos: modo === "departamento" ? marcados("agenda-dep") : [] };
}

function montarPainel() {
    if (!tela.pode.outros) {
        $("#painel_agendas").html(`<div class="small text-muted mb-1">Sua agenda</div><div class="font-weight-bold">${escapar(tela.proprio.nome || `Colaborador ${tela.proprio.codigo}`)}</div>
            <p class="ajuda mt-2 mb-0">Para ver a agenda de outros colaboradores, peça a permissão <b>Ver Agenda de outros colaboradores (578.05)</b>.</p>`);
        return;
    }
    const salvo = lerSelecao() || { modo: "colaborador", colaboradores: [tela.proprio.codigo], departamentos: [] };
    const lista = (itens, classe, marcados) => itens.map((x) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input ${classe}" id="${classe}_${x.codigo}" value="${x.codigo}" ${marcados.includes(x.codigo) ? "checked" : ""}>
        <label class="custom-control-label" for="${classe}_${x.codigo}">${escapar(x.nome)}</label></div>`).join("");
    $("#painel_agendas").html(`
        <div class="btn-group btn-group-toggle btn-group-sm d-flex mb-2" data-toggle="buttons" role="group" aria-label="Ver agendas por">
            <label class="btn btn-outline-secondary flex-fill ${salvo.modo !== "departamento" ? "active" : ""}"><input type="radio" name="modo_agenda" value="colaborador" ${salvo.modo !== "departamento" ? "checked" : ""}> Colaboradores</label>
            <label class="btn btn-outline-secondary flex-fill ${salvo.modo === "departamento" ? "active" : ""} ${tela.departamentos.length ? "" : "disabled"}"><input type="radio" name="modo_agenda" value="departamento" ${salvo.modo === "departamento" ? "checked" : ""} ${tela.departamentos.length ? "" : "disabled"}> Departamentos</label>
        </div>
        <div id="bloco_colab" ${salvo.modo === "departamento" ? "hidden" : ""}>
            <input type="search" class="form-control form-control-sm mb-2" id="busca_colab" placeholder="Filtrar colaboradores" autocomplete="off">
            <div class="d-flex justify-content-between small mb-1"><a href="#" id="marcar_todos">Marcar todos</a><a href="#" id="so_eu">Só a minha</a></div>
            <div class="agenda-lista">${lista(tela.colaboradores, "agenda-colab", salvo.colaboradores || [])}</div>
        </div>
        <div id="bloco_dep" ${salvo.modo === "departamento" ? "" : "hidden"}>
            <div class="agenda-lista">${lista(tela.departamentos, "agenda-dep", salvo.departamentos || [])}</div>
        </div>`);
    const recarregar = () => { guardarSelecao(selecao()); calendario.refetchEvents(); };
    $("#painel_agendas").on("change", ".agenda-colab, .agenda-dep", recarregar);
    $("#painel_agendas").on("change", "input[name=modo_agenda]", function () {
        $("#bloco_colab").prop("hidden", this.value !== "colaborador");
        $("#bloco_dep").prop("hidden", this.value !== "departamento");
        recarregar();
    });
    $("#busca_colab").on("input", function () {
        const t = this.value.trim().toUpperCase();
        $(".agenda-colab").each(function () { $(this).closest(".custom-control").prop("hidden", t && !$(this).next("label").text().toUpperCase().includes(t)); });
    });
    $("#marcar_todos").on("click", (e) => { e.preventDefault(); $(".agenda-colab").closest(".custom-control:not([hidden])").find("input").prop("checked", true); recarregar(); });
    $("#so_eu").on("click", (e) => { e.preventDefault(); $(".agenda-colab").prop("checked", false); $(`#agenda-colab_${tela.proprio.codigo}`).prop("checked", true); recarregar(); });
}

// ---------------------------------------------------------------- calendário

async function carregarEventos(info, sucesso, falha) {
    const s = selecao();
    const r = await consultarApi("/agenda/", {
        inicio: info.startStr.slice(0, 10), fim: info.endStr.slice(0, 10),
        colaboradores: s.colaboradores.join(","), departamentos: s.departamentos.join(","),
    });
    if (!r.ok) { avisarErroApi(r, "Agenda"); falha(r); return; }
    const varios = r.dados.colaboradores.length > 1;
    const proprio = !tela.pode.outros || (s.modo === "colaborador" && s.colaboradores.includes(tela.proprio.codigo));
    const pedidos = await eventosPedidos(info.startStr.slice(0, 10), info.endStr.slice(0, 10), proprio);
    sucesso(pedidos.concat(eventosGoogle(r.dados, varios), r.dados.data.map((e) => ({
        id: String(e.id), title: `${e.lembrete ? "🔔 " : ""}${e.assunto}${varios ? ` · ${e.colaborador_nome}` : ""}`,
        start: e.inicio, end: e.fim, backgroundColor: e.cor, borderColor: e.cor === "#ffffff" ? "#c7ced6" : e.cor, textColor: e.cor_texto,
        extendedProps: e,
    }))));
}

function criarCalendario() {
    const celular = window.matchMedia("(max-width: 767.98px)").matches;
    calendario = new FullCalendar.Calendar(document.getElementById("calendario"), {
        locale: "pt-br", timeZone: "local", height: "auto", nowIndicator: true, navLinks: true, dayMaxEvents: true, allDaySlot: false,
        initialView: celular ? "listWeek" : "timeGridWeek", slotMinTime: "06:00:00", slotMaxTime: "22:00:00", scrollTime: "08:00:00",
        headerToolbar: celular ? { left: "prev,next", center: "title", right: "today" } : { left: "prev,next today", center: "title", right: "timeGridDay,semanaUtil,timeGridWeek,dayGridMonth,listWeek" },
        footerToolbar: celular ? { center: "timeGridDay,listWeek,dayGridMonth" } : false,
        views: { semanaUtil: { type: "timeGridWeek", hiddenDays: [0, 6], buttonText: "Semana útil" }, listWeek: { buttonText: "Lista" } },
        selectable: true, selectMirror: true,
        events: carregarEventos,
        select: (s) => { calendario.unselect(); novo(local(s.start), s.allDay ? somarMinutos(`${s.startStr.slice(0, 10)}T09:00`, 30) : local(s.end), s.allDay); },
        eventClick: (e) => {
            e.jsEvent.preventDefault();
            if (e.event.extendedProps.pedido) { abrirPedido(e.event.extendedProps.pedido); return; }
            if (e.event.extendedProps.google) { abrirEventoGoogle(e.event.extendedProps.google); return; }
            abrir(e.event.id);
        },
        eventDidMount: (e) => {
            const x = e.event.extendedProps;
            if (x.pedido) { e.el.title = `Pedido de reunião pendente · ${x.pedido.nome} · ${x.pedido.tipo_titulo}`; return; }
            if (x.google) { e.el.title = `Google Agenda · ${x.google.titulo} · ${x.google.colaborador_nome}`; return; }
            e.el.title = [x.assunto, x.local, x.colaborador_nome].filter(Boolean).join(" · ");
        },
    });
    calendario.render();
}

// ---------------------------------------------------------------- compromisso (modal)

function desenharEnvolvidos() {
    $("#c_envolvidos").html(envolvidos.map((e) => `<span class="envolvido">${escapar(e.nome)}<button type="button" class="remover-envolvido" data-codigo="${e.codigo}" aria-label="Remover ${escapar(e.nome)}"><i class="fas fa-times"></i></button></span>`).join("")
        || '<span class="small text-muted d-block mb-1">Ninguém além do responsável.</span>');
}

/** Lead do compromisso e o atalho "Detalhes do lead" (abre o cadastro em outra aba, para não perder o que foi digitado). */
function definirLead(codigo, nome = "") {
    $("#c_lead").val(codigo || ""); $("#c_lead_nome").val(codigo ? `${codigo} - ${nome}` : "");
    $("#btnDetalhesLead").toggleClass("d-none", !codigo).attr("href", codigo ? `${window.base_url}/crm/leads/view/${encodeURIComponent(codigo)}` : "#");
}

function preencher(c) {
    $("#c_assunto").val(c.assunto || ""); $("#c_local").val(c.local || ""); $("#c_descricao").val(c.descricao || "");
    $("#c_inicio").val(c.inicio); $("#c_fim").val(c.fim); $("#c_cor").val(c.cor || "#ffffff");
    $("#c_responsavel").val(c.responsavel || ""); $("#c_responsavel_nome").val(c.responsavel_nome || "");
    definirLead(c.lead, c.lead_nome);
    $("#c_relativo").val(c.relativo || ""); $("#c_relativo_id").val(c.relativo_id || ""); $("#c_relativo_nome").val(c.relativo_id ? `${c.relativo_id} - ${c.relativo_nome}` : "");
    $("#btnRelativo").prop("disabled", !c.relativo);
    $("#c_lembrete").prop("checked", !!c.lembrete); $("#grupo_lembrete").prop("hidden", !c.lembrete);
    const min = Number(c.minutos_lembrete) || 0;
    if (!MINUTOS.some(([m]) => m === min)) $("#c_minutos").append(`<option value="${min}">${min} minutos antes</option>`);
    $("#c_minutos").val(min); $("#c_texto_lembrete").val(c.texto_lembrete || "");
    envolvidos = (c.envolvidos || []).map((e) => ({ codigo: e.codigo, nome: e.nome }));
    desenharEnvolvidos();
    $("#c_rodape_info").text(c.id ? `Código ${c.id}${c.cadastro ? ` · cadastrado em ${dataBr(c.cadastro)}` : ""}${c.alteracao ? ` · alterado em ${dataBr(c.alteracao)}` : ""}` : "");
}

function travar(somenteLeitura) {
    $("#form-compromisso :input").not("[type=hidden]").prop("disabled", somenteLeitura);
    $("#btnEnvolvido, #btnResponsavel, #btnLead, #btnLimparLead, #btnRelativo, .remover-envolvido").prop("disabled", somenteLeitura);
    $("#btnGravar").prop("hidden", somenteLeitura);
    if (!somenteLeitura) $("#btnRelativo").prop("disabled", !$("#c_relativo").val());
}

function novo(inicio, fim, extras = {}) {
    const aviso = avisoPermissao("novo");
    if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso }); return; }
    atual = null;
    $("#titulo-compromisso").text("Novo compromisso");
    preencher({ inicio, fim, responsavel: tela.proprio.codigo, responsavel_nome: tela.proprio.nome, cor: "#ffffff", ...extras });
    travar(false);
    $("#btnExcluir").prop("hidden", true);
    $("#modal-compromisso").modal("show");
}

async function abrir(id) {
    const r = await consultarApi(`/agenda/${id}`);
    if (!r.ok) { avisarErroApi(r, "Abrir o compromisso"); return; }
    atual = r.dados;
    $("#titulo-compromisso").text(atual.assunto || "Compromisso");
    preencher(atual);
    travar(!atual.pode.alterar);
    $("#btnExcluir").prop("hidden", !atual.pode.excluir);
    if (!atual.pode.alterar) $("#c_rodape_info").append(" · Somente leitura: falta a permissão Alterar (578.03).");
    $("#modal-compromisso").modal("show");
}

function lerFormulario() {
    return {
        assunto: $("#c_assunto").val().trim(), local: $("#c_local").val().trim(), descricao: $("#c_descricao").val(),
        inicio: $("#c_inicio").val(), fim: $("#c_fim").val(), cor: $("#c_cor").val(),
        responsavel: Number($("#c_responsavel").val()) || 0, envolvidos: envolvidos.map((e) => e.codigo),
        lead: Number($("#c_lead").val()) || 0, relativo: $("#c_relativo").val(), relativo_id: Number($("#c_relativo_id").val()) || 0,
        lembrete: $("#c_lembrete").is(":checked"), minutos_lembrete: Number($("#c_minutos").val()) || 0, texto_lembrete: $("#c_texto_lembrete").val().trim(),
    };
}

async function gravar() {
    const d = lerFormulario();
    const faltas = [];
    if (!d.assunto) faltas.push("o assunto");
    if (!d.inicio || !d.fim) faltas.push("o início e o término");
    if (!d.responsavel) faltas.push("o responsável");
    if (faltas.length) { toastr["warning"](`Informe ${faltas.join(", ")}.`); return; }
    if (d.fim < d.inicio) { toastr["warning"]("O término não pode ser antes do início."); return; }
    const $b = $("#btnGravar").prop("disabled", true);
    const doLeadAgora = !atual && doLead && d.lead === doLead;
    if (doLeadAgora) d.origem = "lead";
    const r = atual ? await api_requisicao("PUT", `/agenda/${atual.id}`, d) : await api_requisicao("POST", "/agenda/", d);
    $b.prop("disabled", false);
    if (!r.ok) { avisarErroApi(r, "Gravar o compromisso"); return; }
    toastr["success"](r.dados.message);
    $("#modal-compromisso").modal("hide");
    calendario.refetchEvents();
    if (doLeadAgora && voltarPara) setTimeout(() => (location.href = `${window.base_url || ""}/${voltarPara}`), 600);
}

async function excluir() {
    if (!atual) return;
    const aviso = avisoPermissao("excluir");
    if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso }); return; }
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir compromisso", html: `Excluir <b>${escapar(atual.assunto)}</b>?${atual.envolvidos.length ? "<br>Sai também da agenda dos envolvidos." : ""}`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/agenda/${atual.id}`);
    if (!r.ok) { avisarErroApi(r, "Excluir o compromisso"); return; }
    toastr["success"](r.dados.message);
    $("#modal-compromisso").modal("hide");
    calendario.refetchEvents();
}

function escolherRelativo() {
    const tipo = $("#c_relativo").val();
    const usar = (codigo, nome) => { $("#c_relativo_id").val(codigo); $("#c_relativo_nome").val(`${codigo} - ${nome}`); };
    if (tipo === "PRODUTO") { buscarProduto({ aoSelecionar: (p) => usar(p.codigo, p.descricao) }); return; }
    const titulo = tipo === "CAMPANHA" ? "Selecionar campanha" : "Selecionar oportunidade";
    abrirBusca({
        titulo, endpoint: "/agenda/relativos", params: { tipo }, placeholder: "Código ou descrição",
        item: (r) => ({ codigo: r.codigo, titulo: r.nome }), aoSelecionar: (r) => usar(r.codigo, r.nome),
    });
}

function ligarModal() {
    $("#c_relativo").append(tela.relativos.map((r) => `<option value="${r.valor}">${escapar(r.nome)}</option>`).join(""));
    $("#c_minutos").html(MINUTOS.map(([m, t]) => `<option value="${m}">${t}</option>`).join(""));
    $("#grupo_lead").prop("hidden", !tela.tem_leads);
    $("#c_inicio").on("change", function () {
        // como o desktop: o término acompanha o início (30 minutos depois) enquanto não fica depois dele
        if (this.value && (!$("#c_fim").val() || $("#c_fim").val() < this.value)) $("#c_fim").val(somarMinutos(this.value, 30));
    });
    $("#c_lembrete").on("change", function () { $("#grupo_lembrete").prop("hidden", !this.checked); });
    $("#c_relativo").on("change", function () { $("#c_relativo_id").val(""); $("#c_relativo_nome").val(""); $("#btnRelativo").prop("disabled", !this.value); });
    $("#btnRelativo").on("click", escolherRelativo);
    $("#btnResponsavel").on("click", () => buscarColaborador({ titulo: "Responsável", aoSelecionar: (c) => { $("#c_responsavel").val(c.codigo); $("#c_responsavel_nome").val(nomeColaborador(c)); } }));
    $("#btnEnvolvido").on("click", () => buscarColaborador({
        titulo: "Incluir envolvido",
        aoSelecionar: (c) => {
            if (Number(c.codigo) === Number($("#c_responsavel").val())) { toastr["info"]("Esse colaborador já é o responsável."); return; }
            if (!envolvidos.some((e) => e.codigo === Number(c.codigo))) envolvidos.push({ codigo: Number(c.codigo), nome: nomeColaborador(c) });
            desenharEnvolvidos();
        },
    }));
    $("#c_envolvidos").on("click", ".remover-envolvido", function () { envolvidos = envolvidos.filter((e) => e.codigo !== Number(this.dataset.codigo)); desenharEnvolvidos(); });
    $("#btnLead").on("click", () => abrirBusca({
        titulo: "Selecionar lead", endpoint: "/agenda/leads", placeholder: "Código ou descrição",
        item: (r) => ({ codigo: r.codigo, titulo: r.nome }), aoSelecionar: (r) => definirLead(r.codigo, r.nome),
    }));
    $("#btnLimparLead").on("click", () => definirLead(""));
    $("#btnGravar").on("click", gravar);
    $("#btnExcluir").on("click", excluir);
    $("#modal-compromisso").on("shown.bs.modal", () => { if (!$("#c_assunto").prop("disabled")) $("#c_assunto").trigger("focus"); });
}

$(async function () {
    const op = await consultarApi("/agenda/opcoes");
    if (!op.ok) { avisarErroApi(op, "Agenda"); return; }
    tela = op.dados;
    montarPainel();
    criarCalendario();
    ligarModal();
    iniciarLink({ recarregar: () => calendario.refetchEvents() });
    iniciarGoogle({ recarregar: () => calendario.refetchEvents() });
    const proximaMeiaHora = () => { const d = new Date(); d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0); return local(d); };
    $("#btnNovo").on("click", () => novo(proximaMeiaHora(), somarMinutos(proximaMeiaHora(), 30)));
    if (doLead) {
        const nome = (pedido.get("lead_nome") || "").trim();
        novo(proximaMeiaHora(), somarMinutos(proximaMeiaHora(), 30), { lead: doLead, lead_nome: nome || String(doLead) });
    } else if (Number(pedido.get("compromisso"))) {
        abrir(Number(pedido.get("compromisso")));
    }
});
