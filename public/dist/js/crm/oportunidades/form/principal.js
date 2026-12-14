import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaCliente, textoCliente } from "../../../helpers/buscas/cliente.js";
import { configBuscaColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { criarItens } from "./itens.js";
import { itensMenu, ligarAcoesOportunidade, cartaoNota, incluirNota, gravarFase } from "../utils/acoes.js";
import { seloSituacao, rota } from "../utils/comum.js";

/*
 * Cadastro da oportunidade do CRM (criar, editar e visualizar), no padrão de Fornecedores: dados da oportunidade,
 * produtos, serviços e concorrentes editados na lista, observação, notas e histórico. Regras (a API confere de novo):
 *   - colaborador: sem a 190.08, quem cadastra (na inclusão) ou o gravado (na alteração);
 *   - responsável: 190.09 qualquer um; só a 190.10, o próprio usuário; diferente do colaborador;
 *   - fase da estratégia (a primeira ao trocar a estratégia); fase que encerra encerra a oportunidade ao salvar;
 *   - evento padrão dos parâmetros do CRM da empresa da estratégia; datas com padrão hoje e término ≥ início;
 *   - oportunidade com pedido gerado e o parâmetro "Permitir alterar a oportunidade depois do pedido" = Não: só a fase
 *     e as notas mudam.
 */

let alterado = false;
let opcoes = null;
let itens = null;
let registro = null;
let leadOrigem = null; // oportunidade criada a partir do lead (crm/oportunidades/create?lead=N)
const hoje = () => { const d = new Date(); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const id = () => $("#id").val();

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || "");
    $("#" + campo + "_texto").val(valor ? texto : "").removeClass("is-invalid");
}

/* ---------- listas ---------- */

function preencherEstrategias(atual = null) {
    const $e = $("#estrategia").empty().append(new Option("Selecione", ""));
    opcoes.estrategias.filter((e) => e.ativo === "S" || e.codigo === Number(atual)).forEach((e) => $e.append(new Option(e.texto, e.codigo)));
    if (atual && !opcoes.estrategias.some((e) => e.codigo === Number(atual)) && registro) {
        // Estratégia de empresa não liberada ou excluída: continua visível
        $e.append(new Option(registro.estrategia_nome || `Estratégia ${atual}`, atual));
    }
    $e.val(atual ? String(atual) : "");
}

const estrategiaAtual = () => opcoes.estrategias.find((e) => e.codigo === Number($("#estrategia").val()));

function preencherFases(atual = null) {
    const e = estrategiaAtual();
    const fases = e ? e.fases : registro && registro.fases ? registro.fases : [];
    const $f = $("#fase").empty();
    if (!$("#estrategia").val()) $f.append(new Option("Escolha a estratégia", ""));
    else if (!fases.length) $f.append(new Option("A estratégia não tem fases", ""));
    fases.forEach((f, i) => $f.append(new Option(`${i + 1}. ${f.descricao}${f.encerra === "S" ? " (encerra)" : ""}`, f.fase)));
    $f.val(atual && fases.some((f) => f.fase === Number(atual)) ? String(atual) : fases.length ? String(fases[0].fase) : "");
    avisarFaseEncerra();
}

function avisarFaseEncerra() {
    const e = estrategiaAtual();
    const fases = e ? e.fases : (registro && registro.fases) || [];
    const f = fases.find((x) => x.fase === Number($("#fase").val()));
    const mudou = !registro || Number($("#fase").val()) !== Number(registro.fase);
    $("#fase_encerra").toggleClass("d-none", !(f && f.encerra === "S" && mudou));
}

function preencherEventos(atual = null) {
    const $e = $("#evento").empty().append(new Option("Selecione", ""));
    opcoes.eventos.filter((e) => e.ativo === "S" || e.codigo === Number(atual)).forEach((e) => $e.append(new Option(e.texto, e.codigo)));
    if (atual && !opcoes.eventos.some((e) => e.codigo === Number(atual))) $e.append(new Option(registro.evento_nome || `Evento ${atual}`, atual));
    $e.val(atual ? String(atual) : "");
}

function preencherStatus(atual = null) {
    const $s = $("#status").empty().append(new Option("Sem status", ""));
    opcoes.status.forEach((s) => $s.append(new Option(`${s.texto}${s.encerra === "S" ? " (encerra)" : ""}`, s.codigo)));
    $s.val(atual ? String(atual) : "");
}

