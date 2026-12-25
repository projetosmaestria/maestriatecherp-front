import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { escapar, dataBr } from "../../helpers/acoes_registro.js";
import { abrirPacoteXml } from "../../helpers/pacote_xml.js";

/*
 * Faturamento > Exportação em lote (TForm_ExportarNFe do desktop). Lista os faturamentos, CT-e ou MDF-e da empresa com
 * os filtros do desktop; os marcados saem num .zip (XML guardado no banco, com o evento de cancelamento, ou o DANFE em
 * PDF da NF-e), vão por e-mail ao destinatário (um e-mail por documento) ou para a planilha. Exportar marca as notas
 * como exportadas. API: /exportacao_lote (opcoes, lista, exportar, email, planilha).
 */

const API = "/exportacao_lote";
const CHAVE_FILTROS = "exportacao_lote_filtros";
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; } };
const opcoesHtml = (mapa) => Object.entries(mapa).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join("");
const p2 = (n) => String(n).padStart(2, "0");
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const SITUACOES = { A: "Autorizada", C: "Cancelada", D: "Denegada", E: "Encerrado" };
// Séries de cada lista (modelo) e as transações do CT-e
const MODELOS = { notas: ["21", "22", "55", "59", "62", "65", "99"], cte: ["57"], mdfe: ["58"] };

/** Baixa um arquivo a partir do base64 (o .zip vem da API em JSON). */
function baixarBase64(base64, nome, tipo) {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    baixarBlob(new Blob([bytes], { type: tipo }), nome);
}
function baixarBlob(blob, nome) {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: nome });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const listaHtml = (itens) => `<ul class="resultado-lista text-left pl-3 mb-0">${itens.map((f) => `<li><b>${escapar(f.documento)}</b>: ${escapar(f.motivo)}</li>`).join("")}</ul>`;

