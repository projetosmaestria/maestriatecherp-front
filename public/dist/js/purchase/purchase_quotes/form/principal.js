import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaFornecedor, nomeFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaRetrabalho, textoRetrabalho } from "../../../helpers/buscas/retrabalho.js";
import { buscarServico, textoServico } from "../../../helpers/buscas/servico.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { SITUACOES, corStatus } from "../utils/listagem.js";
import { imprimirOrcamentos } from "../utils/impressao.js";
import { itensMenu, ligarAcoesCompra, urlRegistro, avisarQueVirouPedido } from "../utils/acoes.js";

/*
 * Compras > Orçamentos de compra: formulário único (create/edit/view) do orçamento de compra (cad_comp, pro_comp e
 * par_comp; serviços em ser_comp). Compras > Pedidos de compra usa a mesma tela só para visualizar (data-tipo="pedido" na .tela). Os totais são recalculados pela API ao gravar; aqui servem para mostrar e gerar as parcelas.
 * Na visualização, cada produto mostra a última compra e, ao tocar, as compras anteriores e o giro.
 */

const urlBase = () => window.base_url || "";
// Tela de orçamentos ou de pedidos (o pedido só é visualizado; nasce de um orçamento aprovado ou finalizado)
const TIPO_TELA = $(".tela").data("tipo") === "pedido" ? "pedido" : "orcamento";
let modo = "create";
let alterado = false;
let itens = [];               // [{ produto, nome, unidades, item_unidade, quantidade, unitario, desconto, complemento, info }]
let servicos = [];            // [{ servico, nome, grupo, quantidade, unitario, desconto (R$ da linha), aprovado A|R }]
let parcelas = [];            // [{ vencimento, valor }]
let parcelasManuais = false;  // parcelas gravadas ou mexidas pelo usuário: não regerar sozinho
let ajusteManual = false;     // o usuário editou vencimento ou valor de alguma parcela
let dataBase = hoje();        // data do orçamento, base dos vencimentos
// Parâmetros do desktop (GET /orcamentos_compra/padroes): base dos vencimentos (DATA_PARCELAS_PEDIDO_COMPRA), unitário
// zerado (UNIT_ZERADO), produto inativo (VER_INATIVO) e repetido (VER_REPETIDO / AGRUPA_PRODUTOS_VENDA). A API confere de novo.
let regras = { data_parcelas: "DATA_CADASTRO", permitir_unitario_zero: false, bloquear_inativo: false, bloquear_repetido: false, agrupar_repetidos: false };
let setores = [];
let formas = [];

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function hoje() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function dataIso(d) {
    const texto = String(d || "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(texto) && texto > "1900-01-01" ? texto : "";
}

const dataBr = (d) => (dataIso(d) ? dataIso(d).split("-").reverse().join("/") : "");

function somarDias(iso, dias) {
    const [a, m, d] = iso.split("-").map(Number);
    const data = new Date(a, m - 1, d + dias);
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}

const arred = (v) => Math.round((Number(v) || 0) * 100) / 100;
const moeda = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const valorTexto = (v, casas = 2) => (parseFloat(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: casas });
const qtdTexto = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });

// "1.234,56" -> 1234.56 (aceita também "1234.56")
// "3.000" (milhar, como a quantidade é mostrada) vale 3000; "3,5" e "3.5" valem 3,5.
function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    const milhar = !limpo.includes(",") && /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(limpo);
    return parseFloat(limpo.includes(",") || milhar ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}

// ---------- Campos de busca ----------

function campoBusca(id, { valor, texto }) {
    $(`#${id}_id`).val(valor ?? "");
    $(`#${id}-texto`).text(texto || "").removeClass("is-invalid");
}

function configCampo(id, formatar, depois) {
    return {
        aoSelecionar: (r) => { campoBusca(id, formatar(r)); alterado = true; if (depois) depois(r); },
        aoLimpar: () => { campoBusca(id, { valor: "", texto: "" }); alterado = true; if (depois) depois(null); },
        temValor: () => !!$(`#${id}_id`).val(),
    };
}

function mostrarFornecedor(f) {
    if (!f) {
        $("#fornecedor_info").addClass("d-none").text("");
        return;
    }
    const razao = textoValido(f.razao_social);
    const partes = [razao && razao !== nomeFornecedor(f) ? razao : "", f.cnpj, [f.cidade, f.estado].filter(Boolean).join("/")].filter(Boolean);
    $("#fornecedor_info").toggleClass("d-none", !partes.length).text(partes.join(" · "));
}

function itemColaborador(r) {
    return { codigo: r.codigo, titulo: r.nome, subtitulo: r.apelido && r.apelido !== r.nome ? r.apelido : "", detalhes: [{ icone: "fa-envelope", texto: r.email }] };
}

