import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaFornecedor, nomeFornecedor } from "../../helpers/buscas/fornecedor.js";
import { configBuscaPlanoFinanceiro, configBuscaCentroCusto, textoPlanoFinanceiro, textoCentroCusto } from "../../helpers/buscas/financeiro.js";

/*
 * Financeiro > Movimentação > Financiamentos e empréstimos (Emprestimo.pas do SAX desktop, permissão 124.01).
 * 1) Plano financeiro, valores (crédito, % juros, valor dos juros, valor a pagar) e conta destino;
 * 2) Empresa, fornecedor, tipo de pagamento, competência e histórico;
 * 3) Parcelas editáveis com redistribuição automática de valores e cálculo de prazo médio.
 * A API (/emprestimo) valida tudo de novo e grava em transação única com log de auditoria.
 */

const urlBase = () => window.base_url || "";
const TIPOS_CONTA = { B: "Bancária", C: "Caixa", F: "Financeiro", T: "Transição" };
const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

const estado = {
    parcelas: [],
    tipos: [],
    alterado: false,
};

// ---------- formatação ----------

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const r6 = (v) => Math.round((Number(v) || 0) * 1000000) / 1000000;
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const valorTexto = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    return parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}

const dataIso = (d) => {
    const t = String(d || "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(t) && t > "1900-01-01" ? t : "";
};
const dataBr = (d) => (dataIso(d) ? dataIso(d).split("-").reverse().join("/") : "");
const diaSemana = (iso) => (dataIso(iso) ? new Date(`${iso}T12:00:00`).getDay() : -1);
const fimDeSemana = (iso) => [0, 6].includes(diaSemana(iso));

function hoje() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function competenciaAtual() {
    const d = new Date();
    return `${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

function somarDias(iso, dias) {
    const base = dataIso(iso) || hoje();
    const d = new Date(`${base}T12:00:00`);
    d.setDate(d.getDate() + (parseInt(dias, 10) || 0));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function documentoParcela(base, num, total) {
    const limpo = String(base || "").trim();
    const sufixo = `-${String(num).padStart(2, "0")}/${String(total).padStart(2, "0")}`;
    if (!limpo) return sufixo.slice(1);
    return `${limpo.slice(0, Math.max(1, 30 - sufixo.length))}${sufixo}`;
}

// ---------- campos de busca ----------

function campoBusca(id, { valor, texto }) {
    const $t = $(`#${id}-texto`);
    $(`#${id}_id`).val(valor ?? "");
    $t.text(texto || $t.data("vazio") || "").toggleClass("text-muted", !texto).removeClass("is-invalid");
    $(`#${id}-limpar`).toggleClass("d-none", !valor);
}

const valorCampo = (id) => parseInt($(`#${id}_id`).val(), 10) || 0;

function configCampo(id, formatar) {
    return {
        aoSelecionar: (r) => {
            campoBusca(id, formatar(r));
            estado.alterado = true;
        },
        aoLimpar: () => {
            campoBusca(id, { valor: "", texto: "" });
            estado.alterado = true;
        },
        temValor: () => !!$(`#${id}_id`).val(),
    };
}

const buscaPlanoOperacional = (titulo) => ({
    ...configBuscaPlanoFinanceiro({ titulo }),
    params: { ativo: "S", tipo: "O" },
});

const buscaContaDestino = () => ({
    titulo: "Conta destino (conta movimento)",
    endpoint: "/contas_movimento/",
    params: { ativa: "S", tipo_conta__nin: "C" },
    placeholder: "Descrição, banco, agência ou conta",
    ordem: { campo: "nome", ordem: "asc" },
    item: (r) => {
        const detalhes = [];
        if (r.banco) detalhes.push({ icone: "fa-university", texto: `Banco ${r.banco}` });
        if (r.agencia || r.conta) detalhes.push({ icone: "fa-hashtag", texto: `Ag. ${r.agencia || "-"} · Cc. ${r.conta || "-"}` });
        return {
            codigo: r.codigo,
            titulo: r.nome,
            subtitulo: `Cód. ${r.codigo}${r.filial ? ` · Empresa ${r.filial}` : ""}`,
            detalhes,
            selo: TIPOS_CONTA[r.tipo_conta] ? { texto: TIPOS_CONTA[r.tipo_conta], cor: "info" } : null,
        };
    },
});

const BUSCAS = {
    plano_financeiro: () => abrirBusca({
        ...buscaPlanoOperacional("Plano financeiro (empréstimo/pagamento)"),
        ...configCampo("plano_financeiro", (r) => ({ valor: r.codigo, texto: textoPlanoFinanceiro(r) })),
    }),
    centro_custo: () => abrirBusca({
        ...configBuscaCentroCusto({ titulo: "Centro de custo" }),
        ...configCampo("centro_custo", (r) => ({ valor: r.codigo, texto: textoCentroCusto(r) })),
    }),
    conta_destino: () => abrirBusca({
        ...buscaContaDestino(),
        ...configCampo("conta_destino", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.nome}` })),
    }),
    plano_juros: () => abrirBusca({
        ...buscaPlanoOperacional("Plano financeiro (juros)"),
        ...configCampo("plano_juros", (r) => ({ valor: r.codigo, texto: textoPlanoFinanceiro(r) })),
    }),
    centro_custo_juros: () => abrirBusca({
        ...configBuscaCentroCusto({ titulo: "Centro de custo (juros)" }),
        ...configCampo("centro_custo_juros", (r) => ({ valor: r.codigo, texto: textoCentroCusto(r) })),
    }),
    fornecedor: () => abrirBusca({
        ...configBuscaFornecedor({ titulo: "Fornecedor" }),
        ...configCampo("fornecedor", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${nomeFornecedor(r)}` })),
    }),
};

