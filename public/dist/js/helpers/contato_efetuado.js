import { janela } from "./acoes_registro.js";
import { avisoPermissao } from "./permissao.js";
import { api_requisicao, avisarErroApi } from "./api/requisicao.js";

/*
 * "Efetuar contato" do cliente (TFRM_ConsultaContatosEfetuadosCliente do desktop, Gestão de Vendas > Contatos
 * efetuados): telefone, compradores, novo contato (canal, o que foi tratado, efetivado) e os últimos contatos, com
 * exclusão. Um único modal usado por Cadastros > Clientes (Mais ações) e pelo Dashboard da Gestão de Vendas.
 *
 *   abrirEfetuarContato({ cliente, url, aoAlterar })
 *     cliente    { codigo, nome, apelido }
 *     url        caminho da API dos contatos do cliente (GET lista, POST grava, DELETE url/:id exclui), ex.:
 *                `/cliente/12/contatos_efetuados` ou `/gestao_vendas/dashboard/cliente/12/contatos`
 *     aoAlterar  chamado depois de gravar ou excluir (a tela atualiza a linha ou a prévia)
 *
 * Sem permissão os botões aparecem e o clique mostra o aviso: data-aviso-contatos-novo (482.02),
 * data-aviso-contatos-excluir (482.04) e data-aviso-contatos-outros (482.10) na .tela.
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
/** Telefone sem os valores de preenchimento do desktop ((00)0000-0000, (  )    -). */
const telefone = (t) => {
    const d = String(t || "").replace(/\D/g, "");
    return d.length >= 8 && !/^0+$/.test(d) ? String(t).trim() : "";
};
const textoValido = (t) => (/[0-9A-Za-zÀ-ÿ]/.test(String(t || "")) ? String(t).trim() : "");

async function consultar(url) {
    const r = await fetch(`${window.api_url}${url}`, { headers: window.headers }).catch(() => null);
    const corpo = r ? await r.json().catch(() => null) : null;
    if (!r || !r.ok) throw { status: r ? r.status : 0, mensagem: (corpo && corpo.message) || "" };
    return corpo;
}

/** Aviso de quem não pode lançar/excluir: falta a permissão da ação ou a de clientes de outros vendedores. */
const avisoAcao = (chave) => avisoPermissao(chave) || avisoPermissao("contatos-outros") || "Você não tem permissão para esta ação neste cliente.";

function linhaEfetuado(x, podeExcluir) {
    const excluir = podeExcluir ? 'class="btn btn-sm btn-light border ce-excluir"' : `class="btn btn-sm btn-light border" data-sem-permissao="${escapar(avisoAcao("contatos-excluir"))}"`;
    return `<li data-id="${escapar(x.id)}"><div class="d-flex justify-content-between align-items-start" style="gap:.5rem">
        <div><b>${dataBr(x.data)} ${escapar(x.hora || "")}</b> · ${escapar(x.canal_nome)}${x.efetivado ? ' <span class="badge badge-success">Efetivado</span>' : ""}
        <div class="grid-subtitulo">${escapar(x.usuario_nome || "")}</div>
        <div style="white-space:pre-wrap">${escapar(x.mensagem || "")}</div></div>
        <button type="button" ${excluir} title="Excluir este contato"><i class="fas fa-trash-alt text-danger"></i><span class="sr-only">Excluir</span></button>
    </div></li>`;
}

/** Valida os obrigatórios: lista todos numa mensagem e foca o primeiro. */
function pendentes(lista) {
    const faltando = lista.filter(([, ok]) => !ok);
    if (!faltando.length) return false;
    Swal.fire({ icon: "warning", title: "Preencha os campos", html: `<ul style="text-align:left;margin:0">${faltando.map(([rotulo]) => `<li>${escapar(rotulo)}</li>`).join("")}</ul>` })
        .then(() => $(faltando[0][2]).trigger("focus"));
    return true;
}

