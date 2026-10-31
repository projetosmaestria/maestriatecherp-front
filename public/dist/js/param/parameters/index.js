import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Parâmetros > Parâmetros do sistema: parâmetros do cadastro e da listagem de clientes, do sistema e de cada
 * empresa, com a explicação de cada um (catálogo e valores em GET /parametros_clientes). Sem a permissão, os
 * campos continuam visíveis e gravar mostra o aviso com o caminho para liberar.
 */

let dados = null;
const original = { sistema: {}, empresa: {} };
const atual = { sistema: {}, empresa: {} };
let filial = null;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mudancas = (parte) => Object.fromEntries(Object.entries(atual[parte]).filter(([k, v]) => String(v) !== String(original[parte][k])));
const alterado = () => Object.keys(mudancas("sistema")).length > 0 || Object.keys(mudancas("empresa")).length > 0;

function controle(parte, c, valor) {
    const id = `${parte}_${c.chave}`;
    const attrs = `id="${id}" data-parte="${parte}" data-chave="${c.chave}"`;
    if (c.tipo === "sn") {
        return `<div class="custom-control custom-switch mt-1">
            <input type="checkbox" class="custom-control-input campo-parametro" ${attrs} ${valor === "S" ? "checked" : ""}>
            <label class="custom-control-label" for="${id}">${valor === "S" ? "Sim" : "Não"}</label>
        </div>`;
    }
    if (c.tipo === "lista") {
        return `<select class="form-control campo-parametro" ${attrs} aria-label="${escapar(c.rotulo)}">
            ${Object.entries(c.opcoes).map(([v, t]) => `<option value="${escapar(v)}" ${String(v) === String(valor) ? "selected" : ""}>${escapar(t)}</option>`).join("")}
        </select>`;
    }
    const passo = c.tipo === "moeda" ? 'step="0.01" inputmode="decimal"' : 'step="1" inputmode="numeric"';
    return `<div class="input-group">
        ${c.tipo === "moeda" ? '<div class="input-group-prepend"><span class="input-group-text">R$</span></div>' : ""}
        <input type="number" class="form-control campo-parametro" ${attrs} min="${c.min}" max="${c.max}" ${passo} value="${escapar(valor)}" aria-label="${escapar(c.rotulo)}">
    </div>`;
}

function desenhar(parte, campos, valores) {
    original[parte] = { ...valores };
    atual[parte] = { ...valores };
    $(`#lista_${parte}`).html(campos.map((c) => `
        <div class="parametro row py-2 border-top" data-busca="${escapar(`${c.rotulo} ${c.ajuda} ${c.chave}`.toLowerCase())}">
            <div class="col-12 col-md-7">
                <label class="font-weight-bold mb-0" for="${parte}_${c.chave}">${escapar(c.rotulo)}</label>
                <div class="ajuda mb-0">${escapar(c.ajuda)}</div>
            </div>
            <div class="col-12 col-md-5 mt-1 mt-md-0">${controle(parte, c, valores[c.chave])}</div>
        </div>`).join(""));
    filtrar();
}

function desenharEmpresa() {
    const e = dados.empresa.empresas.find((x) => String(x.filial) === String(filial));
    if (!e) return;
    desenhar("empresa", dados.empresa.campos, e.valores);
    const login = dados.empresa.filial_login;
    $("#empresa_login").html(String(login) === String(filial)
        ? '<i class="fas fa-check-circle text-success mr-1"></i>É a empresa que vale para o SAX Web neste login.'
        : login ? `No SAX Web, neste login, vale a empresa ${escapar(login)}.` : "");
}

function filtrar() {
    const termo = String($("#busca_parametro").val() || "").trim().toLowerCase();
    let visiveis = 0;
    $(".parametro").each(function () {
        const ok = !termo || String($(this).data("busca")).includes(termo);
        $(this).toggle(ok);
        if (ok) visiveis++;
    });
    $(".bloco-parametros").each(function () {
        $(this).toggle(!termo || $(this).find(".parametro:visible").length > 0);
    });
    $("#busca_vazia").toggleClass("d-none", !termo || visiveis > 0);
}

async function carregar() {
    const r = await api_requisicao("GET", "/parametros_clientes");
    if (!r.ok || !r.dados) {
        $("#parametros_status").text("Não foi possível carregar os parâmetros agora. Tente novamente.");
        return;
    }
    dados = r.dados;
    $("#parametros_status").addClass("d-none");
    $("#form-parametros").removeClass("d-none");
    desenhar("sistema", dados.sistema.campos, dados.sistema.valores);
    const empresas = dados.empresa.empresas;
    $("#empresa").html(empresas.map((e) => `<option value="${e.filial}">${escapar(`${e.filial} - ${e.nome || e.razao_social || ""}`)}${e.ativo === "N" ? " (inativa)" : ""}</option>`).join(""));
    filial = filial || dados.empresa.filial_login || (empresas[0] && empresas[0].filial);
    $("#empresa").val(String(filial));
    desenharEmpresa();
}

/** Grava a parte que mudou; sem a permissão mostra o aviso padrão. Devolve false se algo falhou. */
async function gravar(parte) {
    const corpo = mudancas(parte);
    if (!Object.keys(corpo).length) return true;
    const aviso = avisoPermissao(parte);
    if (aviso) {
        await Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
        return false;
    }
    const r = await api_requisicao("PUT", parte === "sistema" ? "/parametros_clientes/sistema" : `/parametros_clientes/empresa/${filial}`, corpo);
    if (!r.ok) {
        await avisarErroApi(r, parte === "sistema" ? "Não foi possível gravar os parâmetros do sistema" : "Não foi possível gravar os parâmetros da empresa");
        return false;
    }
    return true;
}

async function salvar() {
    if (!alterado()) {
        toastr["info"]("Nenhum parâmetro foi alterado.");
        return;
    }
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const ok = (await gravar("sistema")) && (await gravar("empresa"));
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!ok) return;
    toastr["success"]("Parâmetros gravados. Valem no SAX Web e no SAX desktop.", "Sucesso");
    await carregar();
}

$(function () {
    carregar();
    iniciarHistorico({ tabela: "parametros", registroId: 1 });

    $("#busca_parametro").on("input", filtrar);
    $("#form-parametros").on("change input", ".campo-parametro", function () {
        const parte = $(this).data("parte");
        const chave = $(this).data("chave");
        const v = this.type === "checkbox" ? (this.checked ? "S" : "N") : $(this).val();
        atual[parte][chave] = v;
        if (this.type === "checkbox") $(this).next("label").text(this.checked ? "Sim" : "Não");
    });
    $("#empresa").on("change", async function () {
        if (Object.keys(mudancas("empresa")).length) {
            const r = await Swal.fire({
                icon: "warning", title: "Alterações não salvas",
                text: "Os parâmetros desta empresa foram alterados e ainda não foram gravados. Trocar de empresa descarta essas alterações.",
                showCancelButton: true, confirmButtonText: "Descartar e trocar", cancelButtonText: "Continuar aqui", confirmButtonColor: "#3d5170",
            });
            if (!r.isConfirmed) { $(this).val(String(filial)); return; }
        }
        filial = $(this).val();
        desenharEmpresa();
    });
    $("#btn_salvar").on("click", salvar);
    $("#btn_desfazer").on("click", () => {
        desenhar("sistema", dados.sistema.campos, original.sistema);
        desenharEmpresa();
    });
    window.addEventListener("beforeunload", (e) => {
        if (!dados || !alterado()) return;
        e.preventDefault();
        e.returnValue = "";
    });
});