const BUSCAS = {
    // Busca de fornecedor única do projeto (helpers/buscas/fornecedor.js)
    fornecedor: () => abrirBusca({
        ...configBuscaFornecedor({ titulo: "Fornecedor" }),
        ...configCampo("fornecedor", (r) => ({ valor: r.codigo, texto: textoFornecedor(r) }), mostrarFornecedor),
    }),
    comprador: () => abrirBusca({
        titulo: "Comprador",
        endpoint: "/colaborador/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: itemColaborador,
        ...configCampo("comprador", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.nome}` })),
    }),
    solicitante: () => abrirBusca({
        titulo: "Solicitante",
        endpoint: "/colaborador/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: itemColaborador,
        ...configCampo("solicitante", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.nome}` }), resumirMais),
    }),
    // Retrabalho (PPCP) que gerou o gasto: busca única em helpers/buscas/retrabalho.js
    retrabalho: () => abrirBusca({
        ...configBuscaRetrabalho({ titulo: "Retrabalho" }),
        ...configCampo("retrabalho", (r) => ({ valor: r.codigo, texto: textoRetrabalho(r) }), resumirMais),
    }),
    centro_custo: () => abrirBusca({
        titulo: "Centro de custo",
        endpoint: "/centro_custo/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome }),
        ...configCampo("centro_custo", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.nome}` }), resumirMais),
    }),
};

// ---------- Listas ----------

async function lista(endpoint, params) {
    const resposta = await api_get(endpoint, { limit: -1, offset: 0, ...params }).catch(() => null);
    return resposta && Array.isArray(resposta.data) ? resposta.data : [];
}

async function carregarListas() {
    const [empresas, listaSetores, status, listaFormas, tipos] = await Promise.all([
        lista("/empresa/", { situacao: "A", limit: 100 }),
        lista("/setor/", {}),
        // Como o desktop (_Shared/Status.pas): só status ativos marcados para orçamentos (ou para pedidos)
        lista("/status/", { uso: TIPO_TELA === "pedido" ? "exibir_em_pedidos" : "exibir_em_orcamentos" }),
        lista("/forma_pagamento/", { ativo: "S", ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }),
        lista("/tipo_recebimento/", { ativo: "S", ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }),
    ]);
    $("#filial").append(empresas.map((e) => $("<option>").val(e.codigo).text(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)));
    if (empresas.length === 1 && modo === "create") $("#filial").val(empresas[0].codigo);

    setores = listaSetores;
    $("#status").append(status.map((s) => $("<option>").val(s.codigo).text(s.descricao)));
    formas = listaFormas;
    $("#forma_pagamento").append(formas.map((f) => $("<option>").val(f.codigo).text(f.descricao)));
    $("#tipo_recebimento").append(tipos.map((t) => $("<option>").val(t.codigo).text(`${t.nome}${t.filial ? ` (empresa ${t.filial})` : ""}`)));
    preencherSetores();
}

/** Setores ativos da empresa escolhida (todos, se a empresa não tiver setor próprio). */
function preencherSetores(selecionado) {
    const atual = selecionado ?? $("#setor").val();
    const filial = String($("#filial").val() || "");
    const ativos = setores.filter((s) => s.ativo !== "N" || String(s.codigo) === String(atual));
    const daEmpresa = ativos.filter((s) => !filial || String((s.filial && s.filial.codigo) || "") === filial);
    const opcoes = daEmpresa.length ? daEmpresa : ativos;
    $("#setor").html('<option value="">Selecione</option>')
        .append(opcoes.map((s) => $("<option>").val(s.codigo).text(`${s.codigo} - ${s.nome}`)));
    if (atual && !$("#setor option").filter((_, o) => o.value === String(atual)).length) {
        // Setor gravado que não está na lista (inativo ou de outra empresa): mantém visível
        $("#setor").append($("<option>").val(atual).text(`Setor ${atual}`));
    }
    $("#setor").val(atual || "");
}

// ---------- Produtos (criar/editar) ----------

// Preço da compra na unidade escolhida: o da nota se for a mesma sigla; senão o da unidade base × fator da unidade
function precoNaUnidade(compra, unidade) {
    if (!unidade || compra.unitario_base === undefined || String(compra.unidade || "").toUpperCase() === String(unidade.sigla || "").toUpperCase()) return compra.unitario;
    return Math.round(compra.unitario_base * (Number(unidade.fator_qtde) || 1) * 10000) / 10000;
}

function infoProduto(p, fornecedor) {
    const partes = [];
    const ultima = (fornecedor && p.ultima_compra_fornecedor) || p.ultima_compra;
    if (ultima) {
        const deste = fornecedor && p.ultima_compra_fornecedor ? " deste fornecedor" : "";
        partes.push(`Última compra${deste}: ${dataBr(ultima.data)} · ${textoValido(ultima.fornecedor_nome)} · ${moeda(ultima.unitario)}/${ultima.unidade || "un"}`);
    } else {
        partes.push("Sem compras registradas");
    }
    if (p.estoque_atual !== null && p.estoque_atual !== undefined) partes.push(`estoque ${qtdTexto(p.estoque_atual)}${p.unidade_base ? " " + p.unidade_base : ""}`);
    return partes.join(" · ");
}

async function dadosProduto(codigo) {
    const resultado = await api_requisicao("GET", `/orcamentos_compra/produto/${codigo}?fornecedor=${$("#fornecedor_id").val() || ""}`);
    return resultado.ok ? resultado.dados : null;
}

function buscarProduto(indice) {
    abrirBusca({
        titulo: indice === undefined ? "Adicionar produto" : "Trocar produto",
        endpoint: "/produto/cadastro",
        params: { ativo: "S" },
        placeholder: "Nome, referência, código de barras ou código (177* = código exato)",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (p) => ({
            titulo: `${p.codigo} - ${String(p.descricao || "").trim()}`,
            subtitulo: [p.grupo_nome, p.marca_nome].filter(Boolean).join(" · "),
            detalhes: [
                { icone: "fa-barcode", texto: p.num_fabricante },
                { icone: "fa-tag", texto: p.num_original ? `Ref. ${p.num_original}` : "" },
                { icone: "fa-boxes", texto: p.estoque !== null && p.estoque !== undefined ? `Estoque atual ${qtdTexto(p.estoque)}${p.unidade ? " " + p.unidade : ""}` : "" },
                { icone: "fa-check", texto: itens.some((i) => String(i.produto) === String(p.codigo)) ? "Já está no orçamento" : "" },
            ],
            selo: p.grade ? { texto: "Com grade", cor: "secondary" } : null,
        }),
        aoSelecionar: (p) => selecionarProduto(p, indice),
    });
}

async function selecionarProduto(p, indice) {
    const dados = await dadosProduto(p.codigo);
    if (!dados) {
        toastr["error"]("Não foi possível consultar o produto. Tente novamente.");
        return;
    }
    if (dados.com_grade) {
        Swal.fire({ icon: "info", title: "Produto com grade", text: "Produtos com grade (tamanho, cor...) ainda são lançados no orçamento pelo SAX desktop.", confirmButtonColor: "#758da6" });
        return;
    }
    if (regras.bloquear_inativo && dados.ativo === "N") {
        Swal.fire({ icon: "info", title: "Produto inativo", text: "Este produto está inativo!", confirmButtonColor: "#758da6" });
        return;
    }
    const fornecedor = $("#fornecedor_id").val();
    const ultima = (fornecedor && dados.ultima_compra_fornecedor) || dados.ultima_compra;
    const padrao = dados.unidades.find((u) => u.padrao_entrada) || dados.unidades[0];
    const item = {
        produto: dados.codigo,
        nome: dados.descricao,
        unidades: dados.unidades,
        item_unidade: padrao ? padrao.item : 1,
        quantidade: 1,
        // Preço sugerido: última compra (deste fornecedor, se houver), convertida para a unidade escolhida (a nota pode
        // ter outra unidade: unitario_base é o preço na unidade base), ou o último custo do produto
        unitario: ultima ? precoNaUnidade(ultima, padrao) : dados.ult_custo || 0,
        desconto: 0,
        complemento: "",
        info: infoProduto(dados, fornecedor),
    };
    const repetido = indice === undefined ? itens.findIndex((i) => String(i.produto) === String(item.produto) && Number(i.item_unidade) === Number(item.item_unidade)) : -1;
    if (repetido >= 0 && regras.agrupar_repetidos) {
        // AGRUPA_PRODUTOS_VENDA: soma a quantidade na linha que já tem o produto
        itens[repetido].quantidade = (Number(itens[repetido].quantidade) || 0) + 1;
        alterado = true;
        desenharItens();
        $(`#lista_itens .item-orcamento[data-indice="${repetido}"] .item-quantidade`).trigger("focus").trigger("select");
        return;
    }
    if (repetido >= 0 && regras.bloquear_repetido) {
        Swal.fire({ icon: "info", title: "Produto incluso", text: `Este Produto já está incluso: Item ${String(repetido + 1).padStart(3, "0")}`, confirmButtonColor: "#758da6" });
        return;
    }
    if (indice === undefined) {
        itens.push(item);
    } else {
        itens[indice] = { ...item, quantidade: itens[indice].quantidade };
    }
    alterado = true;
    desenharItens();
    const linha = indice === undefined ? itens.length - 1 : indice;
    $(`#lista_itens .item-orcamento[data-indice="${linha}"] .item-quantidade`).trigger("focus").trigger("select");
}

function totalItem(i) {
    return Math.max(0, arred(arred((Number(i.quantidade) || 0) * (Number(i.unitario) || 0)) - (Number(i.desconto) || 0)));
}

function desenharItens() {
    const html = itens.map((i, n) => `
        <div class="item-orcamento" data-indice="${n}">
            <div class="row">
                <div class="col-12 col-lg-5">
                    <div class="form-group">
                        <label>Produto ${n + 1}</label>
                        <div class="input-group">
                            <span class="form-control item-produto" tabindex="0" role="button" title="Trocar o produto">${escapar(`${i.produto} - ${i.nome}`)}</span>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-default item-trocar" title="Trocar o produto"><i class="fa fa-search"></i></button>
                                <button type="button" class="btn btn-default item-remover" title="Remover ${escapar(i.nome)}"><i class="fas fa-trash-alt text-danger"></i></button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-4 col-lg-1">
                    <div class="form-group">
                        <label for="item_unidade_${n}">Unidade</label>
                        <select id="item_unidade_${n}" class="form-control px-1 item-unidade">
                            ${i.unidades.map((u) => `<option value="${u.item}" ${u.item === Number(i.item_unidade) ? "selected" : ""}>${escapar(u.sigla)}${u.fator_qtde !== 1 ? ` (${qtdTexto(u.fator_qtde)})` : ""}</option>`).join("")}
                        </select>
                    </div>
                </div>
                <div class="col-4 col-lg-2">
                    <div class="form-group">
                        <label for="item_quantidade_${n}" class="obrigatorio">Quantidade</label>
                        <input type="text" id="item_quantidade_${n}" class="form-control text-right item-quantidade" inputmode="decimal" value="${qtdTexto(i.quantidade)}">
                    </div>
                </div>
                <div class="col-4 col-lg-2">
                    <div class="form-group">
                        <label for="item_unitario_${n}" class="obrigatorio">Unitário</label>
                        <input type="text" id="item_unitario_${n}" class="form-control text-right item-unitario" inputmode="decimal" value="${valorTexto(i.unitario, 4)}">
                    </div>
                </div>
                <div class="col-6 col-lg-1">
                    <div class="form-group">
                        <label for="item_desconto_${n}">Desconto</label>
                        <input type="text" id="item_desconto_${n}" class="form-control text-right px-1 item-desconto" inputmode="decimal" value="${valorTexto(i.desconto)}">
                    </div>
                </div>
                <div class="col-6 col-lg-1 text-right">
                    <div class="form-group">
                        <label>Total</label>
                        <div class="item-total text-nowrap">${moeda(totalItem(i))}</div>
                    </div>
                </div>
            </div>
            <div class="item-info">${escapar(i.info || "")}</div>
        </div>`).join("");
    $("#lista_itens").html(html);
    $("#itens_vazio").toggleClass("d-none", itens.length > 0);
    atualizarTotais();
}

