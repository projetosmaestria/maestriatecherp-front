import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, janela, consultar, cartao, abrirTelaFiltrada, listaPaginada } from "../../../helpers/acoes_registro.js";
import { observacoes, historicoStatus } from "../../sales/utils/mais_acoes_vendas.js";
import { imprimirComModelo } from "../../../helpers/documentos.js";
import { abrirAssinatura } from "../../../helpers/assinatura_eletronica.js";
import { frequenciaContrato } from "../../../pedagogia/presencas/frequencia.js";

/*
 * "Mais ações" de Vendas > Contratos (linha da grid e rodapé da prévia), a partir do menu da consulta de contratos do
 * SAX desktop (u_consultacontrato.pas). Cada item tem a permissão própria (data-aviso-* da
 * .tela; sem ela o item aparece e o clique mostra o aviso) e a API confere de novo:
 *
 *   Situação   Editar (017.06), Aprovar (017.26), Reprovar (017.10), Finalizar - converter em pedido (017.11),
 *              Cancelar contrato (019.25), Alterar status (017.56)
 *              Só com o módulo Pedagógico, inclusive no contrato que é só consulta: Autorizar pedido de faturamento (017.11,
 *              gera os títulos) e Estornar pedido de faturamento (019.06, exclui os títulos em aberto)
 *   Contrato   Adicionar adendo e Duplicar (017.12), Reajustar (017.84), Renovar (017.85), Assinatura eletrônica (017.86),
 *              Imprimir o contrato em PDF (017.08 / 019.07), Separar produtos (019.18, contrato já convertido em pedido)
 *              e, com o módulo Pedagógico, Carnê de pagamento (017.08 / 019.07)
 *   Consultar  Observações (017.20 / 019.15), Histórico de status, Títulos do contrato (Contas a receber filtrado, 102.01),
 *              Histórico do cliente (001.10), Frequência nas aulas (Pedagógico, 1059.01: contrato de curso com aulas lançadas)
 */

const PERIODOS = { Q: "Quinzenal", M: "Mensal", B: "Bimestral", T: "Trimestral", S: "Semestral", A: "Anual" };
const hoje = () => new Date().toISOString().slice(0, 10);
const numeroBr = (t) => { const s = String(t ?? "").trim(); return Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s); };

// Módulo Pedagógico ativo (GET /pedidos_venda/contratos/parametros): a listagem informa antes de desenhar os menus
let pedagogico = false;
export const definirPedagogico = (ativo) => { pedagogico = !!ativo; };

