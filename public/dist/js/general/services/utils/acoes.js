import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base, janela, consultar, falhou, tabela, moeda, qtd, dataBr, listaPaginada } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { buscarFornecedor, nomeFornecedor } from "../../../helpers/buscas/fornecedor.js";

/*
 * Menu "Mais ações" dos serviços (grid, prévia e tela): ver, alterar, inativar/reativar, as três consultas do menu do
 * botão direito do desktop (Servicos.pas, na mesma ordem) e excluir:
 *   "Clientes que compraram este serviço (baseado nas últimas compras)"  013.06  ClientesServ.pas
 *   "Fornecedores deste serviço"                                         013.07  ForServ.pas (vincular/alterar/tirar com 013.03)
 *   "Fornecedores deste serviço (baseado nas últimas compras)"           013.07  FornecServ.pas
 * Sem a permissão (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso; a API confere de novo.
 */

export function menuAcoes(r) {
    const situacao = r.ativo === "N" ? ["reativar", "fa-check", "Reativar"] : ["inativar", "fa-ban", "Inativar"];
    return itensMenu([
        ["Serviço", [["ver", "fa-eye", "Ver serviço"], ["alterar", "fa-pen", "Alterar"], situacao]],
        ["Consultas", [
            ["clientes", "fa-users", "Clientes que compraram este serviço (baseado nas últimas compras)"],
            ["fornecedores", "fa-truck", "Fornecedores deste serviço"],
            ["fornecedores-compras", "fa-truck-loading", "Fornecedores deste serviço (baseado nas últimas compras)"],
        ]],
        ["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]],
    ], { atributo: "acao-servico", codigo: r.codigo });
}

const nome = (r) => `o serviço ${r.codigo}${r.descricao ? ` - "${r.descricao}"` : ""}`;

/** Exclui (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(ids, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir serviço(s)",
        html: `Excluir definitivamente ${escapar(descricao)}?
            <p class="small text-muted mt-2 mb-0">O serviço com movimento (notas, orçamentos, compras, estrutura de produtos...) não pode ser excluído: inative-o. Se algum não puder, nenhum é excluído.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/servico_cadastro/${ids.join(",")}`);
    if (!r.ok) {
        const itens = (r.dados && Array.isArray(r.dados.erros) && r.dados.erros) || [];
        if (r.status === 409 && itens.length > 1) {
            await Swal.fire({ icon: "warning", title: "Nenhum serviço foi excluído", html: `<ul class="text-left small">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: "#06afa8" });
        } else avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Inativa ou reativa. Devolve true quando mudou. */
export async function mudarSituacao(ids, descricao, ativo) {
    const inativar = ativo === "N";
    const ok = await Swal.fire({
        icon: "question", title: inativar ? "Inativar serviço(s)" : "Reativar serviço(s)",
        html: `${inativar ? "Inativar" : "Reativar"} ${escapar(descricao)}?${inativar ? '<p class="small text-muted mt-2 mb-0">Inativo, o serviço não aparece mais para vender ou comprar; o que já tem ele continua igual.</p>' : ""}`,
        showCancelButton: true, confirmButtonText: inativar ? "Inativar" : "Reativar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", `/servico_cadastro/${inativar ? "inativar" : "reativar"}/${ids.join(",")}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível mudar a situação"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/* ------------------------------------------------------------------ consultas (ForServ, FornecServ e ClientesServ do desktop) */

const subtituloServico = (codigo, r) => escapar(`${codigo} - ${r.descricao || ""}`);
const local = (x) => [x.cidade, x.estado].filter(Boolean).join(" - ");
/** Botão de linha: sem a permissão de alterar continua visível e o clique mostra o aviso. */
const botaoLinha = (classe, icone, titulo, fornecedor) => {
    const aviso = avisoPermissao("alterar");
    const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-fornecedor="${escapar(fornecedor)}"`;
    return `<button type="button" class="btn btn-sm btn-light border ${aviso ? "" : classe}" ${atributos} title="${titulo}" aria-label="${titulo}"><i class="fas ${icone}"></i></button>`;
};

/* "Fornecedores deste serviço" (ForServ.pas): os vinculados, com busca, vincular, alterar e tirar */
function abrirFornecedores(codigo, r) {
    const $m = janela("Fornecedores deste serviço", subtituloServico(codigo, r));
    const aviso = avisoPermissao("alterar");
    let temporizador = null;
    let registros = new Map();
    $m.find(".modal-body").html(`
        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
            <div class="flex-grow-1" style="min-width:12rem;max-width:22rem"><input type="search" class="form-control fs-texto" placeholder="Nome, fantasia ou CNPJ" aria-label="Buscar fornecedor"></div>
            <button type="button" class="btn btn-outline-primary ${aviso ? "" : "fs-vincular"}" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""}><i class="fas fa-plus mr-1"></i>Vincular fornecedor</button>
        </div>
        <div class="fs-form card card-body p-2 mb-2 d-none"></div>
        <div class="tela-resumo mb-2 fs-resumo"></div>
        <div class="fs-lista"></div>`);

    const desenhar = async () => {
        let d;
        try { d = await consultar(`/servico_cadastro/${codigo}/fornecedores?${new URLSearchParams({ texto: $m.find(".fs-texto").val() || "" })}`); } catch (e) { return falhou($m, e); }
        registros = new Map(d.vinculados.map((v) => [String(v.fornecedor), v]));
        $m.find(".fs-resumo").text(`${d.vinculados.length.toLocaleString("pt-BR")} fornecedor(es) vinculado(s)`);
        $m.find(".fs-lista").html(tabela([["Fornecedor"], ["Código no fornecedor"], ["Última compra"], ["Último custo", true], [""]], d.vinculados.map((v) => `<tr>
                <td><div class="grid-titulo">${escapar(v.nome)}</div><div class="grid-subtitulo">${escapar([`Cód. ${v.fornecedor_codigo}`, v.nome !== v.razao_social ? v.razao_social : "", local(v), v.telefone].filter(Boolean).join(" · "))}</div></td>
                <td class="grid-numero">${escapar(v.codigo_fornecedor) || "—"}</td><td class="text-nowrap">${dataBr(v.ultima_compra) || "—"}</td><td class="text-right grid-numero">${moeda(v.ultimo_custo)}</td>
                <td class="text-right text-nowrap">${botaoLinha("fs-alterar", "fa-pen", "Alterar", v.fornecedor)}
                    ${botaoLinha("fs-tirar", "fa-unlink", "Tirar o vínculo", v.fornecedor)}</td>
            </tr>`), $m.find(".fs-texto").val() ? "Nenhum fornecedor vinculado encontrado com esta busca." : "Nenhum fornecedor vinculado a este serviço."));
    };

    // Formulário do vínculo (CadForServ.pas): no novo o fornecedor vem da busca; na alteração ele não muda
    const abrirForm = (v, novo) => {
        $m.find(".fs-form").removeClass("d-none").html(`
            <div class="font-weight-bold mb-2">${novo ? "Vincular" : "Alterar"}: ${escapar(v.nome)} <small class="text-muted">Cód. ${escapar(v.fornecedor_codigo ?? v.fornecedor)}</small></div>
            <div class="form-row">
                <div class="form-group col-12 col-md-4 mb-2"><label for="fs_codigo">Código no fornecedor</label><input type="text" id="fs_codigo" class="form-control" maxlength="20" value="${escapar(v.codigo_fornecedor || "")}"><small class="form-text text-muted">Como o fornecedor chama este serviço.</small></div>
                <div class="form-group col-6 col-md-4 mb-2"><label for="fs_data">Última compra</label><input type="date" id="fs_data" class="form-control" value="${escapar(v.ultima_compra || "")}"></div>
                <div class="form-group col-6 col-md-4 mb-2"><label for="fs_custo">Último custo (R$)</label><input type="text" id="fs_custo" class="form-control text-right" inputmode="decimal" value="${(Number(v.ultimo_custo) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}"></div>
            </div>
            <div class="d-flex justify-content-end" style="gap:.5rem"><button type="button" class="btn btn-light border fs-cancelar">Cancelar</button><button type="button" class="btn btn-primary fs-gravar"><i class="fas fa-save mr-1"></i>Salvar</button></div>`)
            .data({ fornecedor: v.fornecedor, novo });
        $m.find("#fs_codigo").trigger("focus");
    };

    $m.on("input", ".fs-texto", () => { clearTimeout(temporizador); temporizador = setTimeout(desenhar, 350); });
    $m.on("click", ".fs-vincular", () => buscarFornecedor({
        titulo: "Vincular fornecedor ao serviço",
        aoSelecionar: (f) => {
            setTimeout(() => $("body").addClass("modal-open"), 400);
            const ja = registros.get(String(f.codigo));
            if (ja) { toastr["info"]("Este fornecedor já está vinculado: altere os dados dele na lista."); return abrirForm(ja, false); }
            abrirForm({ fornecedor: f.codigo, fornecedor_codigo: f.codigo, nome: nomeFornecedor(f) }, true);
        },
    }));
    $m.on("click", ".fs-alterar", function () { const v = registros.get(String($(this).data("fornecedor"))); if (v) abrirForm(v, false); });
    $m.on("click", ".fs-cancelar", () => $m.find(".fs-form").addClass("d-none").empty());
    $m.on("click", ".fs-gravar", async function () {
        const $f = $m.find(".fs-form");
        const { fornecedor, novo } = $f.data();
        const corpo = { codigo_fornecedor: $("#fs_codigo").val(), ultima_compra: $("#fs_data").val(), ultimo_custo: $("#fs_custo").val() };
        $(this).prop("disabled", true);
        const x = novo
            ? await api_requisicao("POST", `/servico_cadastro/${codigo}/fornecedores`, { ...corpo, fornecedor })
            : await api_requisicao("PUT", `/servico_cadastro/${codigo}/fornecedores/${encodeURIComponent(fornecedor)}`, corpo);
        $(this).prop("disabled", false);
        if (!x.ok) return avisarErroApi(x, "Não foi possível gravar o fornecedor");
        toastr["success"](x.dados.message, "Sucesso");
        $f.addClass("d-none").empty();
        desenhar();
    });
    $m.on("click", ".fs-tirar", async function () {
        const v = registros.get(String($(this).data("fornecedor"))) || {};
        const ok = await Swal.fire({ icon: "question", title: "Tirar o fornecedor do serviço?", text: `${v.nome || ""} deixa de aparecer como fornecedor deste serviço. As compras feitas continuam nas notas.`,
            showCancelButton: true, confirmButtonText: "Tirar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
        if (!ok.isConfirmed) return;
        const x = await api_requisicao("DELETE", `/servico_cadastro/${codigo}/fornecedores/${encodeURIComponent($(this).data("fornecedor"))}`);
        if (!x.ok) return avisarErroApi(x, "Não foi possível tirar o fornecedor");
        toastr["success"](x.dados.message, "Sucesso");
        desenhar();
    });
    desenhar();
}

const filtrosPeriodo = (prefixo, placeholder) => `<div class="d-flex flex-wrap mb-2" style="gap:.5rem">
    <input type="search" class="form-control ac-filtro-texto" style="flex:1 1 12rem;max-width:18rem" placeholder="${placeholder}" aria-label="Buscar">
    <input type="date" class="form-control ac-filtro" id="${prefixo}_inicio" style="flex:1 1 9rem;max-width:11rem" aria-label="Comprou a partir de" title="Comprou a partir de">
    <input type="date" class="form-control ac-filtro" id="${prefixo}_fim" style="flex:1 1 9rem;max-width:11rem" aria-label="Comprou até" title="Comprou até"></div>`;
const paramsPeriodo = (prefixo) => () => ({ texto: $(".ac-filtro-texto").val() || "", data_inicial: $(`#${prefixo}_inicio`).val() || "", data_final: $(`#${prefixo}_fim`).val() || "" });

/* "Fornecedores deste serviço (baseado nas últimas compras)" (FornecServ.pas): notas de compra, um por fornecedor */
function abrirComprasFornecedores(codigo, r) {
    listaPaginada({
        titulo: "Fornecedores deste serviço (baseado nas últimas compras)", subtitulo: `${subtituloServico(codigo, r)} · notas de compra`,
        url: `/servico_cadastro/${codigo}/fornecedores_compras`, filtros: filtrosPeriodo("fc", "Nome, fantasia ou CNPJ"), params: paramsPeriodo("fc"),
        cabecalho: [["Fornecedor"], ["Última compra"], ["Nota"], ["Compras", true], ["Qtde.", true], ["Último unitário", true], ["Valor", true]],
        vazio: "Nenhuma compra deste serviço de fornecedor no período.",
        resumo: (d) => `${Number(d.total).toLocaleString("pt-BR")} fornecedor(es)`,
        desenhar: (c) => `<tr>
            <td><div class="grid-titulo">${escapar(c.nome)}</div><div class="grid-subtitulo">${escapar([`Cód. ${c.fornecedor_codigo}`, c.nome !== c.razao_social ? c.razao_social : "", local(c), c.telefone].filter(Boolean).join(" · "))}</div></td>
            <td class="text-nowrap">${dataBr(c.ultima)}</td><td class="grid-numero">${escapar(c.ultima_nota_texto) || "—"}</td>
            <td class="text-right">${qtd(c.compras, 0)}</td><td class="text-right">${qtd(c.quantidade, 2)}</td><td class="text-right grid-numero">${moeda(c.ultimo_unitario)}</td><td class="text-right grid-numero">${moeda(c.valor)}</td></tr>`,
    });
}

/* "Clientes que compraram este serviço (baseado nas últimas compras)" (ClientesServ.pas): notas de venda, um por cliente */
function abrirClientes(codigo, r) {
    listaPaginada({
        titulo: "Clientes que compraram este serviço (baseado nas últimas compras)", subtitulo: `${subtituloServico(codigo, r)} · notas de venda`,
        url: `/servico_cadastro/${codigo}/clientes`, filtros: filtrosPeriodo("cs", "Nome, fantasia ou CPF/CNPJ"), params: paramsPeriodo("cs"),
        cabecalho: [["Cliente"], ["Última compra"], ["Nota"], ["Compras", true], ["Qtde.", true], ["Valor", true]],
        vazio: "Nenhum cliente comprou este serviço no período.",
        resumo: (d) => `${Number(d.total).toLocaleString("pt-BR")} cliente(s)`,
        desenhar: (c) => `<tr>
            <td><div class="grid-titulo">${escapar(c.apelido || c.nome)}</div><div class="grid-subtitulo">${escapar([`Cód. ${c.cliente_codigo}`, c.apelido && c.nome !== c.apelido ? c.nome : "", local(c), c.telefone].filter(Boolean).join(" · "))}</div></td>
            <td class="text-nowrap">${dataBr(c.ultima)}</td><td class="grid-numero">${escapar(c.ultima_nota_texto) || "—"}</td>
            <td class="text-right">${qtd(c.compras, 0)}</td><td class="text-right">${qtd(c.quantidade, 2)}</td><td class="text-right grid-numero">${moeda(c.valor)}</td></tr>`,
    });
}

/** Liga os cliques do menu. registro(id) devolve a linha; aoConcluir() roda depois de excluir ou mudar a situação. */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-servico]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-servico");
        const id = String($(this).data("codigo"));
        const r = registro(id) || { codigo: id };
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`general/services/view/${id}`);
            case "alterar": return url(`general/services/edit/${id}`);
            case "inativar": if (await mudarSituacao([id], nome(r), "N")) aoConcluir(); return;
            case "reativar": if (await mudarSituacao([id], nome(r), "S")) aoConcluir(); return;
            case "clientes": return abrirClientes(id, r);
            case "fornecedores": return abrirFornecedores(id, r);
            case "fornecedores-compras": return abrirComprasFornecedores(id, r);
            case "excluir": if (await excluir([id], nome(r))) aoConcluir(); return;
            default:
        }
    });
}
