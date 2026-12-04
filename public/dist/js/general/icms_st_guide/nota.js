import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../helpers/buscas/financeiro.js";
import { configBuscaFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { escapar, moeda, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Guia ICMS-ST de uma nota de compra (GET/POST /guia_icms_st/:nota, DELETE /guia_icms_st/:nota/pagamentos), como o
 * TFRM_CadastroItensGuiaSubstituicaoTributaria do desktop: o ICMS-ST e a alíquota da guia por item (só os itens
 * livres; os já num pagamento e os da nota/SPED ficam só para consulta), o total, o pagamento novo (opcional; 115.02)
 * e os pagamentos gerados, com a exclusão (115.04).
 */

const codigo = Number($(".tela").data("codigo"));
const p2 = (n) => String(n).padStart(2, "0");
const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const competenciaDe = (iso) => (iso ? `${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");
const num = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
let dados = null;
let alterado = false;

const BUSCAS = {
    fornecedor: { config: () => configBuscaFornecedor({ titulo: "Fornecedor da guia" }), texto: textoFornecedor },
    tipo_pagamento: {
        config: () => ({ titulo: "Tipo de pagamento", endpoint: "/tipo_recebimento/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }) }),
        texto: (r) => `${r.codigo} - ${r.nome}`,
    },
    plano: { config: () => configBuscaPlanoFinanceiro(), texto: textoPlanoFinanceiro },
    centro: { config: () => configBuscaCentroCusto(), texto: textoCentroCusto },
};

function seloItem(i) {
    if (i.titulo) return `<span class="selo-item pago" title="No pagamento ${i.titulo}">Pagamento ${escapar(i.documento || i.titulo)}</span>`;
    if (i.vinculo_orfao) return '<span class="selo-item orfao" title="O título ligado a este item não existe mais">Título excluído</span>';
    if (!i.editavel) return `<span class="selo-item">Da ${escapar(i.origem_nome.toLowerCase())}</span>`;
    return i.tem_linha ? '<span class="selo-item">Guia sem pagamento</span>' : "";
}

function desenharItens() {
    $("#itens").html(dados.itens.map((i, k) => `
        <tr class="${i.editavel ? "" : "travado"} ${i.valor_guia > 0 ? "com-valor" : ""}" data-k="${k}">
            <td class="text-right">${i.item}</td>
            <td><div class="grid-titulo">${escapar(i.produto)} - ${escapar(i.descricao)}</div>${i.qtde_utilizada ? `<div class="grid-subtitulo">Já utilizado na recuperação: ${num(i.qtde_utilizada, 3)}</div>` : ""}</td>
            <td class="text-right col-detalhe text-nowrap">${num(i.quantidade, 3)} ${escapar(i.unidade)}</td>
            <td class="text-right col-detalhe text-nowrap">${moeda(i.total)}</td>
            <td class="text-right col-detalhe text-nowrap">${moeda(i.valor_icms)}</td>
            <td class="text-right col-detalhe text-nowrap">${moeda(i.valor_st_nota)}</td>
            <td class="text-right">${i.editavel ? `<input type="text" class="form-control form-control-sm campo-aliq" inputmode="decimal" value="${num(i.aliquota_guia)}" aria-label="Alíquota ST do item ${i.item}">` : num(i.aliquota_guia)}</td>
            <td class="text-right">${i.editavel ? `<input type="text" class="form-control form-control-sm campo-valor" inputmode="decimal" value="${num(i.valor_guia)}" aria-label="ICMS-ST da guia do item ${i.item}">` : moeda(i.valor_guia)}</td>
            <td>${seloItem(i)}</td>
        </tr>`).join("") || '<tr><td colspan="9" class="text-muted">A nota não tem produtos.</td></tr>');
    recalcular();
}

/** Itens livres com os valores digitados (null quando algum está inválido). */
function itensDigitados() {
    const lista = [];
    let invalido = false;
    $("#itens tr[data-k]").each(function () {
        const i = dados.itens[Number(this.dataset.k)];
        if (!i.editavel) return;
        const valor = lerNumero($(this).find(".campo-valor").val());
        const aliquota = lerNumero($(this).find(".campo-aliq").val());
        const ruim = !Number.isFinite(valor) || valor < 0 || !Number.isFinite(aliquota) || aliquota < 0 || aliquota > 99.99;
        $(this).find(".campo-valor, .campo-aliq").toggleClass("is-invalid", ruim);
        if (ruim) invalido = true;
        $(this).toggleClass("com-valor", valor > 0);
        lista.push({ item: i.item, produto: i.produto, valor: Math.round(valor * 100) / 100, aliquota: Math.round(aliquota * 100) / 100 });
    });
    return invalido ? null : lista;
}

function recalcular() {
    const itens = itensDigitados() || [];
    const total = itens.reduce((s, i) => s + i.valor, 0);
    $("#total_guia").text(moeda(total));
    $("#total_titulos").text(moeda(dados.totais.em_titulos));
    $("#btnGravar").prop("disabled", !dados.itens.some((i) => i.editavel));
    return total;
}

function desenharNota() {
    const n = dados.nota;
    $("#titulo_nota").text(`nota ${n.numero_nf}`);
    $("#dados_nota").html(`<div class="row">
        <div class="col-12 col-md-5"><div class="small text-muted">Fornecedor</div><div><b>${escapar(n.nome || "")}</b>${n.uf ? ` · ${escapar(n.uf)}` : ""}</div></div>
        <div class="col-6 col-md-2"><div class="small text-muted">Série / número</div><div>${escapar(n.serie || "")}-${escapar(n.numero_nf)}</div></div>
        <div class="col-6 col-md-2"><div class="small text-muted">Emissão</div><div>${escapar(dataBr(n.emissao))}</div></div>
        <div class="col-6 col-md-2"><div class="small text-muted">Total da nota</div><div>${moeda(n.total)}</div></div>
        <div class="col-6 col-md-1"><div class="small text-muted">Código</div><div>${n.codigo}</div></div>
    </div>`);
    $("#aviso_orfaos").toggleClass("d-none", !dados.orfaos)
        .text(dados.orfaos ? `${dados.orfaos} item(ns) estavam ligados a um título que já foi excluído no Contas a pagar: eles voltaram a ficar livres para uma guia nova.` : "");
}

function desenharPagamentos() {
    const lista = dados.pagamentos;
    if (!lista.length) { $("#pagamentos").html('<p class="text-muted mb-0">Nenhum pagamento gerado para esta nota.</p>'); return; }
    $("#pagamentos").html(`${lista.map((p) => `
        <div class="pagamento-guia d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
            <div>
                <div><b>Título ${p.codigo}</b> · ${escapar(p.documento)} · <b>${moeda(p.valor)}</b> ${p.pago ? '<span class="selo-item pago">Pago</span>' : '<span class="selo-item">Em aberto</span>'}</div>
                <div class="small text-muted">Vencimento ${escapar(dataBr(p.vencimento))} · competência ${escapar(p.competencia || "")} · ${escapar(p.fornecedor_nome || `fornecedor ${p.fornecedor}`)}
                    ${p.plano_nome ? ` · ${escapar(p.plano_nome)}` : ""}${p.tipo_pagamento_nome ? ` · ${escapar(p.tipo_pagamento_nome)}` : ""}</div>
            </div>
            <button type="button" class="btn btn-sm btn-outline-danger btn-excluir-pagamento" data-titulo="${p.codigo}" ${p.pago ? 'disabled title="Título pago: estorne a baixa em Pagamentos antes"' : ""}><i class="fas fa-trash-alt mr-1"></i>Excluir</button>
        </div>`).join("")}
        ${lista.length > 1 ? '<button type="button" class="btn btn-sm btn-outline-danger btn-excluir-pagamento" data-titulo="">Excluir todos</button>' : ""}`);
}

function preencherPagamento(sugestao) {
    $("#pg_empresa").val(String(sugestao.empresa || ""));
    const hoje = hojeIso();
    $("#pg_lancamento").val(hoje);
    $("#pg_vencimento").val(hoje);
    $("#pg_competencia").val(competenciaDe(hoje));
    const definir = (campo, cod, nome) => { $(`#pg_${campo}`).val(cod || ""); $(`#pg_${campo}_texto`).val(cod ? `${cod} - ${nome || ""}` : ""); };
    definir("fornecedor", sugestao.fornecedor, sugestao.fornecedor_nome);
    definir("tipo_pagamento", sugestao.tipo_pagamento, sugestao.tipo_pagamento_nome);
    definir("plano", sugestao.plano, sugestao.plano_nome);
    definir("centro", sugestao.centro, sugestao.centro_nome);
}

async function carregar() {
    const r = await consultarApi(`/guia_icms_st/${codigo}`);
    if (!r.ok) {
        $("#dados_nota").html(`<p class="text-danger mb-0">${escapar(String(r.mensagem || "Não foi possível carregar a nota.").replace(/<[^>]+>/g, " "))}</p>`);
        $("#pagamentos").html("");
        return false;
    }
    dados = r.dados;
    desenharNota();
    desenharItens();
    desenharPagamentos();
    alterado = false;
    return true;
}

const negar = (aviso) => Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso });

