import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { consultar, escapar, falhou, itensMenu as montarItens, janela, tabela, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Inutilizar numeração (037.07): números da NF-e ou da NFC-e que ficaram sem nota, como no SAX desktop
 * (VENDAS/NumInutilizadas.pas), com a possibilidade de escolher só uma parte da faixa. A API confere tudo de novo
 * e envia à SEFAZ pelo SysNF. Não existe desfazer.
 */

const MODELOS = ["55", "65"];
const registros = new Map();
const numero = (n) => Number(n).toLocaleString("pt-BR");
const faixa = (f) => (f.inicio === f.fim ? numero(f.inicio) : `${numero(f.inicio)} a ${numero(f.fim)}`);

export function itensMenu(s) {
    registros.set(String(s.codigo), s);
    const indisponivel = MODELOS.includes(String(s.mod_sintegra)) ? "" : "A inutilização de numeração no Maestria ERP é só para NF-e (modelo 55) e NFC-e (modelo 65). Nos demais modelos, use o SAX desktop.";
    return montarItens([["Numeração", [["inutilizar", "fa-ban", "Inutilizar numeração", { indisponivel }]]]], { atributo: "acao-serie", codigo: s.codigo });
}

export function ligarAcoes({ aoInutilizar } = {}) {
    $(document).on("click", "[data-acao-serie=inutilizar]", function (e) {
        e.preventDefault();
        if ($(this).attr("data-sem-permissao")) return;
        const codigo = String($(this).data("codigo"));
        abrirInutilizacao(registros.get(codigo) || { codigo }, aoInutilizar);
    });
}

function htmlFormulario(d) {
    const j = d.justificativa;
    return `
        <form id="form_inutilizar" novalidate onsubmit="return false">
            <div class="form-row">
                <div class="form-group col-6 col-md-3">
                    <label for="inut_inicio" class="obrigatorio">Do número</label>
                    <input type="number" class="form-control" id="inut_inicio" min="1" max="999999999" step="1" inputmode="numeric">
                </div>
                <div class="form-group col-6 col-md-3">
                    <label for="inut_fim" class="obrigatorio">Até o número</label>
                    <input type="number" class="form-control" id="inut_fim" min="1" max="999999999" step="1" inputmode="numeric">
                </div>
                <div class="form-group col-12">
                    <label for="inut_justificativa" class="obrigatorio">Justificativa</label>
                    <textarea class="form-control" id="inut_justificativa" rows="2" maxlength="${j.maximo}"></textarea>
                    <div class="ajuda">De ${j.minimo} a ${j.maximo} caracteres. Vai para a SEFAZ. <span id="inut_contagem">0</span>/${j.maximo}</div>
                </div>
            </div>
            <div class="text-right mb-3">
                <button type="button" class="btn btn-danger" id="inut_enviar"><i class="fas fa-ban mr-1"></i> Inutilizar</button>
            </div>
        </form>`;
}

function desenhar($m, d) {
    const livres = tabela([["Números"], ["Quantidade", true], [""]], d.livres.map((f) => `
        <tr><td class="grid-numero">${faixa(f)}</td><td class="text-right">${numero(f.quantidade)}</td>
        <td class="text-right">${d.disponivel ? `<button type="button" class="btn btn-sm btn-light border inut-usar" data-inicio="${f.inicio}" data-fim="${f.fim}">Usar<span class="sr-only"> ${faixa(f)}</span></button>` : ""}</td></tr>`),
    "Nenhum número sem nota nesta série.");
    // Data, protocolo e justificativa na mesma célula, para caber no celular sem rolar para o lado
    const feitas = tabela([["Números"], [""]], d.inutilizadas.map((f) => `
        <tr><td><div class="grid-titulo">${faixa(f)}</div><div class="grid-subtitulo">${dataBr(f.data)}${f.protocolo ? ` · protocolo ${escapar(f.protocolo)}` : ""}</div>
            <div class="text-break">${escapar(f.justificativa)}</div></td>
        <td class="text-right">${f.tem_xml ? `<button type="button" class="btn btn-sm btn-light border text-nowrap inut-xml" data-codigo="${f.codigo}" title="Baixar o XML da inutilização"><i class="fas fa-download mr-1"></i>XML</button>` : ""}</td></tr>`),
    "Nenhum número inutilizado nesta série.");
    const parcial = (lista, total) => (total > lista.length ? `<div class="ajuda mt-1">Mostrando as ${lista.length} faixas mais novas de ${numero(total)}.</div>` : "");

    $m.find(".modal-title").text("Inutilizar numeração");
    $m.find(".modal-header .grid-subtitulo").text(`${d.nome} - série ${d.serie} · ${d.documento} · ${d.empresa}`);
    $m.find(".modal-body").html(`
        ${d.disponivel ? "" : `<div class="alert alert-warning">${escapar(d.motivo)}</div>`}
        ${d.disponivel && d.ambiente === "homologacao" ? '<div class="alert alert-info">Esta empresa está em <b>homologação</b> (testes): a inutilização não vale para a numeração de produção.</div>' : ""}
        ${d.disponivel ? htmlFormulario(d) : ""}
        ${d.calculada ? `<h6>Números sem nota${d.numeros_livres ? ` <span class="grid-subtitulo">${numero(d.numeros_livres)} ${d.numeros_livres === 1 ? "número" : "números"}, até o último usado na série (${numero(d.ult_nf)})</span>` : ""}</h6>
        <div class="mb-3">${livres}${parcial(d.livres, d.total_livres)}</div>
        <h6>Números já inutilizados</h6>
        ${feitas}${parcial(d.inutilizadas, d.total_inutilizadas)}` : ""}`);
}

function lerFormulario($m, d) {
    $m.find(".is-invalid").removeClass("is-invalid");
    const inicio = Number($m.find("#inut_inicio").val());
    const fim = Number($m.find("#inut_fim").val());
    const justificativa = $m.find("#inut_justificativa").val().replace(/\s+/g, " ").trim();
    const problemas = [];
    const exigir = (campo, ok, texto) => { if (!ok) { $m.find(campo).addClass("is-invalid"); problemas.push(texto); } };
    exigir("#inut_inicio", Number.isInteger(inicio) && inicio > 0, "Número inicial");
    exigir("#inut_fim", Number.isInteger(fim) && fim > 0 && fim >= inicio, "Número final maior ou igual ao inicial");
    exigir("#inut_justificativa", justificativa.length >= d.justificativa.minimo, `Justificativa com pelo menos ${d.justificativa.minimo} caracteres`);
    if (!problemas.length) return { inicio, fim, justificativa };
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${problemas.map((t) => `<li>${t}</li>`).join("")}</ul>` })
        .then(() => $m.find(".is-invalid").first().trigger("focus"));
    return null;
}

async function baixarXml(codigo) {
    const r = await api_requisicao("GET", `/serie/inutilizacao/${codigo}/xml`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível baixar o XML");
    const url = URL.createObjectURL(new Blob([r.dados.xml], { type: "application/xml" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = r.dados.nome;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return undefined;
}

/** Janela com os números sem nota, o pedido de inutilização e as faixas já inutilizadas. */
export async function abrirInutilizacao(serie, aoInutilizar) {
    const $m = janela("Inutilizar numeração", "", "modal-lg");
    let dados = null;
    const carregar = async () => {
        try {
            dados = await consultar(`/serie/${serie.codigo}/numeracao`);
            desenhar($m, dados);
        } catch (r) { falhou($m, r); }
    };
    $m.on("click", ".inut-usar", function () {
        $m.find("#inut_inicio").val($(this).data("inicio"));
        $m.find("#inut_fim").val($(this).data("fim"));
        $m.find("#inut_justificativa").trigger("focus");
        $m.find(".modal-body").scrollTop(0);
    });
    $m.on("input", "#inut_justificativa", function () { $m.find("#inut_contagem").text(this.value.length); });
    $m.on("click", ".inut-xml", function () { baixarXml($(this).data("codigo")); });
    $m.on("click", "#inut_enviar", async function () {
        const pedido = lerFormulario($m, dados);
        if (!pedido) return;
        const quantidade = pedido.fim - pedido.inicio + 1;
        const confirma = await Swal.fire({
            icon: "warning",
            title: quantidade === 1 ? `Inutilizar o número ${numero(pedido.inicio)}?` : `Inutilizar ${numero(quantidade)} números?`,
            text: `${quantidade === 1 ? "O número" : `Os números ${faixa(pedido)}`} da ${dados.documento}, série ${dados.serie}, não ${quantidade === 1 ? "poderá" : "poderão"} mais ser ${quantidade === 1 ? "usado" : "usados"}. Depois de enviado à SEFAZ, não dá para desfazer.`,
            showCancelButton: true,
            focusCancel: true,
            confirmButtonColor: "#dc3545",
            confirmButtonText: "Inutilizar",
            cancelButtonText: "Cancelar",
        });
        if (!confirma.isConfirmed) return;
        const $botao = $(this).prop("disabled", true);
        const r = await api_requisicao("POST", `/serie/${serie.codigo}/inutilizar`, { ...pedido, confirmado: true });
        $botao.prop("disabled", false);
        if (!r.ok) {
            await avisarErroApi(r, "Não foi possível inutilizar");
            return;
        }
        toastr["success"](r.dados.message, "Sucesso");
        await carregar();
        if (aoInutilizar) aoInutilizar();
    });
    await carregar();
}
