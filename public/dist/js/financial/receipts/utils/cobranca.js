import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { abrirGeracaoEtiquetas } from "../../../helpers/etiquetas.js";
import { escapar, moeda, dataBr, base, janela, consultar, falhou } from "../../../helpers/acoes_registro.js";
import { executarAcao as executarCobranca } from "../../collections/utils/acoes.js";

/*
 * Grupo "Cobrança" do Mais ações de Recebimentos (desktop: menu Cobrança da consulta e do cadastro de recebimentos) e o
 * botão "Cobrança" dos marcados: boleto (2ª via), envio por e-mail/WhatsApp e duplicata usam as janelas da tela de
 * Cobranças (../../collections/utils/acoes.js); o comprovante de pagamento e o recibo personalizado são dos recebidos.
 * Permissões: 102.20 (ou 113.01) para boleto e duplicata, 033.20 para o e-mail, 142.02 para comprovante e recibo, 151.01 para as etiquetas dos marcados.
 */

const recebido = (t) => t.situacao === "recebido" || Number(t.valor_pago) > 0 || (/^\d{4}-\d{2}-\d{2}/.test(String(t.data_pagamento || "")) && String(t.data_pagamento) > "1900-01-01");
const filialDe = (t) => Number(t.filial && typeof t.filial === "object" ? t.filial.codigo : t.filial) || 0;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// Empresas com modelo de recibo que o usuário pode usar (0 = todas): sem modelo, o item não aparece
let filiaisComRecibo = [];
api_requisicao("GET", "/contas_receber/recibo_modelos").then((r) => { if (r.ok && Array.isArray(r.dados.filiais)) filiaisComRecibo = r.dados.filiais.map(Number); }).catch(() => {});

/** Itens do grupo "Cobrança" para o título. */
export function itensCobranca(t) {
    const pago = recebido(t);
    const jaRecebido = pago ? "Este título já foi recebido." : "";
    const documento = { permissao: "cobranca-documento" };
    const temModelo = filiaisComRecibo.includes(0) || filiaisComRecibo.includes(filialDe(t));
    return [
        ["cobranca-boleto", "fa-barcode", "Boleto (2ª via)", { ...documento, indisponivel: jaRecebido }],
        ["cobranca-enviar", "fa-paper-plane", "Enviar boleto por e-mail ou WhatsApp", { permissao: "cobranca-enviar", indisponivel: jaRecebido }],
        ...(t.cad_nf ? [["cobranca-boletos-nota", "fa-layer-group", "Boletos da nota (todas as parcelas)", { ...documento, indisponivel: jaRecebido }]] : []),
        ["cobranca-duplicata", "fa-file-alt", "Duplicata", documento],
        ["comprovante", "fa-receipt", "Comprovante de pagamento", { permissao: "comprovante", indisponivel: pago ? "" : "O comprovante sai depois da baixa do título." }],
        ...(pago && temModelo ? [["recibo-personalizado", "fa-file-signature", "Recibo personalizado", { permissao: "comprovante" }]] : []),
    ];
}

function linhaBoleto(x) {
    const situacao = x.motivo
        ? `<span class="badge badge-light border">Sem 2ª via</span><div class="grid-subtitulo">${escapar(x.motivo)}</div>`
        : x.vencido
            ? `<span class="badge badge-danger">Vencido há ${plural(x.dias_atraso, "dia", "dias")}</span><div class="grid-subtitulo">Atualizado até hoje: <b>${moeda(x.valor_atualizado)}</b> (juros ${moeda(x.juros)}, multa ${moeda(x.multa)})</div>`
            : '<span class="badge badge-success">A vencer</span>';
    return `<div class="d-flex justify-content-between border-bottom py-2" style="gap:.75rem">
        <div style="min-width:0"><div class="grid-titulo">${escapar(x.documento || `Título ${x.codigo}`)}${x.parcela ? ` · parcela ${x.parcela}` : ""}</div>
            <div class="grid-subtitulo">Vencimento ${dataBr(x.vencimento)}</div>${situacao}</div>
        <div class="text-right grid-numero text-nowrap">${moeda(x.motivo ? x.valor : x.valor_boleto)}</div></div>`;
}