function ligarBuscas() {
    Object.entries(BUSCAS).forEach(([id, abrir]) => {
        $(`#${id}-buscar`).on("click", abrir);
        $(`#${id}-texto`).on("click keydown", (e) => {
            if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            abrir();
        });
        $(`#${id}-limpar`).on("click", () => {
            campoBusca(id, { valor: "", texto: "" });
            estado.alterado = true;
        });
        campoBusca(id, { valor: "", texto: "" });
    });
}

// ---------- listas (empresas e tipos de pagamento) ----------

async function carregarListas() {
    const [e, t] = await Promise.all([
        api_requisicao("GET", "/empresa/?situacao=A&limit=100&offset=0"),
        api_requisicao("GET", `/tipo_recebimento/?ativo=S&limit=300&offset=0&ordem=${encodeURIComponent(JSON.stringify([{ campo: "nome", ordem: "asc" }]))}`),
    ]);
    const empresas = e.ok && Array.isArray(e.dados && e.dados.data) ? e.dados.data : [];
    estado.tipos = t.ok && Array.isArray(t.dados && t.dados.data) ? t.dados.data : [];

    const opcoes = empresas.map((x) => `<option value="${escapar(x.codigo)}">${escapar(`${x.codigo} - ${x.nome_fantasia || x.razao_social}`)}</option>`).join("");
    $("#filial").html(`<option value="">Selecione</option>${opcoes}`);
    if (empresas.length === 1) $("#filial").val(empresas[0].codigo);
    preencherTiposDaEmpresa();
}

function preencherTiposDaEmpresa() {
    const filial = String($("#filial").val() || "");
    const atual = String($("#tipo_pagamento").val() || "");
    const lista = estado.tipos.filter((x) => !filial || !x.filial || String(x.filial) === filial || String(x.codigo) === atual);
    $("#tipo_pagamento")
        .html(`<option value="">Selecione</option>${lista.map((x) => `<option value="${escapar(x.codigo)}">${escapar(x.nome)}</option>`).join("")}`)
        .val(atual);
}

// ---------- cálculo bidirecional de valores ----------

