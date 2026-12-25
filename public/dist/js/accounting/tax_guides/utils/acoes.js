import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, escapar, moeda, dataBr, base, janela, consultar, falhou } from "../../../helpers/acoes_registro.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../../helpers/buscas/financeiro.js";

/*
 * Ações das guias, usadas na listagem, na prévia e na visualização. A API confere a permissão: enviar corrigida (1076.02),
 * excluir ou cancelar (1076.03) e gerar a conta a pagar (1076.04).
 */

export const ROTA = "accounting/tax_guides";
export const API = "/contador_guia";
export const COR = "#375265";
export const CORES = { RECEBIDA: "warning", GERADA: "info", PAGA: "success", SUBSTITUIDA: "secondary", CANCELADA: "secondary" };
export const mesBr = (m) => (/^\d{4}-\d{2}/.test(String(m || "")) ? `${m.slice(5, 7)}/${m.slice(0, 4)}` : "");
export const selo = (r) => `<span class="badge badge-${CORES[r.situacao] || "secondary"}">${escapar(r.situacao_nome)}</span>`;

/** "vence hoje", "vence em 3 dias", "venceu há 2 dias"; vazio quando a guia não está a pagar. */
export function prazo(r) {
    if (r.faltam === null || r.faltam === undefined) return "";
    const n = Math.abs(r.faltam);
    const dias = `${n} ${n === 1 ? "dia" : "dias"}`;
    return r.faltam === 0 ? "vence hoje" : r.faltam > 0 ? `vence em ${dias}` : `venceu há ${dias}`;
}
/** Destaque do prazo: vencida em vermelho, até 3 dias em negrito. */
export const corPrazo = (r) => (r.faltam < 0 ? "text-danger" : r.faltam <= 3 ? "font-weight-bold" : "");

