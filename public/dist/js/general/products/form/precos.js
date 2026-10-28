import { escapar } from "../utils/listagem.js";
import { lerNumero, formatarNumero } from "./numeros.js";

/*
 * Preço de venda e promoção do produto em cada tabela de preço ativa.
 * Margens, lucro e preço mínimo continuam calculados pelo SAX desktop e aparecem só para consulta.
 */

let precos = [];

const data = (valor) => (valor ? String(valor).slice(0, 10) : "");
const dataBr = (valor) => (valor ? data(valor).split("-").reverse().join("/") : "");

function linha(p, i, leitura) {
    const dis = leitura ? "disabled" : "";
    const id = (campo) => `pr_${campo}_${i}`;
    const atualizado = p.atualizado_em ? `Atualizado em ${new Date(p.atualizado_em).toLocaleDateString("pt-BR")}` : p.codigo ? "" : "Sem preço nesta tabela";
    const minimo = Number(p.preco_minimo) > 0 ? ` · preço mínimo ${formatarNumero(p.preco_minimo)}` : "";
    return `
        <div class="item-editavel" data-indice="${i}">
            <div class="row align-items-end">
                <div class="col-12 col-md-4">
                    <div class="form-group">
                        <div class="grid-titulo">${escapar(p.tabela_nome)}${p.padrao === "S" ? ' <span class="badge badge-info">Padrão</span>' : ""}</div>
                        <div class="grid-subtitulo">${atualizado}${minimo}</div>
                    </div>
                </div>
                <div class="col-6 col-md-3">
                    <div class="form-group">
                        <label for="${id("preco")}">Preço de venda</label>
                        <input type="text" inputmode="decimal" class="form-control text-right campo-numero pr-campo" data-casas="4" data-campo="preco" id="${id("preco")}" value="${Number(p.preco) ? formatarNumero(p.preco, 4) : ""}" ${dis}>
                    </div>
                </div>
                <div class="col-6 col-md-2">
                    <div class="form-group">
                        <label for="${id("promocao")}">Promoção</label>
                        <input type="text" inputmode="decimal" class="form-control text-right campo-numero pr-campo" data-casas="4" data-campo="promocao" id="${id("promocao")}" value="${Number(p.promocao) ? formatarNumero(p.promocao, 4) : ""}" ${dis}>
                    </div>
                </div>
                <div class="col-12 col-md-3">
                    <div class="form-group">
                        <label for="${id("valid_prom")}">Promoção válida até</label>
                        ${leitura
                            ? `<input type="text" class="form-control" id="${id("valid_prom")}" value="${dataBr(p.valid_prom)}" disabled>`
                            : `<input type="date" class="form-control pr-campo" data-campo="valid_prom" id="${id("valid_prom")}" value="${data(p.valid_prom)}">`}
                    </div>
                </div>
            </div>
        </div>`;
}

export function iniciarPrecos({ lista = [], modo, alterou }) {
    const leitura = modo === "view";
    precos = lista.map((p) => ({ ...p }));
    $("#lista_precos").html(precos.length
        ? precos.map((p, i) => linha(p, i, leitura)).join("")
        : '<p class="text-muted mb-0">Nenhuma tabela de preço ativa.</p>');
    if (leitura) return;
    $("#lista_precos").on("input change", ".pr-campo", function () {
        const i = Number($(this).closest(".item-editavel").data("indice"));
        precos[i][$(this).data("campo")] = $(this).val();
        if (alterou) alterou();
    });
}

export function coletarPrecos(pendencias) {
    return precos.map((p, i) => {
        const preco = lerNumero(p.preco);
        const promocao = lerNumero(p.promocao);
        if (Number.isNaN(preco) || preco < 0) pendencias.push({ campo: `#pr_preco_${i}`, texto: `${p.tabela_nome}: preço inválido` });
        if (Number.isNaN(promocao) || promocao < 0) pendencias.push({ campo: `#pr_promocao_${i}`, texto: `${p.tabela_nome}: promoção inválida` });
        if (promocao > 0 && !p.valid_prom) pendencias.push({ campo: `#pr_valid_prom_${i}`, texto: `${p.tabela_nome}: até quando vale a promoção` });
        return { tabela: p.tabela, tabela_nome: p.tabela_nome, preco: preco || 0, promocao: promocao || 0, valid_prom: promocao > 0 ? data(p.valid_prom) : null };
    });
}
