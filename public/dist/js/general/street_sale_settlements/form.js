import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { itemColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar, moeda, base } from "../../helpers/acoes_registro.js";
import { calcular, numero } from "./utils/calculo.js";
import { executarAcao } from "./utils/acoes.js";

/*
 * Acerto de Venda Ambulante (TForm_CompAcertoVendaAmbulante do desktop): data, vendedor e setor; os produtos do setor
 * com o estoque levado, a contagem do que voltou e o desconto; as despesas e créditos (Outros dados); os totais e o
 * saldo final, calculados enquanto se digita. Finalizado ou faturado: só as despesas e a observação mudam, como no desktop.
 */

const CODIGO = Number($("#tela_acerto").data("codigo")) || 0;
const n2 = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nq = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

let opcoes = { setores: [], despesas: [], situacoes: {} };
let acerto = null;
let produtos = [];
let despesas = [];
let travado = false; // finalizado ou faturado: só despesas e observação

function desenharProdutos() {
    const filtro = $("#busca_produto").val().trim().toUpperCase();
    $("#tabela_produtos tbody").html(produtos.length ? produtos.map((p, i) => `
        <tr data-indice="${i}" class="${filtro && !(`${p.produto} ${p.descricao} ${p.codigo_barras}`.toUpperCase().includes(filtro)) ? "d-none" : ""}">
            <td>${escapar(p.produto)}${p.codigo_barras ? `<div class="text-muted small">${escapar(p.codigo_barras)}</div>` : ""}</td>
            <td>${escapar(p.descricao)}${p.preco <= 0 ? ' <span class="badge badge-warning">sem preço</span>' : ""}</td>
            <td class="text-right">${nq(p.estoque)}</td>
            <td><input type="text" class="form-control form-control-sm campo-produto" data-campo="contagem" inputmode="decimal" value="${nq(p.contagem)}" ${travado ? "disabled" : ""} aria-label="Contagem de ${escapar(p.descricao)}"></td>
            <td class="text-right col-quantidade"></td>
            <td class="text-right">${n2(p.preco)}</td>
            <td><input type="text" class="form-control form-control-sm campo-produto" data-campo="desconto" inputmode="decimal" value="${n2(p.desconto)}" ${travado ? "disabled" : ""} aria-label="Desconto de ${escapar(p.descricao)}"></td>
            <td class="text-right col-total"></td>
        </tr>`).join("") : '<tr><td colspan="8" class="text-muted text-center py-3">Escolha o setor para ver os produtos com estoque.</td></tr>');
}

function desenharDespesas() {
    $("#tabela_despesas tbody").html(despesas.length ? despesas.map((d, i) => `
        <tr data-indice="${i}">
            <td>${escapar(d.descricao)}</td>
            <td><span class="small ${d.sinal === "N" ? "text-danger" : "text-success"}">${d.sinal === "N" ? "Negativa (−)" : "Positiva (+)"}</span></td>
            <td><input type="text" class="form-control form-control-sm campo-despesa" inputmode="decimal" value="${d.valor ? n2(d.valor) : ""}" placeholder="0,00" aria-label="Valor de ${escapar(d.descricao)}"></td>
        </tr>`).join("") : '<tr><td colspan="3" class="text-muted">Nenhuma despesa cadastrada em Composição de Venda Ambulante.</td></tr>');
}

/** Recalcula e mostra quantidades, totais e saldo. Devolve o cálculo. */
function atualizarTotais() {
    const manuais = { total_produtos: numero($("#total_produtos").val()), total_descontos: numero($("#total_descontos").val()) };
    const c = calcular(produtos, despesas, manuais);
    c.linhas.forEach((l, i) => {
        const $tr = $(`#tabela_produtos tr[data-indice="${i}"]`);
        $tr.find(".col-quantidade").text(nq(l.quantidade));
        $tr.find(".col-total").text(n2(l.total));
        $tr.toggleClass("vendido", l.total > 0).toggleClass("erro", l.estoque > 0 && l.contagem > l.estoque);
    });
    const vendidos = c.linhas.filter((l) => l.total > 0).length;
    $("#resumo_produtos").text(produtos.length ? `· ${produtos.length} produto(s), ${vendidos} vendido(s)` : "");
    if (!travado) {
        $("#total_produtos, #total_descontos").prop("disabled", c.comVenda);
        if (c.comVenda) { $("#total_produtos").val(n2(c.totalProdutos)); $("#total_descontos").val(n2(c.totalDescontos)); }
        $("#ajuda_totais").text(c.comVenda ? "Calculados pelos produtos vendidos." : "Sem produto vendido: informe os totais, como no desktop.");
    }
    const liquido = travado ? acerto.total_liquido : c.liquido;
    const saldo = travado ? Math.round((acerto.total_liquido + c.outros) * 100) / 100 : c.saldo;
    $("#total_liquido").text(moeda(liquido));
    $("#total_outros").text(moeda(c.outros)).toggleClass("saldo-negativo", c.outros < 0);
    $("#saldo_final").text(moeda(saldo)).toggleClass("saldo-negativo", saldo < 0);
    return c;
}

