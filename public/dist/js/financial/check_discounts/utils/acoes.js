import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../../helpers/exportacao.js";
import { itensMenu, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" dos descontos de cheques (linha da grid, prévia e tela do desconto), com os botões do desktop:
 * Alterar, Efetuar, Estornar, Excluir e Visualizar. Antes de agir, o desconto é lido de novo (GET /desconto_cheque/:id):
 * se a situação não permitir, aparece o motivo (o mesmo que a API devolveria). Sem a permissão (data-aviso-<ação> na
 * .tela) o item mostra o aviso "Acesso Negado".
 */

/** HTML dos itens do menu para um desconto (linha da API). */
export function menuAcoes(r) {
    // Com o desconto completo (prévia e tela), o que a situação não permite fica esmaecido com o motivo
    const se = (acao) => (r.acoes && r.acoes[acao] && !r.acoes[acao].pode ? { indisponivel: r.acoes[acao].motivo } : {});
    // Na linha da grid (sem `acoes`), a situação já diz o que vale
    const aberto = r.situacao === "A";
    const pela = (acao, pode, motivo) => (r.acoes ? se(acao) : pode ? {} : { indisponivel: motivo });
    return itensMenu([
        ["Desconto", [
            ["ver", "fa-eye", "Ver desconto"],
            ["alterar", "fa-pen", "Alterar", pela("alterar", aberto, "Desconto já efetuado: estorne o desconto antes de alterar.")],
            ["visualizar", "fa-file-invoice-dollar", "Visualizar (PDF com os cheques)"],
        ]],
        ["Movimento", [
            ["efetuar", "fa-check-double", "Efetuar (lançar na conta)...", pela("efetuar", aberto, "Este desconto já foi efetuado.")],
            ["estornar", "fa-undo-alt", "Estornar...", pela("estornar", !aberto, "Este desconto ainda não foi efetuado.")],
            ["excluir", "fa-trash-alt", "Excluir", pela("excluir", aberto, "Desconto já efetuado: estorne o desconto antes de excluir.")],
        ]],
    ], { atributo: "acao-desconto", codigo: r.codigo });
}

export async function lerDesconto(codigo) {
    const r = await api_requisicao("GET", `/desconto_cheque/${codigo}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível consultar o desconto"); return null; }
    return r.dados;
}

/** Desconto com a ação permitida; senão mostra o motivo e devolve null. */
async function descontoPara(codigo, acao, titulo) {
    const d = await lerDesconto(codigo);
    if (!d) return null;
    const a = d.acoes && d.acoes[acao];
    if (a && !a.pode) {
        await Swal.fire({ icon: "info", title, text: a.motivo, confirmButtonColor: "#3d5170", confirmButtonText: "Entendi" });
        return null;
    }
    return d;
}

/** Recusas da API: 409/422 com a lista de motivos. */
export function avisarRecusa(r, titulo) {
    const itens = (r.dados && r.dados.erros) || [];
    if (![409, 422].includes(r.status) || itens.length < 2) return avisarErroApi(r, titulo);
    return Swal.fire({
        icon: "warning", title: titulo,
        html: `<p class="mb-2">${escapar(r.mensagem)}</p><ul class="text-left small mb-0">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#06afa8", confirmButtonText: "Entendi",
    });
}

const resumo = (d) => `desconto <b>${escapar(d.codigo)}</b> de <b>${moeda(d.totais.cheques)}</b> (${d.cheques_lista.length} cheque(s)) na conta <b>${escapar(d.conta_nome)}</b>`;

async function efetuar(codigo) {
    const d = await descontoPara(codigo, "efetuar", "Efetuar desconto");
    if (!d) return false;
    const t = d.totais;
    const credito = d.entradas.length
        ? `um crédito único de <b>${moeda(t.cheques - t.entrada)}</b> (cheques − cheques de entrada) e cadastra ${d.entradas.length} cheque(s) de entrada em carteira`
        : `um crédito por cheque (<b>${moeda(t.cheques)}</b>)`;
    const ok = await Swal.fire({
        icon: "question", title: "Efetuar o desconto?",
        html: `Lança na conta ${credito}, em <b>${dataBr(d.data_desconto)}</b>.${t.encargos > 0 ? ` Os juros e as tarifas (<b>${moeda(t.encargos)}</b>) viram pagamentos já pagos a ${escapar(d.fornecedor_nome || "o fornecedor")}, debitados na conta.` : ""} O saldo da conta aumenta <b>${moeda(t.dinheiro)}</b>.`,
        showCancelButton: true, confirmButtonText: "Efetuar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", `/desconto_cheque/${codigo}/efetuar`);
    if (!r.ok) { avisarRecusa(r, "Não foi possível efetuar o desconto"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

async function estornar(codigo) {
    const d = await descontoPara(codigo, "estornar", "Estornar desconto");
    if (!d) return false;
    const ok = await Swal.fire({
        icon: "warning", title: "Estornar o desconto?",
        html: `Exclui da conta os créditos do ${resumo(d)}, os pagamentos dos juros e das tarifas${d.entradas.length ? " e os cheques de entrada cadastrados" : ""}. O desconto volta a ficar <b>aberto</b>; os cheques continuam descontados e só voltam para a carteira ao alterar ou excluir o desconto.`,
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", `/desconto_cheque/${codigo}/estornar`);
    if (!r.ok) { avisarRecusa(r, "Não foi possível estornar o desconto"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Exclui os descontos abertos (tudo ou nada). Devolve true quando gravou. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir desconto(s)",
        html: `Excluir definitivamente ${escapar(descricao)}? Os cheques voltam para a carteira. Se algum não puder ser excluído, nenhum é.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/desconto_cheque/${codigos.join(",")}`);
    if (!r.ok) { avisarRecusa(r, "Nenhum desconto foi excluído"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** "Visualizar..." do desktop: PDF com os cheques (dias, % e juros), prazo médio, taxa mensal e encargos. */
export function visualizar(codigos, extras = {}) {
    const params = new URLSearchParams({ ...(codigos.length ? { codigos: codigos.join(",") } : {}), ...extras });
    abrirExportacao({ url: `${base()}/financial/check_discounts/relatorio?${params}`, formato: "pdf", total: 0, titulo: "Descontos de cheques" });
}

/** Liga os cliques do menu. aoConcluir({ excluido }) roda depois de gravar (recarregar a grid ou a tela). */
export function ligarAcoes({ aoConcluir }) {
    $(document).on("click", "[data-acao-desconto]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-desconto");
        const codigo = String($(this).data("codigo"));
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`financial/check_discounts/view/${codigo}`);
            case "alterar": {
                const d = await descontoPara(codigo, "alterar", "Alterar desconto");
                return d && url(`financial/check_discounts/edit/${codigo}`);
            }
            case "visualizar": return visualizar([codigo]);
            case "efetuar": return (await efetuar(codigo)) && aoConcluir({});
            case "estornar": return (await estornar(codigo)) && aoConcluir({});
            case "excluir": {
                const d = await descontoPara(codigo, "excluir", "Excluir desconto");
                if (d && (await excluir([codigo], `o desconto ${codigo}`))) aoConcluir({ excluido: true });
                return;
            }
            default:
        }
    });
}