function item(acao, permissao, icone, texto, r, classe = "") {
    const aviso = avisoPermissao(permissao);
    const extra = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-contrato="${acao}" data-codigo="${escapar(r.codigo)}"`;
    return `<a class="dropdown-item ${classe}" href="#" ${extra}><i class="fas ${icone} fa-fw mr-2"></i>${texto}</a>`;
}

/**
 * Mesma regra do POST /pedidos_venda/:id/contrato/cancelar (api/controllers/vendas/contrato_venda.js): convertido em
 * pedido (AI, AP, FP) sempre; em aberto só com títulos a receber (gerados ao aprovar). Aprovado numa empresa que não
 * gera títulos ao aprovar fica sem títulos e não tem o que cancelar (o caminho é Reprovar ou Excluir).
 * r.titulos: quantidade de títulos (linha da grid) ou a lista de parcelas com o título (prévia).
 */
function podeCancelar(r) {
    if (["AI", "AP", "FP"].includes(r.situacao)) return true;
    if (r.situacao !== "EA") return false;
    const titulos = Array.isArray(r.titulos) ? r.titulos.filter((p) => p.titulo).length : Number(r.titulos) || 0;
    return titulos > 0;
}

/** HTML do menu completo do contrato. */
export function menuContrato(r) {
    const s = r.situacao;
    const somenteConsulta = r.somente_consulta || (r.contrato && r.contrato.somente_consulta);
    const situacao = [];
    if (!somenteConsulta) {
        if (s === "EA") {
            const aviso = avisoPermissao("alterar");
            situacao.push(`<a class="dropdown-item" ${aviso ? `href="#" data-sem-permissao="${escapar(aviso)}"` : `href="${base()}/sales/details/${r.codigo}"`}><i class="fas fa-pen fa-fw mr-2"></i>Editar</a>`);
            situacao.push(item("aprovar", "aprovar", "fa-check", "Aprovar", r, "text-success"));
            situacao.push(item("finalizar", "finalizar", "fa-file-invoice", "Finalizar (converter em pedido)", r));
            situacao.push(item("reprovar", "reprovar", "fa-times", "Reprovar", r, "text-danger"));
        }
        if (podeCancelar(r)) situacao.push(item("cancelar", "cancelar", "fa-ban", "Cancelar contrato", r, "text-danger"));
        if (s !== "CA") situacao.push(item("status", "status", "fa-tag", "Alterar status", r));
    }
    if (pedagogico && s === "EA") situacao.unshift(item("autorizar", "finalizar", "fa-file-signature", "Autorizar pedido de faturamento", r, "text-success"));
    if (pedagogico && ["AI", "AP"].includes(s)) situacao.unshift(item("estornar", "estornar", "fa-undo", "Estornar pedido de faturamento", r, "text-danger"));
    const ativo = !["CA", "RE"].includes(s);
    const contrato = [];
    if (!somenteConsulta) {
        if (ativo && !r.contrato_pai) contrato.push(["adendo", "fa-file-medical", "Adicionar adendo"]);
        contrato.push(["duplicar", "fa-copy", "Duplicar contrato"]);
        if (!["CA", "RE", "FI", "BM"].includes(s)) contrato.push(["reajustar", "fa-percentage", "Reajustar"]);
        if (ativo && !r.renovado_para && r.renovacao !== "RENOVADO") contrato.push(["renovar", "fa-redo", "Renovar"]);
        if (ativo) contrato.push(["assinatura", "fa-signature", "Assinatura eletrônica"]);
    }
    if (["AI", "AP"].includes(s)) contrato.push(["separar", "fa-boxes", "Separar produtos"]);
    if (pedagogico && ativo) contrato.push(["carne", "fa-money-check", "Carnê de pagamento (PDF)"]);
    contrato.push(["imprimir", "fa-file-pdf", "Imprimir contrato (PDF)"]);
    contrato.push(["imprimir-modelo", "fa-file-alt", "Imprimir com modelo (PDF)"]);
    const grupos = [
        ["Contrato", contrato],
        ["Consultar", [
            ["observacoes", "fa-comment-dots", "Observações e históricos"],
            ["historico-status", "fa-history", "Histórico de status"],
            ["titulos", "fa-file-invoice-dollar", "Títulos do contrato"],
            ["historico-cliente", "fa-user-clock", "Histórico do cliente"],
            ["frequencia", "fa-user-check", "Frequência e notas (Pedagógico)"],
            ["transferir", "fa-exchange-alt", "Transferir de turma (Pedagógico)"],
        ]],
    ];
    // Permissões dos itens do grupo (data-aviso-<chave>): as chaves dos itens que têm aviso próprio
    const mapa = { adendo: "duplicar", duplicar: "duplicar", reajustar: "reajustar", renovar: "renovar", assinatura: "assinatura", separar: "separar", carne: "imprimir", imprimir: "imprimir", "imprimir-modelo": "imprimir",
        observacoes: "observacoes", "historico-status": "", titulos: "titulos", "historico-cliente": "historico-cliente", frequencia: "frequencia", transferir: "transferir" };
    const extras = grupos.map(([titulo, itens], g) => `${g ? '<div class="dropdown-divider"></div>' : ""}<h6 class="dropdown-header">${titulo}</h6>${itens.map(([acao, icone, texto]) => {
        const aviso = mapa[acao] ? avisoPermissao(mapa[acao]) : "";
        // Separar produtos: a mesma janela de Pedidos (general/sales/utils/separacao.js), aberta pelo data-target
        const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"`
            : acao === "separar" ? `data-toggle="modal" data-target="#modalSepProdutos" data-id="${escapar(r.codigo)}"` : `data-acao-contrato="${acao}" data-codigo="${escapar(r.codigo)}"`;
        return `<a class="dropdown-item" href="#" ${atributos}><i class="fas ${icone} fa-fw mr-2 text-muted"></i>${texto}</a>`;
    }).join("")}`).join("");
    const aviso = somenteConsulta ? `<div class="dropdown-item-text small text-muted" style="max-width:280px;white-space:normal">${escapar(somenteConsulta)}</div><div class="dropdown-divider"></div>` : "";
    return `${aviso}${situacao.length ? `<h6 class="dropdown-header">Situação</h6>${situacao.join("")}<div class="dropdown-divider"></div>` : ""}${extras}`;
}

/* ---------- ações ---------- */

async function confirmarComMotivo({ titulo, texto, botao, cor, motivo = false, minimo = 1 }) {
    return Swal.fire({
        icon: "question", title: titulo, html: `<p class="mb-0">${texto}</p>`,
        input: motivo ? "textarea" : undefined, inputLabel: motivo ? "Motivo" : undefined, inputAttributes: motivo ? { maxlength: 500 } : undefined,
        inputPlaceholder: motivo ? "Explique o motivo (fica nas observações do contrato)" : undefined,
        inputValidator: motivo ? (v) => (String(v || "").trim().length < minimo ? (minimo > 1 ? `Informe o motivo, com pelo menos ${minimo} caracteres.` : "Informe o motivo.") : undefined) : undefined,
        showCancelButton: true, confirmButtonText: botao, confirmButtonColor: cor, cancelButtonText: "Voltar", focusCancel: !motivo,
    });
}

async function concluir(resultado, aoConcluir, titulo) {
    if (!resultado.ok) {
        if (resultado.status === 409 && resultado.dados && Array.isArray(resultado.dados.bloqueados)) return avisarBloqueados(resultado.dados.bloqueados, resultado.mensagem);
        return avisarErroApi(resultado, titulo);
    }
    toastr["success"](resultado.mensagem || "Feito.", "Sucesso");
    aoConcluir();
    return true;
}

export function avisarBloqueados(bloqueados, mensagem) {
    const lista = bloqueados.map((b) => `<li><b>${escapar(b.codigo)}</b>: ${escapar(b.motivo)}</li>`).join("");
    return Swal.fire({
        icon: "warning", title: mensagem || "Nada foi gravado",
        html: `<ul class="text-left mb-2">${lista}</ul><p class="text-left small mb-0">Desmarque esses e repita com os demais. Contrato com título pago ou convertido em pedido não é excluído: use Cancelar contrato.</p>`,
    });
}

/** Preenche um <select> com os planos financeiros ativos (receitas primeiro), para os títulos do contrato. */
async function carregarPlanos(seletor) {
    const r = await consultar("/plano_financeiro/?ativo=S&limit=500&offset=0").catch(() => ({ data: [] }));
    const lista = (r.data || []).slice().sort((a, b) => (a.receita_despesa === "R" ? 0 : 1) - (b.receita_despesa === "R" ? 0 : 1));
    $(seletor).append(lista.map((p) => `<option value="${escapar(p.codigo)}">${escapar(`${p.codigo} - ${p.nome}`)}</option>`).join(""));
}

async function aprovar(codigo, regras, aoConcluir) {
    const titulos = regras && regras.criar_titulos_ao_aprovar && !regras.pedagogico;
    const r = await Swal.fire({
        icon: "question", title: "Aprovar contrato",
        html: `<p>Aprovar o contrato <b>${escapar(codigo)}</b>? Ele continua em aberto (para virar pedido, use Finalizar).</p>
            ${titulos ? '<div class="alert alert-info text-left small mb-2">A empresa está com "Criar os títulos a receber ao aprovar": cada parcela gera um título (as que já têm título não geram outro).</div>'
        : regras && regras.pedagogico ? '<div class="alert alert-info text-left small mb-2">Os títulos a receber são gerados depois, em "Autorizar pedido de faturamento".</div>'
            : '<div class="alert alert-light border text-left small mb-2">A empresa não gera títulos ao aprovar (Empresas &gt; Parâmetros da empresa &gt; Regras das telas &gt; Contratos).</div>'}
            ${titulos ? '<div class="form-group text-left mb-0"><label class="mb-1" for="ap_plano">Plano financeiro dos títulos (opcional)</label><select id="ap_plano" class="form-control"><option value="">Nenhum</option></select></div>' : ""}`,
        showCancelButton: true, confirmButtonText: "Aprovar", confirmButtonColor: "#16a34a", cancelButtonText: "Voltar",
        didOpen: () => { if (titulos) carregarPlanos("#ap_plano"); },
        preConfirm: () => ({ plano: $("#ap_plano").val() || 0 }),
    });
    if (!r.isConfirmed) return;
    concluir(await api_requisicao("POST", `/pedidos_venda/${codigo}/contrato/aprovar`, r.value), aoConcluir, "Não foi possível aprovar");
}

/** Autorizar pedido de faturamento (Pedagógico): o contrato em aberto vira pedido e cada parcela gera o seu título. */
async function autorizar(codigo, regras, aoConcluir) {
    const titulos = regras && regras.criar_titulos_ao_aprovar;
    const r = await Swal.fire({
        icon: "question", title: "Autorizar pedido de faturamento",
        html: `<p>Autorizar o faturamento do contrato <b>${escapar(codigo)}</b>? Ele sai de "Em aberto" e passa a ser um pedido.</p>
            ${titulos ? `<div class="alert alert-info text-left small mb-2">Cada parcela gera um título a receber, com o plano financeiro e o centro de custo da condição de parcelamento dela. As que já têm título não geram outro.</div>
            <div class="form-group text-left mb-0"><label class="mb-1" for="au_plano">Plano financeiro das parcelas sem condição (opcional)</label><select id="au_plano" class="form-control"><option value="">Nenhum</option></select></div>`
        : '<div class="alert alert-warning text-left small mb-0">Os títulos a receber não serão gerados: a empresa está com "Criar os títulos a receber ao aprovar o contrato" em Não (Empresas &gt; Parâmetros da empresa &gt; Regras das telas &gt; Contratos).</div>'}`,
        showCancelButton: true, confirmButtonText: "Autorizar", confirmButtonColor: "#16a34a", cancelButtonText: "Voltar",
        didOpen: () => { if (titulos) carregarPlanos("#au_plano"); },
        preConfirm: () => ({ plano: $("#au_plano").val() || 0 }),
    });
    if (!r.isConfirmed) return;
    concluir(await api_requisicao("POST", `/pedidos_venda/${codigo}/contrato/autorizar`, r.value), aoConcluir, "Não foi possível autorizar");
}

/** Carnê de pagamento (PDF) de um ou mais contratos: a API confere antes, para o aviso aparecer nesta tela. */
export async function carne(ids) {
    if (!ids.length) return;
    if (ids.length > 10) return Swal.fire({ icon: "info", title: "Até 10 contratos por vez", text: `Foram marcados ${ids.length} contratos. Desmarque alguns e imprima o carnê em partes.` });
    const r = await api_requisicao("GET", `/pedidos_venda/contratos/carne?ids=${ids.join(",")}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível montar o carnê");
    const url = `${base()}/general/sales_contracts/carne?ids=${ids.join(",")}`;
    const semParcelas = (r.dados && r.dados.sem_parcelas) || [];
    if (semParcelas.length) toastr["warning"](`Sem parcelas em aberto com título, ficaram fora do carnê: ${semParcelas.join(", ")}.`, "Atenção");
    if (!window.open(url, "_blank")) {
        Swal.fire({ icon: "success", title: "Carnê pronto", html: `<a class="btn btn-primary" href="${escapar(url)}" target="_blank" rel="noopener"><i class="fas fa-file-pdf mr-1"></i> Abrir o carnê</a>`, showConfirmButton: false, showCloseButton: true });
    }
}

