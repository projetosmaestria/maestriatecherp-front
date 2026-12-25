import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, janela } from "../../../helpers/acoes_registro.js";
import { urlCorreios, listaErros, mostrarPdf, abaDeEspera } from "./correios.js";

/*
 * Etiquetas dos Correios das notas marcadas (até 50): confere todas, gera uma por vez as que ainda não têm e junta os PDFs
 * num arquivo só. A nota com etiqueta usa a que já existe. As que ficam de fora aparecem com o motivo.
 */

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const AO_MESMO_TEMPO = 5;

function linha(i) {
    const selo = i.ocupada ? `<span class="badge badge-info"><span class="spinner-border spinner-border-sm mr-1" style="width:.7rem;height:.7rem"></span>${escapar(i.ocupada)}</span>`
        : i.etiqueta ? `<span class="badge badge-${i.impressa ? "success" : "info"}">${i.impressa ? "Impressa" : "Etiqueta gerada"}</span>`
            : i.erros.length ? '<span class="badge badge-warning">Pendente</span>' : '<span class="badge badge-secondary">Pronta para gerar</span>';
    return `<div class="border rounded p-2 mb-2"><div class="d-flex flex-wrap justify-content-between" style="gap:.25rem .75rem">
        <div style="min-width:0"><div class="grid-titulo">Nota ${escapar(i.descricao)}</div><div class="grid-subtitulo">${escapar(i.destino)}</div></div>
        <div class="text-md-right">${i.etiqueta ? `<div class="small grid-numero">${escapar(i.etiqueta)}</div>` : ""}${selo}</div></div>
        ${i.erros.length ? `<div class="small text-danger mt-1">${listaErros(i.erros)}</div>` : ""}${i.avisos.length ? `<div class="small text-muted mt-1">${listaErros(i.avisos)}</div>` : ""}</div>`;
}

