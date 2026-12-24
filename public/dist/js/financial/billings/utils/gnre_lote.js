import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, janela, falhou } from "../../../helpers/acoes_registro.js";
import { abrirPdfGnre, COR, ESPERA_CONSULTA_MS } from "./gnre.js";

/*
 * Transmissão da GNRE em lote (uFrmTransmissaoGNReLote do SAX desktop): as notas marcadas na grid ou, sem marcar, as dos
 * filtros que têm guia por autorizar. A API confere antes (GET /gnre/lote); só as guias válidas são enviadas, uma por vez,
 * e o resultado é consultado depois dos 30 segundos que o portal pede. Cada guia mostra a sua situação e o motivo.
 */

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function linha(i) {
    const valor = i.guia ? `${escapar(i.imposto_nome || "Imposto não informado")} · ${i.valor === null ? "sem conta a pagar" : moeda(i.valor)}${i.vencimento ? ` · vence ${dataBr(i.vencimento)}` : ""}` : "Sem guia";
    const selo = i.ocupada ? `<span class="badge badge-info"><span class="spinner-border spinner-border-sm mr-1" style="width:.7rem;height:.7rem"></span>${escapar(i.ocupada)}</span>`
        : i.situacao ? `<span class="badge badge-${COR[i.situacao]}">${escapar(i.situacao_nome)}</span>` : '<span class="badge badge-secondary">Sem guia</span>';
    const aviso = avisoPermissao("gnre-imprimir");
    const imprimir = i.situacao === "AUTORIZADA" && !i.ocupada
        ? `<button type="button" class="btn btn-sm btn-outline-primary mt-2" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-imprimir="${i.guia}"`}><i class="fas fa-print mr-1"></i>Imprimir guia</button>` : "";
    return `<div class="border rounded p-2 mb-2">
        <div class="d-flex flex-wrap justify-content-between" style="gap:.25rem .75rem">
            <div style="min-width:0"><div class="grid-titulo">Nota ${escapar(i.descricao)} · ${escapar(i.uf)}</div><div class="grid-subtitulo">${escapar(i.cliente)}</div></div>
            <div class="text-md-right"><div class="small">${valor}</div>${selo}${i.testes ? ' <span class="badge badge-warning">Ambiente de testes</span>' : ""}</div>
        </div>
        ${i.situacao === "REJEITADA" && i.retorno && !i.erro ? `<div class="small mt-1">Rejeitada: ${escapar(i.retorno)}</div>` : ""}
        ${i.erro ? `<div class="small text-danger mt-1">${i.erro}</div>` : i.motivos.map((m) => `<div class="small ${i.situacao === "AUTORIZADA" ? "text-muted" : "text-danger"} mt-1">${escapar(m)}</div>`).join("")}
        ${i.acao === "transmitir" && i.completar.length ? `<div class="ajuda">Será completada com o padrão da UF: ${escapar(i.completar.join(", "))}.</div>` : ""}
        ${imprimir}</div>`;
}

export async function abrirGnreLote({ notas = [], filtros = {}, aoMudar = () => {} }) {
    const $m = janela("Transmitir GNRE em lote", notas.length ? plural(notas.length, "nota marcada", "notas marcadas") : "Notas dos filtros atuais com guia por autorizar", "modal-lg");
    const parametros = notas.length ? { notas: notas.join(",") } : Object.fromEntries(Object.entries(filtros).filter(([, v]) => v !== ""));
    let itens = [];
    let excedeu = 0;
    let andamento = "";
    let executando = false;
    let fechada = false;
    $m.on("hide.bs.modal", () => {
        fechada = true;
        if (executando) toastr.info("O lote parou na guia atual. As que já foram enviadas podem ser consultadas abrindo o lote de novo.");
    });

    const com = (acao) => itens.filter((i) => i.acao === acao);
    function desenhar() {
        if (fechada) return;
        const transmitir = com("transmitir");
        const consultar = com("consultar");
        const autorizadas = itens.filter((i) => i.situacao === "AUTORIZADA").length;
        const pendentes = itens.filter((i) => (i.motivos.length && i.situacao !== "AUTORIZADA") || i.situacao === "REJEITADA" || i.erro).length;
        const testes = itens.some((i) => i.guia && !i.producao);
        $m.find(".modal-body").html(!itens.length
            ? `<div class="alert alert-light border mb-0">${notas.length ? "Nenhuma das notas marcadas está disponível para você." : "Nenhuma nota dos filtros atuais tem guia GNRE por autorizar. Para ver por que uma nota não tem guia, marque a nota na grid e abra o lote de novo."}</div>`
            : `<div class="tela-resumo mb-2" role="status">${andamento || [transmitir.length || (!consultar.length && !autorizadas) ? plural(transmitir.length, "guia pronta para transmitir", "guias prontas para transmitir") : "", consultar.length ? `${consultar.length} em processamento` : "", autorizadas ? plural(autorizadas, "autorizada", "autorizadas") : "", pendentes ? `${pendentes} com pendência` : ""].filter(Boolean).join(" · ")}</div>
                ${excedeu ? `<div class="alert alert-info py-2">Os filtros têm mais de ${excedeu} notas com guia por autorizar. Aqui estão as ${excedeu} mais recentes: transmita estas e abra o lote de novo.</div>` : ""}
                ${testes ? '<div class="alert alert-warning py-2">Há empresa no ambiente de testes do Portal GNRE: a guia autorizada nele não serve para pagamento.</div>' : ""}
                ${itens.map(linha).join("")}`);
        const avisoRelatorio = avisoPermissao("gnre-divergencias");
        $m.find(".modal-footer .gl-acao").remove();
        $m.find(".modal-footer").prepend(`
            ${pendentes ? `<button type="button" class="btn btn-outline-secondary gl-acao" ${executando ? "disabled" : ""} ${avisoRelatorio ? `data-sem-permissao="${escapar(avisoRelatorio)}"` : 'id="gl_divergencias"'}><i class="fas fa-file-pdf mr-1"></i>Relação de divergências</button>` : ""}
            ${consultar.length ? `<button type="button" class="btn btn-outline-primary gl-acao" id="gl_consultar" ${executando ? "disabled" : ""}><i class="fas fa-sync-alt mr-1"></i>Consultar ${consultar.length} em processamento</button>` : ""}
            ${transmitir.length ? `<button type="button" class="btn btn-primary gl-acao" id="gl_transmitir" ${executando ? "disabled" : ""}><i class="fas fa-paper-plane mr-1"></i>Transmitir ${plural(transmitir.length, "guia", "guias")}</button>` : ""}`);
    }

    /** Situação gravada pela API na linha da guia. */
    function aplicar(i, g) {
        Object.assign(i, { situacao: g.situacao, situacao_nome: g.situacao_nome, retorno: g.descricao_retorno || "", testes: g.testes, motivos: [], completar: [], erro: "" });
        i.acao = g.situacao === "PROCESSANDO" ? "consultar" : null;
    }
    const chamar = (i, acao) => api_requisicao("POST", `/gnre/lote/${encodeURIComponent(i.nota)}/${i.guia}/${acao}`, {});

    /** Uma guia por vez. `tratar` devolve false para parar o lote. */
    async function percorrer(lista, rotulo, acao, tratar) {
        for (const [n, i] of lista.entries()) {
            if (fechada) return false;
            andamento = `${rotulo} ${n + 1} de ${lista.length}…`;
            i.ocupada = rotulo;
            desenhar();
            const r = await chamar(i, acao);
            i.ocupada = "";
            if (r.ok) aplicar(i, r.dados.guia);
            // A mensagem da API pode trazer <br> da lista de pendências; o resto é escapado
            else i.erro = r.status === 403 ? r.mensagem : escapar(r.mensagem || "Falha na comunicação.").replace(/&lt;br&gt;/g, "<br>");
            const continua = tratar(r, i);
            desenhar();
            if (!continua) return false;
        }
        return true;
    }

    async function consultarTodas() {
        let consultas = com("consultar");
        await percorrer(consultas, "Consultando", "consultar", (r) => r.status !== 403 && r.status !== 0);
        consultas = com("consultar");
        return consultas.length;
    }

    async function executar(fn) {
        if (executando) return;
        executando = true;
        try { await fn(); } finally {
            executando = false;
            andamento = "";
            desenhar();
            aoMudar();
        }
    }

    async function transmitir() {
        const lista = com("transmitir");
        const total = lista.reduce((s, i) => s + Number(i.valor || 0), 0);
        const reais = lista.filter((i) => i.producao).length;
        const fora = itens.filter((i) => i.motivos.length && i.situacao !== "AUTORIZADA").length;
        const ok = await Swal.fire({
            icon: reais ? "question" : "warning", title: `Transmitir ${plural(lista.length, "guia", "guias")} ao Portal GNRE?`,
            html: `Total de <b>${moeda(total)}</b>.${fora ? ` ${plural(fora, "nota com pendência fica", "notas com pendência ficam")} de fora.` : ""}<br><small class="text-muted">Ambiente: ${reais === lista.length ? "<b>produção</b>" : reais ? `<b>produção</b> em ${reais} e testes em ${lista.length - reais}` : "<b>testes</b> (as guias não servem para pagamento)"}. Deixe esta janela aberta até o fim.</small>`,
            showCancelButton: true, confirmButtonText: "Transmitir", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
        });
        if (!ok.isConfirmed) return;
        await executar(async () => {
            let iguais = 0;
            let anterior = "";
            let parou = "";
            await percorrer(lista, "Transmitindo", "transmitir", (r, i) => {
                if (r.ok) { iguais = 0; anterior = ""; return true; }
                i.acao = null;
                const semResposta = !!(r.dados && r.dados.sem_resposta);
                if (semResposta) Object.assign(i, { situacao: "SEM_RESPOSTA", situacao_nome: "Enviada, sem resposta do portal" });
                iguais = r.mensagem === anterior ? iguais + 1 : 1;
                anterior = r.mensagem;
                // Sem permissão, sem conexão, portal sem resposta ou o mesmo erro em três guias seguidas: insistir não resolve
                if (r.status === 403 || r.status === 0 || semResposta || iguais >= 3) parou = "O lote parou: veja o motivo na última guia. As seguintes não foram enviadas.";
                return !parou;
            });
            if (parou) Swal.fire({ icon: "warning", title: "Lote interrompido", text: parou, confirmButtonText: "Entendi" });
            // Só espera se alguma guia deste envio foi recebida
            if (fechada || !lista.some((i) => i.acao === "consultar")) return;
            const fim = Date.now() + ESPERA_CONSULTA_MS;
            while (Date.now() < fim && !fechada) {
                andamento = `Guias enviadas. Consulta do resultado em ${Math.ceil((fim - Date.now()) / 1000)} s…`;
                $m.find(".tela-resumo").text(andamento);
                await esperar(500);
            }
            const restam = fechada ? 0 : await consultarTodas();
            if (restam) toastr.info(`${plural(restam, "guia ainda está", "guias ainda estão")} em processamento no portal. Consulte de novo em instantes.`);
        });
    }

    $m.on("click", "#gl_transmitir", transmitir);
    $m.on("click", "#gl_consultar", () => executar(consultarTodas));
    $m.on("click", "#gl_divergencias", () => window.open(`${base()}/financial/billings/gnre_divergencias?notas=${[...new Set(itens.map((i) => i.nota))].join(",")}`, "_blank"));
    $m.on("click", "[data-imprimir]", async function () {
        const i = itens.find((x) => x.guia === Number($(this).data("imprimir")));
        const $b = $(this).prop("disabled", true);
        await abrirPdfGnre(i.nota, i.guia);
        $b.prop("disabled", false);
    });

    const r = await api_requisicao("GET", `/gnre/lote?${new URLSearchParams(parametros)}`);
    if (!r.ok) return r.status === 403 || !r.status ? falhou($m, r) : ($m.modal("hide"), avisarErroApi(r, "Não foi possível conferir as guias GNRE"));
    itens = r.dados.itens;
    excedeu = r.dados.excedeu ? r.dados.limite : 0;
    desenhar();
}