// ---------- Serviços (ser_comp) ----------

// ser_comp guarda quantidade e unitário com 2 casas (decimal(10,2)); o desconto é o valor total da linha (VDESC_SERV do desktop)
const brutoServico = (s) => arred(arred(s.quantidade) * arred(s.unitario));
const totalServico = (s) => Math.max(0, arred(brutoServico(s) - (Number(s.desconto) || 0)));
const percDesconto = (s) => (brutoServico(s) > 0 ? Math.round(((Number(s.desconto) || 0) * 10000) / brutoServico(s)) / 100 : 0);
const temMaisDeDuasCasas = (v) => Math.abs(Number(v) * 100 - Math.round(Number(v) * 100)) > 1e-6;

function adicionarServico(indice) {
    buscarServico({
        titulo: indice === undefined ? "Adicionar serviço" : "Trocar serviço",
        detalhe: (sv) => (servicos.some((x) => String(x.servico) === String(sv.codigo)) ? "Já está no orçamento" : ""),
        aoSelecionar: (sv) => {
            const novo = { servico: Number(sv.codigo), nome: String(sv.descricao || "").trim(), grupo: sv.grupo || "", quantidade: 1, unitario: Number(sv.valor) || 0, desconto: 0, aprovado: "A" };
            if (indice === undefined) servicos.push(novo);
            else servicos[indice] = { ...servicos[indice], servico: novo.servico, nome: novo.nome, grupo: novo.grupo };
            alterado = true;
            parcelasManuais = false;
            desenharServicos();
            const linha = indice === undefined ? servicos.length - 1 : indice;
            $(`#lista_servicos .item-servico[data-indice="${linha}"] .servico-quantidade`).trigger("focus").trigger("select");
        },
    });
}

function desenharServicos() {
    const html = servicos.map((s, n) => `
        <div class="item-orcamento item-servico${s.aprovado === "R" ? " reprovado" : ""}" data-indice="${n}">
            <div class="row">
                <div class="col-12 col-lg-4">
                    <div class="form-group">
                        <label>Serviço ${n + 1}</label>
                        <div class="input-group">
                            <span class="form-control servico-nome" tabindex="0" role="button" title="Trocar o serviço">${escapar(textoServico({ codigo: s.servico, descricao: s.nome }))}</span>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-default servico-trocar" title="Trocar o serviço"><i class="fa fa-search"></i></button>
                                <button type="button" class="btn btn-default servico-remover" title="Remover ${escapar(s.nome)}"><i class="fas fa-trash-alt text-danger"></i></button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-6 col-lg-2">
                    <div class="form-group">
                        <label for="servico_quantidade_${n}" class="obrigatorio">Quantidade</label>
                        <input type="text" id="servico_quantidade_${n}" class="form-control text-right servico-quantidade" inputmode="decimal" value="${valorTexto(s.quantidade)}">
                    </div>
                </div>
                <div class="col-6 col-lg-2">
                    <div class="form-group">
                        <label for="servico_unitario_${n}" class="obrigatorio">Unitário</label>
                        <input type="text" id="servico_unitario_${n}" class="form-control text-right servico-unitario" inputmode="decimal" value="${valorTexto(s.unitario)}">
                    </div>
                </div>
                <div class="col-4 col-lg-1">
                    <div class="form-group">
                        <label for="servico_perc_${n}">Desc. %</label>
                        <input type="text" id="servico_perc_${n}" class="form-control text-right px-1 servico-perc" inputmode="decimal" value="${valorTexto(percDesconto(s))}">
                    </div>
                </div>
                <div class="col-4 col-lg-1">
                    <div class="form-group">
                        <label for="servico_desconto_${n}">Desc. R$</label>
                        <input type="text" id="servico_desconto_${n}" class="form-control text-right px-1 servico-desconto" inputmode="decimal" value="${valorTexto(s.desconto)}">
                    </div>
                </div>
                <div class="col-4 col-lg-2 text-right">
                    <div class="form-group">
                        <label>Total</label>
                        <div class="item-total text-nowrap servico-total">${moeda(totalServico(s))}</div>
                    </div>
                </div>
            </div>
            <div class="item-info d-flex flex-wrap align-items-center" style="gap:.75rem">
                <span>${escapar(s.grupo || "")}</span>
                <div class="custom-control custom-switch">
                    <input type="checkbox" class="custom-control-input servico-aprovado" id="servico_aprovado_${n}" ${s.aprovado !== "R" ? "checked" : ""}>
                    <label class="custom-control-label" for="servico_aprovado_${n}">${s.aprovado !== "R" ? "Aprovado (soma no total)" : "Reprovado (não soma no total)"}</label>
                </div>
            </div>
        </div>`).join("");
    $("#lista_servicos").html(html);
    $("#servicos_vazio").toggleClass("d-none", servicos.length > 0);
    atualizarTotais();
}

function desenharServicosLeitura(lista) {
    $("#tabela_servicos_leitura tbody").html(lista.map((s) => `
        <tr>
            <td>
                <div class="grid-titulo">${escapar(`${s.servico} - ${s.descricao}`)}</div>${s.grupo ? `<div class="grid-subtitulo">${escapar(s.grupo)}</div>` : ""}
                <div class="d-md-none mt-1 small">${valorTexto(s.quantidade)} × ${moeda(s.unitario)}${s.aprovado === "R" ? ' <span class="badge badge-secondary">Reprovado</span>' : ""}</div>
            </td>
            <td class="text-right text-nowrap grid-numero d-none d-md-table-cell">${valorTexto(s.quantidade)}</td>
            <td class="text-right text-nowrap grid-numero d-none d-md-table-cell">${moeda(s.unitario)}${s.desconto ? `<div class="grid-subtitulo">desc. ${moeda(s.desconto)}</div>` : ""}</td>
            <td class="text-right text-nowrap grid-numero">${moeda(s.total)}</td>
            <td class="d-none d-md-table-cell">${s.aprovado === "R" ? '<span class="badge badge-secondary">Reprovado</span>' : '<span class="badge badge-success">Aprovado</span>'}${Number(s.qtde_faturada) ? `<div class="grid-subtitulo">faturado ${valorTexto(s.qtde_faturada)}</div>` : ""}</td>
        </tr>`).join(""));
    $("#resumo_servicos").text(lista.length ? `· ${lista.length} ${lista.length === 1 ? "serviço" : "serviços"}` : "");
    $("#card_servicos").toggleClass("d-none", !lista.length);
}

// ---------- Totais e parcelas ----------

function totais() {
    const produtos = arred(itens.reduce((s, i) => s + arred((Number(i.quantidade) || 0) * (Number(i.unitario) || 0)), 0));
    const descontos = arred(itens.reduce((s, i) => s + (Number(i.desconto) || 0), 0));
    // Serviços: só os aprovados somam (TOTAL_SERVICOS e DESC_SERV do desktop)
    const aprovados = servicos.filter((s) => s.aprovado !== "R");
    const totalServicos = arred(aprovados.reduce((t, s) => t + brutoServico(s), 0));
    const descServicos = arred(aprovados.reduce((t, s) => t + (Number(s.desconto) || 0), 0));
    const frete = $("#tipo_frete").val() === "S" ? 0 : numeroDigitado($("#valor_frete").val());
    const outras = numeroDigitado($("#outras_despesas").val());
    return { produtos, descontos, servicos: totalServicos, descServicos, frete, outras, geral: arred(produtos - descontos + totalServicos - descServicos + frete + outras) };
}

function atualizarTotais() {
    const t = totais();
    $("#total_produtos").text(moeda(t.produtos));
    $("#total_descontos").text(t.descontos ? `− ${moeda(t.descontos)}` : moeda(0));
    $("#total_servicos").text(moeda(t.servicos));
    $("#total_desc_servicos").text(t.descServicos ? `− ${moeda(t.descServicos)}` : moeda(0));
    $("#total_frete").text(moeda(t.frete));
    $("#total_outras").text(moeda(t.outras));
    $("#total_geral").text(moeda(t.geral));
    $("#resumo_servicos").text(servicos.length ? `· ${servicos.length} ${servicos.length === 1 ? "serviço" : "serviços"}` : "");
    $("#resumo_itens").text(itens.length ? `· ${itens.length} ${itens.length === 1 ? "item" : "itens"}` : "");
    if (modo !== "view" && !parcelasManuais) gerarParcelas();
    else conferirParcelas();
}

