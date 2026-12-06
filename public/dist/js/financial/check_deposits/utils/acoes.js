import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" dos depósitos de cheques (linha da grid, prévia e tela do depósito), com os botões do desktop:
 * Alterar, Efetuar, Estornar e Excluir. Antes de agir, o depósito é lido de novo (GET /deposito_cheque/:id): se a
 * situação não permitir, aparece o motivo (o mesmo que a API devolveria). Sem a permissão (data-aviso-<ação> na
 * .tela) o item mostra o aviso "Acesso Negado".
 */

/** HTML dos itens do menu para um depósito (linha da API). */
export function menuAcoes(r) {
    // Com o depósito completo (prévia e tela), o que a situação não permite fica esmaecido com o motivo
    const se = (acao) => (r.acoes && r.acoes[acao] && !r.acoes[acao].pode ? { indisponivel: r.acoes[acao].motivo } : {});
    // Na linha da grid (sem `acoes`), a situação já diz o que vale
    const aberto = r.situacao === "A";
    const pela = (acao, pode, motivo) => (r.acoes ? se(acao) : pode ? {} : { indisponivel: motivo });
    return itensMenu([
        ["Depósito", [
            ["ver", "fa-eye", "Ver depósito"],
            ["alterar", "fa-pen", "Alterar", pela("alterar", aberto, "Depósito já efetuado: estorne o depósito antes de alterar.")],
        ]],
        ["Movimento", [
            ["efetuar", "fa-check-double", "Efetuar (lançar na conta)...", pela("efetuar", aberto, "Este depósito já foi efetuado.")],
            ["estornar", "fa-undo-alt", "Estornar...", pela("estornar", !aberto, "Este depósito ainda não foi efetuado.")],
            ["excluir", "fa-trash-alt", "Excluir", pela("excluir", aberto, "Depósito já efetuado: estorne o depósito antes de excluir.")],
        ]],
    ], { atributo: "acao-deposito", codigo: r.codigo });
}

export async function lerDeposito(codigo) {
    const r = await api_requisicao("GET", `/deposito_cheque/${codigo}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível consultar o depósito"); return null; }
    return r.dados;
}

/** Depósito com a ação permitida; senão mostra o motivo e devolve null. */
async function depositoPara(codigo, acao, titulo) {
    const d = await lerDeposito(codigo);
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
        confirmButtonColor: "#758da6", confirmButtonText: "Entendi",
    });
}

const resumo = (d) => `depósito <b>${escapar(d.codigo)}</b> de <b>${moeda(d.valor_total)}</b> (${d.cheques_lista.length} cheque(s)) na conta <b>${escapar(d.conta_nome)}</b>`;

async function efetuar(codigo) {
    const d = await depositoPara(codigo, "efetuar", "Efetuar depósito");
    if (!d) return false;
    const ok = await Swal.fire({
        icon: "question", title: "Efetuar o depósito?",
        html: `Lança um crédito por cheque do ${resumo(d)}, em <b>${dataBr(d.data_deposito)}</b>, no plano ${escapar(d.plano_texto || "—")}. O saldo da conta aumenta ${moeda(d.valor_total)}.`,
        showCancelButton: true, confirmButtonText: "Efetuar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", `/deposito_cheque/${codigo}/efetuar`);
    if (!r.ok) { avisarRecusa(r, "Não foi possível efetuar o depósito"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

async function estornar(codigo) {
    const d = await depositoPara(codigo, "estornar", "Estornar depósito");
    if (!d) return false;
    const ok = await Swal.fire({
        icon: "warning", title: "Estornar o depósito?",
        html: `Exclui da conta os créditos do ${resumo(d)}. O depósito volta a ficar <b>a efetuar</b>, com os cheques depositados; cheque que já saiu do depósito (devolvido, por exemplo) é retirado dele.`,
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", `/deposito_cheque/${codigo}/estornar`);
    if (!r.ok) { avisarRecusa(r, "Não foi possível estornar o depósito"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Exclui os depósitos a efetuar (tudo ou nada). Devolve true quando gravou. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir depósito(s)",
        html: `Excluir definitivamente ${escapar(descricao)}? Os cheques voltam para a carteira. Se algum não puder ser excluído, nenhum é.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/deposito_cheque/${codigos.join(",")}`);
    if (!r.ok) { avisarRecusa(r, "Nenhum depósito foi excluído"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Liga os cliques do menu. aoConcluir({ excluido }) roda depois de gravar (recarregar a grid ou a tela). */
export function ligarAcoes({ aoConcluir }) {
    $(document).on("click", "[data-acao-deposito]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-deposito");
        const codigo = String($(this).data("codigo"));
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`financial/check_deposits/view/${codigo}`);
            case "alterar": {
                const d = await depositoPara(codigo, "alterar", "Alterar depósito");
                return d && url(`financial/check_deposits/edit/${codigo}`);
            }
            case "efetuar": return (await efetuar(codigo)) && aoConcluir({});
            case "estornar": return (await estornar(codigo)) && aoConcluir({});
            case "excluir": {
                const d = await depositoPara(codigo, "excluir", "Excluir depósito");
                if (d && (await excluir([codigo], `o depósito ${codigo}`))) aoConcluir({ excluido: true });
                return;
            }
            default:
        }
    });
}
