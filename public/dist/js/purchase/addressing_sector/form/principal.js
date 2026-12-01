import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { abrirTelaFiltrada, condicaoEm, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Formulário do setor de endereçamento (criar, editar e visualizar), API /enderecamento_setor.
 * A empresa vem da área (a API confere: 422 se não bater); descrição única por área; com endereços, a área não pode
 * ser trocada. Avisos da API (ex.: inativar com endereços ativos) aparecem depois de salvar.
 */

let alterado = false;
const areas = new Map(); // código -> área (com setor de estoque e empresa)

const urlBase = () => window.base_url || "";

async function carregarAreas() {
    const r = await api_get("/enderecamento_area", { ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : [];
    for (const a of lista) {
        areas.set(String(a.codigo), a);
        $("#area_id").append(new Option(`${a.descricao}${a.setor_nome ? ` — ${a.setor_nome}` : ""}${a.ativo === "N" ? " (inativa)" : ""}`, a.codigo));
    }
}

function mostrarArea() {
    const a = areas.get(String($("#area_id").val()));
    $("#setor_estoque_nome").val(a ? a.setor_nome || "" : "");
    $("#empresa_nome").val(a ? a.empresa_nome || "" : "");
}

function preencher(s) {
    $("#descricao").val(s.descricao || "");
    if (s.area_id && !areas.has(String(s.area_id))) {
        areas.set(String(s.area_id), { codigo: s.area_id, descricao: s.area_descricao, setor_nome: s.setor_estoque_nome, empresa_nome: s.empresa_nome });
        $("#area_id").append(new Option(s.area_descricao || `Área ${s.area_id}`, s.area_id));
    }
    $("#area_id").val(s.area_id ? String(s.area_id) : "");
    $("#setor_estoque_nome").val(s.setor_estoque_nome || "");
    $("#empresa_nome").val(s.empresa_nome || "");
    $("#ativo").prop("checked", s.ativo !== "N");

    const qtd = Number(s.qtd_enderecos) || 0;
    const aviso = avisoPermissao("enderecos");
    const texto = `${qtd.toLocaleString("pt-BR")} endereço(s)`;
    const areaAviso = avisoPermissao("abrir_area");
    $("#uso_setor").html(`<i class="fas fa-map-marker-alt text-muted mr-1"></i>${qtd
        ? `<a href="#" id="ver_enderecos" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""}>${texto}</a>`
        : texto}${s.area_id ? ` <span class="mx-2 text-muted">·</span><i class="fas fa-map text-muted mr-1"></i><a ${areaAviso ? `href="#" data-sem-permissao="${escapar(areaAviso)}"` : `href="${base()}/purchase/addressing_area/view/${encodeURIComponent(s.area_id)}"`}>Abrir a área ${escapar(s.area_descricao || "")}</a>` : ""}`);
    $("#ver_enderecos").on("click", function (e) {
        e.preventDefault();
        if ($(this).data("sem-permissao")) return;
        abrirTelaFiltrada({ chave: "enderecos", rota: "purchase/addressing", condicao: condicaoEm("setor", s.codigo, `${s.area_descricao ? `${s.area_descricao} / ` : ""}${s.descricao}`), filtros: { ativo: "" } });
    });
    if (qtd > 0) {
        $("#area_id").prop("disabled", true);
        $("#ajuda_area").text("O setor já tem endereços: a área não pode ser trocada (crie outro setor).");
    }
}

function coletar() {
    return {
        descricao: $("#descricao").val().trim(),
        area_id: $("#area_id").val(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (!d.descricao) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    if (!d.area_id) pendentes.push({ campo: "#area_id", texto: "Área" });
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
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar();
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/enderecamento_setor/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/enderecamento_setor", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o setor");
        return;
    }
    alterado = false;
    const voltar = () => (location.href = urlBase() + "/purchase/addressing_sector");
    const avisos = (resultado.dados && resultado.dados.avisos) || [];
    if (avisos.length) {
        Swal.fire({ icon: "info", title: "Setor salvo", html: avisos.map((a) => `<p class="mb-1">${escapar(a)}</p>`).join("") }).then(voltar);
        return;
    }
    toastr["success"](modo === "edit" ? "Setor atualizado." : "Setor cadastrado.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const r = await api_requisicao("GET", "/enderecamento_setor/" + $("#id").val());
    if (!r.ok || !r.dados || !r.dados.codigo) {
        Swal.fire({ icon: "error", title: "Setor não encontrado", text: r.mensagem || "" }).then(() => (location.href = urlBase() + "/purchase/addressing_sector"));
        return;
    }
    preencher(r.dados);
}

export function iniciarFormulario(modo) {
    $(async function () {
        await carregarAreas();
        if (modo !== "create") {
            await carregar();
            iniciarHistorico({ tabela: "enderecamento_setor", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#area_id").on("change", mostrarArea);
        $("#form-setor").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-setor").on("keydown", "input", (e) => {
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
        if (modo === "create") $("#descricao").trigger("focus");
    });
}
