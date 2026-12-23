import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, qtd, janela, tabela } from "../../../helpers/acoes_registro.js";
import { distribuirLotes, resumoLotes } from "../../../helpers/buscas/lote_serie.js";

/*
 * Separar estoque da ordem de produção aberta (424.05), do menu "Mais ações": reserva os lotes/séries dos componentes que
 * controlam lote. O separado não fica disponível para outras ordens nem para a separação de pedidos e é o primeiro a ser
 * usado no ajuste de empenho e no encerramento; o estoque não muda. A API confere tudo de novo
 * (services/ppcp/separacao_estoque.js).
 *   separarEstoque(op, { titulo, depois })   titulo já escapado; depois() quando algo foi gravado
 */

const COR = "#1e1d3f";

export async function separarEstoque(op, { titulo, depois }) {
    const rota = `/ordens_producao/${encodeURIComponent(op.codigo)}/separacao`;
    const r = await api_requisicao("GET", rota);
    if (!r.ok) return avisarErroApi(r, "Separar estoque");
    const d = r.dados;
    if (!d.componentes.length) {
        return Swal.fire({
            icon: "info", title: "Nada para separar", confirmButtonColor: COR,
            text: "A separação reserva lotes e séries, e nenhum componente desta ordem controla lote/série (Cadastro de produtos > Controla lote/série).",
        });
    }
    const novos = new Map(); // índice → lotes escolhidos agora
    const lotesDe = (i) => novos.get(i) || d.componentes[i].lotes;
    const somar = (lotes) => Math.round(lotes.reduce((s, l) => s + Number(l.quantidade || 0), 0) * 1e7) / 1e7;
    const jaSeparado = d.componentes.some((c) => c.separado > 0);

    const $m = janela("Separar estoque", titulo, "modal-lg");
    const desenhar = () => {
        const linhas = d.componentes.map((c, i) => {
            const separado = somar(lotesDe(i));
            const classe = separado <= 0 ? "badge-light border" : separado < c.previsto ? "badge-warning" : "badge-success";
            const bloqueio = !c.setor ? "Informe o setor do componente no ajuste de empenho antes de separar." : c.setor_liberado ? "" : `Você não tem acesso ao setor ${c.setor_nome || c.setor}, de onde sai este componente.`;
            return `<tr><td><div class="grid-titulo">${escapar(c.descricao)}</div>
                <div class="grid-subtitulo">Cód. ${escapar(c.produto)} · ${escapar(c.setor_nome || (c.setor ? `Setor ${c.setor}` : "Sem setor"))}</div>
                <div class="small mt-1">${separado > 0 ? escapar(resumoLotes(lotesDe(i))) : '<span class="text-muted">Nenhum lote separado</span>'}</div></td>
                <td class="text-right grid-numero text-nowrap">${qtd(c.previsto)} ${escapar(c.unidade)}</td>
                <td class="text-right grid-numero"><span class="badge ${classe}">${qtd(separado)}</span></td>
                <td class="text-right"><button type="button" class="btn btn-outline-secondary btn-sm sep-lotes" data-i="${i}" ${bloqueio ? `data-bloqueio="${escapar(bloqueio)}"` : ""} aria-label="Escolher lotes de ${escapar(c.descricao)}"><i class="fas fa-layer-group"></i><span class="d-none d-lg-inline ml-1">Lotes</span></button></td></tr>`;
        });
        $m.find("#sep_tabela").html(tabela([["Componente"], ["Previsto", 1], ["Separado", 1], ["", 1]], linhas, ""));
        $m.find("#btn_gravar_separacao").prop("disabled", !novos.size);
    };
    $m.find(".modal-body").html(`
        <p class="small">Os lotes separados ficam <strong>reservados para esta ordem</strong>: outras ordens e a separação de pedidos não os usam. O estoque só muda no encerramento, que usa primeiro estes lotes.</p>
        <div id="sep_tabela"></div>
        ${d.sem_lote ? `<p class="small text-muted mt-2 mb-0">${d.sem_lote === 1 ? "1 componente não aparece porque não controla" : `${d.sem_lote} componentes não aparecem porque não controlam`} lote/série.</p>` : ""}`);
    $m.find(".modal-footer").prepend(`${jaSeparado ? '<button type="button" class="btn btn-outline-danger mr-auto" id="btn_limpar_separacao"><i class="fas fa-eraser mr-1"></i>Limpar separação</button>' : ""}
        <button type="button" class="btn btn-primary" id="btn_gravar_separacao" disabled><i class="fas fa-check mr-1"></i>Gravar separação</button>`);
    desenhar();

    $m.on("click", ".sep-lotes", async function () {
        const aviso = $(this).data("bloqueio");
        if (aviso) return Swal.fire({ icon: "warning", title: "Setor do componente", text: aviso, confirmButtonColor: COR });
        const i = Number($(this).data("i"));
        const c = d.componentes[i];
        const lista = await distribuirLotes({
            produto: { codigo: c.produto, descricao: c.descricao }, quantidade: c.previsto, unidade: c.unidade, setor: c.setor, entSai: "S",
            lotes: lotesDe(i), ordem: { producao: op.codigo, item: c.item }, parcial: { acima: d.separar_acima },
        });
        if (!lista) return;
        novos.set(i, lista);
        desenhar();
    });

    const concluir = (resposta, tituloAviso) => {
        $m.modal("hide");
        toastr["success"](resposta.mensagem, tituloAviso);
        depois();
    };
    $m.on("click", "#btn_gravar_separacao", async function () {
        $(this).prop("disabled", true);
        const g = await api_requisicao("PUT", rota, {
            componentes: [...novos].map(([i, lotes]) => ({
                item: d.componentes[i].item, produto: d.componentes[i].produto, lotes: lotes.map((l) => ({ lote_serie_id: l.lote_serie_id, quantidade: l.quantidade })),
            })),
        });
        if (!g.ok) { $(this).prop("disabled", false); return avisarErroApi(g, "Separação não gravada"); }
        concluir(g, "Estoque separado");
    });
    $m.on("click", "#btn_limpar_separacao", async () => {
        const resp = await Swal.fire({
            icon: "warning", title: "Limpar a separação?", text: "Todos os lotes separados para esta ordem voltam a ficar disponíveis.",
            showCancelButton: true, confirmButtonText: "Limpar", cancelButtonText: "Cancelar", confirmButtonColor: "#c82333",
        });
        if (!resp.isConfirmed) return;
        const l = await api_requisicao("DELETE", rota);
        if (!l.ok) return avisarErroApi(l, "Separação não retirada");
        concluir(l, "Separação retirada");
    });
}
