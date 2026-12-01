import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloTipo, selosCalculo } from "../utils/listagem.js";
import { htmlUso } from "../utils/detalhe.js";

/*
 * Característica (Nova, Alterar e Ver), como o TCad_Caracteristica do desktop: descrição, descrição reduzida, unidade
 * e tipo de informação, mais o uso (produtos, padronizados, orçamentos e cálculo de peso/volume).
 */

let alterado = false;
let registro = null;
const tela = () => $(".tela").first();
const CAMPOS = ["descricao", "descricao_reduzida", "unidade"];

function preencher(d) {
    CAMPOS.forEach((c) => $(`#${c}`).val(d[c] || ""));
    $("#tipo").val(d.tipo === "TEXTO" ? "TEXTO" : "NUMERO");
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_caracteristica").html(`${seloTipo(d.tipo)} ${selosCalculo(d.calculo)}`);
    $("#uso_caracteristica").html(htmlUso(d));
}

function coletar() {
    const d = Object.fromEntries(CAMPOS.map((c) => [c, String($(`#${c}`).val() || "").trim()]));
    d.descricao = d.descricao.toUpperCase();
    d.descricao_reduzida = d.descricao_reduzida.toUpperCase();
    d.tipo = $("#tipo").val();
    return d;
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    else if (/[;=]/.test(d.descricao)) p.push(["#descricao", 'A descrição não pode ter ";" nem "=".']);
    if (!d.unidade) p.push(["#unidade", "Informe a unidade."]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d)) return;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/caracteristica_cadastro/${tela().data("id")}`, d) : await api_requisicao("POST", "/caracteristica_cadastro/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 409 && r.dados && r.dados.repetida) $("#descricao, #unidade").addClass("is-invalid");
        if (r.status === 409 && r.dados && r.dados.texto) $("#tipo").addClass("is-invalid");
        return avisarErroApi(r, "Não foi possível gravar a característica");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/characteristics/view/${r.dados.codigo}`), 700);
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/caracteristica_cadastro/${tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Característica não encontrada." }, "Característica não disponível");
                location.href = `${base()}/general/characteristics`;
                return;
            }
            registro = r.dados;
            preencher(registro);
            iniciarHistorico({ tabela: "caracteristicas", registroId: registro.historico_id });
        }
        if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));

        if (modo === "view") {
            $("#menu_caracteristica").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/general/characteristics`; } });
            return;
        }
        // Como no desktop, ";" e "=" não entram na descrição
        $("#descricao").on("input", function () { const v = $(this).val(); if (/[;=]/.test(v)) $(this).val(v.replace(/[;=]/g, "")); });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => { if (e.key === "Enter") { e.preventDefault(); salvar(modo); } });
        $("#form-cadastro").on("input change", "input, select", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        $("#descricao").trigger("focus");
    });
}