/** Parcelas iguais pelas condições; a diferença de centavos vai na última. */
function gerarParcelas() {
    ajusteManual = false;
    const total = totais().geral;
    const n = Math.max(parseInt($("#qtde_parcelas").val(), 10) || 1, 1);
    const primeiro = Math.max(parseInt($("#primeiro_pgto").val(), 10) || 0, 0);
    const intervalo = Math.max(parseInt($("#intervalo_pgto").val(), 10) || 0, 0);
    const valor = Math.floor((total / n) * 100) / 100;
    // DATA_PARCELAS_PEDIDO_COMPRA: os vencimentos contam da data do orçamento ou da previsão de entrega
    const previsao = dataIso($("#data_recebimento").val());
    const baseVencimentos = regras.data_parcelas === "DATA_PREVISAO_ENTREGA" && previsao ? previsao : dataBase;
    parcelas = total > 0 ? Array.from({ length: n }, (_, i) => ({
        vencimento: somarDias(baseVencimentos, primeiro + intervalo * i),
        valor: i === n - 1 ? arred(total - valor * (n - 1)) : valor,
    })) : [];
    desenharParcelas();
}

function desenharParcelas() {
    const leitura = modo === "view";
    $("#tabela_parcelas tbody").html(parcelas.map((p, i) => `
        <tr data-indice="${i}">
            <td class="grid-numero">${i + 1}ª</td>
            <td>${leitura ? dataBr(p.vencimento) : `<input type="date" class="form-control form-control-sm parcela-vencimento" value="${p.vencimento}" aria-label="Vencimento da ${i + 1}ª parcela">`}</td>
            <td class="text-right">${leitura ? moeda(p.valor) : `<input type="text" class="form-control form-control-sm text-right parcela-valor" inputmode="decimal" value="${valorTexto(p.valor)}" aria-label="Valor da ${i + 1}ª parcela">`}</td>
        </tr>`).join("") || `<tr><td colspan="3" class="text-muted small">${leitura ? "Sem parcelas." : "As parcelas aparecem quando o orçamento tiver valor."}</td></tr>`);
    conferirParcelas();
}

function conferirParcelas() {
    if (!parcelas.length) {
        $("#info_parcelas").text("");
        return;
    }
    const soma = arred(parcelas.reduce((s, p) => s + (Number(p.valor) || 0), 0));
    const total = totais().geral;
    const diferenca = arred(total - soma);
    if (modo !== "view" && Math.abs(diferenca) > 0.009) {
        $("#info_parcelas").html(`<span class="text-danger">As parcelas somam ${moeda(soma)}; faltam ${moeda(diferenca)} para o total. Ajuste os valores ou clique em "Gerar parcelas".</span>`);
    } else {
        $("#info_parcelas").text(`${parcelas.length} ${parcelas.length === 1 ? "parcela" : "parcelas"} · ${moeda(soma)}${ajusteManual ? " · ajustadas à mão" : ""}`);
    }
}

function aplicarForma() {
    const f = formas.find((x) => String(x.codigo) === String($("#forma_pagamento").val()));
    if (!f) return;
    $("#qtde_parcelas").val(Math.max(parseInt(f.num_parcelas, 10) || 1, 1));
    $("#primeiro_pgto").val(parseInt(f.dias_entrada, 10) || 0);
    $("#intervalo_pgto").val(parseInt(f.intervalo, 10) || 0);
    parcelasManuais = false;
    gerarParcelas();
}

function resumirMais() {
    const partes = [
        $("#solicitante-texto").text() ? "solicitante" : "",
        $("#centro_custo-texto").text() ? "centro de custo" : "",
        $("#retrabalho-texto").text() ? "retrabalho" : "",
        $("#contato").val().trim() ? "contato" : "",
        $("#numero_pedido_fornecedor").val().trim() ? "pedido do fornecedor" : "",
        $("#observacoes").val().trim() ? "observações" : "",
    ].filter(Boolean);
    $("#resumo_mais").text(partes.length ? `· ${partes.join(", ")}` : "");
}

// ---------- Visualização: produtos com a última compra e a análise ----------

function seloVariacao(v) {
    if (v === null || v === undefined) return "";
    const cor = v <= 0 ? "success" : v <= 10 ? "warning" : "danger";
    const texto = v === 0 ? "mesmo preço" : `${v > 0 ? "+" : ""}${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
    return `<span class="badge badge-${cor}" title="Preço deste orçamento em relação à última compra">${texto}</span>`;
}

// Preço da compra na unidade do item (unitario_item, convertido pela API pelo fator), para comparar com o deste item
const precoComparado = (c) => Number(c.unitario_item !== undefined ? c.unitario_item : c.unitario) || 0;

function analiseItem(i) {
    const g = i.giro || {};
    const ritmo = { mais_cedo: "mais cedo que o normal", normal: "no ritmo normal", mais_espacado: "mais espaçado que o normal" }[g.ritmo] || "";
    const giro = [
        `${g.compras || 0} ${g.compras === 1 ? "compra" : "compras"} nos últimos ${g.dias || 180} dias`,
        g.intervalo_medio ? `a cada ${g.intervalo_medio} dias em média` : "",
        g.dias_desde_ultima !== null && g.dias_desde_ultima !== undefined ? `${g.dias_desde_ultima} dias desde a última${ritmo ? ` (${ritmo})` : ""}` : "",
        // Quantidades do giro na unidade deste item (a API converte compras, saídas e estoque pelo fator)
        g.quantidade_media ? `média de ${qtdTexto(g.quantidade_media)}${i.unidade ? " " + i.unidade : ""} por compra` : "",
        `saídas do estoque: ${qtdTexto(g.saidas)}${i.unidade ? " " + i.unidade : ""}`,
        g.estoque_atual !== null && g.estoque_atual !== undefined ? `estoque atual: ${qtdTexto(g.estoque_atual)}${i.unidade ? " " + i.unidade : ""}` : "",
    ].filter(Boolean).join(" · ");
    const compras = [i.ultima_compra ? { ...i.ultima_compra, ultima: true } : null, ...(i.compras_anteriores || [])].filter(Boolean);
    const linhas = compras.map((c) => `
        <tr>
            <td>${dataBr(c.data)}${c.ultima ? ' <span class="badge badge-light border">última</span>' : ""}<div class="grid-subtitulo d-sm-none">${escapar(textoValido(c.fornecedor_nome))}</div></td>
            <td class="d-none d-sm-table-cell">${escapar(textoValido(c.fornecedor_nome))}${c.numero_nf ? `<div class="grid-subtitulo">NF ${escapar(c.numero_nf)}</div>` : ""}</td>
            <td class="text-right text-nowrap d-none d-sm-table-cell">${qtdTexto(c.quantidade)} ${escapar(c.unidade || "")}</td>
            <td class="text-right text-nowrap">${moeda(c.unitario)}${c.unidade ? `/${escapar(c.unidade)}` : ""}${c.unitario_item !== undefined && c.unidade && c.unidade !== i.unidade ? `<div class="grid-subtitulo">${moeda(c.unitario_item)}/${escapar(i.unidade)}</div>` : ""}</td>
            <td class="text-right">${seloVariacao(precoComparado(c) > 0 ? Math.round(((i.unitario - precoComparado(c)) / precoComparado(c)) * 1000) / 10 : null)}</td>
        </tr>`).join("");
    return `
        <p class="small mb-2"><b>Giro:</b> ${escapar(giro)}</p>
        ${linhas ? `<div class="table-responsive"><table class="table table-sm mb-0 small">
            <thead><tr><th>Data</th><th class="d-none d-sm-table-cell">Fornecedor</th><th class="text-right d-none d-sm-table-cell">Qtde.</th><th class="text-right">Unitário</th><th class="text-right">Este</th></tr></thead>
            <tbody>${linhas}</tbody></table></div>` : '<p class="small text-muted mb-0">Sem compras registradas deste produto.</p>'}`;
}

function desenharItensLeitura(lista, fornecedorCodigo) {
    $("#tabela_itens_leitura tbody").html(lista.map((i, n) => {
        const u = i.ultima_compra;
        const ultima = u
            ? `<div class="text-nowrap">${dataBr(u.data)} · ${moeda(u.unitario)}${u.unidade ? `/${escapar(u.unidade)}` : ""} ${seloVariacao(u.variacao_preco)}</div>
               <div class="grid-subtitulo">${escapar(textoValido(u.fornecedor_nome))}${u.fornecedor_diferente ? ' <span class="badge badge-warning">fornecedor diferente</span>' : ""}</div>`
            : '<span class="grid-subtitulo">Sem compras registradas</span>';
        return `
            <tr class="linha-produto" data-indice="${n}" tabindex="0" aria-expanded="false">
                <td>
                    <div class="grid-titulo">${escapar(`${i.produto_codigo} - ${i.descricao}`)}</div>${i.complemento ? `<div class="grid-subtitulo">${escapar(i.complemento)}</div>` : ""}
                    <div class="d-md-none mt-1 small">${qtdTexto(i.quantidade)} ${escapar(i.unidade)} × ${moeda(i.unitario)}</div>
                    <div class="d-md-none mt-1 small">${u ? "Última: " : ""}${ultima}</div>
                </td>
                <td class="text-right text-nowrap grid-numero d-none d-md-table-cell">${qtdTexto(i.quantidade)} ${escapar(i.unidade)}</td>
                <td class="text-right text-nowrap grid-numero d-none d-md-table-cell">${moeda(i.unitario)}${i.desconto ? `<div class="grid-subtitulo">desc. ${moeda(i.desconto)}</div>` : ""}</td>
                <td class="text-right text-nowrap grid-numero">${moeda(i.total)}</td>
                <td class="d-none d-md-table-cell">${ultima}</td>
            </tr>
            <tr class="analise-item d-none" data-analise="${n}"><td colspan="5">${analiseItem(i)}</td></tr>`;
    }).join("") || '<tr><td colspan="5" class="text-muted">Sem produtos.</td></tr>');
    $("#tabela_itens_leitura").on("click keydown", ".linha-produto", function (e) {
        if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        const n = $(this).data("indice");
        const $analise = $(`#tabela_itens_leitura tr[data-analise="${n}"]`).toggleClass("d-none");
        $(this).attr("aria-expanded", String(!$analise.hasClass("d-none")));
    });
    $("#resumo_itens").text(lista.length ? `· ${lista.length} ${lista.length === 1 ? "item" : "itens"}` : "");
}

