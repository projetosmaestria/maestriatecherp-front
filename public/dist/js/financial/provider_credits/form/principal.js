import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { documento } from "../../../helpers/buscas/cliente.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { escapar, textoMoeda } from "../utils/listagem.js";
import { recalcularSaldo } from "../utils/acoes.js";
import { origemHtml } from "../utils/detalhe.js";

/*
 * Lançamento de crédito de fornecedor (criar, editar, visualizar), como o TCad_CreditoFornec do desktop: no novo,
 * fornecedor, tipo, valor e histórico, com a data de hoje e em reais; depois de gravado, só o histórico muda. O saldo
 * do fornecedor é acertado pela API junto com o lançamento.
 */

let alterado = false;
let registro = null;
const base = () => window.base_url || "";
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

// "1.234,56" -> 1234.56
function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    return parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}
const valorTexto = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function contarHistorico() {
    $("#historico_qtd").text(String($("#historico").val() || "").length);
}

/** Saldo do fornecedor escolhido (gravado e a diferença com os lançamentos). */
async function mostrarSaldo(fornecedor) {
    if (!fornecedor) return $("#card_saldo").addClass("d-none");
    const r = await api_requisicao("GET", `/credito_fornecedor/fornecedor/${fornecedor}`);
    if (!r.ok) return $("#card_saldo").addClass("d-none");
    const f = r.dados;
    const diferenca = Math.abs(Number(f.diferenca) || 0) >= 0.005;
    $("#card_saldo").removeClass("d-none");
    $("#saldo_fornecedor").html(`
        <div class="row">
            <div class="col-6 col-md-3 mb-2"><div class="grid-subtitulo">Saldo de crédito</div><div class="grid-titulo ${f.saldo < 0 ? "text-danger" : ""}">${moeda(f.saldo)}</div></div>
            <div class="col-6 col-md-3 mb-2"><div class="grid-subtitulo">Lançamentos</div><div class="grid-titulo">${Number(f.lancamentos).toLocaleString("pt-BR")}</div></div>
            <div class="col-6 col-md-3 mb-2"><div class="grid-subtitulo">CNPJ/CPF</div><div>${escapar(documento(f.documento)) || "—"}</div></div>
            <div class="col-6 col-md-3 mb-2"><div class="grid-subtitulo">Cidade</div><div>${escapar(f.cidade || "") || "—"}</div></div>
        </div>
        ${diferenca ? `<div class="alert alert-warning d-flex flex-wrap align-items-center justify-content-between mb-2" style="gap:.5rem">
            <span>O saldo gravado difere da soma dos lançamentos (${moeda(f.saldo_lancamentos)}) em ${moeda(f.diferenca)}.</span>
            <button type="button" class="btn btn-sm btn-outline-primary" id="btnRecalcular"><i class="fas fa-calculator mr-1"></i>Recalcular saldo</button>
        </div>` : ""}
        <p class="ajuda mb-2"><a href="${base()}/general/providers/view/${escapar(f.codigo)}">Abrir o cadastro do fornecedor</a> · <a href="#" id="linkExtrato">Ver o extrato de créditos dele</a></p>`);
}

function escolherFornecedor(f) {
    $("#fornecedor").val(f ? f.codigo : "");
    $("#fornecedor_texto").val(f ? textoFornecedor(f) : "").removeClass("is-invalid");
    alterado = true;
    mostrarSaldo(f ? f.codigo : "");
}

function coletar(modo) {
    const dados = { historico: String($("#historico").val() || "").trim() };
    if (modo === "create") {
        dados.fornecedor = $("#fornecedor").val();
        dados.tipo = $("#tipo").val();
        dados.valor = numeroDigitado($("#valor").val());
    }
    return dados;
}

