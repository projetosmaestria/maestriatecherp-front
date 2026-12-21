import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarCliente, textoCliente, documento } from "../../../helpers/buscas/cliente.js";
import { buscarVenda, textoVenda } from "../../../helpers/buscas/venda.js";
import { escapar, seloOrigem, seloCaracteristica } from "../utils/listagem.js";
import { recalcularSaldo } from "../utils/acoes.js";

/*
 * Lançamento de crédito de cliente (criar, editar, visualizar), como o TCad_CreditoCliente do desktop: no novo,
 * cliente, tipo, valor, característica e histórico, com a data de hoje; depois de gravado, só o histórico e a
 * característica mudam. O saldo do cliente é acertado pela API junto com o lançamento. "Recebimento antecipado de
 * pedido" liga o crédito a um pedido de venda do cliente (nota de débito da Reforma Tributária, chamado 52508).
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

/** Saldo do cliente escolhido (gravado, liberado e a diferença com os lançamentos). */
async function mostrarSaldo(cliente) {
    if (!cliente) return $("#card_saldo").addClass("d-none");
    const r = await api_requisicao("GET", `/credito_cliente/cliente/${cliente}`);
    if (!r.ok) return $("#card_saldo").addClass("d-none");
    const c = r.dados;
    const diferenca = Math.abs(Number(c.diferenca) || 0) >= 0.005;
    $("#card_saldo").removeClass("d-none");
    $("#saldo_cliente").html(`
        <div class="row">
            <div class="col-6 col-md-3 mb-2"><div class="grid-subtitulo">Saldo de crédito</div><div class="grid-titulo ${c.saldo < 0 ? "text-danger" : ""}">${moeda(c.saldo)}</div></div>
            <div class="col-6 col-md-3 mb-2"><div class="grid-subtitulo">Crédito liberado</div><div class="grid-titulo">${moeda(c.liberado)}</div></div>
            <div class="col-6 col-md-3 mb-2"><div class="grid-subtitulo">Lançamentos</div><div class="grid-titulo">${Number(c.lancamentos).toLocaleString("pt-BR")}</div></div>
            <div class="col-6 col-md-3 mb-2"><div class="grid-subtitulo">CPF/CNPJ</div><div>${escapar(documento(c.documento)) || "—"}</div></div>
        </div>
        ${diferenca ? `<div class="alert alert-warning d-flex flex-wrap align-items-center justify-content-between mb-2" style="gap:.5rem">
            <span>O saldo gravado difere da soma dos lançamentos (${moeda(c.saldo_lancamentos)}) em ${moeda(c.diferenca)}.</span>
            <button type="button" class="btn btn-sm btn-outline-primary" id="btnRecalcular"><i class="fas fa-calculator mr-1"></i>Recalcular saldo</button>
        </div>` : ""}
        <p class="ajuda mb-2"><a href="${base()}/general/clients/view/${escapar(c.codigo)}">Abrir o cadastro do cliente</a> · <a href="#" id="linkExtrato">Ver o extrato de créditos dele</a></p>`);
}

function escolherCliente(c) {
    if (String(c ? c.codigo : "") !== String($("#cliente").val())) escolherPedido(null);
    $("#cliente").val(c ? c.codigo : "");
    $("#cliente_texto").val(c ? textoCliente(c) : "").removeClass("is-invalid");
    alterado = true;
    mostrarSaldo(c ? c.codigo : "");
}

function escolherPedido(p) {
    $("#pedido").val(p ? p.codigo : "");
    $("#pedido_texto").val(p ? textoVenda(p, "pedidos") : "").removeClass("is-invalid");
    alterado = true;
}
const antecipacao = () => $("#antecipacao_pedido").is(":checked");

function coletar(modo) {
    const dados = { historico: String($("#historico").val() || "").trim(), caracteristica: $("#caracteristica").val() };
    if (modo === "create") {
        dados.cliente = $("#cliente").val();
        dados.tipo = $("#tipo").val();
        dados.valor = numeroDigitado($("#valor").val());
        if (antecipacao()) {
            dados.antecipacao_pedido = "S";
            dados.orcamento = Number($("#pedido").val()) || 0;
        }
    }
    return dados;
}