function mostrarCabecalho(o) {
    const [nome, cor] = SITUACOES[o.situacao] || [o.situacao_nome || o.situacao, "secondary"];
    let selos = `<span class="badge badge-${cor} p-2">${escapar(nome)}</span>`;
    if (o.status_nome) {
        const c = corStatus(o.status_cor);
        selos += ` <span class="badge badge-light border p-2">${c ? `<i class="fas fa-circle mr-1" style="color:${c}"></i>` : ""}${escapar(o.status_nome)}</span>`;
    }
    $("#selos_orcamento").html(selos);
    const partes = [`Cadastrado em ${dataBr(o.data_cadastro)}`];
    if (o.data_pedido) partes.push(`pedido em ${dataBr(o.data_pedido)}`);
    if (o.aprovador_nome && o.data_aprovacao) partes.push(`${o.situacao === "RE" ? "reprovado" : "aprovado"} por ${o.aprovador_nome} em ${dataBr(o.data_aprovacao)}`);
    $("#orcamento_subtitulo").text(partes.join(" · "));
}

function mostrarObservacoesAdicionais(lista) {
    if (!Array.isArray(lista) || !lista.length) return;
    $("#lista_obs_adicionais").html(lista.map((o) => `
        <li class="mb-2">
            <div>${escapar(o.texto)}</div>
            <div class="grid-subtitulo">${dataBr(o.data)} ${escapar(String(o.hora || "").slice(0, 5))}${o.usuario ? ` · ${escapar(o.usuario)}` : ""}</div>
        </li>`).join(""));
    $("#resumo_obs_adicionais").text(`· ${lista.length}`);
    $("#card_observacoes_adicionais").removeClass("d-none");
}

// ---------- Aprovar e reprovar (027.10 e 027.07) ----------

function negado(acao) {
    const aviso = avisoPermissao(acao);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    return true;
}

async function decidir(aprovar) {
    if (negado(aprovar ? "aprovar" : "reprovar")) return;
    const id = $("#id").val();
    const escolha = aprovar
        ? await Swal.fire({
            icon: "question",
            title: `Aprovar o orçamento ${id}?`,
            text: "Ele continua em aberto, marcado como aprovado; use Finalizar para transformá-lo em pedido.",
            showCancelButton: true,
            confirmButtonText: "Aprovar",
            cancelButtonText: "Cancelar",
            confirmButtonColor: "#16a34a",
        })
        : await Swal.fire({
            icon: "warning",
            title: `Reprovar o orçamento ${id}?`,
            input: "textarea",
            inputLabel: "Motivo da reprovação",
            inputAttributes: { maxlength: 500, "aria-label": "Motivo da reprovação" },
            showCancelButton: true,
            confirmButtonText: "Reprovar",
            cancelButtonText: "Cancelar",
            confirmButtonColor: "#dc2626",
            inputValidator: (v) => (!String(v || "").trim() ? "Informe o motivo da reprovação." : undefined),
        });
    if (!escolha.isConfirmed) return;

    const corpo = aprovar ? { origem: "web" } : { origem: "web", motivo: String(escolha.value || "").trim() };
    const resultado = await api_requisicao("POST", `/orcamentos_compra/${id}/${aprovar ? "aprovar" : "reprovar"}`, corpo);
    if (!resultado.ok) {
        await avisarErroApi(resultado, aprovar ? "Não foi possível aprovar" : "Não foi possível reprovar");
        if (resultado.status === 409) location.reload();
        return;
    }
    alterado = false;
    // Aprovado, o orçamento vira pedido e passa para Compras > Pedidos de compra (a recarga já abre o pedido)
    if (aprovar && !["EA", "RE"].includes((resultado.dados && resultado.dados.situacao) || "AI")) {
        if (!(await avisarQueVirouPedido({ codigo: id }, resultado.mensagem))) location.reload();
        return;
    }
    toastr["success"](resultado.mensagem || (aprovar ? "Orçamento aprovado. Use Finalizar para transformá-lo em pedido." : "Orçamento reprovado."), "Sucesso");
    setTimeout(() => location.reload(), 700);
}

// ---------- Carregar, validar e salvar ----------

