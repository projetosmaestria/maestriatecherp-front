import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/* Cadastros > Classificações fiscais: formulário único (create/edit/view). API /class_fiscal. */

let alterado = false;
const urlBase = () => window.base_url || "";
const soDigitos = (t) => String(t ?? "").replace(/\D/g, "");
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) ? d.split("-").reverse().join("/") : "");

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** "85395100" -> "8539.51.00" enquanto digita. */
function mascararNcm(valor) {
    const d = soDigitos(valor).slice(0, 8);
    if (d.length <= 4) return d;
    if (d.length <= 6) return `${d.slice(0, 4)}.${d.slice(4)}`;
    return `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}`;
}

function resumir() {
    const inicio = dataBr($("#data_inicio").val());
    const fim = dataBr($("#data_fim").val());
    const ato = [$("#numero_ato").val().trim(), $("#ano_ato").val().trim()].filter(Boolean).join("/");
    const vig = inicio && fim ? `${inicio} a ${fim}` : inicio ? `desde ${inicio}` : fim ? `até ${fim}` : "";
    $("#resumo_vigencia").text([vig, ato ? `ato ${ato}` : ""].filter(Boolean).map((t) => `· ${t}`).join(" "));
    const efd = [$("#codigo_efd").val() ? `código ${$("#codigo_efd").val()}` : "", $("#gerar_efd").is(":checked") ? "gera contribuição" : ""].filter(Boolean);
    $("#resumo_efd").text(efd.length ? `· ${efd.join(", ")}` : "");
}

function preencher(c) {
    $("#ncm").val(c.ncm || "");
    $("#ex").val(c.ex || "00");
    $("#descricao").val(c.descricao || "");
    $("#data_inicio").val(c.data_inicio || "");
    $("#data_fim").val(c.data_fim || "");
    $("#numero_ato").val(c.numero_ato || "");
    $("#ano_ato").val(c.ano_ato || "");
    $("#codigo_efd").val(c.codigo_efd || "");
    $("#gerar_efd").prop("checked", c.gerar_efd === "S");
    $("#titulo_ncm").text(`${c.ncm}${c.ex && c.ex !== "00" ? ` ex ${c.ex}` : ""}`);
    resumir();
    if ($("#resumo_vigencia").text()) $("#secao_vigencia").addClass("show");
    if ($("#resumo_efd").text()) $("#secao_efd").addClass("show");

    const produtos = Number(c.produtos) || 0;
    $("#subtitulo_uso").text(produtos ? `Usada por ${produtos.toLocaleString("pt-BR")} ${produtos === 1 ? "produto" : "produtos"}` : "Nenhum produto usa esta classificação");
    const usos = Array.isArray(c.usos) ? c.usos : [];
    $("#resumo_produtos").text(usos.length ? `· ${usos.join(", ")}` : "· nenhum cadastro");
    const exemplos = Array.isArray(c.produtos_exemplos) ? c.produtos_exemplos : [];
    const base = urlBase();
    $("#lista_usos").html(usos.length
        ? `<p class="mb-2">Usada em: ${escapar(usos.join(", "))}. Por isso não pode ser excluída; para tirá-la de uso, troque a classificação desses cadastros.</p>
           ${exemplos.length ? `<p class="small text-muted mb-1">Produtos mais recentes:</p><ul class="mb-0">${exemplos.map((p) => `<li><a href="${base}/general/products/view/${p.codigo}">${escapar(`${p.codigo} - ${p.descricao}`)}</a>${p.ativo === "N" ? ' <span class="badge badge-secondary">Inativo</span>' : ""}</li>`).join("")}</ul>` : ""}`
        : '<p class="text-muted mb-0">Nenhum produto, grade ou regra fiscal usa esta classificação.</p>');
}

function coletar() {
    return {
        ncm: $("#ncm").val().trim(),
        ex: $("#ex").val().trim(),
        descricao: $("#descricao").val().trim(),
        data_inicio: $("#data_inicio").val(),
        data_fim: $("#data_fim").val(),
        numero_ato: $("#numero_ato").val().trim(),
        ano_ato: $("#ano_ato").val().trim(),
        codigo_efd: $("#codigo_efd").val(),
        gerar_efd: $("#gerar_efd").is(":checked") ? "S" : "N",
    };
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    if (soDigitos($("#ncm").val()).length !== 8) pendentes.push({ campo: "#ncm", texto: "NCM com 8 dígitos (ex.: 8539.51.00)" });
    if (soDigitos($("#ex").val()).length > 2) pendentes.push({ campo: "#ex", texto: "EX com até 2 dígitos" });
    if (!$("#descricao").val().trim()) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    const inicio = $("#data_inicio").val();
    const fim = $("#data_fim").val();
    if (inicio && fim && fim < inicio) pendentes.push({ campo: "#data_fim", texto: "Fim da vigência depois do início", secao: "#secao_vigencia" });
    if ($("#ano_ato").val() && soDigitos($("#ano_ato").val()).length !== 4) pendentes.push({ campo: "#ano_ato", texto: "Ano do ato com 4 dígitos", secao: "#secao_vigencia" });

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
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/class_fiscal/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/class_fiscal/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // 403 com o caminho da permissão; 422 com os campos a corrigir (inclusive NCM repetido). Os dados ficam na tela.
    if (!resultado.ok) {
        if (resultado.status === 422) {
            Swal.fire({ icon: "warning", title: "Não foi possível salvar a classificação", html: resultado.mensagem || "Revise os dados e tente novamente." });
            return;
        }
        avisarErroApi(resultado, "Não foi possível salvar a classificação");
        return;
    }
    alterado = false;
    toastr["success"](resultado.mensagem || "Classificação salva.", "Sucesso");
    const codigo = (resultado.dados && resultado.dados.codigo) || $("#id").val();
    setTimeout(() => (location.href = `${urlBase()}/general/tax_class/view/${codigo}`), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/class_fiscal/" + $("#id").val());
    if (!resultado.ok || !resultado.dados || !resultado.dados.ncm) {
        await avisarErroApi(resultado.ok ? { status: 404, mensagem: "Classificação fiscal não encontrada." } : resultado, "Classificação não disponível");
        location.href = urlBase() + "/general/tax_class";
        return;
    }
    preencher(resultado.dados);
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            iniciarHistorico({ tabela: "class_fiscal", registroId: $("#id").val() });
            await carregar();
        }
        if (modo === "view") return;

        $("#ncm").on("input", function () {
            const pos = this.value.length;
            this.value = mascararNcm(this.value);
            if (pos === this.value.length) this.setSelectionRange(pos, pos);
        });
        $("#ex, #ano_ato").on("input", function () { this.value = soDigitos(this.value); });
        $("#ex").on("blur", function () { this.value = (soDigitos(this.value) || "0").padStart(2, "0"); });
        $("#secao_vigencia, #secao_efd").on("input change", resumir);

        $("#form-classificacao").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-classificacao").on("keydown", "input", (e) => {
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
        $("#ncm").trigger("focus");
    });
}
