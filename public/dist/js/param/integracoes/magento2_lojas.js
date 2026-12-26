import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Integrações > Magento 2: cartões "Lojas do Magento (sites)" e "Vendedor de cada loja" (usado por magento2.js).
 * Lojas: cadastro compartilhado pelas empresas, gravado na hora em /integracao/magento2/lojas (não espera o "Salvar").
 * Vendedores: lista da empresa, gravada junto com o "Salvar" em PUT /integracao/magento2/empresa/:id/vendedores.
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const bloqueado = (sel) => $(sel).is("[data-sem-permissao]");

// ------------------------------------------------------------------------------------------------- lojas

let lojas = [];
let sites = [];
// Sem permissão o botão continua visível e o clique mostra o aviso (templates/admin_template.php)
const semPermissao = (acao) => { const aviso = avisoPermissao(acao); return aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""; };

function desenharLojas() {
    $("#m2_lojas").html(lojas.length ? lojas.map((l) => {
        const usos = (l.usos || []).join(", ");
        const selo = l.ativo === "S" ? '<span class="badge badge-success">Ativa</span>' : '<span class="badge badge-secondary">Inativa</span>';
        return `<tr data-id="${l.id}">
            <td class="grid-numero">${l.codigo_loja}</td>
            <td class="text-wrap text-break"><span class="grid-titulo">${escapar(l.descricao)}</span><div class="d-md-none">${selo}<div class="grid-subtitulo">${escapar(usos || "Sem uso")}</div></div></td>
            <td class="d-none d-md-table-cell small text-wrap">${escapar(usos || "Sem uso")}</td>
            <td class="d-none d-md-table-cell">${selo}</td>
            <td class="text-right text-nowrap">
                <button type="button" class="btn btn-sm btn-light border btn-loja-alterar" ${semPermissao("loja-alterar")} title="Alterar" aria-label="Alterar ${escapar(l.descricao)}"><i class="fas fa-pen"></i></button>
                <button type="button" class="btn btn-sm btn-light border btn-loja-excluir" ${semPermissao("loja-excluir")} title="Excluir" aria-label="Excluir ${escapar(l.descricao)}"><i class="fas fa-trash"></i></button></td></tr>`;
    }).join("") : '<tr><td colspan="5" class="text-muted">Nenhuma loja cadastrada: os produtos vão para o site da integração.</td></tr>');
    // Sites que a loja informou no "Testar conexão" e ainda não estão no cadastro
    const novos = sites.filter((s) => !lojas.some((l) => Number(l.codigo_loja) === Number(s.id)));
    $("#m2_sites_novos").toggleClass("d-none", !novos.length).html(novos.length
        ? `<i class="fas fa-info-circle mr-1"></i>Sites encontrados na loja e ainda não cadastrados: ${novos.map((s) => `<a href="#" class="loja-sugerida" data-codigo="${Number(s.id)}">${escapar(s.nome)} (${Number(s.id)})</a>`).join(", ")}. Clique para cadastrar.` : "");
}

async function carregarLojas() {
    const r = await api_requisicao("GET", "/integracao/magento2/lojas");
    if (!r.ok) return $("#m2_lojas").html(`<tr><td colspan="5" class="text-muted">${r.status === 403 ? "Sem permissão para consultar as lojas." : "Não foi possível carregar as lojas."}</td></tr>`);
    lojas = r.dados.data || [];
    desenharLojas();
}

/** Janela de incluir/alterar: o erro da API aparece nela, sem perder o que foi digitado. */
async function editarLoja(loja = {}) {
    const nova = !loja.id;
    const r = await Swal.fire({
        title: nova ? "Nova loja" : "Alterar loja", showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Cancelar", focusConfirm: false, showLoaderOnConfirm: true,
        html: `<div class="text-left">
            <div class="form-group"><label for="loja_codigo" class="obrigatorio">Código do site no Magento</label>
                <input type="number" min="1" step="1" inputmode="numeric" class="form-control" id="loja_codigo" value="${escapar(loja.codigo_loja || "")}">
                <p class="ajuda mb-0">O número do site (website). Use "Testar conexão" para ver os sites da loja.</p></div>
            <div class="form-group"><label for="loja_descricao" class="obrigatorio">Descrição</label>
                <input type="text" maxlength="100" class="form-control" id="loja_descricao" value="${escapar(loja.descricao || "")}"></div>
            <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input" id="loja_ativo" ${loja.ativo === "N" ? "" : "checked"}>
                <label class="custom-control-label" for="loja_ativo">Ativa</label></div>
            <p class="ajuda mb-0">Inativa, ela deixa de ser oferecida para novos produtos. Os produtos que já estão nela não mudam.</p></div>`,
        didOpen: () => $(loja.codigo_loja ? "#loja_descricao" : "#loja_codigo").trigger("focus"),
        preConfirm: async () => {
            const dados = { codigo_loja: $("#loja_codigo").val().trim(), descricao: $("#loja_descricao").val().trim(), ativo: $("#loja_ativo").is(":checked") ? "S" : "N" };
            const faltam = [!(Number(dados.codigo_loja) > 0) && "o código do site", !dados.descricao && "a descrição"].filter(Boolean);
            if (faltam.length) { Swal.showValidationMessage(`Informe ${faltam.join(" e ")}.`); return false; }
            const g = await api_requisicao(nova ? "POST" : "PUT", `/integracao/magento2/lojas${nova ? "" : `/${loja.id}`}`, dados);
            if (g.ok) return g.dados;
            if (g.status === 403) return { negado: g };
            Swal.showValidationMessage(escapar((g.dados && g.dados.message) || "Não foi possível salvar a loja. Tente novamente."));
            return false;
        },
    });
    if (!r.isConfirmed) return;
    if (r.value.negado) return avisarErroApi(r.value.negado, "Não foi possível salvar a loja");
    toastr.success(r.value.message);
    carregarLojas();
}