async function carregarProdutos() {
    const setor = $("#acerto_setor").val();
    if (!setor) { produtos = []; desenharProdutos(); atualizarTotais(); return; }
    const r = await consultarApi("/acerto_ambulante/produtos", { setor, acerto: CODIGO || "" });
    if (!r.ok) { avisarErroApi(r, "Produtos do setor"); return; }
    produtos = r.dados.data.map((p) => ({ ...p, contagem: Number(p.contagem), desconto: Number(p.desconto) || 0 }));
    desenharProdutos();
    atualizarTotais();
}

function aplicarSituacao() {
    travado = !!acerto && acerto.situacao !== "A";
    $(".campo-cabecalho").prop("disabled", travado);
    $("#total_produtos, #total_descontos").prop("disabled", travado);
    if (acerto) {
        $("#selo_situacao").html(`<span class="selo-acerto ${escapar(acerto.situacao)}">${escapar(acerto.situacao_nome)}</span>`);
        $("#aviso_situacao").toggleClass("d-none", !travado)
            .text(travado ? `Acerto ${acerto.situacao_nome.toLowerCase()}: só as despesas e a observação podem mudar, como no SAX desktop.${acerto.acoes.estornar ? " Para mudar os produtos, estorne a finalização." : ""}` : "");
        $("#btnFinalizar").toggleClass("d-none", !acerto.acoes.finalizar);
        $("#btnEstornar").toggleClass("d-none", !acerto.acoes.estornar);
        $("#grupo_relatorios").removeClass("d-none");
    }
}

async function carregar() {
    const [o, a] = await Promise.all([consultarApi("/acerto_ambulante/opcoes"), CODIGO ? consultarApi(`/acerto_ambulante/${CODIGO}`) : Promise.resolve(null)]);
    if (!o.ok) { avisarErroApi(o, "Acerto de venda ambulante"); return; }
    opcoes = o.dados;
    if (a && !a.ok) { avisarErroApi(a, "Acerto de venda ambulante"); return; }
    acerto = a ? a.dados : null;
    $("#acerto_setor").html(`<option value="">Escolha o setor</option>${opcoes.setores.map((s) => `<option value="${s.codigo}">${escapar(s.texto)}</option>`).join("")}`);
    if (acerto) {
        if (!opcoes.setores.some((s) => s.codigo === acerto.setor)) $("#acerto_setor").append(`<option value="${acerto.setor}">${escapar(`${acerto.setor} / ${acerto.setor_nome || ""}`)} (inativo)</option>`);
        $("#acerto_data").val(acerto.data);
        $("#acerto_vendedor").val(acerto.vendedor);
        $("#acerto_vendedor_texto").val(`${acerto.vendedor} - ${acerto.vendedor_nome || ""}`);
        $("#acerto_setor").val(acerto.setor);
        $("#acerto_observacao").val(acerto.observacao);
        $("#total_produtos").val(n2(acerto.total_produtos));
        $("#total_descontos").val(n2(acerto.total_descontos));
        produtos = acerto.produtos.map((p) => ({ ...p }));
        despesas = acerto.despesas.map((d) => ({ ...d }));
    } else {
        $("#acerto_data").val(hoje());
        despesas = opcoes.despesas.map((d) => ({ ...d, valor: 0 }));
    }
    aplicarSituacao();
    desenharProdutos();
    desenharDespesas();
    atualizarTotais();
}

