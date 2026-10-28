import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_post } from "../../../helpers/api/post.js";
import { api_put } from "../../../helpers/api/put.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { carregarEmpresas } from "../../boxes/utils/listagem.js";
import { TIPOS } from "../utils/listagem.js";
import { CONFIGURACOES, SECOES } from "../utils/configuracoes.js";

let alterado = false;
let filialAtual = "";

// Campos da Etapa 1 gravados pelo SAX Web (as demais configurações seguem no SAX desktop)
const CAMPOS = ["nome", "natureza", "tipo", "ent_sai", "cli_for", "setor", "serie1", "serie2", "serie3", "serie4", "serie5"];
const BUSCAS = ["centro_custo", "depart"];

function urlBase() {
    return window.base_url || "";
}

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || "");
    $("#" + campo + "_texto").val(valor ? texto : "").removeClass("is-invalid");
}

// Séries e setores dependem da filial: recarrega as listas mantendo o valor quando ele existe
async function carregarListasDaFilial(filial, valores = {}) {
    filialAtual = String(filial || "");
    const series = filialAtual ? await api_get("/serie/", { filial: filialAtual, limit: 100 }).catch(() => null) : null;
    const listaSeries = series && Array.isArray(series.data) ? series.data.filter((s) => String(s.filial) === filialAtual) : [];
    $(".campo-serie").each(function () {
        const atual = valores[this.id] !== undefined ? String(valores[this.id]) : $(this).val();
        $(this).empty().append(new Option("Nenhuma", "0"));
        listaSeries.forEach((s) => $(this).append(new Option(`${s.codigo} - ${s.nome}`, String(s.codigo))));
        $(this).val($(this).find(`option[value="${atual}"]`).length ? atual : "0");
    });

    const setores = filialAtual ? await api_get("/setor/", { limit: 200 }).catch(() => null) : null;
    const listaSetores = setores && Array.isArray(setores.data)
        ? setores.data.filter((s) => String(s.filial && typeof s.filial === "object" ? s.filial.codigo : s.filial) === filialAtual) : [];
    const setorAtual = valores.setor !== undefined ? String(valores.setor) : $("#setor").val();
    $("#setor").empty().append(new Option("Nenhum", "0"));
    listaSetores.forEach((s) => $("#setor").append(new Option(`${s.codigo} - ${s.nome}`, String(s.codigo))));
    $("#setor").val($("#setor").find(`option[value="${setorAtual}"]`).length ? setorAtual : "0");
}

async function preencher(t) {
    $("#nome").val(t.nome || "");
    $("#natureza").val(t.natureza || "");
    $("#tipo").val(t.tipo || "");
    $("#ent_sai").val(t.ent_sai || "");
    $("#cli_for").val(t.cli_for || "");
    $("#ativa").prop("checked", t.ativa !== "N");
    definir("centro_custo", t.plano_contas && t.plano_contas.codigo, t.plano_contas ? `${t.plano_contas.codigo} - ${t.plano_contas.nome}` : "");
    definir("depart", t.centro_custo_dados && t.centro_custo_dados.codigo, t.centro_custo_dados ? `${t.centro_custo_dados.codigo} - ${t.centro_custo_dados.nome}` : "");
    await carregarListasDaFilial(t.filial, { setor: t.setor, serie1: t.serie1, serie2: t.serie2, serie3: t.serie3, serie4: t.serie4, serie5: t.serie5 });
}

function coletar() {
    const dados = {};
    CAMPOS.forEach((c) => (dados[c] = $("#" + c).val()));
    BUSCAS.forEach((c) => (dados[c] = $("#" + c).val() || 0));
    dados.nome = String(dados.nome || "").trim().toUpperCase();
    dados.natureza = String(dados.natureza || "").trim().toUpperCase();
    dados.ativa = $("#ativa").is(":checked") ? "S" : "N";
    if ($("#duplicar_de").length) dados.duplicar_de = $("#duplicar_de").val();
    return dados;
}