export async function abrirEfetuarContato({ cliente: c, url, aoAlterar = () => {} }) {
    const nome = escapar(`${c.codigo} - ${textoValido(c.apelido) || c.nome || ""}`);
    const $m = janela("Efetuar contato", nome, "modal-lg");
    let d;
    try { d = await consultar(url); } catch (e) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${e.status === 403 ? (e.mensagem || "Acesso negado.") : escapar(e.mensagem || "Não foi possível carregar agora. Tente novamente.")}</div>`);
        return;
    }
    $m.find(".modal-title").text("Efetuar contato");
    $m.find(".modal-title").next(".grid-subtitulo").html(escapar(`${d.cliente.codigo} - ${textoValido(d.cliente.apelido) || d.cliente.nome || ""}`));
    const tel = telefone(d.cliente.celular) || telefone(d.cliente.telefone) || telefone(d.cliente.telefone_res);
    const compradores = d.compradores.map((x) => {
        const t = telefone(x.celular) || telefone(x.telefone);
        return `<li><b>${escapar(x.nome || "—")}</b>${x.setor ? ` <span class="grid-subtitulo">(${escapar(x.setor)})</span>` : ""}<div class="grid-subtitulo">${[t, x.email].filter(Boolean).map(escapar).join(" · ") || "sem telefone ou e-mail"}</div></li>`;
    });
    const formulario = d.pode.novo ? `
        <form id="ce_form" onsubmit="return false">
            <div class="form-row">
                <div class="form-group col-sm-5">
                    <label for="ce_canal" class="obrigatorio">Canal</label>
                    <select id="ce_canal" class="form-control"><option value="">Escolha…</option>${Object.entries(d.canais).map(([k, v]) => `<option value="${escapar(k)}">${escapar(v)}</option>`).join("")}</select>
                </div>
                <div class="form-group col-sm-7 d-flex align-items-end">
                    <div class="custom-control custom-checkbox mb-2">
                        <input type="checkbox" class="custom-control-input" id="ce_efetivado" checked>
                        <label class="custom-control-label" for="ce_efetivado">Contato efetivado (falou com o cliente)</label>
                    </div>
                </div>
            </div>
            <div class="form-group mb-1">
                <label for="ce_mensagem" class="obrigatorio">O que foi tratado</label>
                <textarea id="ce_mensagem" class="form-control" rows="4" maxlength="5000"></textarea>
                <p class="ajuda mb-0">Efetivado atualiza a data do último contato do cliente${d.cliente.rede ? " e de todos os clientes da mesma rede/grupo" : ""}.</p>
            </div>
        </form>`
        : `<button type="button" class="btn btn-outline-primary" data-sem-permissao="${escapar(avisoAcao("contatos-novo"))}"><i class="fas fa-plus mr-1"></i>Registrar contato</button>`;
    $m.find(".modal-body").html(`
        <div class="pd-linha mb-2"><span>Telefone</span><span>${tel ? escapar(tel) : "—"}</span></div>
        <div class="pd-linha mb-3"><span>Último contato</span><span id="ce_ultimo">${dataBr(d.cliente.ultimo_contato) || "—"}</span></div>
        <h6>Compradores</h6>
        ${compradores.length ? `<ul class="barras-lista mb-3">${compradores.join("")}</ul>` : '<p class="text-muted">Nenhum contato marcado como comprador.</p>'}
        <h6>Novo contato</h6>
        ${formulario}
        <h6 class="mt-3">Últimos contatos</h6>
        <ul class="barras-lista" id="ce_lista">${d.efetuados.map((x) => linhaEfetuado(x, d.pode.excluir)).join("")}</ul>
        <p class="text-muted ${d.efetuados.length ? "d-none" : ""}" id="ce_vazio">Nenhum contato registrado.</p>`);

    /** Relê os contatos (com o nome de quem lançou) depois de gravar ou excluir. */
    const recarregarLista = async () => {
        try {
            const n = await consultar(url);
            $("#ce_lista").html(n.efetuados.map((x) => linhaEfetuado(x, n.pode.excluir)).join(""));
            $("#ce_vazio").toggleClass("d-none", n.efetuados.length > 0);
            $("#ce_ultimo").text(dataBr(n.cliente.ultimo_contato) || "—");
        } catch (e) { /* a lista fica como estava */ }
    };

    $m.on("click", ".ce-excluir", async function () {
        const $li = $(this).closest("li");
        const ok = await Swal.fire({ icon: "warning", title: "Excluir este contato?", text: "O registro sai do histórico de contatos do cliente.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#b91c1c" });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("DELETE", `${url}/${encodeURIComponent($li.data("id"))}`);
        if (!r.ok) { avisarErroApi(r, "Não foi possível excluir o contato"); return; }
        toastr["success"](r.dados.message || "Contato excluído.");
        await recarregarLista();
        aoAlterar(c.codigo);
    });

    if (!d.pode.novo) return;
    $m.on("shown.bs.modal", () => $("#ce_canal").trigger("focus"));
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button><button type="button" class="btn btn-primary ce-salvar"><i class="fas fa-check mr-1"></i>Registrar contato</button>');
    $m.find(".ce-salvar").on("click", async function () {
        const corpo = { canal: $("#ce_canal").val(), mensagem: $("#ce_mensagem").val().trim(), efetivado: $("#ce_efetivado").is(":checked") };
        if (pendentes([["Canal", corpo.canal, "#ce_canal"], ["O que foi tratado", corpo.mensagem, "#ce_mensagem"]])) return;
        $(this).prop("disabled", true);
        const r = await api_requisicao("POST", url, corpo);
        $(this).prop("disabled", false);
        if (!r.ok) { avisarErroApi(r, "Não foi possível registrar o contato"); return; }
        toastr["success"](r.dados.message || "Contato registrado.");
        $("#ce_mensagem").val("");
        $("#ce_canal").val("");
        await recarregarLista();
        aoAlterar(c.codigo);
    });
}
