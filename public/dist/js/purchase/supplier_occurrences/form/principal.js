import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarFornecedor, nomeFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaOrcamentoCompra } from "../../../helpers/buscas/orcamento_compra.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { seloSituacao } from "../utils/listagem.js";

/*
 * Formulário de Compras > Ocorrências de fornecedor (criar, editar e visualizar; API /fornecedor_ocorrencia).
 * Fornecedor pela busca compartilhada; pedido de compra (busca compartilhada de orçamento/pedido, só os do fornecedor)
 * e nota de entrada opcionais; gravidade só na não conformidade. Na edição/visualização: encerrar o plano de ação com
 * o resultado e reabrir (1030.06). Encerrada não se altera (a API responde 409).
 */

let alterado = false;
let registro = null;
const base = () => window.base_url || "";
const LISTAGEM = () => `${base()}/purchase/supplier_occurrences`;
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const hojeIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const moeda = (v) => (v === null || v === undefined ? "" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));

function mostrarGravidade() {
    const nc = $("#tipo").val() === "NAO_CONFORMIDADE";
    $("#grupo_gravidade").toggleClass("d-none", !nc);
    if (!nc) $("#gravidade").val("");
}

function definirFornecedor(codigo, texto) {
    const mudou = String($("#fornecedor").val() || "") !== String(codigo || "");
    $("#fornecedor").val(codigo || "");
    $("#fornecedor_texto").val(texto || "");
    // Pedido e nota são do fornecedor: trocar o fornecedor limpa os dois
    if (mudou) {
        definirPedido("", "");
        definirNota("", "");
    }
}
function definirPedido(codigo, texto) { $("#pedido").val(codigo || ""); $("#pedido_texto").val(texto || ""); }
function definirNota(codigo, texto) { $("#nota").val(codigo || ""); $("#nota_texto").val(texto || ""); }

function exigirFornecedor() {
    if ($("#fornecedor").val()) return true;
    Swal.fire({ icon: "info", title: "Escolha o fornecedor primeiro", text: "O pedido e a nota são buscados entre os do fornecedor da ocorrência." });
    return false;
}

function ligarBuscas() {
    $("#btn_buscar_fornecedor, #fornecedor_texto").on("click", () => buscarFornecedor({
        titulo: "Fornecedor da ocorrência",
        params: {},
        aoSelecionar: (r) => { definirFornecedor(r.codigo, textoFornecedor(r)); alterado = true; },
    }));

    $("#btn_buscar_pedido, #pedido_texto").on("click", () => {
        if (!exigirFornecedor()) return;
        abrirBusca({
            ...configBuscaOrcamentoCompra({ titulo: "Pedido de compra do fornecedor", endpoint: "/fornecedor_ocorrencia/vinculos/pedidos", params: () => ({ fornecedor: $("#fornecedor").val() }) }),
            aoSelecionar: (k) => {
                if (String(k.codigo) !== String($("#pedido").val())) definirNota("", "");
                definirPedido(k.codigo, `${k.pedido ? "Pedido" : "Orçamento"} ${k.codigo}`);
                alterado = true;
            },
            aoLimpar: () => { definirPedido("", ""); alterado = true; },
            temValor: () => !!$("#pedido").val(),
        });
    });

    $("#btn_buscar_nota, #nota_texto").on("click", () => {
        if (!exigirFornecedor()) return;
        abrirBusca({
            titulo: "Nota fiscal de entrada do fornecedor",
            endpoint: "/fornecedor_ocorrencia/vinculos/notas",
            params: () => ({ fornecedor: $("#fornecedor").val(), pedido: $("#pedido").val() || "" }),
            placeholder: "Número ou série da nota",
            ordem: { campo: "entrada", ordem: "desc" },
            item: (n) => ({
                codigo: n.codigo,
                titulo: `Nota ${[n.serie, n.numero].filter(Boolean).join("-")}`,
                subtitulo: n.entrada ? `entrada em ${dataBr(n.entrada)}` : "",
                detalhes: [{ icone: "fa-dollar-sign", texto: moeda(n.total) }],
            }),
            aoSelecionar: (n) => { definirNota(n.codigo, `${[n.serie, n.numero].filter(Boolean).join("-")}${n.entrada ? ` · ${dataBr(n.entrada)}` : ""}`); alterado = true; },
            aoLimpar: () => { definirNota("", ""); alterado = true; },
            temValor: () => !!$("#nota").val(),
        });
    });
}

