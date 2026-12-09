import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarCliente, textoCliente, nomeCliente } from "../../../helpers/buscas/cliente.js";
import { escapar, moeda, base } from "../../../helpers/acoes_registro.js";
import { textoConta, ligarBuscas, lerCmc7, normalizarBanco, codigoCampo } from "../utils/campos.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { blocosCheque } from "../utils/detalhe.js";
import { seloSituacao } from "../utils/listagem.js";

/*
 * Cheque recebido (Novo, Alterar e Ver), como o TCad_Cheques do desktop. Novo: cliente, dados bancários (digitados ou
 * pelo leitor CMC7), valor, vencimento e emitente; com o caixa do usuário aberto o cheque entra no caixa, senão
 * escolhe a conta de origem. Alterar: o que a situação permite (campos_alteraveis da API). Ver: dados, origem e
 * destino, histórico de alterações e as ocorrências.
 */

let alterado = false;
let registro = null;
let preparo = {};
const tela = () => $(".tela").first();
const CAMPOS_TEXTO = ["banco", "agencia", "conta", "numero", "emitente"];

function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    return parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}
const valorTexto = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const hoje = () => new Date().toLocaleDateString("sv-SE");

function escolherCliente(c) {
    const anterior = $("#cliente_texto").val() ? $("#cliente_texto").data("nome") : "";
    $("#cliente").val(c ? c.codigo : "");
    $("#cliente_texto").val(c ? textoCliente(c) : "").data("nome", c ? nomeCliente(c) : "").removeClass("is-invalid");
    // O emitente vazio (ou igual ao cliente anterior) acompanha o cliente
    const e = $("#emitente").val().trim();
    if (c && (!e || e === anterior)) $("#emitente").val(nomeCliente(c));
    alterado = true;
}

function escolherConta(c) {
    $("#conta_origem").val(c ? c.codigo : "");
    $("#conta_origem_texto").val(c ? textoConta(c) : "").removeClass("is-invalid");
}

/** Leitura do CMC7: preenche banco, agência, conta e número. */
function aplicarCmc7() {
    const lido = lerCmc7($("#cmc7").val());
    if (!lido) return false;
    ["banco", "agencia", "conta", "numero"].forEach((c) => $(`#${c}`).val(lido[c]).removeClass("is-invalid"));
    $("#cmc7").val("").removeClass("is-invalid");
    toastr["info"](`Cheque nº ${lido.numero} do banco ${lido.banco} lido.`);
    alterado = true;
    $("#valor").trigger("focus");
    return true;
}

function coletar(modo) {
    const pode = (c) => modo === "create" || (registro && registro.campos_alteraveis.includes(c));
    const d = {};
    if (pode("cliente")) d.cliente = codigoCampo($("#cliente").val());
    CAMPOS_TEXTO.forEach((c) => { if (pode(c)) d[c] = String($(`#${c}`).val() || "").trim(); });
    if (pode("valor")) d.valor = numeroDigitado($("#valor").val());
    if (pode("vencimento")) d.vencimento = $("#vencimento").val();
    if (pode("historico")) d.historico = String($("#historico").val() || "").trim();
    if (pode("conta_origem") && !$("#grupo_conta_origem").hasClass("d-none")) d.conta_origem = Number($("#conta_origem").val()) || 0;
    if (pode("filial") && !$("#grupo_empresa").hasClass("d-none")) d.filial = Number($("#filial").val()) || 0;
    return d;
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (d.cliente !== undefined && !d.cliente) p.push(["#cliente_texto", "Cliente"]);
    if (d.emitente !== undefined && !d.emitente) p.push(["#emitente", "Emitente"]);
    if (d.banco !== undefined && !/^\d{3}-[\dX]$/i.test(d.banco)) p.push(["#banco", "Banco (3 dígitos e o dígito, ex.: 001-9)"]);
    if (d.agencia !== undefined && !d.agencia) p.push(["#agencia", "Agência"]);
    if (d.conta !== undefined && !d.conta) p.push(["#conta", "Conta"]);
    if (d.numero !== undefined && !d.numero) p.push(["#numero", "Número do cheque"]);
    if (d.valor !== undefined && !(d.valor > 0)) p.push(["#valor", "Valor (maior que zero)"]);
    if (d.vencimento !== undefined && !d.vencimento) p.push(["#vencimento", "Vencimento"]);
    if (d.conta_origem !== undefined && !d.conta_origem) p.push(["#conta_origem_texto", "Conta ou caixa de origem"]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` })
        .then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    const d = coletar(modo);
    if (!validar(d)) return;
    if (modo === "create") {
        const destino = preparo.caixa ? `no seu caixa aberto (${preparo.caixa.caixa_nome || preparo.caixa.caixa})` : `em carteira, com origem ${$("#conta_origem_texto").val()}`;
        const ok = await Swal.fire({
            icon: "question", title: "Gravar o cheque?",
            html: `Cheque nº <b>${escapar(d.numero)}</b> de <b>${moeda(d.valor)}</b> de ${escapar($("#cliente_texto").val())}, ${escapar(destino)}.`,
            showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        });
        if (!ok.isConfirmed) return;
    }
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/cheque_recebido/${tela().data("id")}`, d) : await api_requisicao("POST", "/cheque_recebido/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível gravar o cheque");
        return;
    }
    alterado = false;
    toastr["success"](r.dados.message || "Cheque gravado.", "Sucesso");
    setTimeout(() => (location.href = `${base()}/financial/received_checks/view/${r.dados.codigo}`), 700);
}

