import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, cartao, tabela } from "../../../helpers/acoes_registro.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { imprimirVenda, imprimirRelatorio, relatorioPadrao, relatorioAmbiente } from "./imprimir_venda.js";
import { imprimirComModelo } from "../../../helpers/documentos.js";
import { abrirGeracaoEtiquetas } from "../../../helpers/etiquetas.js";
import { abrirAnexos } from "./anexos_venda.js";
import { abrirAtualizacaoValores } from "./atualizar_valores.js";
import { abrirAprovacaoContaCorrente } from "./conta_corrente_venda.js";
import { laudoTecnico, itensVenda } from "./laudo_vendas.js";
import { abrirLinkOnline, podeTerLink, podeCobrarPorLink, enviarEmailVenda } from "./link_online_venda.js";
import { abrirAssinatura, assinaturaAtiva, assinaturaLigada } from "../../../helpers/assinatura_eletronica.js";
import { abrirCotacaoVolumes } from "./cotacao_volumes.js";
import { informarEntrega, reabrirPedido, lotesSeries, gerarLoteMontagem } from "./entrega_venda.js";
import { datafreteAtiva } from "../../../helpers/datafrete.js";
import { abrirGerarLink, linkDePagamentoAtivo } from "../../../financial/payment_links/gerar.js";

// "Cotação de frete (volumes)" só aparece com a Datafrete ligada em alguma empresa (campos de integração só com ela ativa)
let datafreteLigada = false;
datafreteAtiva().then((s) => { datafreteLigada = !!(s && s.ativa); });

// "Link de pagamento" só com o MaestriaTech Pagamentos ligado e o tipo de recebimento do crédito de orçamento configurado em alguma empresa
let linkLigado = false;
linkDePagamentoAtivo().then((s) => { linkLigado = s.vendas.length > 0; });

// "Aprovação da conta corrente" (464.11) só com a conta corrente do vendedor ligada em alguma empresa liberada
let contaCorrenteLigada = false;
/** Regras de /pedidos_venda/parametros que mudam o menu (a tela chama ao recebê-las). */
export function definirRegrasMenu(regras) { contaCorrenteLigada = !!(regras && regras.conta_corrente_vendedor); }

/*
 * Menu "Mais ações" de Vendas > Orçamentos, Ordens de serviço e Pedidos (linha da grid e rodapé da prévia).
 * Primeiro as ações de situação que a listagem já tinha (data-acao, tratadas em listagem_vendas.js); depois as do menu
 * de contexto da consulta de orçamentos/pedidos do SAX desktop (data-acao-venda, tratadas aqui) pela API
 * /pedidos_venda/:id/... (produtos, serviços, laudo técnico, observações, histórico de status, duplicar, destacar, pronta-entrega,
 * aprovado pelo cliente, alterar vendedor, baixar, e-mail), com as permissões do desktop (ORCAMENTOS.pas): destacar 017.43/019.24,
 * pronta-entrega 017.19/019.13, aprovado pelo cliente 017.26, alterar vendedor 019.37 (também no orçamento).
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela).
 */

