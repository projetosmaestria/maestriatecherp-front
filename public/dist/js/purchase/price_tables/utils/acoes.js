import { escapar, dataBr, moeda, itensMenu as montarItens, listaPaginada, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { atualizarPelaBase, atualizarDependentes, copiarPara } from "./entre_tabelas.js";

/*
 * Menu "Mais ações" da tabela de preços (linha da listagem, prévia e visualização), com as ações do menu de contexto
 * da consulta do SAX desktop (TabPrecos.pas): marcar como padrão (024.06), consulta 1 e consulta 2 (024.07) e duplicar
 * (024.02); e os atalhos: preços dos produtos (janela), clientes e colaboradores com a tabela (telas já filtradas).
 * "Copiar para", "Atualizar pela tabela base" e "Atualizar as dependentes" (024.03) ficam em entre_tabelas.js.
 * Depois de uma ação, dispara o evento "tabela-preco-alterada" no document (a tela recarrega a grid ou o registro).
 */

const tabelas = new Map();
export function lembrar(t) {
    if (!t || t.codigo === undefined) return;
    tabelas.set(String(t.codigo), { ...(tabelas.get(String(t.codigo)) || {}), ...t });
}

const ALTERAR = { permissao: "alterar" };
const semVinculo = (valor, motivo) => (valor !== undefined && (!valor || String(valor) === "0") ? motivo : "");
const grupos = (t) => [
    ["Marcar", [
        ["padrao", "fa-star", "Marcar como padrão"],
        ["consulta1", "fa-search-dollar", "Marcar como tabela de consulta 1"],
        ["consulta2", "fa-search", "Marcar/desmarcar como consulta 2"],
    ]],
    ["Cadastro", [["duplicar", "fa-copy", "Duplicar tabela (com os preços)"]]],
    ["Preços", [
        ["copiar", "fa-share-square", "Copiar para outras tabelas", ALTERAR],
        ["atualizar_base", "fa-sync-alt", "Atualizar pela tabela base", { ...ALTERAR, indisponivel: semVinculo(t.tabela_base_id, "Esta tabela não tem tabela base. Informe a tabela base no cadastro antes de atualizar.") }],
        ["atualizar_dependentes", "fa-project-diagram", "Atualizar as tabelas dependentes", { ...ALTERAR, indisponivel: semVinculo(t.dependentes, "Nenhuma tabela usa esta como tabela base.") }],
    ]],
    ["Consultar", [
        ["precos", "fa-tags", "Preços dos produtos"],
        ["clientes", "fa-users", "Clientes com esta tabela"],
        ["vendedores", "fa-user-tie", "Colaboradores com esta tabela"],
    ]],
];

export function itensMenu(t) {
    lembrar(t);
    return montarItens(grupos(tabelas.get(String(t.codigo))), { atributo: "acao-tabela-preco", codigo: t.codigo });
}

const numero = (v, casas = 3) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
const avisarAlteracao = (codigo) => document.dispatchEvent(new CustomEvent("tabela-preco-alterada", { detail: { codigo } }));

async function marcar(t, acao) {
    const perguntas = {
        padrao: ["Marcar como tabela padrão?", `"${t.descricao}" passa a ser a tabela padrão do sistema (usada quando o cliente não tem tabela). A padrão atual deixa de ser.`],
        consulta1: ["Marcar como tabela de consulta 1?", `"${t.descricao}" passa a ser a tabela de consulta 1. A atual deixa de ser.`],
        consulta2: [t.consulta2 === "S" ? "Desmarcar a tabela de consulta 2?" : "Marcar como tabela de consulta 2?",
            t.consulta2 === "S" ? `"${t.descricao}" deixa de ser a tabela de consulta 2.` : `"${t.descricao}" passa a ser a tabela de consulta 2. A atual deixa de ser.`],
    };
    const [titulo, texto] = perguntas[acao];
    const confirmacao = await Swal.fire({ icon: "question", title: titulo, text: texto, showCancelButton: true, confirmButtonText: "Confirmar", cancelButtonText: "Cancelar" });
    if (!confirmacao.isConfirmed) return;
    const r = await api_requisicao("POST", `/tabela_preco_cadastro/${encodeURIComponent(t.codigo)}/${acao}`, {});
    if (!r.ok) return avisarErroApi(r, "Não foi possível marcar a tabela");
    toastr["success"](r.dados.message || "Tabela atualizada.");
    avisarAlteracao(t.codigo);
}

async function duplicar(t) {
    const confirmacao = await Swal.fire({
        icon: "question", title: "Duplicar a tabela?", showCancelButton: true, confirmButtonText: "Duplicar", cancelButtonText: "Cancelar",
        html: `Será criada uma cópia de <b>${escapar(t.descricao)}</b> com os preços de todos os produtos, os descontos máximos e os níveis.<br><small class="text-muted">A cópia não é marcada como padrão nem como tabela de consulta.</small>`,
    });
    if (!confirmacao.isConfirmed) return;
    Swal.fire({ title: "Duplicando…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const r = await api_requisicao("POST", `/tabela_preco_cadastro/${encodeURIComponent(t.codigo)}/duplicar`, {});
    Swal.close();
    if (!r.ok) return avisarErroApi(r, "Não foi possível duplicar a tabela");
    const nova = r.dados.data;
    const abrir = await Swal.fire({ icon: "success", title: "Tabela duplicada", text: r.dados.message, showCancelButton: true, confirmButtonText: "Abrir a cópia", cancelButtonText: "Fechar" });
    avisarAlteracao(t.codigo);
    if (abrir.isConfirmed && nova) location.href = `${window.base_url || ""}/purchase/price_tables/view/${encodeURIComponent(nova.codigo)}`;
}

const SITUACOES = [["", "Todos"], ["com_preco", "Com preço"], ["sem_preco", "Sem preço"], ["promocao", "Em promoção"]];

/** Preços dos produtos da tabela (só consulta; a edição é no cadastro do produto). */
export function janelaPrecos(t) {
    const desconto = (p) => (p.desconto_maximo === null ? "—" : p.ajuste_desc === "P" ? `${numero(p.desconto_maximo, 2)}%` : moeda(p.desconto_maximo));
    listaPaginada({
        titulo: "Preços dos produtos", subtitulo: `${escapar(t.descricao)} · a edição dos preços é feita no cadastro do produto`,
        url: `/tabela_preco_cadastro/${encodeURIComponent(t.codigo)}/precos`, vazio: "Nenhum produto encontrado.",
        filtros: `<div class="d-flex flex-wrap mb-2" style="gap:.5rem">
            <input type="search" class="form-control ac-filtro-texto" style="max-width:320px" placeholder="Produto, referência ou código" autocomplete="off">
            <select class="form-control ac-filtro" style="max-width:180px">${SITUACOES.map(([v, x]) => `<option value="${v}">${x}</option>`).join("")}</select>
        </div>`,
        params: () => ({ texto: $("#modal-acao-registro .ac-filtro-texto").val() || "", situacao: $("#modal-acao-registro .ac-filtro").val() || "" }),
        resumo: (d) => `${Number(d.total).toLocaleString("pt-BR")} produto${d.total === 1 ? "" : "s"}`,
        cabecalho: [["Produto"], ["Nível"], ["Preço", true], ["Promoção", true], ["LBV", true], ["LBC", true], ["Desc. máx.", true]],
        desenhar: (p) => `<tr>
            <td><div class="grid-titulo">${escapar(p.produto)}${p.ativo === "N" ? ' <span class="badge badge-secondary">Inativo</span>' : ""}</div><div class="grid-subtitulo">Cód. ${escapar(p.produto_id)}${p.referencia ? ` · Ref. ${escapar(p.referencia)}` : ""}</div></td>
            <td>${escapar(p.nivel) || "—"}</td>
            <td class="text-right grid-numero">${p.preco ? moeda(p.preco) : '<span class="text-muted">sem preço</span>'}</td>
            <td class="text-right grid-numero">${p.promocao ? `${moeda(p.promocao)}${p.validade_promocao ? `<div class="grid-subtitulo">até ${dataBr(p.validade_promocao)}</div>` : ""}` : "—"}</td>
            <td class="text-right grid-numero">${p.lbv ? `${numero(p.lbv, 2)}%` : "—"}</td>
            <td class="text-right grid-numero">${p.lbc ? `${numero(p.lbc, 2)}%` : "—"}</td>
            <td class="text-right grid-numero">${desconto(p)}</td>
        </tr>`,
    });
}

export function ligarAcoesTabela() {
    $(document).on("click", "[data-acao-tabela-preco]", function (e) {
        e.preventDefault();
        const codigo = String($(this).data("codigo"));
        const t = tabelas.get(codigo) || { codigo };
        const acao = $(this).data("acao-tabela-preco");
        if (["padrao", "consulta1", "consulta2"].includes(acao)) return marcar(t, acao);
        if (acao === "duplicar") return duplicar(t);
        if (acao === "copiar") return copiarPara(t, avisarAlteracao);
        if (acao === "atualizar_base") return atualizarPelaBase(t, avisarAlteracao);
        if (acao === "atualizar_dependentes") return atualizarDependentes(t, avisarAlteracao);
        if (acao === "precos") return janelaPrecos(t);
        // Atalhos: outras listagens já filtradas pela tabela (filtro avançado gravado no sessionStorage)
        if (acao === "clientes") return abrirTelaFiltrada({ chave: "clientes", rota: "general/clients", condicao: condicaoEm("tabelas_preco", t.codigo, t.descricao) });
        if (acao === "vendedores") return abrirTelaFiltrada({ chave: "colaboradores", rota: "general/collaborators", condicao: condicaoEm("tabelas_preco", t.codigo, t.descricao) });
        return undefined;
    });
}