/** Empresa do cheque (só com o parâmetro "Empresa no cheque descontado"). */
function prepararEmpresas(p) {
    if (!p.empresa_no_cheque) return;
    (p.empresas || []).forEach((e) => $("#filial").append(`<option value="${e.filial}">${String(e.filial).padStart(3, "0")} - ${escapar(e.nome)}</option>`));
    $("#grupo_empresa").removeClass("d-none");
}

/** Preenche a tela com o cheque e bloqueia o que a situação não deixa mudar. */
async function carregar(modo) {
    const r = await api_requisicao("GET", `/cheque_recebido/${tela().data("id")}`);
    if (!r.ok || !r.dados) {
        await avisarErroApi(r.status ? r : { status: 404, mensagem: "Cheque não encontrado." }, "Cheque não disponível");
        location.href = `${base()}/financial/received_checks`;
        return false;
    }
    const d = registro = r.dados;
    if (modo === "edit" && !d.acoes.alterar.pode) {
        await Swal.fire({ icon: "info", title: "Não é possível alterar", text: d.acoes.alterar.motivo, confirmButtonColor: "#3d5170" });
        location.href = `${base()}/financial/received_checks/view/${d.codigo}`;
        return false;
    }
    $("#titulo_numero").text(`nº ${d.numero}`);
    $("#selos_cheque").html(seloSituacao(d));
    $("#cliente").val(d.cliente || "");
    $("#cliente_texto").val(d.cliente ? `${d.cliente} - ${d.cliente_nome}` : d.cliente_nome).data("nome", d.cliente_nome);
    CAMPOS_TEXTO.forEach((c) => $(`#${c}`).val(d[c] || ""));
    $("#valor").val(valorTexto(d.valor));
    $("#vencimento").val(d.vencimento || "");
    $("#historico").val(d.historico || "");
    $("#rotulo_conta_origem").text(d.caixa ? "Caixa de origem" : "Conta de origem");
    $("#conta_origem").val(d.cod_caixa ? "" : d.conta_origem || "");
    $("#conta_origem_texto").val(d.conta_origem_nome ? (d.cod_caixa ? d.conta_origem_nome : `${d.conta_origem} - ${d.conta_origem_nome}`) : "");
    if (d.filial && !$(`#filial option[value="${d.filial}"]`).length) $("#filial").append(`<option value="${d.filial}">${escapar(d.empresa || d.filial)}</option>`);
    $("#filial").val(String(d.filial || 0));
    if (d.filial && $("#grupo_empresa").hasClass("d-none")) $("#grupo_empresa").removeClass("d-none");
    $("#resumo_cheque").html(blocosCheque(d));

    // Campos: no Ver, nada muda; no Alterar, só os que a situação permite
    const pode = new Set(modo === "edit" ? d.campos_alteraveis : []);
    $("#cliente_texto, #btnBuscarCliente").prop("disabled", !pode.has("cliente"));
    CAMPOS_TEXTO.forEach((c) => $(`#${c}`).prop("disabled", !pode.has(c)));
    $("[data-busca=banco]").prop("disabled", !pode.has("banco"));
    $("#valor").prop("disabled", !pode.has("valor"));
    $("#vencimento").prop("disabled", !pode.has("vencimento"));
    $("#historico").prop("disabled", !pode.has("historico"));
    $("#conta_origem_texto, [data-busca=conta]").prop("disabled", !pode.has("conta_origem"));
    $("#filial").prop("disabled", !pode.has("filial"));
    $("#cmc7").closest(".form-group").toggleClass("d-none", !pode.has("banco"));
    if (modo === "edit") {
        const rotulos = { cliente: "cliente", valor: "valor", vencimento: "vencimento", conta_origem: "origem" };
        const fixos = Object.entries(rotulos).filter(([c]) => !pode.has(c)).map(([, t]) => t);
        if (fixos.length) {
            $("#aviso_campos").removeClass("d-none").html(`<i class="fas fa-info-circle mr-1"></i>Com a situação <b>${escapar(d.situacao_texto)}</b>${d.origem === "R" ? " e vindo da baixa de um recebimento" : ""}${d.cod_caixa ? " e no caixa" : ""}, ficam como estão: ${escapar(fixos.join(", "))}.`);
        }
    }
    if (modo === "view") {
        $("#form-cadastro .card").first().find(".ajuda").addClass("d-none");
        $("#menu_cheque").html(menuAcoes(d));
        if (d.acoes.alterar.pode) {
            const aviso = avisoPermissao("alterar");
            $("#btn_editar").removeClass("d-none").attr(aviso ? { href: "#", "data-sem-permissao": aviso } : { href: `${base()}/financial/received_checks/edit/${d.codigo}` });
        }
    }
    return true;
}