function validar(modo) {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const d = coletar(modo);
    if (modo === "create") {
        if (!d.cliente) pendentes.push({ campo: "#cliente_texto", texto: "Cliente" });
        if (!(d.valor > 0)) pendentes.push({ campo: "#valor", texto: "Valor (maior que zero)" });
        else if (d.valor > 99999999.99) pendentes.push({ campo: "#valor", texto: "Valor (até 99.999.999,99)" });
        if (d.antecipacao_pedido === "S" && !d.orcamento) pendentes.push({ campo: "#pedido_texto", texto: "Pedido de venda da antecipação" });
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
        const r = await api_requisicao("GET", `/credito_cliente/cliente/${dados.cliente}`);
        if (r.ok && dados.valor > r.dados.saldo + 0.005) {
            const ok = await Swal.fire({
                icon: "question", title: "Saldo ficará negativo",
                html: `O cliente tem ${moeda(r.dados.saldo)} de crédito. Com este débito de ${moeda(dados.valor)} o saldo fica em <b>${moeda(r.dados.saldo - dados.valor)}</b>. Lançar mesmo assim?`,
                showCancelButton: true, confirmButtonText: "Lançar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
            });
            if (!ok.isConfirmed) return;
        }
    }
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/credito_cliente/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/credito_cliente/", dados);
    $botao.prop("disabled", false).html(`<i class="fas fa-save mr-1"></i> ${modo === "edit" ? "Salvar" : "Lançar"}`);
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível gravar o lançamento");
        return;
    }
    alterado = false;
    const id = resultado.dados.codigo;
    const nd = resultado.dados.nota_debito;
    if (nd && nd.id) {
        // Antecipação com a nota de débito exigida: avisa o prazo e oferece abrir a tela das notas de débito
        const x = await Swal.fire({
            icon: "success", title: `Lançamento ${id} gravado`,
            html: `Saldo do cliente: <b>${moeda(resultado.dados.saldo_atual)}</b>.<div class="alert alert-warning small text-left mt-3 mb-0"><i class="fas fa-file-invoice-dollar mr-1"></i>Recebimento antecipado do pedido ${escapar(resultado.dados.pedido)}: emita a <b>nota de débito</b> até <b>${dataBr(nd.prazo)}</b> (dispensada se o pedido for faturado em até 5 dias).</div>`,
            showDenyButton: true, confirmButtonText: "Ver o lançamento", denyButtonText: "Abrir notas de débito", confirmButtonColor: "#1e1d3f", denyButtonColor: "#6c757d",
        });
        location.href = x.isDenied ? `${base()}/sales/nota_debito_antecipacao?id=${encodeURIComponent(nd.id)}` : `${base()}/financial/client_credits/view/${id}`;
        return;
    }
    toastr["success"](modo === "edit" ? "Lançamento atualizado." : `Lançamento ${id} gravado. Saldo do cliente: ${moeda(resultado.dados.saldo_atual)}.`, "Sucesso");
    setTimeout(() => (location.href = `${base()}/financial/client_credits/view/${id}`), 700);
}

function origemHtml(d) {
    if (d.nota) {
        const n = d.nota;
        return `${seloOrigem("nota")} <span class="ml-1">Gerado pela nota ${escapar(n.numero || n.codigo)}${n.serie ? ` série ${escapar(n.serie)}` : ""}${n.emissao ? `, emitida em ${dataBr(n.emissao)}` : ""}${n.existe ? "" : " (a nota não existe mais)"}.</span>`;
    }
    if (d.baixas && d.baixas.length) {
        return `${seloOrigem("baixa")} <span class="ml-1">${d.tipo === "D" ? "Usado" : "Gerado"} na baixa de:</span>
            <ul class="mb-0 mt-1 pl-3">${d.baixas.map((x) => `<li><a href="${base()}/financial/receipts/view/${escapar(x.titulo)}">${escapar(x.documento || `Conta a receber ${x.titulo}`)}</a>${x.data_pagamento ? ` · pago em ${dataBr(x.data_pagamento)}` : ""} · baixa ${escapar(x.cod_baixa)}</li>`).join("")}</ul>`;
    }
    return `${seloOrigem("manual")} <span class="ml-1">Lançamento manual, feito na tela Créditos de clientes.</span>`;
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/credito_cliente/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Lançamento não encontrado." }, "Lançamento não disponível");
        location.href = `${base()}/financial/client_credits`;
        return false;
    }
    const d = registro = resultado.dados;
    const c = d.cliente_dados || { codigo: d.cliente };
    $("#cliente").val(d.cliente);
    $("#cliente_texto").val(textoCliente({ codigo: d.cliente, nome: c.nome, apelido: c.apelido }));
    $("#data").val(dataBr(d.data));
    $("#valor").val(valorTexto(d.valor));
    $("#tipo").val(d.tipo);
    $("#caracteristica").val(d.caracteristica || "N");
    $("#historico").val(d.historico || "");
    contarHistorico();
    $("#selos_lancamento").html(`<span class="badge badge-${d.tipo === "D" ? "danger" : "success"} mr-1">${d.tipo === "D" ? "Débito" : "Crédito"}</span>${seloCaracteristica(d.caracteristica)}`);
    $("#origem").html(origemHtml(d) + (d.pode_excluir ? "" : `<p class="text-muted small mt-2 mb-0"><i class="fas fa-lock mr-1"></i>Este lançamento não pode ser excluído aqui: ${escapar(d.motivo_bloqueio)}.</p>`));
    if (d.pode_excluir) $("#btn_excluir").removeClass("d-none");
    if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));
    mostrarSaldo(d.cliente);
    return true;
}

