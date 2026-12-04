import { escapar, itensMenu as montarItens, base } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { buscarNota, textoNota as textoDaNota } from "../../../helpers/buscas/nota.js";

/*
 * Menu "Mais ações" da ocorrência (linha da grid e rodapé da prévia):
 *   Abrir a nota / Abrir o pedido   telas do Maestria ERP já existentes
 *   Ocorrências desta nota          filtra a grid pela nota (toda a sequência informada pelas transportadoras)
 *   Ocorrências deste arquivo       filtra a grid pelo arquivo importado
 *   Vincular à nota                 pendente (nota não encontrada, mais de uma nota ou empresa não encontrada): escolhe a
 *                                   nota pela busca compartilhada de notas e aplica o efeito (POST /:id/vincular, 486.03)
 *   Reprocessar                     procura de novo a nota (POST /reprocessar, 486.03)
 * Avisos de permissão gravados na .tela pela view (data-aviso-vincular); a API confere de novo.
 */

const ocorrencias = new Map();
export function lembrar(o) {
    if (o && o.id !== undefined) ocorrencias.set(String(o.id), { ...(ocorrencias.get(String(o.id)) || {}), ...o });
}
export const lembrada = (id) => ocorrencias.get(String(id));

export function itensMenu(o) {
    lembrar(o);
    const consultar = [];
    if (o.nota_id) consultar.push(["abrir-nota", "fa-file-invoice", "Abrir a nota"]);
    if (o.pedido_id) consultar.push(["abrir-pedido", "fa-shopping-cart", "Abrir o pedido"]);
    if (o.nota_id) consultar.push(["filtrar-nota", "fa-stream", "Ocorrências desta nota"]);
    consultar.push(["filtrar-arquivo", "fa-file-alt", "Ocorrências deste arquivo"]);
    const grupos = [["Consultar", consultar]];
    if (o.situacao !== "A") grupos.push(["Pendência", [["vincular", "fa-link", "Vincular à nota"], ["reprocessar", "fa-sync-alt", "Procurar a nota de novo"]]]);
    // Sem Vincular/reprocessar (486.03) os itens aparecem e o clique mostra o aviso (data-aviso-vincular/-reprocessar na .tela)
    return montarItens(grupos, { atributo: "acao-ocorrencia", codigo: o.id });
}

/** Mensagem da API (pode ter <br>) segura para o Swal. */
export const mensagemHtml = (m) => escapar(m).replace(/&lt;br\s*\/?&gt;/gi, "<br>");

async function avisar(r, titulo) {
    if (r.status === 409 || r.status === 422) {
        return Swal.fire({ icon: "warning", title: titulo, html: mensagemHtml(r.mensagem || "Revise e tente novamente."), confirmButtonColor: "#1e1d3f" });
    }
    return avisarErroApi(r, titulo);
}

/** Vincular à nota: busca compartilhada de notas (da empresa da ocorrência, quando conhecida) e confirmação. */
export function vincular(o, aoConcluir) {
    const aviso = avisoPermissao("vincular");
    if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    buscarNota({
        titulo: `Vincular a ocorrência à nota ${o.numero_nf || ""}`,
        params: o.filial ? { filial: o.filial } : {},
        aoSelecionar: async (nota) => {
            const confirmacao = await Swal.fire({
                icon: "question",
                title: "Vincular à nota?",
                html: `A ocorrência <strong>${escapar(o.descricao)}</strong> de ${escapar(o.data_hora ? o.data_hora.slice(0, 16).split(" ").map((p, i) => (i ? p : p.split("-").reverse().join("/"))).join(" ") : "")}
                    será ligada à <strong>${escapar(textoDaNota(nota))}</strong> e o efeito dela será aplicado (${escapar(o.efeito_texto || o.efeito)}).`,
                showCancelButton: true,
                confirmButtonText: "Vincular",
                cancelButtonText: "Cancelar",
                confirmButtonColor: "#1e1d3f",
            });
            if (!confirmacao.isConfirmed) return;
            const r = await api_requisicao("POST", `/ocorrencias_entrega/${encodeURIComponent(o.id)}/vincular`, { nota: nota.codigo });
            if (!r.ok) return avisar(r, "Não foi possível vincular");
            toastr.success(r.dados.message || "Ocorrência vinculada.");
            if (aoConcluir) aoConcluir();
        },
    });
}

// Pendente que continuou sem nota, como o usuário a conhece: nota/série do arquivo e a ocorrência (nunca o código interno)
const linhaContinua = (c) => `<div>• ${c.nota ? `Nota ${escapar(c.nota)}` : "Ocorrência"}${c.descricao ? ` — ${escapar(c.descricao)}` : ""}: ${escapar(c.mensagem || "")}</div>`;

/** Reprocessar: procura de novo a nota das pendentes (as já aplicadas são ignoradas pela API). */
export async function reprocessar(ids, aoConcluir) {
    const aviso = avisoPermissao("reprocessar");
    if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    if (!ids.length) return;
    const r = await api_requisicao("POST", "/ocorrencias_entrega/reprocessar", { ids: ids.map(Number) });
    if (!r.ok) return avisar(r, "Não foi possível reprocessar");
    const continuam = Array.isArray(r.dados.continuam) ? r.dados.continuam : [];
    await Swal.fire({
        icon: r.dados.aplicadas ? "success" : "info",
        title: r.dados.aplicadas ? (Number(r.dados.aplicadas) === 1 ? "Ocorrência vinculada" : "Ocorrências vinculadas") : "Nenhuma nota encontrada",
        html: `${escapar(r.dados.message || "")}${continuam.length ? `<div class="text-left small mt-2">${continuam.slice(0, 10).map(linhaContinua).join("")}${continuam.length > 10 ? `<div>… e mais ${continuam.length - 10}</div>` : ""}</div>` : ""}`,
        confirmButtonColor: "#1e1d3f",
    });
    if (aoConcluir) aoConcluir();
}

/** Liga os cliques do menu (grid e prévia). `filtrar({ nota | arquivo, rotulo })` aplica o filtro na tela. */
export function ligarAcoes({ recarregar, filtrar }) {
    $(document).on("click", "[data-acao-ocorrencia]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-ocorrencia");
        const o = lembrada($(this).data("codigo"));
        if (!o) return;
        if (acao === "abrir-nota") location.href = `${base()}/financial/billings/view/${encodeURIComponent(o.nota_id)}`;
        else if (acao === "abrir-pedido") location.href = `${base()}/sales/details_view/${encodeURIComponent(o.pedido_id)}`;
        else if (acao === "filtrar-nota") filtrar({ nota: o.nota_id, rotulo: `nota ${o.numero_nf}` });
        else if (acao === "filtrar-arquivo") filtrar({ arquivo: o.arquivo_id, rotulo: `arquivo ${o.nome_arquivo || o.arquivo_id}` });
        else if (acao === "vincular") vincular(o, recarregar);
        else if (acao === "reprocessar") reprocessar([o.id], recarregar);
    });
}
