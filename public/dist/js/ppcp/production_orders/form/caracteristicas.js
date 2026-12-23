import { buscarCaracteristica } from "../../../helpers/buscas/caracteristica.js";
import { estado, marcarAlterado, escapar, lerNumero, fmtQtd } from "./estado.js";

/*
 * Características da ordem (producao.carac_prod), como a aba Características do desktop: a ordem nova começa com as do
 * produto e o valor pode ser mudado só nesta ordem; dá para incluir e remover, sem repetir. Gravam junto com a ordem.
 */

const LIMITE_TEXTO = 20;

export function desenharCaracteristicas() {
    const lista = estado.caracteristicas;
    const so = estado.encerrada ? " disabled" : "";
    $("#resumo_caracteristicas").text(lista.length ? `(${lista.length})` : "");
    if (!lista.length) {
        $("#lista_caracteristicas").html(`<p class="text-muted mb-0">Nenhuma característica${estado.produto ? "" : ". Escolha o produto: as características dele entram aqui"}.</p>`);
        return;
    }
    $("#lista_caracteristicas").html(lista.map((c, i) => `
        <div class="row no-gutters align-items-center py-2 border-top">
            <label class="col-12 col-md-5 mb-1 mb-md-0 grid-titulo" for="carac_${i}_valor">${escapar(c.descricao)}</label>
            <div class="col col-md-5"><div class="input-group input-group-sm">
                <input type="text" class="form-control carac-valor${c.tipo === "TEXTO" ? "" : " text-right"}" id="carac_${i}_valor" data-indice="${i}" autocomplete="off"
                    ${c.tipo === "TEXTO" ? `maxlength="${LIMITE_TEXTO}"` : 'inputmode="decimal"'} value="${escapar(c.tipo === "TEXTO" || typeof c.valor === "string" ? c.valor : fmtQtd(c.valor, 7))}"${so}>
                ${c.unidade ? `<div class="input-group-append"><span class="input-group-text">${escapar(c.unidade)}</span></div>` : ""}</div></div>
            <div class="col-auto col-md-2 pl-2 text-right">${estado.encerrada ? "" : `<button type="button" class="btn btn-sm btn-outline-danger btn-remover-carac" data-indice="${i}" title="Remover ${escapar(c.descricao)}"><i class="fas fa-trash-alt"></i></button>`}</div>
        </div>`).join(""));
}

export function definirCaracteristicas(lista) {
    estado.caracteristicas = (lista || []).map((c) => ({ ...c }));
    estado.caracteristicasEditadas = false;
    desenharCaracteristicas();
}

function mudou() {
    estado.caracteristicasEditadas = true;
    marcarAlterado();
}

export function ligarCaracteristicas() {
    $("#btn_incluir_caracteristica").on("click", () => {
        if (!estado.produto) { Swal.fire({ icon: "info", title: "Escolha o produto primeiro" }); return; }
        buscarCaracteristica({
            titulo: "Incluir característica na ordem",
            aoSelecionar: (c) => {
                const ja = estado.caracteristicas.findIndex((x) => Number(x.caracteristica) === Number(c.codigo));
                if (ja >= 0) toastr["info"](`${escapar(c.descricao)} já está na ordem.`);
                else {
                    estado.caracteristicas.push({ caracteristica: Number(c.codigo), descricao: c.descricao, unidade: c.unidade || "", tipo: c.tipo, valor: "" });
                    mudou();
                    desenharCaracteristicas();
                }
                setTimeout(() => $(`#carac_${ja >= 0 ? ja : estado.caracteristicas.length - 1}_valor`).trigger("focus"), 400);
            },
        });
    });
    $("#lista_caracteristicas").on("input", ".carac-valor", function () {
        estado.caracteristicas[Number($(this).data("indice"))].valor = $(this).val();
        $(this).removeClass("is-invalid");
        mudou();
    });
    $("#lista_caracteristicas").on("click", ".btn-remover-carac", function () {
        estado.caracteristicas.splice(Number($(this).data("indice")), 1);
        mudou();
        desenharCaracteristicas();
    });
}

/** Valores que faltam ou não são números, no formato da validação do formulário. */
export const pendenciasCaracteristicas = () => estado.caracteristicas.map((c, i) => {
    const vazio = String(c.valor ?? "").trim() === "";
    if (!vazio && (c.tipo === "TEXTO" || typeof c.valor === "number" || !Number.isNaN(lerNumero(c.valor)))) return null;
    // Texto vazio que já veio do cadastro do produto pode ficar; o que foi incluído ou apagado aqui precisa de valor
    if (vazio && c.tipo === "TEXTO" && !estado.caracteristicasEditadas) return null;
    return { campo: `#carac_${i}_valor`, texto: `Característica ${c.descricao}: ${vazio ? "valor" : "informe um número"}` };
}).filter(Boolean);

export const caracteristicasParaEnvio = () => estado.caracteristicas.map((c) => ({
    caracteristica: c.caracteristica, valor: c.tipo === "TEXTO" || typeof c.valor === "number" ? c.valor : lerNumero(c.valor),
}));
