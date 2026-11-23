import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, base, dataBr, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";
import { produtosDoEndereco, reposicoesDoEndereco, saldosNoSetor, quantidade, textoSeta } from "./comum.js";

/*
 * Prévia do endereço na listagem (painel lateral, helpers/painel_detalhe.js): identificação (área, setor, setor de
 * estoque, empresa, seta), produtos neste endereço com mínimo, máximo, saldo no setor de estoque e o principal em
 * destaque, e as reposições pendentes. Endereço de empresa não liberada: a API responde 404 e a prévia mostra o aviso.
 * Rodapé com "Abrir cadastro", "Editar" e o menu "Mais ações" (utils/acoes.js).
 */

const LIMITE_PRODUTOS = 30;

export async function carregarResumo(id) {
    const r = await api_requisicao("GET", `/enderecamento/${encodeURIComponent(id)}`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente." };
    const e = r.dados;
    const [produtos, reposicoes] = await Promise.all([
        produtosDoEndereco(id).catch(() => null),
        reposicoesDoEndereco(id, "P", 20).catch(() => null),
    ]);
    // Principal primeiro; depois pela descrição
    const lista = (produtos || []).slice().sort((a, b) => (a.principal === "S" ? 0 : 1) - (b.principal === "S" ? 0 : 1)
        || String(a.produto && a.produto.descricao).localeCompare(String(b.produto && b.produto.descricao)));
    const saldos = await saldosNoSetor(lista.slice(0, LIMITE_PRODUTOS).map((v) => v.produto_id), e.setor_estoque_id, LIMITE_PRODUTOS);
    return { ...e, produtos: lista, produtos_erro: produtos === null, saldos, reposicoes };
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");

function blocoProdutos(e) {
    if (e.produtos_erro) return '<p class="text-muted mb-1">Não foi possível carregar os produtos agora.</p>';
    if (!e.produtos.length) return '<p class="text-muted mb-1">Nenhum produto neste endereço.</p>';
    const itens = e.produtos.slice(0, LIMITE_PRODUTOS).map((v) => {
        const nome = v.produto ? `${v.produto.codigo} - ${String(v.produto.descricao || "").trim()}` : `Produto ${v.produto_id}`;
        const saldo = e.saldos[v.produto_id];
        const minimo = Number(v.qtd_minima) || 0;
        const abaixo = saldo !== undefined && minimo > 0 && saldo < minimo;
        return `<li class="mb-2">
            <div class="grid-titulo">${escapar(nome)} ${v.principal === "S" ? '<span class="badge badge-primary" title="Endereço principal: o mostrado na separação de pedidos e gravado como local do produto neste setor de estoque">Principal</span>' : ""}</div>
            <div class="grid-subtitulo">Mín. ${quantidade(v.qtd_minima)} · Máx. ${quantidade(v.qtd_maxima)}${saldo === undefined ? "" : ` · <span class="${abaixo ? "text-danger" : ""}" title="Saldo no setor de estoque ${escapar(e.setor_estoque_nome || "")}">saldo ${quantidade(saldo)}${abaixo ? " (abaixo do mínimo)" : ""}</span>`}</div>
        </li>`;
    }).join("");
    const resto = e.produtos.length > LIMITE_PRODUTOS ? `<p class="ajuda mb-0">Mais ${e.produtos.length - LIMITE_PRODUTOS} produto(s): veja em Mais ações &gt; Produtos neste endereço.</p>` : "";
    return `<ul class="list-unstyled mb-1">${itens}</ul>${resto}`;
}

function blocoReposicoes(e) {
    if (!e.reposicoes) return '<p class="text-muted mb-1">Não foi possível carregar as reposições agora.</p>';
    if (!e.reposicoes.data.length) return '<p class="text-muted mb-1">Nenhuma reposição pendente.</p>';
    const itens = e.reposicoes.data.map((r) => `<li class="mb-1">
        <div>${escapar(r.produto ? `${r.produto.codigo} - ${String(r.produto.descricao || "").trim()}` : `Produto ${r.produto_id}`)}</div>
        <div class="grid-subtitulo">Pedida em ${dataBr(r.data_requisicao)}${r.usuario_pedido ? ` por ${escapar(r.usuario_pedido)}` : ""}</div>
    </li>`).join("");
    const resto = e.reposicoes.total > e.reposicoes.data.length ? `<p class="ajuda mb-0">E mais ${e.reposicoes.total - e.reposicoes.data.length}.</p>` : "";
    return `<ul class="list-unstyled mb-1">${itens}</ul>${resto}`;
}

export function desenharResumo(e) {
    lembrar(e);
    const pendentes = e.reposicoes ? e.reposicoes.total : Number(e.reposicoes_pendentes) || 0;
    const selos = [
        e.ativo ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>',
        e.seta ? `<span class="badge badge-light border">${escapar(textoSeta(e.seta))}</span>` : "",
        pendentes ? `<span class="badge badge-warning">${pendentes} ${pendentes === 1 ? "reposição pendente" : "reposições pendentes"}</span>` : "",
    ].filter(Boolean).join(" ");
    const titulo = `${escapar(e.nome)} ${selos}`;
    const subtitulo = `Cód. ${escapar(e.codigo)} · ${escapar([e.area_descricao, e.setor_descricao].filter(Boolean).join(" / "))}`;
    const corpo = `
        <section class="pd-secao">
            <h3>Identificação</h3>
            ${linha("Área", `${escapar(e.area_descricao || "—")}${e.area_ativo === "N" ? ' <span class="badge badge-secondary">inativa</span>' : ""}`)}
            ${linha("Setor de endereçamento", `${escapar(e.setor_descricao || "—")}${e.setor_ativo === "N" ? ' <span class="badge badge-secondary">inativo</span>' : ""}`)}
            ${linha("Setor de estoque", escapar(e.setor_estoque_nome || "—"))}
            ${linha("Empresa", escapar(e.empresa_nome || "—"))}
            ${linha("Seta da etiqueta", escapar(textoSeta(e.seta) || "Sem seta"))}
            ${linha("Exige mínimo e máximo", e.exige_qtd_min_max === "S" ? "Sim (regra da área)" : "Não")}
        </section>
        <section class="pd-secao">
            <h3>Produtos neste endereço <small class="text-muted">${(e.produtos || []).length}</small></h3>
            ${blocoProdutos(e)}
        </section>
        <section class="pd-secao">
            <h3>Reposições pendentes</h3>
            ${blocoReposicoes(e)}
        </section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/purchase/addressing/view/${encodeURIComponent(e.codigo)}`,
        editar: linkPermitido(`${base()}/purchase/addressing/edit/${encodeURIComponent(e.codigo)}`, "alterar"),
        menu: itensMenu(e),
    });
    return { titulo, subtitulo, corpo, rodape };
}
