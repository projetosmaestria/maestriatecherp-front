import { avisarErroApi } from "./api/requisicao.js";

/*
 * Etiquetas do Maestria ERP (api/docs/etiquetas/02_fase1_api.md): PDF gerado na API (/etiquetas/gerar, /previa,
 * /calibracao), aberto num modal com "Imprimir", "Baixar" e o aviso de imprimir em tamanho real (100%).
 *
 *   abrirGeracaoEtiquetas({ origem: "PEDIDO"|"FATURAMENTO"|"CAIXA"|"ORDEM_SERVICO"|"RECEBIMENTO"|"ENTRADA"|"APONTAMENTO"|
 *     "ORDEM_PRODUCAO", ids: [..], titulo, modeloId? })
 *     escolha do modelo (o padrão já marcado), documentos com cópias/volumes/itens/caixas, textos F0–F2,
 *     posição inicial na folha, contagem antes de gerar e o PDF.
 *   pdfEtiquetas(rota, corpo) → { ok, blob, total, paginas, avisos } | { ok: false, status, dados, mensagem }
 *   mostrarPdf({ blob, titulo, avisos, total, paginas, midia })
 *   htmlPosicoes(midia, posicao) — "Começar na etiqueta" (folha já usada em parte), usado também pela tela de Endereços
 *   etiquetasAoFaturar(notaId) → abre o PDF quando a empresa da nota tem "Imprimir etiquetas ao faturar" (Promise<boolean>)
 * Permissões conferidas pela API: pedido e caixa 322.01 ou 017.27; faturamento 112.01 ou 033.11; endereço 1039.05
 * (tela de Endereços, purchase/addressing/utils/etiquetas.js); ordem de serviço 017.27; recebimento 151.01; produção
 * (entrada, apontamento e ordem) 400.08; modelos 085.
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mm = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const ORIGENS = { PEDIDO: "pedidos", FATURAMENTO: "faturamentos", CAIXA: "caixas da separação", ENDERECO: "endereços do estoque", CLIENTE: "clientes (mala direta)", PRODUTO: "produtos (mala direta)", GRADE: "grades (mala direta)", SERIE_LOTE: "séries/lotes (mala direta)", VEICULO: "veículos (mala direta)" };
// Origens novas: nomes no plural e no singular
Object.assign(ORIGENS, { ORDEM_SERVICO: "ordens de serviço", RECEBIMENTO: "recebimentos (títulos)", ENTRADA: "entradas da operação", APONTAMENTO: "apontamentos da operação", ORDEM_PRODUCAO: "ordens de produção" });
const NOME_DOC = { PEDIDO: "pedido", FATURAMENTO: "nota", CAIXA: "pedido", ENDERECO: "endereço", CLIENTE: "cliente", PRODUTO: "produto", GRADE: "grade", SERIE_LOTE: "série/lote", VEICULO: "veículo", ORDEM_SERVICO: "ordem de serviço", RECEBIMENTO: "título", ENTRADA: "entrada", APONTAMENTO: "apontamento", ORDEM_PRODUCAO: "ordem de produção" };
// Plural do registro e gênero das mensagens ("Nenhuma nota encontrada")
const PLURAL_DOC = { FATURAMENTO: "notas", ENDERECO: "endereços", ORDEM_SERVICO: "ordens de serviço", RECEBIMENTO: "títulos", ENTRADA: "entradas", APONTAMENTO: "apontamentos", ORDEM_PRODUCAO: "ordens de produção" };
const FEMININO = ["FATURAMENTO", "GRADE", "SERIE_LOTE", "ORDEM_SERVICO", "ENTRADA", "ORDEM_PRODUCAO"];
const pluralDoc = (origem) => PLURAL_DOC[origem] || `${NOME_DOC[origem]}s`;

function cabecalhos() {
    // `headers` (api_config.js) tem o token do usuário num getter: copiar a cada chamada
    const h = {};
    Object.keys(headers).forEach((k) => (h[k] = headers[k]));
    h.Accept = "application/pdf, application/json";
    return h;
}

async function jsonDaApi(metodo, rota) {
    try {
        const r = await fetch(api_url + rota, { method: metodo, headers: cabecalhos() });
        const dados = await r.json().catch(() => null);
        return { ok: r.ok, status: r.status, dados, mensagem: (dados && (dados.message || dados.erro)) || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "" };
    }
}

/** POST que devolve PDF (ou JSON de erro, ou JSON da simulação). */
export async function pdfEtiquetas(rota, corpo) {
    try {
        const r = await fetch(api_url + rota, { method: "POST", headers: cabecalhos(), body: JSON.stringify(corpo || {}) });
        const tipo = r.headers.get("content-type") || "";
        if (r.ok && tipo.includes("application/pdf")) {
            let avisos = [];
            try { avisos = JSON.parse(decodeURIComponent(r.headers.get("x-etiquetas-avisos") || "%5B%5D")); } catch (e) { avisos = []; }
            return {
                ok: true, blob: await r.blob(), avisos,
                total: Number(r.headers.get("x-etiquetas-total")) || 0, paginas: Number(r.headers.get("x-etiquetas-paginas")) || 0,
            };
        }
        const dados = await r.json().catch(() => null);
        return { ok: r.ok, status: r.status, dados, mensagem: (dados && (dados.message || dados.erro)) || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "" };
    }
}

