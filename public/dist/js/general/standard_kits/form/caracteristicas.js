import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Características do padronizado (aba Características do desktop): todas as cadastradas, marcando as do padronizado,
 * com o valor e "multiplicar" (usado no cálculo de peso e volume das integrações).
 */

let lista = [];

export function iniciarCaracteristicas({ caracteristicas = [], modo, aoAlterar = () => {} }) {
    lista = caracteristicas;
    const d = modo === "view" ? "disabled" : "";
    if (!lista.length) {
        $("#lista_caracteristicas").html('<p class="text-muted mb-0">Nenhuma característica cadastrada (Cadastros &gt; Características).</p>');
        return;
    }
    $("#lista_caracteristicas").html(`
        <div class="table-responsive"><table class="table table-sm grid-padrao mb-0">
            <thead><tr><th></th><th>Característica</th><th>Unidade</th><th style="width:10rem">Valor</th><th>Multiplicar</th></tr></thead>
            <tbody>${lista.map((c, n) => `
                <tr data-indice="${n}">
                    <td><input type="checkbox" class="carac-marcada" ${c.marcada ? "checked" : ""} ${d} aria-label="Usar ${escapar(c.descricao)}"></td>
                    <td>${escapar(c.descricao)}</td><td>${escapar(c.unidade)}</td>
                    <td><input type="text" class="form-control form-control-sm carac-valor${c.tipo === "NUMERO" ? " text-right" : ""}" maxlength="20" value="${escapar(c.valor)}"
                        ${c.tipo === "NUMERO" ? 'inputmode="decimal"' : ""} ${d}></td>
                    <td><input type="checkbox" class="carac-mult" ${c.mult === "S" ? "checked" : ""} ${d} aria-label="Multiplicar"></td>
                </tr>`).join("")}</tbody>
        </table></div>`);
    $("#lista_caracteristicas").on("change", "input", function () {
        const c = lista[Number($(this).closest("tr").data("indice"))];
        // Valor digitado marca a característica, como na grid do desktop
        if ($(this).hasClass("carac-valor") && String($(this).val()).trim()) $(this).closest("tr").find(".carac-marcada").prop("checked", true);
        c.marcada = $(this).closest("tr").find(".carac-marcada").is(":checked");
        c.valor = $(this).closest("tr").find(".carac-valor").val();
        c.mult = $(this).closest("tr").find(".carac-mult").is(":checked") ? "S" : "N";
        aoAlterar();
    });
}

export const coletarCaracteristicas = () => lista.filter((c) => c.marcada).map((c) => ({ caracteristica: c.codigo, valor: c.valor, mult: c.mult }));