async function situacaoSimples(acao, codigo, aoConcluir, regras) {
    const def = {
        reprovar: { titulo: "Reprovar contrato", texto: `Reprovar o contrato <b>${escapar(codigo)}</b>?`, botao: "Reprovar", cor: "#dc2626", motivo: true, minimo: regras && regras.motivo_exclusao_reprovacao ? 10 : 1 },
        finalizar: { titulo: "Finalizar (converter em pedido)", texto: `Converter o contrato <b>${escapar(codigo)}</b> em pedido? Ele sai de "Em aberto" e passa a ser faturável.`, botao: "Finalizar", cor: "#375265" },
        estornar: { titulo: "Estornar pedido de faturamento", texto: `Voltar o contrato <b>${escapar(codigo)}</b> para "Em aberto"? Os títulos a receber em aberto dele são excluídos. Nada é gravado se algum título estiver pago, em remessa, com boleto registrado no banco ou agrupado, ou se o contrato já tiver sido faturado, mesmo em parte.`, botao: "Estornar", cor: "#dc2626", motivo: true },
    }[acao];
    const r = await confirmarComMotivo(def);
    if (!r.isConfirmed) return;
    const rota = acao === "finalizar" ? "aprovar" : acao;
    concluir(await api_requisicao("POST", `/pedidos_venda/${codigo}/${rota}`, def.motivo ? { motivo: String(r.value).trim() } : {}), aoConcluir, `Não foi possível ${def.botao.toLowerCase()}`);
}

