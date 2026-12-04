import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, base, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" da cotação de compra (linha da listagem, prévia e tela da cotação), com as ações do menu de
 * contexto da consulta de cotações do SAX desktop (Cotacao.pas): Reabrir cotação, Gerar orçamento a partir desta
 * cotação e Gerar orçamento para este fornecedor; e as da web: Mapa comparativo, Enviar links aos fornecedores (cartões
 * de cada fornecedor, form/link.js), Duplicar, Cancelar e Excluir.
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela); a API confere de novo.
 */

const URL = (codigo, resto = "") => `/cotacoes_compra/${encodeURIComponent(codigo)}${resto}`;
const registros = new Map();
let aoAlterar = () => {};

export function lembrar(o) {
    if (!o || o.codigo === undefined) return;
    registros.set(String(o.codigo), { ...(registros.get(String(o.codigo)) || {}), ...o });
}

function grupos(o) {
    const aberta = o.situacao === "EA";
    const andamento = aberta
        ? [["links", "fa-link", "Enviar links aos fornecedores"], ["gerar", "fa-file-invoice-dollar", "Gerar orçamentos"], ["gerar-fornecedor", "fa-truck", "Gerar orçamento para um fornecedor"], ["cancelar", "fa-ban", "Cancelar cotação"]]
        : [["reabrir", "fa-undo", "Reabrir cotação"]];
    const outras = [["duplicar", "fa-copy", "Duplicar"]];
    if (o.situacao !== "AP") outras.push(["excluir", "fa-trash-alt", "Excluir"]);
    return [
        ["Consultar", [["mapa", "fa-balance-scale", "Mapa comparativo"]]],
        ["Andamento", andamento],
        ["Outras", outras],
    ];
}

export function itensMenu(o) {
    lembrar(o);
    return montarItens(grupos(o), { atributo: "acao-cotacao", codigo: o.codigo });
}

/** Sem a permissão (data-aviso-<chave> da .tela): mostra o aviso e devolve true. */
function negado(chave) {
    const aviso = avisoPermissao(chave);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return true;
}

/** Erro da API: 422/409 com a lista de problemas (erros/impedidas) em lista; os demais no padrão das telas. */
export function avisar(r, titulo) {
    const d = r.dados || {};
    const lista = Array.isArray(d.erros) ? d.erros : Array.isArray(d.impedidas) ? d.impedidas.map((x) => `Cotação ${x.codigo}: ${x.motivo}`) : null;
    if ((r.status === 422 || r.status === 409) && lista && lista.length) {
        const intro = r.status === 409 && d.impedidas ? "<p>Nenhuma cotação foi excluída. Desmarque estas e exclua as demais, ou cancele:</p>" : "";
        return Swal.fire({ icon: "warning", title: titulo, html: `${intro}<ul class="text-left mb-0">${lista.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>`, confirmButtonColor: "#06afa8" });
    }
    return avisarErroApi(r, titulo);
}

async function gravar(metodo, url, corpo, falha, codigo) {
    const r = await api_requisicao(metodo, url, corpo);
    if (!r.ok) {
        await avisar(r, falha);
        if (r.status === 409) aoAlterar(codigo);
        return null;
    }
    toastr["success"](r.mensagem || "Pronto.", "Sucesso");
    aoAlterar(codigo);
    return r.dados || {};
}

async function resumo(codigo) {
    const r = await api_requisicao("GET", URL(codigo, "/resumo"));
    if (!r.ok) { await avisar(r, "Não foi possível consultar a cotação"); return null; }
    lembrar(r.dados);
    return r.dados;
}

