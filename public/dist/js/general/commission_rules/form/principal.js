import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { iniciarAplicacao, coletarAplicacao, prioridadeAtual, problemasAplicacao, mostrarDimensao } from "./aplicacao.js";
import { copiaSemItensOcultos } from "../../../helpers/itens_ocultos.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloPrioridade, textoComissao } from "../utils/listagem.js";

/*
 * Regra de comissão (Nova, Alterar e Ver), como o TCad_RegraComis do desktop: comissão e tipo do percentual, cálculo
 * (incidência, LBV, teto, venda compartilhada, indicação, crédito ao cliente, ICMS), faixas de valor, aplicação
 * (form/aplicacao.js) e condições da venda. Nova com ?copiar= parte de outra regra (o "Copiar..." do desktop).
 */

let alterado = false;
let registro = null;
const tela = () => $(".tela").first();
const marcarAlterado = () => { alterado = true; atualizarPrioridade(); };
const num = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
const CHAVES_SN = ["indicacao", "gerar_credito", "descontar_icms_base", "usar_lbv", "faixa_valor"];
const TEXTO_PRIORIDADE = {
    1: "Prioridade 1: específica por produto ou serviço. É conferida antes das condicionais e das gerais.",
    2: "Prioridade 2: condicional por produto. Vale quando nenhuma regra específica se aplica.",
    3: "Prioridade 3: geral. Vale quando nenhuma regra específica ou condicional se aplica.",
};

function atualizarPrioridade() {
    if (!$("#dimensoes .dimensao-regra").length) return;
    const p = prioridadeAtual();
    $("#ajuda_prioridade").html(`${seloPrioridade(p)} ${escapar(TEXTO_PRIORIDADE[p])}`);
}

/* ---------- cálculo ---------- */

function atualizarDependentes() {
    const variavel = $("#tipo_percentual").val() === "V";
    const leitura = tela().data("modo") === "view";
    if (!variavel) $("#usar_lbv").prop("checked", false);
    $("#usar_lbv").prop("disabled", leitura || !variavel);
    $("#lbv_base").prop("disabled", leitura || !$("#usar_lbv").is(":checked"));
    $("#ajuda_lbv").toggle(!variavel);
    $("#grupo_base_compartilhada").toggle($("#venda_compartilhada").is(":checked"));
    const faixa = $("#faixa_valor").is(":checked");
    $("#grupo_faixas").toggle(faixa);
    $("#btn_adicionar_faixa").toggle(faixa);
}

/* ---------- faixas de valor ---------- */

function linhaFaixa(f = {}) {
    const leitura = tela().data("modo") === "view";
    return `<tr>
        <td class="text-right"><input type="text" class="form-control form-control-sm text-right faixa-ate" inputmode="decimal" aria-label="Valor até (R$)" value="${f.ate ? num(f.ate) : ""}" placeholder="0,00" ${leitura ? "disabled" : ""}></td>
        <td class="text-right"><input type="text" class="form-control form-control-sm text-right faixa-percentual" inputmode="decimal" aria-label="Comissão (%)" value="${f.ate ? num(f.percentual) : ""}" placeholder="0,00" ${leitura ? "disabled" : ""}></td>
        <td class="text-right" style="width:3rem">${leitura ? "" : '<button type="button" class="btn btn-sm btn-link text-danger faixa-remover" aria-label="Remover faixa"><i class="fas fa-times"></i></button>'}</td>
    </tr>`;
}
const mostrarFaixas = (faixas) => $("#lista_faixas").html((faixas.length ? faixas : [{}]).map(linhaFaixa).join(""));
const coletarFaixas = () => $("#lista_faixas tr").toArray().map((tr) => ({ ate: $(tr).find(".faixa-ate").val(), percentual: $(tr).find(".faixa-percentual").val() }))
    .filter((f) => String(f.ate).trim() || String(f.percentual).trim());

/* ---------- condições ---------- */

