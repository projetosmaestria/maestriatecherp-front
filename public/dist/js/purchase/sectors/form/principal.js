import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { carregarEmpresas } from "../utils/empresas.js";
import { escapar } from "../utils/listagem.js";

/*
 * Formulário de Compras > Cadastros > Setores de Estoque (criar, editar e visualizar).
 * As marcações vão e voltam da API em S/N (a API converte para o formato do SAX desktop).
 */

const MARCACOES = ["est_atual", "estoque_real_vendas", "considerar_necessidade_compra", "padrao_venda", "padrao_compra", "padrao_producao",
    "gerar_loteproducao", "site", "dropship", "gerar_bi"];
// Valores de um setor novo (os mesmos padrões do banco)
const PADROES = { est_atual: true, estoque_real_vendas: true, considerar_necessidade_compra: true };

let alterado = false;

function urlBase() {
    return window.base_url || "";
}

function coletar() {
    const dados = {
        nome: String($("#nome").val() ?? "").trim(),
        filial: $("#filial").val() || "",
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
    MARCACOES.forEach((campo) => (dados[campo] = $("#" + campo).is(":checked") ? "S" : "N"));
    return dados;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = [];
    if (!d.nome) pendentes.push({ campo: "#nome", texto: "Nome" });
    if (!d.filial) pendentes.push({ campo: "#filial", texto: "Empresa" });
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
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/setor/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/setor/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // 403 com o caminho da permissão; 422 com o nome repetido, a empresa inválida etc.; os dados ficam na tela
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar o setor");
        return;
    }
    alterado = false;
    const id = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Setor atualizado." : `Setor ${id} cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/purchase/sectors/view/" + id), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/setor/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Setor não encontrado." }, "Setor não disponível");
        location.href = urlBase() + "/purchase/sectors";
        return false;
    }
    const s = resultado.dados;
    $("#nome").val(s.nome ?? "");
    const filial = s.filial_codigo ?? (s.filial && typeof s.filial === "object" ? s.filial.codigo : s.filial);
    await carregarEmpresas("#filial", { vazio: "Selecione…", selecionada: filial });
    $("#ativo").prop("checked", s.ativo !== "N");
    MARCACOES.forEach((campo) => $("#" + campo).prop("checked", s[campo] === "S"));
    // Seção recolhida abre quando alguma marcação dela está ligada
    if (["gerar_loteproducao", "site", "dropship", "gerar_bi"].some((c) => s[c] === "S")) $("#secao_outras").addClass("show");
    if (["padrao_venda", "padrao_compra", "padrao_producao"].some((c) => s[c] === "S")) $("#secao_padroes").addClass("show");
    const usos = Array.isArray(s.usos) ? s.usos : [];
    $("#uso").text(usos.length ? usos.join(", ") : "Não está em uso");
    // Setor com movimentos não troca de empresa (a API também confere)
    if (usos.some((u) => /movimento\(s\) de estoque/.test(u))) {
        $("#filial").prop("disabled", true);
        $("#ajuda_filial").text("O setor já tem movimentos de estoque: a empresa não pode ser trocada.");
    }
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "setores", registroId: $("#id").val() });
        } else {
            await carregarEmpresas("#filial", { vazio: "Selecione…" });
            Object.entries(PADROES).forEach(([campo, marcado]) => $("#" + campo).prop("checked", marcado));
        }
        if (modo === "view") return;

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-cadastro").on("input change", "input, select", () => (alterado = true));
        $("#ativo").on("change", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#nome").trigger("focus");
    });
}
