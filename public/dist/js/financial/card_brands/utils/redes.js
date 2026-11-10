import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Redes (adquirentes) de cartão: carga para os selects (filtro da listagem e formulário da bandeira) e a janela
 * "Redes" da listagem, para cadastrar, renomear e excluir (a API confere 1025.02/.03/.04 e responde 409 para rede
 * com bandeiras). Sem as tabelas no banco da empresa, a API responde 409 com sem_tabela.
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const qtd = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;
const semPermissao = (acao) => {
    const aviso = avisoPermissao(acao);
    return aviso ? ` data-sem-permissao="${escapar(aviso)}"` : "";
};

/** { ok, redes: [{codigo, nome, bandeiras}], semRede, semTabela, mensagem } */
async function carregarRedes() {
    const r = await api_requisicao("GET", "/cartao_bandeira/redes");
    if (!r.ok) return { ok: false, redes: [], semRede: 0, semTabela: !!(r.dados && r.dados.sem_tabela), mensagem: r.mensagem, resultado: r };
    return { ok: true, redes: r.dados.data || [], semRede: Number(r.dados.sem_rede) || 0, semTabela: false };
}

/** Recria as opções do select a partir das redes, mantendo as opções fixas (data-fixa) e o valor escolhido. */
function preencherSelectRedes($select, redes, valor) {
    const atual = valor !== undefined ? String(valor) : String($select.val() ?? "");
    $select.find("option:not([data-fixa])").remove();
    const $antesDe = $select.find("option[data-final]").first();
    const opcoes = redes.map((r) => $("<option>").val(String(r.codigo)).text(r.nome));
    if ($antesDe.length) $antesDe.before(opcoes);
    else $select.append(opcoes);
    $select.val(atual);
    if ($select.val() === null) $select.val($select.find("option").first().val());
}

function linhaRede(r) {
    return `
        <li class="list-group-item d-flex align-items-center justify-content-between flex-wrap" data-codigo="${escapar(r.codigo)}" data-nome="${escapar(r.nome)}">
            <div class="mr-2">
                <div class="grid-titulo">${escapar(r.nome)}</div>
                <div class="grid-subtitulo">${r.bandeiras ? qtd(r.bandeiras, "bandeira", "bandeiras") : "Nenhuma bandeira"}</div>
            </div>
            <div class="btn-group">
                <button type="button" class="btn btn-sm btn-light border js-renomear"${semPermissao("alterar")} title="Renomear"><i class="fas fa-pen"></i></button>
                <button type="button" class="btn btn-sm btn-light border text-danger js-excluir"${semPermissao("excluir")} title="Excluir"><i class="fas fa-trash-alt"></i></button>
            </div>
        </li>`;
}

/**
 * Janela "Redes": lista com a quantidade de bandeiras, inclusão, renomear e excluir.
 * aoAlterar() é chamado depois de cada mudança (para recarregar o filtro e a grid).
 */
function abrirJanelaRedes({ aoAlterar }) {
    $("#modal-redes-cartao").remove();
    $("body").append(`
        <div class="modal fade" id="modal-redes-cartao" tabindex="-1" role="dialog" aria-labelledby="titulo_redes_cartao" aria-hidden="true">
            <div class="modal-dialog modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title" id="titulo_redes_cartao">Redes de cartão</h5>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <form class="form-row align-items-end mb-3" id="form_nova_rede" onsubmit="return false">
                            <div class="col">
                                <label for="nova_rede_nome" class="mb-1">Nova rede</label>
                                <input type="text" id="nova_rede_nome" class="form-control" maxlength="30" autocomplete="off" placeholder="Ex.: Cielo, Stone, Rede">
                            </div>
                            <div class="col-auto">
                                <button type="submit" class="btn btn-primary" id="btn_nova_rede"${semPermissao("novo")}><i class="fas fa-plus mr-1"></i> Adicionar</button>
                            </div>
                        </form>
                        <p class="text-muted small mb-2" id="redes_sem_rede"></p>
                        <ul class="list-group" id="lista_redes"><li class="list-group-item text-muted">Carregando...</li></ul>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Fechar</button>
                    </div>
                </div>
            </div>
        </div>`);
    const $modal = $("#modal-redes-cartao");

    const desenhar = async () => {
        const r = await carregarRedes();
        if (!r.ok) {
            $("#lista_redes").html(`<li class="list-group-item text-warning">${escapar(r.mensagem || "Não foi possível carregar as redes.")}</li>`);
            return;
        }
        $("#redes_sem_rede").text(r.semRede ? `Bandeiras sem rede (vínculo só pela bandeira): ${r.semRede.toLocaleString("pt-BR")}.` : "");
        $("#lista_redes").html(r.redes.length ? r.redes.map(linhaRede).join("") : '<li class="list-group-item text-muted">Nenhuma rede cadastrada.</li>');
    };

    $modal.on("submit", "#form_nova_rede", async () => {
        const nome = $("#nova_rede_nome").val().trim();
        if (!nome) {
            $("#nova_rede_nome").addClass("is-invalid").trigger("focus");
            return;
        }
        const r = await api_requisicao("POST", "/cartao_bandeira/redes", { nome });
        if (!r.ok) return avisarErroApi(r, "Não foi possível cadastrar a rede");
        toastr["success"](`Rede ${r.dados.nome} cadastrada.`, "Sucesso");
        $("#nova_rede_nome").val("").removeClass("is-invalid");
        await desenhar();
        aoAlterar && aoAlterar();
    });

    $modal.on("click", ".js-renomear", async function () {
        const $item = $(this).closest("li");
        const { value: nome } = await Swal.fire({
            title: "Renomear rede",
            input: "text",
            inputValue: $item.data("nome"),
            inputAttributes: { maxlength: 30, autocomplete: "off" },
            showCancelButton: true,
            confirmButtonText: "Salvar",
            cancelButtonText: "Cancelar",
            inputValidator: (v) => (!String(v || "").trim() ? "Informe o nome da rede." : undefined),
        });
        if (nome === undefined || String(nome).trim() === String($item.data("nome"))) return;
        const r = await api_requisicao("PUT", `/cartao_bandeira/redes/${$item.data("codigo")}`, { nome: String(nome).trim() });
        if (!r.ok) return avisarErroApi(r, "Não foi possível renomear a rede");
        toastr["success"]("Rede renomeada.", "Sucesso");
        await desenhar();
        aoAlterar && aoAlterar();
    });

    $modal.on("click", ".js-excluir", async function () {
        const $item = $(this).closest("li");
        const confirmacao = await Swal.fire({
            icon: "warning",
            title: "Excluir rede",
            text: `Excluir a rede ${$item.data("nome")}? Só é possível excluir redes sem bandeiras.`,
            showCancelButton: true,
            confirmButtonText: "Excluir",
            cancelButtonText: "Cancelar",
            confirmButtonColor: "#d33",
        });
        if (!confirmacao.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/cartao_bandeira/redes/${$item.data("codigo")}`);
        if (!r.ok) return avisarErroApi(r, "Não foi possível excluir a rede");
        toastr["success"](r.dados.message, "Sucesso");
        await desenhar();
        aoAlterar && aoAlterar();
    });

    $modal.on("shown.bs.modal", () => $("#nova_rede_nome").trigger("focus"));
    $modal.on("hidden.bs.modal", () => $modal.remove());
    $modal.modal("show");
    desenhar();
}

export { carregarRedes, preencherSelectRedes, abrirJanelaRedes };
