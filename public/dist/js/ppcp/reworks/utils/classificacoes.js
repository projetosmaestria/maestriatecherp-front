import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Classificações de retrabalho (cadastro auxiliar pequeno, API /retrabalho_classificacao): modal com a lista (nome,
 * quantos retrabalhos usam, ativa), incluir, renomear, inativar/ativar e excluir (409 quando está em uso: o caminho é
 * inativar). Gravar usa as permissões dos retrabalhos (1048.02 Novo, .03 Alterar, .04 Excluir): sem ela o botão aparece
 * e o clique mostra o aviso (data-aviso-* da .tela); a API confere de novo.
 */

function bloqueado(acao) {
    const aviso = avisoPermissao(acao);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return true;
}

/** Pede o nome e cadastra uma classificação. Devolve a classificação criada ou null. */
export async function novaClassificacao() {
    if (bloqueado("novo")) return null;
    const r = await Swal.fire({
        title: "Nova classificação", input: "text", inputLabel: "Nome (ex.: Projetos, Expedição, Instalação)",
        inputAttributes: { maxlength: 60, autocomplete: "off" }, showCancelButton: true, confirmButtonText: "Cadastrar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        inputValidator: (v) => (!String(v || "").trim() ? "Informe o nome." : undefined),
    });
    if (!r.isConfirmed) return null;
    const g = await api_requisicao("POST", "/retrabalho_classificacao", { nome: String(r.value).trim() });
    if (!g.ok) { avisarErroApi(g, "Não foi possível cadastrar a classificação"); return null; }
    toastr["success"](g.dados.message);
    return g.dados.classificacao;
}

