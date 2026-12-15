import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, base, dataBr, moeda, janela } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../../helpers/buscas/financeiro.js";
import { avisarRecusa } from "./acoes.js";
import "./comum.js"; // clique no comprovante (data-anexo-abrir) abre o arquivo com o token

/*
 * Despesas do retrabalho (frete, viagem, diárias...): lançadas sem financeiro, com o comprovante (foto ou PDF) opcional;
 * a foto é lida na API e só SUGERE fornecedor, documento, data e valor nos campos vazios (o usuário confere). Aprovar
 * gera o título a pagar (um por despesa) e pede o que faltar: fornecedor, vencimento, plano financeiro e centro de custo.
 *   iniciarDespesas({ retrabalho, aoMudar })  seção "Despesas" do cadastro (#secao_despesas)
 *   abrirLancamento({ retrabalho, despesa, aoGravar })  modal de lançar/alterar
 *   abrirFilaDespesas({ aoMudar })  janela "Despesas a aprovar" da listagem (GET /retrabalho/despesas)
 * Permissões: data-aviso-despesas (1048.10, lançar/alterar/excluir) e data-aviso-aprovar_despesas (1048.11) na .tela;
 * sem elas os botões aparecem e o clique mostra o aviso; a API confere de novo.
 */

const MAX_ARQUIVO = 5 * 1024 * 1024;
const SITUACOES = { P: "Aguardando aprovação", A: "Aprovada", R: "Recusada" };
const CLASSES = { P: "warning", A: "success", R: "danger" };
const TITULO_SITUACAO = { aberto: ["em aberto", "info"], pago: ["pago", "success"], parcial: ["pago em parte", "primary"], excluido: ["excluído do Contas a pagar", "secondary"] };
const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

const CSS = `
    .dp-totais { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin-bottom: .75rem; }
    .dp-totais div { min-width: 0; }
    .dp-totais span { display: block; font-size: .75rem; color: #6b7280; }
    .dp-totais b { font-variant-numeric: tabular-nums; }
    .dp-barra { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-bottom: .75rem; }
    .dp-lista { display: grid; gap: .5rem; }
    .dp-cartao { display: flex; gap: .6rem; border: 1px solid #e2e7ee; border-radius: 10px; padding: .6rem .75rem; background: #fff; min-width: 0; }
    .dp-cartao.dp-recusada { background: #fbfbfc; }
    .dp-cartao .dp-marcar { padding-top: .15rem; }
    .dp-cartao .dp-corpo { flex: 1 1 auto; min-width: 0; }
    .dp-topo { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .25rem .75rem; }
    .dp-topo .grid-titulo { overflow-wrap: anywhere; }
    .dp-valor { font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .dp-detalhes { display: flex; flex-wrap: wrap; gap: .15rem 1rem; font-size: .82rem; color: #4b5563; margin-top: .2rem; }
    .dp-detalhes span { overflow-wrap: anywhere; }
    .dp-acoes { display: flex; flex-wrap: wrap; gap: .35rem; margin-top: .45rem; }
    .dp-sugestao { font-size: .75rem; color: #0f766e; margin-top: .2rem; }
    .dp-sugestao.dp-provavel { color: #b45309; }
    .dp-sugerido { border-color: #14b8a6 !important; }
    @media (max-width: 575.98px) { .dp-acoes .btn { flex: 1 1 auto; } .dp-barra .btn { flex: 1 1 auto; } }
    body.tela-nova .swal2-container { z-index: 2100; }`;

function estilos() {
    if (document.getElementById("rt-css-despesas")) return;
    $("head").append(`<style id="rt-css-despesas">${CSS}</style>`);
}

/* ------------------------------------------------------------------ peças comuns */

/** Aviso de permissão (vazio quando permitido) e o atributo para o botão sem a permissão. */
const atributoPermissao = (acao) => { const a = avisoPermissao(acao); return a ? `data-sem-permissao="${escapar(a)}"` : ""; };
function negado(acao) {
    const aviso = avisoPermissao(acao);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return true;
}

/** "1.500,50", "1500,5" ou "1500.50" -> 1500.5; vazio -> null; texto inválido -> NaN. */
function lerValor(texto) {
    const t = String(texto ?? "").trim().replace(/\s|R\$/g, "");
    if (!t) return null;
    const n = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
    return /^\d+(\.\d+)?$/.test(n) ? Math.round(parseFloat(n) * 100) / 100 : NaN;
}
const formatarValor = (v) => (Number(v) ? Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");

function lerDataUrl(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result));
        leitor.onerror = () => reject(leitor.error);
        leitor.readAsDataURL(arquivo);
    });
}

/** Mostra o modal por cima de outro já aberto (z-index), solta o foco do Bootstrap (campos do SweetAlert) e remove ao fechar. */
function mostrarModal($m, foco) {
    $m.on("show.bs.modal", () => {
        const abertos = $(".modal.show").not($m).length;
        $m.css("z-index", abertos ? 1060 + abertos * 10 : "");
        if (abertos) setTimeout(() => $(".modal-backdrop").last().css("z-index", 1055 + abertos * 10));
    });
    $m.on("shown.bs.modal", () => { $(document).off("focusin.bs.modal"); if (foco) $m.find(foco).trigger("focus"); });
    $m.on("hidden.bs.modal", () => { $m.remove(); if ($(".modal.show").length) $("body").addClass("modal-open"); });
    $m.modal({ backdrop: "static", show: true });
}

export const seloDespesa = (d) => `<span class="badge badge-${CLASSES[d.situacao] || "secondary"}">${escapar(d.situacao_nome || SITUACOES[d.situacao] || d.situacao)}</span>`;
const nomeFornecedorDespesa = (d) => (d.fornecedor ? String(d.fornecedor_nome || d.fornecedor_razao || `Fornecedor ${d.fornecedor}`).trim() : "");
const textoFornecedorDespesa = (d) => (d.fornecedor ? `${d.fornecedor} - ${nomeFornecedorDespesa(d)}` : "");

function seloTitulo(d) {
    if (!d.titulo) return "";
    const [texto, cor] = TITULO_SITUACAO[d.titulo_situacao] || ["", "secondary"];
    return `<span><i class="fas fa-file-invoice-dollar fa-fw text-muted"></i> <a href="${base()}/financial/payments/view/${encodeURIComponent(d.titulo)}" target="_blank" rel="noopener" title="Abrir o título no Contas a pagar">Título ${escapar(d.titulo)}</a>${texto ? ` <span class="badge badge-${cor}">${escapar(texto)}</span>` : ""}</span>`;
}

