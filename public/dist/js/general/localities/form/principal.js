import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloLocalidade, km } from "../utils/listagem.js";
import { htmlUso } from "../utils/detalhe.js";

/*
 * Localidade (Nova, Alterar e Ver), como o TCad_Localidade do desktop. Na nova, "Buscar no IBGE" traz o nome oficial e
 * o código (o desktop buscava pelo ACBrIBGE); ao alterar, só a localidade (capital/interior) e a distância mudam.
 */

let alterado = false;
let registro = null;
let estados = [];
const tela = () => $(".tela").first();
const url = (caminho) => `${base()}/general/localities/${caminho}`;
const codigoEstado = () => (estados.find((e) => e.sigla === $("#uf").val()) || {}).codigo || "";

function atualizarAjudaIbge() {
    const c = codigoEstado();
    $("#ajuda_ibge").text(c ? `Começa por ${c} (código do estado).` : "");
}

function buscarIbge() {
    if (!$("#uf").val()) { $("#uf").addClass("is-invalid").trigger("focus"); return toastr["info"]("Escolha o estado antes."); }
    abrirBusca({
        titulo: `Municípios do IBGE · ${$("#uf").val()}`, endpoint: "/localidade/ibge", params: () => ({ uf: $("#uf").val() }), placeholder: "Nome do município",
        item: (m) => ({ codigo: m.ibge, titulo: m.nome, subtitulo: m.uf, selo: m.capital ? { texto: "Capital", cor: "primary" } : null }),
        aoSelecionar: (m) => {
            $("#nome").val(m.nome);
            $("#ibge").val(m.ibge).removeClass("is-invalid");
            if (m.capital) $("#localidade").val("CAPITAL").trigger("change");
            alterado = true;
        },
    });
    const termo = $("#nome").val().trim();
    if (termo) setTimeout(() => $("#modal_busca_texto").val(termo).trigger("input"), 300);
}

function preencher(d) {
    $("#uf").val(d.uf);
    $("#nome").val(d.nome);
    $("#ibge").val(d.ibge);
    $("#localidade").val(d.localidade);
    $("#distancia_km").val(km(d.distancia_km));
    $("#titulo_codigo").text(`${d.nome}/${d.uf}`);
    $("#selos_localidade").html(`${seloLocalidade(d)} <span class="badge badge-light border">IBGE ${escapar(d.ibge)}</span>`);
    $("#uso_localidade").html(htmlUso(d));
}

function validar(modo, d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (modo === "create") {
        if (!d.uf) p.push(["#uf", "Escolha o estado."]);
        if (!d.nome) p.push(["#nome", "Informe o nome."]);
        if (!/^\d{7}$/.test(d.ibge)) p.push(["#ibge", "Informe o código IBGE (7 dígitos) ou use Buscar no IBGE."]);
        else if (codigoEstado() && !d.ibge.startsWith(codigoEstado())) p.push(["#ibge", `O código IBGE deste estado começa por ${codigoEstado()}.`]);
    }
    const kmTexto = String(d.distancia_km || "").trim();
    if (kmTexto && !/^\d{1,3}(\.?\d{3})*(,\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(kmTexto)) p.push(["#distancia_km", "Informe a distância em km (ex.: 120,50)."]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    const d = {
        uf: $("#uf").val(), nome: String($("#nome").val() || "").trim().toUpperCase(), ibge: String($("#ibge").val() || "").replace(/\D/g, ""),
        localidade: $("#localidade").val(), distancia_km: $("#distancia_km").val(),
    };
    if (!validar(modo, d)) return;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/localidade/${tela().data("id")}`, d) : await api_requisicao("POST", "/localidade/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 422 && /IBGE|código/i.test(r.mensagem)) $("#ibge").addClass("is-invalid");
        return avisarErroApi(r, "Não foi possível gravar a localidade");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    if (r.dados.aviso) toastr["warning"](r.dados.aviso, "Atenção", { timeOut: 8000 });
    setTimeout(() => (location.href = url(`view/${r.dados.id}`)), r.dados.aviso ? 2500 : 700);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/localidade/filtros").catch(() => null);
        estados = (meta && meta.estados) || [];
        $("#uf").html(`<option value=""></option>${estados.filter((e) => e.sigla !== "EX").map((e) => `<option value="${e.sigla}">${e.sigla}</option>`).join("")}`);
        if (meta && !meta.tem_distancia) $("#grupo_distancia").remove();

        if (modo === "create") {
            $("#uf").val(tela().data("uf") || (meta && meta.uf_padrao) || "");
            atualizarAjudaIbge();
            $("#uf").on("change", () => { atualizarAjudaIbge(); $("#ibge").val(""); });
            $("#btn_buscar_ibge").on("click", buscarIbge);
            $("#ibge").on("input", function () { $(this).val($(this).val().replace(/\D/g, "").slice(0, 7)); });
        } else {
            const r = await api_requisicao("GET", `/localidade/${tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Localidade não encontrada." }, "Localidade não disponível");
                location.href = url("");
                return;
            }
            registro = r.dados;
            if (!$("#uf option").filter(function () { return this.value === registro.uf; }).length) $("#uf").append(`<option value="${escapar(registro.uf)}">${escapar(registro.uf)}</option>`);
            preencher(registro);
            iniciarHistorico({ tabela: "municipios", registroId: registro.historico_id });
        }
        if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));

        if (modo === "view") {
            $("#menu_localidade").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = url(""); } });
            return;
        }
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#distancia_km").on("blur", function () {
            const t = String($(this).val()).trim();
            const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
            if (t && Number.isFinite(n)) $(this).val(km(n));
        });
        $("#form-cadastro").on("input change", "input, select", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = false;
        $(modo === "create" ? "#nome" : "#localidade").trigger("focus");
    });
}
