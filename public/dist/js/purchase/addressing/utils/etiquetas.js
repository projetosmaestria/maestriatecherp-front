import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { pdfEtiquetas, mostrarPdf, avisarErroEtiquetas, htmlPosicoes } from "../../../helpers/etiquetas.js";

/*
 * Etiquetas dos endereços (decisão 14 de api/docs/enderecamento/decisoes.md): modal com o modelo de etiqueta da origem
 * "Endereço do estoque" (o padrão já marcado), cópias, etiqueta inicial na folha e os textos digitados quando o modelo
 * usa; a contagem sai antes (simulação) e o PDF abre no modal das etiquetas (helpers/etiquetas.js).
 * Imprime os endereços marcados na grid ou, sem marcados, os filtrados (até 500 por vez). Só os ativos: a API avisa
 * quantos inativos ficaram de fora. POST /enderecamento/etiquetas com 1039.05 (sem ela, 403 com o caminho).
 */

const LIMITE = 500;
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mm = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const usaExtras = (m) => ((m && m.layout && m.layout.elementos) || []).some((e) => /\{extra\.texto[123]\}/.test(`${e.texto || ""}${e.valor || ""}${e.prefixo || ""}${e.sufixo || ""}`) || String(e.chave || "").startsWith("extra."));

function htmlModal(subtitulo) {
    return `
        <div class="modal fade" id="modal-etiquetas-enderecos" tabindex="-1" role="dialog" aria-labelledby="titulo_etq_enderecos" aria-hidden="true">
            <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_etq_enderecos">Imprimir etiquetas de endereço</h5><div class="grid-subtitulo">${escapar(subtitulo)}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body"><div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>
                    <div class="modal-footer flex-wrap justify-content-between">
                        <div class="small text-muted mr-auto" id="etqe_resumo" aria-live="polite"></div>
                        <div>
                            <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                            <button type="button" class="btn btn-primary" id="etqe_gerar" disabled><i class="fas fa-file-pdf mr-1"></i>Gerar PDF</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
}

/**
 * Abre a impressão. codigos: endereços marcados (ou o da linha/prévia); sem codigos, filtros: os da listagem
 * (com avancado e ordem). descricao: texto do que será impresso (ex.: "3 endereços marcados").
 */
export async function abrirEtiquetasEnderecos({ codigos = [], filtros = null, descricao = "" } = {}) {
    const lista = [...new Set((codigos || []).map(String).filter(Boolean))];
    if (!lista.length && !filtros) return toastr["info"]("Marque ao menos um endereço.");
    if (lista.length > LIMITE) {
        return Swal.fire({ icon: "warning", title: "Muitos endereços", text: `Marque no máximo ${LIMITE} endereços por vez (${lista.length} marcados).`, confirmButtonColor: "#1e1d3f" });
    }
    $("#modal-etiquetas-enderecos").remove();
    $("body").append(htmlModal(descricao || (lista.length ? `${lista.length} endereço${lista.length === 1 ? "" : "s"}` : "Endereços dos filtros aplicados")));
    const $m = $("#modal-etiquetas-enderecos");
    $m.on("hidden.bs.modal", () => $m.remove());
    $m.modal("show");

    const r = await api_requisicao("GET", "/etiquetas/modelos?origem=ENDERECO&ativo=S&limit=-1&layout=1");
    const modelos = (r.ok && r.dados && r.dados.data) || [];
    if (!r.ok) {
        $m.modal("hide");
        return avisarErroEtiquetas(r, "Não foi possível abrir as etiquetas");
    }
    if (!modelos.length) {
        $m.modal("hide");
        return Swal.fire({ icon: "info", title: "Sem modelo de etiqueta", html: "Não há modelo ativo de etiquetas de endereço do estoque. Cadastre ou reative em <b>Parâmetros &gt; Configurações de etiquetas</b>.", confirmButtonColor: "#1e1d3f" });
    }
    const inicial = modelos.find((x) => x.padrao === "S" && !x.filial) || modelos.find((x) => x.padrao === "S") || modelos[0];

    $m.find(".modal-body").html(`
        <div class="form-row">
            <div class="form-group col-md-8 mb-2">
                <label for="etqe_modelo" class="obrigatorio">Modelo de etiqueta</label>
                <select id="etqe_modelo" class="form-control">
                    ${modelos.map((x) => `<option value="${x.id}" ${x.id === inicial.id ? "selected" : ""}>${escapar(x.nome)}${x.padrao === "S" ? " (padrão)" : ""}${x.filial ? ` · empresa ${x.filial}` : ""}</option>`).join("")}
                </select>
                <div class="ajuda" id="etqe_modelo_info"></div>
            </div>
            <div class="form-group col-6 col-md-4 mb-2">
                <label for="etqe_copias">Cópias de cada endereço</label>
                <input type="number" class="form-control" id="etqe_copias" min="1" max="99" value="1">
            </div>
        </div>
        <div id="etqe_posicoes"></div>
        <div class="d-none" id="etqe_extras_bloco">
            <div class="form-row">
                ${[1, 2, 3].map((n) => `<div class="form-group col-md-4 mb-2"><label for="etqe_texto${n}">Texto ${n}</label><input type="text" class="form-control" id="etqe_texto${n}" maxlength="200" autocomplete="off"></div>`).join("")}
            </div>
            <div class="ajuda mb-2">Saem nas variáveis "Texto digitado 1, 2 e 3" do modelo.</div>
        </div>
        <p class="ajuda mb-0">Só endereços ativos recebem etiqueta: os inativos ficam de fora e o aviso mostra quantos. O QR Code leva o código do endereço, que o aplicativo lê para abrir o endereço. Para criar ou ajustar um modelo: <a href="${window.base_url || ""}/param/label_models" target="_blank" rel="noopener">Configurações de etiquetas</a>.</p>`);

    let modelo = inicial;
    let posicao = 1;
    const corpo = (simular) => ({
        modelo_id: modelo.id,
        ...(lista.length ? { codigos: lista } : { filtros }),
        copias: Math.min(Math.max(parseInt($m.find("#etqe_copias").val(), 10) || 1, 1), 99),
        posicao_inicial: posicao,
        extras: { texto1: $m.find("#etqe_texto1").val() || "", texto2: $m.find("#etqe_texto2").val() || "", texto3: $m.find("#etqe_texto3").val() || "" },
        simular,
    });

    let contagem = 0;
    const contar = async () => {
        const meu = ++contagem;
        $m.find("#etqe_resumo").text("Contando as etiquetas…");
        const c = await pdfEtiquetas("/enderecamento/etiquetas", corpo(true));
        if (meu !== contagem) return;
        if (!c.ok) {
            // A mensagem da API pode ter HTML (403 com o caminho da permissão): sai como texto
            const texto = String(c.mensagem || "Confira os dados").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&");
            $m.find("#etqe_resumo").empty().append($('<span class="text-danger"></span>').text(texto));
            $m.find("#etqe_gerar").prop("disabled", true);
            return;
        }
        const d = c.dados;
        $m.find("#etqe_resumo").html(`<b>${d.total.toLocaleString("pt-BR")}</b> etiqueta${d.total === 1 ? "" : "s"} de ${d.enderecos.toLocaleString("pt-BR")} endereço${d.enderecos === 1 ? "" : "s"} · ${d.paginas.toLocaleString("pt-BR")} página${d.paginas === 1 ? "" : "s"}${(d.avisos || []).length ? ` · <span class="text-warning">${d.avisos.map(escapar).join(" · ")}</span>` : ""}`);
        $m.find("#etqe_gerar").prop("disabled", d.total === 0);
    };
    let temporizador = null;
    const recontar = () => { clearTimeout(temporizador); temporizador = setTimeout(contar, 300); };

    const aplicarModelo = (id) => {
        modelo = modelos.find((x) => String(x.id) === String(id)) || inicial;
        const md = modelo.midia;
        $m.find("#etqe_modelo_info").text(`${modelo.gabarito_nome} · etiqueta ${mm(md.etiqueta.largura)} × ${mm(md.etiqueta.altura)} mm${modelo.descricao ? ` · ${modelo.descricao}` : ""}`);
        $m.find("#etqe_extras_bloco").toggleClass("d-none", !usaExtras(modelo));
        posicao = 1;
        $m.find("#etqe_posicoes").html(htmlPosicoes(md, posicao));
        recontar();
    };
    const marcarPosicao = (p) => {
        const max = modelo.midia.colunas * modelo.midia.linhas;
        posicao = Math.min(Math.max(parseInt(p, 10) || 1, 1), max);
        $m.find("#etqe_posicoes").html(htmlPosicoes(modelo.midia, posicao));
        recontar();
    };

    $m.on("change", "#etqe_modelo", function () { aplicarModelo(this.value); });
    $m.on("input change", "#etqe_copias, #etqe_texto1, #etqe_texto2, #etqe_texto3", recontar);
    $m.on("click", ".ge-pos", function () { marcarPosicao($(this).data("pos")); });
    $m.on("change", "#ge_posicao", function () { marcarPosicao(this.value); });
    $m.on("click", "#etqe_gerar", async function () {
        const $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Gerando…');
        const g = await pdfEtiquetas("/enderecamento/etiquetas", corpo(false));
        $b.prop("disabled", false).html('<i class="fas fa-file-pdf mr-1"></i>Gerar PDF');
        if (!g.ok) return avisarErroEtiquetas(g, "Não foi possível gerar as etiquetas");
        const midia = modelo.midia;
        $m.one("hidden.bs.modal", () => mostrarPdf({ blob: g.blob, titulo: `Etiquetas de endereço · ${modelo.nome}`, avisos: g.avisos, total: g.total, paginas: g.paginas, midia }));
        $m.modal("hide");
    });
    aplicarModelo(inicial.id);
    $m.find("#etqe_modelo").trigger("focus");
}
