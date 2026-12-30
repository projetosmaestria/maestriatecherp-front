import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, janela, consultar, falhou, tabela, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, moeda, dataBr, dataHora, seloRemessa, seloItem, seloForma, seloTipo, avisarErro, baixarTexto, plural, resultadoBanco } from "./comum.js";

/*
 * Ações da remessa de pagamento (rodapé da prévia e menu "Mais ações" da linha): liberar o lote (1024.03), baixar
 * o arquivo .REM (1024.03; a primeira baixa marca a remessa como enviada), descartar (1024.02, só a mais recente do
 * convênio, ainda não enviada) e as consultas (pagamentos da remessa, retornos do convênio, histórico).
 * Remessa do Sicoob (canal API, sem arquivo): liberar já envia ao banco; "Enviar agora" (1024.03) repete o que não foi,
 * "Consultar o banco" (1024.04) atualiza a situação e "Conferir" (1024.04) resolve o pagamento sem resposta do banco.
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela); a API confere de novo.
 */

const remessas = new Map();
export function lembrar(r) {
    if (r && r.id !== undefined) remessas.set(String(r.id), { ...(remessas.get(String(r.id)) || {}), ...r });
}
const daRemessa = (id) => remessas.get(String(id)) || { id };

const temHistorico = () => String($(".tela").data("historico")) === "1";

/** Itens do menu "Mais ações" conforme a situação da remessa. */
export function itensMenu(r) {
    lembrar(r);
    const acoes = [];
    const noBanco = ["L", "E", "R"].includes(r.situacao);
    if (r.situacao === "G") acoes.push(["liberar", "fa-unlock", r.canal_api ? "Liberar e enviar ao banco" : "Liberar o lote"]);
    if (noBanco && r.canal_api) {
        if (r.situacao !== "L") acoes.push(["consultar-banco", "fa-sync-alt", "Consultar o banco"]);
        acoes.push(["enviar", "fa-paper-plane", "Enviar agora o que falta"]);
    }
    if (noBanco && !r.canal_api) acoes.push(["arquivo", "fa-download", "Baixar o arquivo (.REM)"]);
    if (["G", "L"].includes(r.situacao)) acoes.push(["descartar", "fa-trash-alt", "Descartar a remessa"]);
    const consultas = [
        ["pagamentos", "fa-list", "Pagamentos da remessa"],
        ...(r.canal_api ? [] : [["retornos", "fa-file-import", "Retornos importados do convênio"]]),
        ["titulos", "fa-tasks", "Títulos a enviar deste convênio"],
    ];
    if (temHistorico()) consultas.push(["historico", "fa-history", "Histórico de alterações"]);
    const grupos = [["Consultar", consultas]];
    if (acoes.length) grupos.push(["Ações", acoes]);
    return montarItens(grupos, { atributo: "acao-remessa", codigo: r.id });
}