function lerValores() {
    return {
        credito: Math.max(0, r2(numeroDigitado($("#valor_credito").val()))),
        taxa: Math.max(0, r6(numeroDigitado($("#taxa_juros").val()))),
        juros: Math.max(0, r2(numeroDigitado($("#valor_juros").val()))),
        pagar: Math.max(0, r2(numeroDigitado($("#valor_pagar").val()))),
    };
}

function recalcularValores(origem) {
    let { credito, taxa, juros, pagar } = lerValores();
    if (origem === "credito" || origem === "taxa") {
        juros = r2(credito * (taxa / 100));
        pagar = r2(credito + juros);
        $("#valor_juros").val(valorTexto(juros));
        $("#valor_pagar").val(valorTexto(pagar));
    } else if (origem === "juros") {
        taxa = credito > 0 ? r6((juros / credito) * 100) : 0;
        pagar = r2(credito + juros);
        $("#taxa_juros").val(valorTexto(taxa));
        $("#valor_pagar").val(valorTexto(pagar));
    } else if (origem === "pagar") {
        if (pagar < credito) pagar = credito;
        juros = r2(pagar - credito);
        taxa = credito > 0 ? r6((juros / credito) * 100) : 0;
        $("#valor_juros").val(valorTexto(juros));
        $("#taxa_juros").val(valorTexto(taxa));
        $("#valor_pagar").val(valorTexto(pagar));
    }
    gerarParcelasLocais();
}

// ---------- parcelas ----------

function gerarParcelasLocais() {
    const total = Math.max(0, r2(numeroDigitado($("#valor_pagar").val())));
    const q = Math.min(Math.max(1, parseInt($("#qtd_parcelas").val(), 10) || 1), 360);
    const primeira = Math.max(0, parseInt($("#dias_primeira").val(), 10) || 0);
    const intervalo = Math.max(0, parseInt($("#intervalo_parcelas").val(), 10) || 0);
    const baseData = dataIso($("#data_lancamento").val()) || hoje();
    const docBase = $("#documento").val().trim();
    const parte = r2(total / q);
    const primeiraData = somarDias(baseData, primeira);

    const lista = [];
    let soma = 0;
    for (let i = 1; i <= q; i++) {
        const valor = i < q ? parte : r2(total - soma);
        soma = r2(soma + valor);
        lista.push({
            parcela: i,
            documento: documentoParcela(docBase, i, q),
            valor,
            vencimento: somarDias(primeiraData, intervalo * (i - 1)),
        });
    }
    estado.parcelas = lista;
    desenharParcelas();
}

function atualizarDocumentosParcelas() {
    const docBase = $("#documento").val().trim();
    const q = estado.parcelas.length;
    estado.parcelas.forEach((p, idx) => {
        p.documento = documentoParcela(docBase, p.parcela, q);
        $(`#grid_parcelas tr[data-i="${idx}"] .p-documento`).val(p.documento);
    });
}

function desenharParcelas() {
    $("#grid_parcelas tbody").html(estado.parcelas.map((p, i) => `
        <tr data-i="${i}">
            <td class="grid-numero">${String(p.parcela).padStart(2, "0")}</td>
            <td><input type="text" class="form-control form-control-sm p-documento" maxlength="30" value="${escapar(p.documento)}" aria-label="Documento da parcela ${p.parcela}"></td>
            <td><input type="text" class="form-control form-control-sm text-right p-valor" inputmode="decimal" value="${valorTexto(p.valor)}" aria-label="Valor da parcela ${p.parcela}"></td>
            <td><input type="date" class="form-control form-control-sm p-vencimento" value="${escapar(p.vencimento)}" aria-label="Vencimento da parcela ${p.parcela}"></td>
            <td class="text-nowrap p-dia ${fimDeSemana(p.vencimento) ? "text-danger font-weight-bold" : ""}">${diaSemana(p.vencimento) >= 0 ? DIAS[diaSemana(p.vencimento)] : ""}</td>
        </tr>`).join(""));
    resumoParcelas();
}

