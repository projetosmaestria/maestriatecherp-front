import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, base, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";

/*
 * "Mais ações" da solicitação de compra (linha da grid, prévia e tela da solicitação) e as ações em lote da listagem,
 * com as ações do menu de contexto da consulta do SAX desktop (SolicCompra.pas): Marcar como atendida, Marcar como
 * rejeitada (com motivo) e Estornar para aguardando; e as da web: abrir a cotação ligada, ver o produto, excluir e
 * "Criar cotação com as marcadas". Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela);
 * a API confere de novo. Tudo ou nada: a API responde 409 com as solicitações que impedem.
 */

export const CHAVE_COTACAO = "cotacao_compra_solicitacoes";
const registros = new Map();
let aoAlterar = () => {};

export function lembrar(o) {
    if (!o || o.codigo === undefined) return;
    registros.set(String(o.codigo), { ...(registros.get(String(o.codigo)) || {}), ...o });
}

function grupos(o) {
    const andamento = o.situacao === "W"
        ? [["atender", "fa-check", "Marcar como atendida"], ["rejeitar", "fa-ban", "Rejeitar"]]
        : [["aguardar", "fa-undo", "Voltar para aguardando"]];
    const consultar = [["ver-produto", "fa-box", "Ver o produto"]];
    if (o.cotacao) consultar.unshift(["abrir-cotacao", "fa-balance-scale", `Abrir a cotação ${o.cotacao}`]);
    else if (o.situacao === "W") andamento.push(["cotacao", "fa-balance-scale", "Criar cotação com esta solicitação"]);
    const lista = [["Andamento", andamento], ["Consultar", consultar]];
    if (!o.em_cotacao) lista.push(["Outras", [["excluir", "fa-trash-alt", "Excluir"]]]);
    return lista;
}

export function itensMenu(o) {
    lembrar(o);
    return montarItens(grupos(o), { atributo: "acao-solicitacao", codigo: o.codigo });
}

/** Itens do menu "Marcadas" (ações em lote). */
export function itensLote() {
    return montarItens([["Para as marcadas", [
        ["atender", "fa-check", "Marcar como atendidas"],
        ["rejeitar", "fa-ban", "Rejeitar"],
        ["aguardar", "fa-undo", "Voltar para aguardando"],
        ["cotacao", "fa-balance-scale", "Criar cotação com as marcadas"],
    ]]], { atributo: "acao-lote", codigo: "" });
}

/** Sem a permissão (data-aviso-<chave> da .tela): mostra o aviso e devolve true. */
export function negado(chave) {
    const aviso = avisoPermissao(chave);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    return true;
}

