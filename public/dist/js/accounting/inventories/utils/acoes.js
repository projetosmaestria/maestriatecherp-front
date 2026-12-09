import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, escapar, dataBr, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Mais ações de Contábil e Escrita > Inventário > Inventários: os botões e o menu de contexto da consulta do desktop
 * (CONTABIL/Inventarios.pas) que valem na web, cada um com a sua permissão (data-aviso-* na .tela) e a confirmação:
 *   - Itens do inventário (DigitInvent) e Livro de inventário (RelInventario, 096.05);
 *   - Encerrar (096.06) e Reabrir (096.07);
 *   - Corrigir custos (096.08) e Zerar quantidades negativas (096.09), só no inventário aberto;
 *   - Gerar as diferenças do bloco K280 (096.06), só no encerrado.
 * A API confere a permissão e a situação de novo (403 com o caminho, 409/422 com o motivo).
 */

/** Número do inventário mostrado ao usuário: o código, ou o ID no inventário com erro na geração (código 0). */
export const numeroInventario = (r) => String(Number(r && r.codigo) || Number(r && r.id) || "");

const NAO_ABERTO = {
    E: "O inventário está encerrado: reabra-o antes (Mais ações > Reabrir inventário).",
    X: "A geração deste inventário não terminou: ele não tem itens válidos. Remova-o e gere de novo.",
};

/** Itens do menu "Mais ações" de um inventário da grid, da prévia ou da tela dos itens. */
export function itensMenu(r) {
    const situacao = r.situacao || "";
    const naoAberto = situacao === "A" ? "" : (NAO_ABERTO[situacao] || "O inventário não está aberto.");
    const comErro = situacao === "X" ? NAO_ABERTO.X : "";
    return montarItens([
        ["Inventário", [
            ["itens", "fa-list-ol", situacao === "A" ? "Digitar itens" : "Itens do inventário", { indisponivel: comErro }],
            ["livro", "fa-book", "Livro de inventário", { permissao: "relatorio", indisponivel: comErro }],
        ]],
        ["Situação", [
            ["encerrar", "fa-lock", "Encerrar inventário", { indisponivel: situacao === "E" ? "O inventário já está encerrado." : comErro }],
            ["reabrir", "fa-lock-open", "Reabrir inventário", { indisponivel: situacao === "E" ? "" : (situacao === "A" ? "O inventário já está aberto." : comErro) }],
        ]],
        ["Ajustes dos itens", [
            ["corrigir", "fa-hand-holding-usd", "Corrigir custos (último custo)", { indisponivel: naoAberto }],
            ["zerar", "fa-eraser", "Zerar quantidades negativas", { indisponivel: naoAberto }],
        ]],
        ["Bloco K (SPED)", [
            ["k280", "fa-exchange-alt", "Gerar diferenças do bloco K280", {
                permissao: "encerrar",
                indisponivel: situacao === "E" ? "" : "As diferenças do bloco K280 são geradas só no inventário encerrado.",
            }],
        ]],
    ], { atributo: "acao-inventario", codigo: r.id });
}

/** Itens do inventário: a digitação (aberto, com a permissão de alterar) ou a consulta. */
export function urlItens(r) {
    const modo = r.situacao === "A" && !avisoPermissao("alterar") ? "edit" : "view";
    return `${base()}/accounting/inventories/${modo}/${encodeURIComponent(r.id)}`;
}

const espera = (titulo, texto) => Swal.fire({ title: titulo, text: texto, allowOutsideClick: false, allowEscapeKey: false, didOpen: () => Swal.showLoading() });

const resumo = (r) => (r ? `<p class="mb-2">Inventário <b>${escapar(numeroInventario(r))}</b>${r.empresa ? ` · ${escapar(r.empresa)}` : ""}${r.data_final ? ` · estoques em ${dataBr(r.data_final)}` : ""}</p>` : "");