async function cancelar(codigo, aoConcluir) {
    let motivos = [];
    try { motivos = (await consultar("/pedidos_venda/contratos/motivos_cancelamento")).data; } catch (e) { return avisarErroApi(e, "Não foi possível carregar os motivos"); }
    if (!motivos.length) {
        return Swal.fire({ icon: "info", title: "Sem motivos cadastrados", text: "Cadastre os motivos de cancelamento de contrato no SAX desktop (Vendas > Cadastros > Motivos de cancelamento de contrato) antes de cancelar." });
    }
    const opcoes = motivos.map((m) => `<option value="${m.codigo}">${escapar(m.descricao)}</option>`).join("");
    const r = await Swal.fire({
        icon: "warning", title: `Cancelar o contrato ${escapar(codigo)}`, width: 640,
        html: `<div class="text-left">
            <p class="small">Os títulos do contrato <b>sem nada pago</b> são excluídos; os pagos ou parciais ficam. O contrato fica cancelado. Nada é gravado se algum título estiver em remessa, com boleto registrado no banco ou agrupado.</p>
            <div class="form-group"><label class="obrigatorio" for="cc_motivo">Motivo</label><select id="cc_motivo" class="form-control"><option value="">Escolha</option>${opcoes}</select></div>
            <div class="form-group"><label for="cc_texto">Detalhe do motivo</label><textarea id="cc_texto" class="form-control" rows="2" maxlength="500"></textarea></div>
            <div class="form-row"><div class="form-group col-sm-5"><label class="obrigatorio" for="cc_data">Data do cancelamento</label><input type="date" id="cc_data" class="form-control" value="${hoje()}"></div>
            <div class="form-group col-sm-7"><label class="obrigatorio" for="cc_plano">Plano financeiro</label><select id="cc_plano" class="form-control"><option value="">Escolha</option></select></div></div>
            <div class="custom-control custom-checkbox mb-2"><input type="checkbox" class="custom-control-input" id="cc_multa"><label class="custom-control-label" for="cc_multa">Cobrar multa</label></div>
            <div id="cc_multa_campos" class="form-row d-none">
                <div class="form-group col-sm-3"><label class="obrigatorio" for="cc_multa_valor">Valor</label><input id="cc_multa_valor" class="form-control" inputmode="decimal"></div>
                <div class="form-group col-sm-3"><label class="obrigatorio" for="cc_multa_venc">1º vencimento</label><input type="date" id="cc_multa_venc" class="form-control"></div>
                <div class="form-group col-sm-2"><label class="obrigatorio" for="cc_multa_parc">Parcelas</label><input type="number" min="1" max="24" value="1" id="cc_multa_parc" class="form-control"></div>
                <div class="form-group col-sm-4"><label class="obrigatorio" for="cc_multa_tipo">Tipo de recebimento</label><select id="cc_multa_tipo" class="form-control"><option value="">Escolha</option></select></div>
            </div></div>`,
        showCancelButton: true, confirmButtonText: "Cancelar contrato", confirmButtonColor: "#dc2626", cancelButtonText: "Voltar", focusCancel: true,
        didOpen: async () => {
            $("#cc_multa").on("change", function () { $("#cc_multa_campos").toggleClass("d-none", !this.checked); });
            carregarPlanos("#cc_plano");
            const tipos = await consultar("/tipo_recebimento/?limit=200&offset=0").catch(() => ({ data: [] }));
            $("#cc_multa_tipo").append((tipos.data || []).map((t) => `<option value="${t.codigo}">${escapar(t.nome || t.descricao || t.codigo)}</option>`).join(""));
        },
        preConfirm: () => {
            const erros = [];
            if (!$("#cc_motivo").val()) erros.push("Escolha o motivo.");
            if (!$("#cc_plano").val()) erros.push("Escolha o plano financeiro.");
            const multa = $("#cc_multa").is(":checked");
            if (multa && !(numeroBr($("#cc_multa_valor").val()) > 0)) erros.push("Informe o valor da multa.");
            if (multa && !$("#cc_multa_venc").val()) erros.push("Informe o vencimento da multa.");
            if (multa && !$("#cc_multa_tipo").val()) erros.push("Escolha o tipo de recebimento da multa.");
            if (erros.length) { Swal.showValidationMessage(erros.join(" ")); return false; }
            return {
                motivo_id: $("#cc_motivo").val(), motivo: $("#cc_texto").val(), data: $("#cc_data").val(), plano: $("#cc_plano").val(),
                multa: multa ? { valor: numeroBr($("#cc_multa_valor").val()), vencimento: $("#cc_multa_venc").val(), parcelas: $("#cc_multa_parc").val(), tipo_receb: $("#cc_multa_tipo").val() } : null,
            };
        },
    });
    if (!r.isConfirmed) return;
    concluir(await api_requisicao("POST", `/pedidos_venda/${codigo}/contrato/cancelar`, r.value), aoConcluir, "Não foi possível cancelar");
}