function preencher(o) {
    $("#filial").val(o.filial || "");
    campoBusca("fornecedor", { valor: o.fornecedor_codigo, texto: o.fornecedor_codigo ? `${o.fornecedor_codigo} - ${o.fornecedor_nome || ""}` : "" });
    mostrarFornecedor({ razao_social: o.fornecedor_razao_social, nome_fantasia: o.fornecedor_nome, cnpj: o.fornecedor_documento, cidade: o.fornecedor_cidade, estado: o.fornecedor_uf });
    campoBusca("comprador", { valor: o.comprador_codigo || "", texto: o.comprador_codigo ? `${o.comprador_codigo} - ${o.comprador_nome || ""}` : "" });
    campoBusca("solicitante", { valor: o.solicitante_codigo || "", texto: o.solicitante_nome ? `${o.solicitante_codigo} - ${o.solicitante_nome}` : "" });
    campoBusca("centro_custo", { valor: o.centro_custo_nome ? o.centro_custo_codigo : "", texto: o.centro_custo_nome ? `${o.centro_custo_codigo} - ${o.centro_custo_nome}` : "" });
    campoBusca("retrabalho", { valor: o.retrabalho_id || "", texto: o.retrabalho_id ? o.retrabalho_texto || String(o.retrabalho_id) : "" });
    preencherSetores(o.setor_codigo ? String(o.setor_codigo) : "");
    $("#data_recebimento").val(dataIso(o.data_recebimento));
    if (o.status_codigo && !$(`#status option[value="${o.status_codigo}"]`).length) {
        $("#status").append($("<option>").val(o.status_codigo).text(o.status_nome || `Status ${o.status_codigo}`));
    }
    $("#status").val(o.status_codigo || "");
    $("#tipo_frete").val(o.tipo_frete || "S");
    $("#valor_frete").val(valorTexto(o.frete));
    $("#outras_despesas").val(valorTexto(o.outras_despesas));
    if (o.forma_pagamento_codigo && !$(`#forma_pagamento option[value="${o.forma_pagamento_codigo}"]`).length && o.forma_pagamento) {
        $("#forma_pagamento").append($("<option>").val(o.forma_pagamento_codigo).text(o.forma_pagamento));
    }
    $("#forma_pagamento").val(o.forma_pagamento_codigo || "");
    $("#qtde_parcelas").val(Math.max(o.qtde_parcelas || (o.parcelas || []).length || 1, 1));
    $("#primeiro_pgto").val(o.primeiro_pgto || 0);
    $("#intervalo_pgto").val(o.intervalo_pgto || 0);
    const tipo = (o.parcelas || [])[0];
    if (tipo && tipo.tipo_recebimento_codigo && !$(`#tipo_recebimento option[value="${tipo.tipo_recebimento_codigo}"]`).length) {
        $("#tipo_recebimento").append($("<option>").val(tipo.tipo_recebimento_codigo).text(tipo.tipo_recebimento || `Tipo ${tipo.tipo_recebimento_codigo}`));
    }
    $("#tipo_recebimento").val(tipo ? tipo.tipo_recebimento_codigo : "");
    $("#contato").val(o.contato || "");
    $("#numero_pedido_fornecedor").val(o.numero_pedido_fornecedor || "");
    $("#observacoes").val(o.observacoes || "");
    dataBase = dataIso(o.data_cadastro) || hoje();
    resumirMais();
    if ($("#resumo_mais").text()) $("#secao_mais").addClass("show");

    parcelas = (o.parcelas || []).map((p) => ({ vencimento: dataIso(p.vencimento), valor: Number(p.valor) || 0 }));
    // Parcelas gravadas valem como estão; só são regeradas se o usuário mudar valores ou condições
    parcelasManuais = parcelas.length > 0;
}

async function carregar() {
    const id = $("#id").val();
    const resultado = await api_requisicao("GET", `/orcamentos_compra/${id}${modo === "edit" ? "?analise=0" : ""}`);
    if (!resultado.ok || !resultado.dados || !resultado.dados.codigo) {
        const nome = TIPO_TELA === "pedido" ? "Pedido" : "Orçamento";
        await avisarErroApi(resultado.ok ? { status: 404, mensagem: `${nome} de compra não encontrado.` } : resultado, `${nome} não disponível`);
        location.href = urlBase() + (TIPO_TELA === "pedido" ? "/purchase/purchase_orders" : "/purchase/purchase_quotes");
        return;
    }
    const o = resultado.dados;
    // Registro do outro tipo (ex.: aprovado em outra aba): abre na tela certa
    if (o.tipo && o.tipo !== TIPO_TELA && modo === "view") {
        location.replace(urlRegistro(o));
        return;
    }
    if (modo === "edit" && o.situacao !== "EA") {
        await Swal.fire({ icon: "info", title: "Orçamento não está em aberto", text: `O orçamento ${o.codigo} está ${String(o.situacao_nome || "").toLowerCase()} e não pode mais ser alterado.`, confirmButtonColor: "#758da6" });
        location.href = `${urlBase()}/purchase/purchase_quotes/view/${o.codigo}`;
        return;
    }
    preencher(o);
    mostrarCabecalho(o);
    registroAtual = { codigo: o.codigo, situacao: o.situacao, data_pedido: o.data_pedido, tipo: o.tipo };
    mostrarMaisAcoes(o);

    if (modo === "view") {
        desenharItensLeitura(o.itens || [], o.fornecedor_codigo);
        desenharServicosLeitura(o.servicos || []);
        const t = { produtos: o.total_produtos, descontos: o.desconto_produtos, frete: o.frete, outras: o.outras_despesas, geral: o.total_geral };
        $("#total_produtos").text(moeda(t.produtos));
        $("#total_descontos").text(t.descontos ? `− ${moeda(t.descontos)}` : moeda(0));
        $("#total_servicos").text(moeda(o.total_servicos));
        $("#total_desc_servicos").text(o.desconto_servicos ? `− ${moeda(o.desconto_servicos)}` : moeda(0));
        $("#total_frete").text(moeda(t.frete));
        $("#total_outras").text(moeda(t.outras));
        $("#total_geral").text(moeda(t.geral));
        desenharParcelas();
        $("#info_parcelas").text(parcelas.length ? `${parcelas.length} ${parcelas.length === 1 ? "parcela" : "parcelas"}${(o.parcelas[0] || {}).tipo_recebimento ? ` · ${o.parcelas[0].tipo_recebimento}` : ""}` : "");
        mostrarObservacoesAdicionais(o.observacoes_adicionais);
        const emAberto = o.situacao === "EA";
        // Como o desktop: aprovar mantém o orçamento em aberto (com a data e o usuário da aprovação); o pedido nasce no Finalizar (027.08)
        const aprovado = emAberto && !!o.data_aprovacao && String(o.data_aprovacao) > "1900";
        $("#btn_reprovar, #btn_editar").toggleClass("d-none", !emAberto);
        $("#btn_aprovar").toggleClass("d-none", !emAberto || aprovado);
        $("#btn_finalizar").attr("data-codigo", o.codigo).toggleClass("d-none", !aprovado);
        if (aprovado) {
            $("#aviso_situacao").removeClass("d-none").html(`<i class="fas fa-check-circle text-success mr-1"></i> Aprovado${o.aprovador_nome ? ` por ${escapar(o.aprovador_nome)}` : ""} em ${dataBr(o.data_aprovacao)}. Use <b>Finalizar</b> para transformá-lo em pedido de compra.`);
        }
        if (!emAberto && o.tipo !== "pedido") {
            $("#aviso_situacao").removeClass("d-none").html(`<i class="fas fa-info-circle mr-1"></i> Orçamento ${escapar(String(o.situacao_nome || "").toLowerCase())}: só orçamentos em aberto podem ser alterados, aprovados ou reprovados.`);
        }
        return;
    }

    servicos = (o.servicos || []).map((s) => ({
        servico: s.servico, nome: s.descricao, grupo: s.grupo || "", quantidade: s.quantidade, unitario: s.unitario, desconto: s.desconto, aprovado: s.aprovado === "R" ? "R" : "A",
    }));
    desenharServicos();
    itens = (o.itens || []).map((i) => ({
        produto: i.produto_codigo, nome: i.descricao, unidades: [], item_unidade: i.item_unidade || 1,
        quantidade: i.quantidade, unitario: i.unitario, desconto: i.desconto, complemento: i.complemento || "", info: "",
    }));
    desenharItens();
    desenharParcelas();
    // Unidades e última compra de cada produto (para trocar a unidade e conferir o preço)
    await Promise.all(itens.map(async (item) => {
        const dados = await dadosProduto(item.produto);
        if (!dados) return;
        item.unidades = dados.unidades;
        if (!item.unidades.some((u) => u.item === Number(item.item_unidade))) {
            item.unidades = [...item.unidades, { item: Number(item.item_unidade), sigla: (o.itens.find((i) => i.produto_codigo === item.produto) || {}).unidade || "UND", fator_qtde: 1 }];
        }
        item.info = infoProduto(dados, $("#fornecedor_id").val());
    }));
    itens.forEach((i) => { if (!i.unidades.length) i.unidades = [{ item: Number(i.item_unidade) || 1, sigla: "UND", fator_qtde: 1 }]; });
    desenharItens();
}

async function carregarPadroes(aplicar = true) {
    const resultado = await api_requisicao("GET", `/orcamentos_compra/padroes${$("#filial").val() ? `?filial=${encodeURIComponent($("#filial").val())}` : ""}`);
    if (!resultado.ok || !resultado.dados) return;
    const p = resultado.dados;
    if (p.regras) regras = { ...regras, ...p.regras };
    if (!aplicar) return;
    // Empresa > Parâmetros: observações e frete do orçamento novo
    if (p.observacoes_padrao && !$("#observacoes").val().trim()) $("#observacoes").val(p.observacoes_padrao);
    if (p.tipo_frete_padrao && $(`#tipo_frete option[value="${p.tipo_frete_padrao}"]`).length) $("#tipo_frete").val(p.tipo_frete_padrao);
    if (p.filial && !$("#filial").val() && $(`#filial option[value="${p.filial}"]`).length) $("#filial").val(p.filial);
    preencherSetores(p.setor_codigo ? String(p.setor_codigo) : "");
    if (p.comprador_codigo) campoBusca("comprador", { valor: p.comprador_codigo, texto: `${p.comprador_codigo} - ${p.comprador_nome}` });
    if (p.centro_custo_codigo) campoBusca("centro_custo", { valor: p.centro_custo_codigo, texto: `${p.centro_custo_codigo} - ${p.centro_custo_nome}` });
    if (p.tipo_recebimento_codigo && $(`#tipo_recebimento option[value="${p.tipo_recebimento_codigo}"]`).length) $("#tipo_recebimento").val(p.tipo_recebimento_codigo);
    resumirMais();
}