function preencherCondicoes(c = {}) {
    $("[data-condicao]").each(function () {
        const chave = $(this).data("condicao");
        const x = c[chave] || {};
        $(this).find(".cond-ativo").prop("checked", x.ativo === "S");
        $(this).find(".cond-tipo").val(x.tipo === "V" ? "V" : "P");
        $(this).find(".cond-sinal").val(x.sinal || "=");
        $(this).find(".cond-valor").val(x.ativo === "S" ? num(x.valor) : "");
        $(this).find(".cond-inicial").val(x.ativo === "S" ? num(x.inicial) : "");
        $(this).find(".cond-final").val(x.ativo === "S" ? num(x.final) : "");
        $(this).find(".cond-base").val(x.base === "U" ? "U" : "T");
    });
    mostrarCondicoes();
}
function mostrarCondicoes() {
    $("[data-condicao]").each(function () { $(this).find(".cond-campos").toggle($(this).find(".cond-ativo").is(":checked")); });
}
function coletarCondicoes() {
    return Object.fromEntries($("[data-condicao]").toArray().map((el) => {
        const $c = $(el);
        return [$c.data("condicao"), {
            ativo: $c.find(".cond-ativo").is(":checked") ? "S" : "N", tipo: $c.find(".cond-tipo").val(), sinal: $c.find(".cond-sinal").val(),
            valor: $c.find(".cond-valor").val(), inicial: $c.find(".cond-inicial").val(), final: $c.find(".cond-final").val(), base: $c.find(".cond-base").val(),
        }];
    }));
}

/* ---------- regra ---------- */

function preencher(d, { copia = false } = {}) {
    $("#descricao").val(copia ? `${d.descricao || ""} (cópia)`.slice(0, 100) : d.descricao || "");
    $("#comissao").val(num(d.comissao));
    $("#tipo_percentual").val(d.tipo_percentual === "V" ? "V" : "F");
    $("#incidencia").val(num(d.incidencia || 100));
    $("#lbv_base").val(d.usar_lbv === "S" ? num(d.lbv_base) : "");
    $("#limitar_teto").val(d.limitar_teto === "S" ? "S" : "N");
    $("#venda_compartilhada").prop("checked", d.venda_compartilhada === "C");
    $("#base_compartilhada").val(d.base_compartilhada === "R" ? "R" : "D");
    CHAVES_SN.forEach((c) => $(`#${c}`).prop("checked", d[c] === "S"));
    mostrarFaixas(d.faixa_valor === "S" ? d.faixas : []);
    preencherCondicoes(d.condicoes);
    if (copia) return;
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_regra").html(`<span class="badge badge-light border">${escapar(textoComissao(d))}</span>`);
}

function coletar() {
    const d = {
        descricao: $("#descricao").val().trim(), comissao: $("#comissao").val(), tipo_percentual: $("#tipo_percentual").val(), incidencia: $("#incidencia").val(),
        lbv_base: $("#lbv_base").val(), limitar_teto: $("#limitar_teto").val(), venda_compartilhada: $("#venda_compartilhada").is(":checked") ? "C" : "G",
        base_compartilhada: $("#base_compartilhada").val(), faixas: coletarFaixas(), aplicacao: coletarAplicacao(), condicoes: coletarCondicoes(),
    };
    CHAVES_SN.forEach((c) => { d[c] = $(`#${c}`).is(":checked") ? "S" : "N"; });
    return d;
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    const comissao = lerNumero(d.comissao);
    if (!Number.isFinite(comissao) || comissao < 0 || comissao > 100) p.push(["#comissao", "Informe a comissão entre 0 e 100%."]);
    const incidencia = lerNumero(d.incidencia);
    if (!Number.isFinite(incidencia) || incidencia <= 0 || incidencia > 100) p.push(["#incidencia", "A incidência na base de cálculo vai de 0,01 a 100%."]);
    if (d.faixa_valor === "S" && !d.faixas.length) p.push(["#lista_faixas .faixa-ate", "Inclua ao menos uma faixa de valor ou desligue a comissão por faixa."]);
    problemasAplicacao().forEach((x) => p.push([`#dim_${x.dim}`, x.texto]));
    if (!p.length) return true;
    p.forEach(([c]) => $(c).first().addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a regra", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => {
        const [alvo] = p[0];
        if (alvo.startsWith("#dim_")) mostrarDimensao(alvo.slice(5)); else $(alvo).first().trigger("focus");
    });
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d)) return;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/regra_comissao/${tela().data("id")}`, d) : await api_requisicao("POST", "/regra_comissao/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        // Conflito com outra regra: mostra qual e oferece abri-la em outra aba
        if (r.status === 409 && r.dados && r.dados.conflito) {
            const ok = await Swal.fire({
                icon: "warning", title: "Já existe uma regra equivalente", text: r.mensagem || (r.dados && r.dados.message),
                showCancelButton: true, confirmButtonText: "Ver a outra regra", cancelButtonText: "Voltar e ajustar", confirmButtonColor: "#1e1d3f",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/commission_rules/view/${r.dados.conflito}`, "_blank");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar a regra");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/commission_rules/view/${r.dados.codigo}`), 700);
}

