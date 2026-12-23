import { escapar } from "../../../helpers/modal_busca.js";
import { janela } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * Diferenças entre os impostos do XML do fornecedor e os da regra fiscal, item a item (api/docs/nota_entrada/07_complementos.md).
 * Só consulta: a nota continua com os impostos do XML.
 */

const fmt = (v, max = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: max });
const valor = (l, v) => (l.tipo === "texto" ? escapar(v || "-") : l.tipo === "moeda" ? `R$ ${fmt(v)}` : `${fmt(v, 4)}%`);

function quadro(i, todas) {
    const linhas = todas ? i.linhas : i.linhas.filter((l) => l.diferente);
    return `<div class="border rounded p-2 mb-2">
        <div class="d-flex justify-content-between align-items-start" style="gap:.5rem"><div><span class="badge badge-light border mr-1">Item ${i.xml_item}</span><b>${escapar(i.descricao)}</b></div>
            <span class="badge ${i.diferencas ? "badge-warning" : "badge-success"}">${i.diferencas ? `${i.diferencas} ${i.diferencas === 1 ? "diferença" : "diferenças"}` : "Igual"}</span></div>
        ${i.sem_regra ? '<div class="small text-danger">Não há regra fiscal de ICMS para este item nesta transação.</div>' : ""}
        ${linhas.length ? `<table class="table table-sm mb-0 mt-1"><thead><tr><th>Imposto</th><th class="text-right">XML</th><th class="text-right">Regra fiscal</th></tr></thead>
            <tbody>${linhas.map((l) => `<tr class="${l.diferente ? "font-weight-bold" : ""}"><td>${escapar(`${l.imposto} ${l.campo}`.trim())}</td><td class="text-right grid-numero">${valor(l, l.xml)}</td><td class="text-right grid-numero">${valor(l, l.regra)}</td></tr>`).join("")}</tbody></table>` : ""}
    </div>`;
}

/** corpo: o do POST /fiscal/impostos com xml e produtos[].xml_item e cfop. */
export async function abrirDiferencas(corpo) {
    const r = await api_requisicao("POST", "/faturamentos/entrada/xml/diferencas", corpo);
    if (!r.ok) { avisarErroApi(r, "Não foi possível comparar os impostos"); return; }
    const d = r.dados;
    const $m = janela("Diferenças entre o XML e a regra fiscal", "A nota é gravada com os impostos do XML", "modal-lg");
    const desenhar = (todas) => $m.find("#df_itens").html(d.itens.filter((i) => todas || i.diferencas || i.sem_regra).map((i) => quadro(i, todas)).join("") || '<p class="mb-0">Os impostos do XML são iguais aos da regra fiscal.</p>');
    $m.find(".modal-body").html(`
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-2" style="gap:.5rem 1rem">
            <div><b>${d.com_diferenca}</b> de ${d.itens.length} ${d.itens.length === 1 ? "item" : "itens"} com diferença<div class="grid-subtitulo">Total destes itens: R$ ${fmt(d.total_xml)} pelo XML · R$ ${fmt(d.total_regra)} pela regra</div></div>
            <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="df_todas"><label class="custom-control-label" for="df_todas">Mostrar também o que é igual</label></div>
        </div>
        ${d.avisos.length ? `<ul class="ajuda pl-3 mb-2">${d.avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` : ""}<div id="df_itens"></div>`);
    $m.find("#df_todas").on("change", function () { desenhar(this.checked); });
    desenhar(false);
}
