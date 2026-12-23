import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, janela, escapar, moeda, dataBr, base, abrirTelaFiltrada } from "../../../helpers/acoes_registro.js";

/*
 * Ações de Importação e antecipação (RS), usadas na listagem e na prévia: incluir as notas do mês, editar, excluir e ver a
 * nota no espelho fiscal. A API confere a permissão (1068) e devolve o motivo quando não dá.
 */

const COR = "#1e1d3f";
const LIMITE = 200; // notas por inclusão, o mesmo da API
export const API = "/contabil_icms_rs";
export const mesBr = (mes) => String(mes || "").split("-").reverse().join("/");

/** Exclui os lançamentos (todos ou nenhum). Devolve true quando excluiu. */
export async function excluir(codigos) {
    const varios = codigos.length > 1;
    const d = await Swal.fire({
        icon: "warning", title: varios ? `Excluir os ${codigos.length} lançamentos selecionados?` : "Excluir o lançamento?",
        text: `O SPED Fiscal deixa de levar o débito e o crédito ${varios ? "destas notas" : "desta nota"}. ${varios ? "As notas continuam cadastradas e podem ser incluídas" : "A nota continua cadastrada e pode ser incluída"} de novo.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#c0392b",
    });
    if (!d.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `${API}/`, { codigos: codigos.map(Number) });
    if (!r.ok) { await avisarErroApi(r, "Não foi possível excluir"); return false; }
    toastr["success"](escapar(r.dados.message));
    return true;
}

const ONDE_DESCONTA = {
    ANTECIPACAO: "Compras de outro estado para revenda ou industrialização, sem substituição tributária e com diferença de alíquota acima de 6 pontos.",
    IMPORTACAO: "Notas de entrada com CFOP 3 e ICMS. Confira a data do desembaraço de cada uma.",
};

/** Janela "Incluir notas": lista as notas do mês que ainda não foram lançadas e grava as marcadas com os valores sugeridos. */
export function abrirInclusao({ opcoes, filial, aoConcluir }) {
    const empresas = opcoes.empresas || [];
    if (!empresas.length) {
        Swal.fire({ icon: "info", title: "Nenhuma empresa do Rio Grande do Sul", text: "Esta tela atende só empresas do RS liberadas para você. Confira o estado no cadastro da empresa.", confirmButtonText: "Entendi", confirmButtonColor: COR });
        return;
    }
    const hoje = new Date();
    const anterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
    const $m = janela("Incluir notas", "Escolha as notas de entrada do mês", "modal-lg");
    $m.find(".modal-body").html(`
        <div class="form-row">
            <div class="form-group col-12 col-lg-5"><label for="incluir_filial">Empresa</label>
                <select id="incluir_filial" class="form-control">${empresas.map((e) => `<option value="${escapar(e.valor)}"${String(e.valor) === String(filial) ? " selected" : ""}>${escapar(e.texto)}</option>`).join("")}</select></div>
            <div class="form-group col-6 col-lg-3"><label for="incluir_tipo">Tipo</label>
                <select id="incluir_tipo" class="form-control"><option value="ANTECIPACAO">Antecipação</option><option value="IMPORTACAO">Importação</option></select></div>
            <div class="form-group col-6 col-lg-4"><label for="incluir_mes">Mês da entrada</label>
                <input type="month" id="incluir_mes" class="form-control" min="2009-01" max="2099-12" value="${anterior.getFullYear()}-${String(anterior.getMonth() + 1).padStart(2, "0")}"></div>
        </div>
        <div class="form-group d-none" id="incluir_grupo_forma"><label for="incluir_forma" class="obrigatorio">Forma de pagamento do ICMS</label>
            <select id="incluir_forma" class="form-control"><option value="">Escolha a forma de pagamento</option>${(opcoes.formas || []).map((f) => `<option value="${escapar(f.valor)}">${escapar(f.texto)}</option>`).join("")}</select>
            <div class="ajuda">Vale para todas as notas marcadas. Dá para mudar depois em cada lançamento.</div></div>
        <p class="ajuda mt-0" id="incluir_regra"></p>
        <div id="incluir_lista" aria-live="polite"></div>`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="incluir_gravar" disabled>Incluir</button>');
    const $lista = $m.find("#incluir_lista");
    const tipo = () => $m.find("#incluir_tipo").val();
    const marcadas = () => $lista.find(".incluir-nota:checked").toArray();
    const contar = () => {
        const qtd = marcadas().length;
        const todas = $lista.find(".incluir-nota").length;
        $m.find("#incluir_gravar").prop("disabled", !qtd).text(qtd ? `Incluir (${qtd})` : "Incluir");
        $lista.find("#incluir_todas").prop("checked", qtd > 0 && qtd === todas).prop("indeterminate", qtd > 0 && qtd < todas);
    };
    let pedido = 0;
    const buscar = async () => {
        const importacao = tipo() === "IMPORTACAO";
        $m.find("#incluir_grupo_forma").toggleClass("d-none", !importacao);
        $m.find("#incluir_regra").text(ONDE_DESCONTA[tipo()]);
        const mes = $m.find("#incluir_mes").val();
        const vez = ++pedido;
        if (!mes) { $lista.html('<p class="text-muted mb-0">Informe o mês da entrada.</p>'); contar(); return; }
        $lista.html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Buscando as notas…</div>');
        contar();
        const r = await api_requisicao("GET", `${API}/notas?${new URLSearchParams({ filial: $m.find("#incluir_filial").val(), tipo: tipo(), mes })}`, null, { silencioso: true });
        if (vez !== pedido) return;
        if (!r.ok) {
            $lista.html('<p class="text-muted mb-0">Não foi possível buscar as notas.</p>');
            avisarErroApi(r, "Não foi possível buscar as notas");
            return;
        }
        const { data = [], lancadas = 0 } = r.dados || {};
        const ja = lancadas ? ` ${lancadas} ${lancadas === 1 ? "nota do mês já foi lançada" : "notas do mês já foram lançadas"}.` : "";
        if (!data.length) {
            $lista.html(`<p class="mb-0"><b>Nenhuma nota para incluir em ${mesBr(mes)}.</b>${ja || " A lista usa o espelho fiscal: sincronize o mês se a nota é nova."}</p>`);
            return;
        }
        $lista.html(`
            <div class="custom-control custom-checkbox mb-2"><input type="checkbox" class="custom-control-input" id="incluir_todas"><label class="custom-control-label" for="incluir_todas">Marcar todas (${data.length})</label><span class="text-muted">${ja}</span></div>
            ${data.map((x) => `<div class="border rounded p-2 mb-2">
                <div class="custom-control custom-checkbox">
                    <input type="checkbox" class="custom-control-input incluir-nota" id="incluir_nota_${x.nota}" data-nota="${x.nota}">
                    <label class="custom-control-label d-block" for="incluir_nota_${x.nota}">
                        <span class="d-flex flex-wrap justify-content-between" style="gap:0 .75rem"><span class="grid-titulo">NF ${escapar(x.numero)}</span><b>${importacao ? "ICMS" : "Diferença"}: ${moeda(x.debito)}</b></span>
                        <span class="grid-subtitulo d-block">${escapar(x.participante)}${x.uf ? ` · ${escapar(x.uf)}` : ""} · entrada em ${dataBr(x.entrada)} · total ${moeda(x.total)}</span>
                    </label>
                </div>
                ${importacao ? `<div class="form-group mb-1 mt-2 ml-4"><label for="incluir_data_${x.nota}">Data do desembaraço</label><input type="date" class="form-control incluir-data" id="incluir_data_${x.nota}" max="${escapar(x.entrada)}" value="${escapar(x.desembaraco || "")}" style="max-width:12rem"></div>` : ""}
            </div>`).join("")}`);
        contar();
    };
    $m.on("change", "#incluir_filial, #incluir_tipo, #incluir_mes", buscar);
    $m.on("change", "#incluir_todas", function () { $lista.find(".incluir-nota").prop("checked", $(this).is(":checked")); contar(); });
    $m.on("change", ".incluir-nota", contar);
    $m.on("change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
    $m.on("click", "#incluir_gravar", async function () {
        const notas = marcadas().map((el) => ({ nota: Number(el.dataset.nota), data_desembaraco: $m.find(`#incluir_data_${el.dataset.nota}`).val() || "" }));
        const importacao = tipo() === "IMPORTACAO";
        const $forma = $m.find("#incluir_forma");
        const semData = importacao ? notas.filter((x) => !x.data_desembaraco) : [];
        $forma.toggleClass("is-invalid", importacao && !$forma.val());
        semData.forEach((x) => $m.find(`#incluir_data_${x.nota}`).addClass("is-invalid"));
        const pendentes = [importacao && !$forma.val() ? "Escolha a forma de pagamento do ICMS." : "", semData.length ? "Informe a data do desembaraço das notas marcadas." : "", notas.length > LIMITE ? `Marque até ${LIMITE} notas por vez.` : ""].filter(Boolean);
        if (pendentes.length) {
            await Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${p}</li>`).join("")}</ul>` });
            $m.find(".is-invalid").first().trigger("focus");
            return;
        }
        $(this).prop("disabled", true);
        const r = await api_requisicao("POST", `${API}/`, { tipo: tipo(), forma_pagamento: importacao ? $forma.val() : null, notas });
        $(this).prop("disabled", false);
        if (!r.ok) { avisarErroApi(r, "Não foi possível incluir as notas"); return; }
        $m.modal("hide");
        const falta = importacao && { PAGAMENTO_FATO_GERADOR: " Informe a guia de cada nota.", COMPENSACAO_SALDO: " Informe o número da autorização de cada nota." }[$forma.val()];
        toastr[falta ? "warning" : "success"](escapar(r.dados.message + (falta || "")));
        aoConcluir();
    });
    buscar();
}