let tiposRecebimento = null;
async function listaTipos() {
    if (!tiposRecebimento) {
        const r = await api_get("/tipo_recebimento/", { ativo: "S", limit: -1, offset: 0, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null);
        tiposRecebimento = r && Array.isArray(r.data) ? r.data : [];
    }
    return tiposRecebimento;
}

/**
 * Gera os orçamentos da cotação (todos os fornecedores escolhidos no mapa ou um só). Mostra o que será gerado, pede o
 * tipo de pagamento das parcelas (vem o padrão da empresa) e, no fim, os links para os orçamentos gerados.
 * Usado pelo menu "Mais ações" e pela tela da cotação.
 */
export async function gerarOrcamentos(codigo, { soUmFornecedor = false, fornecedor = null } = {}) {
    const d = await resumo(codigo);
    if (!d) return null;
    if (d.situacao !== "EA") {
        Swal.fire({ icon: "info", title: "Cotação não está em aberto", text: "Reabra a cotação para gerar orçamentos.", confirmButtonColor: "#06afa8" });
        return null;
    }
    const comItens = d.fornecedores.filter((f) => f.itens_vencedor > 0 && !f.orcamento);
    if (!comItens.length) {
        const ja = d.fornecedores.filter((f) => f.orcamento);
        Swal.fire({
            icon: "info", title: "Nada para gerar", confirmButtonColor: "#06afa8",
            html: ja.length && !d.totais.itens_sem_vencedor
                ? `Todos os fornecedores escolhidos já têm orçamento: ${ja.map((f) => `<b>${f.orcamento}</b> (${escapar(f.nome)})`).join(", ")}.`
                : 'Nenhum item está escolhido. Abra o <b>mapa comparativo</b>, use <b>Marcar menores preços</b> ou escolha o fornecedor de cada item.',
        });
        return null;
    }
    let escolhidos = comItens;
    if (fornecedor) escolhidos = comItens.filter((f) => String(f.fornecedor) === String(fornecedor));
    else if (soUmFornecedor) {
        const r = await Swal.fire({
            icon: "question", title: "Gerar orçamento para qual fornecedor?", input: "select", confirmButtonColor: "#1e1d3f",
            inputOptions: Object.fromEntries(comItens.map((f) => [f.fornecedor, `${f.nome} · ${f.itens_vencedor} ${f.itens_vencedor === 1 ? "item" : "itens"} · ${moeda(f.total_vencedor)}`])),
            showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Voltar",
        });
        if (!r.isConfirmed) return null;
        escolhidos = comItens.filter((f) => String(f.fornecedor) === String(r.value));
    }
    if (!escolhidos.length) return null;
    const tipos = await listaTipos();
    const padrao = String(d.tipo_recebimento_padrao || "");
    const linhas = escolhidos.map((f) => `<li><b>${escapar(f.nome)}</b> · ${f.itens_vencedor} ${f.itens_vencedor === 1 ? "item" : "itens"} · ${moeda(f.total_vencedor)}</li>`).join("");
    const avisoPendente = !fornecedor && !soUmFornecedor && d.totais.itens_sem_vencedor
        ? `<p class="text-warning small mt-2 mb-0"><i class="fas fa-exclamation-triangle mr-1"></i>${d.totais.itens_sem_vencedor} ${d.totais.itens_sem_vencedor === 1 ? "item está" : "itens estão"} sem fornecedor escolhido e não ${d.totais.itens_sem_vencedor === 1 ? "entra" : "entram"} nos orçamentos.</p>` : "";
    const r = await Swal.fire({
        icon: "question",
        title: escolhidos.length === 1 ? "Gerar 1 orçamento de compra?" : `Gerar ${escolhidos.length} orçamentos de compra?`,
        html: `<ul class="text-left mb-2">${linhas}</ul>
            <div class="form-group text-left mb-1">
                <label for="ger_tipo_recebimento" class="obrigatorio">Tipo de pagamento das parcelas</label>
                <select id="ger_tipo_recebimento" class="form-control">
                    <option value="">Selecione</option>
                    ${tipos.map((t) => `<option value="${escapar(t.codigo)}" ${String(t.codigo) === padrao ? "selected" : ""}>${escapar(t.nome)}</option>`).join("")}
                </select>
                <small class="text-muted d-block mt-1">As parcelas seguem os prazos informados pelo fornecedor (ex.: 30/60/90); sem prazo, 1 parcela com vencimento hoje.</small>
            </div>${avisoPendente}`,
        showCancelButton: true, confirmButtonText: "Gerar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f", focusConfirm: false,
        preConfirm: () => {
            const v = document.getElementById("ger_tipo_recebimento").value;
            if (!v) { Swal.showValidationMessage("Escolha o tipo de pagamento das parcelas."); return false; }
            return v;
        },
    });
    if (!r.isConfirmed) return null;
    const corpo = { tipo_recebimento: Number(r.value) };
    if (fornecedor || soUmFornecedor) corpo.fornecedores = escolhidos.map((f) => f.fornecedor);
    const resp = await api_requisicao("POST", URL(codigo, "/gerar_orcamentos"), corpo);
    if (!resp.ok) {
        if (resp.status === 422 && resp.dados && Array.isArray(resp.dados.itens_sem_cadastro) && resp.dados.itens_sem_cadastro.length) await avisarSemCadastro(codigo, resp.dados);
        else await avisar(resp, "Não foi possível gerar os orçamentos");
        aoAlterar(codigo);
        return null;
    }
    const gerados = resp.dados.orcamentos || [];
    await Swal.fire({
        icon: "success", title: resp.mensagem || "Orçamentos gerados", confirmButtonColor: "#1e1d3f", confirmButtonText: "Fechar",
        html: `<ul class="text-left mb-0">${gerados.map((o) => `<li><a href="${base()}/purchase/purchase_quotes/view/${o.codigo}" target="_blank" rel="noopener">Orçamento ${o.codigo}</a> · ${escapar(o.nome)} · ${moeda(o.total)}${o.aprovado_automatico ? " · já aprovado (parâmetro do sistema)" : ""}</li>`).join("")}</ul>
            ${resp.dados.situacao === "AP" ? '<p class="small text-muted mt-2 mb-0">A cotação passou para <b>Aprovada</b>.</p>' : ""}`,
    });
    aoAlterar(codigo);
    return resp.dados;
}

/**
 * Geração bloqueada por item sem cadastro escolhido (422 com `itens_sem_cadastro`): lista os itens (com o fornecedor
 * escolhido) e leva o usuário até eles — na própria cotação desce até o item; na listagem, abre a cotação nele.
 */
async function avisarSemCadastro(codigo, d) {
    const lista = d.itens_sem_cadastro;
    const r = await Swal.fire({
        icon: "warning", title: "Cadastre os itens sem cadastro antes",
        html: `<p class="text-left">Nada foi gerado. ${lista.length === 1 ? "Este item está escolhido" : "Estes itens estão escolhidos"} no mapa e ainda não ${lista.length === 1 ? "tem" : "têm"} cadastro:</p>
            <ul class="text-left mb-2">${lista.map((i) => `<li><b>${escapar(i.descricao)}</b> (${i.tipo === "S" ? "serviço" : "produto"}) · ${escapar(i.nome || "")}</li>`).join("")}</ul>
            <p class="text-left small text-muted mb-0">Em cada item use <b>Cadastrar</b> (cadastro rápido com a oferta escolhida) ou <b>Associar a um existente</b> e gere de novo.</p>`,
        showCancelButton: true, confirmButtonText: "Ir para os itens", cancelButtonText: "Fechar", confirmButtonColor: "#1e1d3f",
    });
    if (!r.isConfirmed) return;
    const alvo = document.getElementById(`item_sc_${lista[0].id}`);
    if (alvo && String($("#id").val()) === String(codigo)) {
        // A tela recarrega depois do erro: espera o card ser redesenhado
        setTimeout(() => {
            const el = document.getElementById(`item_sc_${lista[0].id}`);
            if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); lista.forEach((i) => $(`#item_sc_${i.id}`).addClass("border-warning")); }
        }, 600);
    } else {
        location.href = `${base()}/purchase/quotations/view/${encodeURIComponent(codigo)}#itens_sem_cadastro`;
    }
}