$(async function () {
    const resposta = await consultarApi(`${API}/opcoes`);
    if (!resposta.ok) { avisarErroApi(resposta, "Exportação em lote"); return; }
    const o = resposta.dados;
    $("#filtro_documento").html(opcoesHtml(o.documentos));
    $("#filtro_empresa").html(o.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join(""));
    $("#filtro_movimento").html(opcoesHtml(o.movimentos));
    $("#filtro_origem").html(opcoesHtml(o.origens));

    const documento = () => $("#filtro_documento").val();
    $("#btnPacoteXml").on("click", () => abrirPacoteXml({ empresas: o.empresas, filial: $("#filtro_empresa").val() }));
    /** Transações e séries da empresa, conforme o documento (e o tipo, nos faturamentos). */
    function atualizarListas(manter = {}) {
        const empresa = Number($("#filtro_empresa").val()) || 0;
        const doc = documento();
        const tipos = doc === "cte" ? ["V", "H"] : doc === "mdfe" ? null : o.tipos_transacao[$("#filtro_movimento").val()] || [];
        const transacoes = o.transacoes.filter((t) => t.filial === empresa && (!tipos || tipos.includes(t.tipo)));
        const series = o.series.filter((s) => s.filial === empresa && MODELOS[doc].includes(s.modelo));
        $("#filtro_transacao").html(`<option value="">Todas</option>${transacoes.map((t) => `<option value="${t.codigo}">${String(t.codigo).padStart(3, "0")} - ${escapar(t.nome)}</option>`).join("")}`).val(manter.transacao || "");
        $("#filtro_serie").html(`<option value="">Todas</option>${series.map((s) => `<option value="${s.codigo}">${escapar(s.nome)} (${escapar(s.modelo)}${s.origem === "T" ? ", terceiro" : ""})</option>`).join("")}`).val(manter.serie || "");
        $(".so-notas").toggleClass("d-none", doc !== "notas");
        $(".so-notas-cte").toggleClass("d-none", doc === "mdfe");
        $("#formato_pdf").prop("disabled", doc !== "notas");
        if (doc !== "notas") $("#formato_xml").prop("checked", true);
    }

    const aplicar = (s) => {
        $("#filtro_documento").val(s.documento || "notas");
        $("#filtro_empresa").val(s.empresa || (o.empresas[0] && o.empresas[0].codigo) || "");
        $("#filtro_movimento").val(s.movimento || "saidas");
        $("#filtro_origem").val(s.origem || "todas");
        $("#filtro_emissao_de").val(s.emissao_de ?? hoje());
        $("#filtro_emissao_ate").val(s.emissao_ate ?? hoje());
        $("#filtro_saida_de").val(s.saida_de || "");
        $("#filtro_saida_ate").val(s.saida_ate || "");
        $("#filtro_vendedor").val(s.vendedor || "");
        $("#filtro_vendedor_texto").val(s.vendedor ? s.vendedor_texto || s.vendedor : "");
        $("#filtro_transportadora").val(s.transportadora || "");
        $("#filtro_transportadora_texto").val(s.transportadora ? s.transportadora_texto || s.transportadora : "");
        $("#filtro_expedicao").val(s.expedicao || "");
        $("#filtro_ordem").val(s.ordem || "");
        $("#filtro_autorizadas").prop("checked", s.autorizadas === undefined ? true : s.autorizadas === "S");
        $("#filtro_canceladas").prop("checked", s.canceladas === "S");
        $("#filtro_nao_exportadas").prop("checked", s.nao_exportadas === undefined ? true : s.nao_exportadas === "S");
        atualizarListas({ transacao: s.transacao, serie: s.serie });
    };
    aplicar(lerSalvo());

    const sn = (sel) => ($(sel).is(":checked") ? "S" : "N");
    const lerFiltros = () => ({
        documento: documento(), empresa: $("#filtro_empresa").val(), movimento: $("#filtro_movimento").val(), origem: $("#filtro_origem").val(),
        transacao: $("#filtro_transacao").val(), serie: $("#filtro_serie").val(), emissao_de: $("#filtro_emissao_de").val(), emissao_ate: $("#filtro_emissao_ate").val(),
        saida_de: $("#filtro_saida_de").val(), saida_ate: $("#filtro_saida_ate").val(), vendedor: $("#filtro_vendedor").val(), transportadora: $("#filtro_transportadora").val(),
        expedicao: $("#filtro_expedicao").val(), ordem: $("#filtro_ordem").val(), autorizadas: sn("#filtro_autorizadas"), canceladas: sn("#filtro_canceladas"),
        nao_exportadas: sn("#filtro_nao_exportadas"),
    });
    function problema(f) {
        if (!f.empresa) return "Escolha a empresa.";
        if (f.autorizadas === "N" && f.canceladas === "N") return "Marque autorizadas e/ou canceladas.";
        if (!f.emissao_de && !f.emissao_ate && !f.saida_de && !f.saida_ate) return "Informe o período de emissão ou de entrada/saída.";
        return "";
    }

    // ---------------------------------------------------------------- Grid e seleção
    const marcados = new Map();
    let linhas = [];
    let tabela = null;
    const id = (l) => String(l.id);
    const atualizarMarcados = () => {
        $("#qtd_marcados").text(marcados.size.toLocaleString("pt-BR"));
        $("#total_marcados").text(moeda([...marcados.values()].reduce((s, l) => s + l.total, 0)));
        if (!tabela) return;
        $("#marcar_todos").prop("checked", linhas.length > 0 && tabela.rows({ search: "applied" }).data().toArray().every((d) => marcados.has(d[0])));
    };
    $("#grid-lista").html(`
        <table id="datatable-exportacao" class="table grid-padrao">
            <thead><tr><th class="col-marcar"><input type="checkbox" id="marcar_todos" aria-label="Marcar todos os da lista"></th><th>Documento</th><th>Emissão</th><th>Destinatário</th><th>Situação</th><th class="text-right">Total</th><th>Exportado</th><th class="d-none">Busca</th></tr></thead>
            <tbody></tbody>
        </table>`);
    tabela = $("#datatable-exportacao").DataTable({
        responsive: true, autoWidth: false, ordering: false, pageLength: 50, lengthMenu: [[25, 50, 100, 500], [25, 50, 100, 500]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, className: "col-marcar", responsivePriority: 1, render: (v) => `<input type="checkbox" class="marcar-linha" value="${escapar(v)}" ${marcados.has(v) ? "checked" : ""} aria-label="Marcar">` },
            { targets: 1, responsivePriority: 2 }, { targets: 2, responsivePriority: 4 }, { targets: 3, responsivePriority: 3 }, { targets: 4, responsivePriority: 5 },
            { targets: 5, className: "text-right text-nowrap", responsivePriority: 6 }, { targets: 6, responsivePriority: 7 }, { targets: 7, visible: false },
        ],
        createdRow: (tr, dados) => { const l = linhas.find((x) => id(x) === dados[0]); if (l && l.cancelada) tr.classList.add("cancelada"); },
        drawCallback: () => atualizarMarcados(),
    });
    const desenharLinha = (l) => [
        id(l),
        `<div class="grid-titulo text-nowrap">${escapar(l.modelo_nome)} ${escapar(l.serie_nome || l.serie)}-${l.numero}</div><div class="grid-subtitulo text-truncate" style="max-width:min(22rem, 52vw)" title="${escapar(l.chave)}">${escapar(l.chave) || "sem chave"}</div>`,
        `<span class="text-nowrap">${escapar(dataBr(l.emissao))}</span>`,
        l.destinatario_nome ? `<div class="grid-titulo">${escapar(l.destinatario_nome)}</div><div class="grid-subtitulo">${l.email ? escapar(l.email) : '<span class="text-warning">sem e-mail fiscal</span>'}${l.transportadora_nome ? ` · Transp. ${escapar(l.transportadora_nome)}` : ""}</div>` : '<span class="text-muted">—</span>',
        `<span class="selo-situacao ${escapar(l.situacao)}">${escapar(l.cancelada ? "Cancelada" : SITUACOES[l.situacao] || l.situacao || "—")}</span>`,
        `<span class="grid-numero">${moeda(l.total)}</span>`,
        l.exportado ? '<i class="fas fa-check text-success" title="Já exportado"></i><span class="sr-only">Sim</span>' : '<span class="text-muted">Não</span>',
        `${l.numero} ${l.destinatario_nome} ${l.transportadora_nome || ""} ${l.chave}`,
    ];

    let ultimoPedido = 0;
    async function recarregar() {
        const f = lerFiltros();
        const p = problema(f);
        if (p) { toastr["warning"](p); return; }
        try {
            sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...f, vendedor_texto: $("#filtro_vendedor_texto").val(), transportadora_texto: $("#filtro_transportadora_texto").val() }));
        } catch (e) { /* armazenamento indisponível */ }
        const pedido = ++ultimoPedido;
        const r = await consultarApi(API, f);
        if (pedido !== ultimoPedido) return;
        marcados.clear();
        if (!r.ok) { linhas = []; tabela.clear().draw(); $("#resumo_filtros").html(""); avisarErroApi(r, "Exportação em lote"); return; }
        linhas = r.dados.data;
        tabela.clear().rows.add(linhas.map(desenharLinha)).draw();
        // A grid nasce vazia: com as linhas, recalcula quais colunas cabem (celular)
        tabela.columns.adjust().responsive.recalc();
        const t = r.dados.totais;
        $("#resumo_filtros").html(`${t.documentos.toLocaleString("pt-BR")} documento(s) · <b>${moeda(t.valor)}</b>${t.canceladas ? ` · ${t.canceladas} cancelado(s)` : ""}${t.sem_email ? ` · ${t.sem_email} sem e-mail` : ""}${r.dados.limitado ? ' · <span class="text-warning">só os primeiros 5.000: refine os filtros</span>' : ""}`);
    }
    recarregar();

    $("#datatable-exportacao").on("change", ".marcar-linha", function () {
        const l = linhas.find((x) => id(x) === this.value);
        if (this.checked && l) marcados.set(id(l), l); else marcados.delete(this.value);
        atualizarMarcados();
    });
    $("#datatable-exportacao").on("change", "#marcar_todos", function () {
        const visiveis = tabela.rows({ search: "applied" }).data().toArray().map((d) => d[0]);
        for (const v of visiveis) {
            const l = linhas.find((x) => id(x) === v);
            if (this.checked && l) marcados.set(v, l); else marcados.delete(v);
        }
        tabela.rows({ page: "current" }).invalidate().draw(false);
    });
    let temporizador = null;
    $("#filtro_texto").on("input", function () { clearTimeout(temporizador); temporizador = setTimeout(() => tabela.column(7).search(this.value).draw(), 250); });

    $("#filtros").on("change", ".filtro-recarrega", function () {
        if (["filtro_documento", "filtro_empresa", "filtro_movimento"].includes(this.id)) atualizarListas();
        recarregar();
    });
    $("#btnFiltroVendedor").on("click", () => buscarColaborador({
        titulo: "Vendedor", aoSelecionar: (r) => { $("#filtro_vendedor").val(r.codigo); $("#filtro_vendedor_texto").val(textoColaborador(r)); recarregar(); },
        temValor: () => Boolean($("#filtro_vendedor").val()), aoLimpar: () => { $("#filtro_vendedor, #filtro_vendedor_texto").val(""); recarregar(); },
    }));
    $("#btnFiltroTransportadora").on("click", () => buscarFornecedor({
        titulo: "Transportadora", params: {}, aoSelecionar: (r) => { $("#filtro_transportadora").val(r.codigo); $("#filtro_transportadora_texto").val(textoFornecedor(r)); recarregar(); },
        temValor: () => Boolean($("#filtro_transportadora").val()), aoLimpar: () => { $("#filtro_transportadora, #filtro_transportadora_texto").val(""); recarregar(); },
    }));
    $("#btnLimparFiltros").on("click", () => { aplicar({ documento: documento(), empresa: $("#filtro_empresa").val() }); $("#filtro_texto").val(""); tabela.column(7).search(""); recarregar(); });

    // ---------------------------------------------------------------- Ações
    const formato = () => $("input[name=formato]:checked").val();
    function conferirMarcados(limite) {
        if (!marcados.size) { toastr["warning"]("Marque ao menos um documento."); return false; }
        if (marcados.size > limite) { toastr["warning"](`Marque no máximo ${limite.toLocaleString("pt-BR")} documentos de cada vez.`); return false; }
        return true;
    }
    function mostrarResultado(titulo, partes, falhas = [], avisos = []) {
        return Swal.fire({
            icon: falhas.length ? "warning" : "success", title: titulo, width: 640,
            html: `<p>${partes.join("<br>")}</p>${avisos.length ? `<p class="mb-1 mt-2 text-left"><b>Avisos (${avisos.length})</b></p>${listaHtml(avisos)}` : ""}${falhas.length ? `<p class="mb-1 mt-2 text-left"><b>Não exportados (${falhas.length})</b></p>${listaHtml(falhas)}` : ""}`,
            confirmButtonColor: "#3d5170",
        });
    }

    $("#btnExportar").on("click", async () => {
        const fmt = formato();
        if (!conferirMarcados(fmt === "pdf" ? o.limites.pdf : o.limites.xml)) return;
        const doc = documento();
        const ok = await Swal.fire({
            icon: "question", title: "Exportar",
            html: `Exportar <b>${marcados.size}</b> documento(s) em ${fmt === "pdf" ? "PDF (DANFE)" : "XML"} num arquivo .zip?${doc === "notas" ? "<br><small>As notas exportadas ficam marcadas como exportadas.</small>" : ""}`,
            showCancelButton: true, confirmButtonText: "Exportar", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170",
        });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("POST", `${API}/exportar`, { documento: doc, ids: [...marcados.keys()], formato: fmt });
        if (!r.ok) { avisarErroApi(r, "Exportação em lote"); return; }
        baixarBase64(r.dados.zip, r.dados.nome, "application/zip");
        await mostrarResultado("Exportação concluída", [`${r.dados.exportados.length} documento(s) exportado(s) em ${r.dados.arquivos} arquivo(s).`, r.dados.marcadas.length ? `${r.dados.marcadas.length} nota(s) marcada(s) como exportada(s).` : ""].filter(Boolean), r.dados.falhas, r.dados.avisos);
        recarregar();
    });

    $("#btnEmail").on("click", async () => {
        if (!conferirMarcados(o.limites.email)) return;
        const fmt = formato();
        const semEmail = [...marcados.values()].filter((l) => !l.email).length;
        const ok = await Swal.fire({
            icon: "question", title: "Enviar por e-mail",
            html: `Enviar o ${fmt === "pdf" ? "DANFE" : "XML"} de <b>${marcados.size}</b> documento(s), um e-mail para o destinatário de cada um?${semEmail ? `<br><small class="text-warning">${semEmail} sem e-mail fiscal no cadastro não serão enviados.</small>` : ""}`,
            showCancelButton: true, confirmButtonText: "Enviar", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170",
        });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("POST", `${API}/email`, { documento: documento(), ids: [...marcados.keys()], formato: fmt });
        if (!r.ok) { avisarErroApi(r, "Enviar por e-mail"); return; }
        mostrarResultado("Envio por e-mail", [`${r.dados.enviados.length} e-mail(s) enviado(s).`], r.dados.falhas);
    });

    $(".btn-planilha").on("click", async function (e) {
        e.preventDefault();
        if (!conferirMarcados(1000)) return;
        const corpo = new FormData();
        corpo.append("documento", documento());
        corpo.append("ids", [...marcados.keys()].join(","));
        corpo.append("descricao", $("#resumo_filtros").text());
        const formatoPlanilha = $(this).data("formato");
        const r = await fetch(`${window.base_url || ""}/general/batch_export/planilha/${formatoPlanilha}`, { method: "POST", body: corpo, headers: { "X-Requested-With": "XMLHttpRequest" } });
        if (!r.ok) { Swal.fire({ icon: "warning", title: "Planilha", text: (await r.text()) || "Não foi possível gerar a planilha." }); return; }
        const nome = /filename="?([^";]+)/.exec(r.headers.get("Content-Disposition") || "");
        baixarBlob(await r.blob(), nome ? nome[1] : `exportacao.${formatoPlanilha}`);
    });
});