function preencher(r) {
    registro = r;
    $("#fornecedor").val(r.fornecedor);
    $("#fornecedor_texto").val(`${r.fornecedor} - ${r.fornecedor_nome || r.fornecedor_razao || ""}`);
    definirPedido(r.pedido || "", r.pedido ? `Pedido ${r.pedido}` : "");
    definirNota(r.nota || "", r.nota_texto || "");
    $("#tipo").val(r.tipo);
    $("#gravidade").val(r.gravidade || "");
    mostrarGravidade();
    $("#data").val(r.data || "");
    $("#descricao").val(r.descricao || "");
    $("#plano_acao").val(r.plano_acao || "");
    $("#prazo_plano").val(r.prazo_plano || "");
    $("#resultado").val(r.resultado || "");
    $("#grupo_resultado").toggleClass("d-none", !r.resultado);
    $("#selo_situacao").html(seloSituacao(r));
    $("#aviso_avaliacao_desligada").toggleClass("d-none", !!r.avaliacao_ativa);

    const encerrada = r.situacao === "E";
    $("#aviso_encerrada").toggleClass("d-none", !encerrada);
    $("#info_encerramento").html(encerrada
        ? `Encerrada em ${dataBr(r.encerrada_em)}${r.encerrada_em ? ` às ${String(r.encerrada_em).slice(11, 16)}` : ""}${r.encerrada_por ? ` por ${$("<span>").text(r.encerrada_por).html()}` : ""}.`
        : (r.usuario_nome ? `Registrada por ${$("<span>").text(r.usuario_nome).html()} em ${dataBr(r.data_cadastro)}.` : ""));
    $("#btn_encerrar").toggleClass("d-none", encerrada);
    $("#btn_reabrir").toggleClass("d-none", !encerrada);
    if (encerrada) {
        // Encerrada: só leitura até reabrir (a API recusa a alteração)
        $("#form-ocorrencia").find("input, select, textarea").not("#id").prop("disabled", true);
        $("#btn_buscar_fornecedor, #btn_buscar_pedido, #btn_buscar_nota, #btn_salvar").prop("disabled", true);
        $("#btn_editar").addClass("disabled").attr("aria-disabled", "true").attr("title", "Reabra a ocorrência para editar");
    }
}

function coletar() {
    return {
        fornecedor: $("#fornecedor").val(),
        pedido: $("#pedido").val() || 0,
        nota: $("#nota").val() || 0,
        tipo: $("#tipo").val(),
        gravidade: $("#tipo").val() === "NAO_CONFORMIDADE" ? $("#gravidade").val() : "",
        data: $("#data").val(),
        descricao: $("#descricao").val().trim(),
        plano_acao: $("#plano_acao").val().trim(),
        prazo_plano: $("#prazo_plano").val(),
    };
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (!d.fornecedor) pendentes.push({ campo: "#fornecedor_texto", texto: "Fornecedor" });
    if (!d.data) pendentes.push({ campo: "#data", texto: "Data" });
    else if (d.data > hojeIso()) pendentes.push({ campo: "#data", texto: "Data (não pode ser futura)" });
    if (!d.tipo) pendentes.push({ campo: "#tipo", texto: "Tipo" });
    if (d.tipo === "NAO_CONFORMIDADE" && !d.gravidade) pendentes.push({ campo: "#gravidade", texto: "Gravidade da não conformidade" });
    if (!d.descricao) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    if (d.prazo_plano && d.data && d.prazo_plano < d.data) pendentes.push({ campo: "#prazo_plano", texto: "Prazo do plano (não pode ser antes da data da ocorrência)" });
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
        ? await api_requisicao("PUT", "/fornecedor_ocorrencia/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/fornecedor_ocorrencia", dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    // 403 com o caminho da permissão; 422 com a lista dos problemas; 409 se foi encerrada no meio-tempo (mensagens da API)
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a ocorrência");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Ocorrência atualizada." : "Ocorrência registrada.", "Sucesso");
    const id = resultado.dados && resultado.dados.id;
    setTimeout(() => (location.href = id ? `${LISTAGEM()}/view/${id}` : LISTAGEM()), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/fornecedor_ocorrencia/" + $("#id").val());
    if (!resultado.ok || !resultado.dados || !resultado.dados.id) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Ocorrência não encontrada." }, "Ocorrência não disponível");
        location.href = LISTAGEM();
        return;
    }
    preencher(resultado.dados);
}

