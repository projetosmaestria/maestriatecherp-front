import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base, moeda, dataBr, qtd } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Ações das notas de débito de antecipações (menu "Mais ações" da linha e da prévia):
 *   Emitir a nota de débito (1053.02): confirma com os itens que vão na nota, grava pela API e oferece transmitir
 *     (mesmo caminho do Gerenciador de faturamentos: POST /faturamentos/transmitir, 033.20);
 *   Dispensar a nota / Cancelar a antecipação (1053.03), com o motivo (mínimo 5 caracteres);
 *   Ver pedido, ver a nota de débito e a nota de venda.
 * Sem a permissão (data-aviso-* na .tela) o item aparece e o clique mostra o aviso; a API confere de novo.
 */

const MOTIVO_SITUACAO = {
    EMITIDA: "A nota de débito desta antecipação já foi emitida.",
    DISPENSADA: "A nota de débito desta antecipação foi dispensada.",
    CANCELADA: "Esta antecipação foi cancelada.",
};

export function menuAcoes(r) {
    const pode = r.pode || {};
    const nota = [
        ["emitir", "fa-file-invoice-dollar", "Emitir nota de débito", { indisponivel: pode.emitir ? "" : MOTIVO_SITUACAO[r.situacao] || "Só a antecipação pendente tem a nota de débito emitida." }],
        ["dispensar", "fa-hand-paper", "Dispensar a nota de débito", { indisponivel: pode.dispensar ? "" : MOTIVO_SITUACAO[r.situacao] || "Só a antecipação pendente pode ser dispensada." }],
        ["cancelar", "fa-ban", "Cancelar a antecipação", {
            permissao: "dispensar",
            indisponivel: pode.cancelar ? "" : r.situacao === "EMITIDA" ? "A nota de débito está emitida: cancele ou estorne a nota de débito antes de cancelar a antecipação." : MOTIVO_SITUACAO[r.situacao] || "",
        }],
    ];
    const ver = [
        ["previa", "fa-columns", "Ver prévia"],
        ["pedido", "fa-shopping-cart", `Ver pedido ${escapar(r.pedido || "")}`, { indisponivel: Number(r.pedido) > 0 ? "" : "A antecipação não tem pedido." }],
        ["nota_debito", "fa-file-invoice", "Ver nota de débito", { indisponivel: Number(r.nota_debito) > 0 ? "" : "A nota de débito ainda não foi emitida." }],
        ["nota_venda", "fa-receipt", "Ver nota de venda", { indisponivel: Number(r.nota_venda) > 0 ? "" : "O pedido ainda não foi faturado." }],
    ];
    return itensMenu([["Nota de débito", nota], ["Consultar", ver]], { atributo: "acao-nd", codigo: r.id });
}

const negado = (acao) => {
    const aviso = avisoPermissao(acao);
    if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6" });
    return !!aviso;
};

/** Motivo (mínimo 5 caracteres, até 255). Devolve o texto ou null (cancelou). */
async function pedirMotivo(titulo, explicacao, botao) {
    const r = await Swal.fire({
        icon: "question", title: titulo, input: "textarea", inputLabel: explicacao, inputPlaceholder: "Escreva o motivo (pelo menos 5 caracteres)",
        inputAttributes: { maxlength: 255, "aria-label": "Motivo" }, showCancelButton: true, confirmButtonText: botao, cancelButtonText: "Voltar",
        confirmButtonColor: "#375265",
        preConfirm: (v) => {
            const t = String(v || "").replace(/\s+/g, " ").trim();
            if (t.length < 5) { Swal.showValidationMessage("Informe o motivo com pelo menos 5 caracteres."); return false; }
            return t;
        },
    });
    return r.isConfirmed ? r.value : null;
}

