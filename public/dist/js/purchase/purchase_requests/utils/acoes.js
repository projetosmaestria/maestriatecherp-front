import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { api_get } from "../../../helpers/api/get.js";
import { escapar, base, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";
import { buscarServico, textoServico } from "../../../helpers/buscas/servico.js";
import { buscarOrcamentoCompra } from "../../../helpers/buscas/orcamento_compra.js";
import { buscarProduto, textoProduto } from "../../../helpers/buscas/produto.js";

/*
 * "Mais ações" da solicitação de compra (linha da grid, prévia e tela da solicitação) e as ações em lote da listagem,
 * com as ações do menu de contexto da consulta do SAX desktop (SolicCompra.pas): Marcar como atendida, Marcar como
 * rejeitada (com motivo) e Estornar para aguardando; e as da web: abrir a cotação ligada, ver o produto, excluir e
 * "Criar cotação com as marcadas". Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela);
 * a API confere de novo. Tudo ou nada: a API responde 409 com as solicitações que impedem.
 *
 * Produtos e serviços: os registros e as ações usam a chave tipada ("P-123" / "S-12"). Serviço não cadastrado (descrição
 * livre) ganha "Associar ao cadastro" (343.03): escolher pela busca de serviços ou cadastrar na hora (013.02).
 * Produto sem cadastro (chave "N-12"): "Associar a um produto do cadastro" (343.03, só aguardando e fora de cotação; na
 * cotação, o comprador cadastra ou associa pelo item da cotação). Vínculo direto com orçamento/pedido não vale para ele.
 *
 * Situação "Em compra" (calculada pela API): "Vincular a orçamento/pedido" (aguardando fora de cotação) e "Desvincular"
 * (vínculo direto), os dois com 343.03; "Abrir o orçamento/pedido" (027.01/028.01); "Voltar para aguardando" (343.06)
 * vale para a atendida à mão, a rejeitada e a que teve o orçamento/pedido cancelado, reprovado, baixado sem entrada ou
 * excluído (a API desfaz o vínculo). Em compra e atendida pela nota não voltam.
 */

export const CHAVE_COTACAO = "cotacao_compra_solicitacoes";
const registros = new Map();
let aoAlterar = () => {};

/** Chave tipada do registro ("P-123" / "S-12"). */
export const chaveDe = (o) => String(o.chave || `${["S", "N"].includes(o.tipo) ? o.tipo : "P"}-${o.codigo}`);
/** Número exibido a partir da chave: "123" para produto, "S-12" para serviço e "N-12" para produto sem cadastro. */
export const numeroDaChave = (chave) => (/^[SN]-/i.test(String(chave)) ? String(chave).toUpperCase() : String(chave).replace(/^P-/i, ""));
/** Tipo pela chave tipada (P, S ou N). */
export const tipoDaChave = (chave) => (/^[SN]-/i.test(String(chave)) ? String(chave).charAt(0).toUpperCase() : "P");

export function lembrar(o) {
    if (!o || o.codigo === undefined) return;
    const k = chaveDe(o);
    registros.set(k, { ...(registros.get(k) || {}), ...o });
}

const sc = (o) => o.situacao_calculada || o.situacao;
const atendidaPelaNota = (o) => sc(o) === "A" && o.atendimento && o.atendimento.por_nota;
/** Pode voltar para aguardando: atendida à mão, rejeitada ou com o orçamento/pedido desfeito (a API confere de novo). */
const podeVoltar = (o) => sc(o) !== "C" && !atendidaPelaNota(o) && (o.situacao !== "W" || !!o.aviso_compra);

function grupos(o) {
    const servico = o.tipo === "S";
    const semCadastro = o.tipo === "N";
    const andamento = [];
    if (o.situacao === "W" && sc(o) === "W") andamento.push(["atender", "fa-check", "Marcar como atendida"], ["rejeitar", "fa-ban", "Rejeitar"]);
    if (podeVoltar(o)) andamento.push(["aguardar", "fa-undo", "Voltar para aguardando"]);
    if (servico && o.nao_cadastrado && o.situacao === "W" && !o.em_cotacao) andamento.unshift(["associar", "fa-link", "Associar ao cadastro de serviços"]);
    if (semCadastro && o.situacao === "W" && !o.em_cotacao && !o.convertida) andamento.unshift(["associar", "fa-link", "Associar a um produto do cadastro"]);
    const consultar = servico || semCadastro ? [] : [["ver-produto", "fa-box", "Ver o produto"]];
    const c = o.compra;
    if (c && c.existe) consultar.unshift([c.tipo === "P" ? "abrir-pedido" : "abrir-orcamento", "fa-file-invoice-dollar", `Abrir o ${c.tipo === "P" ? "pedido" : "orçamento"} ${c.numero}`]);
    if (o.cotacao) consultar.unshift(["abrir-cotacao", "fa-balance-scale", `Abrir a cotação ${o.cotacao}`]);
    else if (o.situacao === "W" && sc(o) === "W" && !o.convertida) andamento.push(["cotacao", "fa-balance-scale", "Criar cotação com esta solicitação"]);
    // Vínculo direto com orçamento/pedido, sem cotação (343.03)
    if (sc(o) === "W" && o.situacao !== "R" && !o.em_cotacao && !(servico && o.nao_cadastrado) && !semCadastro) andamento.push(["vincular", "fa-link", "Vincular a orçamento/pedido"]);
    if (c && c.origem === "vinculo" && sc(o) === "C") andamento.push(["desvincular", "fa-unlink", `Desvincular do ${c.tipo === "P" ? "pedido" : "orçamento"} ${c.numero}`]);
    const lista = [];
    if (andamento.length) lista.push(["Andamento", andamento]);
    if (consultar.length) lista.push(["Consultar", consultar]);
    if (!o.em_cotacao && sc(o) !== "C" && !atendidaPelaNota(o)) lista.push(["Outras", [["excluir", "fa-trash-alt", "Excluir"]]]);
    return lista;
}

export function itensMenu(o) {
    lembrar(o);
    return montarItens(grupos(o), { atributo: "acao-solicitacao", codigo: chaveDe(o) });
}

/** Itens do menu "Marcadas" (ações em lote), com a quantidade marcada. */
export function itensLote(qtd = 0) {
    const n = qtd ? ` (${qtd})` : "";
    return montarItens([["Para as marcadas", [
        ["atender", "fa-check", `Marcar como atendidas${n}`],
        ["rejeitar", "fa-ban", `Rejeitar${n}`],
        ["aguardar", "fa-undo", `Voltar para aguardando${n}`],
        ["cotacao", "fa-balance-scale", `Criar cotação com as marcadas${n}`],
    ]]], { atributo: "acao-lote", codigo: "" });
}

/** Sem a permissão (data-aviso-<chave> da .tela): mostra o aviso e devolve true. */
export function negado(chave) {
    const aviso = avisoPermissao(chave);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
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
        A: { titulo: `Marcar ${alvo} como ${plural(n, "atendida", "atendidas")}?`, texto: "O solicitante é avisado no sino. Use quando a compra foi resolvida fora da cotação.", botao: "Marcar como atendida", cor: "#1e1d3f" },
        R: { titulo: `Rejeitar ${alvo}?`, texto: "", botao: "Rejeitar", cor: "#dc2626" },
        W: { titulo: `Voltar ${alvo} para aguardando?`, texto: "Vale para as atendidas à mão, as rejeitadas e as que tiveram o orçamento ou pedido cancelado, reprovado, baixado sem entrada ou excluído (o vínculo com ele é desfeito). Em compra e atendidas pela nota não voltam.", botao: "Voltar para aguardando", cor: "#1e1d3f" },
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
        // Produtos sem cadastro e serviços com descrição livre vão como itens sem cadastro (já no formato do corpo da cotação)
        sessionStorage.setItem(CHAVE_COTACAO, JSON.stringify({
            filial: resp.dados.filial, codigos: resp.dados.codigos || [], servicos: resp.dados.servicos || [],
            itens_sem_cadastro: resp.dados.itens_sem_cadastro || [], em: Date.now(),
        }));
    } catch (e) {
        Swal.fire({ icon: "error", title: "Não foi possível abrir a cotação", text: "O navegador bloqueou o armazenamento da página. Na cotação nova, use \"Trazer solicitações de compra pendentes\"." });
        return;
    }
    location.href = `${base()}/purchase/quotations/create`;
}