async function gravar() {
    const itens = itensDigitados();
    if (!itens) { toastr["warning"]("Confira os valores destacados (ICMS-ST não negativo; alíquota de 0 a 99,99)."); return; }
    const total = itens.reduce((s, i) => s + i.valor, 0);
    if (!(total > 0)) { toastr["warning"]("Informe o valor do ICMS-ST a recolher em ao menos um item."); return; }
    const gerar = $("#gerar_pagamento").is(":checked");
    if (gerar && avisoPermissao("gerar")) { negar(avisoPermissao("gerar")); return; }
    const corpo = { itens, gerar_pagamento: gerar };
    if (gerar) {
        corpo.pagamento = {
            empresa: $("#pg_empresa").val(), lancamento: $("#pg_lancamento").val(), vencimento: $("#pg_vencimento").val(), competencia: $("#pg_competencia").val().trim(),
            fornecedor: $("#pg_fornecedor").val(), tipo_pagamento: $("#pg_tipo_pagamento").val(), plano: $("#pg_plano").val(), centro: $("#pg_centro").val(),
        };
        const faltando = [["empresa", "a empresa"], ["lancamento", "a data de lançamento"], ["vencimento", "o vencimento"], ["competencia", "a competência"], ["fornecedor", "o fornecedor"], ["tipo_pagamento", "o tipo de pagamento"], ["plano", "o plano financeiro"]]
            .filter(([k]) => !corpo.pagamento[k]).map(([, t]) => t);
        if (faltando.length) { toastr["warning"](`Informe ${faltando.join(", ")}.`); return; }
        if (!/^(0[1-9]|1[0-2])\/\d{4}$/.test(corpo.pagamento.competencia)) { toastr["warning"]("Informe a competência como MM/AAAA."); return; }
    }
    const ok = await Swal.fire({
        icon: "question", title: "Guia ICMS-ST",
        text: gerar ? `Confirma a geração do pagamento de ${moeda(total)} referente à guia ICMS-ST?` : `Confirma o total de ${moeda(total)} referente à guia ICMS-ST?`,
        showCancelButton: true, confirmButtonText: gerar ? "Gerar pagamento" : "Gravar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!ok.isConfirmed) return;
    const $b = $("#btnGravar").prop("disabled", true);
    const r = await api_requisicao("POST", `/guia_icms_st/${codigo}`, corpo);
    $b.prop("disabled", false);
    if (!r.ok) { avisarErroApi(r, "Gravar a guia"); return; }
    toastr["success"](r.dados.message);
    $("#gerar_pagamento").prop("checked", false).trigger("change");
    await carregar();
}

async function excluirPagamento(titulo) {
    if (avisoPermissao("excluir")) { negar(avisoPermissao("excluir")); return; }
    const alvo = titulo ? dados.pagamentos.filter((p) => p.codigo === Number(titulo)) : dados.pagamentos;
    const total = alvo.reduce((s, p) => s + p.valor, 0);
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir pagamento",
        html: `Excluir ${alvo.length === 1 ? `o título <b>${alvo[0].codigo}</b>` : `os <b>${alvo.length}</b> títulos`} de <b>${moeda(total)}</b> da guia ICMS-ST?<br>Os itens ligados ficam com o ICMS-ST zerado e livres para uma guia nova.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/guia_icms_st/${codigo}/pagamentos`, { titulos: titulo ? [Number(titulo)] : [] });
    if (!r.ok) { avisarErroApi(r, "Excluir o pagamento"); return; }
    toastr["success"](r.dados.message);
    await carregar();
}

$(async function () {
    const op = await consultarApi("/guia_icms_st/opcoes");
    if (op.ok) $("#pg_empresa").html(`<option value="">Escolha</option>${op.dados.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join("")}`);
    if (!(await carregar())) return;
    preencherPagamento(dados.sugestao);
    iniciarHistorico({ tabela: "recuperacao_st", registroId: codigo });

    $("#itens").on("input", "input", () => { alterado = true; recalcular(); });
    $("#itens").on("blur", ".campo-valor, .campo-aliq", function () { const n = lerNumero(this.value); if (Number.isFinite(n) && n >= 0) this.value = num(n); });
    $("#gerar_pagamento").on("change", function () {
        if (this.checked && avisoPermissao("gerar")) { this.checked = false; negar(avisoPermissao("gerar")); return; }
        $("#campos_pagamento").toggleClass("d-none", !this.checked);
    });
    $("#pg_vencimento").on("change", function () { if (this.value) $("#pg_competencia").val(competenciaDe(this.value)); }); // como o desktop
    $(".btn-buscar").on("click", function () {
        const campo = this.dataset.campo;
        const b = BUSCAS[campo];
        abrirBusca({ ...b.config(), aoSelecionar: (r) => { $(`#pg_${campo}`).val(r.codigo); $(`#pg_${campo}_texto`).val(b.texto(r)); } });
    });
    $(".btn-limpar").on("click", function () { $(`#pg_${this.dataset.campo}, #pg_${this.dataset.campo}_texto`).val(""); });
    $("#btnGravar").on("click", gravar);
    $("#pagamentos").on("click", ".btn-excluir-pagamento", function () { excluirPagamento(this.dataset.titulo); });
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });
});