/** Transmite pelo mesmo caminho do Gerenciador de faturamentos (POST /faturamentos/transmitir, 033.20). */
async function transmitir(nota) {
    if (negado("transmitir")) return;
    Swal.fire({ title: "Transmitindo a nota de débito…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const r = await api_requisicao("POST", "/faturamentos/transmitir", { nota_fiscal_id: nota, xml: false, pdf: false, email: false });
    if (!r.ok) {
        const pendencias = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros.filter((e) => typeof e === "string") : [];
        if (r.status === 422 && pendencias.length) {
            return Swal.fire({ icon: "warning", title: "Corrija antes de transmitir", html: `<ul class="text-left mb-0">${pendencias.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul><small class="text-muted d-block mt-2">Nada foi enviado e a nota continua não transmitida.</small>`, confirmButtonText: "Entendi" });
        }
        return avisarErroApi(r, "Não foi possível transmitir a nota de débito");
    }
    const resposta = r.dados || {};
    if (resposta.erro) {
        const x = await Swal.fire({ icon: "error", title: "A nota de débito não foi autorizada", html: `${escapar(resposta.mensagem || "")}<p class="small mt-2 mb-0">A nota continua gravada: corrija e transmita de novo pelo Gerenciador de faturamentos.</p>`, showCancelButton: true, confirmButtonText: "Abrir a nota", cancelButtonText: "Fechar" });
        if (x.isConfirmed) location.href = `${base()}/financial/billings/view/${encodeURIComponent(nota)}`;
        return;
    }
    Swal.close();
    toastr["success"](`Nota de débito ${nota} transmitida${resposta.situacao === "A" ? " e autorizada" : ""}.`, "Sucesso");
}

/** Emite a nota de débito: confirma (com os itens da prévia), grava e oferece transmitir. Devolve true quando gravou. */
export async function emitir(r) {
    if (negado("emitir")) return false;
    const d = await api_requisicao("GET", `/nota_debito_antecipacao/${r.id}`);
    if (!d.ok) { avisarErroApi(d, "Não foi possível carregar a antecipação"); return false; }
    const previa = (d.dados && d.dados.previa) || { itens: [], problemas: [] };
    if (previa.problemas && previa.problemas.length) {
        await Swal.fire({ icon: "warning", title: "Falta configurar a nota de débito", html: `<ul class="text-left mb-0">${previa.problemas.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>`, confirmButtonText: "Entendi" });
        return false;
    }
    const itens = (previa.itens || []).map((i) => `<tr><td>Produto ${escapar(i.produto)}</td><td class="text-right">${qtd(i.quantidade)}</td><td class="text-right">${moeda(i.valor)}</td><td>${escapar(i.cfop)}</td></tr>`).join("");
    const ok = await Swal.fire({
        icon: "question", title: "Emitir a nota de débito?", width: 640,
        html: `<p class="mb-2">Antecipação de <b>${escapar(r.cliente_nome || d.dados.cliente_nome)}</b>, pedido <b>${escapar(r.pedido)}</b>, recebida em ${escapar(dataBr(r.data_recebimento))}: <b>${moeda(r.valor)}</b>.${Number(r.valor_dispensado) > 0 ? ` ${moeda(r.valor_dispensado)} já faturados em até 5 dias: a nota de débito sai com <b>${moeda(r.valor_nota)}</b>.` : ""}</p>
            ${itens ? `<div class="table-responsive"><table class="table table-sm text-left small mb-2"><thead><tr><th>Item</th><th class="text-right">Qtde.</th><th class="text-right">Valor</th><th>CFOP</th></tr></thead><tbody>${itens}</tbody></table></div>` : ""}
            <p class="small text-muted mb-0">A NF-e de nota de débito (finalidade débito) é gravada com os itens do pedido e o valor recebido rateado. Ela não movimenta estoque nem financeiro e não gera comissão. Depois de gravada, você pode transmitir.</p>`,
        showCancelButton: true, confirmButtonText: "Emitir", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
    });
    if (!ok.isConfirmed) return false;
    const e = await api_requisicao("POST", `/nota_debito_antecipacao/${r.id}/emitir`, {});
    if (!e.ok) {
        const erros = e.dados && Array.isArray(e.dados.erros) ? e.dados.erros.filter((x) => typeof x === "string") : [];
        if (e.status === 422 && erros.length > 1) {
            await Swal.fire({ icon: "warning", title: "Nota de débito não emitida", html: `<ul class="text-left mb-0">${erros.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` });
        } else await avisarErroApi(e, "Nota de débito não emitida");
        return false;
    }
    const n = e.dados || {};
    const avisos = Array.isArray(n.avisos) ? n.avisos : [];
    const fiscal = n.serie && n.serie.modelo && n.serie.modelo !== "00";
    const escolha = await Swal.fire({
        icon: avisos.length ? "warning" : "success", title: "Nota de débito gravada",
        html: `<p class="mb-2">Nota <b>${escapar(n.serie ? n.serie.nome : "")}-${escapar(n.numero)}</b>, total <b>${moeda(n.total)}</b>.</p>
            ${avisos.length ? `<div class="text-left small"><b>Confira:</b><ul class="mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul></div>` : ""}`,
        showDenyButton: true, showCancelButton: !!fiscal, confirmButtonText: fiscal ? "Transmitir agora" : "Abrir a nota", denyButtonText: fiscal ? "Abrir a nota" : "Fechar",
        cancelButtonText: "Depois", confirmButtonColor: "#375265", denyButtonColor: "#6c757d",
    });
    if (escolha.isConfirmed && fiscal) await transmitir(n.nota);
    else if ((escolha.isConfirmed && !fiscal) || (escolha.isDenied && fiscal)) location.href = `${base()}/financial/billings/view/${encodeURIComponent(n.nota)}`;
    return true;
}

async function mudarSituacao(r, acao) {
    if (negado("dispensar")) return false;
    const dispensar = acao === "dispensar";
    const motivo = await pedirMotivo(
        dispensar ? "Dispensar a nota de débito" : "Cancelar a antecipação",
        dispensar ? `Por que a antecipação do pedido ${r.pedido} (${moeda(r.valor)}) não precisa da nota de débito? O motivo fica no histórico.`
            : `Cancelar a antecipação do pedido ${r.pedido} (${moeda(r.valor)}). Ela sai das pendências; o crédito do cliente não muda. O motivo fica no histórico.`,
        dispensar ? "Dispensar" : "Cancelar a antecipação",
    );
    if (motivo === null) return false;
    const x = await api_requisicao("POST", `/nota_debito_antecipacao/${r.id}/${acao}`, { motivo });
    if (!x.ok) { await avisarErroApi(x, dispensar ? "Não foi possível dispensar" : "Não foi possível cancelar"); return false; }
    toastr["success"](dispensar ? "Nota de débito dispensada." : "Antecipação cancelada.", "Sucesso");
    return true;
}

/** Liga os cliques do menu. registro(id) devolve a linha; abrirPrevia(id); aoConcluir() depois de gravar. */
export function ligarAcoes({ registro = () => null, abrirPrevia = () => {}, aoConcluir = () => {} }) {
    $(document).on("click", "[data-acao-nd]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-nd");
        const id = String($(this).data("codigo"));
        const r = registro(id);
        if (!r) return;
        switch (acao) {
            case "previa": abrirPrevia(id); return;
            case "emitir": if (await emitir(r)) aoConcluir(); return;
            case "dispensar":
            case "cancelar": if (await mudarSituacao(r, acao)) aoConcluir(); return;
            case "pedido": window.open(`${base()}/sales/details_view/${encodeURIComponent(r.pedido)}`, "_blank"); return;
            case "nota_debito": location.href = `${base()}/financial/billings/view/${encodeURIComponent(r.nota_debito)}`; return;
            case "nota_venda": location.href = `${base()}/financial/billings/view/${encodeURIComponent(r.nota_venda)}`; return;
            default:
        }
    });
}
