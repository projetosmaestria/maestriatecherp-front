import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" do lançamento extra da locação (linha da listagem e prévia), com as ações do menu de contexto da
 * consulta do desktop (u_consultaExtraLocacao.pas) que fazem sentido na web:
 *   - Somar na base do Imposto de Renda (451.03 na web; o desktop não confere permissão): só liga, e não vale para
 *     faturado, cancelado nem quem já soma (mesmas mensagens do desktop);
 *   - Relatório agrupado (PDF) (451.05): o relatório do desktop (relatorioExtraLocacao.fr3), com os selecionados ou,
 *     sem seleção, os filtrados (a janela de opções é aberta pela listagem, ver configurarAcoes).
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-somar_ir / data-aviso-relatorio da .tela); a
 * API confere de novo.
 */

const lancamentos = new Map();
let aoMudar = null;
let abrirRelatorio = null;

/** depoisDeMudar: recarregar a grid e a prévia; relatorio: abre as opções do relatório agrupado. */
export function configurarAcoes({ depoisDeMudar, relatorio }) {
    aoMudar = depoisDeMudar || null;
    abrirRelatorio = relatorio || null;
}

export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    lancamentos.set(String(r.codigo), { ...(lancamentos.get(String(r.codigo)) || {}), ...r });
}

/** Lançamento já carregado na grid ou na prévia (para avisos antes de remover). */
export const lancamento = (codigo) => lancamentos.get(String(codigo)) || null;

export function itensMenu(r) {
    lembrar(r);
    return montarItens([
        ["Ações", [["somar_ir", "fa-percent", "Somar na base do Imposto de Renda"]]],
        ["Relatórios", [["relatorio", "fa-layer-group", "Relatório agrupado (PDF)"]]],
    ], { atributo: "acao-extra", codigo: r.codigo });
}

/** Mais ações > Somar na base do IR: as conferências do desktop, a confirmação e POST /locacao_extra/:id/somar_base_ir. */
async function somarBaseIr(r) {
    if (r.situacao === "F") return Swal.fire({ icon: "warning", title: "Não é possível", text: "Este lançamento já foi faturado definitivamente." });
    if (r.situacao === "C") return Swal.fire({ icon: "warning", title: "Não é possível", text: "Este lançamento foi cancelado." });
    if (r.soma_base_ir === "S") return Swal.fire({ icon: "info", title: "Nada a fazer", text: "Este lançamento já está configurado para somar na base do IR." });
    const resposta = await Swal.fire({
        icon: "question",
        title: "Somar na base do Imposto de Renda?",
        html: `${escapar(r.servico_nome || `Serviço ${r.servico}`)} de <b>${moeda(r.valor)}</b>, vencimento ${escapar(dataBr(r.vencimento))}
            (locação ${escapar(r.locacao)}), passa a somar na base de cálculo do IR retido sobre o aluguel.`,
        showCancelButton: true, confirmButtonText: "Somar na base do IR", cancelButtonText: "Cancelar",
    });
    if (!resposta.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/locacao_extra/${encodeURIComponent(r.codigo)}/somar_base_ir`, {});
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível alterar o lançamento");
    lembrar(resultado.dados);
    toastr["success"](resultado.dados.message, "Sucesso");
    if (aoMudar) aoMudar(r.codigo);
}

export function ligarAcoesExtra() {
    $(document).on("click", "[data-acao-extra]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-extra");
        const r = lancamentos.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        if (acao === "somar_ir") somarBaseIr(r);
        if (acao === "relatorio" && abrirRelatorio) abrirRelatorio();
    });
}
