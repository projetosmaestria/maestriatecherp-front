import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { api_get } from "../../../helpers/api/get.js";
import { escapar, base, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";
import { buscarServico, textoServico } from "../../../helpers/buscas/servico.js";

/*
 * "Mais ações" da solicitação de compra (linha da grid, prévia e tela da solicitação) e as ações em lote da listagem,
 * com as ações do menu de contexto da consulta do SAX desktop (SolicCompra.pas): Marcar como atendida, Marcar como
 * rejeitada (com motivo) e Estornar para aguardando; e as da web: abrir a cotação ligada, ver o produto, excluir e
 * "Criar cotação com as marcadas". Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela);
 * a API confere de novo. Tudo ou nada: a API responde 409 com as solicitações que impedem.
 *
 * Produtos e serviços: os registros e as ações usam a chave tipada ("P-123" / "S-12"). Serviço não cadastrado (descrição
 * livre) ganha "Associar ao cadastro" (343.03): escolher pela busca de serviços ou cadastrar na hora (013.02).
 */

export const CHAVE_COTACAO = "cotacao_compra_solicitacoes";
const registros = new Map();
let aoAlterar = () => {};

/** Chave tipada do registro ("P-123" / "S-12"). */
export const chaveDe = (o) => String(o.chave || `${o.tipo === "S" ? "S" : "P"}-${o.codigo}`);
/** Número exibido a partir da chave: "123" para produto e "S-12" para serviço. */
export const numeroDaChave = (chave) => (String(chave).toUpperCase().startsWith("S-") ? String(chave).toUpperCase() : String(chave).replace(/^P-/i, ""));

export function lembrar(o) {
    if (!o || o.codigo === undefined) return;
    const k = chaveDe(o);
    registros.set(k, { ...(registros.get(k) || {}), ...o });
}

function grupos(o) {
    const servico = o.tipo === "S";
    const andamento = o.situacao === "W"
        ? [["atender", "fa-check", "Marcar como atendida"], ["rejeitar", "fa-ban", "Rejeitar"]]
        : [["aguardar", "fa-undo", "Voltar para aguardando"]];
    if (servico && o.nao_cadastrado && o.situacao === "W" && !o.em_cotacao) andamento.unshift(["associar", "fa-link", "Associar ao cadastro de serviços"]);
    const consultar = servico ? [] : [["ver-produto", "fa-box", "Ver o produto"]];
    if (o.cotacao) consultar.unshift(["abrir-cotacao", "fa-balance-scale", `Abrir a cotação ${o.cotacao}`]);
    else if (o.situacao === "W" && !(servico && o.nao_cadastrado)) andamento.push(["cotacao", "fa-balance-scale", "Criar cotação com esta solicitação"]);
    const lista = [["Andamento", andamento]];
    if (consultar.length) lista.push(["Consultar", consultar]);
    if (!o.em_cotacao) lista.push(["Outras", [["excluir", "fa-trash-alt", "Excluir"]]]);
    return lista;
}

export function itensMenu(o) {
    lembrar(o);
    return montarItens(grupos(o), { atributo: "acao-solicitacao", codigo: chaveDe(o) });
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
    const lista = Array.isArray(d.erros) ? d.erros : Array.isArray(d.impedidas) ? d.impedidas.map((x) => `Solicitação ${x.numero || x.codigo}: ${x.motivo}`) : null;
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
    const alvo = n === 1 ? `a solicitação ${escapar(numeroDaChave(codigos[0]))}` : `${n} solicitações`;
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
        icon: "warning", title: codigos.length === 1 ? `Excluir a solicitação ${escapar(numeroDaChave(codigos[0]))}?` : `Excluir ${codigos.length} solicitações?`,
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
        sessionStorage.setItem(CHAVE_COTACAO, JSON.stringify({ filial: resp.dados.filial, codigos: resp.dados.codigos || [], servicos: resp.dados.servicos || [], em: Date.now() }));
    } catch (e) {
        Swal.fire({ icon: "error", title: "Não foi possível abrir a cotação", text: "O navegador bloqueou o armazenamento da página. Na cotação nova, use \"Trazer solicitações de compra pendentes\"." });
        return;
    }
    location.href = `${base()}/purchase/quotations/create`;
}

/* ---------- Associar ao cadastro (serviço com descrição livre) ---------- */

async function gravarAssociacao(o, rota, corpo) {
    const resp = await api_requisicao("POST", `/solicitacoes_compra/servico/${encodeURIComponent(o.codigo)}/${rota}`, corpo);
    if (!resp.ok) { await avisar(resp, "Não foi possível associar ao cadastro"); return false; }
    toastr["success"](resp.mensagem || "Solicitação associada ao cadastro.", "Sucesso");
    return true;
}

