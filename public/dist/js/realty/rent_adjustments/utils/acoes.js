import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" do reajuste de aluguel (linha da listagem, prévia e visualização), com as ações da consulta do
 * desktop (u_consultaReajusteAluguel.pas):
 *   - Gerar prévia (454.06): calcula e grava as parcelas que serão alteradas, sem mexer nos contratos;
 *   - Aplicar definitivo (454.07): aplica o reajuste nos contratos (parcelas, 13º, imóveis, faturamento mínimo);
 *   - Estornar (454.08): desfaz o definitivo (bloqueado com ordem de aluguel faturada depois);
 *   - Relatório do reajuste em PDF (454.05).
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-* da .tela); a API confere de novo.
 */

const reajustes = new Map();
let aoMudar = null;

/** depoisDeMudar(codigo, registro): recarregar a grid, a prévia ou a página. */
export function configurarAcoes({ depoisDeMudar }) {
    aoMudar = depoisDeMudar || null;
}

export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    reajustes.set(String(r.codigo), { ...(reajustes.get(String(r.codigo)) || {}), ...r });
}

export const reajuste = (codigo) => reajustes.get(String(codigo)) || null;

export function itensMenu(r) {
    lembrar(r);
    const acoes = [];
    if (r.situacao !== "F" && r.situacao !== "C") {
        acoes.push(["previa", "fa-eye", r.situacao === "P" ? "Gerar a prévia de novo" : "Gerar prévia"]);
        acoes.push(["definitivo", "fa-check-double", "Aplicar definitivo"]);
    }
    if (r.situacao === "F") acoes.push(["estornar", "fa-undo-alt", "Estornar"]);
    const grupos = [];
    if (acoes.length) grupos.push(["Reajuste", acoes]);
    grupos.push(["Relatórios", [["relatorio", "fa-file-pdf", "Relatório do reajuste (PDF)"]]]);
    return montarItens(grupos, { atributo: "acao-reajuste", codigo: r.codigo });
}

const titulo = (r) => `reajuste ${escapar(r.numero || r.codigo)} de ${escapar(String(r.mes).padStart(2, "0"))}/${escapar(r.ano)}`;
const totais = (r) => (Number(r.imoveis)
    ? `<b>${escapar(r.locacoes)}</b> ${Number(r.locacoes) === 1 ? "locação" : "locações"} (${escapar(r.imoveis)} ${Number(r.imoveis) === 1 ? "imóvel" : "imóveis"}): de ${moeda(r.total_anterior)} para <b>${moeda(r.total_reajustado)}</b> por mês.`
    : "A lista está vazia.");

async function executar(r, rota, textoBotao, erro) {
    Swal.fire({ title: "Processando...", text: "Isso pode levar alguns segundos com muitas locações.", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const resultado = await api_requisicao("POST", `/reajuste_aluguel/${encodeURIComponent(r.codigo)}/${rota}`, {});
    Swal.close();
    if (!resultado.ok) return avisarErroApi(resultado, erro);
    lembrar(resultado.dados);
    await Swal.fire({ icon: "success", title: textoBotao, text: resultado.dados.message });
    if (aoMudar) aoMudar(r.codigo, resultado.dados);
    return resultado.dados;
}

/** Gerar prévia: as conferências do desktop e POST /reajuste_aluguel/:id/previa. */
async function previa(r) {
    if (r.situacao === "F") return Swal.fire({ icon: "info", title: "Nada a fazer", text: "Este reajuste já foi aplicado definitivamente." });
    if (!Number(r.imoveis)) return Swal.fire({ icon: "warning", title: "Lista vazia", text: "Edite o reajuste e calcule a lista antes de gerar a prévia." });
    const resposta = await Swal.fire({
        icon: "question",
        title: `Gerar a prévia do ${titulo(r)}?`,
        html: `<p>${totais(r)}</p><p class="small text-muted mb-0">Calcula com os valores atuais dos contratos as parcelas que serão alteradas (para conferir e imprimir). Os contratos não mudam.</p>`,
        showCancelButton: true, confirmButtonText: "Gerar prévia", cancelButtonText: "Cancelar",
    });
    if (!resposta.isConfirmed) return;
    await executar(r, "previa", "Prévia gerada", "Não foi possível gerar a prévia");
}

/** Aplicar definitivo: confirmação e POST /reajuste_aluguel/:id/definitivo. */
async function definitivo(r) {
    if (r.situacao === "F") return Swal.fire({ icon: "info", title: "Nada a fazer", text: "Este reajuste já foi aplicado definitivamente." });
    if (!Number(r.imoveis)) return Swal.fire({ icon: "warning", title: "Lista vazia", text: "Edite o reajuste e calcule a lista antes de aplicar." });
    const resposta = await Swal.fire({
        icon: "warning",
        title: `Aplicar o ${titulo(r)} definitivamente?`,
        html: `<p>${totais(r)}</p>
            <p class="small text-left mb-0">O valor novo passa a valer nos contratos: parcelas e 13º em aberto de ${escapar(dataBr(r.data_reajuste_inicial))} a ${escapar(dataBr(r.data_reajuste_final))} (com o desconto de cada locação),
            valor de cada imóvel na locação, valor sugerido do imóvel e faturamento mínimo. Os valores são calculados de novo com os do dia.
            Para desfazer, use "Estornar".</p>`,
        showCancelButton: true, confirmButtonText: "Aplicar definitivo", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
    });
    if (!resposta.isConfirmed) return;
    await executar(r, "definitivo", "Reajuste aplicado", "Não foi possível aplicar o reajuste");
}

/** Estornar: confirmação e POST /reajuste_aluguel/:id/estornar (409 com as ordens de aluguel faturadas depois). */
async function estornar(r) {
    if (r.situacao !== "F") return Swal.fire({ icon: "info", title: "Nada a fazer", text: "Este reajuste não foi aplicado definitivamente." });
    const resposta = await Swal.fire({
        icon: "warning",
        title: `Estornar o ${titulo(r)}?`,
        html: `<p class="small text-left mb-0">Os valores dos contratos voltam aos de antes do reajuste (parcelas, 13º, imóveis, valor sugerido e faturamento mínimo) e o reajuste volta a ficar em aberto.
            Não é possível estornar quando há ordem de aluguel faturada depois do reajuste com imóveis dele.</p>`,
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Cancelar", confirmButtonColor: "#dc3545",
    });
    if (!resposta.isConfirmed) return;
    await executar(r, "estornar", "Reajuste estornado", "Não foi possível estornar o reajuste");
}

export function ligarAcoesReajuste() {
    $(document).on("click", "[data-acao-reajuste]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-reajuste");
        const r = reajustes.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        if (acao === "previa") previa(r);
        else if (acao === "definitivo") definitivo(r);
        else if (acao === "estornar") estornar(r);
        else if (acao === "relatorio") window.open(`${base()}/realty/rent_adjustments/relatorio/${encodeURIComponent(r.codigo)}`, "_blank");
    });
}