/** 422 da API em texto (lista dos problemas quando houver). */
export function avisarErroEtiquetas(r, titulo) {
    if (r.status === 422 && r.dados) {
        const itens = Array.isArray(r.dados.problemas) && r.dados.problemas.length ? r.dados.problemas : [r.mensagem];
        return Swal.fire({
            icon: "warning", title: titulo,
            html: itens.length > 1 ? `<ul class="text-left mb-0">${itens.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` : `<p class="mb-0">${escapar(itens[0])}</p>`,
            confirmButtonColor: "#1e1d3f",
        });
    }
    return avisarErroApi(r, titulo);
}

/** Modal com o PDF, os avisos da geração e o lembrete de imprimir em tamanho real. */
export function mostrarPdf({ blob, titulo = "Etiquetas", avisos = [], total = 0, paginas = 0, midia = null, aoFechar = null }) {
    const url = URL.createObjectURL(blob);
    const celular = window.matchMedia("(max-width: 767.98px)").matches;
    const papel = midia && midia.papel ? `${mm(midia.papel.largura)} × ${mm(midia.papel.altura)} mm` : "";
    const resumo = total ? `${total.toLocaleString("pt-BR")} etiqueta${total === 1 ? "" : "s"}${paginas ? ` · ${paginas.toLocaleString("pt-BR")} página${paginas === 1 ? "" : "s"}` : ""}` : "";
    $("#modal-pdf-etiquetas").remove();
    $("body").append(`
        <div class="modal fade" id="modal-pdf-etiquetas" tabindex="-1" role="dialog" aria-labelledby="titulo_pdf_etiquetas" aria-hidden="true">
            <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_pdf_etiquetas">${escapar(titulo)}</h5><div class="grid-subtitulo">${escapar(resumo)}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <div class="alert alert-info py-2 small mb-2" role="note">
                            <i class="fas fa-print mr-1"></i><b>Ao imprimir</b>, escolha <b>Tamanho real</b> (ou <b>Escala 100%</b>), margens <b>Nenhuma</b>
                            e o papel do tamanho da página${papel ? ` (<b>${papel}</b>)` : ""}. Nunca "Ajustar à página": a etiqueta sai fora de medida.
                        </div>
                        ${avisos.length ? `<div class="alert alert-warning py-2 small mb-2"><b>Avisos:</b><ul class="mb-0 pl-3">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul></div>` : ""}
                        ${celular
                            ? `<p class="mb-2">No celular, o PDF abre no visualizador do aparelho.</p><a class="btn btn-primary btn-block" href="${url}" target="_blank" rel="noopener"><i class="fas fa-file-pdf mr-1"></i>Abrir o PDF</a>`
                            : `<iframe title="${escapar(titulo)}" src="${url}" style="width:100%;height:70vh;border:1px solid #dee2e6;border-radius:8px"></iframe>`}
                    </div>
                    <div class="modal-footer flex-wrap">
                        <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Fechar</button>
                        <a class="btn btn-outline-secondary" href="${url}" download="etiquetas.pdf"><i class="fas fa-download mr-1"></i>Baixar</a>
                        <a class="btn btn-outline-secondary d-none d-md-inline-block" href="${url}" target="_blank" rel="noopener"><i class="fas fa-external-link-alt mr-1"></i>Abrir em nova aba</a>
                        ${celular ? "" : '<button type="button" class="btn btn-primary" id="btn_imprimir_pdf_etiquetas"><i class="fas fa-print mr-1"></i>Imprimir</button>'}
                    </div>
                </div>
            </div>
        </div>`);
    const $m = $("#modal-pdf-etiquetas");
    $m.on("click", "#btn_imprimir_pdf_etiquetas", () => {
        const quadro = $m.find("iframe")[0];
        try { quadro.contentWindow.focus(); quadro.contentWindow.print(); } catch (e) { window.open(url, "_blank"); }
    });
    $m.on("hidden.bs.modal", () => {
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        $m.remove();
        if (aoFechar) aoFechar();
    });
    $m.modal("show");
}