/* ---------- Vínculo direto com orçamento/pedido (sem cotação) ---------- */

/** "Vincular a orçamento/pedido": busca os orçamentos e pedidos em aberto da empresa com o item e grava. Devolve true se gravou. */
export function vincularCompra(o) {
    const chave = chaveDe(o);
    return new Promise((resolve) => {
        let escolheu = false;
        buscarOrcamentoCompra({
            titulo: `Vincular a solicitação ${numeroDaChave(chave)} a um orçamento ou pedido`,
            params: { chave },
            aoSelecionar: async (k) => {
                escolheu = true;
                const ok = await Swal.fire({
                    icon: "question", title: `Vincular ao ${k.pedido ? "pedido" : "orçamento"} ${escapar(k.codigo)}?`,
                    html: `<p class="text-left">${escapar(k.fornecedor_nome || "")}${k.quantidade !== null ? ` · ${escapar(String(k.quantidade).replace(".", ","))} ${escapar(k.unidade || "")} no ${k.pedido ? "pedido" : "orçamento"}` : ""}</p>
                        <p class="text-left small text-muted mb-0">A solicitação passa a <b>Em compra</b> e o solicitante é avisado. Ela fica atendida quando a nota de entrada do pedido for lançada.</p>`,
                    showCancelButton: true, confirmButtonText: "Vincular", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
                });
                if (!ok.isConfirmed) return resolve(false);
                const resp = await api_requisicao("POST", "/solicitacoes_compra/vinculo", { chave, orcamento: k.codigo });
                if (!resp.ok) { await avisar(resp, "Não foi possível vincular"); return resolve(false); }
                toastr["success"](resp.mensagem || "Solicitação vinculada.", "Sucesso");
                resolve(true);
            },
        });
        $("#modal-busca-padrao").one("hidden.bs.modal", () => setTimeout(() => { if (!escolheu) resolve(false); }, 0));
    });
}