// Ações com confirmação: endpoint, textos e a mensagem do resultado
const ACOES = {
    encerrar: {
        endpoint: "encerrar",
        titulo: "Encerrar o inventário?",
        texto: "Depois de encerrado, os itens não podem mais ser incluídos, alterados nem removidos, e o inventário passa a ser a base do próximo. "
            + "Inventário com item de quantidade negativa não é encerrado: corrija os itens ou use Zerar quantidades negativas antes.",
        confirmar: "Encerrar",
        espera: "Encerrando o inventário…",
        erro: "Não foi possível encerrar o inventário",
        sucesso: () => "Inventário encerrado.",
    },
    reabrir: {
        endpoint: "reabrir",
        titulo: "Reabrir o inventário?",
        texto: "O inventário volta a aceitar a inclusão, a alteração e a remoção de itens. Cada empresa pode ter só um inventário aberto por vez.",
        confirmar: "Reabrir",
        espera: "Reabrindo o inventário…",
        erro: "Não foi possível reabrir o inventário",
        sucesso: () => "Inventário reaberto.",
    },
    corrigir: {
        endpoint: "corrigir_custos",
        titulo: "Corrigir os custos do inventário?",
        texto: "O custo de todos os itens passa a ser o último custo do cadastro de cada produto (multiplicado pelo índice nos produtos indexados). "
            + "Os custos calculados na geração e os digitados são substituídos.",
        confirmar: "Corrigir custos",
        espera: "Corrigindo os custos…",
        erro: "Não foi possível corrigir os custos",
        sucesso: (d) => `${Number(d.itens) || 0} item(ns) com o custo corrigido.`,
    },
    zerar: {
        endpoint: "zerar_negativos",
        titulo: "Zerar as quantidades negativas?",
        texto: "Os itens com quantidade negativa passam a ter quantidade zero e deixam de somar no valor do inventário.",
        confirmar: "Zerar negativos",
        espera: "Zerando as quantidades negativas…",
        erro: "Não foi possível zerar as quantidades negativas",
        sucesso: (d) => (Number(d.itens) ? `${Number(d.itens)} item(ns) com a quantidade zerada.` : "Não há itens negativos neste inventário."),
    },
    k280: {
        endpoint: "diferencas_k280",
        titulo: "Gerar as diferenças do bloco K280?",
        texto: "Compara este inventário com o anterior da mesma empresa e grava as diferenças de quantidade dos produtos dos tipos "
            + "matéria-prima, produto acabado e produto para revenda (registro K280 do SPED Fiscal). As diferenças já gravadas para este inventário são refeitas.",
        confirmar: "Gerar diferenças",
        espera: "Gerando as diferenças do bloco K280…",
        erro: "Não foi possível gerar as diferenças do bloco K280",
        sucesso: (d) => {
            const anterior = d.anterior ? ` em relação ao inventário ${escapar(numeroInventario(d.anterior))}${d.anterior.data_final ? ` (${dataBr(d.anterior.data_final)})` : ""}` : "";
            return `${Number(d.gravadas) || 0} diferença(s) gravada(s)${anterior}.`;
        },
    },
};

/**
 * Diferenças do K280 já gravadas, que a geração apaga antes de gravar de novo (inclusive as lançadas à mão em
 * Correção inventário SPED do desktop): avisa a quantidade antes de confirmar, como o desktop.
 */
async function avisoK280(id, registro) {
    let qtd = registro && registro.diferencas_k280 !== undefined ? Number(registro.diferencas_k280) : NaN;
    if (!Number.isFinite(qtd)) {
        const r = await api_requisicao("GET", `/contabil_inventario/${encodeURIComponent(id)}`);
        qtd = r.ok && r.dados ? Number(r.dados.diferencas_k280) || 0 : 0;
    }
    if (!(qtd > 0)) return "";
    return `<div class="alert alert-warning small text-left mt-3 mb-0">Este inventário já tem <b>${qtd.toLocaleString("pt-BR")}</b> diferença(s) gravada(s), `
        + "inclusive as lançadas à mão em Correção inventário SPED do SAX desktop: elas serão apagadas e calculadas de novo.</div>";
}

/** Confirma e executa a ação no inventário; devolve true quando a API gravou. */
export async function executarAcao(acao, id, registro = null) {
    const a = ACOES[acao];
    if (!a) return false;
    const confirmacao = await Swal.fire({
        icon: "question",
        title: a.titulo,
        html: `${resumo(registro)}<p class="mb-0 text-left">${escapar(a.texto)}</p>${acao === "k280" ? await avisoK280(id, registro) : ""}`,
        showCancelButton: true,
        confirmButtonText: a.confirmar,
        cancelButtonText: "Cancelar",
        focusCancel: true,
    });
    if (!confirmacao.isConfirmed) return false;

    espera(a.espera, "Aguarde: em inventários grandes isso pode levar alguns instantes.");
    const resultado = await api_requisicao("POST", `/contabil_inventario/${encodeURIComponent(id)}/${a.endpoint}`, {});
    Swal.close();
    if (!resultado.ok) {
        avisarErroApi(resultado, a.erro);
        return false;
    }
    const dados = resultado.dados || {};
    // Espera o OK: quem chamou recarrega a tela em seguida, e o resultado (ex.: diferenças gravadas) sumiria
    await Swal.fire({ icon: "success", title: "Pronto", html: escapar(dados.message || "") || a.sucesso(dados) });
    return true;
}

