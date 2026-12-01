import { escapar, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * Menu "Mais ações" da transação (linha da listagem e prévia), com a ação do menu de contexto da consulta de
 * transações do SAX desktop (VENDAS/TRANSACOES.pas, popMenuTransacoes):
 *   Duplicar transação   cópia na mesma empresa, com o código seguinte, a mesma configuração, as relações de CFOP e
 *                        os grupos de serviço (as liberações por colaborador não são copiadas)
 *                        API POST /transacoes/:id/duplicar
 * Permissão: Novo (035.02), aviso gravado na .tela pela view (data-aviso-duplicar). A API confere de novo.
 */

const transacoes = new Map();
export function lembrar(t) {
    if (!t || t.id === undefined) return;
    transacoes.set(String(t.id), { ...(transacoes.get(String(t.id)) || {}), ...t });
}

const GRUPOS = [["Cadastro", [["duplicar", "fa-copy", "Duplicar transação"]]]];

export function itensMenu(t) {
    lembrar(t);
    return montarItens(GRUPOS, { atributo: "acao-transacao", codigo: t.id });
}

function duplicar(t, aoDuplicar) {
    $("#modal-duplicar-transacao").remove();
    const empresa = t.empresa_nome || (t.filial ? `Empresa ${t.filial}` : "");
    $("body").append(`
        <div class="modal fade" id="modal-duplicar-transacao" tabindex="-1" role="dialog" aria-labelledby="titulo_duplicar_transacao" aria-hidden="true">
            <div class="modal-dialog" role="document">
                <form class="modal-content" novalidate>
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_duplicar_transacao">Duplicar transação</h5>
                        <div class="grid-subtitulo">${escapar(t.codigo)} · ${escapar(t.nome || "")}${empresa ? ` · ${escapar(empresa)}` : ""}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <div class="form-group mb-2">
                            <label for="dup_nome" class="obrigatorio">Nome da nova transação</label>
                            <input type="text" id="dup_nome" class="form-control" maxlength="50" autocomplete="off" value="${escapar(t.nome || "")}">
                            <div class="campo-alerta d-none" id="dup_alerta"></div>
                        </div>
                        <p class="ajuda mb-0">A cópia fica na mesma empresa, com o próximo código livre, e leva toda a configuração fiscal,
                            financeira e de estoque, as relações de CFOP e os grupos de serviço. As liberações por colaborador não são
                            copiadas: libere a nova transação em Colaboradores, se precisar.</p>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                        <button type="submit" class="btn btn-primary" id="dup_confirmar"><i class="fas fa-copy mr-1"></i>Duplicar</button>
                    </div>
                </form>
            </div>
        </div>`);
    const $m = $("#modal-duplicar-transacao");
    $m.on("shown.bs.modal", () => $m.find("#dup_nome").trigger("focus").trigger("select"));
    $m.on("hidden.bs.modal", () => $m.remove());
    $m.find("form").on("submit", async (e) => {
        e.preventDefault();
        const nome = String($m.find("#dup_nome").val() || "").trim();
        if (!nome) {
            $m.find("#dup_alerta").text("Informe o nome da nova transação.").removeClass("d-none");
            $m.find("#dup_nome").trigger("focus");
            return;
        }
        const $botao = $m.find("#dup_confirmar").prop("disabled", true);
        // 403 com o caminho da permissão, 404 de empresa não liberada e 422 do nome chegam com a mensagem da API
        const r = await api_requisicao("POST", `/transacoes/${encodeURIComponent(t.id)}/duplicar`, { nome });
        $botao.prop("disabled", false);
        if (!r.ok) { avisarErroApi(r, "Não foi possível duplicar a transação"); return; }
        $m.modal("hide");
        toastr["success"](r.dados.message || "Transação duplicada.", "Sucesso");
        if (aoDuplicar) aoDuplicar(r.dados);
    });
    $m.modal("show");
}

/** Liga os itens do menu (linha e prévia). aoDuplicar(nova) recebe { id, codigo, filial, nome }. */
export function ligarAcoesTransacao({ aoDuplicar } = {}) {
    $(document).on("click", "[data-acao-transacao]", function (e) {
        e.preventDefault();
        const t = transacoes.get(String($(this).data("codigo"))) || { id: $(this).data("codigo") };
        if ($(this).data("acao-transacao") === "duplicar") duplicar(t, aoDuplicar);
    });
}
