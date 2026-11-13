import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarCliente, textoCliente } from "../../../helpers/buscas/cliente.js";
import { buscarImovel, textoImovel } from "../../../helpers/buscas/imovel.js";
import { tabelaParcelas, tabelaDecimos, tabelaObservacoes } from "../utils/acoes.js";

/*
 * Cadastro do contrato de locação (criar, editar e visualizar), como u_cadastrolocacoes.pas:
 *   - empresa (só as liberadas), locatário, vigência, dias de fechamento e de vencimento e tipo de recebimento
 *     obrigatórios; o fim da vigência é calculado pelo início e pelos anos;
 *   - imóveis com o valor mensal da locação (um imóvel não pode estar em outra locação ativa no mesmo período —
 *     a API confere) e descontos mensais por imóvel (valor ou percentual, sem sobreposição de períodos);
 *   - parcelas e 13º calculados pela API (POST /locacao/calcular_parcelas, a mesma regra do desktop): mudar a
 *     vigência, os dias, a quantidade, os imóveis ou os descontos depois de calcular exige calcular de novo antes de
 *     salvar; parcelas faturadas ou em prévia ficam travadas;
 *   - fiadores com os bens, faturamento da loja, Res Sperata (só consulta nesta fase) e anexos (JPG, JPEG ou PDF
 *     até 1,5 MB).
 * A API confere tudo de novo (422 com a lista dos problemas, 403 com o caminho da permissão).
 */

const EXTENSOES = { jpg: ".JPG", jpeg: ".JPEG", pdf: ".PDF" };
const TAMANHO_MAX = 1.5 * 1024 * 1024;
const SITUACOES = { A: "Ativo", I: "Inativo", C: "Cancelado" };
const CLIENTES = {
    locatario: "Locatário",
    representante: "Representante legal",
    fiador1: "Fiador 1",
    fiador2: "Fiador 2",
};

let modo = "create";
let alterado = false;
let opcoes = { empresas: [], padrao: null, indices: [], relatorios: [], tipos_recebimento: [] };
let registro = null;
let imoveis = [];
let descontos = [];
let parcelas = [];
let decimos = [];
let editandoImovel = -1;
let imovelEscolhido = null;
let precisaRecalcular = false;
let calculou = false;
let anexosExistentes = [];
let anexosNovos = [];
let anexosRemover = [];

const urlBase = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataValida = (d) => (d && /^\d{4}-\d{2}-\d{2}/.test(String(d)) && String(d).slice(0, 4) > "1900" ? String(d).slice(0, 10) : "");
const dataBr = (iso) => (dataValida(iso) ? dataValida(iso).split("-").reverse().join("/") : "");
const num = (v, casas = 2) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const lerNumero = (seletor) => { const v = parseFloat(String($(seletor).val() ?? "").replace(",", ".")); return Number.isFinite(v) ? v : 0; };
const arred = (v) => Math.round((Number(v) || 0) * 100) / 100;
const leitura = () => modo === "view";
const marcarAlterado = () => { if (!leitura()) alterado = true; };
const chaveImovel = (i) => `${i.tipo_imovel || "B"}:${i.imovel}`;
const lista = (d) => (Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []));
const revisar = (titulo, problemas) => Swal.fire({ icon: "warning", title: titulo, html: `<ul class="text-left mb-0">${problemas.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` })
    .then(() => $(problemas[0].campo).trigger("focus"));

// ---------------------------------------------------------------- opções (empresas, tipos de recebimento, índices, modelos)

const codigoDe = (o) => o.codigo ?? o.id ?? o.filial;
const nomeDe = (o) => o.nome ?? o.descricao ?? "";