/** Cartão de uma despesa. `comRetrabalho` mostra o retrabalho (fila); `marcar` mostra a caixa de seleção. */
function cartaoDespesa(d, { comRetrabalho = false, marcar = true } = {}) {
    const fornecedor = nomeFornecedorDespesa(d);
    const comprovante = d.comprovante_id
        ? `<a href="#" class="btn btn-sm btn-light border" data-anexo-abrir="${escapar(d.comprovante_id)}" title="Abrir o comprovante ${escapar(d.comprovante_nome || "")}"><i class="fas ${d.comprovante_imagem ? "fa-image" : /pdf/.test(d.comprovante_tipo || "") ? "fa-file-pdf text-danger" : "fa-paperclip"} mr-1"></i>Comprovante</a>` : "";
    const pendente = d.situacao === "P";
    const acoes = [
        comprovante,
        pendente ? `<button type="button" class="btn btn-sm btn-light border" data-despesa-acao="editar" data-id="${d.id}" ${atributoPermissao("despesas")}><i class="fas fa-pen mr-1"></i>Alterar</button>` : "",
        pendente ? `<button type="button" class="btn btn-sm btn-outline-success" data-despesa-acao="aprovar" data-id="${d.id}" ${atributoPermissao("aprovar_despesas")}><i class="fas fa-check mr-1"></i>Aprovar e gerar financeiro</button>` : "",
        pendente ? `<button type="button" class="btn btn-sm btn-outline-secondary" data-despesa-acao="recusar" data-id="${d.id}" ${atributoPermissao("aprovar_despesas")}><i class="fas fa-ban mr-1"></i>Recusar</button>` : "",
        d.situacao !== "A" ? `<button type="button" class="btn btn-sm btn-outline-danger" data-despesa-acao="excluir" data-id="${d.id}" ${atributoPermissao("despesas")}><i class="fas fa-trash-alt mr-1"></i>Excluir</button>` : "",
    ].filter(Boolean).join("");
    const detalhes = [
        comRetrabalho ? `<span><i class="fas fa-tools fa-fw text-muted"></i> <a href="${base()}/ppcp/reworks/view/${encodeURIComponent(d.retrabalho)}#despesas" target="_blank" rel="noopener">Retrabalho ${escapar(d.retrabalho)}</a>${d.retrabalho_descricao ? ` · ${escapar(String(d.retrabalho_descricao).slice(0, 80))}` : ""}</span>` : "",
        fornecedor ? `<span><i class="fas fa-truck fa-fw text-muted"></i> ${escapar(fornecedor)}</span>` : '<span class="text-muted"><i class="fas fa-truck fa-fw"></i> Sem fornecedor</span>',
        d.documento ? `<span><i class="fas fa-receipt fa-fw text-muted"></i> Doc. ${escapar(d.documento)}</span>` : "",
        d.vencimento ? `<span><i class="far fa-calendar-alt fa-fw text-muted"></i> Vence ${dataBr(d.vencimento)}</span>` : "",
        d.plano ? `<span title="Plano financeiro"><i class="fas fa-sitemap fa-fw text-muted"></i> ${escapar(d.plano_nome || d.plano)}</span>` : "",
        d.centro ? `<span title="Centro de custo"><i class="fas fa-bullseye fa-fw text-muted"></i> ${escapar(d.centro_nome || d.centro)}</span>` : "",
        seloTitulo(d),
    ].filter(Boolean).join("");
    const rodape = [
        d.situacao === "R" && d.motivo_recusa ? `<div class="small text-danger mt-1"><i class="fas fa-ban mr-1"></i>Motivo da recusa: ${escapar(d.motivo_recusa)}</div>` : "",
        `<div class="grid-subtitulo mt-1">${escapar(d.origem_nome || "")}${d.criado_por_nome ? ` · lançada por ${escapar(d.criado_por_nome)} em ${dataBr(d.criado_em)}` : ""}${d.aprovado_por_nome ? ` · ${d.situacao === "R" ? "recusada" : "aprovada"} por ${escapar(d.aprovado_por_nome)} em ${dataBr(d.aprovado_em)}` : ""}</div>`,
    ].join("");
    return `<div class="dp-cartao${d.situacao === "R" ? " dp-recusada" : ""}" data-despesa="${d.id}">
        ${marcar ? `<div class="dp-marcar">${d.situacao !== "A" ? `<input type="checkbox" class="dp-check" value="${d.id}" aria-label="Marcar a despesa ${escapar(d.descricao)}">` : '<i class="fas fa-lock text-muted" title="Aprovada: não pode ser alterada nem excluída"></i>'}</div>` : ""}
        <div class="dp-corpo">
            <div class="dp-topo">
                <div><span class="grid-titulo">${escapar(d.descricao)}</span> <span class="grid-subtitulo">${dataBr(d.data)}</span> ${seloDespesa(d)}</div>
                <div class="dp-valor">${moeda(d.valor)}</div>
            </div>
            <div class="dp-detalhes">${detalhes}</div>
            ${rodape}
            ${acoes ? `<div class="dp-acoes">${acoes}</div>` : ""}
        </div>
    </div>`;
}

/* ------------------------------------------------------------------ excluir, recusar e aprovar */