export async function abrirCorreiosLote({ notas, aoMudar = () => {} }) {
    const $m = janela("Etiquetas dos Correios", plural(notas.length, "nota marcada", "notas marcadas"), "modal-lg");
    const itens = notas.map((codigo) => ({ codigo: String(codigo), descricao: String(codigo), destino: "", etiqueta: "", impressa: false, erros: [], avisos: [], ocupada: "Conferindo" }));
    let andamento = "Conferindo as notas…";
    let executando = true;
    let fechada = false;
    $m.on("hide.bs.modal", () => { fechada = true; });

    const prontas = () => itens.filter((i) => !i.etiqueta && !i.erros.length);
    const comEtiqueta = () => itens.filter((i) => i.etiqueta);

    function desenhar() {
        if (fechada) return;
        const gerar = prontas().length;
        const imprimir = comEtiqueta().length;
        const fora = itens.filter((i) => !i.etiqueta && i.erros.length).length;
        $m.find(".modal-body").html(`<div class="tela-resumo mb-2" role="status">${andamento || [gerar ? plural(gerar, "pronta para gerar", "prontas para gerar") : "", imprimir ? plural(imprimir, "com etiqueta", "com etiqueta") : "", fora ? plural(fora, "com pendência", "com pendências") : ""].filter(Boolean).join(" · ")}</div>${fora && !andamento ? '<p class="ajuda">Para completar uma nota, abra "Etiqueta dos Correios" no menu Mais ações dela.</p>' : ""}${itens.map(linha).join("")}`);
        $m.find(".modal-footer .cl-acao").remove();
        const trava = executando ? "disabled" : "";
        $m.find(".modal-footer").prepend(`${gerar ? `<button type="button" class="btn btn-${imprimir ? "outline-primary" : "primary"} cl-acao" id="cl_gerar" ${trava}><i class="fas fa-mail-bulk mr-1"></i>Gerar ${plural(gerar, "etiqueta", "etiquetas")}</button>` : ""}
            ${imprimir ? `<button type="button" class="btn btn-${gerar ? "outline-primary" : "primary"} cl-acao" id="cl_imprimir" ${trava}><i class="fas fa-print mr-1"></i>Imprimir ${plural(imprimir, "etiqueta", "etiquetas")}</button>` : ""}`);
    }

    async function conferir(i) {
        const r = await api_requisicao("GET", urlCorreios(i.codigo));
        i.ocupada = "";
        if (!r.ok) { i.erros = [String(r.mensagem || "Não foi possível conferir a nota.").replace(/<[^>]+>/g, " ")]; return; }
        const d = r.dados;
        Object.assign(i, {
            descricao: `${d.nota.serie}/${d.nota.numero}`, destino: [d.destinatario.nome, [d.destinatario.cidade, d.destinatario.uf].filter(Boolean).join("/")].filter(Boolean).join(" · "),
            etiqueta: d.etiqueta ? d.etiqueta.codigo : "", impressa: !!(d.etiqueta && d.etiqueta.impressa), erros: d.etiqueta ? [] : d.pendencias,
        });
    }

    async function executar(fn) {
        if (executando) return;
        executando = true;
        try { await fn(); } finally { executando = false; andamento = ""; desenhar(); aoMudar(); }
    }

    $m.on("click", "#cl_gerar", () => executar(async () => {
        const lista = prontas();
        let iguais = 0;
        let anterior = "";
        for (const [k, i] of lista.entries()) {
            if (fechada) return;
            andamento = `Gerando ${k + 1} de ${lista.length}…`;
            i.ocupada = "Gerando";
            desenhar();
            const r = await api_requisicao("POST", urlCorreios(i.codigo), {});
            i.ocupada = "";
            if (r.ok) { i.etiqueta = r.dados.etiqueta.codigo; i.avisos = r.dados.avisos || []; iguais = 0; anterior = ""; continue; }
            const erros = (r.dados && r.dados.erros) || [];
            i.erros = erros.length ? erros : [String(r.mensagem || "Falha na comunicação.").replace(/<[^>]+>/g, " ")];
            iguais = r.mensagem === anterior ? iguais + 1 : 1;
            anterior = r.mensagem;
            // Sem permissão, sem conexão, sem resposta dos Correios ou o mesmo erro em três seguidas: insistir não resolve
            if (r.status === 403 || r.status === 0 || (r.dados && r.dados.incerto) || (!erros.length && iguais >= 3)) {
                Swal.fire({ icon: "warning", title: "Lote interrompido", text: "Veja o motivo na última nota. As seguintes não foram geradas.", confirmButtonText: "Entendi" });
                return;
            }
        }
    }));

    $m.on("click", "#cl_imprimir", () => {
        // A aba abre no clique, antes da espera
        const aba = executando ? null : abaDeEspera("Juntando as etiquetas…");
        executar(async () => {
            const lista = comEtiqueta();
            andamento = "Buscando as etiquetas nos Correios…";
            desenhar();
            const r = await api_requisicao("POST", "/correios/etiquetas/pdf", { notas: lista.map((i) => i.codigo) });
            if (!r.ok || !r.dados.pdf) { if (aba) aba.close(); }
            if (!r.ok) return avisarErroApi(r, "Não foi possível imprimir as etiquetas");
            const falhas = new Map(r.dados.falhas.map((f) => [String(f.codigo), f.motivo]));
            lista.forEach((i) => { i.avisos = falhas.has(i.codigo) ? [falhas.get(i.codigo)] : []; if (!falhas.has(i.codigo)) i.impressa = true; });
            if (r.dados.pdf) mostrarPdf(aba, new Blob([Uint8Array.from(atob(r.dados.pdf), (c) => c.charCodeAt(0))], { type: "application/pdf" }));
            if (falhas.size) toastr.warning(`${plural(falhas.size, "etiqueta ficou", "etiquetas ficaram")} de fora do PDF. Veja o motivo na lista.`);
        });
    });

    desenhar();
    for (let k = 0; k < itens.length && !fechada; k += AO_MESMO_TEMPO) {
        await Promise.all(itens.slice(k, k + AO_MESMO_TEMPO).map(conferir));
        desenhar();
    }
    executando = false;
    andamento = "";
    desenhar();
}