function coletar() {
    return {
        filial: $("#filial").val(),
        fornecedor: $("#fornecedor_id").val(),
        comprador: $("#comprador_id").val(),
        solicitante: $("#solicitante_id").val() || 0,
        setor: $("#setor").val(),
        centro_custo: $("#centro_custo_id").val() || 0,
        retrabalho_id: $("#retrabalho_id").val() || null,
        status: $("#status").val() || null,
        data_recebimento: $("#data_recebimento").val(),
        contato: $("#contato").val().trim(),
        numero_pedido_fornecedor: $("#numero_pedido_fornecedor").val().trim(),
        observacoes: $("#observacoes").val().trim(),
        tipo_frete: $("#tipo_frete").val(),
        valor_frete: $("#tipo_frete").val() === "S" ? 0 : numeroDigitado($("#valor_frete").val()),
        outras_despesas: numeroDigitado($("#outras_despesas").val()),
        forma_pagamento: $("#forma_pagamento").val() || 0,
        primeiro_pgto: parseInt($("#primeiro_pgto").val(), 10) || 0,
        intervalo_pgto: parseInt($("#intervalo_pgto").val(), 10) || 0,
        tipo_recebimento: $("#tipo_recebimento").val(),
        itens: itens.map((i) => ({
            produto: i.produto, item_unidade: i.item_unidade, quantidade: i.quantidade, unitario: i.unitario, desconto: i.desconto, complemento: i.complemento,
        })),
        // Sempre enviados (mesmo vazio): o orçamento grava exatamente os serviços da tela
        servicos: servicos.map((s) => ({ servico: s.servico, quantidade: arred(s.quantidade), unitario: arred(s.unitario), desconto: arred(s.desconto), aprovado: s.aprovado })),
        parcelas: parcelas.map((p) => ({ vencimento: p.vencimento, valor: p.valor })),
    };
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    if (!$("#filial").val()) pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!$("#fornecedor_id").val()) pendentes.push({ campo: "#fornecedor-texto", texto: "Fornecedor" });
    if (!$("#comprador_id").val()) pendentes.push({ campo: "#comprador-texto", texto: "Comprador" });
    if (!$("#setor").val()) pendentes.push({ campo: "#setor", texto: "Setor de estoque" });
    if (!itens.length && !servicos.length) pendentes.push({ campo: "#btn_adicionar_item", texto: "Ao menos um produto ou um serviço" });
    if (!itens.length && $("#tipo_frete").val() !== "S" && numeroDigitado($("#valor_frete").val()) > 0) {
        pendentes.push({ campo: "#valor_frete", texto: "Frete: um orçamento só de serviços não tem frete (o frete é rateado nos produtos)" });
    }
    servicos.forEach((s, n) => {
        const nome = `serviço ${n + 1} (${s.nome})`;
        if (!(Number(s.quantidade) > 0)) pendentes.push({ campo: `#servico_quantidade_${n}`, texto: `Quantidade do ${nome}` });
        else if (temMaisDeDuasCasas(s.quantidade)) pendentes.push({ campo: `#servico_quantidade_${n}`, texto: `Quantidade do ${nome}: até 2 casas decimais` });
        if (!(Number(s.unitario) > 0 || (regras.permitir_unitario_zero && Number(s.unitario) === 0))) pendentes.push({ campo: `#servico_unitario_${n}`, texto: `Preço unitário do ${nome}` });
        else if (temMaisDeDuasCasas(s.unitario)) pendentes.push({ campo: `#servico_unitario_${n}`, texto: `Preço unitário do ${nome}: até 2 casas decimais` });
        if (Number(s.desconto) < 0 || arred(s.desconto) > brutoServico(s)) pendentes.push({ campo: `#servico_desconto_${n}`, texto: `Desconto do ${nome} (entre zero e o valor do serviço)` });
    });
    itens.forEach((i, n) => {
        if (!(Number(i.quantidade) > 0)) pendentes.push({ campo: `#item_quantidade_${n}`, texto: `Quantidade do produto ${n + 1} (${i.nome})` });
        if (!(Number(i.unitario) > 0 || (regras.permitir_unitario_zero && Number(i.unitario) === 0))) pendentes.push({ campo: `#item_unitario_${n}`, texto: `Preço unitário do produto ${n + 1} (${i.nome})` });
        if (Number(i.desconto) < 0 || Number(i.desconto) > arred(i.quantidade * i.unitario)) {
            pendentes.push({ campo: `#item_desconto_${n}`, texto: `Desconto do produto ${n + 1} (entre zero e o valor do item)` });
        }
    });
    if ($("#tipo_frete").val() === "S" && numeroDigitado($("#valor_frete").val()) > 0) {
        pendentes.push({ campo: "#tipo_frete", texto: "Frete: escolha quem paga ou zere o valor do frete" });
    }
    const total = totais().geral;
    if (total > 0 && !parcelas.length) pendentes.push({ campo: "#btn_gerar_parcelas", texto: "Parcelas do pagamento" });
    if (parcelas.length) {
        if (!$("#tipo_recebimento").val()) pendentes.push({ campo: "#tipo_recebimento", texto: "Tipo de pagamento" });
        parcelas.forEach((p, i) => {
            if (!dataIso(p.vencimento)) pendentes.push({ campo: `#tabela_parcelas tr[data-indice="${i}"] .parcela-vencimento`, texto: `Vencimento da ${i + 1}ª parcela` });
            if (!(Number(p.valor) > 0)) pendentes.push({ campo: `#tabela_parcelas tr[data-indice="${i}"] .parcela-valor`, texto: `Valor da ${i + 1}ª parcela` });
        });
        const soma = arred(parcelas.reduce((s, p) => s + (Number(p.valor) || 0), 0));
        if (Math.abs(soma - total) > 0.009) pendentes.push({ campo: "#btn_gerar_parcelas", texto: `Parcelas: somam ${moeda(soma)}, mas o total é ${moeda(total)}` });
    }

    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise o orçamento",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).first().trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar();
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/orcamentos_compra/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/orcamentos_compra/", dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // 403 com o caminho da permissão; 409 se deixou de estar em aberto; 422 com os problemas. Os dados ficam na tela.
    if (!resultado.ok) {
        if (resultado.status === 422) {
            Swal.fire({ icon: "warning", title: "Não foi possível salvar o orçamento", html: resultado.mensagem || "Revise os dados e tente novamente." });
            return;
        }
        avisarErroApi(resultado, "Não foi possível salvar o orçamento");
        return;
    }

    alterado = false;
    const codigo = (resultado.dados && resultado.dados.codigo) || $("#id").val();
    const abrirRegistro = () => (location.href = `${urlBase()}/purchase/purchase_quotes/view/${codigo}`);
    // Valor ou parcelas mudaram num orçamento rateado: a API refez o rateio e o usuário precisa saber
    const avisoRateio = resultado.dados && resultado.dados.aviso_rateio;
    if (avisoRateio) {
        await Swal.fire({ icon: "info", title: "Orçamento salvo e rateio atualizado", text: avisoRateio, confirmButtonText: "Entendi" });
        abrirRegistro();
        return;
    }
    toastr["success"](resultado.mensagem || "Orçamento salvo.", "Sucesso");
    setTimeout(abrirRegistro, 600);
}