/** Evento padrão dos parâmetros do CRM da empresa da estratégia (só quando o evento está vazio). */
function eventoPadrao() {
    const e = estrategiaAtual();
    if (!e || $("#evento").val()) return;
    const p = (opcoes.parametros_empresa || []).find((x) => x.empresa === e.empresa);
    if (p && p.evento && $(`#evento option[value="${p.evento}"]`).length) $("#evento").val(String(p.evento));
}

/* ---------- registro ---------- */

function preencher(r) {
    registro = r;
    definir("cliente", r.cliente, textoCliente({ codigo: r.cliente, nome: r.cliente_nome, apelido: r.cliente_apelido }));
    definir("colaborador", r.colaborador, r.colaborador ? `${r.colaborador} - ${r.colaborador_nome || ""}` : "");
    definir("responsavel", r.responsavel, r.responsavel ? `${r.responsavel} - ${r.responsavel_nome || ""}` : "");
    $("#descricao").val(r.descricao || "");
    $("#observacao").val(r.observacao || "");
    if (r.observacao) $("#secao_observacao").addClass("show");
    $("#descricao_rtf").toggleClass("d-none", !r.descricao_rtf);
    $("#probabilidade").val(String(r.probabilidade || "QUENTE").toUpperCase());
    preencherEstrategias(r.estrategia);
    preencherFases(r.fase);
    preencherEventos(r.evento);
    preencherStatus(r.status);
    $("#data_inicio").val((r.data_inicio || "").slice(0, 10));
    $("#data_termino").val((r.data_termino || "").slice(0, 10));
    if (r.data_termino_efetivo) {
        $("#termino_efetivo").val(dataBr(r.data_termino_efetivo));
        $("#grupo_termino_efetivo").removeClass("d-none");
    }
    $("#selo_situacao").html(seloSituacao(r));
    mostrarLeadOrigem(r.lead_origem);
    itens.carregar(r);
}

/** "Originada do lead nº X" com o link para o lead (GET devolve lead_origem { id, nome }). */
function mostrarLeadOrigem(lead, nova = false) {
    const codigo = lead && (lead.id || lead.codigo);
    if (!codigo) return;
    const nome = String(lead.nome || "").trim();
    $("#aviso_lead").removeClass("d-none").html(`<i class="fas fa-user-plus mr-1"></i>${nova ? "Oportunidade a partir do" : "Originada do"} <a href="${window.base_url}/crm/leads/view/${encodeURIComponent(codigo)}">lead nº ${escapar(codigo)}</a>${nome ? ` – ${escapar(nome)}` : ""}.${nova ? " Ao salvar, as tarefas abertas do lead passam para a oportunidade." : ""}`);
}

/**
 * Nova oportunidade a partir do lead convertido (Converter em cliente e oportunidade dos Leads, 191.07): cliente do
 * lead, evento, estratégia e o vendedor do lead como responsável; ao gravar manda lead_origem.
 */
async function preencherDoLead(codigo) {
    const r = await api_requisicao("GET", `/crm_lead/${encodeURIComponent(codigo)}`);
    if (!r.ok || !r.dados) return avisarErroApi(r, "Não foi possível carregar o lead");
    const l = r.dados;
    const cliente = l.cliente && (l.cliente.id || l.cliente.codigo);
    if (!cliente) {
        Swal.fire({ icon: "warning", title: "Lead ainda não convertido", text: "Converta o lead em cliente (Mais ações > Converter em cliente e oportunidade) antes de criar a oportunidade." });
        return null;
    }
    leadOrigem = Number(l.codigo);
    mostrarLeadOrigem({ id: l.codigo, nome: l.nome }, true);
    definir("cliente", cliente, textoCliente({ codigo: cliente, nome: l.cliente.nome, apelido: l.cliente.apelido }));
    if (l.estrategia && opcoes.estrategias.some((e) => e.codigo === Number(l.estrategia) && e.ativo === "S")) {
        $("#estrategia").val(String(l.estrategia));
        preencherFases();
    }
    if (l.evento && $(`#evento option[value="${Number(l.evento)}"]`).length) $("#evento").val(String(Number(l.evento)));
    else eventoPadrao();
    if (!$("#descricao").val().trim() && l.observacao) $("#descricao").val(String(l.observacao).trim());
    // Vendedor do lead como responsável (diferente do colaborador; com a 190.09, a API confere)
    const vendedor = Number(l.vendedor) || 0;
    if (vendedor && vendedor !== Number($("#colaborador").val())) {
        if (!avisoPermissao("responsavel")) definir("responsavel", vendedor, `${vendedor} - ${l.vendedor_nome || ""}`);
        else toastr["info"]("O vendedor do lead não foi colocado como responsável: escolher o responsável exige a permissão Alterar Responsável (190.09).");
    }
    return null;
}