async function alterarStatus(codigo, listaStatus, aoConcluir) {
    const r = await Swal.fire({
        title: `Status do contrato ${codigo}`, input: "select", inputOptions: Object.fromEntries(listaStatus.map((s) => [s.codigo, s.descricao])),
        inputPlaceholder: "Escolha o status", inputValidator: (v) => (!v ? "Escolha um status." : undefined),
        showCancelButton: true, confirmButtonText: "Alterar status", cancelButtonText: "Voltar",
    });
    if (!r.isConfirmed) return;
    concluir(await api_requisicao("PUT", `/pedidos_venda/${codigo}/status`, { status: Number(r.value) }), aoConcluir, "Não foi possível alterar o status");
}

async function adendo(codigo, aoConcluir) {
    const r = await Swal.fire({
        icon: "question", title: `Adendo do contrato ${escapar(codigo)}`,
        html: `<p class="text-left">Cria um contrato em aberto ligado a este (adendo). Escolha o que copiar:</p>
            <div class="text-left">${[["ad_itens", "Itens e valores", true], ["ad_parcelas", "Parcelas (com os itens)", false], ["ad_partes", "Representante e testemunhas", true], ["ad_obs", "Observações", false]]
        .map(([id, t, c]) => `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="${id}" ${c ? "checked" : ""}><label class="custom-control-label" for="${id}">${t}</label></div>`).join("")}</div>`,
        showCancelButton: true, confirmButtonText: "Criar adendo", cancelButtonText: "Voltar",
        preConfirm: () => ({ itens: $("#ad_itens").is(":checked"), parcelas: $("#ad_parcelas").is(":checked"), partes: $("#ad_partes").is(":checked"), observacoes: $("#ad_obs").is(":checked") }),
    });
    if (!r.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/pedidos_venda/${codigo}/contrato/adendo`, r.value);
    if (!(await concluir(resultado, aoConcluir, "Não foi possível criar o adendo"))) return;
    abrirNovo(resultado.dados && resultado.dados.codigo, "Adendo criado");
}

async function abrirNovo(novo, titulo) {
    if (!novo) return;
    const abrir = await Swal.fire({ icon: "success", title: titulo, text: `Contrato ${novo}.`, showCancelButton: true, confirmButtonText: "Abrir o novo", cancelButtonText: "Continuar aqui" });
    if (abrir.isConfirmed) location.href = `${base()}/sales/details/${encodeURIComponent(novo)}`;
}

async function duplicar(codigo, aoConcluir, regras) {
    if (regras && regras.duplicar_desabilitado) return Swal.fire({ icon: "info", title: "Duplicar desativado", text: "A duplicação está desativada nos parâmetros do sistema (Vendas > \"Bloquear a duplicação de orçamentos\")." });
    const ok = await Swal.fire({ icon: "question", title: "Duplicar contrato", html: `Criar um contrato em aberto com os mesmos dados, itens e parcelas do contrato <b>${escapar(codigo)}</b>?`, showCancelButton: true, confirmButtonText: "Duplicar", cancelButtonText: "Voltar" });
    if (!ok.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/pedidos_venda/${codigo}/duplicar`, {});
    if (!(await concluir(resultado, aoConcluir, "Não foi possível duplicar"))) return;
    abrirNovo(resultado.dados && resultado.dados.codigo, "Duplicado");
}