/** Situação dos boletos (sem 2ª via, vencidos e o valor atualizado) antes de imprimir ou enviar. */
async function janelaBoletos(codigos, { nota = false, enviar = false, subtitulo = "", aoAlterar } = {}) {
    const $m = janela(nota ? "Boletos da nota" : enviar ? "Enviar boleto" : "Boleto (2ª via)", subtitulo, "modal-lg");
    const r = await api_requisicao("POST", "/cobranca/boleto/situacao", { codigos, nota });
    if (!r.ok) return falhou($m, r);
    const lista = r.dados.data;
    const prontos = lista.filter((x) => !x.motivo);
    const vencidos = prontos.filter((x) => x.vencido).length;
    $m.find(".modal-body").html(`${vencidos ? `<div class="alert alert-warning small">${plural(vencidos, "boleto está vencido", "boletos estão vencidos")}. A 2ª via sai com o valor e o vencimento registrados no banco; os juros e a multa são cobrados pelo banco ou combinados com o cliente.</div>` : ""}
        ${!lista.length ? '<p class="mb-0">Esta nota não tem parcelas em aberto com boleto.</p>' : lista.map(linhaBoleto).join("")}
        ${prontos.length < lista.length && prontos.length ? `<p class="ajuda small mt-2 mb-0">Só saem os ${prontos.length} com 2ª via.</p>` : ""}`);
    if (!prontos.length) return null;
    const semDocumento = avisoPermissao("cobranca-documento");
    const botao = (acao, icone, texto, principal) => `<button type="button" class="btn ${principal ? "btn-primary" : "btn-outline-secondary"}" data-boletos="${acao}"><i class="fas ${icone} mr-1"></i>${texto} (${prontos.length})</button>`;
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>
        ${botao("enviar-boleto", "fa-paper-plane", "Enviar", enviar)}${botao("boleto", "fa-print", "Gerar PDF", !enviar)}`);
    $m.on("click", "[data-boletos]", function () {
        const acao = $(this).data("boletos");
        if (acao === "boleto" && semDocumento) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: semDocumento });
        // O aviso do envio abre por cima da tela: a janela sai antes, para o foco ficar nele
        if (acao === "enviar-boleto") $m.one("hidden.bs.modal", () => executarCobranca(acao, prontos, aoAlterar)).modal("hide");
        else executarCobranca(acao, prontos, aoAlterar);
    });
    return null;
}

const CHAVE_PAPEL = "recebimentos_comprovante_papel";

/** Comprovante de pagamento: bobina de 80 colunas ou A4 (lembra a última escolha neste navegador). */
async function comprovante(t) {
    let papel = "80";
    try { papel = localStorage.getItem(CHAVE_PAPEL) === "a4" ? "a4" : "80"; } catch (e) { /* sem armazenamento */ }
    const opcao = (valor, texto) => `<div class="custom-control custom-radio mb-1"><input type="radio" id="cp_${valor}" name="cp_papel" value="${valor}" class="custom-control-input"${papel === valor ? " checked" : ""}><label class="custom-control-label" for="cp_${valor}">${texto}</label></div>`;
    const r = await Swal.fire({
        title: "Comprovante de pagamento",
        html: `<div class="text-left">${opcao("80", "80 colunas (impressora de cupom)")}${opcao("a4", "Folha A4")}
            <p class="ajuda small mt-2 mb-0">Sai com todos os títulos do cliente recebidos na mesma baixa, as formas de pagamento e as parcelas ainda em aberto.</p></div>`,
        showCancelButton: true, confirmButtonText: "Gerar PDF", cancelButtonText: "Cancelar",
        preConfirm: () => $("input[name=cp_papel]:checked").val(),
    });
    if (!r.isConfirmed) return;
    try { localStorage.setItem(CHAVE_PAPEL, r.value); } catch (e) { /* sem armazenamento */ }
    window.open(`${base()}/financial/receipts/comprovante/${encodeURIComponent(t.codigo)}?papel=${r.value}`, "_blank");
}

/** Recibo no modelo da empresa (Parâmetros > Modelos de documentos); com mais de um, pergunta qual. */
async function reciboPersonalizado(t) {
    let modelos;
    try { modelos = (await consultar(`/documento_modelo/disponiveis?tipo=recibo_recebimento&filial=${filialDe(t)}`)).data || []; } catch (r) { return avisarErroApi(r, "Não foi possível carregar os modelos de recibo"); }
    if (!modelos.length) return Swal.fire({ icon: "info", title: "Nenhum modelo de recibo", text: "Cadastre um modelo do tipo Recibo de recebimento em Parâmetros > Modelos de documentos." });
    const r = await Swal.fire({
        title: "Recibo personalizado",
        html: `<div class="form-group text-left mb-0"><label for="rp_modelo" class="obrigatorio">Modelo</label><select id="rp_modelo" class="form-control">${modelos.map((m) => `<option value="${escapar(m.codigo)}">${escapar(m.descricao)}</option>`).join("")}</select></div>`,
        showCancelButton: true, confirmButtonText: "Gerar PDF", cancelButtonText: "Cancelar",
        preConfirm: () => $("#rp_modelo").val(),
    });
    if (r.isConfirmed) window.open(`${base()}/financial/receipts/recibo_documento/${encodeURIComponent(t.codigo)}?modelo=${encodeURIComponent(r.value)}`, "_blank");
    return null;
}

const ACOES = ["cobranca-boleto", "cobranca-enviar", "cobranca-boletos-nota", "cobranca-duplicata", "comprovante", "recibo-personalizado"];
export const ehCobranca = (acao) => ACOES.includes(acao);

/** Ação do grupo "Cobrança" num título. */
export function executarAcaoCobranca(acao, t, { subtitulo = "", aoAlterar = () => {} } = {}) {
    switch (acao) {
        case "cobranca-boleto": return janelaBoletos([t.codigo], { subtitulo, aoAlterar });
        case "cobranca-enviar": return janelaBoletos([t.codigo], { enviar: true, subtitulo, aoAlterar });
        case "cobranca-boletos-nota": return janelaBoletos([t.codigo], { nota: true, subtitulo, aoAlterar });
        case "cobranca-duplicata": return executarCobranca("duplicata", [{ ...t, filial: filialDe(t) }], aoAlterar);
        case "comprovante": return comprovante(t);
        case "recibo-personalizado": return reciboPersonalizado(t);
        default: return null;
    }
}

const ITENS_LOTE = [
    ["cobranca-boleto", "fa-barcode", "Boleto (2ª via)", "cobranca-documento"],
    ["cobranca-enviar", "fa-paper-plane", "Enviar boleto por e-mail ou WhatsApp", "cobranca-enviar"],
    ["cobranca-duplicata", "fa-file-alt", "Duplicata", "cobranca-documento"],
    ["etiquetas", "fa-tags", "Etiquetas", "etiquetas"],
];

/** Botão "Cobrança" dos marcados: marcados() devolve os códigos e titulo(codigo) os dados da linha. */
export function ligarCobrancaLote({ marcados, titulo, aoAlterar }) {
    $("#menuCobranca").html(ITENS_LOTE.map(([acao, icone, texto, permissao]) => {
        const aviso = avisoPermissao(permissao);
        return `<a class="dropdown-item" href="#" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-cobranca-lote="${acao}"`}><i class="fas ${icone} fa-fw mr-2 text-muted"></i>${texto}</a>`;
    }).join(""));
    $("#menuCobranca").on("click", "[data-cobranca-lote]", function (e) {
        e.preventDefault();
        const codigos = marcados();
        if (!codigos.length) return toastr["info"]("Marque na primeira coluna os títulos.");
        const acao = $(this).data("cobranca-lote");
        // Etiquetas dos marcados (Parâmetros > Configurações de etiquetas, origem Recebimento)
        if (acao === "etiquetas") return abrirGeracaoEtiquetas({ origem: "RECEBIMENTO", ids: codigos });
        if (acao === "cobranca-duplicata") return executarCobranca("duplicata", codigos.map((c) => { const t = titulo(c) || {}; return { ...t, codigo: c, filial: filialDe(t) }; }), aoAlterar);
        return janelaBoletos(codigos, { enviar: acao === "cobranca-enviar", subtitulo: plural(codigos.length, "título marcado", "títulos marcados"), aoAlterar });
    });
}

export function atualizarBotaoCobranca(qtd) {
    $("#btnCobranca").prop("disabled", qtd === 0).html(`<i class="fas fa-barcode mr-1"></i> Cobrança${qtd ? ` (${qtd})` : ""}`);
}