/** Parâmetro "Permitir alterar a oportunidade depois do pedido" = Não: só a fase (e as notas) podem mudar. */
function aplicarBloqueio(r, modo) {
    if (!r.bloqueio_alteracao) return;
    $("#aviso_bloqueio").removeClass("d-none").html(`<i class="fas fa-lock mr-1"></i>${r.bloqueio_alteracao}`);
    if (modo !== "edit") return;
    $("#form-oportunidade").find("input, select, textarea, .btn-buscar, .btn-limpar, #btn_add_produto, #btn_add_servico, #btn_add_concorrente, .p-remover, .s-remover, .c-remover")
        .not("#fase, #id, #btn_incluir_nota").prop("disabled", true);
}

/* ---------- notas ---------- */

async function carregarNotas() {
    const r = await api_get(`/crm_oportunidade/${id()}/notas`, { limite: 0 }).catch(() => null);
    if (!r || !Array.isArray(r.data)) {
        $("#lista_notas").html('<p class="text-muted mb-0">Não foi possível carregar as notas.</p>');
        return;
    }
    const manuais = r.data.filter((n) => n.automatico !== "S").length;
    $("#resumo_notas").text(r.data.length ? `(${manuais} nota${manuais === 1 ? "" : "s"}, ${r.data.length - manuais} registro${r.data.length - manuais === 1 ? "" : "s"})` : "");
    $("#lista_notas").html(r.data.map(cartaoNota).join("") || '<p class="text-muted mb-0">Nenhuma nota registrada.</p>');
}

/* ---------- tarefas (Minhas tarefas, ligadas à oportunidade) ---------- */

const SITUACAO_TAREFA = { A: "A fazer", E: "Em andamento", I: "Impedida", R: "Em revisão", C: "Concluída", X: "Cancelada" };

async function carregarTarefas() {
    const voltar = encodeURIComponent(`crm/oportunidades/view/${id()}`);
    $("#btn_nova_tarefa").attr("href", `${window.base_url}/project/tasks/create?oportunidade=${id()}&voltar=${voltar}`);
    const r = await api_requisicao("GET", `/projeto_tarefa?oportunidade=${encodeURIComponent(id())}&limit=50&offset=0`);
    if (!r.ok || !r.dados || !Array.isArray(r.dados.data)) {
        $("#lista_tarefas").html(`<p class="text-muted mb-0">${r.status === 403 ? "Sem permissão para ver as tarefas." : "Não foi possível carregar as tarefas."}</p>`);
        return;
    }
    const lista = r.dados.data;
    const abertas = lista.filter((t) => !["C", "X"].includes(t.situacao)).length;
    const atrasadas = lista.filter((t) => t.atrasada === "S").length;
    $("#resumo_tarefas").text(lista.length ? `(${abertas} aberta${abertas === 1 ? "" : "s"}${atrasadas ? `, ${atrasadas} atrasada${atrasadas === 1 ? "" : "s"}` : ""})` : "");
    $("#lista_tarefas").html(lista.map((t) => `
        <a class="d-flex flex-wrap justify-content-between align-items-center border-bottom py-2 text-reset" style="gap:.5rem" href="${window.base_url}/project/tasks/view/${t.id}">
            <span><span class="grid-titulo">${escapar(t.titulo)}</span>
                <span class="grid-subtitulo d-block">${escapar(t.nome_responsavel || "Sem responsável")}${t.fim_previsto ? ` · prazo ${dataBr(t.fim_previsto)}` : ""}</span></span>
            <span>${t.atrasada === "S" ? '<span class="badge badge-danger mr-1">Atrasada</span>' : ""}<span class="badge badge-light">${escapar(SITUACAO_TAREFA[t.situacao] || t.situacao || "")}</span></span>
        </a>`).join("") || '<p class="text-muted mb-0">Nenhuma tarefa nesta oportunidade.</p>');
}