/**
 * Livro de inventário (Registro de Inventário, RelInventario do desktop) em outra aba: as opções do relatório do
 * desktop (situação do estoque, separar por grupo e subgrupo, ordem, nº do livro, página inicial e os termos de
 * abertura e de encerramento) e o formato (PDF ou planilha).
 */
export async function abrirLivro(id, registro = null) {
    const escolha = await Swal.fire({
        title: "Livro de inventário",
        width: 620,
        html: `${resumo(registro)}
            <div class="text-left">
                <div class="row">
                    <div class="col-12 col-sm-6 form-group">
                        <label for="livro_estoque">Situação do estoque</label>
                        <select id="livro_estoque" class="form-control">
                            <option value="">Todos os itens</option>
                            <option value="positivo">Só estoque positivo</option>
                            <option value="negativo">Só estoque negativo</option>
                        </select>
                    </div>
                    <div class="col-12 col-sm-6 form-group">
                        <label for="livro_ordem">Ordem</label>
                        <select id="livro_ordem" class="form-control">
                            <option value="descricao">Descrição do produto</option>
                            <option value="codigo">Código do produto</option>
                        </select>
                    </div>
                    <div class="col-6 form-group">
                        <label for="livro_numero">Nº do livro</label>
                        <input type="number" id="livro_numero" class="form-control" min="1" max="999999" step="1" value="1">
                    </div>
                    <div class="col-6 form-group">
                        <label for="livro_pagina">Página inicial</label>
                        <input type="number" id="livro_pagina" class="form-control" min="1" max="999999" step="1" value="1">
                    </div>
                    <div class="col-12 form-group mb-2">
                        <div class="custom-control custom-checkbox mb-1">
                            <input type="checkbox" class="custom-control-input" id="livro_grupo">
                            <label class="custom-control-label" for="livro_grupo">Separar por grupo e subgrupo (com os totais de cada um)</label>
                        </div>
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input" id="livro_termos">
                            <label class="custom-control-label" for="livro_termos">Imprimir os termos de abertura e de encerramento</label>
                        </div>
                    </div>
                    <div class="col-12 form-group mb-0">
                        <label for="livro_formato">Formato</label>
                        <select id="livro_formato" class="form-control">
                            <option value="pdf">PDF para imprimir</option>
                            <option value="xlsx">Planilha Excel (XLSX)</option>
                        </select>
                        <div class="ajuda">A planilha sai com os itens e o total geral, sem as folhas numeradas e os termos.</div>
                    </div>
                </div>
            </div>`,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-book mr-1"></i> Gerar livro',
        cancelButtonText: "Cancelar",
        preConfirm: () => {
            const livro = Number($("#livro_numero").val());
            const pagina = Number($("#livro_pagina").val());
            const pendentes = [];
            if (!Number.isInteger(livro) || livro < 1 || livro > 999999) pendentes.push("Nº do livro: um número de 1 a 999999");
            if (!Number.isInteger(pagina) || pagina < 1 || pagina > 999999) pendentes.push("Página inicial: um número de 1 a 999999");
            if (pendentes.length) {
                Swal.showValidationMessage(pendentes.join(" · "));
                return false;
            }
            return {
                formato: $("#livro_formato").val(),
                estoque: $("#livro_estoque").val(),
                ordem: $("#livro_ordem").val(),
                separar_grupo: $("#livro_grupo").is(":checked") ? "S" : "N",
                termos: $("#livro_termos").is(":checked") ? "S" : "N",
                livro: String(livro),
                pagina: String(pagina),
            };
        },
    });
    if (!escolha.isConfirmed) return;
    const params = new URLSearchParams(escolha.value);
    window.open(`${base()}/accounting/inventories/livro/${encodeURIComponent(id)}?${params}`, "_blank", "noopener");
}

/**
 * Liga os cliques dos itens do menu (grid, prévia e tela dos itens).
 * registro(id): os dados do inventário (para o resumo nas confirmações); aoConcluir: recarrega o que estiver na tela.
 */
export function ligarAcoes(container, { registro = () => null, aoConcluir } = {}) {
    $(container).on("click", "[data-acao-inventario]", async function (e) {
        e.preventDefault();
        const acao = $(this).attr("data-acao-inventario");
        const id = $(this).attr("data-codigo");
        const r = registro(id);
        if (acao === "itens") {
            location.href = urlItens(r || { id, situacao: "" });
            return;
        }
        if (acao === "livro") {
            abrirLivro(id, r);
            return;
        }
        if ((await executarAcao(acao, id, r)) && aoConcluir) aoConcluir(acao);
    });
}
