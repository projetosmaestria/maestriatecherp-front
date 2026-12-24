import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { editar, lerNum, fmtQtd } from "../saida/util.js";

/*
 * Rastreabilidade da NF-e digitada no item (lote, quantidade, fabricação e validade): janela única da nota de saída
 * manual (no item e nos marcados) e do faturar pedido. Só aparece com o parâmetro "Informar rastreabilidade nas vendas"
 * ligado; vale também para o produto que não controla lote e substitui a que sairia dos lotes do item. O valor é o do
 * corpo da API: { lote, quantidade? (sem ela, a do item), fabricacao, validade }. A API confere tudo de novo.
 */

/** "Lote L1 · fab. 10/01/2026 · val. 10/01/2027 · 5" (a quantidade só quando foi digitada). */
export const textoRastro = (r) => [`Lote ${r.lote}`, `fab. ${dataBr(r.fabricacao)}`, `val. ${dataBr(r.validade)}`, r.quantidade ? `qtde ${fmtQtd(r.quantidade)}` : ""].filter(Boolean).join(" · ");

/**
 * opcoes: subtitulo, valor (o digitado ou o sugerido), quantidade e unidade do item (sem elas, em vários itens: cada um
 * usa a própria quantidade), remover (mostra "Tirar a rastreabilidade") e aoAplicar(valor | null).
 */
export function abrirRastreabilidade({ subtitulo, valor, quantidade = null, unidade = "", remover = false, aoAplicar }) {
    const v = valor || {};
    const um = quantidade !== null;
    const $m = editar({
        titulo: "Rastreabilidade da NF-e", subtitulo,
        corpo: `<div class="form-row">
                <div class="form-group col-12 ${um ? "col-md-7" : ""}"><label class="obrigatorio" for="rn_lote">Número do lote</label><input type="text" class="form-control" id="rn_lote" maxlength="20" autocomplete="off" value="${escapar(v.lote || "")}"></div>
                ${um ? `<div class="form-group col-12 col-md-5"><label for="rn_quantidade">Quantidade do lote</label><input type="text" inputmode="decimal" class="form-control text-right" id="rn_quantidade" autocomplete="off" placeholder="${escapar(`${fmtQtd(quantidade)} ${unidade}`.trim())}" value="${v.quantidade ? fmtQtd(v.quantidade) : ""}"></div>` : ""}
                <div class="form-group col-12 col-sm-6"><label class="obrigatorio" for="rn_fabricacao">Fabricação</label><input type="date" class="form-control" id="rn_fabricacao" value="${escapar(v.fabricacao || "")}"></div>
                <div class="form-group col-12 col-sm-6"><label class="obrigatorio" for="rn_validade">Validade</label><input type="date" class="form-control" id="rn_validade" value="${escapar(v.validade || "")}"></div>
            </div>
            <div class="campo-alerta text-danger mb-2" id="rn_erro" role="alert"></div>
            <div class="ajuda">${um ? "Quantidade em branco: vale a do item." : "Cada produto usa a própria quantidade."} Vai para a NF-e no lugar do lote de estoque do item, e não muda o estoque. A NF-e leva um lote por item.</div>`,
        remover: remover ? { rotulo: "Tirar a rastreabilidade", acao: () => aoAplicar(null) } : null,
        aoConfirmar: ($j) => {
            const t = (id) => String($j.find(id).val() || "").trim();
            const faltas = [];
            const r = { lote: t("#rn_lote"), fabricacao: t("#rn_fabricacao"), validade: t("#rn_validade") };
            if (!r.lote) faltas.push(["#rn_lote", "informe o número do lote"]);
            if (um && t("#rn_quantidade")) {
                r.quantidade = Math.round(lerNum(t("#rn_quantidade")) * 1000) / 1000;
                if (!(r.quantidade > 0)) faltas.push(["#rn_quantidade", "a quantidade deve ser maior que zero"]);
            }
            if (!r.fabricacao) faltas.push(["#rn_fabricacao", "informe a fabricação"]);
            if (!r.validade) faltas.push(["#rn_validade", "informe a validade"]);
            if (r.fabricacao && r.validade && r.validade < r.fabricacao) faltas.push(["#rn_validade", "a validade é anterior à fabricação"]);
            $j.find("#rn_erro").text(faltas.length ? `Corrija: ${faltas.map((f) => f[1]).join("; ")}.` : "");
            if (faltas.length) { $j.find(faltas[0][0]).trigger("focus"); return false; }
            aoAplicar(r);
            return true;
        },
    });
    $m.on("input change", "input", () => $m.find("#rn_erro").text(""));
    // Por cima de outra janela (faturar pedido): fica acima dela e, ao fechar, devolve a rolagem
    if ($(".modal.show").not($m).length) {
        $m.css("z-index", 1060);
        $(".modal-backdrop").last().css("z-index", 1055);
        $m.on("hidden.bs.modal", () => { if ($(".modal.show").length) $("body").addClass("modal-open"); });
    }
    return $m;
}