/** "Desvincular": tira o vínculo direto e volta para aguardando. Devolve true se gravou. */
export async function desvincularCompra(o) {
    const c = o.compra || {};
    const r = await Swal.fire({
        icon: "warning", title: `Desvincular a solicitação ${escapar(numeroDaChave(chaveDe(o)))}?`,
        text: `Ela sai do ${c.tipo === "P" ? "pedido" : "orçamento"} ${c.numero || ""} e volta para aguardando. O ${c.tipo === "P" ? "pedido" : "orçamento"} não muda.`,
        showCancelButton: true, confirmButtonText: "Desvincular", cancelButtonText: "Voltar", confirmButtonColor: "#dc2626",
    });
    if (!r.isConfirmed) return false;
    const resp = await api_requisicao("POST", "/solicitacoes_compra/vinculo/desvincular", { chave: chaveDe(o) });
    if (!resp.ok) { await avisar(resp, "Não foi possível desvincular"); return false; }
    toastr["success"](resp.mensagem || "Solicitação desvinculada.", "Sucesso");
    return true;
}

/* ---------- Associar a um produto do cadastro (produto sem cadastro, fora de cotação) ---------- */

/**
 * "Associar a um produto do cadastro": o produto já existe (o solicitante não o achou). A API cria a solicitação de
 * produto aguardando no lugar desta e avisa o solicitante. Devolve o número da solicitação criada ou 0.
 */