/** Novo: caixa aberto do usuário (o cheque entra no caixa), cliente e conta padrão. */
async function prepararNovo() {
    const r = await api_requisicao("GET", "/cheque_recebido/novo");
    preparo = r.ok ? r.dados : {};
    prepararEmpresas(preparo);
    if (preparo.empresa_no_cheque && preparo.filial_login) $("#filial").val(String(preparo.filial_login));
    if (preparo.caixa) {
        $("#grupo_conta_origem").addClass("d-none");
        $("#aviso_caixa").removeClass("d-none").html(`<i class="fas fa-cash-register mr-1"></i>Seu caixa <b>${escapar(preparo.caixa.caixa_nome || preparo.caixa.caixa)}</b> está aberto (sessão ${escapar(preparo.caixa.id)}): o cheque entra <b>Em caixa</b> e soma no saldo de cheques do caixa.`);
    } else if (preparo.conta_padrao) {
        escolherConta(preparo.conta_padrao);
    }
    if (preparo.cliente_padrao) escolherCliente(preparo.cliente_padrao);
}

export function iniciarFormulario(modo) {
    $(async function () {
        ligarBuscas($("#form-cadastro"), (id, r) => {
            alterado = true;
            if (id === "banco_busca" && r) $("#banco").val(r.codigo).removeClass("is-invalid");
        });
        if (modo !== "create") {
            const p = await api_requisicao("GET", "/cheque_recebido/novo");
            if (p.ok) prepararEmpresas(p.dados);
            if (!(await carregar(modo))) return;
            iniciarHistorico({ tabela: "cheques", registroId: registro.historico_id });
        }
        if (modo === "view") {
            ligarAcoes({ registro: () => registro, aoConcluir: (r) => {
                if (r && r.excluido) location.href = `${base()}/financial/received_checks`;
                else location.reload();
            } });
            return;
        }

        if (modo === "create") {
            $("#vencimento").val(hoje());
            await prepararNovo();
        }
        $("#btnBuscarCliente, #cliente_texto").on("click", function () {
            if ($(this).prop("disabled")) return;
            buscarCliente({ titulo: "Cliente do cheque", aoSelecionar: escolherCliente });
        });
        $("#cmc7").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (!aplicarCmc7()) $("#cmc7").addClass("is-invalid"); } })
            // O leitor digita rápido e termina com ">": lê quando a linha estiver completa
            .on("input", () => { if (String($("#cmc7").val()).replace(/\D/g, "").length >= 30 && /[>:]\s*$|\d{30}$/.test($("#cmc7").val())) aplicarCmc7(); });
        $("#banco").on("blur", function () { if ($(this).val().trim()) $(this).val(normalizarBanco($(this).val())); });
        $("#valor").on("blur", function () { if ($(this).val().trim()) $(this).val(valorTexto(numeroDigitado($(this).val()))); });

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input:not(#cmc7)", (e) => { if (e.key === "Enter") { e.preventDefault(); salvar(modo); } });
        $("#form-cadastro").on("input change", "input, select, textarea", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        alterado = false;
        $(modo === "create" ? "#cmc7" : "#emitente").trigger("focus");
    });
}
