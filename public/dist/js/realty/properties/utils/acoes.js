import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { janelaFaturarExtras } from "../../shopping_extras/utils/faturar.js";
import { escapar, moeda, dataBr, itensMenu as montarItens, janela, consultar, falhou, tabela } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" do imóvel (linha da listagem e prévia), com as ações do menu de contexto da consulta de imóveis
 * do SAX desktop (u_consultaboxes.pas) que fazem sentido na web:
 *   - Histórico de reajustes (454.01) e Histórico do box (705.01, só com o módulo Shopping), em janela;
 *   - Ativar/Inativar (445.03; a API não inativa imóvel com contrato de locação ativo).
 *   - Faturar extras do box (707.07, só com o módulo Shopping): os extras individuais em aberto, numa nota só.
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela).
 */

const imoveis = new Map();
let shopping = false;
let aoMudar = null;

/** Informa se o cliente tem o módulo Shopping e o que fazer depois de ativar/inativar (recarregar a grid). */
export function configurarAcoes({ comShopping, depoisDeMudar }) {
    shopping = !!comShopping;
    aoMudar = depoisDeMudar || null;
}

export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    imoveis.set(String(r.codigo), { ...(imoveis.get(String(r.codigo)) || {}), ...r });
}

export function itensMenu(r) {
    lembrar(r);
    const consultas = [["reajustes", "fa-chart-line", "Histórico de reajustes"]];
    if (shopping) consultas.push(["historico", "fa-history", "Histórico do box"]);
    const grupos = [
        ["Consultar", consultas],
        ["Ações", [...(shopping ? [["faturar-extras", "fa-file-invoice-dollar", "Faturar extras do box"]] : []), r.ativo === "N" ? ["situacao", "fa-toggle-on", "Ativar imóvel"] : ["situacao", "fa-toggle-off", "Inativar imóvel"]]],
    ];
    return montarItens(grupos, { atributo: "acao-imovel", codigo: r.codigo });
}

const titulo = (r) => `Cód. ${escapar(r.codigo)} · ${escapar(r.identificacao || "")}`;

async function reajustes(r) {
    const $m = janela("Histórico de reajustes", `${titulo(r)} · reajustes do aluguel calculados para o imóvel`, "modal-lg");
    let d;
    try { d = await consultar(`/imovel/${encodeURIComponent(r.codigo)}/reajustes`); } catch (erro) { return falhou($m, erro); }
    const linhas = d.data.map((x) => `<tr>
        <td class="text-nowrap">${dataBr(x.data) || "—"}</td>
        <td class="grid-numero">${escapar(x.locacao || "")}</td>
        <td class="text-right grid-numero">${moeda(x.anterior)}</td>
        <td class="text-right grid-numero">${moeda(x.reajustado)}</td>
        <td class="text-right grid-numero">${x.indice === null ? "—" : `${Number(x.indice).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%`}</td>
        <td>${x.definitivo === "S" ? '<span class="badge badge-success">Definitivo</span>' : '<span class="badge badge-warning">Prévia</span>'}</td>
        <td>${escapar(x.observacao)}</td></tr>`);
    $m.find(".modal-body").html(tabela([["Data"], ["Locação"], ["Valor anterior", 1], ["Valor reajustado", 1], ["Índice", 1], ["Situação"], ["Observação"]], linhas, "Nenhum reajuste calculado para este imóvel."));
}

async function historico(r) {
    const $m = janela("Histórico do box", `${titulo(r)} · mudanças de coeficientes, sócio e loja`, "modal-lg");
    let d;
    try { d = await consultar(`/imovel/${encodeURIComponent(r.codigo)}/historico`); } catch (erro) { return falhou($m, erro); }
    const linhas = d.data.map((x) => `<tr><td class="text-nowrap">${dataBr(x.data) || "—"} ${escapar(x.hora || "")}</td><td>${escapar(x.historico)}</td><td class="grid-numero">${escapar(x.usuario || "")}</td></tr>`);
    $m.find(".modal-body").html(tabela([["Data"], ["Histórico"], ["Usuário"]], linhas, "Nenhuma mudança registrada no histórico do box."));
}

async function mudarSituacao(r) {
    const inativar = r.ativo !== "N";
    const confirma = await Swal.fire({
        icon: "question",
        title: inativar ? "Inativar o imóvel?" : "Ativar o imóvel?",
        html: `${escapar(r.identificacao || "")} (cód. ${escapar(r.codigo)})${inativar ? "<br><small class=\"text-muted\">Imóvel inativo não aparece para novas locações. Imóvel com contrato de locação ativo não pode ser inativado.</small>" : ""}`,
        showCancelButton: true,
        confirmButtonText: inativar ? "Inativar" : "Ativar",
        cancelButtonText: "Cancelar",
    });
    if (!confirma.isConfirmed) return;
    const resultado = await api_requisicao("PUT", `/imovel/${encodeURIComponent(r.codigo)}/situacao`, { ativo: inativar ? "N" : "S" });
    if (!resultado.ok) return avisarErroApi(resultado, inativar ? "Não foi possível inativar o imóvel" : "Não foi possível ativar o imóvel");
    lembrar({ codigo: r.codigo, ativo: resultado.dados.ativo });
    toastr["success"](resultado.dados.message, "Sucesso");
    if (aoMudar) aoMudar(r.codigo);
}

export function ligarAcoesImovel() {
    $(document).on("click", "[data-acao-imovel]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-imovel");
        const r = imoveis.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        switch (acao) {
            case "reajustes": reajustes(r); break;
            case "historico": historico(r); break;
            case "faturar-extras": janelaFaturarExtras({ box: r.codigo }); break;
            case "situacao": mudarSituacao(r); break;
            default: break;
        }
    });
}
