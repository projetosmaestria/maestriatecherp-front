import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Código de ajuste do indicador de benefício do SPED Fiscal (criar, editar e visualizar). O código é padronizado pela
 * SEFAZ (tabela 5.1.1/5.3 da UF), por isso é gravado em maiúsculas; o tipo (apuração ou documento) e a UF saem do
 * próprio código. A API confere tudo de novo: 422 com a lista dos problemas, 409 com o código repetido ou sem a tabela.
 */

const urlBase = () => window.base_url || "";
const LISTAGEM = () => urlBase() + "/accounting/sped_benefits";
// Complemento do texto do indicador (o texto vem da API; as alíneas são as do art. 385, V, da LC 214/2025)
const EXPLICACOES = {
    0: "O valor do ajuste não entra no cálculo. É o indicador usado para os códigos sem cadastro aqui.",
    9: "O valor compõe a repercussão, mas não se enquadra nas alíneas \"a\", \"b\" ou \"c\".",
};
let ufs = [];
let alterado = false;

const normalizar = (v) => String(v || "").replace(/\s+/g, "").toUpperCase();

function descreverCodigo() {
    const c = normalizar($("#cod_aj").val());
    $("#tipo_texto").text(c.length === 10 ? "Ajuste do documento (C197, D197)" : c.length === 8 ? "Ajuste da apuração (E111, E220, 1921)" : "—");
    $("#uf_texto").text(c.length >= 2 ? c.slice(0, 2) : "—");
    const problema = c && ufs.length && c.length >= 2 && !ufs.includes(c.slice(0, 2)) ? `O código precisa começar pela sigla de uma UF (${c.slice(0, 2)} não é uma UF).` : "";
    $("#alerta_codigo").toggleClass("d-none", !problema).text(problema);
}

function desenharIndicadores(indicadores, leitura) {
    $("#indicadores").html(indicadores.map((i) => `
        <div class="custom-control custom-radio mb-2">
            <input type="radio" class="custom-control-input" name="indicador" id="indicador_${escapar(i.valor)}" value="${escapar(i.valor)}" ${leitura ? "disabled" : ""}>
            <label class="custom-control-label" for="indicador_${escapar(i.valor)}"><b>${escapar(i.texto)}</b></label>
            ${EXPLICACOES[i.valor] ? `<div class="ajuda">${escapar(EXPLICACOES[i.valor])}</div>` : ""}
        </div>`).join(""));
}

function lerDados() {
    return {
        cod_aj: normalizar($("#cod_aj").val()),
        indicador: $("input[name=indicador]:checked").val() ?? "",
        descricao: $("#descricao").val().replace(/\s+/g, " ").trim(),
    };
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = lerDados();
    const pendentes = [];
    if (!d.cod_aj) pendentes.push({ campo: "#cod_aj", texto: "Código do ajuste" });
    else if (![8, 10].includes(d.cod_aj.length) || !/^[A-Z0-9]+$/.test(d.cod_aj)) pendentes.push({ campo: "#cod_aj", texto: "Código do ajuste com 8 ou 10 caracteres (só letras e algarismos)" });
    else if (ufs.length && !ufs.includes(d.cod_aj.slice(0, 2))) pendentes.push({ campo: "#cod_aj", texto: "Código do ajuste começando pela sigla de uma UF" });
    if (d.indicador === "") pendentes.push({ campo: "input[name=indicador]:first", texto: "Indicador de benefício" });
    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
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
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/contabil_sped_beneficio/" + encodeURIComponent($("#id").val()), lerDados())
        : await api_requisicao("POST", "/contabil_sped_beneficio/", lerDados());
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        if (resultado.status === 409 && resultado.dados && resultado.dados.existente) {
            const r = await Swal.fire({
                icon: "warning", title: "Código já cadastrado", text: resultado.mensagem,
                showCancelButton: true, confirmButtonText: "Abrir o código existente", cancelButtonText: "Continuar aqui", confirmButtonColor: "#1e1d3f",
            });
            if (r.isConfirmed) {
                alterado = false;
                location.href = `${LISTAGEM()}/view/${encodeURIComponent(resultado.dados.existente)}`;
            }
            return;
        }
        avisarErroApi(resultado, "Não foi possível salvar o código de ajuste");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Código de ajuste atualizado." : `Código ${resultado.dados.cod_aj} cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = LISTAGEM()), 600);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const leitura = modo === "view";
        const op = await api_requisicao("GET", "/contabil_sped_beneficio/opcoes");
        const opcoes = op.ok ? op.dados : {};
        ufs = Array.isArray(opcoes.ufs) ? opcoes.ufs : [];
        desenharIndicadores(Array.isArray(opcoes.indicadores) ? opcoes.indicadores : ["0", "1", "2", "3", "9"].map((v) => ({ valor: v, texto: v })), leitura);

        if (modo !== "create") {
            iniciarHistorico({ tabela: "sped_ajuste_beneficio", registroId: $("#id").val() });
            const r = await api_requisicao("GET", "/contabil_sped_beneficio/" + encodeURIComponent($("#id").val()));
            if (!r.ok) {
                await avisarErroApi(r, "Código de ajuste não encontrado");
                location.href = LISTAGEM();
                return;
            }
            const d = r.dados;
            $("#cod_aj").val(d.cod_aj);
            $("#descricao").val(d.descricao || "");
            $(`input[name=indicador][value="${d.indicador}"]`).prop("checked", true);
            $("#titulo_codigo").text(d.cod_aj);
            const quando = /^\d{4}-\d{2}-\d{2}/.test(d.data_alteracao || "") ? `${d.data_alteracao.slice(0, 10).split("-").reverse().join("/")} ${d.data_alteracao.slice(11, 16)}` : "";
            $("#alteracao").text(quando ? `${quando}${d.usuario ? ` por ${d.usuario}` : ""}` : "Sem data de alteração (cadastrado fora do Maestria ERP).");
        } else {
            $(`input[name=indicador][value="${(opcoes.padrao && opcoes.padrao.indicador) || "0"}"]`).prop("checked", true);
        }
        descreverCodigo();
        if (leitura) return;

        // Código padronizado da SEFAZ: maiúsculas, sem espaços
        $("#cod_aj").on("input", function () {
            const pos = this.selectionStart;
            this.value = normalizar(this.value);
            this.setSelectionRange(pos, pos);
            descreverCodigo();
        });
        $("#cod_aj, #descricao").on("keydown", (e) => {
            if (e.key === "Enter") { e.preventDefault(); salvar(modo); }
        });
        $("#form-beneficio").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        // Campo corrigido deixa de aparecer como pendente
        $(document).on("change input", ".is-invalid, input[name=indicador]", function () { (this.name === "indicador" ? $("input[name=indicador]") : $(this)).removeClass("is-invalid"); });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $("#cod_aj").trigger("focus");
    });
}