/** Exclui (tudo ou nada). Devolve true quando excluiu. */
export async function excluirDespesas(lista) {
    if (negado("despesas") || !lista.length) return false;
    const ok = await Swal.fire({
        icon: "warning", title: lista.length === 1 ? "Excluir a despesa?" : `Excluir ${lista.length} despesas?`,
        html: lista.length === 1 ? `A despesa <b>${escapar(lista[0].descricao)}</b> (${moeda(lista[0].valor)}) e o comprovante dela saem do retrabalho.`
            : `As despesas marcadas (${moeda(lista.reduce((s, d) => s + Number(d.valor || 0), 0))}) e os comprovantes saem. Se alguma não puder ser excluída, nenhuma é.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/retrabalho/despesas?ids=${lista.map((d) => d.id).join(",")}`);
    if (!r.ok) { avisarRecusa(r, "Nenhuma despesa foi excluída"); return false; }
    toastr["success"](r.dados.message);
    return true;
}

/** Recusa com o motivo (obrigatório). Devolve true quando recusou. */
export async function recusarDespesas(lista) {
    if (negado("aprovar_despesas")) return false;
    const pendentes = lista.filter((d) => d.situacao === "P");
    if (!pendentes.length) { toastr["info"]("Só despesas aguardando aprovação podem ser recusadas."); return false; }
    const ok = await Swal.fire({
        icon: "question", title: pendentes.length === 1 ? "Recusar a despesa" : `Recusar ${pendentes.length} despesas`,
        html: `<p class="mb-2">${pendentes.length === 1 ? `<b>${escapar(pendentes[0].descricao)}</b> (${moeda(pendentes[0].valor)})` : `Total de ${moeda(pendentes.reduce((s, d) => s + Number(d.valor || 0), 0))}`} sai do custo do retrabalho e não gera financeiro.</p>`,
        input: "textarea", inputLabel: "Motivo da recusa", inputPlaceholder: "Ex.: sem comprovante válido, gasto não autorizado",
        inputAttributes: { maxlength: 255 },
        showCancelButton: true, confirmButtonText: "Recusar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        inputValidator: (v) => (String(v || "").trim() ? undefined : "Informe o motivo da recusa."),
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", "/retrabalho/despesas/recusar", { ids: pendentes.map((d) => d.id), motivo: String(ok.value).trim() });
    if (!r.ok) { avisarRecusa(r, "Não foi possível recusar"); return false; }
    toastr["success"](r.dados.message);
    return true;
}

/** Campo de busca (texto só leitura + lupa) usado no lançamento e na aprovação. */
const campoBusca = (id, rotulo, { obrigatorio = false, placeholder = "", ajuda = "" } = {}) => `
    <div class="form-group">
        <label for="${id}_texto"${obrigatorio ? ' class="obrigatorio"' : ""}>${rotulo}</label>
        <div class="input-group">
            <input type="hidden" id="${id}">
            <input type="text" id="${id}_texto" class="form-control" readonly placeholder="${escapar(placeholder)}" style="background:#fff;cursor:pointer">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-dp-busca="${id}" title="Buscar ${escapar(rotulo.toLowerCase())}"><i class="fas fa-search"></i><span class="sr-only">Buscar</span></button></div>
        </div>
        <div class="dp-sugestao d-none" id="${id}_sugestao"></div>
        ${ajuda ? `<div class="ajuda">${ajuda}</div>` : ""}
    </div>`;

/** Liga as lupas de fornecedor, plano e centro dentro de $m. aoMudar(campo) roda ao escolher ou limpar. */
function ligarBuscas($m, aoMudar = () => {}) {
    const definir = (id, codigo, texto) => { $m.find(`#${id}`).val(codigo || ""); $m.find(`#${id}_texto`).val(texto || "").removeClass("is-invalid"); aoMudar(id); };
    const abrir = (id) => {
        const temValor = () => !!$m.find(`#${id}`).val();
        const aoLimpar = () => definir(id, "", "");
        if (/fornecedor$/.test(id)) return buscarFornecedor({ titulo: "Fornecedor da despesa", aoSelecionar: (r) => definir(id, r.codigo, textoFornecedor(r)), aoLimpar, temValor });
        if (/plano$/.test(id)) return abrirBusca({ ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro da despesa" }), aoSelecionar: (r) => definir(id, r.codigo, textoPlanoFinanceiro(r)), aoLimpar, temValor });
        return abrirBusca({ ...configBuscaCentroCusto({ titulo: "Centro de custo da despesa" }), aoSelecionar: (r) => definir(id, r.codigo, textoCentroCusto(r)), aoLimpar, temValor });
    };
    $m.on("click", "[data-dp-busca]", function () { abrir(String($(this).data("dp-busca"))); });
    $m.on("click", "input[readonly][id$=_texto]", function () { abrir(this.id.replace(/_texto$/, "")); });
    return definir;
}

/** Valor comum a todas as despesas (ou "" quando diferem / faltam). */
function comum(lista, campo) {
    const valores = [...new Set(lista.map((d) => d[campo] || ""))];
    return valores.length === 1 ? valores[0] : "";
}

/**
 * Aprova uma ou várias despesas: mostra as escolhidas e o total e pede o que faltar (fornecedor e vencimento só para as
 * que não têm; plano e centro valem para todas, pré-preenchidos quando todas têm o mesmo). Devolve true quando aprovou.
 */
export function aprovarDespesas(lista) {
    if (negado("aprovar_despesas")) return Promise.resolve(false);
    const despesas = lista.filter((d) => d.situacao === "P");
    if (!despesas.length) { toastr["info"]("Só despesas aguardando aprovação podem ser aprovadas."); return Promise.resolve(false); }
    estilos();
    const semFornecedor = despesas.filter((d) => !d.fornecedor).length;
    const semVencimento = despesas.filter((d) => !d.vencimento).length;
    const semPlano = despesas.filter((d) => !d.plano).length;
    const semCentro = despesas.filter((d) => !d.centro).length;
    const total = despesas.reduce((s, d) => s + Number(d.valor || 0), 0);
    const varias = despesas.length > 1;
    const parte = (qtd) => (varias && qtd < despesas.length ? ` <small class="text-muted">(para as ${qtd} sem)</small>` : "");
    const linhas = despesas.map((d) => `<tr><td>${escapar(d.descricao)}<div class="grid-subtitulo">${dataBr(d.data)}${d.documento ? ` · doc. ${escapar(d.documento)}` : ""}${varias ? ` · retrabalho ${escapar(d.retrabalho)}` : ""}</div></td>
        <td>${escapar(nomeFornecedorDespesa(d)) || '<span class="text-muted">—</span>'}${d.vencimento ? `<div class="grid-subtitulo">vence ${dataBr(d.vencimento)}</div>` : ""}</td><td class="text-right grid-numero">${moeda(d.valor)}</td></tr>`).join("");
    const $m = $(`
        <div class="modal fade" tabindex="-1" role="dialog" aria-labelledby="dp_aprovar_titulo" aria-hidden="true">
            <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="dp_aprovar_titulo">${varias ? `Aprovar ${despesas.length} despesas` : "Aprovar a despesa"}</h5>
                        <div class="grid-subtitulo">Cada despesa gera um título a pagar em aberto, para o fornecedor dela, na empresa do retrabalho.</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <div class="table-responsive mb-3"><table class="table table-sm grid-padrao mb-0">
                            <thead><tr><th>Despesa</th><th>Fornecedor</th><th class="text-right">Valor</th></tr></thead>
                            <tbody>${linhas}</tbody>
                            <tfoot><tr class="font-weight-bold"><td colspan="2">Total</td><td class="text-right grid-numero">${moeda(total)}</td></tr></tfoot>
                        </table></div>
                        <div class="row">
                            ${semFornecedor ? `<div class="col-12">${campoBusca("ap_fornecedor", "Fornecedor", { obrigatorio: true, placeholder: "Busque o fornecedor" }).replace("</label>", `${parte(semFornecedor)}</label>`)}</div>` : ""}
                            ${semVencimento ? `<div class="col-12 col-md-6"><div class="form-group"><label for="ap_vencimento" class="obrigatorio">Vencimento${parte(semVencimento)}</label><input type="date" id="ap_vencimento" class="form-control"></div></div>` : ""}
                            <div class="col-12 col-md-6">${campoBusca("ap_plano", "Plano financeiro", { obrigatorio: !!semPlano, placeholder: semPlano ? "Busque o plano financeiro" : "O de cada despesa", ajuda: varias ? "Vale para todas as despesas." : "" })}</div>
                            <div class="col-12 col-md-6">${campoBusca("ap_centro", "Centro de custo", { obrigatorio: !!semCentro, placeholder: semCentro ? "Busque o centro de custo" : "O de cada despesa", ajuda: varias ? "Vale para todas as despesas." : "" })}</div>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                        <button type="button" class="btn btn-primary" id="ap_confirmar"><i class="fas fa-check mr-1"></i>${varias ? `Aprovar (${despesas.length})` : "Aprovar e gerar financeiro"}</button>
                    </div>
                </div>
            </div>
        </div>`).appendTo("body");
    const definir = ligarBuscas($m);
    const plano = comum(despesas, "plano");
    if (plano) definir("ap_plano", plano, textoPlanoFinanceiro({ codigo: plano, nome: despesas[0].plano_nome || "" }));
    const centro = comum(despesas, "centro");
    if (centro) definir("ap_centro", centro, textoCentroCusto({ codigo: centro, nome: despesas[0].centro_nome || "" }));
    if (semVencimento) {
        const venc = despesas.find((d) => d.vencimento);
        if (venc) $m.find("#ap_vencimento").val(venc.vencimento);
    }

    return new Promise((resolve) => {
        let aprovou = false;
        $m.on("hidden.bs.modal", () => resolve(aprovou));
        $m.on("click", "#ap_confirmar", async function () {
            $m.find(".is-invalid").removeClass("is-invalid");
            const corpo = { ids: despesas.map((d) => d.id) };
            const pendentes = [];
            if (semFornecedor) { corpo.fornecedor = Number($m.find("#ap_fornecedor").val()) || 0; if (!corpo.fornecedor) pendentes.push(["#ap_fornecedor_texto", "Fornecedor"]); }
            if (semVencimento) { corpo.vencimento = $m.find("#ap_vencimento").val() || ""; if (!corpo.vencimento) pendentes.push(["#ap_vencimento", "Vencimento"]); }
            const p = Number($m.find("#ap_plano").val()) || 0;
            const c = Number($m.find("#ap_centro").val()) || 0;
            if (p) corpo.plano = p; else if (semPlano) pendentes.push(["#ap_plano_texto", "Plano financeiro"]);
            if (c) corpo.centro = c; else if (semCentro) pendentes.push(["#ap_centro_texto", "Centro de custo"]);
            if (pendentes.length) {
                pendentes.forEach(([campo]) => $m.find(campo).addClass("is-invalid"));
                await Swal.fire({ icon: "warning", title: "Para aprovar, informe", html: `<ul class="text-left mb-0">${pendentes.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonText: "Entendi" });
                $m.find(pendentes[0][0]).trigger("focus");
                return;
            }
            const $b = $(this).prop("disabled", true);
            const r = await api_requisicao("POST", "/retrabalho/despesas/aprovar", corpo);
            $b.prop("disabled", false);
            if (!r.ok) {
                if (r.status === 403) avisarErroApi(r, "Não foi possível aprovar");
                else avisarRecusa(r, "Nenhuma despesa foi aprovada");
                return;
            }
            aprovou = true;
            $m.modal("hide");
            Swal.fire({ icon: "success", title: varias ? "Despesas aprovadas" : "Despesa aprovada", text: r.dados.message, confirmButtonText: "Entendi", confirmButtonColor: "#1e1d3f" });
        });
        mostrarModal($m, "#ap_confirmar");
    });
}

/* ------------------------------------------------------------------ lançar / alterar */

/**
 * Modal de lançamento (ou alteração da pendente). Comprovante opcional: a foto é lida na API e preenche só os campos
 * vazios, marcados como "lido do comprovante — confira". aoGravar(despesa) depois de gravar.
 */
export function abrirLancamento({ retrabalho, despesa = null, aoGravar = () => {} }) {
    if (negado("despesas")) return;
    if (despesa && despesa.situacao !== "P") { toastr["info"]("Só a despesa aguardando aprovação pode ser alterada."); return; }
    estilos();
    const editar = !!despesa;
    let arquivo = null;          // comprovante novo escolhido
    let removerComprovante = false;
    let leitura = null;          // o que a leitura sugeriu (vai junto ao gravar)
    let sujo = false;
    let gravado = false;
    const $m = $(`
        <div class="modal fade" tabindex="-1" role="dialog" aria-labelledby="dp_titulo" aria-hidden="true">
            <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="dp_titulo">${editar ? "Alterar despesa" : "Lançar despesa"}</h5>
                        <div class="grid-subtitulo">Retrabalho ${escapar(retrabalho)} · fica aguardando aprovação; o financeiro é gerado ao aprovar.</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <div class="form-group">
                            <label class="d-block">Comprovante <small class="text-muted">(foto ou PDF, opcional)</small></label>
                            <div id="dp_comprovante_atual"></div>
                            <div class="d-flex flex-wrap" style="gap:.5rem">
                                <label class="btn btn-outline-secondary mb-0" for="dp_arquivo"><i class="fas fa-paperclip mr-1"></i>Escolher arquivo</label>
                                <input type="file" id="dp_arquivo" class="d-none" accept="image/*,application/pdf">
                                <label class="btn btn-outline-secondary mb-0 d-md-none" for="dp_camera"><i class="fas fa-camera mr-1"></i>Tirar foto</label>
                                <input type="file" id="dp_camera" class="d-none" accept="image/*" capture="environment">
                            </div>
                            <div class="ajuda">Com a foto do comprovante, o Maestria ERP lê e sugere fornecedor, documento, data e valor nos campos vazios. Confira antes de gravar. Até 5 MB.</div>
                            <div id="dp_leitura" class="mt-2" aria-live="polite"></div>
                        </div>
                        <div class="row">
                            <div class="col-6 col-md-4"><div class="form-group">
                                <label for="dp_data" class="obrigatorio">Data</label>
                                <input type="date" id="dp_data" class="form-control" max="${hoje()}">
                                <div class="dp-sugestao d-none" id="dp_data_sugestao"></div>
                            </div></div>
                            <div class="col-6 col-md-4"><div class="form-group">
                                <label for="dp_valor" class="obrigatorio">Valor (R$)</label>
                                <input type="text" id="dp_valor" class="form-control text-right" inputmode="decimal" autocomplete="off" placeholder="0,00">
                                <div class="dp-sugestao d-none" id="dp_valor_sugestao"></div>
                            </div></div>
                            <div class="col-12 col-md-4"><div class="form-group">
                                <label for="dp_documento">Documento</label>
                                <input type="text" id="dp_documento" class="form-control" maxlength="30" autocomplete="off" placeholder="Nº da nota ou recibo">
                                <div class="dp-sugestao d-none" id="dp_documento_sugestao"></div>
                            </div></div>
                        </div>
                        <div class="form-group">
                            <label for="dp_descricao" class="obrigatorio">Descrição</label>
                            <input type="text" id="dp_descricao" class="form-control" maxlength="255" autocomplete="off" placeholder="Ex.: frete da devolução, diária da equipe, viagem">
                        </div>
                        ${campoBusca("dp_fornecedor", "Fornecedor", { placeholder: "Quem emitiu o comprovante", ajuda: "Opcional agora; obrigatório para aprovar (o título a pagar é para ele)." })}
                        <div class="secoes-recolhiveis mb-0">
                            <div class="card mb-0">
                                <div class="card-header">
                                    <a data-toggle="collapse" href="#dp_financeiro" role="button" aria-expanded="false" aria-controls="dp_financeiro">
                                        <span>Dados para o financeiro <small class="d-none d-sm-inline">· opcional agora, obrigatório na aprovação</small></span>
                                        <i class="fas fa-angle-down"></i>
                                    </a>
                                </div>
                                <div id="dp_financeiro" class="collapse">
                                    <div class="card-body pb-1">
                                        <div class="row">
                                            <div class="col-12 col-md-4"><div class="form-group">
                                                <label for="dp_vencimento">Vencimento</label>
                                                <input type="date" id="dp_vencimento" class="form-control">
                                            </div></div>
                                            <div class="col-12 col-md-8">${campoBusca("dp_plano", "Plano financeiro", { placeholder: "Busque o plano financeiro" })}</div>
                                            <div class="col-12">${campoBusca("dp_centro", "Centro de custo", { placeholder: "Busque o centro de custo" })}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                        <button type="button" class="btn btn-primary" id="dp_gravar"><i class="fas fa-save mr-1"></i>${editar ? "Salvar" : "Lançar despesa"}</button>
                    </div>
                </div>
            </div>
        </div>`).appendTo("body");

    const limparSugestao = (id) => { $m.find(`#${id}_sugestao`).addClass("d-none").empty(); $m.find(`#${id}, #${id}_texto`).removeClass("dp-sugerido"); };
    const definir = ligarBuscas($m, (id) => { sujo = true; limparSugestao(id); });

    function desenharComprovante() {
        const atual = editar && despesa.comprovante_id && !removerComprovante;
        let html = "";
        if (arquivo) html = `<div class="small mb-2"><i class="fas ${/^image\//.test(arquivo.type) ? "fa-image" : "fa-file-pdf text-danger"} mr-1"></i>${escapar(arquivo.name)} <a href="#" data-dp-tirar>tirar</a></div>`;
        else if (atual) html = `<div class="small mb-2"><a href="#" data-anexo-abrir="${escapar(despesa.comprovante_id)}"><i class="fas fa-paperclip mr-1"></i>${escapar(despesa.comprovante_nome || "Comprovante")}</a> · <a href="#" class="text-danger" data-dp-remover>remover</a></div>`;
        else if (removerComprovante) html = '<div class="small mb-2 text-muted">O comprovante sai ao salvar. <a href="#" data-dp-desfazer>desfazer</a></div>';
        $m.find("#dp_comprovante_atual").html(html);
    }

    function marcar(id, confianca) {
        const provavel = confianca === "provavel";
        $m.find(`#${id}, #${id}_texto`).addClass("dp-sugerido");
        $m.find(`#${id}_sugestao`).toggleClass("dp-provavel", provavel).removeClass("d-none")
            .html(`<i class="fas fa-magic mr-1"></i>Lido do comprovante (${provavel ? "provável" : "certo"}) — confira`);
    }

    async function lerComprovante(a) {
        const $l = $m.find("#dp_leitura");
        if (!/^image\//.test(a.type)) {
            $l.html('<div class="alert alert-light border py-2 small mb-0"><i class="fas fa-info-circle mr-1"></i>A leitura automática funciona com fotos do comprovante. Para PDF, preencha os campos.</div>');
            return;
        }
        if (avisoPermissao("despesas")) return;
        $l.html('<div class="text-muted small"><span class="spinner-border spinner-border-sm mr-2"></span>Lendo o comprovante… pode levar alguns segundos.</div>');
        const conteudo = await lerDataUrl(a);
        const r = await api_requisicao("POST", "/retrabalho/despesas/ler_comprovante", { arquivo: { nome: a.name, conteudo } });
        if (arquivo !== a) return; // trocou o arquivo enquanto lia
        if (!r.ok) {
            $l.html(`<div class="alert alert-warning py-2 small mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível ler o comprovante agora.")} Preencha os campos.</div>`);
            return;
        }
        const x = r.dados || {};
        const s = x.sugestao || {};
        const conf = x.confianca || {};
        const avisos = (x.avisos || []).map((t) => `<li>${escapar(t)}</li>`);
        if (!s.fornecedor && s.documento_emitente) {
            avisos.push(`<li>Emitente: <b>${escapar(s.nome_emitente || "sem nome")}</b>, ${escapar(s.documento_emitente_formatado || s.documento_emitente)}, sem fornecedor cadastrado.
                <a href="${base()}/general/providers/create" target="_blank" rel="noopener">Cadastrar o fornecedor</a> (em outra aba) e depois busque-o aqui.</li>`);
        }
        if (!x.lido) {
            leitura = null;
            $l.html(`<div class="alert alert-light border py-2 small mb-0"><i class="fas fa-info-circle mr-1"></i>${escapar(x.motivo || "Não foi possível identificar os dados do comprovante.")}${avisos.length ? `<ul class="mb-0 mt-1 pl-3">${avisos.join("")}</ul>` : ""}</div>`);
            return;
        }
        leitura = { sugestao: s, confianca: conf, avisos: x.avisos || [] };
        const preenchidos = [];
        const vazio = (sel) => !String($m.find(sel).val() || "").trim();
        // Data: vazia ou ainda a de hoje que a tela sugeriu (o usuário não mexeu), sem aceitar data futura
        if (s.data && /^\d{4}-\d{2}-\d{2}/.test(s.data) && String(s.data).slice(0, 10) <= hoje() && (vazio("#dp_data") || (!dataMexida && $m.find("#dp_data").val() === hoje()))) { $m.find("#dp_data").val(String(s.data).slice(0, 10)); marcar("dp_data", conf.data); preenchidos.push("data"); }
        if (s.valor && vazio("#dp_valor")) {
            const v = typeof s.valor === "number" ? s.valor : lerValor(s.valor);
            if (v > 0) { $m.find("#dp_valor").val(formatarValor(v)); marcar("dp_valor", conf.valor); preenchidos.push("valor"); }
        }
        if (s.documento && vazio("#dp_documento")) { $m.find("#dp_documento").val(String(s.documento).slice(0, 30)); marcar("dp_documento", conf.documento); preenchidos.push("documento"); }
        if (s.fornecedor && !$m.find("#dp_fornecedor").val()) {
            definir("dp_fornecedor", s.fornecedor, `${s.fornecedor} - ${s.fornecedor_nome || ""}`);
            marcar("dp_fornecedor", conf.fornecedor);
            preenchidos.push("fornecedor");
        }
        if (preenchidos.length) sujo = true;
        const resumo = preenchidos.length
            ? `<i class="fas fa-magic mr-1"></i>Lido do comprovante: ${preenchidos.join(", ")}. Confira os campos marcados antes de gravar.`
            : '<i class="fas fa-info-circle mr-1"></i>Comprovante lido; os campos já preenchidos foram mantidos.';
        $l.html(`<div class="alert ${avisos.length ? "alert-warning" : "alert-info"} py-2 small mb-0">${resumo}${avisos.length ? `<ul class="mb-0 mt-1 pl-3">${avisos.join("")}</ul>` : ""}</div>`);
    }

    function escolher(lista) {
        const a = lista && lista[0];
        if (!a) return;
        if (a.size > MAX_ARQUIVO) { Swal.fire({ icon: "warning", title: "Arquivo grande demais", text: `${a.name} passa de 5 MB.`, confirmButtonText: "Entendi" }); return; }
        if (!/^image\//.test(a.type) && a.type !== "application/pdf") { Swal.fire({ icon: "warning", title: "Tipo de arquivo", text: "Use uma foto ou um PDF do comprovante.", confirmButtonText: "Entendi" }); return; }
        arquivo = a;
        sujo = true;
        desenharComprovante();
        lerComprovante(a);
    }
    $m.on("change", "#dp_arquivo, #dp_camera", function () { const l = [...(this.files || [])]; this.value = ""; escolher(l); });
    let dataMexida = false; // a data foi trocada pelo usuário (a leitura não a substitui)
    $m.on("click", "[data-dp-tirar]", (e) => { e.preventDefault(); arquivo = null; leitura = null; $m.find("#dp_leitura").empty(); desenharComprovante(); });
    $m.on("click", "[data-dp-remover]", (e) => { e.preventDefault(); removerComprovante = true; sujo = true; desenharComprovante(); });
    $m.on("click", "[data-dp-desfazer]", (e) => { e.preventDefault(); removerComprovante = false; desenharComprovante(); });
    $m.on("change", "#dp_valor", function () { const v = lerValor($(this).val()); if (v && !Number.isNaN(v)) $(this).val(formatarValor(v)); });
    $m.on("input change", "#dp_data, #dp_valor, #dp_documento, #dp_descricao, #dp_vencimento", function (e) {
        sujo = true;
        if (this.id === "dp_data" && e.originalEvent) dataMexida = true;
        if (e.type === "input") limparSugestao(this.id);
        if (String($(this).val() || "").trim()) $(this).removeClass("is-invalid");
    });

    // Preenche (alterar)
    if (editar) {
        $m.find("#dp_data").val(despesa.data || "");
        $m.find("#dp_valor").val(formatarValor(despesa.valor));
        $m.find("#dp_documento").val(despesa.documento || "");
        $m.find("#dp_descricao").val(despesa.descricao || "");
        $m.find("#dp_vencimento").val(despesa.vencimento || "");
        if (despesa.fornecedor) definir("dp_fornecedor", despesa.fornecedor, textoFornecedorDespesa(despesa));
        if (despesa.plano) definir("dp_plano", despesa.plano, textoPlanoFinanceiro({ codigo: despesa.plano, nome: despesa.plano_nome || "" }));
        if (despesa.centro) definir("dp_centro", despesa.centro, textoCentroCusto({ codigo: despesa.centro, nome: despesa.centro_nome || "" }));
        if (despesa.vencimento || despesa.plano || despesa.centro) $m.find("#dp_financeiro").addClass("show");
        leitura = despesa.leitura || null;
    } else {
        $m.find("#dp_data").val(hoje());
    }
    desenharComprovante();
    sujo = false;

    function coletar() {
        const d = {
            data: $m.find("#dp_data").val() || "",
            descricao: String($m.find("#dp_descricao").val() || "").trim(),
            valor: lerValor($m.find("#dp_valor").val()),
            fornecedor: Number($m.find("#dp_fornecedor").val()) || null,
            documento: String($m.find("#dp_documento").val() || "").trim(),
            vencimento: $m.find("#dp_vencimento").val() || null,
            plano: Number($m.find("#dp_plano").val()) || null,
            centro: Number($m.find("#dp_centro").val()) || null,
            origem: "W",
        };
        if (leitura) d.leitura = leitura;
        return d;
    }

    function validar(d) {
        $m.find(".is-invalid").removeClass("is-invalid");
        const p = [];
        if (!d.data) p.push(["#dp_data", "Data"]);
        else if (d.data > hoje()) p.push(["#dp_data", "Data (não pode ser futura)"]);
        if (!d.descricao) p.push(["#dp_descricao", "Descrição"]);
        if (d.valor === null) p.push(["#dp_valor", "Valor"]);
        else if (Number.isNaN(d.valor) || !(d.valor > 0)) p.push(["#dp_valor", "Valor (maior que zero, ex.: 350,00)"]);
        if (!p.length) return true;
        p.forEach(([c]) => $m.find(c).addClass("is-invalid"));
        Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonText: "Entendi" })
            .then(() => $m.find(p[0][0]).trigger("focus"));
        return false;
    }

    $m.on("click", "#dp_gravar", async function () {
        const d = coletar();
        if (!validar(d)) return;
        const $b = $(this).prop("disabled", true);
        const original = $b.html();
        $b.html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
        if (arquivo) d.comprovante = { nome: arquivo.name, conteudo: await lerDataUrl(arquivo) };
        else if (editar && removerComprovante) d.remover_comprovante = true;
        const r = editar
            ? await api_requisicao("PUT", `/retrabalho/despesa/${despesa.id}`, d)
            : await api_requisicao("POST", `/retrabalho/${retrabalho}/despesas`, d);
        $b.prop("disabled", false).html(original);
        if (!r.ok) { avisarRecusa(r, editar ? "Não foi possível alterar a despesa" : "Não foi possível lançar a despesa"); return; }
        gravado = true;
        toastr["success"](r.dados.message);
        $m.modal("hide");
        aoGravar(r.dados.data);
    });

    // Aviso ao fechar com alterações não gravadas
    $m.on("hide.bs.modal", (e) => {
        if (gravado || !sujo || e.target !== $m[0]) return;
        e.preventDefault();
        Swal.fire({ icon: "question", title: "Descartar a despesa?", text: "Os dados digitados não foram gravados.", showCancelButton: true,
            confirmButtonText: "Descartar", cancelButtonText: "Continuar editando", confirmButtonColor: "#d33" })
            .then((x) => { if (x.isConfirmed) { sujo = false; $m.modal("hide"); } });
    });
    mostrarModal($m, editar ? "#dp_descricao" : "#dp_descricao");
}

/* ------------------------------------------------------------------ ações nos cartões (cadastro e fila) */

/**
 * Liga os botões dos cartões e a seleção em lote dentro de `$raiz`. despesas() devolve a lista exibida; aoMudar()
 * roda depois de gravar. Botões do lote: [data-dp-lote=aprovar|recusar|excluir] com um <span> para a quantidade.
 */
function ligarCartoes($raiz, { despesas, aoMudar, retrabalho = null }) {
    const marcadas = () => $raiz.find(".dp-check:checked").map((_, el) => Number(el.value)).get();
    const porId = (id) => despesas().find((d) => d.id === Number(id));
    const atualizarLote = () => {
        const ids = marcadas();
        const lista = despesas().filter((d) => ids.includes(d.id));
        const pend = lista.filter((d) => d.situacao === "P").length;
        $raiz.find('[data-dp-lote="aprovar"]').toggleClass("d-none", !pend).find("span").text(`Aprovar (${pend})`);
        $raiz.find('[data-dp-lote="recusar"]').toggleClass("d-none", !pend).find("span").text(`Recusar (${pend})`);
        $raiz.find('[data-dp-lote="excluir"]').toggleClass("d-none", !ids.length).find("span").text(`Excluir (${ids.length})`);
        const total = $raiz.find(".dp-check").length;
        $raiz.find(".dp-marcar-todas").prop("checked", total > 0 && ids.length === total).prop("indeterminate", ids.length > 0 && ids.length < total);
    };
    $raiz.on("change", ".dp-check", atualizarLote);
    $raiz.on("change", ".dp-marcar-todas", function () { $raiz.find(".dp-check").prop("checked", this.checked); atualizarLote(); });
    $raiz.on("click", "[data-despesa-acao]", async function () {
        const d = porId($(this).data("id"));
        if (!d) return;
        const acao = String($(this).data("despesa-acao"));
        if (acao === "editar") return abrirLancamento({ retrabalho: d.retrabalho || retrabalho, despesa: d, aoGravar: aoMudar });
        if (acao === "excluir" && (await excluirDespesas([d]))) return aoMudar();
        if (acao === "recusar" && (await recusarDespesas([d]))) return aoMudar();
        if (acao === "aprovar" && (await aprovarDespesas([d]))) return aoMudar();
        return null;
    });
    $raiz.on("click", "[data-dp-lote]", async function () {
        const ids = marcadas();
        const lista = despesas().filter((d) => ids.includes(d.id));
        if (!lista.length) return;
        const acao = String($(this).data("dp-lote"));
        const feito = acao === "aprovar" ? await aprovarDespesas(lista) : acao === "recusar" ? await recusarDespesas(lista) : await excluirDespesas(lista);
        if (feito) aoMudar();
    });
    return atualizarLote;
}

const botoesLote = () => `
    <label class="mb-0 d-flex align-items-center small" style="gap:.35rem"><input type="checkbox" class="dp-marcar-todas"> Marcar todas</label>
    <button type="button" class="btn btn-sm btn-success d-none" data-dp-lote="aprovar" ${atributoPermissao("aprovar_despesas")}><i class="fas fa-check mr-1"></i><span>Aprovar</span></button>
    <button type="button" class="btn btn-sm btn-outline-secondary d-none" data-dp-lote="recusar" ${atributoPermissao("aprovar_despesas")}><i class="fas fa-ban mr-1"></i><span>Recusar</span></button>
    <button type="button" class="btn btn-sm btn-outline-danger d-none" data-dp-lote="excluir" ${atributoPermissao("despesas")}><i class="fas fa-trash-alt mr-1"></i><span>Excluir</span></button>`;

/* ------------------------------------------------------------------ seção do cadastro */

/**
 * Seção "Despesas" do cadastro (view/edit). Abre sozinha com despesas pendentes ou com #despesas na URL;
 * #lancar_despesa abre também o lançamento. aoMudar() roda depois de gravar (recalcular os custos). Devolve recarregar().
 */
export function iniciarDespesas({ retrabalho, aoMudar = () => {} }) {
    estilos();
    const $corpo = $("#despesas_corpo");
    let lista = [];
    let primeira = true;
    const lancar = () => abrirLancamento({ retrabalho, aoGravar: () => { carregar(); aoMudar(); } });

    async function carregar() {
        const r = await api_requisicao("GET", `/retrabalho/${retrabalho}/despesas`);
        if (!r.ok) { $corpo.html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar as despesas agora.")}</div>`); return; }
        lista = r.dados.data || [];
        const t = r.dados.totais || {};
        const pend = Number(t.pendentes_quantidade) || 0;
        $("#resumo_despesas").text(t.quantidade ? `· ${moeda(t.total)}` : "");
        $("#selo_despesas").html(pend ? `<span class="badge badge-warning">${pend} a aprovar</span>` : "");
        $corpo.html(`
            ${lista.length ? `<div class="dp-totais">
                <div><span>Aguardando aprovação${pend ? ` (${pend})` : ""}</span><b>${moeda(t.pendentes)}</b></div>
                <div><span>Aprovadas</span><b>${moeda(t.aprovadas)}</b></div>
                <div><span>No custo do retrabalho</span><b>${moeda(t.total)}</b></div>
            </div>` : ""}
            <div class="dp-barra">
                <button type="button" class="btn btn-outline-primary" id="btn_lancar_despesa" ${atributoPermissao("despesas")}><i class="fas fa-plus mr-1"></i>Lançar despesa</button>
                ${lista.some((d) => d.situacao !== "A") ? botoesLote() : ""}
            </div>
            <div class="dp-lista">${lista.length ? lista.map((d) => cartaoDespesa(d)).join("")
                : '<p class="text-muted mb-0">Nenhuma despesa lançada. Lance frete, viagem, diárias e outros gastos do retrabalho, com a foto do comprovante.</p>'}</div>`);
        atualizarLote();
        if (primeira) {
            primeira = false;
            const hash = location.hash;
            if (pend || hash === "#despesas" || hash === "#lancar_despesa") $("#secao_despesas").collapse("show");
            if (hash === "#despesas" || hash === "#lancar_despesa") setTimeout(() => document.getElementById("card_despesas")?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
            if (hash === "#lancar_despesa") { history.replaceState(null, "", location.pathname + location.search + "#despesas"); lancar(); }
        }
    }
    const atualizarLote = ligarCartoes($corpo, { despesas: () => lista, retrabalho, aoMudar: () => { carregar(); aoMudar(); } });
    $corpo.on("click", "#btn_lancar_despesa", lancar);
    carregar();
    return { recarregar: carregar, lancar, abrir: () => { $("#secao_despesas").collapse("show"); document.getElementById("card_despesas")?.scrollIntoView({ behavior: "smooth", block: "start" }); } };
}

/* ------------------------------------------------------------------ fila da listagem */

/** Janela "Despesas a aprovar" (GET /retrabalho/despesas): busca, situação, seleção e aprovar/recusar em lote. */
export function abrirFilaDespesas({ aoMudar = () => {} } = {}) {
    estilos();
    const $m = janela("Despesas a aprovar", "Despesas lançadas nos retrabalhos. Aprovar gera o título a pagar de cada uma.", "modal-xl");
    let lista = [];
    $m.find(".modal-body").html(`
        <div class="tela-filtros mb-2">
            <div class="form-group filtro-largo">
                <label for="dpf_busca">Buscar</label>
                <div class="campo-busca-icone"><i class="fas fa-search" aria-hidden="true"></i>
                    <input type="search" id="dpf_busca" class="form-control" autocomplete="off" placeholder="Descrição, documento, fornecedor ou nº do retrabalho"></div>
            </div>
            <div class="form-group">
                <label for="dpf_situacao">Situação</label>
                <select id="dpf_situacao" class="form-control">
                    <option value="P">Aguardando aprovação</option><option value="A">Aprovadas</option><option value="R">Recusadas</option><option value="">Todas</option>
                </select>
            </div>
            <div class="form-group"><label for="dpf_inicio">Data de</label><input type="date" id="dpf_inicio" class="form-control"></div>
            <div class="form-group"><label for="dpf_fim">até</label><input type="date" id="dpf_fim" class="form-control"></div>
        </div>
        <div class="tela-resumo mb-2" id="dpf_resumo"></div>
        <div class="dp-barra" id="dpf_barra"></div>
        <div class="dp-lista" id="dpf_lista"><div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>`);
    const $corpo = $m.find(".modal-body");
    let pedido = 0;
    async function carregar() {
        const meu = ++pedido;
        const q = new URLSearchParams({ situacao: $m.find("#dpf_situacao").val() || "", limit: 500 });
        const busca = String($m.find("#dpf_busca").val() || "").trim();
        if (busca) q.set("busca", busca);
        if ($m.find("#dpf_inicio").val()) q.set("data_inicio", $m.find("#dpf_inicio").val());
        if ($m.find("#dpf_fim").val()) q.set("data_fim", $m.find("#dpf_fim").val());
        const r = await api_requisicao("GET", `/retrabalho/despesas?${q}`);
        if (meu !== pedido) return;
        if (!r.ok) { $m.find("#dpf_lista").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar as despesas agora.")}</div>`); return; }
        lista = r.dados.data || [];
        const total = Number(r.dados.total) || lista.length;
        $m.find("#dpf_resumo").text(`${total.toLocaleString("pt-BR")} despesa${total === 1 ? "" : "s"} · ${moeda(r.dados.valor_total)}${total > lista.length ? ` · mostrando as ${lista.length} primeiras (use a busca ou as datas)` : ""}`);
        $m.find("#dpf_barra").html(lista.some((d) => d.situacao !== "A") ? botoesLote() : "");
        $m.find("#dpf_lista").html(lista.length ? lista.map((d) => cartaoDespesa(d, { comRetrabalho: true })).join("")
            : '<p class="text-muted mb-0">Nenhuma despesa com estes filtros.</p>');
        atualizarLote();
    }
    const atualizarLote = ligarCartoes($corpo, { despesas: () => lista, aoMudar: () => { carregar(); aoMudar(); } });
    let temporizador = null;
    $m.on("input", "#dpf_busca", () => { clearTimeout(temporizador); temporizador = setTimeout(carregar, 350); });
    $m.on("change", "#dpf_situacao, #dpf_inicio, #dpf_fim", carregar);
    $m.on("shown.bs.modal", () => { $(document).off("focusin.bs.modal"); $m.find("#dpf_busca").trigger("focus"); });
    carregar();
}