/** Abre o cadastro de classificações. aoMudar() roda quando algo foi gravado (para recarregar listas e grid). */
export function abrirClassificacoes({ aoMudar = () => {} } = {}) {
    $("#modal-classificacoes-retrabalho").remove();
    $("body").append(`
        <div class="modal fade" id="modal-classificacoes-retrabalho" tabindex="-1" role="dialog" aria-labelledby="titulo_classificacoes" aria-hidden="true">
            <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_classificacoes">Classificações de retrabalho</h5>
                        <div class="grid-subtitulo">Onde o problema nasceu: usadas no registro, nos filtros e no Pareto da análise</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <div class="d-flex flex-wrap mb-2" style="gap:.5rem">
                            <div class="campo-busca-icone flex-grow-1"><i class="fas fa-search" aria-hidden="true"></i>
                                <input type="search" class="form-control" id="cl_busca" placeholder="Buscar classificação" autocomplete="off" aria-label="Buscar classificação"></div>
                            <button type="button" class="btn btn-primary" id="cl_nova"><i class="fas fa-plus mr-1"></i>Nova classificação</button>
                        </div>
                        <div id="cl_lista"><div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>
                        <p class="ajuda mb-0 mt-2">Classificação em uso não pode ser excluída: inative-a para ela não aparecer nos registros novos (os antigos continuam com ela).</p>
                    </div>
                    <div class="modal-footer"><button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button></div>
                </div>
            </div>
        </div>`);
    const $m = $("#modal-classificacoes-retrabalho");
    let lista = [];
    let mudou = false;

    const desenhar = () => {
        const t = String($("#cl_busca").val() || "").trim().toLowerCase();
        const itens = lista.filter((k) => !t || k.nome.toLowerCase().includes(t));
        $("#cl_lista").html(itens.length ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-0">
            <thead><tr><th>Classificação</th><th class="text-right">Retrabalhos</th><th>Situação</th><th></th></tr></thead>
            <tbody>${itens.map((k) => `<tr>
                <td><span class="grid-titulo">${escapar(k.nome)}</span></td>
                <td class="text-right grid-numero">${k.usos}</td>
                <td>${k.ativo === "N" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>'}</td>
                <td class="text-right text-nowrap">
                    <button type="button" class="btn btn-sm btn-light border" data-cl-renomear="${k.codigo}" title="Renomear"><i class="fas fa-pen"></i><span class="sr-only">Renomear</span></button>
                    <button type="button" class="btn btn-sm btn-light border" data-cl-ativo="${k.codigo}">${k.ativo === "N" ? "Ativar" : "Inativar"}</button>
                    <button type="button" class="btn btn-sm btn-light border text-danger" data-cl-excluir="${k.codigo}" title="Excluir"><i class="fas fa-trash-alt"></i><span class="sr-only">Excluir</span></button>
                </td></tr>`).join("")}</tbody></table></div>` : '<p class="text-muted mb-0">Nenhuma classificação encontrada.</p>');
    };
    const carregar = async () => {
        const r = await api_requisicao("GET", "/retrabalho_classificacao");
        if (!r.ok) { $("#cl_lista").html(`<div class="alert alert-warning mb-0">${escapar(r.mensagem || "Não foi possível carregar as classificações.")}</div>`); return; }
        lista = r.dados.data || [];
        desenhar();
    };
    const gravou = () => { mudou = true; carregar(); };
    const achar = (id) => lista.find((k) => String(k.codigo) === String(id));

    $m.on("input", "#cl_busca", desenhar);
    $m.on("click", "#cl_nova", async () => { if (await novaClassificacao()) gravou(); });
    $m.on("click", "[data-cl-renomear]", async function () {
        if (bloqueado("alterar")) return;
        const k = achar($(this).data("cl-renomear"));
        const r = await Swal.fire({ title: "Renomear classificação", input: "text", inputValue: k.nome, inputAttributes: { maxlength: 60 }, showCancelButton: true,
            confirmButtonText: "Gravar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f", inputValidator: (v) => (!String(v || "").trim() ? "Informe o nome." : undefined) });
        if (!r.isConfirmed) return;
        const g = await api_requisicao("PUT", `/retrabalho_classificacao/${k.codigo}`, { nome: String(r.value).trim() });
        if (!g.ok) { avisarErroApi(g, "Não foi possível renomear"); return; }
        toastr["success"](g.dados.message);
        gravou();
    });
    $m.on("click", "[data-cl-ativo]", async function () {
        if (bloqueado("alterar")) return;
        const k = achar($(this).data("cl-ativo"));
        const g = await api_requisicao("PUT", `/retrabalho_classificacao/${k.codigo}`, { ativo: k.ativo === "N" ? "S" : "N" });
        if (!g.ok) { avisarErroApi(g, "Não foi possível alterar"); return; }
        toastr["success"](g.dados.message);
        gravou();
    });
    $m.on("click", "[data-cl-excluir]", async function () {
        if (bloqueado("excluir")) return;
        const k = achar($(this).data("cl-excluir"));
        const ok = await Swal.fire({ icon: "warning", title: "Excluir classificação", html: `Excluir a classificação <b>${escapar(k.nome)}</b>?`, showCancelButton: true,
            confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33" });
        if (!ok.isConfirmed) return;
        const g = await api_requisicao("DELETE", `/retrabalho_classificacao/${k.codigo}`);
        if (!g.ok) {
            if (g.status === 409) Swal.fire({ icon: "warning", title: "Classificação em uso", text: g.mensagem, confirmButtonText: "Entendi" });
            else avisarErroApi(g, "Não foi possível excluir");
            return;
        }
        toastr["success"](g.dados.message);
        gravou();
    });
    $m.on("hidden.bs.modal", () => { $m.remove(); if (mudou) aoMudar(); });
    // Os SweetAlert com campo (nome) abrem por cima: sem soltar o foco do Bootstrap (enforceFocus) o campo não aceita digitação
    $m.on("shown.bs.modal", () => { $(document).off("focusin.bs.modal"); $("#cl_busca").trigger("focus"); });
    $m.modal("show");
    carregar();
}
