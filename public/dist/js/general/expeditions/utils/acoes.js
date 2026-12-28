import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";
import { abrirGeracaoEtiquetas } from "../../../helpers/etiquetas.js";
import { abrirEntrega } from "./entrega.js";
import { recuperarXmls } from "./recuperar_xml.js";

/*
 * Menu "Mais ações" das expedições (linha da grid, prévia e tela da expedição), com o que a situação permite
 * (expedicao.acoes, vindo da API, como o menu de contexto do desktop): ver, alterar, marcar como entregue (com as notas
 * entregues e as pendentes) ou aguardando, romaneio, canhotos, planilha de roteirização, etiquetas
 * e XML das notas e excluir. Sem a
 * permissão (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso; a API confere de novo.
 */

const pode = (r, acao) => !r.acoes || r.acoes.includes(acao);

export function menuAcoes(r) {
    const expedicao = [["ver", "fa-eye", "Ver expedição"]];
    if (pode(r, "alterar")) expedicao.push(["alterar", "fa-pen", "Alterar"]);
    const situacao = [];
    if (pode(r, "entregar")) situacao.push(["entregar", "fa-truck-loading", "Entregue..."]);
    if (pode(r, "aguardar")) situacao.push(["aguardar", "fa-undo", "Aguardando entrega"]);
    const grupos = [["Expedição", expedicao]];
    if (situacao.length) grupos.push(["Alterar situação para...", situacao]);
    grupos.push(["Visualizar/imprimir", [
        ["imprimir", "fa-print", "Romaneio (PDF)"], ["canhotos", "fa-receipt", "Canhotos das notas (PDF)"], ["roteirizacao", "fa-route", "Planilha de roteirização"], ["etiquetas", "fa-tags", "Etiquetas das notas"],
    ]]);
    grupos.push(["Documento fiscal", [["recuperar-xml", "fa-file-code", "Recuperar XML das notas"]]]);
    if (pode(r, "excluir")) grupos.push(["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]]);
    return itensMenu(grupos, { atributo: "acao-expedicao", codigo: r.codigo });
}

/** Volta para "Aguardando entrega" (com confirmação). Devolve true quando mudou. */
export async function aguardar(r) {
    const ok = await Swal.fire({
        icon: "question", title: "Voltar para aguardando entrega",
        html: `Voltar a expedição ${escapar(r.codigo)} para "Aguardando entrega"?
            <p class="small text-muted mt-2 mb-0">As quantidades expedidas voltam a separadas e o estoque baixado na entrega volta ao setor. O rastreio das notas e as notas tiradas na entrega não voltam.</p>`,
        showCancelButton: true, confirmButtonText: "Aguardando", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!ok.isConfirmed) return false;
    const resposta = await api_requisicao("POST", `/expedicoes/${r.codigo}/aguardar`, {});
    if (!resposta.ok) { avisarErroApi(resposta, "Não foi possível mudar a situação da expedição"); return false; }
    toastr["success"](resposta.dados.message, "Sucesso");
    return true;
}

/** Exclui (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir expedição(ões)",
        html: `Excluir definitivamente ${escapar(descricao)}?
            <p class="small text-muted mt-2 mb-0">As notas ficam livres para outra expedição. Só é possível excluir expedições aguardando entrega.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/expedicoes/${codigos.join(",")}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível excluir"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Notas da expedição (da tela ou da API); null quando não carregou ou não há notas (já avisado). */
async function notasDa(r) {
    let notas = r.notas;
    if (!notas) {
        const resposta = await api_requisicao("GET", `/expedicoes/${r.codigo}`);
        if (!resposta.ok) { avisarErroApi(resposta, "Não foi possível carregar as notas da expedição"); return null; }
        notas = resposta.dados.notas;
    }
    if (!notas.length) { toastr["info"]("A expedição não tem notas."); return null; }
    return notas;
}

/** Etiquetas das notas da expedição (o Visualizar/imprimir > Etiquetas do desktop), pelo configurador de etiquetas. */
async function etiquetas(r) {
    const notas = await notasDa(r);
    if (!notas) return;
    abrirGeracaoEtiquetas({ origem: "FATURAMENTO", ids: notas.map((n) => n.codigo), titulo: `Etiquetas da expedição ${r.codigo}` });
}

/** Liga os cliques do menu. registro(codigo) devolve a expedição; aoConcluir() roda depois de mudar ou excluir. */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-expedicao]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-expedicao");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || { codigo };
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`general/expeditions/view/${codigo}`);
            case "alterar": return url(`general/expeditions/edit/${codigo}`);
            case "imprimir": return window.open(`${base()}/general/expeditions/imprimir/${codigo}`, "_blank");
            case "roteirizacao": return window.open(`${base()}/general/expeditions/roteirizacao/${codigo}`, "_blank");
            case "canhotos": return window.open(`${base()}/general/expeditions/canhotos/${codigo}`, "_blank");
            case "etiquetas": return etiquetas(r);
            case "recuperar-xml": {
                const notas = await notasDa(r);
                if (notas) recuperarXmls(codigo, notas);
                return;
            }
            case "entregar":
                if (await abrirEntrega(r)) aoConcluir({ acao });
                return;
            case "aguardar":
                if (await aguardar(r)) aoConcluir({ acao });
                return;
            case "excluir":
                if (await excluir([codigo], `a expedição ${codigo}`)) aoConcluir({ excluido: true });
                return;
            default:
        }
    });
}