async function reabrir(o) {
    const r = await Swal.fire({
        icon: "question", title: `Reabrir a cotação ${escapar(o.codigo)}?`, confirmButtonColor: "#1e1d3f",
        text: "Ela volta para Em aberto. Orçamentos já gerados continuam ligados a ela.", showCancelButton: true, confirmButtonText: "Reabrir", cancelButtonText: "Voltar",
    });
    if (r.isConfirmed) await gravar("POST", URL(o.codigo, "/reabrir"), {}, "Não foi possível reabrir", o.codigo);
}

async function cancelar(o) {
    const r = await Swal.fire({
        icon: "warning", title: `Cancelar a cotação ${escapar(o.codigo)}?`, input: "textarea", inputLabel: "Motivo (opcional)",
        inputAttributes: { maxlength: 500, "aria-label": "Motivo do cancelamento" },
        text: "Os fornecedores não poderão mais responder. As solicitações de compra dos itens ficam livres para outra cotação.",
        showCancelButton: true, confirmButtonText: "Cancelar cotação", cancelButtonText: "Voltar", confirmButtonColor: "#dc2626",
    });
    if (r.isConfirmed) await gravar("POST", URL(o.codigo, "/cancelar"), { motivo: String(r.value || "").trim() }, "Não foi possível cancelar", o.codigo);
}

