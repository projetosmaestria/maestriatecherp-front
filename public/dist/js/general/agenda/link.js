import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Link de agendamento da Agenda (578.06): a configuração do link do próprio usuário (tipos de reunião, horários livres
 * por dia da semana, antecedência, dias à frente, intervalo e limite por dia), o endereço público para compartilhar
 * (montado pelo front em general/agenda/link_endereco) e os pedidos de reunião, que aparecem tracejados no calendário
 * e na lista "Pedidos de reunião", para aceitar (vira compromisso) ou recusar (com motivo, que vai por e-mail).
 */

const DIAS = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0];
const ANTECEDENCIAS = [[0, "Sem antecedência"], [60, "1 hora"], [120, "2 horas"], [240, "4 horas"], [480, "8 horas"], [1440, "1 dia"], [2880, "2 dias"], [4320, "3 dias"], [10080, "1 semana"]];
const INTERVALOS = [[0, "Sem intervalo"], [5, "5 minutos"], [10, "10 minutos"], [15, "15 minutos"], [30, "30 minutos"], [60, "1 hora"]];
const DURACOES = [15, 20, 30, 45, 60, 90, 120, 180, 240];

let config = null;      // configuração carregada da API
let pedidos = [];       // pendentes (lista lateral)
let pedidoAtual = null;
let aoMudar = () => {}; // recarrega o calendário

const semPermissao = () => {
    const aviso = avisoPermissao("link");
    if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso });
    return !!aviso;
};
const opcoes = (lista, valor) => {
    const itens = lista.some(([v]) => Number(v) === Number(valor)) ? lista : [...lista, [valor, `${valor} minutos`]];
    return itens.map(([v, t]) => `<option value="${v}" ${Number(v) === Number(valor) ? "selected" : ""}>${t}</option>`).join("");
};
const duracaoTexto = (m) => (m % 60 === 0 ? `${m / 60} h` : m > 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);

// ---------------------------------------------------------------- configuração (modal)

function linhaHorario(h = { inicio: "09:00", fim: "12:00" }) {
    return `<div class="link-faixa">
        <input type="time" class="form-control form-control-sm h-inicio" value="${escapar(h.inicio)}" aria-label="Início" step="900">
        <span>às</span>
        <input type="time" class="form-control form-control-sm h-fim" value="${escapar(h.fim)}" aria-label="Fim" step="900">
        <button type="button" class="btn btn-sm btn-light border remover-faixa" title="Remover o horário" aria-label="Remover o horário"><i class="fas fa-times"></i></button>
    </div>`;
}

function desenharHorarios(horarios) {
    $("#l_horarios").html(ORDEM_DIAS.map((dia) => {
        const faixas = horarios.filter((h) => Number(h.dia) === dia);
        return `<div class="link-dia" data-dia="${dia}">
            <div class="custom-control custom-checkbox link-dia-nome">
                <input type="checkbox" class="custom-control-input dia-ativo" id="l_dia_${dia}" ${faixas.length ? "checked" : ""}>
                <label class="custom-control-label" for="l_dia_${dia}">${DIAS[dia]}</label>
            </div>
            <div class="link-faixas">${faixas.length ? faixas.map(linhaHorario).join("") : '<span class="small text-muted indisponivel">Indisponível</span>'}</div>
            <button type="button" class="btn btn-sm btn-link incluir-faixa" ${faixas.length ? "" : "hidden"}><i class="fas fa-plus mr-1"></i>Horário</button>
        </div>`;
    }).join(""));
}

