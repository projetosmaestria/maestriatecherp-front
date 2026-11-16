import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { escapar, seloSituacao, barraLimite } from "../utils/listagem.js";

/*
 * Cadastro do cartão corporativo (criar, editar, visualizar) com os portadores (titular e adicionais). Gravação pela
 * API /cartao_corporativo (422 com a lista dos problemas, 409 portador com compras, 403 sem permissão); os portadores vão
 * junto no corpo e a API acerta inclusões, alterações e remoções.
 */

let alterado = false;
let portadores = [];
const base = () => window.base_url || "";
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const valorTexto = (v) => (v === "" || v === null || v === undefined ? "" : (parseFloat(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const hoje = () => new Date().toLocaleDateString("sv-SE");
const p2 = (n) => String(n).padStart(2, "0");

// "1.234,56" -> 1234.56
function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    return parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}

// ---------- opções (catálogos da API) ----------

async function carregarOpcoes() {
    const [cartoes, compras] = await Promise.all([
        api_requisicao("GET", "/cartao_corporativo/filtros"),
        api_requisicao("GET", "/cartao_corporativo/compras/filtros"),
    ]);
    const opcoes = (r, campo) => {
        const c = r.ok && r.dados && Array.isArray(r.dados.campos) ? r.dados.campos.find((x) => x.campo === campo) : null;
        return c && Array.isArray(c.opcoes) ? c.opcoes : [];
    };
    const preencher = (seletor, lista) => lista.forEach((o) => $(seletor).append(`<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`));
    preencher("#filial", opcoes(cartoes, "empresa"));
    preencher("#conta", opcoes(cartoes, "conta"));
    preencher("#tipo_pagamento", opcoes(cartoes, "tipo_pagamento"));
    ["#plano_compras", "#plano_juros", "#plano_iof", "#plano_multa", "#plano_tarifa"].forEach((s) => preencher(s, opcoes(compras, "plano")));
    preencher("#centro_custo", opcoes(compras, "centro"));
    if ($.fn.select2) {
        $(".select-plano, #conta, #tipo_pagamento").select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", allowClear: false });
    }
}

/** Valor em select (incluindo código que não está nas opções, ex.: tipo inativo): cria a opção para não perder. */
function definirSelect(seletor, valor) {
    const v = valor === null || valor === undefined || Number(valor) === 0 ? "" : String(valor);
    const $s = $(seletor);
    if (v && !$s.find(`option[value="${v}"]`).length) $s.append(`<option value="${escapar(v)}">${escapar(v)}</option>`);
    $s.val(v).trigger("change.select2");
}

// ---------- ciclo da fatura (mesma regra da API: services/financeiro/cartao_corporativo/calendario.js) ----------

const ultimoDia = (ano, mes) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();
function somarMes(ano, mes, n) { const t = ano * 12 + (mes - 1) + n; return { ano: Math.floor(t / 12), mes: (t % 12) + 1 }; }
const dataNoMes = ({ ano, mes }, dia) => `${p2(Math.min(dia, ultimoDia(ano, mes)))}/${p2(mes)}/${ano}`;

function mostrarCiclo() {
    const f = parseInt($("#dia_fechamento").val(), 10);
    const v = parseInt($("#dia_vencimento").val(), 10);
    const $a = $("#ajuda_ciclo");
    const padrao = "Compras até o dia de fechamento (inclusive) entram na fatura que fecha naquele dia; as do dia seguinte, na próxima. Se o vencimento é antes do fechamento, a fatura vence no mês seguinte.";
    if (!(f >= 1 && f <= 31 && v >= 1 && v <= 31)) return $a.text(padrao);
    const [ano, mes, dia] = hoje().split("-").map(Number);
    const fech = dia <= Math.min(f, ultimoDia(ano, mes)) ? { ano, mes } : somarMes(ano, mes, 1);
    const venc = v > f ? fech : somarMes(fech.ano, fech.mes, 1);
    $a.html(`${escapar(padrao)}<br><b>Exemplo:</b> uma compra feita hoje entra na fatura que fecha em ${dataNoMes(fech, f)} e vence em ${dataNoMes(venc, v)}.`);
}

// ---------- portadores ----------

function desenharPortadores(leitura) {
    const $l = $("#lista_portadores");
    if (!portadores.length) {
        $l.html(`<p class="text-muted mb-2">Nenhum portador${leitura ? "" : ". Use \"Adicionar portador\" para incluir o titular e os adicionais"}.</p>`);
        return;
    }
    const dis = leitura ? "disabled" : "";
    $l.html(portadores.map((p, i) => `
        <div class="border rounded p-2 mb-2 portador" data-indice="${i}">
            <div class="row align-items-end">
                <div class="col-12 col-lg-4">
                    <div class="form-group mb-2">
                        <label class="obrigatorio" for="portador_colab_${i}">Colaborador</label>
                        <div class="input-group">
                            <input type="text" id="portador_colab_${i}" class="form-control portador-colab" readonly value="${escapar(p.texto || "")}" placeholder="${leitura ? "" : "Clique em buscar"}">
                            ${leitura ? "" : `<div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-buscar-colab" title="Buscar colaborador"><i class="fas fa-search"></i></button></div>`}
                        </div>
                    </div>
                </div>
                <div class="col-6 col-md-3 col-lg-2">
                    <div class="form-group mb-2">
                        <label for="portador_final_${i}">Final</label>
                        <input type="text" id="portador_final_${i}" class="form-control portador-final" maxlength="4" inputmode="numeric" value="${escapar(p.final || "")}" ${dis}>
                    </div>
                </div>
                <div class="col-6 col-md-3 col-lg-2">
                    <div class="form-group mb-2">
                        <label for="portador_limite_${i}">Limite próprio (R$)</label>
                        <input type="text" id="portador_limite_${i}" class="form-control text-right portador-limite" inputmode="decimal" placeholder="0,00" value="${Number(p.limite) > 0 ? valorTexto(p.limite) : ""}" ${dis}>
                    </div>
                </div>
                <div class="col-12 col-md-6 col-lg-4">
                    <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                        <div class="custom-control custom-radio">
                            <input type="radio" name="portador_titular" id="portador_titular_${i}" class="custom-control-input portador-titular" ${p.titular === "S" ? "checked" : ""} ${dis}>
                            <label class="custom-control-label" for="portador_titular_${i}">Titular</label>
                        </div>
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" id="portador_ativo_${i}" class="custom-control-input portador-ativo" ${p.ativo !== "N" ? "checked" : ""} ${dis}>
                            <label class="custom-control-label" for="portador_ativo_${i}">Ativo</label>
                        </div>
                        ${Number(p.compras) > 0 ? `<span class="small text-muted">${Number(p.compras)} compra(s)</span>` : ""}
                        ${leitura ? "" : `<button type="button" class="btn btn-sm btn-outline-danger ml-auto btn-remover-portador" ${Number(p.compras) > 0 ? 'disabled title="Portador com compras não sai: marque-o como inativo"' : 'title="Remover portador"'}><i class="fas fa-trash-alt"></i><span class="d-md-none ml-1">Remover</span></button>`}
                    </div>
                </div>
            </div>
        </div>`).join(""));
}

/** Lê os campos dos portadores da tela para o estado (antes de redesenhar e ao gravar). */
function lerPortadores() {
    $("#lista_portadores .portador").each(function () {
        const i = Number($(this).data("indice"));
        if (!portadores[i]) return;
        portadores[i].final = String($(this).find(".portador-final").val() || "").replace(/\D/g, "");
        portadores[i].limite = numeroDigitado($(this).find(".portador-limite").val());
        portadores[i].titular = $(this).find(".portador-titular").is(":checked") ? "S" : "N";
        portadores[i].ativo = $(this).find(".portador-ativo").is(":checked") ? "S" : "N";
    });
}

function escolherColaborador(i) {
    lerPortadores();
    buscarColaborador({
        titulo: "Portador do cartão",
        aoSelecionar: (r) => {
            if (portadores.some((p, k) => k !== i && Number(p.colaborador) === Number(r.codigo))) {
                toastr["warning"]("Este colaborador já é portador do cartão.");
                return;
            }
            portadores[i].colaborador = r.codigo;
            portadores[i].texto = textoColaborador(r);
            alterado = true;
            desenharPortadores(false);
        },
    });
}

// ---------- coleta, validação e gravação ----------

function coletar() {
    lerPortadores();
    const v = (s) => $(s).val();
    return {
        descricao: String(v("#descricao") || "").trim(),
        filial: v("#filial") || "",
        emissor: v("#emissor") || "",
        final: String(v("#final") || "").replace(/\D/g, ""),
        bandeira: String(v("#bandeira") || "").trim(),
        limite: numeroDigitado(v("#limite")),
        dia_fechamento: v("#dia_fechamento") || "",
        dia_vencimento: v("#dia_vencimento") || "",
        conta: v("#conta") || "",
        tipo_pagamento: v("#tipo_pagamento") || "",
        data_inicio: v("#data_inicio") || "",
        comprovante_obrigatorio: v("#comprovante_obrigatorio") || "N",
        limite_acao: v("#limite_acao") || "A",
        aprovacao_alcada: v("#aprovacao_alcada") === "F" ? "F" : "T",
        ativo: v("#ativo") || "S",
        plano_compras: v("#plano_compras") || "",
        plano_juros: v("#plano_juros") || "",
        plano_iof: v("#plano_iof") || "",
        plano_multa: v("#plano_multa") || "",
        plano_tarifa: v("#plano_tarifa") || "",
        centro_custo: v("#centro_custo") || "",
        observacao: String(v("#observacao") || "").trim(),
        portadores: portadores.map((p) => ({ colaborador: p.colaborador, titular: p.titular, final: p.final, limite: p.limite, ativo: p.ativo })),
    };
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = [];
    const dia = (x) => { const n = parseInt(x, 10); return n >= 1 && n <= 31; };
    if (!d.descricao) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    if (!d.filial) pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!d.emissor) pendentes.push({ campo: "#emissor_texto", texto: "Emissor (banco ou administradora)" });
    if (d.final && d.final.length !== 4) pendentes.push({ campo: "#final", texto: "Final do cartão (4 dígitos)" });
    if (!dia(d.dia_fechamento)) pendentes.push({ campo: "#dia_fechamento", texto: "Dia de fechamento (1 a 31)" });
    if (!dia(d.dia_vencimento)) pendentes.push({ campo: "#dia_vencimento", texto: "Dia de vencimento (1 a 31)" });
    if (d.limite < 0) pendentes.push({ campo: "#limite", texto: "Limite (não pode ser negativo)" });
    d.portadores.forEach((p, i) => {
        if (!p.colaborador) pendentes.push({ campo: `#portador_colab_${i}`, texto: `Portador ${i + 1}: colaborador` });
        if (p.final && p.final.length !== 4) pendentes.push({ campo: `#portador_final_${i}`, texto: `Portador ${i + 1}: final com 4 dígitos` });
    });
    if (!pendentes.length) return d;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return null;
}

async function salvar(modo) {
    const dados = validar();
    if (!dados) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/cartao_corporativo/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/cartao_corporativo/", dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível gravar o cartão");
        return;
    }
    alterado = false;
    const id = resultado.dados.id;
    toastr["success"](modo === "edit" ? "Cartão atualizado." : `Cartão ${id} cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = `${base()}/financial/corporate_cards/view/${id}`), 700);
}

// ---------- carga ----------

async function nomeEmissor(codigo) {
    if (!(Number(codigo) > 0)) return "";
    const r = await api_requisicao("GET", `/fornecedor/${codigo}`);
    const f = r.ok && r.dados ? (r.dados.data || r.dados) : null;
    return f && (f.razao_social || f.nome_fantasia || f.RAZAO_SOCIAL) ? textoFornecedor({ codigo, nome_fantasia: f.nome_fantasia || f.NOME_FANTASIA, razao_social: f.razao_social || f.RAZAO_SOCIAL }) : String(codigo);
}

function mostrarLimite(l) {
    if (!l) return;
    $("#card_limite").removeClass("d-none");
    $("#limite_uso").html(`
        <div class="row">
            <div class="col-6 col-md-3 mb-2"><div class="grid-subtitulo">Limite</div><div class="grid-titulo">${moeda(l.limite)}</div></div>
            <div class="col-6 col-md-3 mb-2"><div class="grid-subtitulo">Usado</div><div class="grid-titulo">${moeda(l.usado)}</div></div>
            <div class="col-6 col-md-3 mb-2"><div class="grid-subtitulo">Disponível</div><div class="grid-titulo ${Number(l.disponivel) < 0 ? "text-danger" : ""}">${moeda(l.disponivel)}</div></div>
            <div class="col-6 col-md-3 mb-2"><div class="grid-subtitulo">Faturas fechadas a pagar</div><div class="grid-titulo">${moeda(l.fechadas)}</div></div>
        </div>
        ${barraLimite(l.limite, l.usado)}
        <p class="ajuda mb-2 mt-2">Usado = compras e parcelas não pagas das faturas abertas + faturas fechadas ainda não pagas. O pagamento da fatura libera o limite.
            <a href="${base()}/financial/corporate_card_invoices">Ver faturas</a></p>`);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/cartao_corporativo/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Cartão não encontrado." }, "Cartão não disponível");
        location.href = `${base()}/financial/corporate_cards`;
        return false;
    }
    const d = resultado.dados;
    $("#descricao").val(d.descricao || "");
    definirSelect("#filial", d.filial);
    $("#emissor").val(d.emissor || "");
    $("#emissor_texto").val(await nomeEmissor(d.emissor));
    $("#final").val(d.final || "");
    $("#bandeira").val(d.bandeira || "");
    $("#limite").val(valorTexto(d.limite));
    $("#dia_fechamento").val(d.dia_fechamento || "");
    $("#dia_vencimento").val(d.dia_vencimento || "");
    definirSelect("#conta", d.conta);
    definirSelect("#tipo_pagamento", d.tipo_pagamento);
    $("#data_inicio").val(d.data_inicio || "");
    $("#comprovante_obrigatorio").val(d.comprovante_obrigatorio === "S" ? "S" : "N");
    $("#limite_acao").val(d.limite_acao === "B" ? "B" : "A");
    $("#aprovacao_alcada").val(d.aprovacao_alcada === "F" ? "F" : "T");
    $("#ativo").val(d.ativo === "N" ? "N" : "S");
    ["plano_compras", "plano_juros", "plano_iof", "plano_multa", "plano_tarifa", "centro_custo"].forEach((c) => definirSelect(`#${c}`, d[c]));
    $("#observacao").val(d.observacao || "");
    portadores = (d.portadores || []).map((p) => ({ ...p, texto: `${p.colaborador} - ${p.nome || ""}` }));
    $("#selos_cartao").html(seloSituacao(d.ativo));
    mostrarLimite(d.limite_uso);
    if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        const leitura = modo === "view";
        await carregarOpcoes();
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "cartao_corporativo", registroId: $("#id").val() });
        } else {
            $("#data_inicio").val(hoje());
            if ($("#filial option").length === 2) $("#filial").val($("#filial option").eq(1).val());
        }
        desenharPortadores(leitura);
        mostrarCiclo();
        $("#dia_fechamento, #dia_vencimento").on("input change", mostrarCiclo);
        if (leitura) return;

        const buscarEmissor = () => buscarFornecedor({
            titulo: "Emissor do cartão (banco ou administradora)",
            aoSelecionar: (r) => { $("#emissor").val(r.codigo); $("#emissor_texto").val(textoFornecedor(r)).removeClass("is-invalid"); alterado = true; },
            aoLimpar: () => { $("#emissor").val(""); $("#emissor_texto").val(""); alterado = true; },
            temValor: () => !!$("#emissor").val(),
        });
        $("#btnBuscarEmissor, #emissor_texto").on("click", buscarEmissor);

        $("#btnAdicionarPortador").on("click", () => {
            lerPortadores();
            portadores.push({ colaborador: "", texto: "", titular: portadores.some((p) => p.titular === "S") ? "N" : "S", final: "", limite: 0, ativo: "S", compras: 0 });
            alterado = true;
            desenharPortadores(false);
            escolherColaborador(portadores.length - 1);
        });
        $("#lista_portadores").on("click", ".btn-buscar-colab, .portador-colab", function () {
            escolherColaborador(Number($(this).closest(".portador").data("indice")));
        });
        $("#lista_portadores").on("click", ".btn-remover-portador", function () {
            lerPortadores();
            portadores.splice(Number($(this).closest(".portador").data("indice")), 1);
            alterado = true;
            desenharPortadores(false);
        });
        $("#lista_portadores").on("blur", ".portador-limite", function () { if ($(this).val().trim()) $(this).val(valorTexto(numeroDigitado($(this).val()))); });
        $("#limite").on("blur", function () { if ($(this).val().trim()) $(this).val(valorTexto(numeroDigitado($(this).val()))); });

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") { e.preventDefault(); salvar(modo); }
        });
        $("#form-cadastro").on("input change", "input, select, textarea", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        alterado = false;
        $("#descricao").trigger("focus");
    });
}
