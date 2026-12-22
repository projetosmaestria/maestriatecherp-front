import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirTelaFiltrada, base, consultar, dataBr, escapar, falhou, itensMenu as montarItens, janela, tabela } from "../../../helpers/acoes_registro.js";
import { seloSituacao, textoTotais, valorDc } from "./listagem.js";
import { estornarExtra, janelaFaturarExtras } from "./faturar.js";

/*
 * Menu "Mais ações" do extra do Shopping (linha da listagem e prévia): abrir o box, o locatário e a nota, histórico do
 * box, ver o lote, faturar (707.07) e estornar (707.08) o extra individual, copiar (179.02) e excluir o lote inteiro (179.05).
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-* da .tela); a API confere de novo.
 */

const extras = new Map();
let aoExcluir = null;
let aoFaturar = null;

export const configurarAcoes = ({ depoisDeExcluir, depoisDeFaturar }) => { aoExcluir = depoisDeExcluir || null; aoFaturar = depoisDeFaturar || null; };
export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    extras.set(String(r.codigo), { ...(extras.get(String(r.codigo)) || {}), ...r });
}

export function itensMenu(r) {
    lembrar(r);
    const se = (condicao, motivo) => (condicao ? {} : { indisponivel: motivo });
    const comLote = se(r.lote > 0, "Este extra não tem lote: foi lançado antes de existir o controle por lote.");
    return montarItens([
        ["Consultar", [
            ["box", "fa-store-alt", "Abrir box", se(r.box_excluido !== "S" && r.tipo_imovel !== "S", "O box deste extra não está mais no cadastro.")],
            ["locatario", "fa-user", "Abrir locatário", se(r.locatario > 0, "O box não tem locação ativa na empresa deste extra.")],
            ["historico", "fa-history", "Histórico do box", se(r.box > 0, "Este extra não tem box.")],
            ["lote", "fa-layer-group", "Ver o lote", comLote],
            ["nota", "fa-file-invoice", "Abrir a nota", se(r.situacao === "F" && r.nota, r.situacao === "F" ? "A nota deste extra não está mais no cadastro." : "O extra ainda não foi faturado.")],
        ]],
        ["Faturamento", [
            ["faturar", "fa-file-invoice-dollar", "Faturar extras do box", se(r.tipo === "M" && r.situacao === "A", r.tipo === "M" ? "O extra já foi faturado." : "Só o extra individual é faturado à parte. Este é cobrado na ordem de faturamento.")],
            ["estornar", "fa-undo", "Estornar faturamento", se(r.tipo === "M" && r.situacao === "F", r.tipo === "M" ? "O extra ainda não foi faturado." : "Este extra é estornado junto com a ordem de faturamento.")],
        ]],
        ["Ações", [
            ["copiar", "fa-copy", "Copiar o extra"],
            ["excluir-lote", "fa-trash-alt", "Excluir o lote inteiro", comLote],
        ]],
    ], { atributo: "acao-extra", codigo: r.codigo });
}

async function verLote(r) {
    const $m = janela(`Lote ${escapar(r.lote)}`, "Extras lançados juntos");
    try {
        const l = await consultar(`/shp_extra/lote/${encodeURIComponent(r.lote)}`);
        const linhas = l.registros.map((x) => `<tr>
            <td><a href="${base()}/realty/shopping_extras/view/${encodeURIComponent(x.codigo)}">${escapar(x.numero)}</a></td>
            <td>${escapar(x.box_nome)}</td><td>${escapar(x.servico_nome)}</td><td class="text-right grid-numero">${escapar(x.parcela)}</td>
            <td class="text-nowrap">${dataBr(x.vencimento) || "Sem vencimento"}</td><td class="text-nowrap">${seloSituacao(x)}</td><td class="text-right text-nowrap">${valorDc(x)}</td></tr>`);
        $m.find(".modal-body").html(`<p class="mb-2">${l.quantidade} ${l.quantidade === 1 ? "extra" : "extras"} em ${l.boxes.length} ${l.boxes.length === 1 ? "box" : "boxes"} · ${textoTotais(l.totais)}</p>
            ${l.fora ? `<div class="alert alert-info py-2">Mais ${l.fora} extra(s) deste lote são de empresa não liberada para você.</div>` : ""}
            ${tabela([["Extra"], ["Box"], ["Serviço"], ["Parcela", true], ["Vencimento"], ["Situação"], ["Valor", true]], linhas, "Lote vazio.")}`);
    } catch (e) { falhou($m, e); }
}

async function excluirLote(r) {
    const lote = await api_requisicao("GET", `/shp_extra/lote/${encodeURIComponent(r.lote)}`);
    if (!lote.ok) return avisarErroApi(lote, "Não foi possível carregar o lote");
    const l = lote.dados;
    if (l.fechados || l.fora) {
        return Swal.fire({
            icon: "warning", title: "O lote não pode ser excluído",
            text: l.fora ? `O lote ${l.lote} tem ${l.fora} extra(s) de empresa não liberada para você.`
                : `${l.fechados} de ${l.quantidade} extras do lote ${l.lote} já estão em ordem de faturamento ou em nota. Os que estão em aberto podem ser removidos um a um.`,
        });
    }
    const confirma = await Swal.fire({
        icon: "warning", title: `Excluir o lote ${l.lote}?`,
        html: `Serão excluídos definitivamente <b>${l.quantidade} ${l.quantidade === 1 ? "extra" : "extras"}</b> de ${escapar(l.boxes.slice(0, 8).join(", "))}${l.boxes.length > 8 ? ` e mais ${l.boxes.length - 8}` : ""}.<br><small class="text-muted">${textoTotais(l.totais)}</small>`,
        showCancelButton: true, confirmButtonText: "Excluir o lote", cancelButtonText: "Cancelar", confirmButtonColor: "#c82333",
    });
    if (!confirma.isConfirmed) return;
    const resultado = await api_requisicao("DELETE", `/shp_extra/lote/${encodeURIComponent(l.lote)}`);
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível excluir o lote");
    toastr["success"](resultado.dados.message, "Sucesso");
    if (aoExcluir) aoExcluir();
}

export function ligarAcoesExtra() {
    $(document).on("click", "[data-acao-extra]", function (e) {
        e.preventDefault();
        const r = extras.get(String($(this).data("codigo")));
        if (!r) return;
        switch ($(this).data("acao-extra")) {
            case "box": location.href = `${base()}/realty/properties/view/${encodeURIComponent(r.box)}`; break;
            case "locatario": location.href = `${base()}/general/clients/view/${encodeURIComponent(r.locatario)}`; break;
            // Todo o período: o histórico abre, por padrão, do início do ano até hoje
            case "historico": abrirTelaFiltrada({
                chave: "historico_boxes", rota: "realty/box_history", filtros: { inicio: "", fim: "" },
                condicao: { op: "E", itens: [{ campo: "box_codigo", operador: "igual", valor: r.box }] },
            }); break;
            case "lote": verLote(r); break;
            case "nota": location.href = `${base()}/financial/billings/view/${encodeURIComponent(r.nota_codigo)}`; break;
            case "faturar": janelaFaturarExtras({ extra: r.codigo, aoConcluir: () => aoFaturar && aoFaturar(r.codigo) }); break;
            case "estornar": estornarExtra(r, () => aoFaturar && aoFaturar(r.codigo)); break;
            case "copiar": location.href = `${base()}/realty/shopping_extras/create?copiar=${encodeURIComponent(r.codigo)}`; break;
            case "excluir-lote": excluirLote(r); break;
            default: break;
        }
    });
}
