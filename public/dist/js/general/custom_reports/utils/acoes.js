import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, escapar, base } from "../../../helpers/acoes_registro.js";
import { abrirEnvios } from "./envios.js";

/*
 * Ações de Meus relatórios, usadas na listagem, na prévia e na página do relatório. Só quem criou (ou um supervisor)
 * altera e exclui; os demais salvam uma cópia. A API confere a permissão (1071) e responde o motivo quando não dá.
 */

const COR = "#1e1d3f";
export const API = "/relatorios_personalizados";
export const ROTA = "general/custom_reports";
export const caminho = (acao, id) => `${base()}/${ROTA}/${acao}/${encodeURIComponent(id)}`;
export const caminhoCopia = (id) => `${base()}/${ROTA}/create?copiar=${encodeURIComponent(id)}`;
const DE_OUTRO = "Só quem criou o relatório (ou um supervisor) pode fazer isso. Use \"Salvar como novo\" para ter uma cópia sua.";

export function itensMenu(r) {
    const dono = r.pode_alterar ? "" : DE_OUTRO;
    return montarItens([
        ["Relatório", [
            ["editar", "fa-pen", "Editar montagem", { permissao: "alterar", indisponivel: dono }],
            ["copiar", "fa-copy", "Salvar como novo", { permissao: "novo" }],
            ["enviar", "fa-paper-plane", "Envio por e-mail", { permissao: "agendar", indisponivel: r.bloqueado ? "Você ainda não pode abrir este relatório." : r.ativo === "N" ? "O relatório está inativo. Ative-o para agendar o envio." : "" }],
        ]],
        ["Situação", [
            r.compartilhado === "S"
                ? ["descompartilhar", "fa-user-lock", "Deixar só para mim", { permissao: "alterar", indisponivel: dono }]
                : ["compartilhar", "fa-users", "Compartilhar com todos", { permissao: "compartilhar", indisponivel: dono }],
            r.ativo === "N"
                ? ["ativar", "fa-check", "Ativar", { permissao: "alterar", indisponivel: dono }]
                : ["inativar", "fa-ban", "Inativar", { permissao: "alterar", indisponivel: dono }],
            ["excluir", "fa-trash-alt", "Excluir", { indisponivel: dono }],
        ]],
    ], { atributo: "relatorio-acao", codigo: r.id });
}

/** Exclui um ou vários: tudo ou nada. Devolve true quando excluiu. */
export async function excluir(lista) {
    const nomes = lista.slice(0, 5).map((r) => `<li>${escapar(r.nome)}${r.compartilhado === "S" ? " <small>(usado por todos)</small>" : ""}</li>`).join("");
    const d = await Swal.fire({
        icon: "warning", title: lista.length === 1 ? "Excluir o relatório?" : `Excluir ${lista.length} relatórios?`,
        html: `<ul class="text-left mb-2">${nomes}${lista.length > 5 ? `<li>e mais ${lista.length - 5}</li>` : ""}</ul><p class="mb-0">A montagem e os envios agendados são apagados. Os dados do sistema não mudam.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", confirmButtonColor: "#dc2626", cancelButtonText: "Voltar", focusCancel: true,
    });
    if (!d.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `${API}/${lista.map((x) => x.id).join(",")}`);
    if (!r.ok) { await avisarErroApi(r, "Não foi possível excluir"); return false; }
    toastr["success"](r.mensagem || "Relatório excluído.");
    return true;
}

const MUDANCAS = { compartilhar: { compartilhado: "S" }, descompartilhar: { compartilhado: "N" }, ativar: { ativo: "S" }, inativar: { ativo: "N" } };

/** Liga os itens do menu. `registro(id)` devolve o relatório; `aoConcluir(acao)` atualiza a tela. */
export function ligarAcoes(onde, { registro, aoConcluir }) {
    $(onde).on("click", "[data-relatorio-acao]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("relatorio-acao");
        const r = registro(String($(this).data("codigo")));
        if (!r) return;
        if (acao === "editar") { location.href = caminho("edit", r.id); return; }
        if (acao === "enviar") { abrirEnvios(r); return; }
        if (acao === "copiar") { location.href = caminhoCopia(r.id); return; }
        if (acao === "excluir") { if (await excluir([r])) aoConcluir(acao); return; }
        if (acao === "compartilhar") {
            const d = await Swal.fire({
                icon: "question", title: "Compartilhar com todos?", showCancelButton: true, confirmButtonText: "Compartilhar", cancelButtonText: "Voltar", confirmButtonColor: COR,
                html: "Todos que acessam Meus relatórios poderão abrir este. Cada um vê só os dados que as próprias permissões liberam.",
            });
            if (!d.isConfirmed) return;
        }
        const resposta = await api_requisicao("PUT", `${API}/${r.id}`, MUDANCAS[acao]);
        if (!resposta.ok) { await avisarErroApi(resposta, "Não foi possível alterar o relatório"); return; }
        toastr["success"](resposta.mensagem || "Relatório alterado.");
        aoConcluir(acao);
    });
}
