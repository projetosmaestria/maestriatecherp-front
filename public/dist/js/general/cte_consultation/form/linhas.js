import { escapar } from "../../../helpers/acoes_registro.js";
import { lerNumero, numeroBr } from "./numeros.js";

/*
 * Linhas editáveis do cadastro de CT-e (serviços, quantidades da carga e parcelas): os campos ficam na própria linha, com o
 * rótulo em cima no celular e só na primeira linha nas telas maiores.
 *
 *   criarLinhas({ container, vazio, colunas, removivel, somenteLeitura, aoMudar })
 *   colunas: { campo, titulo, classes, tipo: "texto"|"numero"|"data"|"select", casas, maximo, opcoes: () => [{ valor, texto }], extra, ajuda: (item) => texto }
 *   itens() / definir(itens) / adicionar(item) / marcarInvalidos(fn(item) => campos com problema) -> quantidade de linhas com problema
 */
export function criarLinhas({ container, vazio, colunas, removivel = true, somenteLeitura = false, aoMudar = () => {} }) {
    const $c = $(container);
    const id = $c.attr("id");
    let itens = [];

    const valorTexto = (col, item) => (col.tipo === "numero" ? (item[col.campo] === "" || item[col.campo] === undefined ? "" : numeroBr(item[col.campo], col.casas ?? 2, col.maximo ?? col.casas ?? 2)) : item[col.campo] ?? "");

    function celula(col, item, i) {
        const alvo = `${id}_${i}_${col.campo}`;
        const comum = `id="${alvo}" data-linha="${i}" data-campo="${col.campo}" ${col.extra || ""}`;
        const valor = valorTexto(col, item);
        const campo = col.tipo === "select"
            ? `<select class="custom-select" ${comum}><option value="">Selecione</option>${col.opcoes().map((o) => `<option value="${escapar(o.valor)}"${String(o.valor) === String(valor) ? " selected" : ""}>${escapar(o.texto)}</option>`).join("")}</select>`
            : `<input type="${col.tipo === "data" ? "date" : "text"}" class="form-control${col.tipo === "numero" ? " text-right" : ""}" ${comum} ${col.tipo === "numero" ? 'inputmode="decimal"' : ""} value="${escapar(valor)}">`;
        const ajuda = col.ajuda ? col.ajuda(item) : "";
        return `<div class="${col.classes} mb-2"><label for="${alvo}" class="mb-1${i ? " d-md-none" : ""}">${escapar(col.titulo)}</label>${campo}${ajuda ? `<small class="ajuda text-danger">${escapar(ajuda)}</small>` : ""}</div>`;
    }

    function desenhar() {
        $c.html(itens.length
            ? itens.map((item, i) => `<div class="form-row align-items-end mb-2">${colunas.map((col) => celula(col, item, i)).join("")}
                ${removivel && !somenteLeitura ? `<div class="col-auto ml-auto mb-2"><button type="button" class="btn btn-link text-danger" data-remover="${i}" aria-label="Remover a linha ${i + 1}"><i class="fas fa-trash-alt"></i></button></div>` : ""}</div>`).join("")
            : `<p class="text-muted small mb-0">${escapar(vazio)}</p>`);
    }

    $c.on("input change", "[data-campo]", function () {
        const col = colunas.find((x) => x.campo === this.dataset.campo);
        const item = itens[Number(this.dataset.linha)];
        if (!item) return;
        item[col.campo] = col.tipo === "numero" ? lerNumero(this.value) : this.value;
        this.classList.remove("is-invalid");
        aoMudar(col.campo);
    });
    $c.on("blur", "input[data-campo]", function () {
        const col = colunas.find((x) => x.campo === this.dataset.campo);
        const item = itens[Number(this.dataset.linha)];
        if (item && col.tipo === "numero" && Number.isFinite(item[col.campo]) && this.value.trim()) this.value = valorTexto(col, item);
    });
    $c.on("click", "[data-remover]", function () {
        itens.splice(Number(this.dataset.remover), 1);
        desenhar();
        aoMudar("");
    });
    desenhar();

    return {
        itens: () => itens.map((x) => ({ ...x })),
        definir(novos) { itens = (novos || []).map((x) => ({ ...x })); desenhar(); },
        adicionar(item, { focar = "" } = {}) {
            itens.push({ ...item });
            desenhar();
            aoMudar("");
            if (focar) $(`#${id}_${itens.length - 1}_${focar}`).trigger("focus");
        },
        marcarInvalidos(problemas) {
            let total = 0;
            itens.forEach((item, i) => {
                const campos = problemas(item);
                if (campos.length) total++;
                campos.forEach((campo) => $(`#${id}_${i}_${campo}`).addClass("is-invalid"));
            });
            return total;
        },
    };
}