function validar(modo) {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (modo === "create" && !d.duplicar_de) pendentes.push({ campo: "#duplicar_de_texto", texto: "Transação modelo" });
    if (!d.nome) pendentes.push({ campo: "#nome", texto: "Nome" });
    if (!d.natureza) pendentes.push({ campo: "#natureza", texto: "Natureza da operação" });
    if (!d.tipo) pendentes.push({ campo: "#tipo", texto: "Tipo" });
    if (!d.ent_sai) pendentes.push({ campo: "#ent_sai", texto: "Entrada/Saída" });
    if (!d.cli_for) pendentes.push({ campo: "#cli_for", texto: "Cliente/Fornecedor" });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${p.texto}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar(modo)) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = JSON.stringify(coletar());
    let resposta = null;

    try {
        resposta = modo === "edit" ? await api_put("/transacoes/", $("#id").val(), dados) : await api_post("/transacoes/", dados);
    } catch (e) {
        resposta = e && e.status ? e : null;
    }

    const restaurarBotao = () => $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (resposta === "HTTP error: 403" || (resposta instanceof Error && resposta.status === 403)) {
        restaurarBotao();
        Swal.fire({ icon: "error", title: "Sem permissão", text: `Seu usuário não tem a permissão ${modo === "edit" ? "Alterar (035.03)" : "Novo (035.02)"} em Transações.` });
        return;
    }
    if (resposta === "HTTP error: 422" || resposta instanceof Error) {
        restaurarBotao();
        Swal.fire({ icon: "warning", title: "Não foi possível salvar", text: resposta instanceof Error ? resposta.message : "Há dados inválidos." });
        return;
    }
    if (!resposta || typeof resposta !== "object") {
        restaurarBotao();
        Swal.fire({ icon: "error", title: "Não foi possível salvar a transação", text: "Os dados continuam na tela. Verifique a conexão e tente novamente." });
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Transação atualizada." : `Transação ${resposta.codigo} cadastrada.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/transactions"), 600);
}

// ---------- Buscas ----------

function buscaModelo() {
    const filial = $("#filial_modelo").val();
    if (!filial) {
        toastr["info"]("Escolha a filial primeiro.");
        return;
    }
    abrirBusca({
        titulo: "Transação modelo",
        endpoint: "/transacoes/",
        params: { filial },
        placeholder: "Nome, natureza ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (t) => ({
            codigo: t.codigo,
            titulo: t.nome,
            subtitulo: t.natureza !== t.nome ? t.natureza : "",
            detalhes: [{ icone: "fa-tag", texto: (TIPOS[t.tipo] || [t.tipo])[0] }, { icone: "fa-exchange-alt", texto: { E: "Entrada", S: "Saída" }[t.ent_sai] }],
            selo: t.ativa === "N" ? { texto: "Inativa", cor: "secondary" } : null,
        }),
        aoSelecionar: (t) => aplicarModelo(t.id),
    });
}

// Modelo escolhido: os campos da tela começam com os valores dele (o nome ganha "CÓPIA DE")
async function aplicarModelo(id) {
    const t = await api_get_id("/transacoes/", id);
    if (!t || !t.id) {
        toastr["error"]("Não foi possível carregar a transação modelo.");
        return;
    }
    definir("duplicar_de", t.id, `${t.codigo} - ${t.nome}`);
    $("#filial_modelo").val(String(t.filial));
    await preencher(t);
    $("#nome").val(`CÓPIA DE ${t.nome}`.slice(0, 50));
    $("#ativa").prop("checked", true);
    alterado = true;
    $("#nome").trigger("focus");
}

const BUSCAS_CONFIG = {
    duplicar_de: buscaModelo,
    centro_custo: () => abrirBusca({
        titulo: "Plano de contas",
        endpoint: "/plano_financeiro/",
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (p) => ({ codigo: p.codigo, titulo: p.nome, subtitulo: p.cod_contabil || "", selo: p.receita_despesa === "R" ? { texto: "Receita", cor: "success" } : p.receita_despesa === "D" ? { texto: "Despesa", cor: "danger" } : null }),
        aoSelecionar: (p) => { definir("centro_custo", p.codigo, `${p.codigo} - ${p.nome}`); alterado = true; },
        aoLimpar: () => definir("centro_custo", "", ""),
        temValor: () => !!$("#centro_custo").val() && $("#centro_custo").val() !== "0",
    }),
    depart: () => abrirBusca({
        titulo: "Centro de custo",
        endpoint: "/centro_custo/",
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (c) => ({ codigo: c.codigo, titulo: c.nome, selo: c.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null }),
        aoSelecionar: (c) => { definir("depart", c.codigo, `${c.codigo} - ${c.nome}`); alterado = true; },
        aoLimpar: () => definir("depart", "", ""),
        temValor: () => !!$("#depart").val() && $("#depart").val() !== "0",
    }),
};

// ---------- Todas as configurações (somente leitura) ----------

// Colunas de letra que não são Sim/Não (ex.: ENT_SAI = "S" é Saída); TIPO aparece como gravado
const LETRAS = { ENT_SAI: { E: "Entrada", S: "Saída" }, CLI_FOR: { C: "Cliente", F: "Fornecedor" }, TIPO: {} };

