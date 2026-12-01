import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { carregarEmpresas } from "../utils/listagem.js";

/*
 * Cadastro de caixa padronizada (criar, editar e visualizar). Cada empresa tem as suas caixas; a API confere de
 * novo a empresa liberada, o nome e o código repetidos na empresa e as medidas (422 com a lista).
 */

let alterado = false;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/general/standard_boxes");
const MEDIDAS = { comprimento: "Comprimento", largura: "Largura", altura: "Altura" };

/** Número digitado (aceita vírgula decimal e ponto de milhar); null se vazio, NaN se inválido. */
function lerNumero(valor) {
    let t = String(valor ?? "").trim();
    if (!t) return null;
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

const mostrarNumero = (v, casas) => (v === null || v === undefined || v === "" ? "" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: casas, useGrouping: false }));

function atualizarVolume() {
    const [c, l, a] = Object.keys(MEDIDAS).map((campo) => lerNumero($("#" + campo).val()));
    const ok = [c, l, a].every((v) => Number.isFinite(v) && v > 0);
    $("#volume").text(ok ? `${(c * l * a / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 3 })} litros` : "—");
}

function lerDados() {
    const tara = lerNumero($("#tara").val());
    return {
        empresa_id: $("#empresa_id").val(),
        codigo: $("#codigo").val().trim(),
        nome: $("#nome").val().trim(),
        comprimento: lerNumero($("#comprimento").val()),
        largura: lerNumero($("#largura").val()),
        altura: lerNumero($("#altura").val()),
        tara: Number.isNaN(tara) ? $("#tara").val() : tara,
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    if (!d.empresa_id) pendentes.push({ campo: "#empresa_id", texto: "Empresa" });
    if (!d.nome) pendentes.push({ campo: "#nome", texto: "Nome / modelo" });
    for (const [campo, rotulo] of Object.entries(MEDIDAS)) {
        if (d[campo] === null) pendentes.push({ campo: "#" + campo, texto: `${rotulo} (cm)` });
        else if (!Number.isFinite(d[campo]) || d[campo] <= 0) pendentes.push({ campo: "#" + campo, texto: `${rotulo}: informe um número maior que zero` });
    }
    if (typeof d.tara === "string") pendentes.push({ campo: "#tara", texto: "Peso da caixa vazia: informe um número (kg)" });
    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${p.texto}</li>`).join("")}</ul>` })
        .then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    const dados = lerDados();
    if (!validar(dados)) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/caixa_padrao/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/caixa_padrao/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a caixa");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Caixa atualizada." : "Caixa cadastrada.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const c = await api_get_id("/caixa_padrao/", $("#id").val());
    if (!c || typeof c !== "object" || !c.nome) {
        Swal.fire({ icon: "error", title: "Caixa não encontrada", text: "Ela pode ter sido excluída ou ser de uma empresa não liberada para você." }).then(voltar);
        return;
    }
    if (!$(`#empresa_id option[value="${c.empresa_id}"]`).length) $("#empresa_id").append(new Option(c.empresa_nome, c.empresa_id));
    $("#empresa_id").val(String(c.empresa_id));
    $("#codigo").val(c.codigo || "");
    $("#nome").val(c.nome || "");
    Object.keys(MEDIDAS).forEach((campo) => $("#" + campo).val(mostrarNumero(c[campo], 2)));
    $("#tara").val(mostrarNumero(c.tara, 3));
    $("#ativo").prop("checked", c.ativo !== "N");
    atualizarVolume();
}

export function iniciarFormulario(modo) {
    $(async function () {
        const empresas = await carregarEmpresas();
        $("#empresa_id").empty().append(new Option("Selecione", ""));
        empresas.forEach((e) => $("#empresa_id").append(new Option(e.nome, e.codigo)));
        if (modo === "create" && empresas.length === 1) $("#empresa_id").val(empresas[0].codigo);

        if (modo !== "create") {
            await carregar();
            iniciarHistorico({ tabela: "caixa_padrao", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-caixa-padrao, #ativo").on("input change", () => (alterado = true));
        $(".medida").on("input", atualizarVolume);
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-caixa-padrao").on("keydown", "input", (e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            salvar(modo);
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $(modo === "create" && !$("#empresa_id").val() ? "#empresa_id" : "#nome").trigger("focus");
    });
}