function ligarEventos() {
    Object.keys(BUSCAS).forEach((id) => {
        const abrir = () => BUSCAS[id]();
        $(`#${id}-buscar`).on("click", abrir);
        $(`#${id}-texto`).on("click keydown", (e) => {
            if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            abrir();
        });
    });

    $("#filial").on("change", () => preencherSetores());
    $("#btn_adicionar_item").on("click", () => buscarProduto());

    const $lista = $("#lista_itens");
    const indice = (el) => Number($(el).closest(".item-orcamento").data("indice"));
    $lista.on("click", ".item-trocar", function () { buscarProduto(indice(this)); });
    $lista.on("click keydown", ".item-produto", function (e) {
        if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        buscarProduto(indice(this));
    });
    $lista.on("click", ".item-remover", function () {
        itens.splice(indice(this), 1);
        alterado = true;
        parcelasManuais = false;
        desenharItens();
    });
    $lista.on("change", ".item-unidade", function () {
        itens[indice(this)].item_unidade = Number($(this).val());
        alterado = true;
    });
    $lista.on("input", ".item-quantidade, .item-unitario, .item-desconto", function () {
        const item = itens[indice(this)];
        const campo = $(this).hasClass("item-quantidade") ? "quantidade" : $(this).hasClass("item-unitario") ? "unitario" : "desconto";
        item[campo] = numeroDigitado($(this).val());
        $(this).closest(".item-orcamento").find(".item-total").text(moeda(totalItem(item)));
        parcelasManuais = false;
        atualizarTotais();
    });
    $lista.on("blur", ".item-quantidade", function () { $(this).val(qtdTexto(itens[indice(this)].quantidade)); });
    $lista.on("blur", ".item-unitario", function () { $(this).val(valorTexto(itens[indice(this)].unitario, 4)); });
    $lista.on("blur", ".item-desconto", function () { $(this).val(valorTexto(itens[indice(this)].desconto)); });

    $("#btn_adicionar_servico").on("click", () => adicionarServico());
    const $servicos = $("#lista_servicos");
    const indiceServico = (el) => Number($(el).closest(".item-servico").data("indice"));
    $servicos.on("click", ".servico-trocar", function () { adicionarServico(indiceServico(this)); });
    $servicos.on("click keydown", ".servico-nome", function (e) {
        if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        adicionarServico(indiceServico(this));
    });
    $servicos.on("click", ".servico-remover", function () {
        servicos.splice(indiceServico(this), 1);
        alterado = true;
        parcelasManuais = false;
        desenharServicos();
    });
    $servicos.on("change", ".servico-aprovado", function () {
        servicos[indiceServico(this)].aprovado = $(this).is(":checked") ? "A" : "R";
        alterado = true;
        parcelasManuais = false;
        desenharServicos();
    });
    $servicos.on("input", ".servico-quantidade, .servico-unitario, .servico-desconto, .servico-perc", function () {
        const s = servicos[indiceServico(this)];
        const $linha = $(this).closest(".item-servico");
        const v = numeroDigitado($(this).val());
        if ($(this).hasClass("servico-quantidade")) s.quantidade = v;
        else if ($(this).hasClass("servico-unitario")) s.unitario = v;
        else if ($(this).hasClass("servico-desconto")) { s.desconto = arred(v); $linha.find(".servico-perc").val(valorTexto(percDesconto(s))); }
        else { s.desconto = arred((brutoServico(s) * v) / 100); $linha.find(".servico-desconto").val(valorTexto(s.desconto)); }
        $linha.find(".servico-total").text(moeda(totalServico(s)));
        parcelasManuais = false;
        atualizarTotais();
    });
    $servicos.on("blur", ".servico-quantidade", function () { const s = servicos[indiceServico(this)]; if (!temMaisDeDuasCasas(s.quantidade)) $(this).val(valorTexto(s.quantidade)); });
    $servicos.on("blur", ".servico-unitario", function () { const s = servicos[indiceServico(this)]; if (!temMaisDeDuasCasas(s.unitario)) $(this).val(valorTexto(s.unitario)); });
    $servicos.on("blur", ".servico-desconto, .servico-perc", function () {
        const s = servicos[indiceServico(this)];
        const $linha = $(this).closest(".item-servico");
        $linha.find(".servico-desconto").val(valorTexto(s.desconto));
        $linha.find(".servico-perc").val(valorTexto(percDesconto(s)));
    });

    $("#data_recebimento").on("change", () => {
        if (regras.data_parcelas === "DATA_PREVISAO_ENTREGA" && !parcelasManuais) gerarParcelas();
    });
    $(".campo-total").on("input change", () => {
        $("#valor_frete").prop("disabled", $("#tipo_frete").val() === "S");
        parcelasManuais = false;
        atualizarTotais();
    });
    $(".campo-valor").on("blur", function () { $(this).val(valorTexto(numeroDigitado($(this).val()))); });
    $("#forma_pagamento").on("change", aplicarForma);
    $(".campo-condicao").on("input change", () => {
        parcelasManuais = false;
        gerarParcelas();
    });
    $("#btn_gerar_parcelas").on("click", () => {
        parcelasManuais = false;
        gerarParcelas();
    });
    $("#tabela_parcelas").on("change", ".parcela-vencimento", function () {
        parcelas[$(this).closest("tr").data("indice")].vencimento = $(this).val();
        parcelasManuais = ajusteManual = true;
        conferirParcelas();
    });
    $("#tabela_parcelas").on("input", ".parcela-valor", function () {
        parcelas[$(this).closest("tr").data("indice")].valor = arred(numeroDigitado($(this).val()));
        parcelasManuais = ajusteManual = true;
        conferirParcelas();
    });
    $("#tabela_parcelas").on("blur", ".parcela-valor", function () {
        $(this).val(valorTexto(parcelas[$(this).closest("tr").data("indice")].valor));
    });
    $("#contato, #numero_pedido_fornecedor, #observacoes").on("input", resumirMais);

    $("#form-orcamento").on("input change", () => (alterado = true));
    $("#btn_salvar").on("click", salvar);
    $("#form-orcamento").on("keydown", "input", (e) => {
        if (e.key === "Enter") e.preventDefault();
    });
    $(window).on("beforeunload", (e) => {
        if (!alterado) return undefined;
        e.preventDefault();
        return "";
    });
}

// Orçamento carregado (situação decide a permissão de impressão: orçamento 027.06, pedido 028.04)
let registroAtual = null;

/** "Mais ações" na barra do registro aberto: o mesmo menu da listagem e da prévia (utils/acoes.js). */
function mostrarMaisAcoes(o) {
    const $grupo = $("#mais_acoes_registro");
    if (!$grupo.length) return;
    const registro = { ...o, destacar: o.destacar, status: o.status_codigo ? { codigo: o.status_codigo, nome: o.status_nome } : null };
    $grupo.html(`
        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" data-boundary="window" aria-expanded="false">
            <i class="fas fa-ellipsis-h mr-1"></i> Mais ações
        </button>
        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro">${itensMenu(registro)}</div>`).removeClass("d-none");
}

/** Depois de uma ação do menu: recarrega a tela (esperando fechar a janela aberta, ex.: observações). */
function recarregarDepoisDaAcao() {
    // Editando com alterações não salvas: não recarrega para não perder o que foi digitado
    if (modo === "edit" && alterado) {
        toastr["info"]("A ação foi gravada. Salve ou cancele a edição para ver o registro atualizado.");
        return;
    }
    const $aberta = $(".modal.show");
    alterado = false;
    if ($aberta.length) $aberta.one("hidden.bs.modal", () => location.reload());
    else location.reload();
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        $("#form-orcamento").data("modo", modo);
        if (modo !== "create") ligarAcoesCompra({ alterou: recarregarDepoisDaAcao });
        if (modo === "view") {
            $("#btn_aprovar").on("click", () => decidir(true));
            $("#btn_reprovar").on("click", () => decidir(false));
            $("#btn_imprimir").on("click", () => imprimirOrcamentos([registroAtual || { codigo: $("#id").val() }]));
            iniciarHistorico({ tabela: "cad_comp", registroId: $("#id").val() });
            await carregarListas();
            await carregar();
            return;
        }

        ligarEventos();
        desenharItens();
        desenharServicos();
        await carregarListas();
        if (modo === "edit") {
            iniciarHistorico({ tabela: "cad_comp", registroId: $("#id").val() });
            await carregar();
            await carregarPadroes(false);
        } else {
            await carregarPadroes();
            gerarParcelas();
        }
        $("#valor_frete").prop("disabled", $("#tipo_frete").val() === "S");
        alterado = false;
        if (modo === "create") $("#fornecedor-texto").trigger("focus");
    });
}