const legivel = (v, coluna) => {
    if (v === null || v === undefined || v === "") return '<span class="text-muted">—</span>';
    if (LETRAS[coluna]) return escapar(LETRAS[coluna][v] ?? v);
    return escapar({ S: "Sim", N: "Não", True: "Sim", False: "Não" }[v] ?? v);
};

async function carregarConfiguracoes() {
    const resposta = await api_get(`/transacoes/${$("#id").val()}/configuracoes`, {}).catch(() => null);
    if (!resposta || !Array.isArray(resposta.data)) {
        $("#configuracoes_status").text("Não foi possível carregar as configurações.");
        return;
    }
    const grupos = {};
    resposta.data.forEach((c) => {
        const [secao, rotulo] = CONFIGURACOES[c.coluna] || ["Outras configurações (somente no SAX desktop)", c.coluna];
        (grupos[secao] = grupos[secao] || []).push({ ...c, rotulo });
    });
    $("#configuracoes_status").addClass("d-none");
    $("#lista_configuracoes").html(SECOES.filter((s) => grupos[s]).map((s) => `
        <div class="grupo-configuracao mb-3">
            <h3 class="h6 text-muted mb-2">${escapar(s)} <small>(${grupos[s].length})</small></h3>
            <table class="table table-sm grid-padrao mb-0">
                <tbody>${grupos[s].map((c) => `
                    <tr class="item-configuracao" data-busca="${escapar(`${c.rotulo} ${c.coluna} ${c.comentario}`.toLowerCase())}">
                        <td style="width:45%"><div class="grid-titulo">${escapar(c.rotulo)}</div><div class="grid-subtitulo">${escapar(c.coluna)}</div></td>
                        <td><span class="grid-numero">${legivel(c.valor, c.coluna)}</span>${c.comentario ? `<div class="grid-subtitulo">${escapar(c.comentario)}</div>` : ""}</td>
                    </tr>`).join("")}
                </tbody>
            </table>
        </div>`).join(""));
}

function iniciarConfiguracoes() {
    let carregado = false;
    $("#secao_configuracoes").on("show.bs.collapse", () => {
        if (carregado) return;
        carregado = true;
        carregarConfiguracoes();
    });
    $("#busca_configuracao").on("input", function () {
        const termo = $(this).val().trim().toLowerCase();
        $(".item-configuracao").each(function () {
            $(this).toggle(!termo || String($(this).data("busca")).includes(termo));
        });
        $(".grupo-configuracao").each(function () {
            $(this).toggle($(this).find(".item-configuracao:visible").length > 0);
        });
    });
}

async function carregar() {
    const t = await api_get_id("/transacoes/", $("#id").val());
    if (!t || typeof t !== "object" || !t.id) {
        Swal.fire({ icon: "error", title: "Transação não encontrada" }).then(() => (location.href = urlBase() + "/general/transactions"));
        return;
    }
    $("#titulo_codigo").text(`nº ${t.codigo} · filial ${t.filial}`);
    const f = t.filial_dados;
    $("#filial_texto").text(f ? `${f.nome_reduz || f.nome_fantasia || f.razao_social}${f.cidade ? ` · ${f.cidade}` : ""} (${f.codigo})` : `Filial ${t.filial}`);
    await preencher(t);
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            await carregar();
            iniciarConfiguracoes();
            iniciarHistorico({ tabela: "transacoes", registroId: $("#id").val() });
        } else {
            const filiais = await carregarEmpresas();
            $("#filial_modelo").empty().append(new Option("Selecione", ""));
            filiais.forEach((f) => $("#filial_modelo").append(new Option(f.nome, f.codigo)));
            if (filiais.length === 1) $("#filial_modelo").val(filiais[0].codigo);
            $("#filial_modelo").on("change", () => {
                definir("duplicar_de", "", "");
                carregarListasDaFilial($("#filial_modelo").val());
            });
            const modelo = $("#form-transacao").data("modelo-inicial");
            if (modelo) await aplicarModelo(modelo);
            else $("#filial_modelo").trigger("focus");
        }
        if (modo === "view") return;

        $("#form-transacao").on("click", ".btn-buscar, .campo-busca", function () {
            const nome = $(this).data("campo");
            if (BUSCAS_CONFIG[nome]) BUSCAS_CONFIG[nome]();
        });
        $("#form-transacao").on("click", ".btn-limpar", function () {
            definir($(this).data("campo"), "", "");
            alterado = true;
        });
        $("#form-transacao, #ativa").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-transacao").on("keydown", "input:not(#busca_configuracao)", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
    });
}