export function associarProduto(o) {
    return new Promise((resolve) => {
        let escolheu = false;
        buscarProduto({
            titulo: `Produto do cadastro para "${o.descricao || ""}"`,
            aoSelecionar: async (p) => {
                escolheu = true;
                if (Number(p.grade) > 0) {
                    await Swal.fire({ icon: "info", title: "Produto com grade", text: "Produtos com grade (tamanho, cor...) ainda são solicitados pelo SAX desktop.", confirmButtonColor: "#06afa8" });
                    return resolve(0);
                }
                const ok = await Swal.fire({
                    icon: "question", title: "Associar a este produto?",
                    html: `<p class="text-left">O pedido <b>${escapar(o.descricao || "")}</b> (${escapar(numeroDaChave(chaveDe(o)))}) passa a ser do produto <b>${escapar(textoProduto(p))}</b>.</p>
                        <p class="text-left small text-muted mb-0">Uma solicitação de produto aguardando é criada no lugar desta, com a mesma quantidade, data e observação, e o solicitante é avisado.</p>`,
                    showCancelButton: true, confirmButtonText: "Associar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
                });
                if (!ok.isConfirmed) return resolve(0);
                const resp = await api_requisicao("POST", `/solicitacoes_compra/sem_cadastro/${encodeURIComponent(o.codigo)}/associar`, { produto: Number(p.codigo) });
                if (!resp.ok) { await avisar(resp, "Não foi possível associar"); return resolve(0); }
                toastr["success"](resp.mensagem || "Solicitação associada ao produto.", "Sucesso");
                resolve(Number(resp.dados && resp.dados.solicitacao_compra) || 0);
            },
        });
        $("#modal-busca-padrao").one("hidden.bs.modal", () => setTimeout(() => { if (!escolheu) resolve(0); }, 0));
    });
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
        Swal.fire({ icon: "error", title: "Acesso Negado", html: p.aviso_permissao, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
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
        showCancelButton: true, confirmButtonText: "Cadastrar e associar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f", focusConfirm: false,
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
        confirmButtonColor: "#1e1d3f", denyButtonColor: "#6b7280",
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
                    showCancelButton: true, confirmButtonText: "Associar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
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
        const o = registros.get(chave) || { chave, codigo: chave.replace(/^[PSN]-/i, ""), tipo: tipoDaChave(chave) };
        if (negado(acao)) return;
        const codigos = [chave];
        switch (acao) {
            case "atender": if (await mudarSituacao(codigos, "A")) aoAlterar(chave); break;
            case "rejeitar": if (await mudarSituacao(codigos, "R")) aoAlterar(chave); break;
            case "aguardar": if (await mudarSituacao(codigos, "W")) aoAlterar(chave); break;
            case "associar":
                if (o.tipo === "N") { if (await associarProduto(o)) aoAlterar(chave); }
                else if (await associarServico(o)) aoAlterar(chave);
                break;
            case "cotacao": criarCotacao(codigos); break;
            case "abrir-cotacao": location.href = `${base()}/purchase/quotations/view/${encodeURIComponent(o.cotacao)}`; break;
            case "abrir-orcamento":
            case "abrir-pedido": if (o.compra) location.href = `${base()}/purchase/${acao === "abrir-pedido" ? "purchase_orders" : "purchase_quotes"}/view/${encodeURIComponent(o.compra.numero)}`; break;
            case "vincular": if (await vincularCompra(o)) aoAlterar(chave); break;
            case "desvincular": if (await desvincularCompra(o)) aoAlterar(chave); break;
            case "ver-produto": window.open(`${base()}/general/products/view/${encodeURIComponent(o.produto_link || o.produto)}`, "_blank", "noopener"); break;
            case "excluir": if (await excluirSolicitacoes(codigos)) (excluiu || aoAlterar)(chave); break;
            default: break;
        }
    });
}
