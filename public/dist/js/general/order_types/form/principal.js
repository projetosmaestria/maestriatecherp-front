import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_post } from "../../../helpers/api/post.js";
import { api_put } from "../../../helpers/api/put.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

const SIM_NAO = ["vendas", "compras", "obrigatorio_anexo_pedido", "site"];
let alterado = false;

function urlBase() {
    return window.base_url || "";
}

function preencher(t) {
    $("#descricao").val(t.tipo || t.descricao || "");
    $("#dias_parcela_faturamento").val(t.dias_parcela_faturamento === null || t.dias_parcela_faturamento === undefined ? "" : t.dias_parcela_faturamento);
    $("#codigo_externo").val(t.codigo_externo || "");
    $("#ativo").prop("checked", Number(t.ativo) === 1);
    SIM_NAO.forEach((campo) => $("#" + campo).prop("checked", t[campo] === "S"));
    // Abre "Integração com o site" quando houver dado preenchido lá
    if (t.site === "S" || t.codigo_externo) $("#secao_integracao").addClass("show");
}

function coletar() {
    const dados = {
        descricao: $("#descricao").val().trim().toUpperCase(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        dias_parcela_faturamento: $("#dias_parcela_faturamento").val() === "" ? "" : parseInt($("#dias_parcela_faturamento").val(), 10),
        codigo_externo: $("#codigo_externo").val().trim(),
    };
    SIM_NAO.forEach((campo) => (dados[campo] = $("#" + campo).is(":checked") ? "S" : "N"));
    return dados;
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    $("#alerta_uso").addClass("d-none");

    if (!$("#descricao").val().trim()) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    if (!$(".campo-uso:checked").length) {
        pendentes.push({ campo: "#vendas", texto: "Aplicar em vendas, compras ou ambos" });
        $("#alerta_uso").removeClass("d-none");
    }
    const dias = $("#dias_parcela_faturamento").val();
    if (dias !== "" && !/^\d{1,3}$/.test(dias)) pendentes.push({ campo: "#dias_parcela_faturamento", texto: "Dias para a parcela no faturamento (número de 0 a 999)" });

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
    let resposta = null;

    try {
        resposta = modo === "edit"
            ? await api_put("/tipo_pedido/", $("#id").val(), JSON.stringify(dados))
            : await api_post("/tipo_pedido/", JSON.stringify(dados));
    } catch (e) {
        resposta = e && e.status ? e : null;
    }

    const restaurarBotao = () => $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (resposta === "HTTP error: 403" || (resposta instanceof Error && resposta.status === 403)) {
        restaurarBotao();
        Swal.fire({ icon: "error", title: "Sem permissão", text: `Seu usuário não tem a permissão ${modo === "edit" ? "Alterar (432.03)" : "Novo (432.02)"} em Tipos de Pedidos.` });
        return;
    }

    // 422: descrição repetida ou dado inválido (a mensagem vem da API no cadastro)
    if (resposta === "HTTP error: 422" || resposta instanceof Error) {
        restaurarBotao();
        Swal.fire({
            icon: "warning",
            title: "Não foi possível salvar",
            text: resposta instanceof Error ? resposta.message : "Já existe um tipo de pedido com esta descrição, ou há dados inválidos.",
        });
        return;
    }

    if (!resposta || typeof resposta !== "object") {
        restaurarBotao();
        Swal.fire({
            icon: "error",
            title: "Não foi possível salvar o tipo de pedido",
            text: "Os dados continuam na tela. Verifique a conexão e tente novamente.",
        });
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Tipo de pedido atualizado." : "Tipo de pedido cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/order_types"), 600);
}

async function carregar() {
    const t = await api_get_id("/tipo_pedido/", $("#id").val());
    if (!t || typeof t !== "object" || !t.codigo) {
        Swal.fire({ icon: "error", title: "Tipo de pedido não encontrado" }).then(() => (location.href = urlBase() + "/general/order_types"));
        return;
    }
    preencher(t);
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "tipos_pedidos", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-tipo, #ativo").on("input change", () => (alterado = true));
        $(".campo-uso").on("change", () => {
            if ($(".campo-uso:checked").length) $("#alerta_uso").addClass("d-none");
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-tipo").on("keydown", "input", (e) => {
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
        if (modo === "create") {
            $("#vendas").prop("checked", true);
            $("#descricao").trigger("focus");
        }
    });
}
