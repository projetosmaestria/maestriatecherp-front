import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { api_get } from "../../../helpers/api/get.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

let alterado = false;
let taxas = [];               // [{ tipo_rec, nome, filial, nome_filial, ativo, taxa }]
let taxasAlteradas = false;   // na edição, as taxas só vão para a API quando foram mexidas
let descricaoPropria = false; // o usuário digitou a descrição: parar de sugerir pelas parcelas
let siteOriginal = "N";

const urlBase = () => window.base_url || "";
const inteiro = (seletor) => parseInt($(seletor).val(), 10);
const numero = (valor) => parseFloat(String(valor ?? "").replace(",", "."));

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Dias de vencimento de cada parcela. */
function vencimentos() {
    const n = inteiro("#num_parcelas") || 0;
    const entrada = inteiro("#dias_entrada") || 0;
    const intervalo = inteiro("#intervalo") || 0;
    return Array.from({ length: Math.max(n, 0) }, (_, i) => entrada + intervalo * i);
}

/** Descrição pelas parcelas: "À vista", "30 dias", "Entrada/30/60 dias". */
function descricaoSugerida() {
    const dias = vencimentos();
    if (!dias.length || (dias.length === 1 && dias[0] === 0)) return "À vista";
    return dias.map((d, i) => (d === 0 && i === 0 ? "Entrada" : d)).join("/") + " dias";
}

function atualizarParcelas() {
    const dias = vencimentos();
    const prazo = dias.length ? dias.reduce((a, b) => a + b, 0) / dias.length : 0;
    $("#prazo_medio").val(prazo.toLocaleString("pt-BR", { maximumFractionDigits: 2 }));

    let previa = "";
    if (dias.length === 1 && dias[0] === 0) previa = "Vencimento: à vista, no dia da venda.";
    else if (dias.length) {
        const textos = dias.slice(0, 12).map((d) => (d === 0 ? "no dia da venda" : `${d} dias`));
        previa = `Vencimentos: ${textos.join(", ")}${dias.length > 12 ? ` e mais ${dias.length - 12}` : ""}.`;
    }
    $("#previa_vencimentos").text(previa);

    if (!descricaoPropria && $("#form-forma").data("modo") !== "view") $("#descricao").val(descricaoSugerida());
}

/* ---------- Taxas por tipo de recebimento ---------- */

