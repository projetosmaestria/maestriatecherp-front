import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Matriz de permissões da API: recursos (linhas, em grupos) × métodos GET/POST/PUT/DELETE (colunas), com atalhos para
 * marcar a linha, a coluna do grupo e os predefinidos (só consulta, tudo, nada). Estado lido dos checkboxes.
 */

const id = (prefixo, metodo) => `perm_${prefixo}_${metodo}`;

export function desenharPermissoes($alvo, { recursos, metodos }, marcadas) {
    const cabecalho = (g, gi) => `<thead class="thead-light"><tr>
        <th scope="col" class="align-middle">${escapar(g.grupo)}</th>
        ${metodos.map((m) => `<th scope="col" class="text-center" style="width:5.5rem">
            <button type="button" class="btn btn-link btn-sm p-0 font-weight-bold acao-edicao-link" data-coluna="${m}" data-grupo="${gi}" title="Marcar ou desmarcar ${m} em ${escapar(g.grupo)}">${m}</button></th>`).join("")}
        <th class="text-center" style="width:4rem"><span class="sr-only">Todos</span></th></tr></thead>`;
    const linha = (r) => `<tr>
        <th scope="row" class="font-weight-normal align-middle py-1">${escapar(r.rotulo)}</th>
        ${metodos.map((m) => `<td class="text-center align-middle py-1"><div class="custom-control custom-checkbox d-inline-block" style="min-height:0">
            <input type="checkbox" class="custom-control-input perm" id="${id(r.prefixo, m)}" data-prefixo="${r.prefixo}" data-metodo="${m}" ${marcadas?.[r.prefixo]?.[m] ? "checked" : ""}>
            <label class="custom-control-label" for="${id(r.prefixo, m)}"><span class="sr-only">${m} ${escapar(r.rotulo)}</span></label></div></td>`).join("")}
        <td class="text-center align-middle py-1"><button type="button" class="btn btn-link btn-sm p-0 acao-edicao-link" data-linha="${r.prefixo}" title="Marcar ou desmarcar todos os métodos de ${escapar(r.rotulo)}">todos</button></td>
    </tr>`;
    const tabela = (g, gi) => `<div class="table-responsive mb-3"><table class="table table-sm table-hover mb-0 matriz-permissoes" data-grupo="${gi}">
        ${cabecalho(g, gi)}<tbody>${g.recursos.map(linha).join("")}</tbody></table></div>`;
    // Telas largas: o grupo maior (produtos) numa coluna e os demais na outra
    $alvo.html(`<div class="row"><div class="col-xl-6">${tabela(recursos[0], 0)}</div>
        <div class="col-xl-6">${recursos.slice(1).map((g, i) => tabela(g, i + 1)).join("")}</div></div>`);

    const alternar = ($caixas) => $caixas.prop("checked", $caixas.filter(":checked").length < $caixas.length).first().trigger("change");
    $alvo.on("click", "[data-coluna]", function () {
        alternar($alvo.find(`table[data-grupo="${$(this).data("grupo")}"] .perm[data-metodo="${$(this).data("coluna")}"]`));
    });
    $alvo.on("click", "[data-linha]", function () { alternar($alvo.find(`.perm[data-prefixo="${$(this).data("linha")}"]`)); });
}

export function aplicarPredefinido($alvo, tipo) {
    $alvo.find(".perm").each(function () {
        $(this).prop("checked", tipo === "tudo" || (tipo === "leitura" && $(this).data("metodo") === "GET"));
    });
    $alvo.find(".perm").first().trigger("change");
}

/** { PRODUTO: { GET: true, ... } } dos checkboxes. */
export function lerPermissoes($alvo) {
    const p = {};
    $alvo.find(".perm").each(function () {
        const pref = $(this).data("prefixo");
        (p[pref] = p[pref] || {})[$(this).data("metodo")] = this.checked;
    });
    return p;
}

export const contarPermissoes = ($alvo) => $alvo.find(".perm:checked").length;
