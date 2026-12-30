import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, janela } from "../../../helpers/acoes_registro.js";
import { mostrarPdf, abaDeEspera } from "./correios.js";

/*
 * Etiquetas de expedição da Precode das notas marcadas ou de uma nota (até 50; API: services/integracao/precode/etiquetas).
 * A etiqueta já buscada é usada de novo. A térmica sai em PDF ou no arquivo ZPL, para enviar à impressora de etiquetas.
 */

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** A integração está ligada na empresa? (data-precode-empresas da .tela) */
export const precodeNaEmpresa = (filial) => String($(".tela[data-precode-empresas]").attr("data-precode-empresas") || "").split(",").includes(String(filial));

function linha(i) {
    const selo = i.falha || i.pendencia ? '<span class="badge badge-warning">Pendente</span>'
        : i.etiqueta ? '<span class="badge badge-info">Etiqueta guardada</span>' : '<span class="badge badge-secondary">Pronta para buscar</span>';
    const detalhes = [i.pedido ? `Pedido ${i.pedido}` : "", i.destinatario, i.transportadora].filter(Boolean).join(" · ");
    return `<div class="border rounded p-2 mb-2"><div class="d-flex flex-wrap justify-content-between" style="gap:.25rem .75rem">
        <div style="min-width:0"><div class="grid-titulo">Nota ${escapar([i.serie, i.numero].filter(Boolean).join("/") || i.codigo)}</div><div class="grid-subtitulo">${escapar(detalhes)}</div></div>
        <div class="text-md-right">${i.formato === "TERMICA" ? '<span class="badge badge-light border mr-1">Térmica</span>' : ""}${selo}</div></div>
        ${i.falha || i.pendencia ? `<div class="small text-danger mt-1">${escapar(i.falha || i.pendencia)}</div>` : ""}</div>`;
}

function baixarZpl(texto) {
    const endereco = URL.createObjectURL(new Blob([texto], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: endereco, download: "etiquetas-precode.zpl" });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(endereco), 60000);
}

export async function abrirPrecode(notas) {
    const $m = janela("Etiquetas da Precode", plural(notas.length, "nota", "notas"), "modal-lg");
    let itens = [];
    let andamento = "Conferindo as notas…";

    const prontas = () => itens.filter((i) => !i.pendencia);
    const termicas = () => prontas().filter((i) => i.formato === "TERMICA");

    function desenhar() {
        const fora = itens.length - prontas().length;
        const resumo = [prontas().length ? plural(prontas().length, "pronta para imprimir", "prontas para imprimir") : "", fora ? plural(fora, "com pendência", "com pendências") : ""].filter(Boolean).join(" · ");
        $m.find(".modal-body").html(`<div class="tela-resumo mb-2" role="status">${andamento || resumo}</div>${itens.map(linha).join("")}`);
        $m.find(".modal-footer .pr-acao").remove();
        const trava = andamento ? "disabled" : "";
        $m.find(".modal-footer").prepend(`${termicas().length ? `<button type="button" class="btn btn-outline-primary pr-acao" id="pr_zpl" ${trava} title="Arquivo para enviar à impressora de etiquetas"><i class="fas fa-download mr-1"></i>Baixar ZPL</button>` : ""}
            ${prontas().length ? `<button type="button" class="btn btn-primary pr-acao" id="pr_imprimir" ${trava}><i class="fas fa-print mr-1"></i>Imprimir ${plural(prontas().length, "etiqueta", "etiquetas")}</button>` : ""}`);
    }

    async function pedir(tipo, lista, aba) {
        if (andamento) { if (aba) aba.close(); return; }
        andamento = "Buscando as etiquetas na Precode…";
        desenhar();
        const r = await api_requisicao("POST", "/precode/etiquetas", { notas: lista.map((i) => i.codigo), tipo });
        andamento = "";
        const arquivo = r.ok && r.dados[tipo];
        if (aba && !arquivo) aba.close();
        if (r.ok) {
            const falhas = new Map(r.dados.falhas.map((f) => [Number(f.codigo), f.motivo]));
            lista.forEach((i) => { i.falha = falhas.get(i.codigo) || ""; if (!i.falha) i.etiqueta = true; });
            if (arquivo && tipo === "pdf") mostrarPdf(aba, new Blob([Uint8Array.from(atob(arquivo), (c) => c.charCodeAt(0))], { type: "application/pdf" }));
            if (arquivo && tipo === "zpl") baixarZpl(arquivo);
            if (falhas.size) toastr.warning(`${plural(falhas.size, "etiqueta ficou", "etiquetas ficaram")} de fora. Veja o motivo na lista.`);
        }
        desenhar();
        if (!r.ok) avisarErroApi(r, "Não foi possível imprimir as etiquetas");
    }

    // A aba abre no clique, antes da espera
    $m.on("click", "#pr_imprimir", () => pedir("pdf", prontas(), abaDeEspera("Buscando as etiquetas na Precode…")));
    $m.on("click", "#pr_zpl", () => pedir("zpl", termicas(), null));

    desenhar();
    const r = await api_requisicao("GET", `/precode/etiquetas?notas=${notas.map(Number).join(",")}`);
    if (!r.ok) { $m.modal("hide"); return avisarErroApi(r, "Não foi possível conferir as notas"); }
    itens = r.dados.data;
    andamento = "";
    desenhar();
}