/* ------------------------------------------------------------------ geração */

const usaExtras = (modelo) => ((modelo && modelo.layout && modelo.layout.elementos) || []).some((e) => /\{extra\.texto[123]\}/.test(`${e.texto || ""}${e.valor || ""}${e.prefixo || ""}${e.sufixo || ""}`) || String(e.chave || "").startsWith("extra."));
const porItem = (modelo) => modelo && ["ITEM", "QUANTIDADE"].includes(modelo.unidade);
const dataHora = (d) => (d ? String(d).slice(0, 16).replace(/^(\d{4})-(\d{2})-(\d{2})/, "$3/$2/$1") : "");

function htmlModal(titulo, subtitulo) {
    return `
        <div class="modal fade" id="modal-gerar-etiquetas" tabindex="-1" role="dialog" aria-labelledby="titulo_gerar_etiquetas" aria-hidden="true">
            <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_gerar_etiquetas">${escapar(titulo)}</h5><div class="grid-subtitulo">${escapar(subtitulo)}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>
                    </div>
                    <div class="modal-footer flex-wrap justify-content-between">
                        <div class="small text-muted mr-auto" id="ge_resumo" aria-live="polite"></div>
                        <div>
                            <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                            <button type="button" class="btn btn-primary" id="ge_gerar" disabled><i class="fas fa-file-pdf mr-1"></i>Gerar PDF</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
}

function htmlDocumento(d, origem, emissoes) {
    const ultima = emissoes.find((x) => Number(x.registro_id) === Number(d.id));
    const selos = [
        d.cancelada ? '<span class="badge badge-danger">Cancelada</span>' : "",
        origem === "FATURAMENTO" && !d.cancelada && !d.tem_chave ? '<span class="badge badge-warning">Sem chave de acesso</span>' : "",
        ultima ? `<span class="badge badge-light border" title="Última emissão: ${escapar(ultima.modelo_nome)} (${ultima.quantidade} etiqueta(s))">Impressa em ${escapar(dataHora(ultima.data_hora))}${ultima.usuario ? ` por ${escapar(ultima.usuario)}` : ""}</span>` : "",
    ].join(" ");
    const itens = (d.itens || []).map((i) => `
        <tr data-seq="${escapar(i.seq)}">
            <td style="width:2rem"><input type="checkbox" class="ge-item" checked aria-label="Imprimir o item ${escapar(i.seq)}"></td>
            <td><div class="grid-titulo">${escapar(i.descricao)}</div><div class="grid-subtitulo">Cód. ${escapar(i.codigo)} · ${escapar(i.quantidade_texto)} ${escapar(i.unidade)}${i.separada ? ` · separada ${escapar(i.separada)}` : ""}</div></td>
            <td style="width:6.5rem" class="ge-so-item"><input type="number" class="form-control form-control-sm ge-item-copias" min="0" max="999" value="1" aria-label="Cópias do item"></td>
        </tr>`).join("");
    const caixas = (d.caixas || []).map((c) => `
        <label class="d-flex align-items-center border rounded px-2 py-1 mb-1 ${/^s/i.test(String(c.faturada)) ? "text-muted" : ""}" style="gap:.5rem">
            <input type="checkbox" class="ge-caixa" value="${escapar(c.id)}" ${/^s/i.test(String(c.faturada)) ? "" : "checked"}>
            <span><b>Caixa ${escapar(c.numero)}</b> · ${escapar(c.codigo_barras)}${c.peso ? ` · ${escapar(c.peso)} kg` : ""}${/^s/i.test(String(c.faturada)) ? " · já faturada" : ""}</span>
        </label>`).join("");
    return `
        <div class="border rounded p-2 mb-2 ge-doc" data-id="${escapar(d.id)}" data-rotulo="${escapar(d.rotulo)}" data-volumes="${Number(d.volumes) || 0}">
            <div class="d-flex flex-wrap justify-content-between align-items-start" style="gap:.5rem">
                <div style="min-width:0">
                    <div class="grid-titulo">${escapar(d.rotulo)}</div>
                    <div class="grid-subtitulo">${escapar(d.cliente)}${d.cidade_uf ? ` · ${escapar(d.cidade_uf)}` : ""}</div>
                    <div class="mt-1">${selos}</div>
                </div>
                <div class="d-flex flex-wrap" style="gap:.5rem">
                    <div class="ge-campo-volumes" style="width:9rem">
                        <label class="small mb-0" for="ge_vol_${escapar(d.id)}">Etiquetas (volumes)</label>
                        <input type="number" class="form-control form-control-sm ge-volumes" id="ge_vol_${escapar(d.id)}" min="0" max="999" placeholder="${Number(d.volumes) || ""}" value="">
                        <div class="ajuda ge-ajuda-volumes">${Number(d.volumes) ? `${mm(d.volumes)} no ${NOME_DOC[origem]}` : `Sem volumes no ${NOME_DOC[origem]}: informe`}</div>
                    </div>
                    <div class="ge-campo-copias" style="width:6.5rem">
                        <label class="small mb-0" for="ge_cop_${escapar(d.id)}">Cópias</label>
                        <input type="number" class="form-control form-control-sm ge-copias" id="ge_cop_${escapar(d.id)}" min="0" max="999" value="1">
                    </div>
                </div>
            </div>
            ${itens ? `<div class="ge-itens mt-2"><table class="table table-sm grid-padrao mb-0"><thead><tr><th><input type="checkbox" class="ge-itens-todos" checked aria-label="Marcar todos os itens"></th><th>Item</th><th class="ge-so-item">Cópias</th></tr></thead><tbody>${itens}</tbody></table></div>` : ""}
            ${caixas ? `<div class="ge-caixas mt-2">${caixas}</div>` : ""}
        </div>`;
}

/** Escolha da etiqueta inicial na folha (botões .ge-pos e o campo #ge_posicao); "" no rolo de uma coluna. */
export function htmlPosicoes(midia, posicao) {
    const total = midia.colunas * midia.linhas;
    if (total <= 1) return "";
    const larg = Math.min(220, 220 * midia.papel.largura / Math.max(midia.papel.largura, midia.papel.altura));
    const escala = larg / midia.papel.largura;
    const celulas = Array.from({ length: total }, (_, i) => {
        const col = i % midia.colunas;
        const lin = Math.floor(i / midia.colunas);
        const x = (midia.margem.esquerda + col * (midia.etiqueta.largura + midia.espaco.horizontal)) * escala;
        const y = (midia.margem.superior + lin * (midia.etiqueta.altura + midia.espaco.vertical)) * escala;
        const usada = i + 1 < posicao;
        return `<button type="button" class="ge-pos" data-pos="${i + 1}" title="Começar na etiqueta ${i + 1}" aria-label="Começar na etiqueta ${i + 1}" aria-pressed="${i + 1 === posicao}"
            style="position:absolute;left:${x}px;top:${y}px;width:${midia.etiqueta.largura * escala}px;height:${midia.etiqueta.altura * escala}px;border:1px solid #8a9bb0;border-radius:2px;padding:0;font-size:9px;line-height:1;
            background:${i + 1 === posicao ? "#1e1d3f" : usada ? "#e9ecef" : "#fff"};color:${i + 1 === posicao ? "#fff" : "#6c757d"}">${usada ? "×" : i + 1}</button>`;
    }).join("");
    return `
        <div class="form-group mb-2">
            <label class="mb-1">Começar na etiqueta</label>
            <div class="d-flex flex-wrap align-items-start" style="gap:1rem">
                <div style="position:relative;width:${larg}px;height:${midia.papel.altura * escala}px;border:1px solid #adb5bd;background:#fafafa;border-radius:3px">${celulas}</div>
                <div class="ajuda" style="max-width:18rem">Folha já usada em parte? Clique na primeira etiqueta livre (as anteriores ficam em branco). Vale só para a primeira folha.<br>
                    <input type="number" class="form-control form-control-sm mt-1" id="ge_posicao" min="1" max="${total}" value="${posicao}" style="width:6rem" aria-label="Número da etiqueta inicial"></div>
            </div>
        </div>`;
}

