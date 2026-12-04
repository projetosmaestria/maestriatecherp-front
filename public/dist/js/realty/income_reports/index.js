import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarImovel, textoImovel } from "../../helpers/buscas/imovel.js";

/*
 * Imobiliária > Imposto de renda > Informe de rendimentos (desktop: u_relInformeRendimentos.pas): filtros (empresa, ano,
 * proprietário, locatário e imóvel) e o PDF. Antes de gerar, conta os informes na API: sem nenhum, avisa para gerar o
 * movimento; com muitos proprietários (acima do limite da tela), o PDF vai para segundo plano e o sino avisa; senão abre
 * em outra aba. Aceita ?filial=&ano= na URL (atalho da Consulta imposto de renda) e ?proprietario=&proprietario_nome= (e
 * locatário/imóvel), atalho da Consulta Dimob.
 */

const base = () => window.base_url || "";
const LIMITE = () => Number($(".tela").data("limite")) || 50;
const BOTOES = { proprietario: "#btnLimparProprietario", locatario: "#btnLimparLocatario", imovel: "#btnLimparImovel" };

function mostrar(campo, codigo, texto) {
    $(`#${campo}`).val(codigo || "");
    $(`#${campo}_texto`).val(codigo ? texto : "");
    $(BOTOES[campo]).toggleClass("d-none", !codigo);
    resumir();
}

function filtros() {
    const f = { ano: $("#ano").val() };
    ["filial", "proprietario", "locatario", "imovel"].forEach((c) => { if ($(`#${c}`).val()) f[c] = $(`#${c}`).val(); });
    return f;
}

function resumir() {
    const partes = [$("#filial").val() ? $("#filial option:selected").text() : "Todas as empresas", `ano-calendário ${$("#ano").val() || "?"}`];
    ["proprietario", "locatario", "imovel"].forEach((c) => { if ($(`#${c}`).val()) partes.push($(`#${c}_texto`).val()); });
    $("#resumo_informe").text(partes.join(" · "));
}

async function gerar() {
    const ano = parseInt($("#ano").val(), 10);
    if (!Number.isFinite(ano) || ano < 2000) {
        Swal.fire({ icon: "warning", title: "Confira os campos", html: "<b>Ano-calendário</b>" }).then(() => $("#ano").trigger("focus"));
        return;
    }
    const f = filtros();
    const $botao = $("#btn_gerar_pdf").prop("disabled", true);
    const contagem = await api_requisicao("GET", `/informe_rendimentos?${new URLSearchParams({ ...f, somente_total: 1 })}`);
    $botao.prop("disabled", false);
    if (!contagem.ok) return avisarErroApi(contagem, "Não foi possível gerar o informe");
    const { informes, proprietarios } = contagem.dados;
    if (!informes) {
        return Swal.fire({ icon: "info", title: "Informe de rendimentos", html: "Nenhum informe para os filtros: gere o movimento do ano em <b>Imobiliária > Imposto de renda > Consulta imposto de renda</b>." });
    }
    if (proprietarios <= LIMITE()) {
        window.open(`${base()}/realty/income_reports/pdf?${new URLSearchParams(f)}`, "_blank", "noopener");
        return null;
    }
    const confirmacao = await Swal.fire({
        icon: "info", title: "Informe em segundo plano",
        html: `São <strong>${informes.toLocaleString("pt-BR")} informes de ${proprietarios.toLocaleString("pt-BR")} proprietários</strong>: o PDF será gerado em segundo plano.<br>Você pode continuar usando o sistema: o sino <i class="fas fa-bell"></i> no alto da tela avisa quando o arquivo estiver pronto para baixar (ele fica disponível por 2 dias).`,
        showCancelButton: true, confirmButtonText: "Gerar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
    });
    if (!confirmacao.isConfirmed) return null;
    let resposta;
    try {
        resposta = await fetch(`${base()}/realty/income_reports/agendar`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
            body: JSON.stringify({ filtros: f, total: proprietarios }),
        });
    } catch (e) { resposta = null; }
    const dados = resposta ? await resposta.json().catch(() => null) : null;
    if (!resposta || !resposta.ok || !dados || !dados.id) {
        return Swal.fire({ icon: "error", title: "Não foi possível iniciar", html: (dados && dados.message) || "Tente novamente em instantes." });
    }
    // keepalive: a geração continua mesmo que o usuário saia da página; o servidor avisa pelo sino
    fetch(`${base()}/realty/income_reports/processar/${dados.id}`, { method: "POST", keepalive: true, headers: { "X-Requested-With": "XMLHttpRequest" } })
        .catch(() => null)
        .finally(() => window.atualizarNotificacoes && window.atualizarNotificacoes());
    if (window.atualizarNotificacoes) window.atualizarNotificacoes();
    toastr["success"]("O informe está sendo gerado. O sino avisa quando o PDF estiver pronto.", "Informe em segundo plano");
    return null;
}

$(async function () {
    const r = await api_get("/informe_rendimentos/opcoes").catch(() => null);
    (r && Array.isArray(r.empresas) ? r.empresas : []).forEach((e) => $("#filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    const url = new URLSearchParams(location.search);
    const filialUrl = url.get("filial");
    const filial = filialUrl && $(`#filial option[value="${CSS.escape(filialUrl)}"]`).length ? filialUrl : String((r && r.filial_inicial) || "");
    $("#filial").val($(`#filial option[value="${CSS.escape(filial)}"]`).length ? filial : "");
    $("#ano").val(/^\d{4}$/.test(url.get("ano") || "") ? url.get("ano") : (r && r.ano_inicial) || new Date().getFullYear() - 1);
    // Atalho da Consulta Dimob: ?proprietario=&proprietario_nome= (e locatário/imóvel), já com o texto do campo
    ["proprietario", "locatario", "imovel"].forEach((campo) => {
        const codigo = url.get(campo);
        if (/^\d+$/.test(codigo || "")) mostrar(campo, codigo, url.get(`${campo}_nome`) || codigo);
    });
    resumir();

    $("#filial, #ano").on("change input", resumir);
    $("#btnBuscarProprietario, #proprietario_texto").on("click", () => buscarFornecedor({
        titulo: "Selecionar proprietário", params: {}, temValor: () => !!$("#proprietario").val(),
        aoSelecionar: (f) => mostrar("proprietario", f.codigo, textoFornecedor(f)), aoLimpar: () => mostrar("proprietario", "", ""),
    }));
    $("#btnBuscarLocatario, #locatario_texto").on("click", () => buscarCliente({
        titulo: "Selecionar locatário", params: {}, temValor: () => !!$("#locatario").val(),
        aoSelecionar: (c) => mostrar("locatario", c.codigo, textoCliente(c)), aoLimpar: () => mostrar("locatario", "", ""),
    }));
    // Imóveis da empresa escolhida (todas as liberadas em "Todas"), ativos e inativos
    $("#btnBuscarImovel, #imovel_texto").on("click", () => buscarImovel({
        titulo: "Selecionar imóvel", params: () => ($("#filial").val() ? { filial: $("#filial").val() } : {}), temValor: () => !!$("#imovel").val(),
        aoSelecionar: (i) => mostrar("imovel", i.codigo, textoImovel(i)), aoLimpar: () => mostrar("imovel", "", ""),
    }));
    Object.entries(BOTOES).forEach(([campo, botao]) => $(botao).on("click", () => mostrar(campo, "", "")));
    $("#btn_gerar_pdf").on("click", (e) => { if (!$(e.currentTarget).is("[data-sem-permissao]")) gerar(); });
    $("#ano").trigger("focus");
});