/** Encerrar (pede o resultado) e reabrir: permissão 1030.06; sem ela o clique mostra o aviso. */
function ligarEncerramento() {
    const semPermissao = () => {
        const aviso = avisoPermissao("encerrar");
        if (!aviso) return false;
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso });
        return true;
    };
    $("#btn_encerrar").on("click", async () => {
        if (semPermissao()) return;
        if (alterado) {
            Swal.fire({ icon: "info", title: "Salve antes de encerrar", text: "Há alterações não salvas na ocorrência." });
            return;
        }
        const { value: resultado, isConfirmed } = await Swal.fire({
            icon: "question",
            title: "Encerrar o plano de ação",
            input: "textarea",
            inputLabel: "Resultado",
            inputPlaceholder: "O que foi feito e como ficou (ex.: fornecedor trocou a embalagem; sem reincidência nos últimos recebimentos)",
            inputValue: $("#resultado").val() || "",
            inputAttributes: { maxlength: 2000 },
            inputValidator: (v) => (!String(v || "").trim() ? "Informe o resultado para encerrar." : undefined),
            showCancelButton: true, confirmButtonText: "Encerrar", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
        });
        if (!isConfirmed) return;
        const r = await api_requisicao("PUT", `/fornecedor_ocorrencia/${$("#id").val()}/encerrar`, { resultado: String(resultado).trim() });
        if (!r.ok) return avisarErroApi(r, "Não foi possível encerrar");
        toastr["success"]("Plano de ação encerrado.", "Sucesso");
        setTimeout(() => (location.href = `${LISTAGEM()}/view/${$("#id").val()}`), 500);
    });
    $("#btn_reabrir").on("click", async () => {
        if (semPermissao()) return;
        const c = await Swal.fire({
            icon: "question", title: "Reabrir a ocorrência?", text: "Ela volta a aceitar alterações. O resultado já registrado continua guardado e pode ser revisto no próximo encerramento.",
            showCancelButton: true, confirmButtonText: "Reabrir", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
        });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("PUT", `/fornecedor_ocorrencia/${$("#id").val()}/reabrir`, {});
        if (!r.ok) return avisarErroApi(r, "Não foi possível reabrir");
        toastr["success"]("Ocorrência reaberta.", "Sucesso");
        setTimeout(() => location.reload(), 500);
    });
}

/** Nova ocorrência a partir de outra tela (Avaliação de fornecedores > Mais ações): ?fornecedor=<código>. */
async function fornecedorDaUrl() {
    const codigo = parseInt(new URLSearchParams(location.search).get("fornecedor"), 10);
    if (!(codigo > 0)) return;
    const r = await api_requisicao("GET", `/fornecedor/${codigo}`);
    if (r.ok && r.dados && r.dados.codigo) definirFornecedor(r.dados.codigo, `${r.dados.codigo} - ${nomeFornecedor(r.dados)}`);
}

export function iniciarFormulario(modo) {
    $(function () {
        $("#tipo").on("change", mostrarGravidade);
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "fornecedor_ocorrencia", registroId: $("#id").val() });
            ligarEncerramento();
        }
        if (modo === "view") return;

        ligarBuscas();
        if (modo === "create") {
            $("#data").val(hojeIso());
            fornecedorDaUrl();
            // Aviso da avaliação desligada também na inclusão
            api_requisicao("GET", "/fornecedor_ocorrencia?somente_total=1").then((r) => {
                if (r.ok && r.dados) $("#aviso_avaliacao_desligada").toggleClass("d-none", !!r.dados.avaliacao_ativa);
            });
        }
        $("#form-ocorrencia").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") setTimeout(() => $("#fornecedor_texto").trigger("focus"));
    });
}