async function excluirLoja(loja) {
    const c = await Swal.fire({ icon: "warning", title: "Excluir a loja?", text: `"${loja.descricao}" sai do cadastro. Ela só é excluída se nenhum produto, grade ou serviço a usar.`, showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar" });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/integracao/magento2/lojas/${loja.id}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível excluir a loja");
    toastr.success(r.dados.message);
    carregarLojas();
}

/** Sites devolvidos pelo "Testar conexão": os que faltam no cadastro viram sugestão. */
export function sugerirSites(lista) {
    sites = lista || [];
    desenharLojas();
}

// --------------------------------------------------------------------------------------------- vendedores

let empresa = null;
let alterados = false;
const VAZIA = '<tr class="vazio"><td colspan="3" class="text-muted">Nenhum: todos os pedidos usam o vendedor padrão.</td></tr>';

// No celular a loja ocupa a linha inteira e o vendedor vem embaixo
function linhaVendedor(v = {}) {
    const nome = v.vendedor_id ? `${v.vendedor_id} - ${v.vendedor_nome || "não encontrado"}${v.vendedor_ativo === "N" ? " (inativo)" : ""}` : "";
    return `<tr class="d-flex flex-wrap d-md-table-row" data-vendedor="${v.vendedor_id || ""}">
        <td style="flex:0 0 100%"><input type="text" class="form-control form-control-sm v-loja" maxlength="100" list="m2_lojas_pedidos" value="${escapar(v.loja || "")}" placeholder="Nome ou código da loja" aria-label="Loja"></td>
        <td class="flex-fill"><div class="input-group input-group-sm"><input type="text" class="form-control v-nome" readonly value="${escapar(nome)}" placeholder="Escolha o vendedor" aria-label="Vendedor">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-vendedor-buscar" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button></div></div></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-vendedor-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}

export async function carregarVendedores() {
    const r = await api_requisicao("GET", `/integracao/magento2/empresa/${empresa}/vendedores`);
    if (!r.ok) return $("#m2_vendedores").html('<tr class="vazio"><td colspan="3" class="text-danger">Não foi possível carregar os vendedores.</td></tr>');
    $("#m2_vendedores").html((r.dados.data || []).map(linhaVendedor).join("") || VAZIA);
    $("#m2_lojas_pedidos").html((r.dados.lojas_dos_pedidos || []).map((l) => `<option value="${escapar(l.loja)}">${l.codigo ? `código ${l.codigo}` : ""}</option>`).join(""));
    alterados = false;
}

export const vendedoresAlterados = () => alterados;

/** Linhas preenchidas; devolve null (com o aviso) se alguma está pela metade ou repetida. */
export function vendedoresDaTela() {
    const lista = $("#m2_vendedores tr").not(".vazio").map(function () {
        return { loja: $(this).find(".v-loja").val().trim(), vendedor_id: Number($(this).attr("data-vendedor")) || null };
    }).get().filter((v) => v.loja || v.vendedor_id);
    const repetidas = lista.map((v) => v.loja.toLowerCase());
    let aviso = "";
    if (lista.some((v) => !v.loja || !v.vendedor_id)) aviso = "Informe a loja e o vendedor em todas as linhas (ou remova a linha).";
    else if (new Set(repetidas).size !== repetidas.length) aviso = "A mesma loja aparece em duas linhas.";
    if (!aviso) return lista;
    Swal.fire({ icon: "warning", title: "Revise o vendedor de cada loja", text: aviso });
    return null;
}

export const salvarVendedores = (vendedores) => api_requisicao("PUT", `/integracao/magento2/empresa/${empresa}/vendedores`, { vendedores });

// ------------------------------------------------------------------------------------------------ início

export function iniciarLojas(codigoEmpresa) {
    empresa = codigoEmpresa;
    const daLinha = (el) => lojas.find((l) => l.id === Number($(el).closest("tr").data("id")));
    $("#btn_loja_nova").on("click", () => { if (!bloqueado("#btn_loja_nova")) editarLoja(); });
    $("#m2_sites_novos").on("click", ".loja-sugerida", function (e) {
        e.preventDefault();
        if (bloqueado("#btn_loja_nova")) return document.getElementById("btn_loja_nova").click();
        const s = sites.find((x) => Number(x.id) === Number($(this).data("codigo")));
        editarLoja({ codigo_loja: s.id, descricao: s.nome });
    });
    $("#m2_lojas").on("click", ".btn-loja-alterar", function () { if (!bloqueado(this)) editarLoja(daLinha(this)); })
        .on("click", ".btn-loja-excluir", function () { if (!bloqueado(this)) excluirLoja(daLinha(this)); });

    $("#btn_vendedor_novo").on("click", () => {
        if (bloqueado("#btn_vendedor_novo")) return;
        $("#m2_vendedores tr.vazio").remove();
        $("#m2_vendedores").append(linhaVendedor());
        $("#m2_vendedores tr:last .v-loja").trigger("focus");
        alterados = true;
    });
    $("#m2_vendedores").on("input", ".v-loja", () => { alterados = true; })
        .on("click", ".btn-vendedor-remover", function () {
            $(this).closest("tr").remove();
            if (!$("#m2_vendedores tr").length) $("#m2_vendedores").html(VAZIA);
            alterados = true;
        })
        .on("click", ".btn-vendedor-buscar", function () {
            const $l = $(this).closest("tr");
            buscarColaborador({
                titulo: "Vendedor da loja",
                aoSelecionar: (c) => { $l.attr("data-vendedor", c.codigo).find(".v-nome").val(textoColaborador(c)); alterados = true; },
            });
        });
    carregarLojas();
}
