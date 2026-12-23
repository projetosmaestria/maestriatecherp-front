import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, qtd, janela, tabela } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { distribuirLotes, informarLotesPendentes, resumoLotes } from "../../../helpers/buscas/lote_serie.js";

/*
 * Encerramento parcial da ordem de produção (424.08) e o estorno dele (424.09), do menu "Mais ações".
 * A API confere e grava tudo numa transação (services/ppcp/encerramento_parcial.js).
 *   encerrarParcial(op, { titulo, encerrarOrdem, depois })   titulo já escapado; encerrarOrdem abre o encerramento normal
 *   estornarParcial(op, { titulo, depois })
 */

const COR = "#375265";
const rota = (op, fim = "") => `/ordens_producao/${encodeURIComponent(op.codigo)}/encerramento_parcial${fim}`;
const dataHora = (d, h) => (d ? `${d.split("-").reverse().join("/")}${h ? ` ${h}` : ""}` : "—");

/** A última operação já produziu a ordem toda: o caminho é o encerramento normal (com a permissão dele). */
async function ordemCompleta(r, encerrarOrdem) {
    const resp = await Swal.fire({
        icon: "info", title: "A ordem já está completa", text: r.mensagem, showCancelButton: true, confirmButtonText: "Encerrar ordem", cancelButtonText: "Fechar", confirmButtonColor: COR,
    });
    if (!resp.isConfirmed) return;
    const aviso = avisoPermissao("encerrar");
    if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    encerrarOrdem();
}

