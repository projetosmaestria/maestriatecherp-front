import { api_requisicao } from "./api/requisicao.js";
import { pdfEtiquetas, mostrarPdf, avisarErroEtiquetas, htmlPosicoes } from "./etiquetas.js";

/*
 * Impressão das malas diretas (clientes, produtos, faturamentos, grades, veículos, pedidos, séries/lotes): modelo de etiqueta da origem (o padrão já marcado), etiqueta inicial
 * na folha e os textos digitados quando o modelo usa. A contagem sai antes (simulação) e o PDF abre no modal das
 * etiquetas (helpers/etiquetas.js). Cópias e os dados de cada linha vêm da grid da tela.
 * POST /etiquetas/gerar com a origem da tela (a API confere a permissão dela; sem ela, 403 com o caminho).
 *
 *   abrirEtiquetasMala({ origem, titulo, nomes, registros, corpoExtra, descricao, ajudaLinhas, limite, aoGerar })
 *     origem       "CLIENTE" | "PRODUTO" | "FATURAMENTO" | "GRADE" | "VEICULO" | "PEDIDO" | "SERIE_LOTE"
 *     titulo       título do modal ("Imprimir …") e do PDF: "Etiquetas da mala direta", "Etiquetas de produtos"
 *     nomes        { um, varios, modelo } para as mensagens ("cliente", "clientes", "clientes (mala direta)")
 *     registros    os marcados da grid, no formato de POST /etiquetas/gerar
 *     corpoExtra   o que mais vai no corpo (mala_direta, setor…)
 *     descricao    o que vai ser impresso (subtítulo do modal)
 *     ajudaLinhas  texto de ajuda sobre o que sai de cada linha
 *     aoGerar      (modelo) => chamado depois do PDF gerado (opcional)
 */

export const LIMITE_MALA = 2000;
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mm = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const qtd = (n) => Number(n || 0).toLocaleString("pt-BR");
const usaExtras = (m) => ((m && m.layout && m.layout.elementos) || []).some((e) => /\{extra\.texto[123]\}/.test(`${e.texto || ""}${e.valor || ""}${e.prefixo || ""}${e.sufixo || ""}`));
const semHtml = (t) => String(t || "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&");

