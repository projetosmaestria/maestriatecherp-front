import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base, janela, consultar, falhou, tabela, moeda, qtd, dataBr, listaPaginada } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Menu "Mais ações" dos serviços (grid, prévia e tela), como o menu do botão direito do desktop (Servicos.pas): ver,
 * alterar, inativar/reativar, fornecedores do serviço, clientes que compraram e excluir. Sem a permissão
 * (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso; a API confere de novo.
 */

export function menuAcoes(r) {
    const situacao = r.ativo === "N" ? ["reativar", "fa-check", "Reativar"] : ["inativar", "fa-ban", "Inativar"];
    return itensMenu([
        ["Serviço", [["ver", "fa-eye", "Ver serviço"], ["alterar", "fa-pen", "Alterar"], situacao]],
        ["Consultas", [["fornecedores", "fa-truck", "Fornecedores deste serviço"], ["clientes", "fa-users", "Clientes que compraram"]]],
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
            await Swal.fire({ icon: "warning", title: "Nenhum serviço foi excluído", html: `<ul class="text-left small">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: "#758da6" });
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
        showCancelButton: true, confirmButtonText: inativar ? "Inativar" : "Reativar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", `/servico_cadastro/${inativar ? "inativar" : "reativar"}/${ids.join(",")}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível mudar a situação"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/* ------------------------------------------------------------------ consultas (ForServ, FornecServ e ClientesServ do desktop) */

async function abrirFornecedores(codigo, r) {
    const $m = janela("Fornecedores deste serviço", escapar(`${codigo} - ${r.descricao || ""}`));
    const desenhar = async () => {
        let d;
        try { d = await consultar(`/servico_cadastro/${codigo}/fornecedores`); } catch (e) { return falhou($m, e); }
        const podeTirar = !avisoPermissao("alterar");
        const vinculados = tabela([["Fornecedor"], ["Código no fornecedor"], ["Última compra"], ["Último custo", true], [""]], d.vinculados.map((v) => `<tr>
                <td><div class="grid-titulo">${escapar(v.nome)}</div><div class="grid-subtitulo">${escapar([v.fornecedor_codigo, v.telefone].filter(Boolean).join(" · "))}</div></td>
                <td>${escapar(v.codigo_fornecedor) || "—"}</td><td class="text-nowrap">${dataBr(v.ultima_compra) || "—"}</td><td class="text-right">${moeda(v.ultimo_custo)}</td>
                <td class="text-right">${podeTirar ? `<button type="button" class="btn btn-sm btn-light border btn-tirar-fornecedor" data-fornecedor="${escapar(v.fornecedor)}" data-nome="${escapar(v.nome)}" title="Tirar o vínculo"><i class="fas fa-unlink"></i></button>` : ""}</td>
            </tr>`), "Nenhum fornecedor vinculado a este serviço.");
        const compras = tabela([["Data"], ["Nota"], ["Fornecedor"], ["Qtde.", true], ["Unitário", true], ["Total", true]], d.compras.map((c) => `<tr>
                <td class="text-nowrap">${dataBr(c.data)}</td><td>${escapar(c.nota)}</td><td>${escapar(c.nome)}</td>
                <td class="text-right">${qtd(c.quantidade, 2)}</td><td class="text-right">${moeda(c.unitario)}</td><td class="text-right">${moeda(c.total)}</td>
            </tr>`), "Nenhuma compra deste serviço nas notas fiscais.");
        $m.find(".modal-body").html(`<h6 class="mb-2">Vinculados ao serviço</h6>${vinculados}<h6 class="mt-4 mb-2">Últimas compras (notas de compra)</h6>${compras}`);
    };
    $m.on("click", ".btn-tirar-fornecedor", async function () {
        const ok = await Swal.fire({ icon: "question", title: "Tirar o fornecedor do serviço?", text: `${$(this).data("nome")} deixa de aparecer como fornecedor deste serviço. As compras feitas continuam nas notas.`,
            showCancelButton: true, confirmButtonText: "Tirar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
        if (!ok.isConfirmed) return;
        const x = await api_requisicao("DELETE", `/servico_cadastro/${codigo}/fornecedores/${$(this).data("fornecedor")}`);
        if (!x.ok) return avisarErroApi(x, "Não foi possível tirar o fornecedor");
        toastr["success"](x.dados.message, "Sucesso");
        desenhar();
    });
    desenhar();
}

function abrirClientes(codigo, r) {
    const filtros = `<div class="d-flex flex-wrap mb-2" style="gap:.5rem">
        <input type="search" class="form-control ac-filtro-texto" style="max-width:18rem" placeholder="Nome, fantasia ou CPF/CNPJ" aria-label="Buscar cliente">
        <input type="date" class="form-control ac-filtro" id="cs_inicio" style="max-width:11rem" aria-label="Comprou a partir de">
        <input type="date" class="form-control ac-filtro" id="cs_fim" style="max-width:11rem" aria-label="Comprou até"></div>`;
    listaPaginada({
        titulo: "Clientes que compraram", subtitulo: escapar(`${codigo} - ${r.descricao || ""}`), url: `/servico_cadastro/${codigo}/clientes`, filtros,
        params: () => ({ texto: $(".ac-filtro-texto").val() || "", data_inicial: $("#cs_inicio").val() || "", data_final: $("#cs_fim").val() || "" }),
        cabecalho: [["Cliente"], ["Última compra"], ["Nota"], ["Compras", true], ["Qtde.", true], ["Valor", true]],
        vazio: "Nenhum cliente comprou este serviço no período.",
        resumo: (d) => `${Number(d.total).toLocaleString("pt-BR")} cliente(s)`,
        desenhar: (c) => `<tr>
            <td><div class="grid-titulo">${escapar(c.apelido || c.nome)}</div><div class="grid-subtitulo">${escapar([c.cliente_codigo, c.apelido && c.nome !== c.apelido ? c.nome : "", [c.cidade, c.estado].filter(Boolean).join(" - "), c.telefone].filter(Boolean).join(" · "))}</div></td>
            <td class="text-nowrap">${dataBr(c.ultima)}</td><td>${escapar(c.ultima_nota_texto) || "—"}</td>
            <td class="text-right">${qtd(c.compras, 0)}</td><td class="text-right">${qtd(c.quantidade, 2)}</td><td class="text-right">${moeda(c.valor)}</td></tr>`,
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
            case "fornecedores": return abrirFornecedores(id, r);
            case "clientes": return abrirClientes(id, r);
            case "excluir": if (await excluir([id], nome(r))) aoConcluir(); return;
            default:
        }
    });
}