function validar(modo) {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const d = coletar(modo);
    if (modo === "create") {
        if (!d.fornecedor) pendentes.push({ campo: "#fornecedor_texto", texto: "Fornecedor" });
        if (!(d.valor > 0)) pendentes.push({ campo: "#valor", texto: "Valor (maior que zero)" });
        else if (d.valor > 99999999.99) pendentes.push({ campo: "#valor", texto: "Valor (até 99.999.999,99)" });
    }
    if (d.historico.length > 255) pendentes.push({ campo: "#historico", texto: "Histórico (até 255 caracteres)" });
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
    if (!validar(modo)) return;
    const dados = coletar(modo);
    // Débito maior que o saldo deixa o saldo negativo: o desktop permite, mas confirma antes
    if (modo === "create" && dados.tipo === "D") {
        const r = await api_requisicao("GET", `/credito_fornecedor/fornecedor/${dados.fornecedor}`);
        if (r.ok && dados.valor > r.dados.saldo + 0.005) {
            const ok = await Swal.fire({
                icon: "question", title: "Saldo ficará negativo",
                html: `O fornecedor tem ${moeda(r.dados.saldo)} de crédito. Com este débito de ${moeda(dados.valor)} o saldo fica em <b>${moeda(r.dados.saldo - dados.valor)}</b>. Lançar mesmo assim?`,
                showCancelButton: true, confirmButtonText: "Lançar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
            });
            if (!ok.isConfirmed) return;
        }
    }
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/credito_fornecedor/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/credito_fornecedor/", dados);
    $botao.prop("disabled", false).html(`<i class="fas fa-save mr-1"></i> ${modo === "edit" ? "Salvar" : "Lançar"}`);
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível gravar o lançamento");
        return;
    }
    alterado = false;
    const id = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Lançamento atualizado." : `Lançamento ${id} gravado. Saldo do fornecedor: ${moeda(resultado.dados.saldo_atual)}.`, "Sucesso");
    setTimeout(() => (location.href = `${base()}/financial/provider_credits/view/${id}`), 700);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/credito_fornecedor/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Lançamento não encontrado." }, "Lançamento não disponível");
        location.href = `${base()}/financial/provider_credits`;
        return false;
    }
    const d = registro = resultado.dados;
    const f = d.fornecedor_dados || { codigo: d.fornecedor };
    $("#fornecedor").val(d.fornecedor);
    $("#fornecedor_texto").val(textoFornecedor({ codigo: d.fornecedor, nome: f.nome, fantasia: f.fantasia }));
    $("#data").val(dataBr(d.data));
    $("#valor").val(valorTexto(d.valor));
    $("#tipo").val(d.tipo);
    $("#historico").val(d.historico || "");
    if (d.moeda) {
        $("#bloco_moeda").removeClass("d-none");
        $("#moeda").val(textoMoeda(d.moeda));
    }
    contarHistorico();
    $("#selos_lancamento").html(`<span class="badge badge-${d.tipo === "D" ? "danger" : "success"}">${d.tipo === "D" ? "Débito" : "Crédito"}</span>`);
    $("#origem").html(origemHtml(d, { completo: true }) + (d.pode_excluir ? "" : `<p class="text-muted small mt-2 mb-0"><i class="fas fa-lock mr-1"></i>Este lançamento não pode ser excluído aqui: ${escapar(d.motivo_bloqueio)}.</p>`));
    if (d.pode_excluir) $("#btn_excluir").removeClass("d-none");
    if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));
    mostrarSaldo(d.fornecedor);
    return true;
}

async function excluir() {
    const deNota = registro.origem === "nota";
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir lançamento",
        html: `Excluir o lançamento ${escapar(registro.codigo)} (${registro.tipo === "D" ? "débito" : "crédito"} de ${moeda(registro.valor)})? O saldo de crédito do fornecedor é ajustado pelo valor dele.`
            + (deNota ? `<p class="small text-muted mt-2 mb-0">Este lançamento foi gerado por uma nota fiscal: a nota não muda, só o crédito do fornecedor.</p>` : ""),
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/credito_fornecedor/${registro.codigo}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível excluir");
    toastr["success"](r.mensagem || "Lançamento excluído.", "Sucesso");
    setTimeout(() => (location.href = `${base()}/financial/provider_credits`), 600);
}

export function iniciarFormulario(modo) {
    $(async function () {
        // Extrato do fornecedor: abre a listagem filtrada por ele, com todas as datas
        $("#saldo_fornecedor").on("click", "#linkExtrato", (e) => {
            e.preventDefault();
            try {
                sessionStorage.setItem("creditos_fornecedores_filtros", JSON.stringify({ fornecedor: $("#fornecedor").val(), fornecedor_texto: $("#fornecedor_texto").val(), data_inicial: "", data_final: "" }));
                sessionStorage.removeItem("creditos_fornecedores_filtro_avancado");
            } catch (erro) { /* armazenamento indisponível */ }
            location.href = `${base()}/financial/provider_credits`;
        });
        $("#saldo_fornecedor").on("click", "#btnRecalcular", async () => {
            if (await recalcularSaldo($("#fornecedor").val())) mostrarSaldo($("#fornecedor").val());
        });

        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "cred_forn", registroId: $("#id").val() });
        }
        if (modo === "view") {
            $("#btn_excluir").on("click", excluir);
            return;
        }

        if (modo === "create") {
            $("#data").val(new Date().toLocaleDateString("pt-BR"));
            const buscar = () => buscarFornecedor({ titulo: "Fornecedor do lançamento", aoSelecionar: escolherFornecedor, aoLimpar: () => escolherFornecedor(null), temValor: () => !!$("#fornecedor").val() });
            $("#btnBuscarFornecedor, #fornecedor_texto").on("click", buscar);
            // Fornecedor já escolhido (Novo a partir de um fornecedor)
            const inicial = $("#fornecedor").val();
            if (inicial) {
                const r = await api_requisicao("GET", `/credito_fornecedor/fornecedor/${inicial}`);
                if (r.ok) { $("#fornecedor_texto").val(textoFornecedor(r.dados)); mostrarSaldo(r.dados.codigo); } else $("#fornecedor").val("");
            }
            $("#valor").on("blur", function () { if ($(this).val().trim()) $(this).val(valorTexto(numeroDigitado($(this).val()))); });
        }

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") { e.preventDefault(); salvar(modo); }
        });
        $("#historico").on("input", contarHistorico);
        $("#form-cadastro").on("input change", "input, select, textarea", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        contarHistorico();
        alterado = false;
        if (modo === "create") $($("#fornecedor").val() ? "#valor" : "#btnBuscarFornecedor").trigger("focus");
        else $("#historico").trigger("focus");
    });
}