/**
 * Modal de geração. ids: documentos (pedidos para PEDIDO e CAIXA; notas para FATURAMENTO). modeloId ou chaveSistema
 * (modelo pronto, ex.: DESPACHO_ITEM_100X50) escolhem o modelo inicial; sem eles, o padrão da empresa.
 */
export async function abrirGeracaoEtiquetas({ origem, ids, titulo = null, modeloId = null, chaveSistema = null }) {
    const lista = [...new Set((ids || []).map(String).filter(Boolean))];
    if (!lista.length) return toastr["info"]("Selecione ao menos um registro.");
    $("#modal-gerar-etiquetas").remove();
    $("body").append(htmlModal(titulo || `Etiquetas de ${ORIGENS[origem]}`, `${lista.length} ${lista.length === 1 ? NOME_DOC[origem] : pluralDoc(origem)}`));
    const $m = $("#modal-gerar-etiquetas");
    $m.on("hidden.bs.modal", () => $m.remove());
    $m.modal("show");

    const [rDocs, rModelos, rEmissoes] = await Promise.all([
        jsonDaApi("GET", `/etiquetas/documentos/${origem}?ids=${encodeURIComponent(lista.join(","))}${origem === "CAIXA" ? "&incluir_faturadas=S" : ""}`),
        jsonDaApi("GET", `/etiquetas/modelos?origem=${origem}&ativo=S&limit=-1`),
        jsonDaApi("GET", `/etiquetas/emissoes?origem=${origem}&registros=${encodeURIComponent(lista.join(","))}&limit=200`),
    ]);
    if (!rDocs.ok) {
        $m.modal("hide");
        return avisarErroEtiquetas(rDocs, "Não foi possível abrir as etiquetas");
    }
    const documentos = rDocs.dados.data || [];
    const faltam = rDocs.dados.faltam || [];
    const modelos = (rModelos.ok && rModelos.dados && rModelos.dados.data) || [];
    const emissoes = (rEmissoes.ok && rEmissoes.dados && rEmissoes.dados.data) || [];
    if (!documentos.length) {
        $m.modal("hide");
        return Swal.fire({ icon: "warning", title: "Nada a imprimir", text: `${FEMININO.includes(origem) ? `Nenhuma ${NOME_DOC[origem]} encontrada` : `Nenhum ${NOME_DOC[origem]} encontrado`} (ou de empresa não liberada para você).`, confirmButtonColor: "#1e1d3f" });
    }
    if (!modelos.length) {
        $m.modal("hide");
        return Swal.fire({ icon: "info", title: "Sem modelo de etiqueta", html: `Não há modelo ativo de etiquetas de ${ORIGENS[origem]}. Cadastre em <b>Parâmetros &gt; Configurações de etiquetas</b>.`, confirmButtonColor: "#1e1d3f" });
    }
    // Modelo inicial: o pedido, o padrão da empresa dos documentos, o padrão de todas ou o primeiro
    const filial = Number(documentos[0].filial) || 0;
    const inicial = modelos.find((x) => modeloId && String(x.id) === String(modeloId))
        || modelos.find((x) => chaveSistema && x.chave_sistema === chaveSistema)
        || modelos.find((x) => x.padrao === "S" && Number(x.filial) === filial)
        || modelos.find((x) => x.padrao === "S" && !x.filial)
        || modelos[0];

    $m.find(".modal-body").html(`
        ${faltam.length ? `<div class="alert alert-warning py-2 small">Não encontrados (ou de empresa não liberada para você): ${faltam.map(escapar).join(", ")}.</div>` : ""}
        <div class="form-row">
            <div class="form-group col-md-8 mb-2">
                <label for="ge_modelo" class="obrigatorio">Modelo de etiqueta</label>
                <select id="ge_modelo" class="form-control">
                    ${modelos.map((x) => `<option value="${x.id}" ${x.id === inicial.id ? "selected" : ""}>${escapar(x.nome)}${x.padrao === "S" ? " (padrão)" : ""}${x.filial ? ` · empresa ${x.filial}` : ""}</option>`).join("")}
                </select>
                <div class="ajuda" id="ge_modelo_info"></div>
            </div>
            <div class="form-group col-md-4 mb-2 d-flex align-items-end">
                <a class="btn btn-link px-0" href="${window.base_url || ""}/param/label_models" target="_blank" rel="noopener"><i class="fas fa-tags mr-1"></i>Configurações de etiquetas</a>
            </div>
        </div>
        <div id="ge_posicoes"></div>
        <h6 class="mt-2 mb-2">${pluralDoc(origem).replace(/^./, (l) => l.toUpperCase())}</h6>
        <div id="ge_documentos">${documentos.map((d) => htmlDocumento(d, origem, emissoes)).join("")}</div>
        <div class="secoes-recolhiveis mt-2" id="ge_extras_bloco">
            <div class="card mb-0">
                <div class="card-header">
                    <a data-toggle="collapse" href="#ge_extras" role="button" aria-expanded="false" aria-controls="ge_extras">
                        <span>Textos digitados na hora (F0 a F2) <small class="d-none d-md-inline">· saem nos campos de texto do modelo</small></span>
                        <i class="fas fa-angle-down"></i>
                    </a>
                </div>
                <div id="ge_extras" class="collapse"><div class="card-body pb-1">
                    <div class="form-row">
                        ${[1, 2, 3].map((n) => `<div class="form-group col-md-4"><label for="ge_texto${n}">Texto ${n}</label><input type="text" class="form-control" id="ge_texto${n}" maxlength="200" autocomplete="off"></div>`).join("")}
                    </div>
                    <div class="ajuda mb-2">Saem nas variáveis "Texto digitado 1, 2 e 3" do modelo (ex.: "Frágil", "Entregar até sexta").</div>
                </div></div>
            </div>
        </div>`);

    let modelo = null;
    let posicao = 1;
    const cacheModelos = {};
    const corpo = (simular) => {
        const registros = $m.find(".ge-doc").toArray().map((el) => {
            const $d = $(el);
            const r = { id: Number($d.data("id")) };
            const vol = parseInt($d.find(".ge-volumes").val(), 10);
            if (modelo.unidade === "VOLUME" && vol > 0) r.volumes = vol;
            if (modelo.unidade !== "VOLUME" || origem !== "CAIXA") r.copias = Math.max(parseInt($d.find(".ge-copias").val(), 10) || 0, 0);
            if (porItem(modelo) && $d.find(".ge-item").length) {
                r.itens = $d.find("tr[data-seq]").toArray().filter((tr) => $(tr).find(".ge-item").is(":checked"))
                    .map((tr) => ({ seq: Number($(tr).data("seq")), ...(modelo.unidade === "ITEM" ? { copias: Math.max(parseInt($(tr).find(".ge-item-copias").val(), 10) || 0, 0) } : {}) }));
            }
            if (origem === "CAIXA") r.caixas = $d.find(".ge-caixa:checked").toArray().map((c) => Number(c.value));
            return r;
        }).filter((r) => origem !== "CAIXA" || r.caixas.length); // pedido sem caixa marcada fica de fora
        return {
            modelo_id: modelo.id, registros, posicao_inicial: posicao, simular,
            extras: { texto1: $m.find("#ge_texto1").val() || "", texto2: $m.find("#ge_texto2").val() || "", texto3: $m.find("#ge_texto3").val() || "" },
            ...(origem === "CAIXA" ? { incluir_faturadas: true } : {}),
        };
    };

    let contagem = 0;
    const contar = async () => {
        const meu = ++contagem;
        $m.find("#ge_resumo").text("Contando as etiquetas…");
        const r = await pdfEtiquetas("/etiquetas/gerar", corpo(true));
        if (meu !== contagem) return;
        $m.find(".ge-volumes").removeClass("is-invalid");
        if (!r.ok) {
            const semVolume = (r.dados && r.dados.sem_volume) || [];
            $m.find(".ge-doc").filter((_, el) => semVolume.includes(String($(el).data("rotulo")))).find(".ge-volumes").addClass("is-invalid");
            $m.find("#ge_resumo").html(`<span class="text-danger">${escapar(r.mensagem || "Confira os dados")}</span>`);
            $m.find("#ge_gerar").prop("disabled", true);
            return;
        }
        const d = r.dados;
        $m.find("#ge_resumo").html(`<b>${d.total.toLocaleString("pt-BR")}</b> etiqueta${d.total === 1 ? "" : "s"} · ${d.paginas.toLocaleString("pt-BR")} página${d.paginas === 1 ? "" : "s"}${(d.avisos || []).length ? ` · <span class="text-warning">${d.avisos.map(escapar).join(" · ")}</span>` : ""}`);
        $m.find("#ge_gerar").prop("disabled", d.total === 0);
    };
    let temporizador = null;
    const recontar = () => { clearTimeout(temporizador); temporizador = setTimeout(contar, 300); };

    const aplicarModelo = async (id) => {
        $m.find("#ge_gerar").prop("disabled", true);
        if (!cacheModelos[id]) {
            const r = await jsonDaApi("GET", `/etiquetas/modelos/${id}`);
            if (!r.ok) return avisarErroEtiquetas(r, "Não foi possível ler o modelo");
            cacheModelos[id] = r.dados;
        }
        modelo = cacheModelos[id];
        const m = modelo.midia;
        $m.find("#ge_modelo_info").text(`${modelo.gabarito_nome} · etiqueta ${mm(m.etiqueta.largura)} × ${mm(m.etiqueta.altura)} mm · ${{ DOCUMENTO: "uma por documento", VOLUME: "uma por volume", ITEM: "uma por item", QUANTIDADE: "uma por unidade do item" }[modelo.unidade]}`);
        const volume = modelo.unidade === "VOLUME";
        $m.find(".ge-campo-volumes").toggleClass("d-none", !volume || origem === "CAIXA");
        $m.find(".ge-campo-copias").toggleClass("d-none", origem === "CAIXA");
        $m.find(".ge-itens").toggleClass("d-none", !porItem(modelo));
        $m.find(".ge-so-item").toggleClass("d-none", modelo.unidade !== "ITEM");
        $m.find("#ge_extras_bloco").toggleClass("d-none", !usaExtras(modelo));
        posicao = 1;
        $m.find("#ge_posicoes").html(htmlPosicoes(m, posicao));
        recontar();
    };

    $m.on("change", "#ge_modelo", function () { aplicarModelo(this.value); });
    $m.on("input change", ".ge-volumes, .ge-copias, .ge-item, .ge-item-copias, .ge-caixa, #ge_texto1, #ge_texto2, #ge_texto3", recontar);
    $m.on("change", ".ge-itens-todos", function () { $(this).closest(".ge-doc").find(".ge-item").prop("checked", this.checked); recontar(); });
    $m.on("click", ".ge-pos", function () { posicao = Number($(this).data("pos")); $m.find("#ge_posicoes").html(htmlPosicoes(modelo.midia, posicao)); recontar(); });
    $m.on("change", "#ge_posicao", function () {
        const max = modelo.midia.colunas * modelo.midia.linhas;
        posicao = Math.min(Math.max(parseInt(this.value, 10) || 1, 1), max);
        $m.find("#ge_posicoes").html(htmlPosicoes(modelo.midia, posicao));
        recontar();
    });
    $m.on("click", "#ge_gerar", async function () {
        const $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Gerando…');
        const r = await pdfEtiquetas("/etiquetas/gerar", corpo(false));
        $b.prop("disabled", false).html('<i class="fas fa-file-pdf mr-1"></i>Gerar PDF');
        if (!r.ok) return avisarErroEtiquetas(r, "Não foi possível gerar as etiquetas");
        const midia = modelo.midia;
        $m.one("hidden.bs.modal", () => mostrarPdf({ blob: r.blob, titulo: `Etiquetas · ${modelo.nome}`, avisos: r.avisos, total: r.total, paginas: r.paginas, midia }));
        $m.modal("hide");
    });
    await aplicarModelo(inicial.id);
}