async function gravar() {
    const c = atualizarTotais();
    const faltam = [];
    if (!travado) {
        if (!$("#acerto_data").val()) faltam.push("a data");
        if (!$("#acerto_vendedor").val()) faltam.push("o vendedor");
        if (!$("#acerto_setor").val()) faltam.push("o setor");
    }
    if (faltam.length) { toastr["warning"](`Informe ${faltam.join(", ")}.`); return; }
    if (!travado && c.linhas.some((l) => l.estoque > 0 && l.contagem > l.estoque)) { toastr["warning"]("A contagem não pode ser maior que o estoque no setor (linhas em vermelho)."); return; }
    const corpo = {
        data: $("#acerto_data").val(), vendedor: $("#acerto_vendedor").val(), setor: $("#acerto_setor").val(), observacao: $("#acerto_observacao").val(),
        total_produtos: $("#total_produtos").val(), total_descontos: $("#total_descontos").val(),
        produtos: produtos.map((p) => ({ produto: p.produto, contagem: p.contagem, desconto: p.desconto })),
        despesas: despesas.map((d) => ({ codigo: d.codigo, valor: d.valor })),
    };
    const r = await api_requisicao(CODIGO ? "PUT" : "POST", `/acerto_ambulante/${CODIGO || ""}`, corpo);
    if (!r.ok) { avisarErroApi(r, "Gravar o acerto"); return; }
    (r.dados.avisos || []).forEach((m) => toastr["warning"](m));
    toastr["success"](r.mensagem);
    if (!CODIGO) { location.href = `${base()}/general/street_sale_settlements/edit/${r.dados.codigo}`; return; }
    await carregar();
}

$(async function () {
    await carregar();
    $("#btnVendedor").on("click", () => abrirBusca({
        titulo: "Selecionar vendedor", endpoint: "/colaborador/", params: { ativo: "S" }, placeholder: "Nome, apelido ou código", ordem: { campo: "nome", ordem: "asc" },
        item: itemColaborador, aoSelecionar: (v) => { $("#acerto_vendedor").val(v.codigo); $("#acerto_vendedor_texto").val(textoColaborador(v)); },
    }));
    $("#acerto_setor").on("change", carregarProdutos);
    $("#busca_produto").on("input", desenharProdutos);
    $("#busca_produto").on("input", atualizarTotais);
    $("#tabela_produtos").on("change", ".campo-produto", function () {
        const i = Number($(this).closest("tr").data("indice"));
        const campo = $(this).data("campo");
        const v = numero($(this).val(), campo === "contagem" ? produtos[i].estoque : 0);
        if (!Number.isFinite(v) || (campo === "desconto" && v < 0)) { toastr["warning"]("Informe um número válido."); $(this).val(campo === "contagem" ? nq(produtos[i].contagem) : n2(produtos[i].desconto)); return; }
        produtos[i][campo] = v;
        $(this).val(campo === "contagem" ? nq(v) : n2(v));
        if (campo === "contagem" && produtos[i].estoque > 0 && v > produtos[i].estoque) toastr["warning"]("A contagem não pode ser maior que a quantidade do estoque no setor.");
        atualizarTotais();
    });
    $("#tabela_despesas").on("change", ".campo-despesa", function () {
        const i = Number($(this).closest("tr").data("indice"));
        const v = numero($(this).val());
        if (!Number.isFinite(v) || v < 0) { toastr["warning"]("Informe um valor válido."); $(this).val(despesas[i].valor ? n2(despesas[i].valor) : ""); return; }
        despesas[i].valor = v;
        $(this).val(v ? n2(v) : "");
        atualizarTotais();
    });
    $("#total_produtos, #total_descontos").on("change", function () { const v = numero($(this).val()); $(this).val(Number.isFinite(v) ? n2(v) : ""); atualizarTotais(); });
    $("#btnGravar").on("click", gravar);
    if (CODIGO) iniciarHistorico({ tabela: "acerto_venda_ambulante", registroId: CODIGO });
    $("#btnFinalizar, #btnEstornar").on("click", async function () {
        if (await executarAcao(this.id === "btnFinalizar" ? "finalizar" : "estornar", acerto)) await carregar();
    });
});
