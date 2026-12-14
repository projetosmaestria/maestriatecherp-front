import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, textoValido } from "./listagem.js";

/*
 * "Catálogos enviados" do menu Mais ações do cliente (TFRM_ConsultaCatalogosCliente do desktop): os catálogos do
 * cliente, dos lotes e os individuais, com a inclusão de um envio individual, a marcação de enviado, a remoção do
 * individual ainda não enviado (479.07) e a etiqueta do cliente em PDF (480.06), que pode marcar os selecionados como
 * enviados. API /cliente/:id/catalogos. Sem a permissão o botão aparece e o clique mostra o aviso.
 */

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const ORIGEM = { individual: "Individual", lote: "Lote", lote_excluido: "Lote excluído" };

let atual = null; // { c, dados, aoAlterar }

function atributosBotao(acao) {
    const aviso = avisoPermissao(acao);
    return aviso ? `data-sem-permissao="${escapar(aviso)}"` : "";
}

function modal(c) {
    $("#modal-catalogos-cliente").remove();
    $("body").append(`
        <div class="modal fade" id="modal-catalogos-cliente" tabindex="-1" role="dialog" aria-labelledby="titulo_catalogos_cliente" aria-hidden="true">
            <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_catalogos_cliente">Catálogos enviados</h5>
                        <div class="grid-subtitulo">${escapar(c.codigo)} · ${escapar(textoValido(c.apelido) || c.nome || "")}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body"><div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>
                    <div class="modal-footer flex-wrap" style="gap:.5rem">
                        <button type="button" class="btn btn-outline-secondary" id="btnCatMarcar" ${atributosBotao("catalogos-vincular")}><i class="fas fa-check mr-1"></i> Marcar como enviado <span class="cat-qtd"></span></button>
                        <button type="button" class="btn btn-outline-secondary" id="btnCatEtiqueta" ${atributosBotao("catalogos-etiqueta")}><i class="fas fa-tags mr-1"></i> Etiqueta</button>
                        <button type="button" class="btn btn-light border ml-auto" data-dismiss="modal">Fechar</button>
                    </div>
                </div>
            </div>
        </div>`);
    const $m = $("#modal-catalogos-cliente");
    $m.on("hidden.bs.modal", () => { $m.remove(); atual = null; });
    // A etiqueta e as confirmações (SweetAlert com campos) abrem por cima: sem soltar o foco do Bootstrap os campos não aceitam digitação
    $m.on("shown.bs.modal", () => $(document).off("focusin.bs.modal"));
    $m.modal("show");
    return $m;
}

const selecionadas = () => $("#modal-catalogos-cliente .cat-sel:checked").map((_, el) => Number(el.value)).get();

function atualizarContagem() {
    const n = selecionadas().length;
    $("#modal-catalogos-cliente .cat-qtd").text(n ? `(${n})` : "");
    const total = $("#modal-catalogos-cliente .cat-sel").length;
    $("#cat_todos").prop("checked", total > 0 && n === total).prop("indeterminate", n > 0 && n < total);
}

function seloEnvio(l) {
    if (l.envio) return `<span class="badge badge-success">Enviado ${escapar(dataBr(l.envio))}</span>`;
    if (l.envio_lote) return `<span class="badge badge-success">Lote enviado ${escapar(dataBr(l.envio_lote))}</span>`;
    return '<span class="badge badge-warning">Não enviado</span>';
}