function cartaoTipo(t) {
    return `<div class="link-tipo card card-body p-2 mb-2" data-id="${Number(t.id) || 0}">
        <div class="form-row">
            <div class="form-group col-md-5 mb-2">
                <label class="small mb-0 obrigatorio">Nome da reunião</label>
                <input type="text" class="form-control form-control-sm t-titulo" maxlength="100" value="${escapar(t.titulo || "")}" placeholder="Ex.: Apresentação do sistema">
            </div>
            <div class="form-group col-6 col-md-3 mb-2">
                <label class="small mb-0">Duração</label>
                <select class="custom-select custom-select-sm t-duracao">${opcoes(DURACOES.map((d) => [d, duracaoTexto(d)]), t.duracao || 30)}</select>
            </div>
            <div class="form-group col-6 col-md-4 mb-2">
                <label class="small mb-0">Local</label>
                <input type="text" class="form-control form-control-sm t-local" maxlength="100" value="${escapar(t.local || "")}" placeholder="Online, endereço, telefone…">
            </div>
        </div>
        <div class="form-group mb-2">
            <label class="small mb-0">Descrição (aparece na página)</label>
            <input type="text" class="form-control form-control-sm t-descricao" maxlength="500" value="${escapar(t.descricao || "")}">
        </div>
        <div class="d-flex flex-wrap align-items-center" style="gap:.25rem 1.25rem">
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input t-confirmar" id="t_conf_${t._chave}" ${t.confirmar_automatico ? "checked" : ""}>
                <label class="custom-control-label small" for="t_conf_${t._chave}">Confirmar sem minha aprovação</label>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input t-ativo" id="t_ativo_${t._chave}" ${t.ativo !== false ? "checked" : ""}>
                <label class="custom-control-label small" for="t_ativo_${t._chave}">Oferecer na página</label>
            </div>
            <button type="button" class="btn btn-sm btn-link text-danger ml-auto remover-tipo"><i class="fas fa-trash-alt mr-1"></i>Remover</button>
        </div>
    </div>`;
}

let chaveTipo = 0;
const novoCartao = (t) => cartaoTipo({ ...t, _chave: ++chaveTipo });

function preencherConfig(c) {
    $("#l_ativo").prop("checked", !!c.ativo);
    $("#l_titulo").val(c.titulo || "");
    $("#l_apresentacao").val(c.apresentacao || "");
    $("#l_antecedencia").html(opcoes(ANTECEDENCIAS, c.antecedencia_min ?? 240));
    $("#l_janela").val(c.dias_janela ?? 30);
    $("#l_intervalo").html(opcoes(INTERVALOS, c.intervalo_min ?? 0));
    $("#l_limite").val(c.limite_dia || "");
    desenharHorarios(c.horarios || []);
    $("#l_tipos").html((c.tipos || []).map(novoCartao).join(""));
}

function lerConfig() {
    const horarios = [];
    $("#l_horarios .link-dia").each(function () {
        const dia = Number(this.dataset.dia);
        if (!$(this).find(".dia-ativo").is(":checked")) return;
        $(this).find(".link-faixa").each(function () {
            horarios.push({ dia, inicio: $(this).find(".h-inicio").val(), fim: $(this).find(".h-fim").val() });
        });
    });
    const tipos = $("#l_tipos .link-tipo").toArray().map((el, i) => {
        const $t = $(el);
        return {
            id: Number(el.dataset.id) || 0, titulo: $t.find(".t-titulo").val().trim(), duracao: Number($t.find(".t-duracao").val()) || 30,
            local: $t.find(".t-local").val().trim(), descricao: $t.find(".t-descricao").val().trim(),
            confirmar_automatico: $t.find(".t-confirmar").is(":checked"), ativo: $t.find(".t-ativo").is(":checked"), ordem: i + 1,
        };
    });
    return {
        ativo: $("#l_ativo").is(":checked"), titulo: $("#l_titulo").val().trim(), apresentacao: $("#l_apresentacao").val().trim(),
        antecedencia_min: Number($("#l_antecedencia").val()) || 0, dias_janela: Number($("#l_janela").val()) || 0,
        intervalo_min: Number($("#l_intervalo").val()) || 0, limite_dia: Number($("#l_limite").val()) || 0, horarios, tipos,
    };
}

