import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

/*
 * Financeiro > Utilitários > Importar contas a pagar (uImportarContasPagar.pas do desktop). O front lê a planilha
 * (financial/payables_import/ler), a API confere linha a linha (POST /contas_pagar/importacao/conferir) e importa tudo
 * numa transação (POST /contas_pagar/importacao): com qualquer erro, nada é gravado.
 */

const urlBase = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");

let planilha = null;
let conferencia = null;

function indicador(rotulo, valor, sub = "", cor = "") {
    return `<div class="pd-indicador"><small>${rotulo}</small><strong class="${cor}">${valor}</strong>${sub ? `<small>${sub}</small>` : ""}</div>`;
}

function desenhar() {
    const c = conferencia;
    $("#card_conferencia").removeClass("d-none");
    $("#resumo").html([
        indicador("Linhas", numero(c.total)),
        indicador("Prontas para importar", numero(c.validas), moeda(c.valor), "text-success"),
        indicador("Com erro", numero(c.com_erro), c.com_erro ? "corrija a planilha" : "", c.com_erro ? "text-danger" : ""),
        indicador("Com aviso", numero(c.com_aviso), c.com_aviso ? "confira antes de importar" : "", c.com_aviso ? "text-warning" : ""),
    ].join(""));
    const filtro = $("#filtro_situacao").val();
    const linhas = c.linhas.filter((l) => (filtro === "erro" ? l.erros.length : filtro === "aviso" ? l.avisos.length : true));
    $("#grid tbody").html(linhas.map((l) => {
        const t = l.titulo;
        const x = l.exibir;
        const situacao = l.erros.length ? '<span class="badge badge-danger">Erro</span>' : l.avisos.length ? '<span class="badge badge-warning">Aviso</span>' : '<span class="badge badge-success">OK</span>';
        const mensagens = [...l.erros.map((m) => `<div class="text-danger small">${escapar(m)}</div>`), ...l.avisos.map((m) => `<div class="text-warning small">${escapar(m)}</div>`)].join("");
        const classe = [x.plano && `Plano: ${x.plano}`, x.centro && `Centro: ${x.centro}`, x.tipo && `Tipo: ${x.tipo}`, x.projeto && `Projeto: ${x.projeto}`].filter(Boolean).map(escapar).join("<br>");
        return `<tr class="${l.erros.length ? "table-danger" : ""}">
            <td class="grid-numero">${l.linha}</td>
            <td class="text-wrap" style="min-width:180px"><div class="grid-titulo">${escapar(x.fornecedor || x.nome_planilha || "—")}</div><div class="grid-subtitulo">${t.fornecedor ? `${escapar(t.fornecedor)}${x.origem_fornecedor === "documento" ? " · pelo CNPJ/CPF" : ""}` : ""}${x.empresa ? ` · empresa ${escapar(t.filial)}` : ""}</div></td>
            <td>${escapar(t.documento)}<div class="grid-subtitulo">${escapar(t.competencia)}</div></td>
            <td class="text-right grid-numero">${moeda(t.valor)}</td>
            <td class="text-nowrap">${dataBr(t.vencimento)}<div class="grid-subtitulo">lanç. ${dataBr(t.data_lancamento)}</div></td>
            <td class="small text-wrap" style="min-width:160px">${classe || '<span class="text-muted">—</span>'}</td>
            <td class="text-wrap" style="min-width:220px">${situacao}${mensagens}</td></tr>`;
    }).join("") || '<tr><td colspan="7" class="text-center text-muted py-3">Nenhuma linha nesta situação.</td></tr>');
    const pode = c.validas > 0 && !c.com_erro;
    $("#btnImportar").prop("disabled", !pode).html(`<i class="fas fa-file-import mr-1"></i> Importar${pode ? ` ${numero(c.validas)} título(s)` : ""}`);
}