function desenhar() {
    const { dados } = atual;
    const $corpo = $("#modal-catalogos-cliente .modal-body");
    const opcoes = dados.catalogos.map((k) => `<option value="${k.id}">${escapar(k.descricao)}</option>`).join("");
    const incluir = `
        <form class="form-row align-items-end mb-3" id="form-cat-incluir" onsubmit="return false">
            <div class="col-12 col-md-8 form-group mb-2 mb-md-0">
                <label for="cat_catalogo" class="font-weight-bold mb-1">Incluir catálogo (envio individual)</label>
                <select id="cat_catalogo" class="form-control"><option value="">Escolha o catálogo</option>${opcoes}</select>
            </div>
            <div class="col-12 col-md-4">
                <button type="submit" class="btn btn-primary btn-block" id="btnCatIncluir" ${atributosBotao("catalogos-vincular")}><i class="fas fa-plus mr-1"></i> Incluir</button>
            </div>
        </form>`;
    const linhas = dados.data.map((l) => {
        const origem = l.tipo === "lote" ? `Lote ${escapar(l.lote)}${l.cadastro_lote ? `<div class="grid-subtitulo">de ${escapar(dataBr(l.cadastro_lote))}</div>` : ""}` : escapar(ORIGEM[l.tipo]);
        const remover = l.tipo === "individual" && !l.enviado
            ? `<button type="button" class="btn btn-sm btn-outline-danger btn-cat-remover" data-linha="${l.linha}" title="Remover" aria-label="Remover ${escapar(l.catalogo_nome)}" ${atributosBotao("catalogos-vincular")}><i class="fas fa-trash-alt"></i></button>`
            : "";
        return `<tr>
            <td class="align-middle"><input type="checkbox" class="cat-sel" value="${l.linha}" aria-label="Selecionar ${escapar(l.catalogo_nome)}"></td>
            <td><div class="grid-titulo">${escapar(l.catalogo_nome || `Catálogo ${l.catalogo}`)}</div><div class="grid-subtitulo">${l.contato_nome ? `A/C ${escapar(l.contato_nome)}` : ""}</div></td>
            <td>${origem}</td>
            <td>${seloEnvio(l)}</td>
            <td class="d-none d-md-table-cell">${escapar(l.usuario_nome || (l.usuario ? `Usuário ${l.usuario}` : ""))}</td>
            <td class="text-right">${remover}</td>
        </tr>`;
    }).join("");
    const tabela = dados.data.length
        ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-0">
            <thead><tr><th style="width:2rem"><input type="checkbox" id="cat_todos" aria-label="Selecionar todos"></th><th>Catálogo</th><th>Origem</th><th>Envio</th><th class="d-none d-md-table-cell">Usuário</th><th></th></tr></thead>
            <tbody>${linhas}</tbody></table></div>`
        : '<p class="text-muted mb-0">O cliente ainda não recebeu catálogos.</p>';
    $corpo.html(`${incluir}${tabela}
        <p class="small text-muted mt-2 mb-0">Catálogos de lote: para tirar o cliente do lote, use Gestão de Vendas &gt; Catálogos - Lotes. O envio individual pode ser removido enquanto não for enviado.</p>`);
    atualizarContagem();
}

async function carregar() {
    const r = await api_requisicao("GET", `/cliente/${encodeURIComponent(atual.c.codigo)}/catalogos`);
    if (!r.ok) {
        $("#modal-catalogos-cliente .modal-body").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar agora. Tente novamente.")}</div>`);
        $("#btnCatMarcar, #btnCatEtiqueta").prop("disabled", true);
        return;
    }
    atual.dados = r.dados;
    desenhar();
}

async function incluirCatalogo() {
    const catalogo = Number($("#cat_catalogo").val());
    if (!catalogo) { toastr["warning"]("Escolha o catálogo."); $("#cat_catalogo").trigger("focus"); return; }
    const $b = $("#btnCatIncluir").prop("disabled", true);
    const r = await api_requisicao("POST", `/cliente/${encodeURIComponent(atual.c.codigo)}/catalogos`, { catalogo });
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível incluir o catálogo");
    toastr["success"](r.dados.message);
    await carregar();
}