/** Mini-cadastro do serviço: descrição (o texto do solicitante), grupo e, quando a empresa exige, marca e modelo. */
async function cadastrarServico(o) {
    const p = await api_get("/servico/cadastro_padroes", {}).catch(() => null);
    if (!p) { Swal.fire({ icon: "error", title: "Não foi possível abrir o cadastro", text: "Tente de novo em instantes." }); return false; }
    if (!p.pode_cadastrar) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: p.aviso_permissao, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
        return false;
    }
    const opcoes = (lista) => `<option value="">Selecione</option>${(lista || []).map((x) => `<option value="${escapar(x.codigo)}">${escapar(x.nome)}</option>`).join("")}`;
    const campo = (id, rotulo, html, obrigatorio = true) => `<div class="form-group text-left mb-2"><label for="${id}" class="${obrigatorio ? "obrigatorio" : ""}">${rotulo}</label>${html}</div>`;
    const r = await Swal.fire({
        title: "Cadastrar serviço",
        html: `<p class="text-left small text-muted">O serviço entra no cadastro e esta solicitação fica associada a ele.</p>
            ${campo("cs_descricao", "Descrição", `<input id="cs_descricao" class="form-control" maxlength="255" value="${escapar(o.descricao_livre || o.descricao || "")}">`)}
            ${campo("cs_grupo", "Grupo", `<select id="cs_grupo" class="form-control">${opcoes(p.grupos)}</select>`)}
            ${p.exige_modelo_marca ? campo("cs_marca", "Marca", `<select id="cs_marca" class="form-control">${opcoes(p.marcas)}</select>`) + campo("cs_modelo", "Modelo", `<select id="cs_modelo" class="form-control">${opcoes(p.modelos)}</select>`) : ""}`,
        showCancelButton: true, confirmButtonText: "Cadastrar e associar", cancelButtonText: "Voltar", confirmButtonColor: "#375265", focusConfirm: false,
        didOpen: () => document.getElementById("cs_descricao").focus(),
        preConfirm: () => {
            const v = (id) => (document.getElementById(id) ? document.getElementById(id).value.trim() : "");
            const faltam = [];
            if (!v("cs_descricao")) faltam.push("descrição");
            if (!v("cs_grupo")) faltam.push("grupo");
            if (p.exige_modelo_marca && !v("cs_marca")) faltam.push("marca");
            if (p.exige_modelo_marca && !v("cs_modelo")) faltam.push("modelo");
            if (faltam.length) { Swal.showValidationMessage(`Preencha: ${faltam.join(", ")}.`); return false; }
            return { descricao: v("cs_descricao"), grupo: Number(v("cs_grupo")), marca: Number(v("cs_marca")) || 0, modelo: Number(v("cs_modelo")) || 0 };
        },
    });
    if (!r.isConfirmed) return false;
    return gravarAssociacao(o, "cadastrar_servico", r.value);
}

/** "Associar ao cadastro": escolher um serviço existente ou cadastrar na hora. Devolve true se associou. */
export async function associarServico(o) {
    const r = await Swal.fire({
        icon: "question", title: "Associar ao cadastro de serviços",
        html: `<p class="text-left">O solicitante descreveu: <b>${escapar(o.descricao_livre || o.descricao || "")}</b>.</p>
            <p class="text-left small text-muted mb-0">Escolha o serviço do cadastro que corresponde a este pedido ou cadastre um novo. Só depois disso a solicitação pode ir para a cotação.</p>`,
        showDenyButton: true, showCancelButton: true,
        confirmButtonText: "Escolher do cadastro", denyButtonText: "Cadastrar serviço", cancelButtonText: "Voltar",
        confirmButtonColor: "#375265", denyButtonColor: "#6b7280",
    });
    if (r.isDenied) return cadastrarServico(o);
    if (!r.isConfirmed) return false;
    return new Promise((resolve) => {
        let escolheu = false;
        buscarServico({
            titulo: "Serviço do cadastro",
            aoSelecionar: async (sv) => {
                escolheu = true;
                const ok = await Swal.fire({
                    icon: "question", title: "Associar a este serviço?", text: textoServico(sv),
                    showCancelButton: true, confirmButtonText: "Associar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
                });
                resolve(ok.isConfirmed ? await gravarAssociacao(o, "associar", { servico: sv.codigo }) : false);
            },
        });
        $("#modal-busca-padrao").one("hidden.bs.modal", () => setTimeout(() => { if (!escolheu) resolve(false); }, 0));
    });
}

/** Liga os cliques do menu de cada registro; `alterou(chave)` recarrega a grid/prévia ou a tela. */
export function ligarAcoesSolicitacao({ alterou, excluiu } = {}) {
    if (alterou) aoAlterar = alterou;
    $(document).on("click", "[data-acao-solicitacao]", async function (e) {
        e.preventDefault();
        const acao = String($(this).data("acao-solicitacao"));
        const chave = String($(this).data("codigo"));
        const o = registros.get(chave) || { chave, codigo: chave.replace(/^[PS]-/i, ""), tipo: chave.toUpperCase().startsWith("S-") ? "S" : "P" };
        if (negado(acao)) return;
        const codigos = [chave];
        switch (acao) {
            case "atender": if (await mudarSituacao(codigos, "A")) aoAlterar(chave); break;
            case "rejeitar": if (await mudarSituacao(codigos, "R")) aoAlterar(chave); break;
            case "aguardar": if (await mudarSituacao(codigos, "W")) aoAlterar(chave); break;
            case "associar": if (await associarServico(o)) aoAlterar(chave); break;
            case "cotacao": criarCotacao(codigos); break;
            case "abrir-cotacao": location.href = `${base()}/purchase/quotations/view/${encodeURIComponent(o.cotacao)}`; break;
            case "ver-produto": window.open(`${base()}/general/products/view/${encodeURIComponent(o.produto_link || o.produto)}`, "_blank", "noopener"); break;
            case "excluir": if (await excluirSolicitacoes(codigos)) (excluiu || aoAlterar)(chave); break;
            default: break;
        }
    });
}
