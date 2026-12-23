import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Card "Impressão de cheques" da conta (desktop: ConfigCheque.pas). O texto é a folha do cheque: uma linha do texto por
 * linha do papel, com marcas como »A3[040] (favorecido em 40 posições) no lugar dos dados. O SAX desktop usa o mesmo texto.
 * Só na conta já gravada; grava junto com o Salvar da tela, quando mudou.
 */

let original = null;
let campos = [];

const atual = () => ({
    configuracao: String($("#cheque_configuracao").val() || ""), espacamento: String($("#cheque_espacamento").val()),
    condensado: $("#cheque_condensado").is(":checked"), negrito: $("#cheque_negrito").is(":checked"),
});
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const marca = (c) => `${c.marca}[${String(c.tamanho).padStart(3, "0")}]`;

function desenharPrevia(p) {
    const linhas = p.linhas || [];
    $("#cheque_previa").text(linhas.join("\n")).css("font-weight", $("#cheque_negrito").is(":checked") ? "bold" : "").toggleClass("d-none", !linhas.length);
    $("#cheque_vazio").toggleClass("d-none", linhas.length > 0);
    const erros = p.erros || [];
    $("#cheque_avisos").html([...erros.map((t) => ["danger", t]), ...(p.avisos || []).map((t) => ["warning", t])]
        .map(([cor, t]) => `<div class="alert alert-${cor} small py-2 mb-2">${escapar(t)}</div>`).join(""));
    $("#cheque_resumo").text(linhas.length ? "(configurada)" : "(não configurada)");
}

let pedido = 0;
let espera = null;
async function previa() {
    const meu = ++pedido;
    const r = await api_requisicao("POST", "/contas_movimento/cheque/previa", { configuracao: atual().configuracao });
    if (meu !== pedido) return;
    desenharPrevia(r.ok ? r.dados : { erros: [r.mensagem || "Não foi possível montar a prévia."] });
}

/** Modelo para começar: um cheque comum, para ajustar com a folha do banco. */
function modelo() {
    const m = Object.fromEntries(campos.map((c) => [c.marca, c.tamanho]));
    const t = (codigo, tamanho = m[codigo]) => `${codigo}[${String(tamanho).padStart(3, "0")}]`.padEnd(tamanho);
    return [
        "", `${" ".repeat(60)}${t("»A0")}`, "", `${" ".repeat(12)}${t("»A1")}`, "", `${" ".repeat(4)}${t("»A2")}`, "", `${" ".repeat(4)}${t("»A3")}`, "",
        `${" ".repeat(30)}${t("»A4")} ${t("»A5").padEnd(9)}${t("»A6", 12)}${t("»A9")}`,
    ].map((l) => l.trimEnd()).join("\n");
}

export async function carregarCheque(id, modo) {
    if (!$("#card_cheque").length) return;
    const r = await api_requisicao("GET", `/contas_movimento/${id}/cheque`);
    if (!r.ok) { $("#cheque_avisos").html(`<div class="alert alert-warning small py-2">${escapar(r.mensagem || "Não foi possível carregar a configuração do cheque.")}</div>`); $("#card_cheque :input").prop("disabled", true); return; }
    const d = r.dados;
    campos = d.campos;
    $("#cheque_configuracao").val(d.configuracao);
    $("#cheque_espacamento").val(d.espacamento);
    $("#cheque_condensado").prop("checked", d.condensado);
    $("#cheque_negrito").prop("checked", d.negrito);
    $("#cheque_campos").html(campos.map((c, i) => `<button type="button" class="btn btn-sm btn-outline-secondary mr-1 mb-1" data-campo-cheque="${i}" title="${marca(c)}">${escapar(c.nome)}</button>`).join(""));
    // Depois de preencher: o navegador normaliza as quebras de linha da caixa de texto
    original = atual();
    desenharPrevia({ ...d.previa, erros: d.erros });
    if (modo === "view" || !d.pode_alterar) { original = null; $("#cheque_modelo, #cheque_campos button").addClass("d-none"); $("#card_cheque").find("textarea, select, input").prop("disabled", true); return; }

    const agendar = () => { clearTimeout(espera); espera = setTimeout(previa, 400); };
    $("#card_cheque").on("input change", "textarea, select, input", agendar);
    $("#card_cheque").on("click", "[data-campo-cheque]", function () {
        const c = campos[$(this).data("campo-cheque")];
        const caixa = $("#cheque_configuracao")[0];
        // Com os espaços que o dado vai ocupar, para o campo seguinte não ficar coberto
        const texto = marca(c).padEnd(c.tamanho);
        const inicio = caixa.selectionStart;
        caixa.setRangeText(texto, inicio, caixa.selectionEnd, "end");
        $(caixa).trigger("input").trigger("focus");
    });
    $("#cheque_modelo").on("click", async () => {
        if (atual().configuracao.trim()) {
            const c = await Swal.fire({ icon: "question", title: "Trocar o texto pelo modelo?", text: "O texto atual sai da tela. Ele só muda na conta quando você salvar.", showCancelButton: true, confirmButtonText: "Usar o modelo", cancelButtonText: "Cancelar", confirmButtonColor: "#375265" });
            if (!c.isConfirmed) return;
        }
        $("#cheque_configuracao").val(modelo()).trigger("input").trigger("focus");
    });
}

/** Grava a configuração quando mudou. Devolve false quando a API recusou (o aviso já apareceu). */
export async function salvarCheque(id) {
    if (!original || igual(original, atual())) return true;
    const r = await api_requisicao("PUT", `/contas_movimento/${id}/cheque`, atual());
    if (r.ok) { original = atual(); return true; }
    $("#secao_cheque").collapse("show");
    avisarErroApi(r, "A impressão de cheques não foi gravada");
    return false;
}