async function marcarEnviado() {
    const linhas = selecionadas();
    if (!linhas.length) return toastr["warning"]("Selecione os catálogos que foram enviados.");
    const ok = await Swal.fire({
        icon: "question", title: "Marcar como enviado",
        text: `Marcar ${linhas.length} catálogo(s) como enviado(s) hoje? A data do último envio de catálogo do cliente também é atualizada.`,
        showCancelButton: true, confirmButtonText: "Marcar", cancelButtonText: "Cancelar",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("POST", `/cliente/${encodeURIComponent(atual.c.codigo)}/catalogos/enviados`, { linhas });
    if (!r.ok) return avisarErroApi(r, "Não foi possível marcar os catálogos");
    toastr[r.dados.marcados ? "success" : "info"](r.dados.message);
    if (r.dados.marcados && atual.aoAlterar) atual.aoAlterar(atual.c.codigo);
    await carregar();
}

async function remover(linha) {
    const l = atual.dados.data.find((x) => x.linha === linha);
    const ok = await Swal.fire({
        icon: "warning", title: "Remover catálogo", text: `Remover "${l ? l.catalogo_nome : "o catálogo"}" da lista do cliente?`,
        showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/cliente/${encodeURIComponent(atual.c.codigo)}/catalogos/${linha}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível remover o catálogo");
    toastr["success"](r.dados.message);
    await carregar();
}

async function etiqueta() {
    const { dados } = atual;
    const linhas = selecionadas();
    const gabaritos = dados.gabaritos.map((g) => `<option value="${escapar(g.chave)}" data-por-pagina="${g.por_pagina}">${escapar(g.grupo ? `${g.grupo}: ${g.nome}` : g.nome)}</option>`).join("");
    const enderecos = Object.entries(dados.enderecos).map(([k, v], i) => `<div class="custom-control custom-radio custom-control-inline">
        <input type="radio" class="custom-control-input" name="cat_et_endereco" id="cat_et_end_${k}" value="${k}" ${i ? "" : "checked"}>
        <label class="custom-control-label" for="cat_et_end_${k}">${escapar(v)}</label></div>`).join("");
    const r = await Swal.fire({
        title: "Etiqueta do cliente", width: 560, showCancelButton: true, confirmButtonText: "Gerar PDF", cancelButtonText: "Cancelar",
        html: `<div class="text-left">
            <div class="form-group"><label for="cat_et_gabarito" class="font-weight-bold">Folha ou rolo</label><select id="cat_et_gabarito" class="form-control">${gabaritos}</select></div>
            <div class="form-group"><span class="d-block font-weight-bold mb-1">Endereço</span>${enderecos}</div>
            <div class="form-row">
                <div class="form-group col-6"><label for="cat_et_copias" class="font-weight-bold">Cópias</label><input type="number" id="cat_et_copias" class="form-control" min="1" max="100" value="1"></div>
                <div class="form-group col-6"><label for="cat_et_posicao" class="font-weight-bold">Começar na etiqueta</label><input type="number" id="cat_et_posicao" class="form-control" min="1" value="1"></div>
            </div>
            <div class="custom-control custom-checkbox">
                <input type="checkbox" class="custom-control-input" id="cat_et_marcar" ${linhas.length ? "" : "disabled"}>
                <label class="custom-control-label" for="cat_et_marcar">Marcar os ${linhas.length || ""} catálogo(s) selecionado(s) como enviado(s)</label>
            </div>
            ${linhas.length ? "" : '<small class="form-text text-muted">Para marcar o envio junto, selecione os catálogos na lista antes.</small>'}
        </div>`,
        preConfirm: () => {
            const max = Number($("#cat_et_gabarito option:selected").data("por-pagina")) || 1;
            const posicao = Number($("#cat_et_posicao").val());
            const copias = Number($("#cat_et_copias").val());
            if (!(copias >= 1 && copias <= 100)) { Swal.showValidationMessage("Cópias de 1 a 100."); return false; }
            if (!(posicao >= 1 && posicao <= max)) { Swal.showValidationMessage(`Começar na etiqueta de 1 a ${max}.`); return false; }
            return {
                gabarito: $("#cat_et_gabarito").val(), endereco: $("input[name=cat_et_endereco]:checked").val() || "P", copias, posicao_inicial: posicao,
                marcar_envio: $("#cat_et_marcar").is(":checked"), linhas,
            };
        },
    });
    if (!r.isConfirmed) return;
    // A aba é aberta no clique (sem bloqueio de pop-up) e recebe o PDF quando ele chega
    const aba = window.open("", "_blank");
    const g = await api_requisicao("POST", `/cliente/${encodeURIComponent(atual.c.codigo)}/catalogos/etiqueta`, r.value);
    if (!g.ok) { if (aba) aba.close(); return avisarErroApi(g, "Não foi possível gerar a etiqueta"); }
    const bytes = Uint8Array.from(atob(g.dados.pdf), (ch) => ch.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    if (aba && !aba.closed) aba.location.href = url; else window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 120000);
    toastr["success"](`${g.dados.etiquetas} etiqueta(s)${g.dados.marcados ? `; ${g.dados.marcados} catálogo(s) marcado(s) como enviado(s)` : ""}.`);
    if (g.dados.avisos.length) toastr["warning"](escapar(g.dados.avisos.join(" ")), "", { timeOut: 15000 });
    if (g.dados.marcados) { if (atual.aoAlterar) atual.aoAlterar(atual.c.codigo); await carregar(); }
}

/** Abre a janela dos catálogos do cliente `c` ({ codigo, nome, apelido }). */
function abrirCatalogos(c, aoAlterar) {
    atual = { c, dados: null, aoAlterar };
    const $m = modal(c);
    $m.on("submit", "#form-cat-incluir", (e) => { e.preventDefault(); if (!$("#btnCatIncluir").is("[data-sem-permissao]")) incluirCatalogo(); });
    $m.on("change", "#cat_todos", function () { $m.find(".cat-sel").prop("checked", this.checked); atualizarContagem(); });
    $m.on("change", ".cat-sel", atualizarContagem);
    $m.on("click", ".btn-cat-remover:not([data-sem-permissao])", function () { remover(Number(this.dataset.linha)); });
    $m.on("click", "#btnCatMarcar:not([data-sem-permissao])", marcarEnviado);
    $m.on("click", "#btnCatEtiqueta:not([data-sem-permissao])", etiqueta);
    carregar();
}

export { abrirCatalogos };
