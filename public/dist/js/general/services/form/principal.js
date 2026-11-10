import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { api_get } from "../../../helpers/api/get.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { base, dataBr, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloSituacao } from "../utils/listagem.js";
import { htmlUso } from "../utils/detalhe.js";

/*
 * Serviço (Novo, Alterar e Ver), como o TCad_Servicos do desktop: descrição, grupo, tipo de serviço, modelo (só na
 * oficina), valores, garantia em meses e a classificação dos modelos 21 e 22; na visualização, o uso e o histórico.
 */

let alterado = false;
let registro = null;
let opcoes = null;
const tela = () => $(".tela").first();
const url = (caminho) => `${base()}/general/services/${caminho}`;

const valorBr = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: casas });
const opcoesHtml = (lista) => lista.map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("");

function montarListas(o) {
    $("#grupo").append(opcoesHtml(o.grupos));
    $("#tipo_servico").append(opcoesHtml(o.tipos));
    $("#classificacao").html(opcoesHtml(o.classificacoes)).val("0000");
    if (o.oficina) {
        $("#campo_modelo").removeClass("d-none");
        $("#modelo").append(opcoesHtml(o.modelos));
    }
    if ($.fn.select2) $("#grupo, #tipo_servico, #classificacao, #modelo").select2({ theme: "bootstrap4", width: "100%", language: "pt-BR" });
}

function mostrarMarca() {
    const m = (opcoes.modelos || []).find((x) => String(x.valor) === String($("#modelo").val()));
    $("#marca_modelo").text(m && m.marca_nome ? `— marca ${m.marca_nome}` : "");
}

function preencher(d) {
    $("#descricao").val(d.descricao);
    // Grupo/tipo/modelo gravados que não estão mais na lista continuam visíveis
    const garantir = (sel, valor, texto) => { if (valor && !$(`${sel} option[value='${valor}']`).length) $(sel).append(new Option(texto || `${valor}`, valor)); $(sel).val(String(valor || (sel === "#grupo" ? "" : "0"))).trigger("change.select2"); };
    garantir("#grupo", d.grupo, `${d.grupo} - ${d.grupo_nome || "?"}`);
    garantir("#tipo_servico", d.tipo_servico, d.tipo_servico_nome);
    if (opcoes.oficina || d.modelo) { $("#campo_modelo").removeClass("d-none"); garantir("#modelo", d.modelo, d.modelo_nome); mostrarMarca(); }
    $("#classificacao").val(d.classificacao || "0000").trigger("change.select2");
    $("#outro_codigo").val(d.outro_codigo);
    $("#ativo").val(d.ativo === "N" ? "N" : "S").trigger("change");
    $("#valor").val(valorBr(d.valor));
    $("#custo_medio").val(valorBr(d.custo_medio, 7));
    $("#ultimo_custo").val(valorBr(d.ultimo_custo, 7));
    $("#garantia").val(d.garantia || 0);
    $("#cadastro").val(dataBr(d.cadastro));
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_servico").html(seloSituacao(d.ativo));
    $("#uso_servico").html(htmlUso(d));
}

function lerCampos() {
    return {
        descricao: String($("#descricao").val() || "").trim(), grupo: $("#grupo").val() || 0, tipo_servico: $("#tipo_servico").val() || 0,
        modelo: opcoes.oficina ? ($("#modelo").val() || 0) : (registro ? registro.modelo : 0), outro_codigo: String($("#outro_codigo").val() || "").trim(),
        ativo: $("#ativo").val(), valor: $("#valor").val(), custo_medio: $("#custo_medio").val(), ultimo_custo: $("#ultimo_custo").val(),
        garantia: $("#garantia").val() || 0, classificacao: $("#classificacao").val() || "0000",
    };
}

/** Pendências antes de mandar (a API confere tudo de novo). */
function pendencias(d) {
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    if (!Number(d.grupo)) p.push(["#grupo", "Escolha o grupo."]);
    if (opcoes.oficina && !Number(d.modelo)) p.push(["#modelo", "Escolha o modelo (a empresa é uma oficina)."]);
    return p;
}

async function salvar(modo) {
    const d = lerCampos();
    $(".is-invalid").removeClass("is-invalid");
    const p = pendencias(d);
    if (p.length) {
        p.forEach(([sel]) => $(sel).addClass("is-invalid").next(".select2").find(".select2-selection").addClass("is-invalid"));
        await Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` });
        $(p[0][0]).trigger("focus");
        return;
    }
    if (modo === "edit" && registro && Math.abs((Number(String(d.custo_medio).replace(/\./g, "").replace(",", ".")) || 0) - registro.custo_medio) > 1e-7 && registro.uso.produtos) {
        const ok = await Swal.fire({ icon: "question", title: "Alterar o custo médio?", html: `O serviço está na estrutura de <b>${registro.uso.produtos.toLocaleString("pt-BR")}</b> produto(s). O custo médio deles (e os preços que dependem dele) será recalculado.`,
            showCancelButton: true, confirmButtonText: "Gravar e recalcular", cancelButtonText: "Revisar", confirmButtonColor: "#375265" });
        if (!ok.isConfirmed) return;
    }
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/servico_cadastro/${tela().data("id")}`, d) : await api_requisicao("POST", "/servico_cadastro/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 409) $("#descricao").addClass("is-invalid");
        return avisarErroApi(r, "Não foi possível gravar o serviço");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = url(`view/${r.dados.codigo}`)), 900);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const o = await api_get("/servico_cadastro/opcoes").catch(() => null);
        if (!o || !o.grupos) {
            await avisarErroApi({ status: 500, mensagem: "Não foi possível carregar as listas do cadastro." }, "Serviço indisponível");
            return;
        }
        opcoes = o;
        montarListas(o);
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/servico_cadastro/${tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Serviço não encontrado." }, "Serviço não disponível");
                location.href = url("");
                return;
            }
            registro = r.dados;
            preencher(registro);
            iniciarHistorico({ tabela: "cad_serv", registroId: registro.historico_id });
        } else {
            $("#cadastro").val(new Date().toLocaleDateString("pt-BR"));
            ["#valor", "#custo_medio", "#ultimo_custo"].forEach((s) => $(s).val("0,00"));
            $("#garantia").val(0);
        }
        if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));
        if (modo === "view") {
            $("#menu_servico").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => location.reload() });
            return;
        }
        $("#modelo").on("change", mostrarMarca);
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        $("#descricao").trigger("focus");
    });
}