async function lerEConferir() {
    const arquivo = $("#arquivo")[0].files[0];
    if (!arquivo) return toastr["info"]("Escolha a planilha.");
    const dados = new FormData();
    dados.append("arquivo", arquivo);
    const $b = $("#btnConferir").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Lendo…');
    let r;
    try {
        r = await fetch(`${urlBase()}/financial/payables_import/ler`, { method: "POST", body: dados, headers: { "X-Requested-With": "XMLHttpRequest" } });
        planilha = await r.json().catch(() => null);
    } finally {
        $b.prop("disabled", false).html('<i class="fas fa-tasks mr-1"></i> Conferir planilha');
    }
    if (!r.ok || !planilha) return Swal.fire({ icon: "warning", title: "Não foi possível ler a planilha", text: (planilha && planilha.message) || "Confira o arquivo." });
    if (planilha.excedeu) toastr["warning"]("A planilha tem mais de 2.000 títulos; só os 2.000 primeiros foram lidos. Divida o arquivo.");
    await conferir();
}

async function conferir() {
    const r = await api_requisicao("POST", "/contas_pagar/importacao/conferir", { cabecalho: planilha.cabecalho, linhas: planilha.linhas, numeros: planilha.numeros });
    if (!r.ok) {
        conferencia = null;
        $("#card_conferencia").addClass("d-none");
        $("#btnImportar").prop("disabled", true);
        if (r.status === 422) return Swal.fire({ icon: "warning", title: "Planilha fora do layout", text: r.mensagem });
        return avisarErroApi(r, "Não foi possível conferir a planilha");
    }
    conferencia = r.dados;
    $("#nome_arquivo").text(`· ${planilha.arquivo}`);
    desenhar();
    if (conferencia.com_erro) toastr["warning"](`${conferencia.com_erro} linha(s) com erro: corrija a planilha e confira de novo. Nada é importado enquanto houver erro.`);
}

async function importar() {
    if (!conferencia || conferencia.com_erro) return;
    const c = await Swal.fire({
        icon: "question", title: "Importar contas a pagar?",
        html: `<p class="mb-2"><strong>${numero(conferencia.validas)}</strong> título(s) somando <strong>${moeda(conferencia.valor)}</strong>.</p>
            ${conferencia.com_aviso ? `<p class="small text-warning mb-2">${numero(conferencia.com_aviso)} linha(s) com aviso (possível título repetido).</p>` : ""}
            <p class="small text-muted mb-0">Os títulos nascem em aberto e aguardando a aprovação do pagamento. A importação é de tudo ou nada.</p>`,
        showCancelButton: true, confirmButtonText: "Importar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", "/contas_pagar/importacao", { cabecalho: planilha.cabecalho, linhas: planilha.linhas, numeros: planilha.numeros });
    if (!r.ok) {
        const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : null;
        if (erros && erros.length) return Swal.fire({ icon: "warning", title: "Nada foi importado", html: `<p>${escapar(r.mensagem)}</p><ul class="text-left small mb-0">${erros.slice(0, 30).map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
        return avisarErroApi(r, "Não foi possível importar");
    }
    await Swal.fire({
        icon: "success", title: "Importação concluída", confirmButtonText: "Ver contas a pagar", showCancelButton: true, cancelButtonText: "Importar outra planilha", confirmButtonColor: "#1e1d3f",
        html: `<p>${escapar(r.dados.message)}</p><p class="small text-muted mb-0">Códigos: ${r.dados.titulos.slice(0, 30).map((t) => escapar(t.codigo)).join(", ")}${r.dados.titulos.length > 30 ? "…" : ""}</p>`,
    }).then((x) => { if (x.isConfirmed) location.href = `${urlBase()}/financial/payments`; });
    planilha = null;
    conferencia = null;
    $("#arquivo").val("").next(".custom-file-label").text("Escolha o arquivo…");
    $("#card_conferencia").addClass("d-none");
    $("#btnConferir, #btnImportar").prop("disabled", true);
}

$(function () {
    $("#arquivo").on("change", function () {
        const f = this.files[0];
        $(this).next(".custom-file-label").text(f ? f.name : "Escolha o arquivo…");
        $("#btnConferir").prop("disabled", !f);
        if (f) lerEConferir();
    });
    $("#btnConferir").on("click", lerEConferir);
    $("#filtro_situacao").on("change", () => conferencia && desenhar());
    $("#btnImportar").on("click", importar);
});