/** Botões principais do rodapé da prévia, conforme a situação (sem permissão: aviso no clique). */
export function botoesRodape(r) {
    const botao = (acao, classe, icone, texto) => {
        const aviso = avisoPermissao(acao);
        const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-remessa="${acao}" data-codigo="${escapar(r.id)}"`;
        return `<button type="button" class="btn ${classe}" ${atributos}><i class="fas ${icone} mr-1"></i>${texto}</button>`;
    };
    const lista = [];
    if (r.situacao === "G") lista.push(botao("liberar", "btn-primary", "fa-unlock", r.canal_api ? "Liberar e enviar" : "Liberar o lote"));
    if (r.canal_api && r.situacao === "L") lista.push(botao("enviar", "btn-primary", "fa-paper-plane", "Enviar agora"));
    if (r.canal_api && ["E", "R"].includes(r.situacao)) lista.push(botao("consultar-banco", "btn-primary", "fa-sync-alt", "Consultar o banco"));
    if (!r.canal_api && ["L", "E", "R"].includes(r.situacao)) lista.push(botao("arquivo", r.situacao === "L" ? "btn-primary" : "btn-light border", "fa-download", "Baixar arquivo"));
    if (["G", "L"].includes(r.situacao)) lista.push(botao("descartar", "btn-outline-danger", "fa-trash-alt", "Descartar"));
    return lista.join("");
}

async function liberar(r, aoAlterar) {
    const c = await Swal.fire({
        icon: "question", title: r.canal_api ? "Liberar e enviar ao banco?" : "Liberar o lote?",
        html: `<p class="mb-2">${escapar(r.nome_arquivo || `Remessa ${r.id}`)}${r.qtd ? ` · ${plural(r.qtd, "pagamento", "pagamentos")} · ${moeda(r.valor)}` : ""}</p>
            <p class="small text-muted mb-0">${r.canal_api
        ? "Os pagamentos vão ao Sicoob agora: boleto e TED ficam agendados no banco; PIX e transferência entre contas do Sicoob saem só no dia do pagamento. Depois, o responsável assina no aplicativo do Sicoob."
        : "Depois de liberado, o arquivo pode ser baixado e enviado ao banco."} Se algum título mudou depois de gerada a remessa, a liberação é recusada e a remessa deve ser descartada e gerada de novo.</p>`,
        showCancelButton: true, confirmButtonText: r.canal_api ? "Liberar e enviar" : "Liberar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    if (r.canal_api) return falarComBanco(r, "liberar", aoAlterar);
    const res = await api_requisicao("POST", `/pagamento_remessa/${encodeURIComponent(r.id)}/liberar`, {});
    if (!res.ok) return avisarErro(res, "Não foi possível liberar a remessa");
    lembrar(res.dados);
    if (aoAlterar) aoAlterar(r.id);
    const depois = await Swal.fire({
        icon: "success", title: "Lote liberado",
        text: "Baixe o arquivo e envie pelo Internet Banking do Sicredi (Pagamentos > Arquivos). A primeira baixa marca a remessa como enviada.",
        showCancelButton: true, confirmButtonText: "Baixar o arquivo agora", cancelButtonText: "Depois", confirmButtonColor: "#1e1d3f",
    });
    if (depois.isConfirmed) baixarArquivo(daRemessa(r.id), aoAlterar);
}

const CONVERSAS = {
    liberar: { espera: "Enviando ao Sicoob…", titulo: "Lote liberado", erro: "Não foi possível liberar a remessa", resposta: "envio" },
    enviar: { espera: "Enviando ao Sicoob…", titulo: "Envio ao banco", erro: "Não foi possível enviar ao banco", resposta: "envio" },
    consultar: { espera: "Consultando o Sicoob…", titulo: "Situação no banco", erro: "Não foi possível consultar o banco", resposta: "consulta" },
};
/** Canal API: libera, envia ou consulta (POST /pagamento_remessa/:id/<acao>) e mostra o que o banco respondeu. */
async function falarComBanco(r, acao, aoAlterar) {
    const c = CONVERSAS[acao];
    Swal.fire({ title: c.espera, allowOutsideClick: false, allowEscapeKey: false, showConfirmButton: false, didOpen: () => Swal.showLoading() });
    const res = await api_requisicao("POST", `/pagamento_remessa/${encodeURIComponent(r.id)}/${acao}`, {});
    if (!res.ok) {
        // A falha pode ter vindo depois de parte do envio: a tela mostra a situação atual
        if (aoAlterar) aoAlterar(r.id);
        return avisarErro(res, c.erro);
    }
    lembrar(res.dados);
    if (aoAlterar) aoAlterar(r.id);
    const { icone, html } = resultadoBanco(res.dados && res.dados[c.resposta], { consulta: acao === "consultar" });
    return Swal.fire({ icon: icone, title: c.titulo, html, confirmButtonColor: "#1e1d3f" });
}

/** Pagamento sem resposta do banco: o Financeiro olha o extrato e informa se saiu (dá baixa) ou não (libera novo envio). */
export async function conferirItem(itemId, descricao, aoAlterar) {
    const hoje = new Date().toLocaleDateString("sv-SE");
    const c = await Swal.fire({
        icon: "warning", title: "O pagamento saiu na conta?",
        html: `<p class="mb-2">${escapar(descricao || "")}</p>
            <p class="small text-muted">O banco não respondeu ao envio, e o Maestria ERP não envia de novo sozinho para não pagar duas vezes. Confira o extrato da conta no Sicoob antes de responder.</p>
            <label for="conferir_data" class="small mb-1">Se saiu, em que dia?</label>
            <input type="date" id="conferir_data" class="form-control" max="${hoje}" value="${hoje}">`,
        showCancelButton: true, showDenyButton: true, confirmButtonText: "Saiu: dar baixa", denyButtonText: "Não saiu", cancelButtonText: "Voltar",
        confirmButtonColor: "#1e1d3f", denyButtonColor: "#d33",
        preConfirm: () => {
            const data = document.getElementById("conferir_data").value;
            if (!data || data > hoje) { Swal.showValidationMessage("Informe o dia em que o pagamento saiu na conta (até hoje)."); return false; }
            return data;
        },
    });
    if (!c.isConfirmed && !c.isDenied) return;
    if (c.isDenied) {
        const certeza = await Swal.fire({
            icon: "warning", title: "Confirma que não saiu?",
            text: "O título volta a poder ser enviado. Se o pagamento tiver saído, o fornecedor receberá duas vezes. Antes de liberar, o Maestria ERP pergunta de novo ao banco quando a forma de pagamento permite.",
            showCancelButton: true, confirmButtonText: "Confirmo: não saiu", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
        });
        if (!certeza.isConfirmed) return;
    }
    const res = await api_requisicao("POST", `/pagamento_remessa/item/${encodeURIComponent(itemId)}/conferir`, c.isConfirmed ? { pago: "S", data: c.value } : { pago: "N" });
    if (aoAlterar) aoAlterar();
    if (!res.ok) return avisarErro(res, "Não foi possível gravar a conferência");
    toastr["success"](c.isConfirmed ? "Pagamento conferido: o título foi baixado." : "Conferido: o título voltou para \"Títulos a enviar\".");
}

/** Botão "Conferir" do pagamento sem resposta do banco (vazio nas demais situações). */
export function botaoConferir(itemId, andamento, descricao) {
    if (andamento !== "CONFERIR" || !itemId) return "";
    const aviso = avisoPermissao("conferir");
    const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-conferir-item="${escapar(itemId)}" data-descricao="${escapar(descricao)}"`;
    return `<button type="button" class="btn btn-sm btn-outline-danger mt-1" ${atributos}><i class="fas fa-search-dollar mr-1"></i>Conferir</button>`;
}
const descricaoItem = (i) => `Título ${i.codigo} · ${i.fornecedor_nome || i.favorecido || ""} · ${moeda(i.valor)}`;

export async function baixarArquivo(r, aoAlterar) {
    const res = await api_requisicao("GET", `/pagamento_remessa/${encodeURIComponent(r.id)}/arquivo?formato=json`);
    if (!res.ok || !res.dados) return avisarErro(res, "Não foi possível baixar o arquivo");
    baixarTexto(res.dados.nome, res.dados.conteudo);
    toastr["success"](r.situacao === "L" ? "Arquivo baixado: a remessa passou a \"Enviada ao banco\". Envie-o pelo Internet Banking." : "Arquivo baixado.");
    if (r.situacao === "L" && aoAlterar) aoAlterar(r.id);
}

async function descartar(r, aoAlterar) {
    const c = await Swal.fire({
        icon: "warning", title: "Descartar a remessa?",
        html: `<p class="mb-2">${escapar(r.nome_arquivo || `Remessa ${r.id}`)}</p>
            <p class="small text-muted">Os títulos voltam a "não enviado" e podem ir em outra remessa. ${r.canal_api ? "Só a remessa ainda não enviada ao banco pode ser descartada." : "Só a remessa mais recente do convênio, ainda não enviada ao banco, pode ser descartada (para a numeração dos arquivos não pular)."}</p>`,
        input: "textarea", inputLabel: "Motivo (opcional)", inputAttributes: { maxlength: 255 },
        showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("POST", `/pagamento_remessa/${encodeURIComponent(r.id)}/descartar`, { motivo: String(c.value || "").trim() });
    if (!res.ok) return avisarErro(res, "Não foi possível descartar a remessa");
    toastr["success"]("Remessa descartada. Os títulos voltaram a \"não enviado\".");
    if (aoAlterar) aoAlterar(r.id);
}

/** Cartão de um pagamento da remessa (prévia e janela). */
export function cartaoItem(i) {
    const mensagem = i.mensagem ? `<div class="small ${i.situacao === "ER" ? "text-danger" : "text-muted"}">${escapar(i.mensagem)}</div>` : "";
    const real = i.data_real ? `<div class="grid-subtitulo">pago em ${dataBr(i.data_real)}${i.valor_real ? ` · ${moeda(i.valor_real)}` : ""}</div>` : "";
    const aut = i.autenticacao ? `<div class="grid-subtitulo text-break">Autenticação: ${escapar(i.autenticacao)}</div>` : "";
    const avisoAbrir = avisoPermissao("abrir-pagamento");
    const link = avisoAbrir
        ? `<a href="#" data-sem-permissao="${escapar(avisoAbrir)}">Título ${escapar(i.codigo)}</a>`
        : `<a href="${base()}/financial/payments/view/${encodeURIComponent(i.codigo)}" target="_blank" rel="noopener">Título ${escapar(i.codigo)}</a>`;
    return `
        <div class="border rounded p-2 mb-2">
            <div class="d-flex justify-content-between" style="gap:.5rem">
                <div style="min-width:0"><div class="grid-titulo">${escapar(i.fornecedor_nome || i.favorecido || "")}</div>
                    <div class="grid-subtitulo">${link}${i.documento ? ` · doc. ${escapar(i.documento)}` : ""}${i.movimento === "C" ? " · cancelamento" : ""}</div></div>
                <div class="text-right text-nowrap"><strong class="grid-numero">${moeda(i.valor)}</strong><div class="grid-subtitulo">${dataBr(i.data_pagamento)}</div></div>
            </div>
            <div class="mt-1">${seloForma(i.forma, i.forma_nome)} ${seloItem(i.situacao, i.situacao_nome, i.andamento)}</div>
            ${mensagem}${real}${aut}${botaoConferir(i.id, i.andamento, descricaoItem(i))}
        </div>`;
}

async function janelaPagamentos(r) {
    const $m = janela("Pagamentos da remessa", escapar(`${r.nome_arquivo || `Remessa ${r.id}`}${r.conta_nome ? ` · ${r.conta_nome}` : ""}`), "modal-xl");
    let d;
    try { d = await consultar(`/pagamento_remessa/${encodeURIComponent(r.id)}`); } catch (e) { return falhou($m, e); }
    const avisoAbrir = avisoPermissao("abrir-pagamento");
    const linkTitulo = (i) => (avisoAbrir
        ? `<a href="#" data-sem-permissao="${escapar(avisoAbrir)}">${escapar(i.codigo)}</a>`
        : `<a href="${base()}/financial/payments/view/${encodeURIComponent(i.codigo)}" target="_blank" rel="noopener">${escapar(i.codigo)}</a>`);
    $m.find(".modal-body").html(`
        <div class="d-flex flex-wrap mb-3" style="gap:.5rem">${seloRemessa(d.situacao, d.situacao_nome)} ${seloTipo(d.tipo)}
            <span class="grid-subtitulo">${plural(d.qtd, "pagamento", "pagamentos")} · ${moeda(d.valor)} · gerada em ${dataHora(d.gerada_em)}</span></div>
        ${tabela([["Título"], ["Favorecido"], ["Forma"], ["Pagamento"], ["Valor", 1], ["Situação"], ["Mensagem do banco"]], d.itens.map((i) => `
            <tr><td class="text-nowrap">${linkTitulo(i)}<div class="grid-subtitulo">${escapar(i.documento || "")}</div></td>
                <td><div class="grid-titulo">${escapar(i.fornecedor_nome || i.favorecido || "")}</div>${i.favorecido && i.favorecido !== i.fornecedor_nome ? `<div class="grid-subtitulo">${escapar(i.favorecido)}</div>` : ""}</td>
                <td>${seloForma(i.forma, i.forma_nome)}${i.movimento === "C" ? '<div class="grid-subtitulo">cancelamento</div>' : ""}</td>
                <td class="text-nowrap">${dataBr(i.data_pagamento)}${i.data_real ? `<div class="grid-subtitulo">pago ${dataBr(i.data_real)}</div>` : ""}</td>
                <td class="text-right grid-numero text-nowrap">${moeda(i.valor)}</td>
                <td>${seloItem(i.situacao, i.situacao_nome, i.andamento)}${botaoConferir(i.id, i.andamento, descricaoItem(i))}</td>
                <td class="small">${escapar(i.mensagem || "")}${i.autenticacao ? `<div class="grid-subtitulo text-break">Aut.: ${escapar(i.autenticacao)}</div>` : ""}</td></tr>`), "A remessa não tem pagamentos.")}`);
}

const RESUMO_RETORNO = [["agendados", "agendados"], ["pagos", "pagos"], ["recusados", "recusados"], ["cancelados", "cancelados"], ["nao_encontrados", "não encontrados"], ["erros", "com erro"]];

async function janelaRetornos(r) {
    const $m = janela("Retornos importados", escapar(r.conta_nome || `Convênio ${r.convenio || r.convenio_id}`), "modal-lg");
    let d;
    try { d = await consultar(`/pagamento_remessa/retornos?convenio=${encodeURIComponent(r.convenio_id || "")}&limit=50`); } catch (e) { return falhou($m, e); }
    $m.find(".modal-body").html(tabela([["Importado em"], ["Arquivo"], ["Itens", 1], ["Resultado"]], d.map((x) => `
        <tr><td class="text-nowrap">${dataHora(x.importado_em)}<div class="grid-subtitulo">${escapar(x.importado_por_nome || "")}</div></td>
            <td>${escapar(x.nome_arquivo || `Retorno ${x.id}`)}<div class="grid-subtitulo">nº ${escapar(x.nsa)}${x.data_geracao ? ` · gerado pelo banco em ${dataBr(x.data_geracao)}` : ""}</div></td>
            <td class="text-right grid-numero">${escapar(x.qtd)}</td>
            <td class="small">${RESUMO_RETORNO.filter(([k]) => Number((x.resumo || {})[k])).map(([k, t]) => `${x.resumo[k]} ${t}`).join(" · ") || "—"}</td></tr>`), "Nenhum retorno importado para este convênio."));
}

function janelaHistorico(r) {
    const $m = janela("Histórico de alterações", escapar(r.nome_arquivo || `Remessa ${r.id}`), "modal-lg");
    $m.find(".modal-body").html(`
        <div id="historico_remessa" class="collapse">
            <p class="historico-status text-muted mb-0">Carregando...</p>
            <ul class="historico-lista"></ul>
            <div class="text-center"><button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button></div>
        </div>`);
    iniciarHistorico({ tabela: "pagamento_remessa", registroId: r.id, secao: "#historico_remessa" });
    $m.find("#historico_remessa").collapse("show");
}

let opcoes = {};

/** Executa uma ação da remessa (também usada pelo duplo clique/Enter da grid: "pagamentos"). */
export function acaoRemessa(acao, id) {
    const r = daRemessa(id);
    const { aoAlterar, verTitulos } = opcoes;
    switch (acao) {
        case "liberar": return liberar(r, aoAlterar);
        case "enviar": return falarComBanco(r, "enviar", aoAlterar);
        case "consultar-banco": return falarComBanco(r, "consultar", aoAlterar);
        case "arquivo": return baixarArquivo(r, aoAlterar);
        case "descartar": return descartar(r, aoAlterar);
        case "pagamentos": return janelaPagamentos(r);
        case "retornos": return janelaRetornos(r);
        case "titulos": return verTitulos ? verTitulos(r.convenio_id) : null;
        case "historico": return janelaHistorico(r);
        default: return null;
    }
}

/**
 * Liga as ações ([data-acao-remessa]) da grid e da prévia.
 * aoAlterar(id): depois de liberar, baixar (1ª vez) ou descartar; verTitulos(convenioId): troca para "Títulos a enviar".
 */
export function ligarAcoesRemessa({ aoAlterar, verTitulos }) {
    opcoes = { aoAlterar, verTitulos };
    $(document).on("click", "[data-acao-remessa]", function (e) {
        e.preventDefault();
        acaoRemessa($(this).data("acao-remessa"), $(this).data("codigo"));
    });
    $(document).on("click", "[data-conferir-item]", function (e) {
        e.preventDefault();
        // A janela dos pagamentos prende o foco (o campo de data não abriria por cima dela)
        const $modal = $(this).closest(".modal");
        const abrir = () => conferirItem(this.dataset.conferirItem, this.dataset.descricao, aoAlterar);
        if ($modal.length) $modal.one("hidden.bs.modal", abrir).modal("hide"); else abrir();
    });
}
