import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, qtd, dataBr } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Peças comuns da tela de Endereços (listagem, prévia, Mais ações e formulário):
 *   SETAS / textoSeta(s) / seloSeta(s)    seta da etiqueta (C, B, D, E, CD, CE, BD, BE)
 *   produtosDoEndereco(id)                 GET /vinculo_prod_enderecamento?enderecamento_id= (lista)
 *   reposicoesDoEndereco(id, situacao)     GET /vinculo_prod_ender_requisicao (P pendentes, "todas")
 *   saldosNoSetor(produtos, setorEstoque)  saldo de cada produto no setor de estoque da área (unidade base)
 *   pedirReposicao({ endereco, aoConcluir })      escolhe o produto do endereço e pede a reposição (1039.07)
 *   finalizarReposicao(r, aoConcluir)              finaliza o pedido pendente (1039.07)
 *   listaReposicao(lista, { acoes })               lista das reposições (com o botão Finalizar)
 */

export const SETAS = {
    C: ["Cima", "↑"], B: ["Baixo", "↓"], D: ["Direita", "→"], E: ["Esquerda", "←"],
    CD: ["Cima e direita", "↗"], CE: ["Cima e esquerda", "↖"], BD: ["Baixo e direita", "↘"], BE: ["Baixo e esquerda", "↙"],
};
export const textoSeta = (s) => (SETAS[s] ? `${SETAS[s][1]} ${SETAS[s][0]}` : "");
export const seloSeta = (s) => (SETAS[s] ? `<span class="badge badge-light border" title="Seta da etiqueta: ${SETAS[s][0]}">${SETAS[s][1]} ${SETAS[s][0]}</span>` : '<span class="grid-subtitulo">—</span>');

