import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { mostrarNovidades } from "../../../helpers/novidades.js";
import { iniciarPrints, listaParaApi, paraPrevia, quantidade, MAX_PRINTS } from "./prints.js";

/*
 * Cadastro de novidade (criar, editar e visualizar): título, módulo, descrição, link da wiki, período (início e fim
 * obrigatórios: no dia seguinte ao fim já não aparece) e de 1 a 3 prints (./prints.js).
 * Novidade da MaestriaTech (origem X, da pasta novidades/ da API): só consulta, sem Editar.
 * "Ver como o usuário vê" abre o modal real (helpers/novidades.js) com o que está na tela, sem gravar nada.
 */

let alterado = false;
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const urlBase = () => window.base_url || "";
const hoje = () => new Date().toLocaleDateString("sv-SE");
const somarDias = (iso, dias) => {
    const d = new Date(`${iso}T12:00:00`);
    d.setDate(d.getDate() + dias);
    return d.toLocaleDateString("sv-SE");
};
const dataBr = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const MAX_DESCRICAO = 4000;

function coletar() {
    return {
        titulo: String($("#titulo").val() ?? "").trim(),
        descricao: String($("#descricao").val() ?? "").trim(),
        link_wiki: String($("#link_wiki").val() ?? "").trim(),
        modulo: Number($("#modulo").val()) || 0,
        data_inicio: $("#data_inicio").val() || "",
        data_fim: $("#data_fim").val() || "",
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
}

function situacaoPeriodo() {
    const d = coletar();
    let texto = "—";
    if (d.ativo === "N") texto = "Inativa: não aparece";
    else if (d.data_inicio && d.data_fim && d.data_fim >= d.data_inicio) {
        const h = hoje();
        if (h < d.data_inicio) texto = `Agendada: aparece de ${dataBr(d.data_inicio)} a ${dataBr(d.data_fim)}`;
        else if (h > d.data_fim) texto = `Encerrada em ${dataBr(d.data_fim)}: já não aparece`;
        else texto = `No ar até ${dataBr(d.data_fim)} (sai em ${dataBr(somarDias(d.data_fim, 1))})`;
    }
    $("#situacao_periodo").text(texto);
}

function contador() {
    const n = String($("#descricao").val() || "").length;
    $("#contador_descricao").text(`${n.toLocaleString("pt-BR")} de ${MAX_DESCRICAO.toLocaleString("pt-BR")} caracteres.`);
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = [];
    if (!d.titulo) pendentes.push({ campo: "#titulo", texto: "Título" });
    if (!d.descricao) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    if (d.link_wiki && !/^https?:\/\/\S+$/i.test(d.link_wiki)) pendentes.push({ campo: "#link_wiki", texto: "Link da wiki começando com https://" });
    if (!d.data_inicio) pendentes.push({ campo: "#data_inicio", texto: "Data de início" });
    if (!d.data_fim) pendentes.push({ campo: "#data_fim", texto: "Data de fim" });
    if (d.data_inicio && d.data_fim && d.data_fim < d.data_inicio) pendentes.push({ campo: "#data_fim", texto: "Data de fim igual ou posterior ao início" });
    if (quantidade() < 1) pendentes.push({ campo: "#btn_incluir_print", texto: "Pelo menos 1 print" });
    if (quantidade() > MAX_PRINTS) pendentes.push({ campo: "#btn_incluir_print", texto: `No máximo ${MAX_PRINTS} prints` });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = { ...coletar(), imagens: listaParaApi() };
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/novidade/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/novidade/", dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a novidade");
        return;
    }
    alterado = false;
    const id = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Novidade atualizada." : `Novidade ${id} cadastrada.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/param/novidades/view/" + id), 600);
}

/** Lê a novidade; devolve o registro ou null (volta para a listagem). */
async function carregar() {
    const resultado = await api_requisicao("GET", "/novidade/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Novidade não encontrada." }, "Novidade não disponível");
        location.href = urlBase() + "/param/novidades";
        return null;
    }
    const r = resultado.dados;
    $("#titulo").val(r.titulo || "");
    $("#descricao").val(r.descricao || "");
    $("#link_wiki").val(r.link_wiki || "");
    if (!$("#modulo option").filter((_, o) => Number(o.value) === Number(r.modulo)).length) {
        $("#modulo").append(`<option value="${Number(r.modulo)}">${escapar(r.modulo_nome || `Módulo ${r.modulo}`)}</option>`);
    }
    $("#modulo").val(String(Number(r.modulo) || 0));
    $("#data_inicio").val(r.data_inicio || "");
    $("#data_fim").val(r.data_fim || "");
    $("#ativo").prop("checked", r.ativo !== "N");
    $("#origem").text(r.origem === "X" ? "MaestriaTech (todas as empresas)" : "Cadastrada na empresa");
    $("#qtd_vistos").text(`${(Number(r.qtd_vistos) || 0).toLocaleString("pt-BR")} usuário(s)`);
    const cadastro = [r.criado_em && `${dataBr(r.criado_em)} ${String(r.criado_em).slice(11, 16)}`, r.criado_por_nome].filter(Boolean).join(" · ");
    const alteracao = r.alterado_em ? ` — alterada em ${dataBr(r.alterado_em)} ${String(r.alterado_em).slice(11, 16)}${r.alterado_por_nome ? ` por ${r.alterado_por_nome}` : ""}` : "";
    $("#cadastro").text((cadastro || "—") + alteracao);
    if (r.origem === "X") {
        $("#aviso_xkey").removeClass("d-none");
        $("#btn_editar").addClass("d-none");
    }
    return r;
}

function previa() {
    const d = coletar();
    const lista = [{
        codigo: 0,
        titulo: d.titulo || "(sem título)",
        descricao: d.descricao,
        link_wiki: d.link_wiki,
        modulo_nome: $("#modulo option:selected").text(),
        imagens: paraPrevia(),
    }];
    mostrarNovidades(lista, { previa: true });
}

export function iniciarFormulario(modo) {
    $(async function () {
        let registro = null;
        if (modo !== "create") {
            registro = await carregar();
            if (!registro) return;
            // Editar uma novidade da MaestriaTech pelo endereço: abre só para consulta
            if (modo === "edit" && registro.origem === "X") {
                location.href = urlBase() + "/param/novidades/view/" + registro.codigo;
                return;
            }
            iniciarHistorico({ tabela: "novidade", registroId: $("#id").val() });
        } else {
            // Padrão: hoje até 30 dias depois, no módulo em que o usuário está
            $("#data_inicio").val(hoje());
            $("#data_fim").val(somarDias(hoje(), 30));
        }
        await iniciarPrints({
            codigo: registro ? registro.codigo : null,
            gravados: registro ? registro.imagens || [] : [],
            somenteLeitura: modo === "view",
            alterou: () => (alterado = true),
        });
        situacaoPeriodo();
        contador();
        $("#btn_previa").on("click", previa);
        if (modo === "view") return;

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", () => {
            alterado = true;
            situacaoPeriodo();
        });
        $("#descricao").on("input", contador);
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#titulo").trigger("focus");
    });
}