export async function encerrarParcial(op, { titulo, encerrarOrdem, depois }) {
    const r = await api_requisicao("GET", rota(op));
    if (!r.ok) return r.dados && r.dados.encerrar_ordem ? ordemCompleta(r, encerrarOrdem) : avisarErroApi(r, "Encerramento parcial");
    const d = r.dados;
    const un = escapar(d.produto.unidade || "");
    const lotes = new Map(); // apontamento → lotes informados
    const setorHtml = d.setor_acabado.escolher
        ? `<select id="parcial_setor" class="form-control form-control-sm d-inline-block w-auto" aria-label="Setor do produto acabado"><option value="0">Escolha o setor</option>${d.setores.map((s) => `<option value="${s.codigo}"${Number(s.codigo) === Number(d.setor_acabado.sugestao) ? " selected" : ""}>${escapar(s.nome)}</option>`).join("")}</select>`
        : `<strong>${escapar(d.setor_acabado.nome || `Setor ${d.setor_acabado.codigo}`)}</strong>`;
    const linhas = d.apontamentos.map((a) => `
        <tr><td class="text-nowrap grid-numero">${dataHora(a.data, a.hora)}</td>
        <td class="text-right grid-numero">${qtd(a.produzido)} ${un}</td>
        ${d.produto.lote_serie ? `<td><span class="small text-muted mr-2" data-lotes-de="${a.id}">não informados</span><button type="button" class="btn btn-outline-secondary btn-sm parcial-lotes" data-id="${a.id}"><i class="fas fa-layer-group mr-1"></i>Lotes</button></td>` : ""}</tr>`);

    const $m = janela("Encerramento parcial", titulo, "modal-lg");
    $m.find(".modal-body").html(`
        <p class="small">O que já foi produzido na última operação <strong>entra no estoque agora</strong>, e a ordem continua aberta. Os componentes só saem do estoque no encerramento da ordem.</p>
        ${tabela([["Apontado em"], ["Produzido", 1], ...(d.produto.lote_serie ? [["Lotes/séries"]] : [])], linhas, "")}
        <div class="pd-linha mt-3"><span>Quantidade da ordem</span><span>${qtd(d.quantidade)} ${un}</span></div>
        ${d.encerrado_parcial > 0 ? `<div class="pd-linha"><span>Já encerrado parcialmente</span><span>${qtd(d.encerrado_parcial)} ${un}</span></div>` : ""}
        <div class="pd-linha"><span>Entra no estoque agora</span><span><strong>${qtd(d.a_encerrar)} ${un}</strong></span></div>
        <div class="pd-linha"><span>Setor do produto acabado</span><span>${setorHtml}</span></div>
        <div class="pd-linha"><span>Custo unitário previsto</span><span>${Number(d.custo_unitario).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span></div>
        <p class="small text-muted mt-2 mb-0">O custo médio do produto não muda agora: ele é tratado no encerramento da ordem.</p>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="btn_confirmar_parcial"><i class="fas fa-adjust mr-1"></i>Encerrar parcialmente</button>');

    const setor = () => (d.setor_acabado.escolher ? Number($m.find("#parcial_setor").val() || 0) : d.setor_acabado.codigo);
    const guardar = (id, lista) => { lotes.set(id, lista); $m.find(`[data-lotes-de=${id}]`).text(resumoLotes(lista)); };
    const pedirLotes = async (a) => {
        const lista = await distribuirLotes({ produto: d.produto, quantidade: a.produzido, unidade: d.produto.unidade || "", setor: setor(), entSai: "E", lotes: lotes.get(a.id) || [] });
        if (lista) guardar(a.id, lista);
        return !!lista;
    };
    $m.on("click", ".parcial-lotes", function () { pedirLotes(d.apontamentos.find((a) => a.id === Number($(this).data("id")))); });
    $m.on("click", "#btn_confirmar_parcial", async () => {
        if (!setor()) return Swal.fire({ icon: "warning", title: "Escolha o setor do produto acabado", confirmButtonColor: COR });
        if (d.produto.lote_serie) {
            for (const a of d.apontamentos) if (!lotes.has(a.id) && !(await pedirLotes(a))) return;
        }
        const gravar = () => api_requisicao("POST", rota(op), {
            setor_acabado: setor(), apontamentos: d.apontamentos.map((a) => a.id), lotes: [...lotes].map(([apontamento, lista]) => ({ apontamento, lotes: lista })),
        });
        let g = await gravar();
        if (g.status === 422 && g.dados && Array.isArray(g.dados.lotes_necessarios)) {
            const informados = await informarLotesPendentes(g.dados.lotes_necessarios);
            if (!informados) return;
            informados.forEach((x) => guardar(Number(x.item), x.lotes));
            g = await gravar();
        }
        if (!g.ok) return avisarErroApi(g, "Encerramento parcial não realizado");
        $m.modal("hide");
        toastr["success"](g.mensagem, "Encerramento parcial");
        depois();
    });
}

export async function estornarParcial(op, { titulo, depois }) {
    const r = await api_requisicao("GET", rota(op, "/estorno"));
    if (!r.ok) return avisarErroApi(r, "Estornar encerramento parcial");
    const d = r.dados;
    const resp = await Swal.fire({
        icon: "warning", title: "Estornar o último encerramento parcial?",
        html: `<p class="mb-2">${titulo}</p>
            <p class="small text-left mb-2"><strong>${qtd(d.quantidade)} ${escapar(d.unidade)}</strong> saem do estoque do setor <strong>${escapar(d.setor.nome || d.setor.codigo)}</strong> (entrada de ${dataHora(d.data, d.hora)}).${d.lotes.length ? ` Lotes/séries: ${escapar(resumoLotes(d.lotes))}.` : ""}</p>
            <p class="small text-left text-muted mb-0">O apontamento continua na ordem e pode ser encerrado de novo.${d.restantes > 0 ? ` O estorno é de um apontamento por vez: ainda ${d.restantes === 1 ? "fica 1 encerramento parcial" : `ficam ${d.restantes} encerramentos parciais`}.` : ""}</p>`,
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Cancelar", confirmButtonColor: "#c82333",
    });
    if (!resp.isConfirmed) return;
    const e = await api_requisicao("POST", rota(op, "/estorno"), { apontamento: d.apontamento });
    if (!e.ok) return avisarErroApi(e, "Estorno não realizado");
    toastr["success"](e.mensagem, "Estornado");
    depois();
}