/** Texto pt-BR de uma quantidade decimal (até 4 casas). */
export const quantidade = (v) => qtd(v, 4);
/** Quantidade digitada ("12,5", "1.234,5" ou "12.5") → número; vazio → 0; inválida → NaN. */
export function lerQuantidade(texto) {
    const t = String(texto ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
}

export async function produtosDoEndereco(id) {
    const r = await api_requisicao("GET", `/vinculo_prod_enderecamento?enderecamento_id=${encodeURIComponent(id)}`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar os produtos do endereço." };
    return Array.isArray(r.dados) ? r.dados : [];
}

export async function reposicoesDoEndereco(id, situacao = "P", limit = 50) {
    const r = await api_requisicao("GET", `/vinculo_prod_ender_requisicao?${new URLSearchParams({ enderecamento_id: id, situacao, limit, offset: 0 })}`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar as reposições do endereço." };
    return { total: Number(r.dados && r.dados.total) || 0, data: (r.dados && r.dados.data) || [] };
}

/**
 * Saldo de cada produto no setor de estoque (prod_setor; o fator 0 vale 1), em { produto: saldo }, numa consulta só
 * (GET /prod_setor/saldos: produto sem linha no setor vem com 0, sem erro). Consulta no máximo `limite` produtos (a
 * prévia não precisa de todos). Falha na consulta: devolve vazio (a tela mostra "—" no saldo).
 */
export async function saldosNoSetor(produtos, setorEstoque, limite = 40) {
    const lista = [...new Set(produtos.map(Number).filter(Boolean))].slice(0, limite);
    if (!setorEstoque || !lista.length) return {};
    const r = await api_get("/prod_setor/saldos", { setor: setorEstoque, produtos: lista.join(",") }).catch(() => null);
    const dados = r && typeof r === "object" && r.data && typeof r.data === "object" ? r.data : {};
    return Object.fromEntries(lista.filter((p) => dados[p] !== undefined).map((p) => [p, Number(dados[p]) || 0]));
}

/**
 * Lista das reposições (cartões em linha, que quebram bem no celular): produto, quando e quem pediu, situação e, com
 * `acoes`, o botão Finalizar nos pendentes (1039.07; sem a permissão o clique mostra o aviso).
 */
export function listaReposicao(lista, { acoes = false, vazio = "Nenhum pedido de reposição neste endereço." } = {}) {
    if (!lista.length) return `<p class="text-muted mb-0">${vazio}</p>`;
    const aviso = avisoPermissao("repor");
    const itens = lista.map((r) => {
        const produto = r.produto ? `${r.produto.codigo} - ${String(r.produto.descricao || "").trim()}` : `Produto ${r.produto_id}`;
        const situacao = r.situacao === "F"
            ? `<span class="badge badge-light border">Finalizada</span> <span class="grid-subtitulo">${dataBr(r.data_finalizacao)}${r.usuario_finalizacao ? ` · ${escapar(r.usuario_finalizacao)}` : ""}</span>`
            : '<span class="badge badge-warning">Pendente</span>';
        const botao = acoes && r.situacao !== "F"
            ? `<button type="button" class="btn btn-sm btn-light border" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-finalizar-reposicao="${r.id}"`} title="Marcar a reposição como feita"><i class="fas fa-check mr-1"></i>Finalizar</button>`
            : "";
        return `<li class="list-group-item px-0">
            <div class="d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                <div style="min-width:0">
                    <div class="grid-titulo">${escapar(produto)}</div>
                    <div class="grid-subtitulo">Pedido ${escapar(r.id)} · ${dataBr(r.data_requisicao)}${r.usuario_pedido ? ` · ${escapar(r.usuario_pedido)}` : ""}</div>
                    <div class="mt-1">${situacao}</div>
                </div>
                ${botao}
            </div>
        </li>`;
    }).join("");
    return `<ul class="list-group list-group-flush">${itens}</ul>`;
}

export async function finalizarReposicao(r, aoConcluir) {
    const confirmacao = await Swal.fire({
        icon: "question",
        title: "Finalizar a reposição?",
        text: `${r.produto ? `${r.produto.codigo} - ${String(r.produto.descricao || "").trim()}` : `Produto ${r.produto_id}`} no endereço ${r.enderecamento ? r.enderecamento.nome : ""}.`,
        showCancelButton: true,
        confirmButtonText: "Finalizar",
        cancelButtonText: "Voltar",
        confirmButtonColor: "#375265",
    });
    if (!confirmacao.isConfirmed) return;
    const resultado = await api_requisicao("PUT", `/vinculo_prod_ender_requisicao/${encodeURIComponent(r.id)}/finalizar`);
    if (!resultado.ok) { avisarErroApi(resultado, "Não foi possível finalizar a reposição"); return; }
    toastr["success"]("Reposição finalizada.", "Sucesso");
    if (aoConcluir) aoConcluir();
}

/** Liga os botões "Finalizar" de uma tabela de reposições (lista = pedidos exibidos). */
export function ligarFinalizar($container, obterLista, aoConcluir) {
    $container.off("click.finalizar").on("click.finalizar", "[data-finalizar-reposicao]", function () {
        const r = obterLista().find((x) => String(x.id) === String($(this).data("finalizar-reposicao")));
        if (r) finalizarReposicao(r, aoConcluir);
    });
}

/**
 * Pede a reposição de um produto do endereço (aviso para o repositor; não gera transferência). Um pedido pendente
 * por produto e endereço: a API responde 409 se já houver. endereco = { codigo, nome, ativo }.
 */
export async function pedirReposicao({ endereco, aoConcluir }) {
    if (endereco.ativo === false) {
        Swal.fire({ icon: "warning", title: "Endereço inativo", text: "Ative o endereço para pedir reposição." });
        return;
    }
    let produtos;
    let pendentes;
    try {
        [produtos, pendentes] = await Promise.all([produtosDoEndereco(endereco.codigo), reposicoesDoEndereco(endereco.codigo, "P", 200)]);
    } catch (e) {
        Swal.fire({ icon: "warning", title: "Pedir reposição", text: e.mensagem || "Não foi possível carregar os produtos do endereço." });
        return;
    }
    if (!produtos.length) {
        Swal.fire({ icon: "info", title: "Pedir reposição", text: `O endereço ${endereco.nome} não tem produtos. Vincule os produtos antes de pedir reposição.` });
        return;
    }
    const jaPedidos = new Set(pendentes.data.map((r) => String(r.produto_id)));
    const opcoes = produtos.map((v) => {
        const nome = v.produto ? `${v.produto.codigo} - ${String(v.produto.descricao || "").trim()}` : `Produto ${v.produto_id}`;
        const ja = jaPedidos.has(String(v.produto_id));
        return `<option value="${escapar(v.produto_id)}" ${ja ? "disabled" : ""}>${escapar(nome)}${ja ? " (já pedida)" : ""}</option>`;
    }).join("");
    const r = await Swal.fire({
        title: "Pedir reposição",
        html: `<p class="text-muted small mb-2">Endereço <b>${escapar(endereco.nome)}</b>. O pedido avisa quem repõe o endereço; não movimenta estoque.</p>
            <select id="swal_reposicao_produto" class="form-control"><option value="">Escolha o produto</option>${opcoes}</select>`,
        showCancelButton: true,
        confirmButtonText: "Pedir reposição",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#375265",
        focusConfirm: false,
        didOpen: () => document.getElementById("swal_reposicao_produto").focus(),
        preConfirm: () => {
            const v = document.getElementById("swal_reposicao_produto").value;
            if (!v) Swal.showValidationMessage("Escolha o produto.");
            return v;
        },
    });
    if (!r.isConfirmed) return;
    const resultado = await api_requisicao("POST", "/vinculo_prod_ender_requisicao", { enderecamento_id: endereco.codigo, produto_id: r.value });
    if (!resultado.ok) { avisarErroApi(resultado, "Não foi possível pedir a reposição"); return; }
    toastr["success"]("Reposição pedida.", "Sucesso");
    if (aoConcluir) aoConcluir();
}