/* ------------------------------------------------------------------ ao faturar */

/**
 * Depois de faturar (NF-e transmitida): com "Imprimir etiquetas ao faturar" ligado na empresa da nota
 * (Empresas > Parâmetros da empresa > Etiquetas), gera as etiquetas com o modelo do parâmetro e abre o PDF.
 * Devolve true quando abriu o PDF (aoFechar é chamado quando o usuário fechar o modal).
 */
export async function etiquetasAoFaturar(notaId, { aoFechar = null } = {}) {
    const resumo = await jsonDaApi("GET", `/faturamentos/${encodeURIComponent(notaId)}/resumo`);
    if (!resumo.ok || !resumo.dados || resumo.dados.tipo === "E") return false;
    const param = await jsonDaApi("GET", `/etiquetas/parametros/faturar?filial=${encodeURIComponent(resumo.dados.filial)}`);
    if (!param.ok || !param.dados || param.dados.imprimir !== "S") return false;
    if (!param.dados.modelo) {
        toastr["warning"]("Imprimir etiquetas ao faturar está ligado, mas não há modelo de etiquetas de faturamento ativo.");
        return false;
    }
    const r = await pdfEtiquetas("/etiquetas/gerar", { modelo_id: param.dados.modelo.id, registros: [{ id: Number(notaId) }] });
    if (!r.ok) {
        // Nota sem volumes: abre a tela de geração para informar a quantidade
        if (r.status === 422 && r.dados && r.dados.sem_volume) {
            abrirGeracaoEtiquetas({ origem: "FATURAMENTO", ids: [notaId], modeloId: param.dados.modelo.id, titulo: "Etiquetas da nota faturada" });
            $(document).one("hidden.bs.modal", "#modal-gerar-etiquetas", () => aoFechar && aoFechar());
            return true;
        }
        avisarErroEtiquetas(r, "As etiquetas da nota não foram geradas");
        return false;
    }
    const modelo = await jsonDaApi("GET", `/etiquetas/modelos/${param.dados.modelo.id}`);
    mostrarPdf({ blob: r.blob, titulo: `Etiquetas da nota · ${param.dados.modelo.nome}`, avisos: r.avisos, total: r.total, paginas: r.paginas, midia: modelo.ok ? modelo.dados.midia : null, aoFechar });
    return true;
}