function validarConfig(d) {
    const faltas = [];
    if (!d.titulo) faltas.push({ campo: "#l_titulo", texto: "o título da página" });
    if (!(d.dias_janela >= 1)) faltas.push({ campo: "#l_janela", texto: "quantos dias à frente a página mostra" });
    d.tipos.forEach((t, i) => { if (!t.titulo) faltas.push({ campo: $("#l_tipos .t-titulo").get(i), texto: `o nome da ${i + 1}ª reunião` }); });
    if (d.horarios.some((h) => !h.inicio || !h.fim || h.fim <= h.inicio)) faltas.push({ campo: "#l_horarios", texto: "horários com o fim depois do início" });
    if (d.ativo && !d.tipos.some((t) => t.ativo)) faltas.push({ campo: "#btnIncluirTipo", texto: "ao menos um tipo de reunião oferecido na página" });
    if (d.ativo && !d.horarios.length) faltas.push({ campo: "#l_horarios", texto: "ao menos um horário livre" });
    if (!faltas.length) return true;
    Swal.fire({ icon: "warning", title: "Confira o link", html: `Falta informar:<ul class="text-left mb-0 mt-2">${faltas.map((f) => `<li>${escapar(f.texto)}</li>`).join("")}</ul>` })
        .then(() => $(faltas[0].campo).first().trigger("focus"));
    return false;
}

async function mostrarEndereco() {
    $("#l_endereco").val("");
    $("#bloco_endereco").prop("hidden", !config || !config.existe);
    if (!config || !config.existe) return;
    try {
        const r = await fetch(`${window.base_url}/general/agenda/link_endereco`, { headers: { Accept: "application/json" }, credentials: "same-origin" });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) { $("#l_endereco_aviso").text(d.message || "Não foi possível montar o endereço do link.").prop("hidden", false); return; }
        $("#l_endereco").val(d.url || "");
        $("#l_endereco_aviso").text(d.ativo ? "" : "O link está desativado: quem abrir o endereço verá que a agenda não está disponível.").prop("hidden", !!d.ativo);
    } catch (e) {
        $("#l_endereco_aviso").text("Não foi possível montar o endereço do link.").prop("hidden", false);
    }
}

async function abrirConfig() {
    if (semPermissao()) return;
    const r = await consultarApi("/agenda/link");
    if (!r.ok) { avisarErroApi(r, "Link de agendamento"); return; }
    config = r.dados;
    preencherConfig(config);
    $("#l_situacao").html(config.existe ? "" : '<div class="alert alert-info py-2 small mb-3">Sugerimos uma configuração inicial. Ajuste, marque <b>Link ativo</b> e grave para receber o endereço.</div>');
    $("#modal-link").modal("show");
    mostrarEndereco();
}

async function gravarConfig() {
    const d = lerConfig();
    if (!validarConfig(d)) return;
    const $b = $("#btnGravarLink").prop("disabled", true);
    const r = await api_requisicao("PUT", "/agenda/link", d);
    $b.prop("disabled", false);
    if (!r.ok) { avisarErroApi(r, "Gravar o link de agendamento"); return; }
    toastr["success"](r.dados.message);
    config = { ...r.dados, existe: true, pendentes: config ? config.pendentes : 0 };
    preencherConfig(config);
    $("#l_situacao").html("");
    mostrarEndereco();
}