/** Erro da API: 409/422 com a lista (impedidas/erros) em lista; os demais no padrão das telas. */
export function avisar(r, titulo, caminho = "") {
    const d = r.dados || {};
    const lista = Array.isArray(d.erros) ? d.erros : Array.isArray(d.impedidas) ? d.impedidas.map((x) => `Solicitação ${x.codigo}: ${x.motivo}`) : null;
    if ((r.status === 422 || r.status === 409) && lista && lista.length) {
        const intro = d.impedidas ? `<p>${escapar(d.message || "Nada foi gravado.")}${caminho ? ` ${escapar(caminho)}` : ""}</p>` : "";
        return Swal.fire({ icon: "warning", title: titulo, html: `${intro}<ul class="text-left mb-0">${lista.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
    }
    return avisarErroApi(r, titulo);
}

const plural = (n, um, varios) => (n === 1 ? um : varios);

/** Atende, rejeita (pede o motivo) ou volta para aguardando. Devolve true se gravou. */
export async function mudarSituacao(codigos, situacao) {
    const n = codigos.length;
    const alvo = n === 1 ? `a solicitação ${escapar(codigos[0])}` : `${n} solicitações`;
    const textos = {
        A: { titulo: `Marcar ${alvo} como ${plural(n, "atendida", "atendidas")}?`, texto: "O solicitante é avisado no sino. Use quando a compra foi resolvida fora da cotação.", botao: "Marcar como atendida", cor: "#375265" },
        R: { titulo: `Rejeitar ${alvo}?`, texto: "", botao: "Rejeitar", cor: "#dc2626" },
        W: { titulo: `Voltar ${alvo} para aguardando?`, texto: "Só vale para solicitações que não estão ligadas a uma cotação.", botao: "Voltar para aguardando", cor: "#375265" },
    }[situacao];
    const opcoes = {
        icon: situacao === "R" ? "warning" : "question", title: textos.titulo, text: textos.texto, showCancelButton: true,
        confirmButtonText: textos.botao, cancelButtonText: "Voltar", confirmButtonColor: textos.cor,
    };
    if (situacao === "R") {
        Object.assign(opcoes, {
            input: "textarea", inputLabel: "Motivo da rejeição (o solicitante vê este texto)",
            inputAttributes: { maxlength: 500, "aria-label": "Motivo da rejeição" },
            inputValidator: (v) => (!String(v || "").trim() ? "Informe o motivo da rejeição." : undefined),
        });
    }
    const r = await Swal.fire(opcoes);
    if (!r.isConfirmed) return false;
    const resp = await api_requisicao("POST", "/solicitacoes_compra/situacao", { codigos, situacao, motivo: situacao === "R" ? String(r.value || "").trim() : "" });
    if (!resp.ok) {
        await avisar(resp, "Não foi possível mudar a situação", situacao === "W" ? "Desmarque estas e tente de novo." : "Desmarque estas e tente de novo.");
        return false;
    }
    toastr["success"](resp.mensagem || "Pronto.", "Sucesso");
    return true;
}

/** Exclui uma ou várias (tudo ou nada). Devolve true se excluiu. */
export async function excluirSolicitacoes(codigos) {
    const r = await Swal.fire({
        icon: "warning", title: codigos.length === 1 ? `Excluir a solicitação ${escapar(codigos[0])}?` : `Excluir ${codigos.length} solicitações?`,
        text: "A exclusão não pode ser desfeita. Solicitações que estão em cotação não podem ser excluídas: rejeite-as.",
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#dc2626",
    });
    if (!r.isConfirmed) return false;
    const resp = await api_requisicao("POST", "/solicitacoes_compra/excluir", { codigos });
    if (!resp.ok) { await avisar(resp, "Não foi possível excluir", "Desmarque estas e exclua as demais, ou rejeite-as."); return false; }
    toastr["success"](resp.mensagem || "Excluída.", "Sucesso");
    return true;
}

/**
 * Cria uma cotação com as solicitações: a API confere (aguardando, sem cotação, mesma empresa) e a tela de Cotações
 * nova abre já com os itens ligados (passagem pelo sessionStorage, lida por quotations/form/principal.js).
 */
export async function criarCotacao(codigos) {
    const resp = await api_requisicao("POST", "/solicitacoes_compra/para_cotacao", { codigos });
    if (!resp.ok) { await avisar(resp, "Não dá para criar a cotação com estas solicitações", "Desmarque estas e tente de novo."); return; }
    try {
        sessionStorage.setItem(CHAVE_COTACAO, JSON.stringify({ filial: resp.dados.filial, codigos: resp.dados.codigos, em: Date.now() }));
    } catch (e) {
        Swal.fire({ icon: "error", title: "Não foi possível abrir a cotação", text: "O navegador bloqueou o armazenamento da página. Na cotação nova, use \"Trazer solicitações de compra pendentes\"." });
        return;
    }
    location.href = `${base()}/purchase/quotations/create`;
}

/** Liga os cliques do menu de cada registro; `alterou(codigo)` recarrega a grid/prévia ou a tela. */
export function ligarAcoesSolicitacao({ alterou, excluiu } = {}) {
    if (alterou) aoAlterar = alterou;
    $(document).on("click", "[data-acao-solicitacao]", async function (e) {
        e.preventDefault();
        const acao = String($(this).data("acao-solicitacao"));
        const o = registros.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        if (negado(acao)) return;
        const codigos = [Number(o.codigo)];
        switch (acao) {
            case "atender": if (await mudarSituacao(codigos, "A")) aoAlterar(o.codigo); break;
            case "rejeitar": if (await mudarSituacao(codigos, "R")) aoAlterar(o.codigo); break;
            case "aguardar": if (await mudarSituacao(codigos, "W")) aoAlterar(o.codigo); break;
            case "cotacao": criarCotacao(codigos); break;
            case "abrir-cotacao": location.href = `${base()}/purchase/quotations/view/${encodeURIComponent(o.cotacao)}`; break;
            case "ver-produto": window.open(`${base()}/general/products/view/${encodeURIComponent(o.produto_link || o.produto)}`, "_blank", "noopener"); break;
            case "excluir": if (await excluirSolicitacoes(codigos)) (excluiu || aoAlterar)(o.codigo); break;
            default: break;
        }
    });
}