function desenharTaxas() {
    const leitura = $("#form-forma").data("modo") === "view";
    const linhas = taxas.map((t, i) => `
        <tr data-indice="${i}">
            <td>
                <div class="grid-titulo">${escapar(t.nome || `Tipo ${t.tipo_rec}`)} ${t.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : ""}</div>
                <div class="grid-subtitulo">Empresa ${escapar(t.filial)}${t.nome_filial ? ` - ${escapar(t.nome_filial)}` : ""} · cód. ${escapar(t.tipo_rec)}</div>
            </td>
            <td>
                <div class="input-group input-group-sm">
                    <input type="number" class="form-control taxa-valor" min="0" max="100" step="0.01" inputmode="decimal" value="${escapar(t.taxa)}" aria-label="Taxa de ${escapar(t.nome)}" ${leitura ? "disabled" : ""}>
                    <div class="input-group-append"><span class="input-group-text">%</span></div>
                </div>
            </td>
            ${leitura ? "" : `<td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-remover-taxa" title="Remover ${escapar(t.nome)}"><i class="fas fa-times"></i></button></td>`}
        </tr>`).join("");
    $("#tabela_taxas tbody").html(linhas);
    $("#tabela_taxas").toggleClass("d-none", !taxas.length);
    $("#taxas_vazio").toggleClass("d-none", taxas.length > 0);
    resumirTaxas();
}

function resumirTaxas() {
    const comTaxa = taxas.filter((t) => numero(t.taxa) > 0).length;
    $("#resumo_taxas").text(taxas.length ? `· ${taxas.length} tipo(s)${comTaxa ? `, ${comTaxa} com taxa` : ""}` : "· nenhum tipo vinculado");
}

function adicionarTipos(lista) {
    const existentes = new Set(taxas.map((t) => String(t.tipo_rec)));
    const novos = lista.filter((r) => !existentes.has(String(r.codigo))).map((r) => ({
        tipo_rec: r.codigo, nome: r.nome, filial: r.filial, nome_filial: "", ativo: r.ativo, taxa: 0,
    }));
    if (!novos.length) {
        toastr["info"]("Esses tipos de recebimento já estão na lista.");
        return;
    }
    taxas = taxas.concat(novos);
    taxasAlteradas = alterado = true;
    desenharTaxas();
}

function buscarTipo() {
    abrirBusca({
        titulo: "Tipo de recebimento",
        endpoint: "/tipo_recebimento/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({
            codigo: r.codigo,
            titulo: r.nome,
            detalhes: [
                { icone: "fa-building", texto: r.filial ? `Empresa ${r.filial}` : "" },
                { icone: "fa-check", texto: taxas.some((t) => String(t.tipo_rec) === String(r.codigo)) ? "Já vinculado" : "" },
            ],
        }),
        aoSelecionar: (r) => adicionarTipos([r]),
    });
}

async function adicionarTodos() {
    const resposta = await api_get("/tipo_recebimento/", { ativo: "S", limit: -1, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null);
    if (!resposta || !Array.isArray(resposta.data)) {
        toastr["error"]("Não foi possível carregar os tipos de recebimento. Tente novamente.");
        return;
    }
    adicionarTipos(resposta.data);
}

/* ---------- Site (004.06 para disponibilizar, 004.07 para retirar) ---------- */

function conferirSite() {
    const marcado = $("#site").is(":checked");
    if (marcado === (siteOriginal === "S")) return;
    const aviso = avisoPermissao(marcado ? "site-incluir" : "site-remover");
    if (!aviso) return;
    $("#site").prop("checked", !marcado);
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
}

/* ---------- Carregar, validar e salvar ---------- */

function preencher(f) {
    $("#ativo").prop("checked", f.ativo !== "N");
    $("#num_parcelas").val(f.num_parcelas ?? 1);
    $("#dias_entrada").val(f.dias_entrada ?? 0);
    $("#intervalo").val(f.intervalo ?? 0);
    $("#acrescimo").val(numero(f.acrescimo) || 0);
    $("#desconto").val(numero(f.desconto) || 0);
    $("#desc_maximo").val(isNaN(numero(f.desc_maximo)) ? 100 : numero(f.desc_maximo));
    $("#descricao").val(f.descricao || "");
    // Descrição gravada diferente da sugerida (ou em outra grafia) é tratada como do usuário
    descricaoPropria = (f.descricao || "") !== "";
    siteOriginal = f.site === "S" ? "S" : "N";
    $("#site").prop("checked", siteOriginal === "S");
    $("#info_no_site").text(f.no_site === "S" ? "Já publicada no site pelo SAX desktop." : "");
    $("#codigo_externo").val(f.codigo_externo || "");
    taxas = Array.isArray(f.taxas) ? f.taxas.map((t) => ({ ...t, taxa: numero(t.taxa) || 0 })) : [];
    desenharTaxas();
    atualizarParcelas();
    if ($("#site").is(":checked") || f.codigo_externo) $("#secao_site").addClass("show");
}

function coletar(modo) {
    const dados = {
        descricao: $("#descricao").val().trim(),
        num_parcelas: inteiro("#num_parcelas"),
        dias_entrada: inteiro("#dias_entrada"),
        intervalo: inteiro("#intervalo") || 0,
        acrescimo: numero($("#acrescimo").val()) || 0,
        desconto: numero($("#desconto").val()) || 0,
        desc_maximo: $("#desc_maximo").val() === "" ? 100 : numero($("#desc_maximo").val()),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        site: $("#site").is(":checked") ? "S" : "N",
        codigo_externo: $("#codigo_externo").val().trim(),
    };
    if (modo === "create" || taxasAlteradas) dados.taxas = taxas.map((t) => ({ tipo_rec: t.tipo_rec, taxa: numero(t.taxa) || 0 }));
    return dados;
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const faixa = (seletor, rotulo, min, max, inteiroObrigatorio) => {
        const bruto = $(seletor).val();
        const v = inteiroObrigatorio ? Number(bruto) : numero(bruto);
        if (bruto === "" || isNaN(v) || v < min || v > max || (inteiroObrigatorio && !Number.isInteger(v))) {
            pendentes.push({ campo: seletor, texto: `${rotulo} (${inteiroObrigatorio ? "número inteiro" : "valor"} de ${min} a ${max})` });
        }
    };

    faixa("#num_parcelas", "Quantidade de parcelas", 1, 360, true);
    faixa("#dias_entrada", "Dias até a 1ª parcela", 0, 3650, true);
    if ((inteiro("#num_parcelas") || 0) > 1) faixa("#intervalo", "Intervalo entre parcelas", 1, 3650, true);
    if (!$("#descricao").val().trim()) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    faixa("#acrescimo", "% de acréscimo", 0, 100);
    faixa("#desconto", "% de desconto", 0, 100);
    faixa("#desc_maximo", "% máximo de desconto adicional", 0, 100);
    $("#tabela_taxas .taxa-valor").each(function (i) {
        const v = numero($(this).val());
        if ($(this).val() === "" || isNaN(v) || v < 0 || v > 100) {
            $(this).attr("id", `taxa_${i}`);
            pendentes.push({ campo: `#taxa_${i}`, texto: `Taxa de ${taxas[i].nome || "tipo " + taxas[i].tipo_rec} (0 a 100%)`, secao: "#secao_taxas" });
        }
    });

    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    if (pendentes[0].secao) $(pendentes[0].secao).addClass("show");
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar(modo);
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/forma_pagamento/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/forma_pagamento/", dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // 403 com o caminho da permissão; 422 com os campos a corrigir (inclusive descrição repetida). Os dados ficam na tela.
    if (!resultado.ok) {
        if (resultado.status === 422) {
            Swal.fire({ icon: "warning", title: "Não foi possível salvar a forma de pagamento", html: resultado.mensagem || "Revise os dados e tente novamente." });
            return;
        }
        avisarErroApi(resultado, "Não foi possível salvar a forma de pagamento");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Forma de pagamento atualizada." : "Forma de pagamento cadastrada.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/financial/payment_form"), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/forma_pagamento/" + $("#id").val());
    if (!resultado.ok || !resultado.dados || !resultado.dados.descricao) {
        await avisarErroApi(resultado.ok ? { status: 404, mensagem: "Forma de pagamento não encontrada." } : resultado, "Forma de pagamento não disponível");
        location.href = urlBase() + "/financial/payment_form";
        return;
    }
    preencher(resultado.dados);
}

export function iniciarFormulario(modo) {
    $(function () {
        $("#form-forma").data("modo", modo);
        desenharTaxas();

        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "cad_fpgt", registroId: $("#id").val() });
        } else {
            atualizarParcelas();
        }
        if (modo === "view") return;

        $(".campo-parcela").on("input change", atualizarParcelas);
        $("#descricao").on("input", () => {
            descricaoPropria = $("#descricao").val().trim() !== "";
        });
        $("#site").on("change", conferirSite);

        $("#tabela_taxas").on("input change", ".taxa-valor", function () {
            taxas[$(this).closest("tr").data("indice")].taxa = $(this).val();
            taxasAlteradas = true;
            resumirTaxas();
        });
        $("#tabela_taxas").on("click", ".btn-remover-taxa", function () {
            taxas.splice($(this).closest("tr").data("indice"), 1);
            taxasAlteradas = alterado = true;
            desenharTaxas();
        });
        $("#btn_adicionar_tipo").on("click", buscarTipo);
        $("#btn_adicionar_todos").on("click", adicionarTodos);

        $("#form-forma").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-forma").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#num_parcelas").trigger("focus");
    });
}