async function novoCodigo() {
    const ok = await Swal.fire({
        icon: "warning", title: "Gerar um endereço novo", showCancelButton: true, confirmButtonText: "Gerar", cancelButtonText: "Voltar",
        html: "O endereço atual <b>deixa de funcionar</b> para quem já o recebeu. Os pedidos já feitos continuam valendo.",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("POST", "/agenda/link/novo_codigo", {});
    if (!r.ok) { avisarErroApi(r, "Gerar um endereço novo"); return; }
    toastr["success"](r.dados.message);
    mostrarEndereco();
}

async function copiarEndereco() {
    const url = $("#l_endereco").val();
    if (!url) return;
    try { await navigator.clipboard.writeText(url); } catch (e) { $("#l_endereco").trigger("select"); document.execCommand("copy"); }
    toastr["success"]("Endereço copiado.");
}

// ---------------------------------------------------------------- pedidos de reunião

function situacaoSelo(s) {
    const cor = { P: "warning", A: "success", R: "secondary", C: "secondary" }[s.situacao] || "secondary";
    return `<span class="badge badge-${cor}">${escapar(s.situacao_nome)}</span>`;
}

function desenharPedidos() {
    $("#qtd_pedidos").text(pedidos.length || "").prop("hidden", !pedidos.length);
    if (avisoPermissao("link")) {
        $("#lista_pedidos").html('<p class="ajuda mb-0">Para receber pedidos de reunião por um link, peça a permissão <b>Link de agendamento (578.06)</b>.</p>');
        return;
    }
    $("#lista_pedidos").html(pedidos.length ? pedidos.map((s) => `<button type="button" class="pedido-item" data-id="${s.id}">
            <span class="pedido-nome">${escapar(s.nome)}</span>
            <span class="pedido-quando">${escapar(s.quando)}</span>
            <span class="pedido-tipo">${escapar(s.tipo_titulo)}${s.empresa ? ` · ${escapar(s.empresa)}` : ""}</span>
        </button>`).join("")
        : '<p class="small text-muted mb-0">Nenhum pedido aguardando resposta. Compartilhe o seu <a href="#" class="abrir-link">link de agendamento</a> para receber pedidos.</p>');
}

async function carregarPedidos() {
    if (avisoPermissao("link")) { pedidos = []; desenharPedidos(); return; }
    const r = await consultarApi("/agenda/solicitacoes", { situacao: "P" });
    pedidos = r.ok ? r.dados.data : [];
    if (!r.ok && r.status !== 503) { $("#lista_pedidos").html(`<p class="small text-danger mb-0">${escapar(r.mensagem || "Não foi possível carregar os pedidos.")}</p>`); return; }
    if (r.status === 503) { $("#lista_pedidos").html(`<p class="small text-muted mb-0">${escapar(r.mensagem)}</p>`); return; }
    desenharPedidos();
}

/** Pedidos pendentes do período como eventos tracejados do calendário (só os do próprio usuário). */
export async function eventosPedidos(inicio, fim, incluiProprio) {
    if (!incluiProprio || avisoPermissao("link")) return [];
    const r = await consultarApi("/agenda/solicitacoes", { situacao: "P", inicio, fim });
    if (!r.ok) return [];
    return r.dados.data.map((s) => ({
        id: `pedido-${s.id}`, title: `⏳ Pedido: ${s.nome}`, start: s.inicio.replace(" ", "T"), end: s.fim.replace(" ", "T"),
        classNames: ["evento-pedido"], extendedProps: { pedido: s },
    }));
}

const linha = (rotulo, valor) => (valor ? `<dt class="col-sm-4">${rotulo}</dt><dd class="col-sm-8">${valor}</dd>` : "");

export function abrirPedido(s) {
    pedidoAtual = s;
    $("#titulo-pedido").text(`Pedido de reunião · ${s.nome}`);
    $("#corpo-pedido").html(`<dl class="row mb-0">
        ${linha("Situação", situacaoSelo(s))}
        ${linha("Quando", escapar(s.quando))}
        ${linha("Reunião", escapar(s.tipo_titulo))}
        ${linha("Local", escapar(s.local))}
        ${linha("Assunto", escapar(s.assunto))}
        ${linha("Nome", escapar(s.nome))}
        ${linha("E-mail", `<a href="mailto:${escapar(s.email)}">${escapar(s.email)}</a>`)}
        ${linha("Telefone", escapar(s.telefone))}
        ${linha("Empresa", escapar(s.empresa))}
        ${linha("Mensagem", `<span style="white-space:pre-wrap">${escapar(s.mensagem)}</span>`)}
        ${linha("Motivo", escapar(s.motivo))}
        ${linha("Pedido em", escapar((s.cadastro || "").split(" ").map((x, i) => (i ? x : x.split("-").reverse().join("/"))).join(" ")))}
    </dl>
    ${s.situacao === "P" ? '<p class="ajuda mt-3 mb-0">Ao aceitar, a reunião entra na sua agenda e quem pediu recebe a confirmação por e-mail, com o convite para a agenda dele. Ao recusar, o motivo vai no e-mail.</p>' : ""}`);
    $("#btnAceitarPedido, #btnRecusarPedido").prop("hidden", s.situacao !== "P");
    $("#modal-pedido").modal("show");
}

async function abrirPedidoPorId(id) {
    const r = await consultarApi("/agenda/solicitacoes", { situacao: "T" });
    if (!r.ok) { avisarErroApi(r, "Pedido de reunião"); return; }
    const s = r.dados.data.find((x) => x.id === Number(id));
    if (!s) { toastr["warning"]("Pedido de reunião não encontrado."); return; }
    abrirPedido(s);
}

async function responder(acao) {
    if (!pedidoAtual || semPermissao()) return;
    let corpo = {};
    if (acao === "recusar") {
        const r = await Swal.fire({
            icon: "question", title: "Recusar o pedido", input: "textarea", inputLabel: "Motivo (vai no e-mail a quem pediu)", inputAttributes: { maxlength: 500 },
            inputPlaceholder: "Ex.: Estarei fora nesse dia. Escolha outro horário pelo mesmo link.", showCancelButton: true, confirmButtonText: "Recusar", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
        });
        if (!r.isConfirmed) return;
        corpo = { motivo: r.value || "" };
    }
    const $b = $("#btnAceitarPedido, #btnRecusarPedido").prop("disabled", true);
    const r = await api_requisicao("POST", `/agenda/solicitacoes/${pedidoAtual.id}/${acao}`, corpo);
    $b.prop("disabled", false);
    if (!r.ok) { avisarErroApi(r, acao === "aceitar" ? "Aceitar o pedido" : "Recusar o pedido"); return; }
    (r.dados.email && !r.dados.email.ok ? toastr["warning"] : toastr["success"])(r.dados.message);
    $("#modal-pedido").modal("hide");
    carregarPedidos();
    aoMudar();
}

// ---------------------------------------------------------------- ligação com a tela

export function iniciarLink({ recarregar }) {
    aoMudar = recarregar || aoMudar;
    $("#btnLink").on("click", abrirConfig);
    $("#lista_pedidos").on("click", ".abrir-link", (e) => { e.preventDefault(); abrirConfig(); });
    $("#lista_pedidos").on("click", ".pedido-item", function () { const s = pedidos.find((x) => x.id === Number(this.dataset.id)); if (s) abrirPedido(s); });
    $("#btnGravarLink").on("click", gravarConfig);
    $("#btnNovoCodigo").on("click", novoCodigo);
    $("#btnCopiarLink").on("click", copiarEndereco);
    $("#btnAbrirLink").on("click", () => { const url = $("#l_endereco").val(); if (url) window.open(url, "_blank", "noopener"); });
    $("#btnIncluirTipo").on("click", () => {
        if ($("#l_tipos .link-tipo").length >= 10) { toastr["info"]("Até 10 tipos de reunião."); return; }
        $("#l_tipos").append(novoCartao({ titulo: "", duracao: 30, local: "", ativo: true }));
        $("#l_tipos .t-titulo").last().trigger("focus");
    });
    $("#l_tipos").on("click", ".remover-tipo", function () { $(this).closest(".link-tipo").remove(); });
    $("#l_horarios").on("change", ".dia-ativo", function () {
        const $dia = $(this).closest(".link-dia");
        if (this.checked) { $dia.find(".link-faixas").html(linhaHorario()); } else { $dia.find(".link-faixas").html('<span class="small text-muted indisponivel">Indisponível</span>'); }
        $dia.find(".incluir-faixa").prop("hidden", !this.checked);
    });
    $("#l_horarios").on("click", ".incluir-faixa", function () {
        const $faixas = $(this).closest(".link-dia").find(".link-faixas");
        const ultimo = $faixas.find(".h-fim").last().val() || "13:00";
        const [h, m] = ultimo.split(":").map(Number);
        const ini = `${String(Math.min(h + 1, 22)).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
        const fim = `${String(Math.min(h + 4, 23)).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
        $faixas.append(linhaHorario({ inicio: ini, fim }));
    });
    $("#l_horarios").on("click", ".remover-faixa", function () {
        const $dia = $(this).closest(".link-dia");
        $(this).closest(".link-faixa").remove();
        if (!$dia.find(".link-faixa").length) $dia.find(".dia-ativo").prop("checked", false).trigger("change");
    });
    $("#btnAceitarPedido").on("click", () => responder("aceitar"));
    $("#btnRecusarPedido").on("click", () => responder("recusar"));
    carregarPedidos();
    const pedido = new URLSearchParams(window.location.search).get("pedido");
    if (pedido && !avisoPermissao("link")) abrirPedidoPorId(pedido);
}