/** Item das ações de situação (data-acao): sem a permissão continua visível e o clique mostra o aviso. */
function itemAcao(acao, permissao, icone, texto, r, classe = "") {
    const aviso = avisoPermissao(permissao);
    const extra = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao="${acao}" data-codigo="${escapar(r.codigo)}"`;
    return `<a class="dropdown-item ${classe}" href="#" ${extra}><i class="fas ${icone} fa-fw mr-2"></i>${texto}</a>`;
}

function itensSituacao(r, tela) {
    const itens = [];
    const aberto = r.situacao === "EA";
    const aprovado = ["AI", "AP"].includes(r.situacao);
    // Faturar (019.16): pedido aprovado ou faturado em parte (contratos têm rotina própria)
    if (tela === "pedidos" && ["AI", "AP", "FP"].includes(r.situacao) && String(r.tipo) !== "4") {
        itens.push(itemAcao("faturar", "faturar", "fa-file-invoice", "Faturar", r, "text-primary font-weight-bold"));
    }
    if (aberto) {
        const aviso = avisoPermissao("alterar");
        itens.push(`<a class="dropdown-item" ${aviso ? `href="#" data-sem-permissao="${escapar(aviso)}"` : `href="${base()}/sales/details/${r.codigo}"`}><i class="fas fa-pen fa-fw mr-2"></i>Editar</a>`);
        // "Finalizar (converter em Pedido)" do desktop: as mesmas conferências do "Salvar e finalizar"
        itens.push(itemAcao("aprovar", "aprovar", "fa-check", "Finalizar (virar pedido)", r, "text-success"));
        itens.push(itemAcao("reprovar", "reprovar", "fa-times", "Reprovar", r, "text-danger"));
        // Solicitar / Cancelar solicitação de aprovação (017.81 / 017.82): orçamento ou OS em aberto (contrato tem aprovação própria)
        if (tela !== "pedidos" && String(r.tipo) !== "4") {
            itens.push(aguardandoAprovacao(r)
                ? itemAcao("cancelar_solicitacao", "cancelar-solicitacao", "fa-hourglass-end", "Cancelar solicitação de aprovação", r)
                : itemAcao("solicitar_aprovacao", "solicitar-aprovacao", "fa-hourglass-start", "Solicitar aprovação", r));
        }
    }
    if (aprovado) {
        // Pedido aprovado: editar só os dados gerais (019.05, aviso "alterar" da tela de pedidos)
        const avisoEditar = avisoPermissao("alterar");
        itens.push(`<a class="dropdown-item" ${avisoEditar ? `href="#" data-sem-permissao="${escapar(avisoEditar)}"` : `href="${base()}/sales/details/${r.codigo}"`}><i class="fas fa-pen fa-fw mr-2"></i>Editar dados gerais</a>`);
        itens.push(`<a class="dropdown-item" href="javascript:void(0);" ${avisoPermissao("separar")
            ? `data-sem-permissao="${escapar(avisoPermissao("separar"))}"`
            : `data-toggle="modal" data-target="#modalSepProdutos" data-id="${escapar(r.codigo)}"`}><i class="fas fa-boxes fa-fw mr-2"></i>Separar produtos</a>`);
        itens.push(itemAcao("estornar", "estornar", "fa-undo", "Estornar (voltar a orçamento)", r));
        itens.push(itemAcao("cancelar", "cancelar", "fa-ban", "Cancelar pedido", r, "text-danger"));
    }
    if (r.situacao !== "CA") itens.push(itemAcao("status", "status", "fa-tag", "Alterar status", r));
    return itens;
}

const marcado = (v) => String(v || "").toUpperCase() === "S";
// Aguardando aprovação: "aguardando_aprovacao" na linha da grid, "solicitacao_aprovacao" na prévia
const aguardandoAprovacao = (r) => marcado(r.aguardando_aprovacao) || !!r.solicitacao_aprovacao;
// Aprovado pelo cliente: "aprovado_cliente" na linha da grid, "aprovado_cliente_em" na prévia
const aprovadoPeloCliente = (r) => marcado(r.aprovado_cliente) || !!r.aprovado_cliente_em;

/** Grupos do menu do desktop que valem para o registro (baixar só em pedidos; aprovado pelo cliente só em aberto). */
function grupos(r, tela) {
    const pedido = tela === "pedidos";
    const acoes = [["duplicar", "fa-copy", String(r.tipo) === "3" ? "Duplicar OS" : "Duplicar"]];
    // Destacar e Pronta-entrega: nas duas fases (o desktop confere 017.43/017.19 no orçamento e 019.24/019.13 no pedido)
    acoes.push(marcado(r.destacar) ? ["destacar", "fa-star", "Retirar destaque", { permissao: "destacar" }] : ["destacar", "fa-star", "Destacar"]);
    acoes.push(marcado(r.pronta_entrega)
        ? ["pronta-entrega", "fa-shipping-fast", "Retirar pronta-entrega", { permissao: "pronta-entrega" }]
        : ["pronta-entrega", "fa-shipping-fast", "Marcar pronta-entrega"]);
    // Aprovado pelo cliente (017.26): orçamento/OS em aberto, que continua em aberto até o "Finalizar"
    if (!pedido && r.situacao === "EA" && String(r.tipo) !== "4") {
        acoes.push(aprovadoPeloCliente(r)
            ? ["retirar-aprovacao-cliente", "fa-user-times", "Retirar aprovação do cliente", { permissao: "aprovacao-cliente" }]
            : ["aprovacao-cliente", "fa-user-check", "Aprovado pelo cliente"]);
    }
    if (!["CA", "BM", "FI"].includes(r.situacao)) acoes.push(["vendedor", "fa-user-tie", "Alterar vendedor"]);
    // "Atualizar custos e valores" (017.70): orçamento/OS em aberto
    if (!pedido && r.situacao === "EA" && String(r.tipo) !== "4") acoes.push(["atualizar-valores", "fa-sync-alt", "Atualizar custos e valores"]);
    if (contaCorrenteLigada && ["EA", "AI", "AP", "FP"].includes(r.situacao) && String(r.tipo) !== "4") acoes.push(["conta-corrente", "fa-balance-scale", "Aprovação da conta corrente"]);
    if (pedido && ["AI", "AP", "FP"].includes(r.situacao)) acoes.push(["baixar", "fa-check-double", "Baixar pedido"]);
    // Entregue (019.17), Reabrir (019.14) e montagem dos itens do pedido (063.02): entrega_venda.js
    if (pedido && r.situacao !== "CA") acoes.push(["entrega", "fa-people-carry", "Informar entrega"]);
    if (pedido && ["FI", "FP", "BM"].includes(r.situacao) && String(r.tipo) !== "4") acoes.push(["reabrir", "fa-lock-open", "Reabrir pedido"]);
    if (pedido && ["AI", "AP", "FP"].includes(r.situacao)) acoes.push(["montagem", "fa-dolly-flatbed", "Gerar lote de montagem"]);
    // Cotação DataFrete do desktop (433.111): volumes e cotação pela Datafrete ou manual
    if (datafreteLigada) acoes.push(["cotacao-volumes", "fa-truck", "Cotação de frete (volumes)"]);
    return [
        ["Consultar", [
            // Janelas de itens do desktop: produtos em todas as telas; serviços na OS e no pedido
            ["produtos", "fa-box-open", String(r.tipo) === "3" && !pedido ? "Produtos da OS" : "Produtos"],
            ...(pedido || tela === "os" ? [["servicos", "fa-tools", String(r.tipo) === "3" && !pedido ? "Serviços da OS" : "Serviços"]] : []),
            // Laudo técnico (LaudoTecnico.pas): nas ordens de serviço e nos pedidos que vieram de OS
            ...(String(r.tipo) === "3" ? [["laudo", "fa-clipboard-check", "Laudo técnico e fotos"]] : []),
            ["lotes-series", "fa-barcode", "Lotes e séries"],
            ["observacoes", "fa-comment-dots", "Observações e históricos"],
            ["historico-status", "fa-history", "Histórico de status"],
            // Anexos (anexo_pedido do desktop): consultar é livre; incluir/remover pede 017.77 (em aberto) ou 019.38 (pedido)
            ["anexos", "fa-paperclip", "Anexos"],
            // Demonstrativo do desktop (ORCAMENTOS.pas, "Comissão Marketplace..."), permissão 696.01
            ...(tela !== "os" ? [["comissao-marketplace", "fa-store", "Comissão marketplace"]] : []),
        ]],
        ["Ações", acoes],
        // Impressões do menu de contexto do desktop: Relatório Padrão, Visualizar (HTML), sem valores, 80 colunas e Ambiente/Contato
        // (os fixos saem pelos relatórios da Impressão de pedidos em lote; permissão de imprimir, 017.09 / 019.08)
        ["Imprimir", [
            ["relatorio-padrao", "fa-file-pdf", "Relatório padrão (PDF)", { permissao: "imprimir" }],
            ["imprimir-modelo", "fa-file-alt", "Imprimir com modelo (PDF)"],
            ["imprimir", "fa-print", "Imprimir pelo modelo do SAX desktop / WhatsApp"],
            ["relatorio-sem-valores", "fa-eye-slash", "Relatório sem valores (PDF)", { permissao: "imprimir" }],
            ["relatorio-80-colunas", "fa-receipt", "Bobina 80 colunas (PDF)", { permissao: "imprimir" }],
            ["relatorio-ambiente", "fa-couch", "Por ambiente / contato (PDF)", { permissao: "imprimir" }],
            // "Relatório Ordem Serviço" do desktop: a lista das ordens do período, com agrupamento e totais (017.08)
            ...(tela === "os" ? [["relatorio-os", "fa-list-alt", "Relatório de ordens de serviço…"]] : []),
        ]],
        ["Enviar ao cliente", [
            ["email","fa-envelope", "Enviar por e-mail"],
            // Orçamento online para o cliente (orcamento/<código>, sem login): orçamento e pedido, não OS/contrato
            ...(tela !== "os" && podeTerLink(r) ? [["link-online", "fa-link", tela === "pedidos" ? "Link do pedido (ver online)" : "Link do orçamento (ver online)"]] : []),
            // Link de pagamento (ORC.pas, MaestriaTech Pagamentos / PIX Sicredi): orçamento, OS e pedido
            ...(linkLigado && podeCobrarPorLink(r) ? [["link-pagamento", "fa-hand-holding-usd", "Link de pagamento"]] : []),
            ["whatsapp", "fab fa-whatsapp", "Enviar por WhatsApp"],
            // Assinatura eletrônica (ORCAMENTOS.pas popAssinaturaEletronica): orçamento e pedido, só com a MaestriaTech Assinatura
            // ou a D4Sign ligada em alguma empresa liberada (017.86; a API confere a empresa do registro)
            ...(tela !== "os" && assinaturaLigada() && !["CA", "RE"].includes(r.situacao) ? [["assinatura", "fa-signature", "Assinatura eletrônica"]] : []),
        ]],
        // Planilha dos produtos e serviços do registro (botão Excel do desktop; 017.64 em orçamentos)
        ["Exportar", [
            ["exportar-itens-xlsx", "fa-file-excel", "Produtos em planilha (XLSX)", { permissao: "exportar-itens" }],
            ["exportar-itens-csv", "fa-file-csv", "Produtos em CSV", { permissao: "exportar-itens" }],
        ]],
        // Etiquetas (Parâmetros > Configurações de etiquetas): do pedido e das caixas da separação
        ["Etiquetas", [
            ...(tela === "os" ? [["etiquetas-os", "fa-tools", "Etiqueta da ordem de serviço"]] : []),
            ["etiquetas", "fa-tags", tela === "os" ? "Etiquetas com modelo de pedido" : "Imprimir etiquetas"],
            ["etiquetas-despacho", "fa-truck-loading", "Etiquetas de despacho"],
            ...(pedido ? [["etiquetas-caixas", "fa-box", "Etiquetas das caixas da separação"]] : []),
        ]],
    ];
}

/** HTML do menu completo (dentro de um .dropdown-menu). */
export function menuVenda(r, tela) {
    const situacao = itensSituacao(r, tela);
    const extras = montarItens(grupos(r, tela), { atributo: "acao-venda", codigo: r.codigo });
    return `${situacao.length ? `<h6 class="dropdown-header">Situação</h6>${situacao.join("")}<div class="dropdown-divider"></div>` : ""}${extras}`;
}

// Consulta (uma vez por página) se a assinatura eletrônica está ligada: o item aparece nos menus montados depois dela
assinaturaAtiva();

/* ---------- ações ---------- */

const hora = (h) => String(h || "").slice(0, 5);
const nomeDo = (tela, r) => (tela === "pedidos" ? "pedido" : String(r && r.tipo) === "3" ? "ordem de serviço" : "orçamento");

export async function observacoes(codigo, aoConcluir) {
    const $m = janela("Observações e históricos", `Registro ${escapar(codigo)}`, "modal-lg");
    let d;
    try { d = await consultar(`/pedidos_venda/${encodeURIComponent(codigo)}/observacoes`); } catch (r) { return falhou($m, r); }
    // Excluir (017.25 / 019.22): só as observações; sem a permissão o botão continua e o clique mostra o aviso
    const excluir = (o) => `<button type="button" class="btn btn-sm btn-link text-danger p-0 ml-2" title="Excluir esta observação"
        ${d.pode_excluir ? `data-excluir-obs="${escapar(o.codigo)}"` : `data-sem-permissao="${escapar(d.aviso_excluir)}"`}><i class="fas fa-trash-alt"></i><span class="sr-only">Excluir</span></button>`;
    const item = (o, comExcluir = false) => cartao(`<strong>${dataBr(o.data)} ${hora(o.hora)}</strong><span class="d-flex align-items-center"><small class="text-muted">${escapar(o.usuario || "")}</small>${comExcluir ? excluir(o) : ""}</span>`,
        `<div style="white-space:pre-line">${escapar(o.texto)}</div>`);
    const nova = d.pode_inserir
        ? `<form class="mb-3 obs-nova"><label for="obs_texto" class="font-weight-bold">Nova observação</label>
            <textarea id="obs_texto" class="form-control" rows="3" maxlength="600" placeholder="Escreva a observação (até 600 caracteres)"></textarea>
            <div class="d-flex justify-content-between align-items-center mt-1"><small class="text-muted obs-contador">0/600</small>
            <button type="submit" class="btn btn-primary btn-sm"><i class="fas fa-plus mr-1"></i>Incluir observação</button></div></form>`
        : `<p class="mb-3"><a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(d.aviso_inserir)}"><i class="fas fa-lock mr-1"></i>Incluir observação: sem permissão</a></p>`;
    $m.find(".modal-body").html(`
        ${nova}
        <h6 class="text-muted text-uppercase small">Observações (${d.observacoes.length})</h6>
        ${d.observacoes.map((o) => item(o, true)).join("") || '<p class="text-muted">Nenhuma observação.</p>'}
        <h6 class="text-muted text-uppercase small mt-3">Históricos (${d.historicos.length})</h6>
        ${d.historicos.map((h) => item(h)).join("") || '<p class="text-muted mb-0">Nenhum histórico.</p>'}`);
    $m.on("click", "[data-excluir-obs]", async function () {
        const obs = $(this).data("excluir-obs");
        const confirmar = await Swal.fire({
            icon: "warning", title: "Excluir observação", text: "Excluir esta observação? Ela sai do registro também no SAX desktop.",
            showCancelButton: true, confirmButtonText: "Excluir", confirmButtonColor: "#dc2626", cancelButtonText: "Voltar", focusCancel: true,
        });
        if (!confirmar.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/pedidos_venda/${encodeURIComponent(codigo)}/observacoes/${encodeURIComponent(obs)}`);
        if (!r.ok) return avisarErroApi(r, "Não foi possível excluir a observação");
        toastr["success"](r.mensagem || "Observação excluída.", "Sucesso");
        $m.modal("hide");
        aoConcluir();
        setTimeout(() => observacoes(codigo, aoConcluir), 400);
    });
    $m.on("input", "#obs_texto", function () { $m.find(".obs-contador").text(`${this.value.length}/600`); });
    $m.on("shown.bs.modal", () => $m.find("#obs_texto").trigger("focus"));
    $m.on("submit", ".obs-nova", async (e) => {
        e.preventDefault();
        const texto = String($m.find("#obs_texto").val() || "").trim();
        if (!texto) { $m.find("#obs_texto").trigger("focus"); return toastr["warning"]("Escreva a observação."); }
        const r = await api_requisicao("POST", `/pedidos_venda/${encodeURIComponent(codigo)}/observacoes`, { texto });
        if (!r.ok) return avisarErroApi(r, "Não foi possível incluir a observação");
        toastr["success"](r.mensagem || "Observação incluída.", "Sucesso");
        $m.modal("hide");
        aoConcluir();
        setTimeout(() => observacoes(codigo, aoConcluir), 400);
    });
}

function corStatus(bgr) {
    const n = parseInt(bgr, 10);
    if (!n && n !== 0) return "";
    const hex = (v) => v.toString(16).padStart(2, "0");
    return `#${hex(n & 0xff)}${hex((n >> 8) & 0xff)}${hex((n >> 16) & 0xff)}`;
}

export async function historicoStatus(codigo) {
    const $m = janela("Histórico de status", `Registro ${escapar(codigo)} · trocas de status, mais recentes primeiro`, "modal-lg");
    let d;
    try { d = await consultar(`/pedidos_venda/${encodeURIComponent(codigo)}/historico_status`); } catch (r) { return falhou($m, r); }
    const linhas = d.data.map((x) => {
        const cor = corStatus(x.status_cor);
        return `<tr><td class="text-nowrap">${dataBr(x.data)} ${hora(x.hora)}</td>
            <td>${x.status_nome ? `${cor ? `<i class="fas fa-circle mr-1" style="color:${cor}"></i>` : ""}${escapar(x.status_nome)}` : '<span class="text-muted">Sem status</span>'}</td>
            <td>${escapar(x.usuario || "")}${x.computador ? `<div class="grid-subtitulo">${escapar(x.computador)}</div>` : ""}</td></tr>`;
    });
    $m.find(".modal-body").html(tabela([["Data"], ["Status"], ["Usuário"]], linhas, "Nenhuma troca de status registrada."));
}

async function duplicar(codigo, tela, regras, r) {
    if (regras && regras.duplicar_desabilitado) {
        return Swal.fire({ icon: "info", title: "Duplicar desativado", text: "A duplicação está desativada nos parâmetros do sistema (Parâmetros do sistema > Vendas > \"Desabilitar duplicar orçamento\"). Peça a um supervisor para mudar o parâmetro, se precisar duplicar.", confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    }
    const confirmar = await Swal.fire({
        icon: "question", title: "Duplicar",
        html: `Criar um novo ${String(r && r.tipo) === "3" ? "ordem de serviço" : "orçamento"} em aberto com os mesmos dados, produtos, serviços e parcelas do registro <b>${escapar(codigo)}</b>?`,
        showCancelButton: true, confirmButtonText: "Duplicar", cancelButtonText: "Voltar",
    });
    if (!confirmar.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/pedidos_venda/${encodeURIComponent(codigo)}/duplicar`, {});
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível duplicar");
    const novo = resultado.dados && resultado.dados.codigo;
    const abrir = await Swal.fire({
        icon: "success", title: "Duplicado", text: resultado.mensagem,
        showCancelButton: true, confirmButtonText: "Abrir o novo", cancelButtonText: "Continuar aqui",
    });
    if (abrir.isConfirmed && novo) location.href = `${base()}/sales/details/${encodeURIComponent(novo)}`;
    return true;
}

function alterarVendedor(codigo, aoConcluir, tela, r) {
    const nome = nomeDo(tela, r);
    abrirBusca({
        titulo: `Novo vendedor d${nome.startsWith("ordem") ? "a" : "o"} ${nome} ${codigo}`,
        endpoint: "/colaborador/",
        params: { ativo: "S" },
        placeholder: "Nome, apelido ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (v) => ({ codigo: v.codigo, titulo: v.nome || v.apelido, subtitulo: v.apelido && v.apelido !== v.nome ? v.apelido : "" }),
        aoSelecionar: async (v) => {
            const confirmar = await Swal.fire({
                icon: "question", title: "Alterar vendedor",
                html: `Trocar o vendedor d${nome.startsWith("ordem") ? "a" : "o"} ${escapar(nome)} <b>${escapar(codigo)}</b> para <b>${escapar(v.codigo)} - ${escapar(v.nome || v.apelido)}</b>?<p class="small text-muted mt-2 mb-0">A troca vale também na lista de vendedores e nas comissões, onde estava o vendedor anterior.</p>`,
                showCancelButton: true, confirmButtonText: "Alterar", cancelButtonText: "Voltar",
            });
            if (!confirmar.isConfirmed) return;
            const r = await api_requisicao("PUT", `/pedidos_venda/${encodeURIComponent(codigo)}/vendedor`, { vendedor: v.codigo });
            if (!r.ok) return avisarErroApi(r, "Não foi possível alterar o vendedor");
            toastr["success"](r.mensagem || "Vendedor alterado.", "Sucesso");
            aoConcluir();
        },
    });
}

/** Destacar / Pronta-entrega (PUT /pedidos_venda/:id/destacar | pronta_entrega { campo: S|N }): inverte a marcação atual. */
async function marcar(codigo, campo, rota, r, aoConcluir) {
    let atual = r ? r[campo] : null;
    if (atual === null || atual === undefined) {
        try { atual = (await consultar(`/pedidos_venda/${encodeURIComponent(codigo)}/resumo`))[campo]; } catch (e) { return avisarErroApi(e, "Não foi possível abrir o registro"); }
    }
    const resultado = await api_requisicao("PUT", `/pedidos_venda/${encodeURIComponent(codigo)}/${rota}`, { [campo]: marcado(atual) ? "N" : "S" });
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível gravar");
    toastr["success"](resultado.mensagem || "Gravado.", "Sucesso");
    aoConcluir();
}

/** "Aprovado pelo cliente" / "Retirar aprovação" (017.26): o orçamento/OS continua em aberto. */
async function aprovacaoCliente(codigo, aprovar, tela, r, aoConcluir) {
    const nome = nomeDo(tela, r);
    const o = nome.startsWith("ordem") ? "a" : "o";
    const confirmar = await Swal.fire({
        icon: "question",
        title: aprovar ? "Aprovado pelo cliente" : "Retirar aprovação do cliente",
        html: aprovar
            ? `Marcar ${o} ${escapar(nome)} <b>${escapar(codigo)}</b> como aprovad${o} pelo cliente?<p class="small text-muted mt-2 mb-0">Continua em aberto (o desktop chama de "Aprovar"); para virar pedido, use "Finalizar (virar pedido)".</p>`
            : `Retirar a aprovação do cliente d${o} ${escapar(nome)} <b>${escapar(codigo)}</b>?`,
        showCancelButton: true, confirmButtonText: aprovar ? "Marcar como aprovado" : "Retirar aprovação", cancelButtonText: "Voltar",
    });
    if (!confirmar.isConfirmed) return;
    const resultado = await api_requisicao(aprovar ? "POST" : "DELETE", `/pedidos_venda/${encodeURIComponent(codigo)}/aprovacao_cliente`);
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível gravar");
    toastr["success"](resultado.mensagem || "Gravado.", "Sucesso");
    aoConcluir();
}

async function baixar(codigo, aoConcluir, r) {
    const separado = r && (r.separado || (r.separacao && r.separacao !== "N"));
    const confirmar = await Swal.fire({
        icon: "warning", title: "Baixar pedido",
        html: `Baixar manualmente o pedido <b>${escapar(codigo)}</b>? Ele sai de "A faturar" e não poderá mais ser faturado pelo Maestria ERP.${separado ? '<p class="mt-2 mb-0 text-danger small">Este pedido já teve produtos separados: a separação e os lotes/séries reservados serão liberados.</p>' : ""}`,
        showCancelButton: true, confirmButtonText: "Baixar", confirmButtonColor: "#d97706", cancelButtonText: "Voltar", focusCancel: true,
    });
    if (!confirmar.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/pedidos_venda/${encodeURIComponent(codigo)}/baixar`, {});
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível baixar o pedido");
    toastr["success"](resultado.mensagem || "Pedido baixado.", "Sucesso");
    aoConcluir();
}

export async function email(codigo, r = null) {
    let d = null;
    try { d = await consultar(`/pedidos_venda/${encodeURIComponent(codigo)}/resumo`); } catch (e) { return avisarErroApi(e, "Não foi possível abrir o registro"); }
    const comLink = podeTerLink(r || d) && String(d.tipo || (r && r.tipo) || "1") !== "3";
    const escolha = await Swal.fire({
        title: "Enviar por e-mail",
        html: `<div class="text-left">
            <label for="email_venda_para" class="mb-1">E-mail do cliente${d.cliente_nome ? ` (${escapar(d.cliente_nome)})` : ""}</label>
            <input type="text" id="email_venda_para" class="form-control" value="${escapar(d.cliente_email || "")}" placeholder="email@cliente.com.br" autocomplete="off">
            <div class="ajuda small text-muted mt-1">Mais de um e-mail: separe por vírgula (até 5).</div>
            ${comLink ? `<div class="custom-control custom-checkbox mt-3">
                <input type="checkbox" class="custom-control-input" id="email_venda_link" checked>
                <label class="custom-control-label" for="email_venda_link">Incluir o link para o cliente ver online</label>
            </div>` : ""}
            ${d.anexar_pdf_email ? '<div class="ajuda small text-muted mt-2">O PDF do modelo de documento vai anexo.</div>' : ""}
        </div>`,
        focusConfirm: false,
        didOpen: () => document.getElementById("email_venda_para").focus(),
        preConfirm: () => {
            const lista = String(document.getElementById("email_venda_para").value || "").split(/[,;\s]+/).filter(Boolean);
            if (!lista.length) return Swal.showValidationMessage("Informe o e-mail.");
            if (lista.length > 5) return Swal.showValidationMessage("Informe até 5 e-mails.");
            const invalido = lista.find((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
            if (invalido) return Swal.showValidationMessage(`E-mail inválido: ${invalido}`);
            const link = document.getElementById("email_venda_link");
            return { email: lista.join(", "), link: !!(link && link.checked) };
        },
        showCancelButton: true, confirmButtonText: "Enviar", confirmButtonColor: "#28a745", cancelButtonText: "Voltar",
    });
    if (!escolha.isConfirmed) return;
    const { email: destino, link } = escolha.value;
    // Com RELATORIO_ORCAMENTO_ANEXO_EMAIL da empresa o PDF do modelo de documento vai anexo (gerado no servidor do Maestria ERP);
    // com o link, o Maestria ERP monta o endereço do orçamento online e a API põe o botão "Ver online" no e-mail
    const resposta = d.anexar_pdf_email || link
        ? await enviarEmailVenda(codigo, { email: destino, link, pdf: !!d.anexar_pdf_email })
        : await api_requisicao("POST", `/pedidos_venda/${encodeURIComponent(codigo)}/email`, { email: destino });
    if (!resposta.ok) return avisarErroApi(resposta, "Não foi possível enviar o e-mail");
    const aviso = resposta.dados && resposta.dados.aviso;
    toastr[aviso ? "warning" : "success"](resposta.mensagem || "E-mail enviado.", aviso ? "E-mail enviado com aviso" : "Sucesso");
}

const ROTAS_TELA = { orcamentos: "general/quotes", os: "general/work_orders", pedidos: "general/sales" };

/** Planilha dos produtos e serviços de um registro (GET <rota>/exportar/itens/{xlsx|csv}?codigos=N&situacao=todas). */
export function exportarItensRegistro(codigo, tela, formato) {
    const rota = ROTAS_TELA[tela] || ROTAS_TELA.orcamentos;
    toastr["info"]("Gerando o arquivo. O download começa em instantes.");
    location.href = `${base()}/${rota}/exportar/itens/${formato}?${new URLSearchParams({ codigos: String(codigo), situacao: "todas" })}`;
}

async function whatsapp(codigo, tela) {
    let d = null;
    try { d = await consultar(`/pedidos_venda/${encodeURIComponent(codigo)}/resumo`); } catch (r) { return avisarErroApi(r, "Não foi possível abrir o registro"); }
    const numero = [d.cliente_celular, d.cliente_telefone].map((t) => String(t || "").replace(/\D/g, "")).find((t) => t.length === 11 && !/^0+$/.test(t.slice(2)));
    const nome = String(d.contato || "").trim() || String(d.cliente_apelido || d.cliente_nome || "").trim();
    const tipo = nomeDo(tela, d);
    const texto = [
        `Olá${nome ? `, ${nome}` : ""}!`,
        `Segue o resumo do ${tipo} nº ${d.codigo}${d.empresa ? ` da ${String(d.empresa).trim()}` : ""}:`,
        ...d.itens.slice(0, 5).map((i) => `• ${String(i.descricao || "").trim()} — ${Number(i.quantidade).toLocaleString("pt-BR")} ${String(i.unidade || "").trim()} — ${moeda(i.total)}`),
        ...d.servicos.slice(0, 3).map((s) => `• ${String(s.descricao || "").trim()} — ${moeda(s.total)}`),
        `Total: ${moeda(d.valores.total)}`,
        d.situacao === "EA" && d.data_validade ? `Válido até ${dataBr(d.data_validade)}.` : "",
        d.previsao_entrega ? `Previsão de entrega: ${dataBr(d.previsao_entrega)}.` : "",
        "Qualquer dúvida, estou à disposição.",
    ].filter(Boolean).join("\n");
    if (!numero) {
        // Sem celular no cadastro: abre o WhatsApp para escolher o contato, com o texto pronto
        toastr["info"]("O cliente não tem celular válido no cadastro: escolha o contato no WhatsApp.");
    }
    window.open(`https://wa.me/${numero ? `55${numero}` : ""}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
}

/* ---------- Comissão marketplace (GET /pedidos_venda/:id/comissao_marketplace) ---------- */

const pct = (v) => (v === null || v === undefined ? "—" : `${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);
const CORES_ORIGEM = { regra: "badge-secondary", planilha_desktop: "badge-info", manual: "badge-warning", planilha_web: "badge-primary", pedido: "badge-light border", calculo: "badge-light border" };

function valorDc(v, conta = true) {
    const classe = !conta ? "text-muted" : v < 0 ? "text-danger" : "text-success";
    const texto = `${v < 0 ? "− " : v > 0 ? "+ " : ""}${moeda(Math.abs(v))}`;
    return `<span class="${classe} text-nowrap"${conta ? "" : ' style="text-decoration:line-through" title="Não somado"'}>${texto}</span>`;
}

function linhaDemonstrativo(l) {
    const origem = `<span class="badge ${CORES_ORIGEM[l.origem] || "badge-light"} font-weight-normal">${escapar(l.origem_rotulo)}</span>`;
    return `<tr><td><div class="grid-titulo">${escapar(l.descricao)}</div><div class="grid-subtitulo">${origem}${l.observacao ? ` ${escapar(l.observacao)}` : ""}</div></td>
        <td class="text-right grid-numero">${valorDc(l.valor, l.conta)}</td></tr>`;
}

function kpiComissao(nome, valor, extra = "") {
    return `<div class="kpi"><div class="kpi-titulo">${nome}</div><div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}</div>`;
}

export async function comissaoMarketplace(codigo) {
    const $m = janela("Comissão marketplace", `Pedido ${escapar(codigo)}`, "modal-lg");
    let d;
    try { d = await consultar(`/pedidos_venda/${encodeURIComponent(codigo)}/comissao_marketplace`); } catch (r) { return falhou($m, r); }
    const p = d.pedido;
    const subtitulo = [`Pedido ${p.codigo}`, p.marketplace ? (p.intermediador || "Marketplace sem intermediador") : "Venda sem marketplace",
        p.id_interna ? `Id. interna ${p.id_interna}` : "", p.pedido_externo ? `Pedido no canal ${p.pedido_externo}` : "", p.cliente].filter(Boolean);
    $m.find(".grid-subtitulo").first().text(subtitulo.join(" · "));
    if (d.sem_dados) {
        $m.find(".modal-body").html(`<div class="alert alert-info mb-0"><i class="fas fa-info-circle mr-2"></i>${escapar(d.mensagem)}</div>`);
        return;
    }
    const r = d.resumo;
    const corResultado = r.resultado < 0 ? "text-danger" : "text-success";
    const detalhes = d.detalhes.map(linhaDemonstrativo);
    const frete = d.frete ? `
        <h6 class="text-muted text-uppercase small mt-3">Frete</h6>
        <table class="table grid-padrao mb-0"><tbody>
            <tr><td>Frete real (informado pelo canal)</td><td class="text-right grid-numero">${moeda(d.frete.real)}</td></tr>
            <tr><td>Cobrado pelo canal</td><td class="text-right grid-numero">${moeda(d.frete.canal)}</td></tr>
            <tr><td>Empresa${d.frete.empresa_dc === "C" ? " (a pagar)" : " (sobra)"}</td><td class="text-right grid-numero">${moeda(d.frete.empresa)}</td></tr>
        </tbody></table>` : "";
    const fontes = Object.entries({ regra: "regra", planilha_desktop: "planilha do desktop", manual: "lançamento manual", planilha_web: "planilha importada na web" })
        .filter(([k]) => d.fontes[k]).map(([, t]) => t);
    $m.find(".modal-body").html(`
        ${d.mensagem ? `<div class="alert alert-warning"><i class="fas fa-exclamation-triangle mr-2"></i>${escapar(d.mensagem)}</div>` : ""}
        <div class="kpis mb-3">
            ${kpiComissao("Valor de venda", moeda(r.venda), r.frete_cliente ? `+ frete ${moeda(r.frete_cliente)}` : "")}
            ${kpiComissao("Comissões e tarifas", moeda(r.comissoes), r.outros ? `outros ${moeda(r.outros)}` : "")}
            ${kpiComissao("Frete do marketplace", moeda(r.frete), d.frete ? "cobrado pelo canal e a pagar" : "")}
            ${kpiComissao("Custo médio", moeda(r.custo), `${p.itens} item(ns)`)}
            ${kpiComissao("Resultado", `<span class="${corResultado}">${moeda(r.resultado)}</span>`, `margem ${pct(r.margem)}`)}
        </div>
        <h6 class="text-muted text-uppercase small">Pedido (crédito)</h6>
        <table class="table grid-padrao mb-3"><tbody>
            ${d.quadro_pedido.map(linhaDemonstrativo).join("") || '<tr><td class="text-muted">Pedido sem valor de produtos.</td><td></td></tr>'}
            <tr><td class="font-weight-bold">Total do pedido</td><td class="text-right grid-numero font-weight-bold">${moeda(d.total_pedido)}</td></tr>
        </tbody></table>
        <h6 class="text-muted text-uppercase small">Comissões e detalhes</h6>
        <table class="table grid-padrao mb-0"><tbody>
            ${detalhes.join("")}
            <tr><td class="font-weight-bold">Total dos detalhes</td><td class="text-right grid-numero font-weight-bold">${valorDc(d.total_detalhes)}</td></tr>
        </tbody></table>
        ${frete}
        <div class="d-flex flex-wrap justify-content-between align-items-center mt-3 p-2 rounded" style="background:var(--tn-claro, #f1f4f8);gap:.5rem">
            <strong>Resultado do pedido</strong>
            <span class="${corResultado} font-weight-bold">${moeda(r.resultado)} · margem ${pct(r.margem)}</span>
        </div>
        <p class="small text-muted mt-2 mb-0">Fontes: ${fontes.length ? fontes.join(", ") : "nenhuma comissão lançada"}.
        Quando a mesma comissão vem da planilha e da regra, vale a planilha (valor real cobrado) e a regra aparece como previsto.
        ${r.recebido_marketplace !== null ? `Líquido recebido do marketplace: ${moeda(r.recebido_marketplace)}.` : ""}
        Custo = quantidade × custo médio de cada item; margem = resultado ÷ valor de venda.</p>`);
    const aviso = avisoPermissao("comissao-marketplace-pdf");
    $m.find(".modal-footer").prepend(`<a class="btn btn-outline-secondary mr-auto" ${aviso ? `href="#" data-sem-permissao="${escapar(aviso)}"`
        : `href="${base()}/general/sales/comissao_marketplace/pdf/${encodeURIComponent(p.codigo)}" target="_blank" rel="noopener"`}><i class="fas fa-file-pdf mr-1"></i>Imprimir (PDF)</a>`);
}

/**
 * Liga os itens "data-acao-venda" (grid e prévia). registro(codigo) devolve os dados conhecidos da linha;
 * aoConcluir() recarrega a grid e a prévia.
 */
export function ligarAcoesVenda({ tela, regras, registro, aoConcluir }) {
    $(document).on("click", "[data-acao-venda]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-venda");
        const codigo = $(this).data("codigo");
        const r = registro(codigo);
        switch (acao) {
            case "produtos": itensVenda(codigo, "produtos"); break;
            case "servicos": itensVenda(codigo, "servicos"); break;
            case "laudo": laudoTecnico(codigo, aoConcluir); break;
            case "observacoes": observacoes(codigo, aoConcluir); break;
            case "anexos": abrirAnexos(codigo, aoConcluir); break;
            case "atualizar-valores": abrirAtualizacaoValores([codigo], aoConcluir); break;
            case "conta-corrente": abrirAprovacaoContaCorrente(codigo, aoConcluir); break;
            case "exportar-itens-xlsx": exportarItensRegistro(codigo, tela, "xlsx"); break;
            case "exportar-itens-csv": exportarItensRegistro(codigo, tela, "csv"); break;
            case "historico-status": historicoStatus(codigo); break;
            case "comissao-marketplace": comissaoMarketplace(codigo); break;
            case "duplicar": duplicar(codigo, tela, regras(), r).then((feito) => { if (feito) aoConcluir(); }); break;
            case "vendedor": alterarVendedor(codigo, aoConcluir, tela, r); break;
            case "destacar": marcar(codigo, "destacar", "destacar", r, aoConcluir); break;
            case "pronta-entrega": marcar(codigo, "pronta_entrega", "pronta_entrega", r, aoConcluir); break;
            case "aprovacao-cliente": aprovacaoCliente(codigo, true, tela, r, aoConcluir); break;
            case "retirar-aprovacao-cliente": aprovacaoCliente(codigo, false, tela, r, aoConcluir); break;
            case "baixar": baixar(codigo, aoConcluir, r); break;
            case "entrega": informarEntrega(codigo, aoConcluir); break;
            case "reabrir": reabrirPedido(codigo, aoConcluir); break;
            case "lotes-series": lotesSeries(codigo); break;
            case "montagem": gerarLoteMontagem(codigo); break;
            case "cotacao-volumes": abrirCotacaoVolumes(codigo, { aoGravar: () => aoConcluir() }); break;
            // Modelos de documentos do Maestria ERP (Parâmetros > Modelos de documentos); o do desktop continua ao lado
            case "imprimir-modelo": imprimirComModelo(codigo); break;
            case "assinatura": abrirAssinatura({ codigo, aoConcluir }); break;
            case "imprimir": imprimirVenda(codigo); break;
            case "relatorio-padrao": relatorioPadrao(codigo); break;
            case "relatorio-sem-valores": imprimirRelatorio(codigo, { modelo: "completo", valores: false }); break;
            case "relatorio-80-colunas": imprimirRelatorio(codigo, { modelo: "simplificado" }); break;
            case "relatorio-ambiente": relatorioAmbiente(codigo); break;
            case "relatorio-os": location.href = `${base()}/general/work_orders/relatorio`; break;
            case "email": email(codigo, r); break;
            case "link-online": abrirLinkOnline(codigo, tela, aoConcluir); break;
            case "link-pagamento": abrirGerarLink({ origem: "ORCAMENTO", codigo, subtitulo: `${String(r && r.tipo) === "3" ? "OS" : tela === "pedidos" ? "Pedido" : "Orçamento"} ${escapar(codigo)}`, aoAlterar: aoConcluir }); break;
            case "whatsapp": whatsapp(codigo, tela); break;
            case "etiquetas": abrirGeracaoEtiquetas({ origem: "PEDIDO", ids: [codigo] }); break;
            case "etiquetas-os": abrirGeracaoEtiquetas({ origem: "ORDEM_SERVICO", ids: [codigo] }); break;
            case "etiquetas-despacho": abrirGeracaoEtiquetas({ origem: "PEDIDO", ids: [codigo], titulo: "Etiquetas de despacho", chaveSistema: "DESPACHO_ITEM_100X50" }); break;
            case "etiquetas-caixas": abrirGeracaoEtiquetas({ origem: "CAIXA", ids: [codigo], titulo: "Etiquetas das caixas da separação" }); break;
            default: break;
        }
    });
}