/** Reajuste de um ou vários contratos: pede o percentual, mostra a prévia e só grava na confirmação. */
export async function reajustar(ids, aoConcluir) {
    if (!ids.length) return toastr["info"]("Marque na grid os contratos a reajustar.");
    const pedido = await Swal.fire({
        icon: "question", title: ids.length === 1 ? `Reajustar o contrato ${escapar(ids[0])}` : `Reajustar ${ids.length} contratos`,
        html: `<div class="text-left">
            <div class="form-row"><div class="form-group col-sm-5"><label class="obrigatorio" for="rj_perc">Percentual (%)</label><input id="rj_perc" class="form-control" inputmode="decimal" placeholder="Ex.: 4,62"></div>
            <div class="form-group col-sm-7"><label for="rj_indice">Índice (referência)</label><input id="rj_indice" class="form-control" maxlength="60" placeholder="Ex.: IPCA acumulado em 12 meses"></div></div>
            <div class="form-group"><label for="rj_data">Parcelas a vencer a partir de</label><input type="date" id="rj_data" class="form-control" value="${hoje()}"></div>
            <p class="small text-muted mb-0">O valor do contrato e as parcelas a vencer (e os títulos em aberto delas) mudam. Títulos pagos, parciais, em remessa ou agrupados não mudam.</p></div>`,
        showCancelButton: true, confirmButtonText: "Ver prévia", cancelButtonText: "Voltar",
        preConfirm: () => {
            const p = numeroBr($("#rj_perc").val());
            if (!p || !Number.isFinite(p)) { Swal.showValidationMessage("Informe o percentual."); return false; }
            return { ids, percentual: p, indice: $("#rj_indice").val().trim(), a_partir_de: $("#rj_data").val() };
        },
    });
    if (!pedido.isConfirmed) return;
    const previa = await api_requisicao("POST", "/pedidos_venda/contratos/reajuste/previa", pedido.value);
    if (!previa.ok) return avisarErroApi(previa, "Não foi possível calcular o reajuste");
    const d = previa.dados;
    const linhas = d.contratos.map((c) => (c.bloqueio
        ? `<tr class="text-muted"><td>${escapar(c.codigo)}</td><td colspan="4"><i class="fas fa-lock mr-1"></i>${escapar(c.bloqueio)}</td></tr>`
        : `<tr><td>${escapar(c.codigo)}</td><td class="text-right grid-numero">${moeda(c.valor_antes)}</td><td class="text-right grid-numero">${moeda(c.valor_depois)}</td>
            <td class="text-right">${c.parcelas.length} / ${c.titulos.length}</td><td class="small">${c.ignoradas.length ? escapar(c.ignoradas.map((x) => `${x.parcela}ª: ${x.motivo}`).join("; ")) : ""}</td></tr>`)).join("");
    const bloqueados = d.contratos.filter((c) => c.bloqueio).length;
    const conf = await Swal.fire({
        icon: bloqueados ? "warning" : "info", title: `Prévia do reajuste de ${String(d.percentual).replace(".", ",")}%`, width: 760,
        html: `<div class="table-responsive"><table class="table table-sm grid-padrao text-left"><thead><tr><th>Contrato</th><th class="text-right">Valor hoje</th><th class="text-right">Novo valor</th><th class="text-right">Parcelas / títulos</th><th>Não mudam</th></tr></thead><tbody>${linhas}</tbody></table></div>
            <p class="small text-left mb-0">Total: ${moeda(d.resumo.valor_antes)} → <b>${moeda(d.resumo.valor_depois)}</b> · ${d.resumo.parcelas} parcela(s) e ${d.resumo.titulos} título(s) em aberto.${bloqueados ? ` <b class="text-danger">${bloqueados} contrato(s) não podem ser reajustados: desmarque-os para continuar.</b>` : ""}</p>`,
        showCancelButton: true, confirmButtonText: "Reajustar", cancelButtonText: "Voltar", showConfirmButton: !bloqueados,
    });
    if (!conf.isConfirmed) return;
    concluir(await api_requisicao("POST", "/pedidos_venda/contratos/reajuste", pedido.value), aoConcluir, "Não foi possível reajustar");
}