/** Itens do menu "Mais ações" de um lançamento. */
export function itensMenu(r) {
    return montarItens([
        ["Lançamento", [
            ["alterar", "fa-pen", "Editar"],
            ["excluir", "fa-trash-alt", "Excluir"],
        ]],
        ["Nota", [["espelho", "fa-file-invoice", "Ver no espelho fiscal", { permissao: "espelho" }]]],
    ], { atributo: "acao-icms-rs", codigo: r.codigo });
}

/** Liga os itens do menu dentro de `raiz`; registro(codigo) devolve o lançamento. */
export function ligarAcoes(raiz, { registro, aoConcluir }) {
    $(raiz).on("click", "[data-acao-icms-rs]", async function (e) {
        e.preventDefault();
        const r = registro(String($(this).attr("data-codigo")));
        if (!r) return;
        const acao = $(this).attr("data-acao-icms-rs");
        if (acao === "alterar") location.href = `${base()}/accounting/icms_rs/edit/${encodeURIComponent(r.codigo)}`;
        else if (acao === "espelho") {
            abrirTelaFiltrada({
                chave: "contabil_espelho_fiscal", rota: "accounting/tax_mirror", filtros: { filial: r.filial, mes: String(r.entrada || "").slice(0, 7) },
                condicao: { op: "E", itens: [{ campo: "codigo", operador: "igual", valor: r.nota }] },
            });
        } else if (await excluir([r.codigo])) aoConcluir([r.codigo]);
    });
}