/** "Copiar de outra regra" (o "Copiar..." do desktop): escolhe a regra e reabre a nova a partir dela. */
function copiarDeOutra() {
    abrirBusca({
        titulo: "Copiar de outra regra", endpoint: "/regra_comissao/", placeholder: "Descrição ou código",
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao || "(sem descrição)", subtitulo: `${textoComissao(r)} · produtos: ${r.produtos.texto} · vendedores: ${r.vendedores.texto}` }),
        aoSelecionar: async (r) => {
            if (alterado) {
                const ok = await Swal.fire({ icon: "question", title: "Copiar de outra regra", text: "O que você já preencheu será substituído. Continuar?", showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
                if (!ok.isConfirmed) return;
            }
            alterado = false;
            location.href = `${base()}/general/commission_rules/create?copiar=${r.codigo}`;
        },
    });
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/regra_comissao/filtros").catch(() => null);
        if (!meta || !meta.dimensoes) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir a regra", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/commission_rules`;
            return;
        }
        let dados = null;
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/regra_comissao/${tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Regra de comissão não encontrada." }, "Regra não disponível");
                location.href = `${base()}/general/commission_rules`;
                return;
            }
            registro = r.dados;
            dados = registro;
            preencher(registro);
            iniciarHistorico({ tabela: "regras_comis", registroId: registro.historico_id });
        } else {
            const copiar = Number(tela().data("copiar")) || 0;
            const origem = copiar ? await api_requisicao("GET", `/regra_comissao/${copiar}`) : null;
            if (origem && origem.ok) {
                dados = origem.dados;
                preencher(dados, { copia: true });
                toastr["info"](`Copiado da regra ${dados.codigo}. Ajuste as listas ou as condições: duas regras não podem ser equivalentes.${copiaSemItensOcultos(Object.fromEntries(["transacoes", "empresas", "series"].map((k) => [k, dados.aplicacao[k].ocultas])))}`);
            } else {
                mostrarFaixas([]);
                preencherCondicoes({});
            }
        }
        await iniciarAplicacao({ meta, aplicacao: dados ? dados.aplicacao : {}, modo, aoAlterar: marcarAlterado });
        atualizarDependentes();
        atualizarPrioridade();
        if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));

        if (modo === "view") {
            $("#menu_regra").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/general/commission_rules`; } });
            return;
        }
        $("#tipo_percentual, #usar_lbv, #venda_compartilhada, #faixa_valor").on("change", atualizarDependentes);
        $("#faixa_valor").on("change", function () { if ($(this).is(":checked") && !$("#lista_faixas tr").length) mostrarFaixas([]); });
        $("#btn_adicionar_faixa").on("click", () => { $("#lista_faixas").append(linhaFaixa()); $("#lista_faixas tr:last .faixa-ate").trigger("focus"); marcarAlterado(); });
        $("#lista_faixas").on("click", ".faixa-remover", function () { $(this).closest("tr").remove(); if (!$("#lista_faixas tr").length) mostrarFaixas([]); marcarAlterado(); });
        $(".cond-ativo").on("change", mostrarCondicoes);
        $("#form-cadastro").on("blur", "#comissao, #incidencia, #lbv_base, .faixa-ate, .faixa-percentual, .cond-valor, .cond-inicial, .cond-final", function () {
            const v = lerNumero($(this).val());
            if (String($(this).val()).trim() && Number.isFinite(v)) $(this).val(num(v));
        });
        $("#btn_copiar_regra").on("click", copiarDeOutra);
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = modo === "create" && Number(tela().data("copiar")) > 0;
        $("#descricao").trigger("focus");
    });
}