function htmlModal(titulo, subtitulo) {
    return `
        <div class="modal fade" id="modal-etiquetas-mala" tabindex="-1" role="dialog" aria-labelledby="titulo_etq_mala" aria-hidden="true">
            <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_etq_mala">Imprimir ${escapar(titulo.toLowerCase())}</h5><div class="grid-subtitulo">${escapar(subtitulo)}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body"><div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>
                    <div class="modal-footer flex-wrap justify-content-between">
                        <div class="small text-muted mr-auto" id="etqm_resumo" aria-live="polite"></div>
                        <div>
                            <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                            <button type="button" class="btn btn-primary" id="etqm_gerar" disabled><i class="fas fa-file-pdf mr-1"></i>Gerar PDF</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
}

export async function abrirEtiquetasMala({ origem, titulo, nomes, registros, corpoExtra = {}, descricao, ajudaLinhas, limite = LIMITE_MALA, aoGerar = null }) {
    if (!registros.length) return toastr["info"]("Marque ao menos uma linha da lista.");
    if (registros.length > limite) {
        return Swal.fire({ icon: "warning", title: "Muitas linhas marcadas", text: `Marque no máximo ${qtd(limite)} ${nomes.varios} por vez (a lista tem ${qtd(registros.length)} na seleção).`, confirmButtonColor: "#375265" });
    }
    $("#modal-etiquetas-mala").remove();
    $("body").append(htmlModal(titulo, descricao));
    const $m = $("#modal-etiquetas-mala");
    $m.on("hidden.bs.modal", () => $m.remove());
    $m.modal("show");

    const r = await api_requisicao("GET", `/etiquetas/modelos?origem=${origem}&ativo=S&limit=-1&layout=1`);
    const modelos = (r.ok && r.dados && r.dados.data) || [];
    if (!r.ok) {
        $m.modal("hide");
        return avisarErroEtiquetas(r, "Não foi possível abrir as etiquetas");
    }
    if (!modelos.length) {
        $m.modal("hide");
        return Swal.fire({ icon: "info", title: "Sem modelo de etiqueta", html: `Não há modelo ativo de etiquetas de ${escapar(nomes.modelo)}. Cadastre ou reative em <b>Parâmetros &gt; Configurações de etiquetas</b>.`, confirmButtonColor: "#375265" });
    }
    const inicial = modelos.find((x) => x.padrao === "S" && !x.filial) || modelos.find((x) => x.padrao === "S") || modelos[0];

    $m.find(".modal-body").html(`
        <div class="form-group mb-2">
            <label for="etqm_modelo" class="obrigatorio">Modelo de etiqueta</label>
            <select id="etqm_modelo" class="form-control">
                ${modelos.map((x) => `<option value="${x.id}" ${x.id === inicial.id ? "selected" : ""}>${escapar(x.nome)}${x.padrao === "S" ? " (padrão)" : ""}${x.filial ? ` · empresa ${x.filial}` : ""}</option>`).join("")}
            </select>
            <div class="ajuda" id="etqm_modelo_info"></div>
        </div>
        <div id="etqm_posicoes"></div>
        <div class="d-none" id="etqm_extras_bloco">
            <div class="form-row">
                ${[1, 2, 3].map((n) => `<div class="form-group col-md-4 mb-2"><label for="etqm_texto${n}">Texto ${n}</label><input type="text" class="form-control" id="etqm_texto${n}" maxlength="200" autocomplete="off"></div>`).join("")}
            </div>
            <div class="ajuda mb-2">Saem nas variáveis "Texto digitado 1, 2 e 3" do modelo, iguais em todas as etiquetas.</div>
        </div>
        <p class="ajuda mb-0">${escapar(ajudaLinhas)} Para criar ou ajustar um modelo: <a href="${window.base_url || ""}/param/label_models" target="_blank" rel="noopener">Configurações de etiquetas</a>.</p>`);

    let modelo = inicial;
    let posicao = 1;
    const corpo = (simular) => ({
        modelo_id: modelo.id,
        origem,
        registros,
        ...corpoExtra,
        posicao_inicial: posicao,
        extras: { texto1: $m.find("#etqm_texto1").val() || "", texto2: $m.find("#etqm_texto2").val() || "", texto3: $m.find("#etqm_texto3").val() || "" },
        simular,
    });

    let contagem = 0;
    const contar = async () => {
        const meu = ++contagem;
        $m.find("#etqm_resumo").text("Contando as etiquetas…");
        const c = await pdfEtiquetas("/etiquetas/gerar", corpo(true));
        if (meu !== contagem) return;
        if (!c.ok) {
            // A mensagem da API pode ter HTML (403 com o caminho da permissão): sai como texto
            $m.find("#etqm_resumo").empty().append($('<span class="text-danger"></span>').text(semHtml(c.mensagem) || "Confira os dados"));
            $m.find("#etqm_gerar").prop("disabled", true);
            return;
        }
        const d = c.dados;
        $m.find("#etqm_resumo").html(`<b>${qtd(d.total)}</b> etiqueta${d.total === 1 ? "" : "s"} de ${qtd(registros.length)} ${registros.length === 1 ? nomes.um : nomes.varios} · ${qtd(d.paginas)} página${d.paginas === 1 ? "" : "s"}${(d.avisos || []).length ? ` · <span class="text-warning">${d.avisos.map(escapar).join(" · ")}</span>` : ""}`);
        $m.find("#etqm_gerar").prop("disabled", d.total === 0);
    };
    let temporizador = null;
    const recontar = () => { clearTimeout(temporizador); temporizador = setTimeout(contar, 300); };

    const aplicarModelo = (id) => {
        modelo = modelos.find((x) => String(x.id) === String(id)) || inicial;
        const md = modelo.midia;
        $m.find("#etqm_modelo_info").text(`${modelo.gabarito_nome || "Mídia própria"} · etiqueta ${mm(md.etiqueta.largura)} × ${mm(md.etiqueta.altura)} mm${modelo.descricao ? ` · ${modelo.descricao}` : ""}`);
        $m.find("#etqm_extras_bloco").toggleClass("d-none", !usaExtras(modelo));
        posicao = 1;
        $m.find("#etqm_posicoes").html(htmlPosicoes(md, posicao));
        recontar();
    };
    const marcarPosicao = (p) => {
        const max = modelo.midia.colunas * modelo.midia.linhas;
        posicao = Math.min(Math.max(parseInt(p, 10) || 1, 1), max);
        $m.find("#etqm_posicoes").html(htmlPosicoes(modelo.midia, posicao));
        recontar();
    };

    $m.on("change", "#etqm_modelo", function () { aplicarModelo(this.value); });
    $m.on("click", ".ge-pos", function () { marcarPosicao($(this).data("pos")); });
    $m.on("change", "#ge_posicao", function () { marcarPosicao(this.value); });
    $m.on("input", "#etqm_texto1, #etqm_texto2, #etqm_texto3", recontar);
    $m.on("click", "#etqm_gerar", async function () {
        const $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Gerando…');
        const g = await pdfEtiquetas("/etiquetas/gerar", corpo(false));
        $b.prop("disabled", false).html('<i class="fas fa-file-pdf mr-1"></i>Gerar PDF');
        if (!g.ok) return avisarErroEtiquetas(g, "Não foi possível gerar as etiquetas");
        if (aoGerar) aoGerar(modelo);
        const midia = modelo.midia;
        $m.one("hidden.bs.modal", () => mostrarPdf({ blob: g.blob, titulo: `${titulo} · ${modelo.nome}`, avisos: g.avisos, total: g.total, paginas: g.paginas, midia }));
        $m.modal("hide");
    });
    aplicarModelo(inicial.id);
}