async function renovar(codigo, aoConcluir, regras, r) {
    const fim = r && r.fim_vigencia;
    const inicio = fim ? new Date(new Date(`${fim}T12:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10) : "";
    const pedido = await Swal.fire({
        icon: "question", title: `Renovar o contrato ${escapar(codigo)}`, width: 600,
        html: `<div class="text-left">
            <p class="small">Cria o contrato da nova vigência, com os mesmos itens, periodicidade, dia de vencimento e partes, e marca este como renovado.</p>
            <div class="form-row"><div class="form-group col-6"><label class="obrigatorio" for="rn_inicio">Início</label><input type="date" id="rn_inicio" class="form-control" value="${inicio}"></div>
            <div class="form-group col-6"><label for="rn_fim">Fim</label><input type="date" id="rn_fim" class="form-control"><small class="ajuda">Vazio = a mesma duração do atual.</small></div></div>
            <div class="form-row"><div class="form-group col-5"><label for="rn_perc">Reajuste (%)</label><input id="rn_perc" class="form-control" inputmode="decimal" placeholder="0 = valores atuais"></div>
            <div class="form-group col-7"><label for="rn_indice">Índice (referência)</label><input id="rn_indice" class="form-control" maxlength="60"></div></div>
            ${regras && regras.criar_titulos_ao_aprovar ? '<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="rn_titulos"><label class="custom-control-label" for="rn_titulos">Já gerar os títulos a receber das parcelas novas</label></div>' : '<p class="small text-muted mb-0">Os títulos do contrato novo são gerados ao aprová-lo (se a empresa gerar títulos ao aprovar).</p>'}
            </div>`,
        showCancelButton: true, confirmButtonText: "Renovar", cancelButtonText: "Voltar",
        preConfirm: () => {
            if (!$("#rn_inicio").val()) { Swal.showValidationMessage("Informe o início da nova vigência."); return false; }
            return { inicio: $("#rn_inicio").val(), fim: $("#rn_fim").val(), percentual: numeroBr($("#rn_perc").val()) || 0, indice: $("#rn_indice").val().trim(), gerar_titulos: $("#rn_titulos").is(":checked") };
        },
    });
    if (!pedido.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/pedidos_venda/${codigo}/contrato/renovar`, pedido.value);
    if (!(await concluir(resultado, aoConcluir, "Não foi possível renovar"))) return;
    if (resultado.dados && resultado.dados.aviso) toastr["info"](resultado.dados.aviso);
    abrirNovo(resultado.dados && resultado.dados.codigo, "Contrato renovado");
}

function titulos(r) {
    const prefixo = String(r.codigo).padStart(9, "0");
    abrirTelaFiltrada({
        chave: "recebimentos", rota: "financial/receipts",
        condicao: { op: "E", itens: [{ campo: "documento", operador: "comeca", valor: `${prefixo}/` }] },
        filtros: { situacao: "todos" },
    });
}

function historicoCliente(r) {
    const $m = janela("Histórico do cliente", escapar(r.cliente_nome || `Cliente ${r.cliente_codigo}`), "modal-lg");
    listaPaginada({
        $m, titulo: "Histórico do cliente", url: `/cliente/${encodeURIComponent(r.cliente_codigo)}/historicos`, vazio: "Nenhum histórico registrado.",
        desenhar: (h) => cartao(`<strong>${dataBr(h.data)} ${escapar(h.hora || "")}</strong><span class="grid-subtitulo">${[h.tipo ? escapar(h.tipo) : "", h.usuario ? `por ${escapar(h.usuario)}` : ""].filter(Boolean).join(" · ")}</span>`, escapar(h.mensagem || "")),
    });
}

/**
 * Liga os itens "data-acao-contrato" (grid e prévia). registro(codigo) devolve a linha conhecida (com cliente e vigência);
 * regras() as regras da tela; listaStatus() os status ativos; aoConcluir() recarrega a grid e a prévia.
 */
export function ligarAcoesContrato({ regras, registro, listaStatus, aoConcluir }) {
    $(document).on("click", "[data-acao-contrato]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-contrato");
        const codigo = $(this).data("codigo");
        const r = registro(codigo) || { codigo };
        switch (acao) {
            case "aprovar": aprovar(codigo, regras(), aoConcluir); break;
            case "autorizar": autorizar(codigo, regras(), aoConcluir); break;
            case "carne": carne([codigo]); break;
            case "reprovar": case "finalizar": case "estornar": situacaoSimples(acao, codigo, aoConcluir, regras()); break;
            case "cancelar": cancelar(codigo, aoConcluir); break;
            case "status": alterarStatus(codigo, listaStatus(), aoConcluir); break;
            case "adendo": adendo(codigo, aoConcluir); break;
            case "duplicar": duplicar(codigo, aoConcluir, regras()); break;
            case "reajustar": reajustar([codigo], aoConcluir); break;
            case "renovar": renovar(codigo, aoConcluir, regras(), r); break;
            case "assinatura": abrirAssinatura({ codigo, aoConcluir }); break;
            case "imprimir": window.open(`${base()}/general/sales_contracts/pdf/${encodeURIComponent(codigo)}`, "_blank", "noopener"); break;
            case "imprimir-modelo": imprimirComModelo(codigo); break;
            case "observacoes": observacoes(codigo, aoConcluir); break;
            case "historico-status": historicoStatus(codigo); break;
            case "titulos": titulos(r); break;
            case "historico-cliente": historicoCliente(r); break;
            case "frequencia": frequenciaContrato(codigo); break;
            case "transferir": location.href = `${base()}/pedagogia/cadastros/transferencias/create?contrato=${encodeURIComponent(codigo)}`; break;
            default: break;
        }
    });
}

export { PERIODOS };
