import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, base } from "../../helpers/acoes_registro.js";
import { ROTA, mesBr } from "./utils/listagem.js";

/*
 * Tagliari > Planilhas de emplacamento > Importar. O PHP lê o arquivo (lerPlanilha) e a API confere cada linha sem gravar
 * (POST /tagliari_planilha/importacao/previa); "Importar" grava só os chassis novos.
 */

const MOSTRAR = 300;
const RESULTADOS = { novo: ["Entra como novo", "success"], existe: ["Já gravado: não muda", "secondary"], erro: ["Não será importada", "danger"] };
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
let planilha = null;
let previa = null;

function reiniciar(texto) {
    planilha = null;
    previa = null;
    $("#resumo_arquivo").text(texto);
    $("#btn_importar").prop("disabled", true).find("span").text("Importar");
    $("#previa_tabela, #grupo_previa_filtro").addClass("d-none");
    $("#previa_mais").text("");
    $("#previa_totais").text("Escolha a planilha para ver o que vai acontecer com cada linha. O chassi que já está gravado não é alterado.");
}

function filtrar() {
    const f = $("#previa_filtro").val();
    const lista = previa.linhas.filter((l) => !f || (f === "aviso" ? l.avisos.length : l.resultado === f));
    $("#previa_tabela").removeClass("d-none").find("tbody").html(lista.slice(0, MOSTRAR).map((l) => {
        const [texto, cor] = RESULTADOS[l.resultado];
        const notas = [...l.problemas.map((p) => `<div class="small text-danger">${escapar(p)}</div>`), ...l.avisos.map((a) => `<div class="small text-muted">${escapar(a)}</div>`)].join("");
        return `<tr><td class="grid-numero">${l.linha}</td>
            <td><div class="grid-titulo">${escapar(l.produto || "—")}</div><div class="grid-subtitulo grid-numero">${escapar([l.chassi, mesBr(l.mes)].filter(Boolean).join(" · "))}</div></td>
            <td class="d-none d-md-table-cell">${escapar(l.proprietario || "—")}<div class="grid-subtitulo">${escapar(l.cidade)}</div></td><td class="d-none d-md-table-cell">${escapar(l.subregiao || "—")}</td>
            <td><span class="badge badge-${cor}">${texto}</span>${notas}</td></tr>`;
    }).join("") || '<tr><td colspan="5" class="text-muted">Nenhuma linha neste filtro.</td></tr>');
    $("#previa_mais").text(lista.length > MOSTRAR ? `Mostrando ${numero(MOSTRAR)} de ${numero(lista.length)} linhas.` : "");
}

function desenhar() {
    const t = previa.totais;
    const selo = (qtd, texto, cor) => (qtd ? `<span class="badge badge-${cor} mr-1 mb-1 p-2">${numero(qtd)} ${texto}</span>` : "");
    const semSubgrupo = previa.produtos_sem_subgrupo || [];
    $("#previa_totais").removeClass("text-muted").html(`<div class="mb-1"><b>${numero(t.linhas)}</b> linha(s)${previa.meses.length ? ` · mês ${previa.meses.map(mesBr).join(", ")}` : ""}</div>
        ${selo(t.novo, "novo(s)", "success")}${selo(t.existe, "já gravado(s)", "secondary")}${selo(t.erro, "com erro", "danger")}${selo(t.com_avisos, "com aviso", "warning")}
        ${t.sem_subregiao ? `<div class="small text-muted">${numero(t.sem_subregiao)} novo(s) sem sub-região: a cidade não está ligada a uma única sub-região. Dá para escolher depois, na lista.</div>` : ""}
        ${semSubgrupo.length ? `<div class="small text-muted">Produtos sem subgrupo de mesmo nome no Maestria ERP: ${semSubgrupo.slice(0, 8).map((p) => `${escapar(p.produto)} (${numero(p.quantidade)})`).join(", ")}${semSubgrupo.length > 8 ? "…" : ""}. Eles são importados do mesmo jeito.</div>` : ""}
        ${previa.colunas.ignoradas.length ? `<div class="small text-muted">Colunas não importadas: ${previa.colunas.ignoradas.map(escapar).join(", ")}.</div>` : ""}`);
    $("#grupo_previa_filtro").removeClass("d-none");
    $("#btn_importar").prop("disabled", !t.novo).find("span").text(t.novo ? `Importar ${numero(t.novo)}` : "Nada novo para importar");
    filtrar();
}

async function escolher(arquivo) {
    reiniciar("Lendo a planilha…");
    const corpo = new FormData();
    corpo.append("arquivo", arquivo);
    const resposta = await fetch(`${base()}/${ROTA}/lerPlanilha`, { method: "POST", body: corpo, credentials: "same-origin" }).catch(() => null);
    const json = resposta ? await resposta.json().catch(() => null) : null;
    if (!resposta || !resposta.ok || !json || !json.cabecalho) {
        reiniciar("Nenhuma planilha escolhida.");
        return Swal.fire({ icon: "warning", title: "Planilha não lida", html: (json && json.message) || "Não foi possível ler a planilha." });
    }
    $("#resumo_arquivo").text("Conferindo as linhas…");
    const r = await api_requisicao("POST", "/tagliari_planilha/importacao/previa", { cabecalho: json.cabecalho, linhas: json.linhas, numeros: json.numeros });
    if (!r.ok) {
        reiniciar("Nenhuma planilha escolhida.");
        return avisarErroApi(r, "Não foi possível conferir a planilha");
    }
    planilha = json;
    previa = r.dados;
    $("#resumo_arquivo").html(`<i class="fas fa-file-excel text-success mr-1"></i><b>${escapar(json.arquivo)}</b>: ${numero(json.linhas.length)} linha(s), ${previa.colunas.reconhecidas} coluna(s) reconhecida(s).`
        + (json.excedeu ? '<div class="text-danger">A planilha passa de 20.000 linhas: só as primeiras foram lidas. Divida o arquivo.</div>' : ""));
    return desenhar();
}

async function importar() {
    const $b = $("#btn_importar").prop("disabled", true);
    const texto = $b.find("span").text();
    $b.find("span").text("Importando...");
    const r = await api_requisicao("POST", "/tagliari_planilha/importacao", { arquivo: planilha.arquivo, cabecalho: planilha.cabecalho, linhas: planilha.linhas, numeros: planilha.numeros });
    if (!r.ok) {
        $b.prop("disabled", false).find("span").text(texto);
        return avisarErroApi(r, "Não foi possível importar a planilha");
    }
    planilha = null;
    await Swal.fire({ icon: "success", title: "Importação concluída", text: r.dados.message });
    location.href = `${base()}/${ROTA}`;
    return null;
}

$(function () {
    $("#arquivo").on("change", function () {
        const f = this.files && this.files[0];
        $(this).next(".custom-file-label").text(f ? f.name : "XLSX, XLS ou CSV de até 10 MB");
        if (f) escolher(f);
        this.value = ""; // permite escolher de novo o mesmo arquivo depois de corrigi-lo
    });
    $("#previa_filtro").on("change", () => previa && filtrar());
    $("#btn_importar").on("click", () => planilha && importar());
    window.addEventListener("beforeunload", (e) => { if (!planilha) return; e.preventDefault(); e.returnValue = ""; });
});