function resumoParcelas() {
    const soma = r2(estado.parcelas.reduce((s, p) => s + (Number(p.valor) || 0), 0));
    const pagar = Math.max(0, r2(numeroDigitado($("#valor_pagar").val())));
    const diferenca = r2(pagar - soma);
    const dia0 = dataIso($("#data_lancamento").val()) || hoje();
    const prazo = estado.parcelas.length
        ? estado.parcelas.reduce((s, p) => s + (dataIso(p.vencimento) ? (new Date(`${p.vencimento}T12:00:00`) - new Date(`${dia0}T12:00:00`)) / 86400000 : 0), 0) / estado.parcelas.length
        : 0;

    $("#prazo_medio").text(`${prazo.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} dia(s)`);
    $("#soma_parcelas").text(moeda(soma)).toggleClass("text-danger", Math.abs(diferenca) > 0.009);
    $("#info_parcelas").html(Math.abs(diferenca) > 0.009 ? `<span class="text-danger">Diferença de ${moeda(diferenca)} para o valor a pagar</span>` : '<span class="text-success">Soma igual ao valor a pagar</span>');
}

// Valor editado: redistribui o saldo restante nas parcelas seguintes (Grid1CellValidate do Emprestimo.pas)
function redistribuir(i, valor) {
    const total = Math.max(0, r2(numeroDigitado($("#valor_pagar").val())));
    const n = estado.parcelas.length;
    const antes = r2(estado.parcelas.slice(0, i).reduce((s, p) => s + p.valor, 0));
    let atual = r2(Math.max(0, valor));
    if (i === n - 1) atual = r2(total - antes);
    else if (antes + atual > total) atual = r2(total - antes);
    estado.parcelas[i].valor = atual;
    const resto = r2(total - antes - atual);
    const seguintes = n - i - 1;
    if (seguintes > 0) {
        const parte = r2(resto / seguintes);
        let soma = 0;
        for (let k = i + 1; k < n; k++) {
            estado.parcelas[k].valor = k < n - 1 ? parte : r2(resto - soma);
            soma = r2(soma + estado.parcelas[k].valor);
        }
    }
    desenharParcelas();
}

// ---------- validação e efetivação ----------

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const pendente = (seletor, texto) => {
        pendentes.push({ seletor, texto });
        if (seletor) $(seletor).addClass("is-invalid");
    };

    const { credito, pagar } = lerValores();
    if (!valorCampo("plano_financeiro")) pendente("#plano_financeiro-texto", "Plano financeiro (empréstimo/pagamento).");
    if (!$("#documento").val().trim()) pendente("#documento", "Documento.");
    if (!dataIso($("#data_lancamento").val())) pendente("#data_lancamento", "Data do lançamento.");
    if (!(credito > 0)) pendente("#valor_credito", "Valor do crédito (maior que zero).");
    if (!(pagar > 0)) pendente("#valor_pagar", "Valor a pagar (maior que zero).");
    else if (pagar < credito) pendente("#valor_pagar", "O valor a pagar não pode ser menor que o valor do crédito.");
    if (!valorCampo("conta_destino")) pendente("#conta_destino-texto", "Conta destino (conta movimento).");
    if (!valorCampo("plano_juros")) pendente("#plano_juros-texto", "Plano financeiro (juros).");
    if (!$("#filial").val()) pendente("#filial", "Empresa.");
    if (!valorCampo("fornecedor")) pendente("#fornecedor-texto", "Fornecedor.");
    if (!$("#tipo_pagamento").val()) pendente("#tipo_pagamento", "Tipo de pagamento.");
    if (!/^(0[1-9]|1[0-2])\/\d{4}$/.test($("#competencia").val().trim())) pendente("#competencia", "Competência (MM/AAAA).");

    if (!estado.parcelas.length) pendente("#qtd_parcelas", "Informe ao menos uma parcela.");
    estado.parcelas.forEach((p, idx) => {
        const $tr = $(`#grid_parcelas tr[data-i="${idx}"]`);
        if (!String(p.documento || "").trim()) pendente($tr.find(".p-documento"), `Parcela ${p.parcela}: documento.`);
        if (!(p.valor > 0)) pendente($tr.find(".p-valor"), `Parcela ${p.parcela}: valor maior que zero.`);
        if (!dataIso(p.vencimento)) pendente($tr.find(".p-vencimento"), `Parcela ${p.parcela}: vencimento.`);
    });
    const soma = r2(estado.parcelas.reduce((s, p) => s + p.valor, 0));
    if (estado.parcelas.length && pagar > 0 && Math.abs(soma - pagar) > 0.009) {
        pendente("#soma_parcelas", `A soma das parcelas (${moeda(soma)}) precisa fechar com o valor a pagar (${moeda(pagar)}).`);
    }

    if (!pendentes.length) return true;
    Swal.fire({
        icon: "warning",
        title: "Revise os campos pendentes",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#1e1d3f",
    }).then(() => {
        const primeiro = pendentes.find((p) => p.seletor);
        if (primeiro) $(primeiro.seletor).first().trigger("focus");
    });
    return false;
}

