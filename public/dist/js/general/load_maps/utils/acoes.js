import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" dos mapas de carga (linha da grid, prévia e tela do mapa), com o que a situação permite (mapa.acoes,
 * vindo da API, como o menu de contexto do desktop): ver, alterar, marcar como entregue ou aguardando, imprimir e
 * excluir. Sem a permissão (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso; a API confere de novo.
 */

const pode = (r, acao) => !r.acoes || r.acoes.includes(acao);

export function menuAcoes(r) {
    const mapa = [["ver", "fa-eye", "Ver mapa"]];
    if (pode(r, "alterar")) mapa.push(["alterar", "fa-pen", "Alterar"]);
    const situacao = [];
    if (pode(r, "entregar")) situacao.push(["entregar", "fa-truck-loading", "Marcar como entregue"]);
    if (pode(r, "aguardar")) situacao.push(["aguardar", "fa-undo", "Voltar para aguardando entrega"]);
    const grupos = [["Mapa", mapa]];
    if (situacao.length) grupos.push(["Alterar situação para...", situacao]);
    grupos.push(["Visualizar/imprimir", [["imprimir", "fa-print", "Imprimir o mapa"]]]);
    if (pode(r, "excluir")) grupos.push(["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]]);
    return itensMenu(grupos, { atributo: "acao-mapa", codigo: r.codigo });
}

const TEXTOS = {
    entregar: {
        titulo: "Marcar como entregue", botao: "Entregue", cor: "#1e7b34",
        texto: (r) => `Marcar o mapa de carga ${r.codigo} como entregue? Depois de entregue ele não pode ser alterado nem excluído, e os pedidos dele saem de outros mapas que ainda estejam aguardando entrega.`,
    },
    aguardar: {
        titulo: "Voltar para aguardando entrega", botao: "Aguardando", cor: "#1e1d3f",
        texto: (r) => `Voltar o mapa de carga ${r.codigo} para "Aguardando entrega"?`,
    },
};

/** Marca como entregue ou aguardando (com confirmação). Devolve true quando mudou. */
export async function mudarSituacao(acao, r) {
    const t = TEXTOS[acao];
    const ok = await Swal.fire({ icon: "question", title: t.titulo, text: t.texto(r), showCancelButton: true, confirmButtonText: t.botao, cancelButtonText: "Voltar", confirmButtonColor: t.cor });
    if (!ok.isConfirmed) return false;
    const resposta = await api_requisicao("POST", `/mapa_carga/${r.codigo}/${acao}`, {});
    if (!resposta.ok) { avisarErroApi(resposta, "Não foi possível mudar a situação do mapa de carga"); return false; }
    toastr["success"](resposta.dados.message, "Sucesso");
    return true;
}

/** Exclui (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir mapa(s) de carga",
        html: `Excluir definitivamente ${escapar(descricao)}?
            <p class="small text-muted mt-2 mb-0">Os pedidos ficam livres para outro mapa. Só é possível excluir mapas aguardando entrega.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/mapa_carga/${codigos.join(",")}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível excluir"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/**
 * Liga os cliques do menu. registro(codigo) devolve o mapa; aoConcluir() roda depois de mudar ou excluir; imprimir(r)
 * (opcional) abre o modal de impressão da tela do mapa; sem ele, abre a tela do mapa.
 */
export function ligarAcoes({ registro = () => null, aoConcluir, imprimir = null }) {
    $(document).on("click", "[data-acao-mapa]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-mapa");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || { codigo };
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`general/load_maps/view/${codigo}`);
            case "alterar": return url(`general/load_maps/edit/${codigo}`);
            case "imprimir": return imprimir ? imprimir(r) : url(`general/load_maps/view/${codigo}?acao=imprimir`);
            case "entregar": case "aguardar":
                if (await mudarSituacao(acao, r)) aoConcluir({ acao });
                return;
            case "excluir":
                if (await excluir([codigo], `o mapa de carga ${codigo}`)) aoConcluir({ excluido: true });
                return;
            default:
        }
    });
}