async function excluir() {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir lançamento",
        html: `Excluir o lançamento ${escapar(registro.codigo)} (${registro.tipo === "D" ? "débito" : "crédito"} de ${moeda(registro.valor)})? O saldo de crédito do cliente é ajustado pelo valor dele.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/credito_cliente/${registro.codigo}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível excluir");
    toastr["success"](r.mensagem || "Lançamento excluído.", "Sucesso");
    setTimeout(() => (location.href = `${base()}/financial/client_credits`), 600);
}

export function iniciarFormulario(modo) {
    $(async function () {
        // Extrato do cliente: abre a listagem filtrada por ele, com todas as datas
        $("#saldo_cliente").on("click", "#linkExtrato", (e) => {
            e.preventDefault();
            try {
                sessionStorage.setItem("creditos_clientes_filtros", JSON.stringify({ cliente: $("#cliente").val(), cliente_texto: $("#cliente_texto").val(), data_inicial: "", data_final: "" }));
                sessionStorage.removeItem("creditos_clientes_filtro_avancado");
            } catch (erro) { /* armazenamento indisponível */ }
            location.href = `${base()}/financial/client_credits`;
        });
        $("#saldo_cliente").on("click", "#btnRecalcular", async () => {
            if (await recalcularSaldo($("#cliente").val())) mostrarSaldo($("#cliente").val());
        });

        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "cred_clie", registroId: $("#id").val() });
        }
        if (modo === "view") {
            $("#btn_excluir").on("click", excluir);
            return;
        }

        if (modo === "create") {
            $("#data").val(new Date().toLocaleDateString("pt-BR"));
            const buscar = () => buscarCliente({ titulo: "Cliente do lançamento", aoSelecionar: escolherCliente, aoLimpar: () => escolherCliente(null), temValor: () => !!$("#cliente").val() });
            $("#btnBuscarCliente, #cliente_texto").on("click", buscar);
            // Cliente já escolhido (Novo a partir de um cliente) ou o cliente padrão da empresa, como o desktop
            const inicial = $("#cliente").val();
            const r = await api_requisicao("GET", `/credito_cliente/cliente/${inicial || 0}`);
            const c = r.ok ? (inicial ? r.dados : r.dados.cliente_padrao) : null;
            if (c) { $("#cliente").val(c.codigo); $("#cliente_texto").val(textoCliente(c)); mostrarSaldo(c.codigo); }
            $("#valor").on("blur", function () { if ($(this).val().trim()) $(this).val(valorTexto(numeroDigitado($(this).val()))); });
            // Recebimento antecipado de pedido: sempre crédito e com o pedido do cliente (aprovado e com saldo a faturar)
            $("#antecipacao_pedido").on("change", () => {
                const marcado = antecipacao();
                $("#grupo_pedido").toggleClass("d-none", !marcado);
                if (marcado) $("#tipo").val("C").trigger("change");
                $("#tipo").prop("disabled", marcado);
                if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));
            });
            const buscarPedido = () => {
                if (!$("#cliente").val()) {
                    Swal.fire({ icon: "info", title: "Escolha o cliente", text: "Escolha primeiro o cliente: a busca mostra os pedidos dele." });
                    return;
                }
                buscarVenda({
                    tela: "pedidos", titulo: "Pedido da antecipação", params: { cliente: $("#cliente").val(), situacao: "AI,AP,FP" },
                    aoSelecionar: escolherPedido, aoLimpar: () => escolherPedido(null), temValor: () => !!$("#pedido").val(),
                });
            };
            $("#btnBuscarPedido, #pedido_texto").on("click", buscarPedido);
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
        if (modo === "create") $($("#cliente").val() ? "#valor" : "#btnBuscarCliente").trigger("focus");
        else $("#historico").trigger("focus");
    });
}