async function efetuar() {
    if (!validar()) return;
    const { credito, juros, pagar } = lerValores();
    const contaTexto = $("#conta_destino-texto").text();
    const confirmar = await Swal.fire({
        icon: "question",
        title: "Efetuar financiamento/empréstimo?",
        html: `<p class="mb-2">Será lançado um crédito de <strong>${moeda(credito)}</strong> na conta <strong>${escapar(contaTexto)}</strong>${juros > 0 ? ` (com <strong>${moeda(juros)}</strong> de juros)` : ""} e geradas <strong>${estado.parcelas.length} parcela(s)</strong> no contas a pagar somando <strong>${moeda(pagar)}</strong>.</p>`,
        showCancelButton: true,
        confirmButtonText: "Efetuar",
        cancelButtonText: "Voltar",
        confirmButtonColor: "#1e1d3f",
    });
    if (!confirmar.isConfirmed) return;

    const corpo = {
        plano_financeiro: valorCampo("plano_financeiro"),
        centro_custo: valorCampo("centro_custo"),
        documento: $("#documento").val().trim(),
        data_lancamento: $("#data_lancamento").val(),
        valor_credito: credito,
        valor_pagar: pagar,
        conta_destino: valorCampo("conta_destino"),
        plano_juros: valorCampo("plano_juros"),
        centro_custo_juros: valorCampo("centro_custo_juros"),
        filial: parseInt($("#filial").val(), 10) || 0,
        fornecedor: valorCampo("fornecedor"),
        tipo_pagamento: parseInt($("#tipo_pagamento").val(), 10) || 0,
        competencia: $("#competencia").val().trim(),
        historico: $("#historico").val().trim(),
        parcelas: estado.parcelas.map((p) => ({
            parcela: p.parcela,
            documento: String(p.documento || "").trim(),
            valor: p.valor,
            vencimento: p.vencimento,
        })),
    };

    const $btn = $("#btnEfetuar").prop("disabled", true);
    const r = await api_requisicao("POST", "/emprestimo", corpo);
    $btn.prop("disabled", false);

    if (!r.ok) {
        const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : null;
        if (erros && erros.length > 1) {
            return Swal.fire({
                icon: "warning",
                title: "Não foi possível efetuar",
                html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>`,
                confirmButtonColor: "#1e1d3f",
            });
        }
        return avisarErroApi(r, "Não foi possível efetuar o financiamento/empréstimo");
    }

    const d = r.dados || {};
    const parcelas = Array.isArray(d.parcelas) ? d.parcelas : [];
    estado.alterado = false;
    await Swal.fire({
        icon: "success",
        title: "Empréstimo efetuado",
        confirmButtonColor: "#1e1d3f",
        confirmButtonText: "Fechar",
        width: 640,
        html: `<p>${escapar(d.message || "Financiamento/empréstimo registrado com sucesso.")}</p>
            <table class="table table-sm text-left mb-0">
                <thead><tr><th>Título</th><th>Documento</th><th>Vencimento</th><th class="text-right">Valor</th></tr></thead>
                <tbody>${parcelas.map((p) => `<tr>
                    <td><a href="${urlBase()}/financial/payments/view/${encodeURIComponent(p.codigo)}" target="_blank" rel="noopener">${escapar(p.codigo)}</a></td>
                    <td>${escapar(p.documento)}</td>
                    <td>${dataBr(p.vencimento)}</td>
                    <td class="text-right">${moeda(p.valor)}</td>
                </tr>`).join("")}</tbody>
            </table>`,
    });
    limparFormulario(false);
}

function limparFormulario(confirmar = true) {
    if (confirmar && estado.alterado) {
        Swal.fire({
            icon: "question",
            title: "Limpar os dados da tela?",
            showCancelButton: true,
            confirmButtonText: "Limpar",
            cancelButtonText: "Cancelar",
            confirmButtonColor: "#1e1d3f",
        }).then((r) => { if (r.isConfirmed) limparFormulario(false); });
        return;
    }
    ["plano_financeiro", "centro_custo", "conta_destino", "plano_juros", "centro_custo_juros", "fornecedor"].forEach((id) => campoBusca(id, { valor: "", texto: "" }));
    $("#documento, #historico").val("");
    $("#valor_credito, #taxa_juros, #valor_juros, #valor_pagar").val("0,00");
    $("#data_lancamento").val(hoje());
    $("#competencia").val(competenciaAtual());
    $("#qtd_parcelas").val(1);
    $("#dias_primeira").val(30);
    $("#intervalo_parcelas").val(30);
    $("#tipo_pagamento").val("");
    $(".is-invalid").removeClass("is-invalid");
    estado.alterado = false;
    gerarParcelasLocais();
}

// ---------- inicialização ----------

$(function () {
    ligarBuscas();
    $("#data_lancamento").val(hoje());
    $("#competencia").val(competenciaAtual());
    carregarListas();
    gerarParcelasLocais();

    $("#tela_emprestimo").on("input change", "input, select, textarea", () => { estado.alterado = true; });
    $(window).on("beforeunload", (e) => {
        if (!estado.alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });

    $("#documento").on("input", atualizarDocumentosParcelas);
    $("#filial").on("change", preencherTiposDaEmpresa);

    $("#valor_credito").on("blur", function () { $(this).val(valorTexto(Math.max(0, numeroDigitado($(this).val())))); recalcularValores("credito"); });
    $("#taxa_juros").on("blur", function () { $(this).val(valorTexto(Math.max(0, numeroDigitado($(this).val())))); recalcularValores("taxa"); });
    $("#valor_juros").on("blur", function () { $(this).val(valorTexto(Math.max(0, numeroDigitado($(this).val())))); recalcularValores("juros"); });
    $("#valor_pagar").on("blur", function () { $(this).val(valorTexto(Math.max(0, numeroDigitado($(this).val())))); recalcularValores("pagar"); });
    $("#valor_credito, #taxa_juros, #valor_juros, #valor_pagar").on("keydown", function (e) { if (e.key === "Enter") $(this).trigger("blur"); });

    $("#competencia").on("input", function () {
        const d = $(this).val().replace(/\D/g, "").slice(0, 6);
        $(this).val(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
    });

    $("#qtd_parcelas, #dias_primeira, #intervalo_parcelas, #data_lancamento").on("input change", gerarParcelasLocais);

    const linha = (el) => estado.parcelas[Number($(el).closest("tr").data("i"))];
    $("#grid_parcelas").on("input", ".p-documento", function () { linha(this).documento = $(this).val(); });
    $("#grid_parcelas").on("change", ".p-valor", function () { redistribuir(Number($(this).closest("tr").data("i")), numeroDigitado($(this).val())); });
    $("#grid_parcelas").on("keydown", ".p-valor", function (e) { if (e.key === "Enter") { e.preventDefault(); $(this).trigger("change"); } });
    $("#grid_parcelas").on("change", ".p-vencimento", function () {
        linha(this).vencimento = $(this).val();
        desenharParcelas();
    });

    $("#btnEfetuar").on("click", efetuar);
    $("#btnLimpar").on("click", () => limparFormulario(true));
});