/* ---------- validação e gravação ---------- */

function coletar() {
    return {
        cliente: Number($("#cliente").val()) || 0,
        colaborador: Number($("#colaborador").val()) || 0,
        responsavel: Number($("#responsavel").val()) || 0,
        descricao: $("#descricao").val().trim(),
        observacao: $("#observacao").val().trim(),
        estrategia: Number($("#estrategia").val()) || 0,
        fase: Number($("#fase").val()) || 0,
        evento: Number($("#evento").val()) || 0,
        status: Number($("#status").val()) || 0,
        probabilidade: $("#probabilidade").val(),
        data_inicio: $("#data_inicio").val(),
        data_termino: $("#data_termino").val(),
        ...itens.coletar(),
        ...(leadOrigem && !registro ? { lead_origem: leadOrigem } : {}),
    };
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (!d.cliente) pendentes.push({ campo: "#cliente_texto", texto: "Cliente" });
    if (!d.descricao) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    if (!d.estrategia) pendentes.push({ campo: "#estrategia", texto: "Estratégia" });
    else if (!d.fase) pendentes.push({ campo: "#fase", texto: "Fase (a estratégia precisa ter fases)" });
    if (!d.status) pendentes.push({ campo: "#status", texto: "Status" });
    if (!d.evento) pendentes.push({ campo: "#evento", texto: "Evento" });
    if (!d.colaborador) pendentes.push({ campo: "#colaborador_texto", texto: "Colaborador" });
    if (d.responsavel && d.responsavel === d.colaborador) pendentes.push({ campo: "#responsavel_texto", texto: "Responsável (precisa ser diferente do colaborador)" });
    if (!d.data_inicio) pendentes.push({ campo: "#data_inicio", texto: "Início" });
    if (!d.data_termino) pendentes.push({ campo: "#data_termino", texto: "Previsão de término" });
    else if (d.data_inicio && d.data_termino < d.data_inicio) pendentes.push({ campo: "#data_termino", texto: "Previsão de término (não pode ser antes do início)" });
    pendentes.push(...itens.pendencias());

    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    // Bloqueada pelo parâmetro: grava só a fase
    if (modo === "edit" && registro && registro.bloqueio_alteracao) {
        if (Number($("#fase").val()) === Number(registro.fase)) {
            toastr["info"]("Nada para gravar: com o pedido gerado, só a fase e as notas podem ser mudadas.");
            return;
        }
        const r = await gravarFase(registro, $("#fase").val());
        if (r) { alterado = false; setTimeout(() => (location.href = rota(`/view/${id()}`)), 600); }
        return;
    }
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar();
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 bloqueada); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/crm_oportunidade/" + id(), dados)
        : await api_requisicao("POST", "/crm_oportunidade/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a oportunidade");
        return;
    }

    alterado = false;
    const r = resultado.dados || {};
    const encerrou = r.encerrada === "S" && (!registro || registro.encerrada !== "S");
    toastr["success"](encerrou ? "Oportunidade salva e encerrada pela fase." : modo === "edit" ? "Oportunidade atualizada." : "Oportunidade cadastrada.", "Sucesso");
    setTimeout(() => (location.href = rota()), 600);
}

/* ---------- buscas ---------- */