async function carregarOpcoes() {
    const r = await api_get("/locacao/opcoes").catch(() => null);
    opcoes = { empresas: [], padrao: null, indices: [], relatorios: [], tipos_recebimento: [], ...(r || {}) };
    const $f = $("#filial").empty().append(new Option(opcoes.empresas.length ? "Escolha a empresa" : "Nenhuma empresa liberada para você", ""));
    opcoes.empresas.forEach((e) => $f.append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    const $t = $("#tipo_recebimento").empty().append(new Option("Escolha o tipo de recebimento", ""));
    (opcoes.tipos_recebimento || []).forEach((t) => $t.append(new Option(`${codigoDe(t)} - ${nomeDe(t)}`, codigoDe(t))));
    const $i = $("#indice_financeiro").empty().append(new Option("Nenhum", "0"));
    (opcoes.indices || []).forEach((t) => $i.append(new Option(nomeDe(t), codigoDe(t))));
    const $m = $("#relatorio").empty().append(new Option("Indefinido", "0"));
    (opcoes.relatorios || []).forEach((t) => $m.append(new Option(`${codigoDe(t)} - ${nomeDe(t)}`, codigoDe(t))));
}

/** Seleciona o valor gravado; se ele não estiver na lista (ex.: empresa não liberada), entra com o nome que veio. */
function garantirOpcao(seletor, valor, nome) {
    if (valor && !$(`${seletor} option[value="${String(valor).replace(/"/g, "")}"]`).length) $(seletor).append(new Option(`${valor}${nome ? ` - ${nome}` : ""}`, valor));
    $(seletor).val(valor ? String(valor) : $(seletor).find("option").first().val());
}

// ---------------------------------------------------------------- clientes (locatário, representante, fiadores)

function definirCliente(campo, codigo, nome) {
    $(`#${campo}`).val(Number(codigo) || 0);
    $(`#${campo}_texto`).val(Number(codigo) ? `${codigo} - ${nome || `Cliente ${codigo}`}` : "");
}

function escolherCliente(campo) {
    if (leitura()) return;
    // Busca de cliente única do projeto (helpers/buscas/cliente.js)
    buscarCliente({
        titulo: CLIENTES[campo] || "Cliente",
        aoSelecionar: (r) => {
            $(`#${campo}`).val(Number(r.codigo));
            $(`#${campo}_texto`).val(textoCliente(r));
            marcarAlterado();
        },
        aoLimpar: campo === "locatario" ? undefined : () => { definirCliente(campo, 0); marcarAlterado(); },
        temValor: () => Number($(`#${campo}`).val()) > 0,
    });
}

// ---------------------------------------------------------------- vigência

/** Fim = início + anos − 1 dia (como o desktop). */
function calcularFim() {
    const inicio = $("#vigencia_inicial").val();
    const anos = Math.max(parseInt($("#duracao").val(), 10) || 0, 0);
    if (!inicio || !anos) return;
    const d = new Date(`${inicio}T12:00:00`);
    d.setFullYear(d.getFullYear() + anos);
    d.setDate(d.getDate() - 1);
    $("#vigencia_final").val(d.toISOString().slice(0, 10));
    // Quantidade de parcelas sugerida: 12 por ano, só no contrato novo ainda sem parcelas
    if (modo === "create" && !parcelas.length) $("#qtde_parcelas").val(anos * 12);
}

// ---------------------------------------------------------------- recálculo das parcelas

/** Depois de calcular, mudar o que entra no cálculo exige calcular de novo antes de salvar. */
function exigirRecalculo(motivo) {
    if (leitura()) return;
    if (!parcelas.length && modo === "create") return;
    precisaRecalcular = true;
    $("#aviso_recalcular").removeClass("d-none").find("span").text(`${motivo} Clique em "Calcular parcelas" antes de salvar.`);
}

function desenharParcelas() {
    if (!parcelas.length) {
        $("#lista_parcelas").html(`<p class="text-muted mb-2">${leitura() ? "Nenhuma parcela neste contrato." : 'Inclua os imóveis, informe a vigência e os dias e clique em "Calcular parcelas".'}</p>`);
    } else {
        const abertas = parcelas.filter((p) => (p.situacao || "A") === "A");
        const totalAberto = abertas.reduce((t, p) => t + (Number(p.valor) || 0), 0);
        $("#lista_parcelas").html(`<div class="tela-resumo mb-2">${parcelas.length} parcela(s) · ${abertas.length} em aberto (${moeda(totalAberto)})</div>${tabelaParcelas(parcelas)}`);
    }
    $("#lista_decimos").html(decimos.length ? tabelaDecimos(decimos) : `<p class="text-muted mb-2">${$("#calcular_13").is(":checked") ? "Os décimos aparecem depois de calcular as parcelas." : "O contrato não cobra o 13º."}</p>`);
}

function dadosDoContrato() {
    return {
        filial: Number($("#filial").val()) || 0,
        locatario: Number($("#locatario").val()) || 0,
        representante: Number($("#representante").val()) || 0,
        fiador1: Number($("#fiador1").val()) || 0,
        fiador2: Number($("#fiador2").val()) || 0,
        bens_fiador1: $("#bens_fiador1").val().trim(),
        bens_fiador2: $("#bens_fiador2").val().trim(),
        vigencia_inicial: $("#vigencia_inicial").val(),
        vigencia_final: $("#vigencia_final").val(),
        duracao: parseInt($("#duracao").val(), 10) || 1,
        dia_fechamento: parseInt($("#dia_fechamento").val(), 10) || 0,
        dia_vencimento: parseInt($("#dia_vencimento").val(), 10) || 0,
        qtde_parcelas: parseInt($("#qtde_parcelas").val(), 10) || 0,
        tipo_recebimento: Number($("#tipo_recebimento").val()) || 0,
        indice_financeiro: Number($("#indice_financeiro").val()) || 0,
        relatorio: Number($("#relatorio").val()) || 0,
        valor_minimo_fatur: lerNumero("#valor_minimo_fatur"),
        perc_fatur: lerNumero("#perc_fatur"),
        data_carencia_fatur: $("#data_carencia_fatur").val() || null,
        valor_multa: lerNumero("#valor_multa"),
        calcular_13: $("#calcular_13").is(":checked") ? "S" : "N",
        taxa_repasse_13: lerNumero("#taxa_repasse_13"),
        fatur_loja_decimo: $("#fatur_loja_decimo").val() === "D" ? "D" : "S",
        unificar_imoveis: $("#unificar_imoveis").is(":checked") ? "S" : "N",
        agrupar_boleto: $("#agrupar_boleto").is(":checked") ? "S" : "N",
        calcular_irrf: $("#calcular_irrf").is(":checked") ? "S" : "N",
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        imoveis: imoveis.map((i) => ({ imovel: i.imovel, tipo_imovel: i.tipo_imovel || "B", valor_locacao: arred(i.valor_locacao), mensal_anual: i.mensal_anual || "M" })),
        descontos: descontos.map((d) => ({ controle: d.controle || 0, imovel: d.imovel, tipo_imovel: d.tipo_imovel || "B", vigencia_inicial: d.vigencia_inicial,
            vigencia_final: d.vigencia_final, valor_desconto: arred(d.valor_desconto), perc_desconto: arred(d.perc_desconto) })),
    };
}

/** O que o cálculo precisa: lista os campos que faltam. */
function pendentesDoCalculo() {
    const pendentes = [];
    const inicio = $("#vigencia_inicial").val();
    const fim = $("#vigencia_final").val();
    if (!inicio) pendentes.push({ campo: "#vigencia_inicial", texto: "Início da vigência" });
    if (!fim) pendentes.push({ campo: "#vigencia_final", texto: "Fim da vigência" });
    if (inicio && fim && fim < inicio) pendentes.push({ campo: "#vigencia_final", texto: "O fim da vigência deve ser igual ou depois do início" });
    const fechamento = parseInt($("#dia_fechamento").val(), 10);
    if (!(fechamento >= 1 && fechamento <= 31)) pendentes.push({ campo: "#dia_fechamento", texto: "Dia de fechamento (1 a 31)" });
    const vencimento = parseInt($("#dia_vencimento").val(), 10);
    if (!(vencimento >= 1 && vencimento <= 31)) pendentes.push({ campo: "#dia_vencimento", texto: "Dia de vencimento (1 a 31)" });
    const qtde = parseInt($("#qtde_parcelas").val(), 10);
    if (!(qtde >= 1 && qtde <= 600)) pendentes.push({ campo: "#qtde_parcelas", texto: "Quantidade de parcelas (1 a 600)" });
    if (!imoveis.length) pendentes.push({ campo: "#btn_buscar_imovel", texto: "Inclua ao menos um imóvel" });
    if (imoveis.some((i) => !(Number(i.valor_locacao) > 0))) pendentes.push({ campo: "#imovel_valor", texto: "Informe o valor da locação de todos os imóveis" });
    return pendentes;
}

async function calcularParcelas() {
    const pendentes = pendentesDoCalculo();
    if (pendentes.length) return revisar("Para calcular as parcelas, revise", pendentes);
    const temFaturada = parcelas.some((p) => p.situacao && p.situacao !== "A");
    if (parcelas.length) {
        const r = await Swal.fire({
            icon: "question",
            title: "Calcular as parcelas de novo?",
            html: `As parcelas em aberto serão refeitas com a vigência, os imóveis e os descontos da tela.${temFaturada ? "<br><b>As faturadas ou em prévia não mudam.</b>" : ""}`,
            showCancelButton: true, confirmButtonText: "Calcular", cancelButtonText: "Voltar",
        });
        if (!r.isConfirmed) return;
    }
    const $botao = $("#btn_calcular").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Calculando...');
    const corpo = dadosDoContrato();
    if (registro && modo === "edit") corpo.codigo = registro.codigo;
    const resultado = await api_requisicao("POST", "/locacao/calcular_parcelas", corpo);
    $botao.prop("disabled", false).html('<i class="fas fa-calculator mr-1"></i> Calcular parcelas');
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível calcular as parcelas");
    parcelas = lista(resultado.dados && resultado.dados.parcelas);
    decimos = lista(resultado.dados && resultado.dados.decimos);
    const avisos = (resultado.dados && resultado.dados.avisos) || [];
    $("#avisos_calculo").html(avisos.length ? `<div class="alert alert-info"><ul class="mb-0 pl-3">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul></div>` : "");
    precisaRecalcular = false;
    calculou = true;
    $("#aviso_recalcular").addClass("d-none");
    marcarAlterado();
    desenharParcelas();
    toastr["success"](`${parcelas.length} parcela(s) calculada(s).`, "Parcelas");
}

// ---------------------------------------------------------------- imóveis

function desenharImoveis() {
    const $corpo = $("#tabela_imoveis tbody").empty();
    if (!imoveis.length) $corpo.append(`<tr><td colspan="${leitura() ? 3 : 4}" class="text-muted">Nenhum imóvel. ${leitura() ? "" : "Escolha o imóvel, informe o valor e clique em Adicionar."}</td></tr>`);
    imoveis.forEach((i, n) => {
        const acoes = leitura() ? "" : `<td class="text-right text-nowrap">
            <button type="button" class="btn btn-sm btn-light border btn-editar-imovel" data-i="${n}" title="Alterar o valor"><i class="fas fa-pen"></i></button>
            <button type="button" class="btn btn-sm btn-light border btn-remover-imovel" data-i="${n}" title="Retirar"><i class="fas fa-times text-danger"></i></button></td>`;
        const reajuste = dataValida(i.data_ultimo_reajuste) ? `${dataBr(i.data_ultimo_reajuste)}${Number(i.valor_ultimo_reajuste) ? ` · antes ${moeda(i.valor_ultimo_reajuste)}` : ""}` : "—";
        $corpo.append(`<tr class="${n === editandoImovel ? "table-active" : ""}">
            <td><div class="grid-titulo">${escapar(i.nome || `Imóvel ${i.imovel}`)}</div><div class="grid-subtitulo">Cód. ${escapar(i.imovel)}${i.tipo_imovel === "S" ? " · sub-box" : ""}</div></td>
            <td class="text-right grid-numero">${moeda(i.valor_locacao)}</td>
            <td class="text-nowrap">${reajuste}</td>${acoes}</tr>`);
    });
    $("#total_imoveis").text(moeda(imoveis.reduce((t, i) => t + (Number(i.valor_locacao) || 0), 0)));
    // Imóveis disponíveis para os descontos
    const atual = $("#desconto_imovel").val();
    const $s = $("#desconto_imovel").empty();
    if (!imoveis.length) $s.append(new Option("Inclua os imóveis primeiro", ""));
    imoveis.forEach((i) => $s.append(new Option(`${i.imovel} - ${i.nome || ""}`, chaveImovel(i))));
    if (atual && $s.find(`option[value="${atual}"]`).length) $s.val(atual);
}

function limparLinhaImovel() {
    editandoImovel = -1;
    imovelEscolhido = null;
    $("#imovel_texto").val("");
    $("#imovel_valor").val("");
    $("#btn_adicionar_imovel span").text("Adicionar");
    $("#btn_buscar_imovel").prop("disabled", false);
}

function escolherImovel() {
    if (editandoImovel >= 0) return;
    buscarImovel({
        titulo: "Imóvel da locação",
        params: () => ({ ativo: "S", ...($("#filial").val() ? { filial: $("#filial").val() } : {}) }),
        aoSelecionar: (r) => {
            imovelEscolhido = { imovel: Number(r.codigo), tipo_imovel: "B", nome: String(textoImovel(r)).replace(/^\d+\s-\s/, "") };
            $("#imovel_texto").val(textoImovel(r));
            if (r.locatario_nome && (!registro || !imoveis.some((i) => i.imovel === Number(r.codigo)))) {
                toastr["warning"](`O imóvel está locado para ${r.locatario_nome}. Confira a vigência: a API recusa imóvel em outra locação ativa no mesmo período.`, "Imóvel locado");
            }
            $("#imovel_valor").trigger("focus");
        },
    });
}

function adicionarImovel() {
    const valor = arred(lerNumero("#imovel_valor"));
    const problemas = [];
    const item = editandoImovel >= 0 ? imoveis[editandoImovel] : imovelEscolhido;
    if (!item) problemas.push({ campo: "#btn_buscar_imovel", texto: "Escolha o imóvel." });
    else if (editandoImovel < 0 && imoveis.some((i) => chaveImovel(i) === chaveImovel(item))) problemas.push({ campo: "#btn_buscar_imovel", texto: "Este imóvel já está no contrato." });
    if (!(valor > 0)) problemas.push({ campo: "#imovel_valor", texto: "Informe o valor mensal da locação." });
    if (problemas.length) return revisar("Revise o imóvel", problemas);
    if (editandoImovel >= 0) imoveis[editandoImovel] = { ...imoveis[editandoImovel], valor_locacao: valor };
    else imoveis.push({ ...item, valor_locacao: valor, mensal_anual: "M" });
    exigirRecalculo(editandoImovel >= 0 ? "O valor de um imóvel mudou." : "Um imóvel foi incluído.");
    marcarAlterado();
    limparLinhaImovel();
    desenharImoveis();
}

function editarImovel(n) {
    editandoImovel = n;
    imovelEscolhido = null;
    $("#imovel_texto").val(`${imoveis[n].imovel} - ${imoveis[n].nome || ""}`);
    $("#imovel_valor").val(imoveis[n].valor_locacao).trigger("focus");
    $("#btn_adicionar_imovel span").text("Atualizar");
    $("#btn_buscar_imovel").prop("disabled", true);
    desenharImoveis();
}

async function removerImovel(n) {
    const i = imoveis[n];
    const comDesconto = descontos.filter((d) => chaveImovel(d) === chaveImovel(i)).length;
    const r = await Swal.fire({
        icon: "question", title: "Retirar o imóvel do contrato?",
        html: `${escapar(i.nome || `Imóvel ${i.imovel}`)}${comDesconto ? `<br>${comDesconto} desconto(s) deste imóvel também saem.` : ""}<br><small class="text-muted">O imóvel volta a ficar livre ao salvar, se não estiver em outra locação ativa.</small>`,
        showCancelButton: true, confirmButtonText: "Retirar", cancelButtonText: "Cancelar",
    });
    if (!r.isConfirmed) return;
    descontos = descontos.filter((d) => chaveImovel(d) !== chaveImovel(i));
    imoveis.splice(n, 1);
    limparLinhaImovel();
    exigirRecalculo("Um imóvel foi retirado.");
    marcarAlterado();
    desenharImoveis();
    desenharDescontos();
}

// ---------------------------------------------------------------- descontos

function desenharDescontos() {
    if (!descontos.length) return $("#lista_descontos").html('<p class="text-muted mb-2">Nenhum desconto.</p>');
    const linhas = descontos.map((d, n) => `<tr>
        <td>${escapar(d.imovel_nome || (imoveis.find((i) => chaveImovel(i) === chaveImovel(d)) || {}).nome || `Imóvel ${d.imovel}`)}</td>
        <td class="text-nowrap">${dataBr(d.vigencia_inicial)} a ${dataBr(d.vigencia_final)}</td>
        <td class="text-right grid-numero">${Number(d.valor_desconto) ? moeda(d.valor_desconto) : `${num(d.perc_desconto)}%`}</td>
        ${leitura() ? "" : `<td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-remover-desconto" data-i="${n}" title="Retirar"><i class="fas fa-times text-danger"></i></button></td>`}</tr>`);
    $("#lista_descontos").html(`<div class="table-responsive"><table class="table table-sm grid-padrao mb-2"><thead><tr><th>Imóvel</th><th>Período</th><th class="text-right">Desconto mensal</th>${leitura() ? "" : "<th></th>"}</tr></thead><tbody>${linhas.join("")}</tbody></table></div>`);
}

function adicionarDesconto() {
    const chave = $("#desconto_imovel").val();
    const imovel = imoveis.find((i) => chaveImovel(i) === chave);
    const inicio = $("#desconto_inicio").val();
    const fim = $("#desconto_fim").val();
    const valor = arred(lerNumero("#desconto_valor"));
    const perc = arred(lerNumero("#desconto_perc"));
    const problemas = [];
    if (!imovel) problemas.push({ campo: "#desconto_imovel", texto: "Escolha o imóvel do desconto." });
    if (!inicio || !fim) problemas.push({ campo: "#desconto_inicio", texto: "Informe o período do desconto." });
    else if (fim < inicio) problemas.push({ campo: "#desconto_fim", texto: "O fim do desconto deve ser igual ou depois do início." });
    if (valor < 0 || perc < 0) problemas.push({ campo: "#desconto_valor", texto: "O desconto não pode ser negativo." });
    if (valor > 0 && perc > 0) problemas.push({ campo: "#desconto_valor", texto: "Informe o valor ou o percentual, não os dois." });
    if (!(valor > 0) && !(perc > 0)) problemas.push({ campo: "#desconto_valor", texto: "Informe o valor ou o percentual do desconto." });
    if (perc > 100) problemas.push({ campo: "#desconto_perc", texto: "O percentual vai até 100%." });
    if (imovel && valor > Number(imovel.valor_locacao)) problemas.push({ campo: "#desconto_valor", texto: `O desconto passa do valor da locação do imóvel (${moeda(imovel.valor_locacao)}).` });
    if (imovel && inicio && fim) {
        const sobreposto = descontos.find((d) => chaveImovel(d) === chave && d.vigencia_inicial <= fim && d.vigencia_final >= inicio);
        if (sobreposto) problemas.push({ campo: "#desconto_inicio", texto: `Este imóvel já tem desconto de ${dataBr(sobreposto.vigencia_inicial)} a ${dataBr(sobreposto.vigencia_final)}; os períodos não podem se sobrepor.` });
    }
    if (problemas.length) return revisar("Revise o desconto", problemas);
    descontos.push({ controle: 0, imovel: imovel.imovel, tipo_imovel: imovel.tipo_imovel || "B", imovel_nome: imovel.nome, vigencia_inicial: inicio, vigencia_final: fim, valor_desconto: valor, perc_desconto: valor > 0 ? 0 : perc });
    descontos.sort((a, b) => (chaveImovel(a) + a.vigencia_inicial).localeCompare(chaveImovel(b) + b.vigencia_inicial));
    $("#desconto_inicio, #desconto_fim, #desconto_valor, #desconto_perc").val("");
    exigirRecalculo("Um desconto foi incluído.");
    marcarAlterado();
    desenharDescontos();
}

async function removerDesconto(n) {
    const d = descontos[n];
    const r = await Swal.fire({
        icon: "question", title: "Retirar o desconto?",
        html: `${dataBr(d.vigencia_inicial)} a ${dataBr(d.vigencia_final)} · ${Number(d.valor_desconto) ? moeda(d.valor_desconto) : `${num(d.perc_desconto)}%`}<br><small class="text-muted">Parcelas já faturadas com este desconto não mudam.</small>`,
        showCancelButton: true, confirmButtonText: "Retirar", cancelButtonText: "Cancelar",
    });
    if (!r.isConfirmed) return;
    descontos.splice(n, 1);
    exigirRecalculo("Um desconto foi retirado.");
    marcarAlterado();
    desenharDescontos();
}

// ---------------------------------------------------------------- Res Sperata (só consulta)

function desenharLuvas(luvas) {
    $("#qtd_luvas").text(luvas.length);
    if (!luvas.length) return $("#lista_luvas").html('<p class="text-muted mb-0">Nenhuma parcela de Res Sperata.</p>');
    const SIT = { A: ["warning", "Aberta"], F: ["success", "Faturada"], C: ["secondary", "Cancelada"], P: ["info", "Prévia"] };
    const linhas = luvas.map((l) => { const [cor, txt] = SIT[l.situacao] || ["light", l.situacao || "—"]; return `<tr><td class="grid-numero">${escapar(l.parcela)}</td>
        <td class="text-nowrap">${dataBr(l.vencimento)}</td><td class="text-right grid-numero">${moeda(l.valor)}</td><td>${l.prazo ? `${escapar(l.prazo)} dias` : "—"}</td>
        <td><span class="badge badge-${cor}">${txt}</span></td></tr>`; });
    $("#lista_luvas").html(`<div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Parc.</th><th>Vencimento</th><th class="text-right">Valor</th><th>Prazo</th><th>Situação</th></tr></thead><tbody>${linhas.join("")}</tbody></table></div>`);
}

// ---------------------------------------------------------------- anexos

const tamanhoTexto = (b) => (b >= 1048576 ? `${num(b / 1048576, 1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const ehImagem = (tipo) => [".JPG", ".JPEG"].includes(String(tipo || "").toUpperCase());
const iconeAnexo = (tipo) => (String(tipo).toUpperCase() === ".PDF" ? "fa-file-pdf text-danger" : "fa-file-image text-primary");
const cartaoAnexo = (icone, titulo, sub, botoes) => `<div class="d-flex align-items-center border rounded p-2 mb-2" style="gap:.6rem">
    <i class="fas ${icone} fa-lg fa-fw"></i>
    <div class="flex-fill" style="min-width:0"><div class="grid-titulo text-truncate">${titulo}</div><div class="grid-subtitulo">${sub}</div></div>${botoes}</div>`;

function desenharAnexos() {
    const visiveis = anexosExistentes.filter((a) => !anexosRemover.includes(a.id));
    $("#qtd_anexos").text(visiveis.length + anexosNovos.length);
    const remover = (classe, atributo) => (leitura() ? "" : `<button type="button" class="btn btn-sm btn-light border ${classe}" ${atributo} title="Remover"><i class="fas fa-times text-danger"></i></button>`);
    const itens = [
        ...visiveis.map((a) => cartaoAnexo(iconeAnexo(a.tipo), escapar(a.descricao), `${escapar(a.tipo)} · ${tamanhoTexto(a.tamanho)}${a.data_cadastro ? ` · ${dataBr(a.data_cadastro)}` : ""}`,
            `${ehImagem(a.tipo) ? `<button type="button" class="btn btn-sm btn-light border btn-ver-anexo" data-id="${a.id}" title="Ver a imagem"><i class="fas fa-eye"></i></button>` : ""}
            <button type="button" class="btn btn-sm btn-light border btn-abrir-anexo" data-id="${a.id}" title="Abrir ou baixar"><i class="fas fa-download"></i><span class="d-none d-md-inline ml-1">Baixar</span></button>${remover("btn-remover-anexo", `data-id="${a.id}"`)}`)),
        ...anexosNovos.map((a, i) => cartaoAnexo(iconeAnexo(a.tipo), `${escapar(a.descricao)} <span class="badge badge-warning">a gravar</span>`, `${escapar(a.arquivo)} · ${tamanhoTexto(a.tamanho)}`,
            `${ehImagem(a.tipo) ? `<button type="button" class="btn btn-sm btn-light border btn-ver-anexo-novo" data-i="${i}" title="Ver a imagem"><i class="fas fa-eye"></i></button>` : ""}${remover("btn-remover-anexo-novo", `data-i="${i}"`)}`)),
    ];
    $("#lista_anexos").html(itens.join("") || '<p class="text-muted mb-2">Nenhum anexo.</p>');
}

function mostrarPrevia(url, descricao) {
    $("#previa_anexo").removeClass("d-none").html(`<img src="${url}" alt="${escapar(descricao)}" class="img-fluid border rounded" style="max-height:360px"><div class="grid-subtitulo mt-1">${escapar(descricao)}</div>`);
}

function adicionarAnexo() {
    const descricao = $("#anexo_descricao").val().trim();
    const arquivo = $("#anexo_arquivo")[0].files[0];
    const problemas = [];
    if (!descricao) problemas.push({ campo: "#anexo_descricao", texto: "Informe a descrição do anexo." });
    const extensao = arquivo ? EXTENSOES[String(arquivo.name.split(".").pop() || "").toLowerCase()] : null;
    if (!arquivo) problemas.push({ campo: "#anexo_arquivo", texto: "Escolha o arquivo." });
    else if (!extensao) problemas.push({ campo: "#anexo_arquivo", texto: "Só são aceitos arquivos JPG, JPEG ou PDF." });
    else if (arquivo.size > TAMANHO_MAX) problemas.push({ campo: "#anexo_arquivo", texto: `O arquivo tem ${tamanhoTexto(arquivo.size)}; o máximo é 1,5 MB.` });
    if (problemas.length) return revisar("Revise o anexo", problemas);
    const leitor = new FileReader();
    leitor.onload = () => {
        const dataUrl = String(leitor.result);
        anexosNovos.push({ descricao, tipo: extensao, arquivo: arquivo.name, tamanho: arquivo.size, dataUrl, conteudo: dataUrl.replace(/^data:[^,]*,/, "") });
        $("#anexo_descricao").val("");
        $("#anexo_arquivo").val("");
        marcarAlterado();
        desenharAnexos();
        if (ehImagem(extensao)) mostrarPrevia(dataUrl, descricao);
    };
    leitor.onerror = () => toastr["error"]("Não foi possível ler o arquivo.");
    leitor.readAsDataURL(arquivo);
}

/** Arquivo gravado (a API devolve o conteúdo; o pedido leva o token do usuário). */
async function baixarAnexo(id) {
    const resposta = await fetch(`${window.api_url}/locacao/${encodeURIComponent(registro.codigo)}/anexo/${encodeURIComponent(id)}`, { headers: { ...window.headers, Accept: "*/*" } });
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    return URL.createObjectURL(await resposta.blob());
}

async function abrirAnexo(id) {
    const aba = window.open("", "_blank");
    try {
        const url = await baixarAnexo(id);
        if (aba) aba.location.href = url;
        else window.open(url, "_blank");
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
        if (aba) aba.close();
        toastr["error"]("Não foi possível abrir o anexo agora. Tente novamente.");
    }
}

async function verAnexo(id) {
    const a = anexosExistentes.find((x) => String(x.id) === String(id));
    try { mostrarPrevia(await baixarAnexo(id), a ? a.descricao : ""); } catch (e) { toastr["error"]("Não foi possível carregar a imagem agora."); }
}

// ---------------------------------------------------------------- carga

function preencher(r) {
    garantirOpcao("#filial", r.filial, r.empresa_nome);
    definirCliente("locatario", r.locatario, r.locatario_nome);
    definirCliente("representante", r.representante, r.representante_nome);
    definirCliente("fiador1", r.fiador1, r.fiador1_nome);
    definirCliente("fiador2", r.fiador2, r.fiador2_nome);
    $("#bens_fiador1").val(r.bens_fiador1 || "");
    $("#bens_fiador2").val(r.bens_fiador2 || "");
    $("#ativo").prop("checked", r.ativo !== "N");
    $("#vigencia_inicial").val(dataValida(r.vigencia_inicial));
    $("#vigencia_final").val(dataValida(r.vigencia_final));
    $("#duracao").val(r.duracao || 1);
    $("#dia_fechamento").val(r.dia_fechamento || "");
    $("#dia_vencimento").val(r.dia_vencimento || "");
    $("#qtde_parcelas").val(r.qtde_parcelas || 12);
    garantirOpcao("#tipo_recebimento", Number(r.tipo_recebimento) || "", r.tipo_recebimento_nome);
    garantirOpcao("#indice_financeiro", Number(r.indice_financeiro) || "0", r.indice_nome);
    garantirOpcao("#relatorio", Number(r.relatorio) || "0");
    $("#valor_minimo_fatur").val(r.valor_minimo_fatur || "");
    $("#perc_fatur").val(r.perc_fatur || "");
    $("#data_carencia_fatur").val(dataValida(r.data_carencia_fatur));
    $("#valor_multa").val(r.valor_multa || "");
    $("#calcular_13").prop("checked", r.calcular_13 !== "N");
    $("#taxa_repasse_13").val(r.taxa_repasse_13 || "");
    $("#fatur_loja_decimo").val(r.fatur_loja_decimo === "D" ? "D" : "S");
    $("#unificar_imoveis").prop("checked", r.unificar_imoveis === "S");
    $("#agrupar_boleto").prop("checked", r.agrupar_boleto === "S");
    $("#calcular_irrf").prop("checked", r.calcular_irrf !== "N");
    imoveis = lista(r.imoveis).map((i) => ({ ...i, imovel: Number(i.imovel), tipo_imovel: i.tipo_imovel || "B", valor_locacao: Number(i.valor_locacao) || 0 }));
    descontos = lista(r.descontos).map((d) => ({ ...d, imovel: Number(d.imovel), tipo_imovel: d.tipo_imovel || "B",
        vigencia_inicial: dataValida(d.vigencia_inicial), vigencia_final: dataValida(d.vigencia_final), valor_desconto: Number(d.valor_desconto) || 0, perc_desconto: Number(d.perc_desconto) || 0 }));
    parcelas = lista(r.parcelas);
    decimos = lista(r.decimos);
    $("#valor_res_sperata").text(moeda(r.valor_res_sperata));
    desenharLuvas(lista(r.luvas));
}

async function carregar() {
    const resposta = await api_requisicao("GET", "/locacao/" + encodeURIComponent($("#id").val()));
    if (!resposta.ok || !resposta.dados || resposta.dados.locatario === undefined) {
        Swal.fire({ icon: "error", title: "Contrato de locação não encontrado", text: resposta.mensagem || "" }).then(() => (location.href = urlBase() + "/realty/leases"));
        return false;
    }
    registro = resposta.dados;
    preencher(registro);
    $("#data_cadastro").text(dataBr(registro.data_cadastro) || "—");
    $("#data_alteracao").text(dataBr(registro.data_alteracao) || "—");
    $("#data_aprovacao").html(dataBr(registro.data_aprovacao) || '<span class="badge badge-warning">Pendente</span>');
    anexosExistentes = lista(registro.anexos);
    const avisos = [];
    if (registro.situacao === "C") avisos.push(`<i class="fas fa-ban mr-1"></i> Locação <b>cancelada</b>${dataBr(registro.data_cancelamento) ? ` em ${dataBr(registro.data_cancelamento)}` : ""}. O motivo está no "Histórico de observações".`);
    else if (registro.situacao === "I") avisos.push('<i class="fas fa-toggle-off mr-1"></i> Locação <b>inativa</b>: os imóveis estão livres para outra locação.');
    if (dataBr(registro.data_aprovacao) && modo === "edit") avisos.push(`<i class="fas fa-check-circle mr-1"></i> Contrato aprovado em ${dataBr(registro.data_aprovacao)}: confira com a administração antes de mudar valores e parcelas.`);
    if (registro.tem_parcela_faturada === "S" && modo === "edit") avisos.push('<i class="fas fa-lock mr-1"></i> O contrato tem parcelas faturadas: elas não mudam ao calcular de novo.');
    $("#aviso_situacao").toggleClass("d-none", !avisos.length).html(avisos.join("<br>"));
    if (registro.tem_parcela_faturada === "S" && !leitura()) $("#calcular_13").prop("disabled", true).attr("title", "Com parcelas faturadas, o 13º não pode ser trocado.");
    return true;
}

async function carregarObservacoes() {
    const r = await api_requisicao("GET", `/locacao/${encodeURIComponent($("#id").val())}/observacoes`);
    const itens = r.ok ? lista(r.dados) : [];
    $("#qtd_observacoes").text(r.ok ? itens.length : "—");
    $("#lista_observacoes").html(r.ok ? tabelaObservacoes(itens)
        : r.status === 403 ? `<div class="alert alert-warning mb-0">${r.mensagem}</div>` : '<p class="text-muted mb-0">Não foi possível carregar as observações.</p>');
}

// ---------------------------------------------------------------- validação e gravação

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    if (!$("#filial").val()) pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!(Number($("#locatario").val()) > 0)) pendentes.push({ campo: "#btn_buscar_locatario", texto: "Locatário" });
    if (!$("#tipo_recebimento").val()) pendentes.push({ campo: "#tipo_recebimento", texto: "Tipo de recebimento" });
    const anos = parseInt($("#duracao").val(), 10);
    if (!(anos >= 1 && anos <= 99)) pendentes.push({ campo: "#duracao", texto: "Anos de contrato: de 1 a 99" });
    pendentes.push(...pendentesDoCalculo());
    const locatario = Number($("#locatario").val()) || 0;
    const fiador1 = Number($("#fiador1").val()) || 0;
    const fiador2 = Number($("#fiador2").val()) || 0;
    if (fiador1 && fiador1 === locatario) pendentes.push({ campo: "#btn_buscar_fiador1", texto: "O fiador 1 não pode ser o próprio locatário" });
    if (fiador2 && fiador2 === locatario) pendentes.push({ campo: "#btn_buscar_fiador2", texto: "O fiador 2 não pode ser o próprio locatário" });
    if (fiador2 && fiador2 === fiador1) pendentes.push({ campo: "#btn_buscar_fiador2", texto: "O fiador 2 deve ser diferente do fiador 1" });
    if (fiador2 && !fiador1) pendentes.push({ campo: "#btn_buscar_fiador1", texto: "Informe o fiador 1 antes do fiador 2" });
    if (fiador1 && !$("#bens_fiador1").val().trim()) pendentes.push({ campo: "#bens_fiador1", texto: "Bens e garantias do fiador 1" });
    if (fiador2 && !$("#bens_fiador2").val().trim()) pendentes.push({ campo: "#bens_fiador2", texto: "Bens e garantias do fiador 2" });
    const carencia = $("#data_carencia_fatur").val();
    if (carencia && ((($("#vigencia_inicial").val()) && carencia < $("#vigencia_inicial").val()) || ($("#vigencia_final").val() && carencia > $("#vigencia_final").val()))) {
        pendentes.push({ campo: "#data_carencia_fatur", texto: "A carência do faturamento da loja deve estar dentro da vigência" });
    }
    const percFatur = lerNumero("#perc_fatur");
    if (percFatur < 0 || percFatur > 100) pendentes.push({ campo: "#perc_fatur", texto: "% sobre o faturamento: de 0 a 100" });
    const taxa13 = lerNumero("#taxa_repasse_13");
    if (taxa13 < 0 || taxa13 > 100) pendentes.push({ campo: "#taxa_repasse_13", texto: "% do 13º repassada ao proprietário: de 0 a 100" });
    if (editandoImovel >= 0) pendentes.push({ campo: "#btn_adicionar_imovel", texto: 'Termine a alteração do imóvel (clique em "Atualizar")' });
    if (!parcelas.length) pendentes.push({ campo: "#btn_calcular", texto: 'Calcule as parcelas (botão "Calcular parcelas")' });
    else if (precisaRecalcular) pendentes.push({ campo: "#btn_calcular", texto: 'A vigência, os imóveis ou os descontos mudaram: calcule as parcelas de novo' });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        ...dadosDoContrato(),
        parcelas,
        decimos,
        parcelas_recalculadas: calculou ? "S" : "N",
        anexos_novos: anexosNovos.map((a) => ({ descricao: a.descricao, tipo: a.tipo, conteudo_base64: a.conteudo })),
        anexos_removidos: anexosRemover,
    };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/locacao/" + encodeURIComponent($("#id").val()), dados)
        : await api_requisicao("POST", "/locacao/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o contrato de locação");
        return;
    }

    alterado = false;
    const avisos = (resultado.dados && resultado.dados.avisos) || [];
    const codigo = resultado.dados && (resultado.dados.codigo || resultado.dados.numero);
    const voltar = () => (location.href = `${urlBase()}/realty/leases${codigo ? `/view/${encodeURIComponent(codigo)}` : ""}`);
    const titulo = modo === "edit" ? "Contrato de locação atualizado" : `Contrato de locação ${codigo || ""} cadastrado`;
    if (avisos.length) {
        await Swal.fire({ icon: "info", title: titulo, html: `<ul class="text-left mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` });
        voltar();
        return;
    }
    toastr["success"](titulo + ".", "Sucesso");
    setTimeout(voltar, 600);
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        await carregarOpcoes();
        if (modo === "create") {
            if (opcoes.padrao) $("#filial").val(String(opcoes.padrao));
            $("#qtde_parcelas").val(12);
            desenharLuvas([]);
        } else {
            iniciarHistorico({ tabela: "locacoes", registroId: $("#id").val() });
            if (!(await carregar())) return;
            carregarObservacoes();
        }
        desenharImoveis();
        desenharDescontos();
        desenharParcelas();
        desenharAnexos();

        $("#lista_anexos").on("click", ".btn-abrir-anexo", function () { abrirAnexo($(this).data("id")); });
        $("#lista_anexos").on("click", ".btn-ver-anexo", function () { verAnexo($(this).data("id")); });
        $("#lista_anexos").on("click", ".btn-ver-anexo-novo", function () { const a = anexosNovos[Number($(this).data("i"))]; if (a) mostrarPrevia(a.dataUrl, a.descricao); });
        if (leitura()) return;

        $(".btn-buscar, .campo-busca").on("click", function () { escolherCliente($(this).data("campo")); });
        $("#vigencia_inicial, #duracao").on("change input", () => { calcularFim(); exigirRecalculo("A vigência mudou."); });
        $("#vigencia_final").on("change", () => exigirRecalculo("A vigência mudou."));
        $("#dia_fechamento, #dia_vencimento, #qtde_parcelas").on("change", () => exigirRecalculo("Os dias ou a quantidade de parcelas mudaram."));
        $("#calcular_13").on("change", () => exigirRecalculo("A cobrança do 13º mudou."));
        $("#filial").on("change", () => { if (imoveis.length) toastr["info"]("Confira se os imóveis do contrato são da empresa escolhida.", "Empresa"); });
        $("#btn_buscar_imovel, #imovel_texto").on("click", escolherImovel);
        $("#btn_adicionar_imovel").on("click", adicionarImovel);
        $("#imovel_valor").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); adicionarImovel(); } });
        $("#tabela_imoveis").on("click", ".btn-editar-imovel", function () { editarImovel(Number($(this).data("i"))); });
        $("#tabela_imoveis").on("click", ".btn-remover-imovel", function () { removerImovel(Number($(this).data("i"))); });
        $("#desconto_valor").on("input", () => { if (lerNumero("#desconto_valor") > 0) $("#desconto_perc").val(""); });
        $("#desconto_perc").on("input", () => { if (lerNumero("#desconto_perc") > 0) $("#desconto_valor").val(""); });
        $("#btn_adicionar_desconto").on("click", adicionarDesconto);
        $("#lista_descontos").on("click", ".btn-remover-desconto", function () { removerDesconto(Number($(this).data("i"))); });
        $("#btn_calcular").on("click", calcularParcelas);
        $("#btn_adicionar_anexo").on("click", adicionarAnexo);
        $("#lista_anexos").on("click", ".btn-remover-anexo", function () { anexosRemover.push(Number($(this).data("id"))); marcarAlterado(); desenharAnexos(); $("#previa_anexo").addClass("d-none").empty(); });
        $("#lista_anexos").on("click", ".btn-remover-anexo-novo", function () { anexosNovos.splice(Number($(this).data("i")), 1); desenharAnexos(); $("#previa_anexo").addClass("d-none").empty(); });

        // O campo preenchido deixa de ficar marcado como pendente
        $("#form-locacao").on("input change", "input, select, textarea", function () { $(this).removeClass("is-invalid"); });
        $("#form-locacao").on("input change", marcarAlterado);
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#filial").val() ? $("#btn_buscar_locatario").trigger("focus") : $("#filial").trigger("focus");
        else $("#vigencia_inicial").trigger("focus");
    });
}