/** Abre ou baixa o PDF pela API (precisa dos cabeçalhos do login, então não dá para ser um link direto). */
export async function abrirPdf(r, baixar = false) {
    const janelaNova = baixar ? null : window.open("", "_blank");
    try {
        const resposta = await fetch(`${api_url}${API}/${encodeURIComponent(r.codigo)}/arquivo`, { headers });
        if (!resposta.ok) throw new Error(String((await resposta.json().catch(() => ({}))).message || "Não foi possível abrir o PDF.").replace(/<[^>]+>/g, " "));
        const url = URL.createObjectURL(new Blob([await resposta.blob()], { type: "application/pdf" }));
        if (janelaNova) janelaNova.location.href = url;
        else {
            const a = document.createElement("a");
            a.href = url;
            a.download = `${r.nome} ${r.competencia}.pdf`.replace(/[\\/:*?"<>|]/g, "_");
            document.body.appendChild(a);
            a.click();
            a.remove();
        }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
        if (janelaNova) janelaNova.close();
        toastr["error"](escapar(e.message));
    }
}

export async function copiarCodigo(r) {
    try {
        await navigator.clipboard.writeText(r.linha_digitavel.replace(/\D/g, ""));
        toastr["success"]("Código de barras copiado.");
    } catch (e) {
        Swal.fire({ title: "Código de barras", text: r.linha_digitavel, confirmButtonColor: COR });
    }
}

/** Exclui as guias (todas ou nenhuma). Devolve true quando excluiu. */
export async function excluir(codigos) {
    const varias = codigos.length > 1;
    const d = await Swal.fire({
        icon: "warning", title: varias ? `Excluir as ${codigos.length} guias selecionadas?` : "Excluir a guia?",
        text: "O PDF também é apagado. Guia que já teve conta a pagar ou que corrigiu outra não é excluída: cancele.",
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#c0392b",
    });
    if (!d.isConfirmed) return false;
    const r = await api_requisicao("DELETE", API, { codigos: codigos.map(Number) });
    if (!r.ok) {
        if (r.status === 409) await Swal.fire({ icon: "warning", title: "Não foi possível excluir", html: String(r.mensagem).split("<br>").map(escapar).join("<br>"), confirmButtonColor: COR });
        else await avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    toastr["success"](escapar(r.dados.message));
    return true;
}

export async function cancelar(guia) {
    const d = await Swal.fire({
        icon: "warning", title: "Cancelar a guia?",
        html: `${escapar(guia.nome)} de ${escapar(mesBr(guia.competencia))}, ${moeda(guia.valor)}.<br>${guia.situacao === "GERADA" ? "<b>A conta a pagar dela será excluída.</b> " : ""}A guia continua na lista, como cancelada.`,
        input: "text", inputLabel: "Motivo", inputAttributes: { maxlength: 255, autocomplete: "off" }, inputValidator: (v) => (String(v || "").trim().length < 5 ? "Informe o motivo, com pelo menos 5 caracteres." : undefined),
        showCancelButton: true, confirmButtonText: "Cancelar a guia", cancelButtonText: "Voltar", confirmButtonColor: "#c0392b",
    });
    if (!d.isConfirmed) return false;
    const r = await api_requisicao("POST", `${API}/${encodeURIComponent(guia.codigo)}/cancelar`, { motivo: d.value.trim() });
    if (!r.ok) { await avisarErroApi(r, "Não foi possível cancelar"); return false; }
    toastr["success"](escapar(r.dados.message));
    return true;
}

/** Janela "Gerar conta a pagar", com a sugestão dos parâmetros da empresa. aoConcluir() depois de gerar. */
export async function gerarConta(guia, aoConcluir) {
    const $m = janela("Gerar conta a pagar", `${escapar(guia.nome)} de ${escapar(mesBr(guia.competencia))} · ${escapar(guia.empresa)}`, "modal-lg");
    let padrao;
    try { padrao = await consultar(`${API}/${encodeURIComponent(guia.codigo)}/conta_pagar`); } catch (r) { falhou($m, r); return; }
    const texto = (x) => (x ? `${x.codigo} - ${x.nome}` : "");
    const escolhido = { fornecedor: padrao.fornecedor && padrao.fornecedor.codigo, plano: padrao.plano && padrao.plano.codigo, centro: padrao.centro && padrao.centro.codigo };
    const campo = (chave, rotulo, obrigatorio, ajuda = "") => `<div class="form-group"><label for="conta_${chave}"${obrigatorio ? ' class="obrigatorio"' : ""}>${rotulo}</label>
        <div class="input-group"><input type="text" id="conta_${chave}" class="form-control" readonly value="${escapar(texto(padrao[chave]))}" placeholder="Escolha">
        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-buscar="${chave}" aria-label="Buscar ${rotulo.toLowerCase()}"><i class="fas fa-search"></i></button></div></div>${ajuda ? `<div class="ajuda">${ajuda}</div>` : ""}</div>`;
    $m.find(".modal-body").html(`
        <p>Vencimento em <b>${dataBr(guia.vencimento)}</b>, valor de <b>${moeda(guia.valor)}</b>. O PDF vai em anexo na conta.</p>
        ${campo("fornecedor", "Fornecedor", true, "O órgão que recebe, como a Receita Federal ou a prefeitura.")}${campo("plano", "Plano financeiro", true)}${campo("centro", "Centro de custo", padrao.exige_centro)}
        <p class="ajuda mb-0">O pagamento da guia é feito no banco, fora da remessa. Ao baixar a conta, a guia passa para Paga. A sugestão de cada tipo de guia fica em Empresas &gt; Parâmetros da empresa &gt; Regras das telas.</p>`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Voltar</button><button type="button" class="btn btn-primary" id="btn_gerar_conta"><i class="fas fa-check mr-1"></i> Gerar conta a pagar</button>');

    const comum = (chave, textoDe) => ({
        aoSelecionar: (r) => { escolhido[chave] = r.codigo; $m.find(`#conta_${chave}`).val(textoDe(r)).removeClass("is-invalid"); },
        aoLimpar: () => { escolhido[chave] = null; $m.find(`#conta_${chave}`).val(""); }, temValor: () => !!escolhido[chave],
    });
    const buscas = {
        fornecedor: () => buscarFornecedor(comum("fornecedor", textoFornecedor)),
        plano: () => abrirBusca({ ...configBuscaPlanoFinanceiro({ params: { tipo: "O" } }), ...comum("plano", textoPlanoFinanceiro) }),
        centro: () => abrirBusca({ ...configBuscaCentroCusto(), ...comum("centro", textoCentroCusto) }),
    };
    $m.on("click", "[data-buscar]", function () { buscas[$(this).attr("data-buscar")](); });
    $m.on("click", "#btn_gerar_conta", async function () {
        const pendentes = [["fornecedor", "Fornecedor"], ["plano", "Plano financeiro"], ...(padrao.exige_centro ? [["centro", "Centro de custo"]] : [])].filter(([c]) => !escolhido[c]);
        if (pendentes.length) {
            pendentes.forEach(([c]) => $m.find(`#conta_${c}`).addClass("is-invalid"));
            toastr["warning"](`Escolha: ${pendentes.map(([, n]) => n).join(", ")}.`);
            return;
        }
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao("POST", `${API}/${encodeURIComponent(guia.codigo)}/conta_pagar`, escolhido);
        if (!r.ok) { $b.prop("disabled", false); avisarErroApi(r, "Não foi possível gerar a conta"); return; }
        toastr["success"](escapar(r.dados.message));
        $m.one("hidden.bs.modal", () => aoConcluir()).modal("hide");
    });
}

export function itensMenu(r) {
    const ativa = ["RECEBIDA", "GERADA", "PAGA"].includes(r.situacao);
    const motivo = !ativa ? `A guia já foi ${r.situacao === "CANCELADA" ? "cancelada" : "substituída"}.` : r.situacao === "PAGA" ? "A guia já foi paga." : "";
    const semConta = motivo || (r.situacao === "GERADA" ? "A guia já tem conta a pagar." : "");
    return montarItens([
        ["Arquivo", [["abrir-pdf", "fa-file-pdf", "Abrir o PDF"], ["baixar-pdf", "fa-download", "Baixar o PDF"], ["copiar", "fa-barcode", "Copiar código de barras", { indisponivel: r.linha_digitavel ? "" : "A guia foi enviada sem o código de barras." }]]],
        ["Pagamento", [["conta", "fa-file-invoice-dollar", "Gerar conta a pagar", { indisponivel: semConta }], ...(r.titulo ? [["titulo", "fa-external-link-alt", "Abrir a conta a pagar"]] : [])]],
        ["Guia", [["substituir", "fa-exchange-alt", "Enviar guia corrigida", { indisponivel: motivo }], ["cancelar", "fa-ban", "Cancelar", { permissao: "excluir", indisponivel: motivo }], ["excluir", "fa-trash-alt", "Excluir", { indisponivel: r.situacao === "RECEBIDA" && !r.substitui ? "" : "Só é excluída a guia recebida que nunca teve conta a pagar nem corrigiu outra. As demais ficam no histórico: use Cancelar." }]]],
    ], { atributo: "acao-guia", codigo: r.codigo });
}

/** Liga os itens do menu dentro de `raiz`; registro(codigo) devolve a guia; aoConcluir(excluidas) recarrega. */
export function ligarAcoes(raiz, { registro, aoConcluir }) {
    const acoes = {
        "abrir-pdf": (r) => abrirPdf(r), "baixar-pdf": (r) => abrirPdf(r, true), copiar: copiarCodigo,
        conta: (r) => gerarConta(r, () => aoConcluir()),
        titulo: (r) => { location.href = `${base()}/financial/payments/view/${encodeURIComponent(r.titulo.codigo)}`; },
        substituir: (r) => { location.href = `${base()}/${ROTA}/create?substitui=${encodeURIComponent(r.codigo)}`; },
        cancelar: async (r) => { if (await cancelar(r)) aoConcluir(); },
        excluir: async (r) => { if (await excluir([r.codigo])) aoConcluir([r.codigo]); },
    };
    $(raiz).on("click", "[data-acao-guia]", function (e) {
        e.preventDefault();
        const r = registro(String($(this).attr("data-codigo")));
        if (r) acoes[$(this).attr("data-acao-guia")](r);
    });
}