function ligarBuscas() {
    const buscas = {
        cliente: () => abrirBusca({
            ...configBuscaCliente({ titulo: "Cliente da oportunidade" }),
            aoSelecionar: (r) => {
                definir("cliente", r.codigo, textoCliente(r));
                alterado = true;
                itens.atualizarTabelas();
            },
            temValor: () => !!$("#cliente").val(),
        }),
        colaborador: () => {
            const aviso = avisoPermissao("colaborador");
            if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
            return abrirBusca({
                ...configBuscaColaborador({ titulo: "Colaborador da oportunidade" }),
                aoSelecionar: (r) => {
                    definir("colaborador", r.codigo, textoColaborador(r));
                    alterado = true;
                    itens.atualizarTabelas();
                },
                temValor: () => !!$("#colaborador").val(),
            });
        },
        responsavel: () => {
            const aviso = avisoPermissao("responsavel");
            if (aviso && opcoes.pode.responsavel_proprio && opcoes.usuario) {
                // Só a 190.10: o responsável pode ser apenas o próprio usuário
                definir("responsavel", opcoes.usuario.codigo, `${opcoes.usuario.codigo} - ${opcoes.usuario.nome}`);
                alterado = true;
                toastr["info"]("Com a sua permissão, o responsável só pode ser você.");
                return null;
            }
            if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
            return abrirBusca({
                ...configBuscaColaborador({ titulo: "Responsável pela oportunidade" }),
                aoSelecionar: (r) => { definir("responsavel", r.codigo, textoColaborador(r)); alterado = true; },
                aoLimpar: () => { definir("responsavel", "", ""); alterado = true; },
                temValor: () => !!$("#responsavel").val(),
            });
        },
    };
    $("#form-oportunidade").on("click", ".btn-buscar, .campo-busca", function () {
        const nome = $(this).data("campo");
        if (buscas[nome] && !$(this).prop("disabled")) buscas[nome]();
    });
    $("#form-oportunidade").on("click", ".btn-limpar", function () {
        const nome = $(this).data("campo");
        const aviso = nome === "responsavel" && !opcoes.pode.responsavel_proprio ? avisoPermissao("responsavel") : "";
        if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
        definir(nome, "", "");
        alterado = true;
        return null;
    });
}

/* ---------- início ---------- */

export function iniciarFormulario(modo) {
    $(async function () {
        const leitura = modo === "view";
        itens = criarItens({
            leitura,
            aoMudar: () => (alterado = true),
            contexto: () => ({ cliente: Number($("#cliente").val()) || 0, colaborador: Number($("#colaborador").val()) || 0 }),
        });
        opcoes = await api_get("/crm_oportunidade/opcoes", {}).catch(() => null);
        if (!opcoes || !opcoes.estrategias) {
            Swal.fire({ icon: "error", title: "Não foi possível abrir o cadastro", text: "As listas da oportunidade não carregaram. Tente novamente." });
            return;
        }

        if (modo !== "create") {
            const r = await api_requisicao("GET", `/crm_oportunidade/${encodeURIComponent(id())}`);
            if (!r.ok || !r.dados || !r.dados.codigo) {
                Swal.fire({ icon: "error", title: "Oportunidade não encontrada", text: r.status === 404 ? "Ela foi excluída ou é de uma empresa que não está liberada para você." : r.mensagem || "" })
                    .then(() => (location.href = rota()));
                return;
            }
            preencher(r.dados);
            aplicarBloqueio(r.dados, modo);
            iniciarHistorico({ tabela: "crm_oportunidade", registroId: id() });
            carregarNotas();
            carregarTarefas();
            $("#btn_incluir_nota").on("click", () => incluirNota(registro, carregarNotas));
            if (leitura) {
                $("#grupo_mais_acoes").html(`
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
                    <div class="dropdown-menu dropdown-menu-right menu-acoes-registro">${itensMenu(registro)}</div>`);
                ligarAcoesOportunidade({ aoAtualizar: () => location.reload() });
            } else {
                ligarAcoesOportunidade();
            }
        } else {
            preencherEstrategias();
            preencherFases();
            preencherEventos();
            preencherStatus(opcoes.status_padrao);
            itens.iniciarVazio();
            $("#data_inicio, #data_termino").val(hoje());
            $("#probabilidade").val("QUENTE");
            if (opcoes.usuario) definir("colaborador", opcoes.usuario.codigo, `${opcoes.usuario.codigo} - ${opcoes.usuario.nome}`);
            // Só uma estratégia ativa: já vem escolhida
            const ativas = opcoes.estrategias.filter((e) => e.ativo === "S");
            if (ativas.length === 1) { $("#estrategia").val(String(ativas[0].codigo)); preencherFases(); eventoPadrao(); }
            const lead = Number(new URLSearchParams(location.search).get("lead")) || 0;
            if (lead) await preencherDoLead(lead);
        }
        if (leitura) return;

        if (modo === "edit" || modo === "create") itens.atualizarTabelas();
        ligarBuscas();
        $("#estrategia").on("change", () => { preencherFases(); eventoPadrao(); });
        $("#fase").on("change", avisarFaseEncerra);
        $("#form-oportunidade").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-oportunidade").on("keydown", "input", (e) => {
            if (e.key === "Enter" && !$(e.target).closest(".tabela-itens").length) {
                e.preventDefault();
                salvar(modo);
            }
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#cliente_texto").trigger("focus");
    });
}