async function duplicar(o) {
    const r = await Swal.fire({
        icon: "question", title: `Duplicar a cotação ${escapar(o.codigo)}?`, confirmButtonColor: "#1e1d3f",
        text: "Cria uma cotação em aberto com os mesmos produtos e fornecedores ativos, sem preços e sem as solicitações de compra.",
        showCancelButton: true, confirmButtonText: "Duplicar", cancelButtonText: "Voltar",
    });
    if (!r.isConfirmed) return;
    const d = await gravar("POST", URL(o.codigo, "/duplicar"), {}, "Não foi possível duplicar", o.codigo);
    if (d && d.codigo) location.href = `${base()}/purchase/quotations/edit/${d.codigo}`;
}

/** Exclui uma ou várias cotações (tudo ou nada). Devolve true se excluiu. */
export async function excluirCotacoes(codigos) {
    const r = await Swal.fire({
        icon: "warning", title: codigos.length === 1 ? `Excluir a cotação ${escapar(codigos[0])}?` : `Excluir ${codigos.length} cotações?`,
        text: "A exclusão não pode ser desfeita. Só cotações em aberto ou canceladas, sem orçamento gerado, podem ser excluídas; as solicitações de compra voltam a aguardar.",
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#dc2626",
    });
    if (!r.isConfirmed) return false;
    const resp = await api_requisicao("POST", "/cotacoes_compra/excluir", { codigos });
    if (!resp.ok) { await avisar(resp, "Não foi possível excluir"); return false; }
    toastr["success"](resp.mensagem || "Excluída.", "Sucesso");
    return true;
}

/** Liga os cliques do menu; `alterou(codigo)` é chamado depois de cada gravação (recarregar grid e prévia). */
export function ligarAcoesCotacao({ alterou, excluiu } = {}) {
    if (alterou) aoAlterar = alterou;
    $(document).on("click", "[data-acao-cotacao]", async function (e) {
        e.preventDefault();
        const acao = String($(this).data("acao-cotacao"));
        const o = registros.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        if (negado(acao)) return;
        switch (acao) {
            case "mapa": location.href = `${base()}/purchase/quotations/view/${encodeURIComponent(o.codigo)}#mapa`; break;
            case "links": {
                // Na própria cotação, desce até os fornecedores; na listagem, abre a cotação nos cartões
                const aqui = document.getElementById("fornecedores");
                if (aqui && String($("#id").val()) === String(o.codigo)) aqui.scrollIntoView({ behavior: "smooth" });
                else location.href = `${base()}/purchase/quotations/view/${encodeURIComponent(o.codigo)}#fornecedores`;
                break;
            }
            case "gerar": gerarOrcamentos(o.codigo); break;
            case "gerar-fornecedor": gerarOrcamentos(o.codigo, { soUmFornecedor: true }); break;
            case "reabrir": reabrir(o); break;
            case "cancelar": cancelar(o); break;
            case "duplicar": duplicar(o); break;
            case "excluir":
                if (await excluirCotacoes([o.codigo])) (excluiu || aoAlterar)(o.codigo);
                break;
            default: break;
        }
    });
}
