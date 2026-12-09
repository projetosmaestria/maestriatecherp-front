import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { botaoMaisAcoes, itensMenu as montarItens, janela, consultar, falhou, tabela, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, moeda, dataBr, dataHora, seloOcorrencia, avisarErro, plural } from "./comum.js";

/*
 * Retornos de cobrança: a grid dos retornos importados (GET /cobranca_remessas/retornos, 145.01), a janela com as
 * ocorrências de um retorno (GET /cobranca_bancaria/retorno/:id) e a importação do arquivo (POST
 * /cobranca_bancaria/retorno { conteudo, nome, tipo? }). O arquivo é lido no navegador como texto latin1; 409 = já
 * importado (oferece ver as ocorrências); 422 com escolher_tipo = mais de um tipo de recebimento usa o mesmo banco e
 * beneficiário (a tela pergunta o tipo e reenvia).
 */

const TIPOS_OCORRENCIA = {
    ENTRADA: "Entrada confirmada", REJEICAO: "Entrada rejeitada", LIQUIDACAO: "Pagamento", BAIXA: "Baixa no banco", ALTERACAO: "Alteração",
    PROTESTO: "Protesto", TARIFA: "Tarifa", AVISO: "Aviso",
};

const retornos = new Map();
const temHistorico = () => String($(".tela").data("historico")) === "1";

function seloResultado(r) {
    const partes = [[r.baixados, "baixado", "baixados", "success"], [r.rejeitados, "rejeitado", "rejeitados", "danger"], [r.ignorados, "sem efeito ou com erro", "sem efeito ou com erro", "light border"]]
        .filter(([n]) => Number(n) > 0);
    if (!partes.length) return '<span class="grid-subtitulo">confirmações de entrada</span>';
    return `<div class="cr-selos">${partes.map(([n, um, varios, cor]) => `<span class="badge badge-${cor}">${plural(n, um, varios)}</span>`).join("")}</div>`;
}

function itensMenu(r) {
    const consultas = [["ocorrencias", "fa-list", "Ver ocorrências", { permissao: "retorno" }], ["remessas", "fa-file-export", "Remessas deste tipo de recebimento", { permissao: "consultar" }]];
    if (temHistorico()) consultas.push(["historico", "fa-history", "Histórico de alterações", { permissao: "historico" }]);
    return montarItens([["Consultar", consultas]], { atributo: "acao-retorno", codigo: r.id });
}

/** Grid dos retornos. getParams() devolve os filtros; aoCarregar(total, resposta). Devolve { tabela, ordenacao }. */
export function criarGradeRetornos({ getParams, aoCarregar }) {
    $("#datatable-list-retornos").html(`
        <table id="datatable-retornos" class="table grid-padrao">
            <thead><tr><th></th><th>Importado em</th><th>Arquivo</th><th>Tipo de recebimento</th><th class="text-right">Ocorrências</th><th>Resultado</th><th class="text-right">Valor pago</th><th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = { 1: "importado_em", 2: "nsa", 3: "tipo_nome", 4: "ocorrencias", 6: "valor_pago" };
    let ultima = null;
    const tabelaDt = $("#datatable-retornos").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        deferLoading: 0,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 5 },
            { targets: 1, responsivePriority: 3, className: "text-nowrap" },
            { targets: 2, responsivePriority: 1 },
            { targets: 3, responsivePriority: 6 },
            { targets: 4, responsivePriority: 7, className: "text-right" },
            { targets: 5, orderable: false, responsivePriority: 4 },
            { targets: 6, responsivePriority: 8, className: "text-right text-nowrap" },
            { targets: 7, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: async (dt, callback) => {
            const ordem = dt.order && dt.order[0] ? dt.order[0] : { column: 1, dir: "desc" };
            const p = { ...getParams(), offset: dt.start, limit: dt.length, ordem: ordenacao[ordem.column] || "importado_em", direcao: ordem.dir };
            const r = await api_requisicao("GET", `/cobranca_remessas/retornos?${new URLSearchParams(p)}`);
            ultima = r.dados;
            if (!r.ok || !r.dados || !Array.isArray(r.dados.data)) {
                callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                if (r.status === 403) $("#datatable-list-retornos .dataTables_empty").html(r.mensagem);
                else toastr["error"]("Não foi possível carregar os retornos. Tente novamente.");
                return;
            }
            const total = Number(r.dados.total) || 0;
            r.dados.data.forEach((x) => retornos.set(String(x.id), x));
            callback({
                draw: dt.draw, recordsTotal: total, recordsFiltered: total,
                data: r.dados.data.map((x) => [
                    x.id,
                    `<div class="grid-numero text-nowrap">${dataHora(x.importado_em)}</div><div class="grid-subtitulo">${escapar(x.importado_por_nome || "")}</div>`,
                    `<div class="grid-titulo">${escapar(x.nome_arquivo || `Retorno ${x.id}`)}</div><div class="grid-subtitulo">nº ${escapar(x.nsa)}${x.data_geracao ? ` · gerado pelo banco em ${dataBr(x.data_geracao)}` : ""}</div>`,
                    `<div>${escapar(x.tipo_nome || "")}</div><div class="grid-subtitulo">${escapar(x.banco_nome || "")}</div>`,
                    `<span class="grid-numero">${escapar(x.ocorrencias)}</span>`,
                    seloResultado(x),
                    `<span class="grid-numero">${Number(x.valor_pago) ? moeda(x.valor_pago) : "—"}</span>`,
                    `<div class="btn-group"><button type="button" class="btn btn-sm btn-light border" data-acao-retorno="ocorrencias" data-codigo="${escapar(x.id)}">Ver ocorrências</button>${botaoMaisAcoes(itensMenu(x))}</div>`,
                ]),
            });
        },
    });
    if (aoCarregar) tabelaDt.on("draw", () => aoCarregar(tabelaDt.page.info().recordsDisplay, ultima));
    // Duplo clique ou Enter na linha: ocorrências do retorno
    $("#datatable-list-retornos").on("dblclick", "#datatable-retornos tbody tr", function (e) {
        if ($(e.target).closest("td:first-child, .btn-group, a").length) return;
        const id = tabelaDt.row(this).data() && tabelaDt.row(this).data()[0];
        if (id) janelaOcorrencias(id);
    });
    return { tabela: tabelaDt, ordenacao };
}

/** Janela com as ocorrências de um retorno: título, nosso número, ocorrência, motivos, valor pago e o que aconteceu. */
export async function janelaOcorrencias(id) {
    // Chamada de dentro de outra janela (ex.: o resultado da importação): fecha a atual antes de abrir esta
    const $aberta = $("#modal-acao-registro.show");
    if ($aberta.length) {
        $aberta.one("hidden.bs.modal", () => setTimeout(() => janelaOcorrencias(id)));
        $aberta.modal("hide");
        return;
    }
    const x = retornos.get(String(id)) || {};
    const $m = janela("Ocorrências do retorno", escapar(`${x.nome_arquivo || `Retorno ${id}`}${x.tipo_nome ? ` · ${x.tipo_nome}` : ""}`), "modal-xl");
    let d;
    try { d = await consultar(`/cobranca_bancaria/retorno/${encodeURIComponent(id)}`); } catch (e) { return falhou($m, e); }
    const resumo = Object.entries(d.resumo || {}).map(([oc, n]) => `<span class="badge badge-light border mr-1 mb-1">${escapar(oc)}: ${escapar(n)}</span>`).join("");
    const itens = Array.isArray(d.itens) ? d.itens : [];
    $m.find(".modal-body").html(`
        <div class="pd-indicadores mb-3">
            <div class="pd-indicador"><small>Ocorrências</small><strong>${escapar(d.ocorrencias)}</strong></div>
            <div class="pd-indicador"><small>Títulos baixados</small><strong>${escapar(d.baixados)}</strong><small>${moeda(d.valor_pago)}</small></div>
            <div class="pd-indicador${Number(d.rejeitados) ? " alerta" : ""}"><small>Rejeitados</small><strong>${escapar(d.rejeitados)}</strong></div>
            <div class="pd-indicador"><small>Sem efeito ou erro</small><strong>${escapar(d.ignorados)}</strong></div>
        </div>
        <p class="small mb-2">Arquivo nº ${escapar(d.nsa)}${d.data_geracao ? ` · gerado pelo banco em ${dataBr(d.data_geracao)}` : ""} · importado em ${dataHora(d.importado_em)}</p>
        ${resumo ? `<div class="mb-3">${resumo}</div>` : ""}
        ${tabela([["Título"], ["Nosso número"], ["Ocorrência do banco"], ["Data"], ["Valor pago", 1], ["O que aconteceu"]], itens.map((i) => `
            <tr><td class="text-nowrap">${i.titulo ? `<a ${linkPermitido(`${base()}/financial/receipts/view/${encodeURIComponent(i.titulo)}`, "abrir-titulo")} target="_blank" rel="noopener">Título ${escapar(i.titulo)}</a>` : '<span class="grid-subtitulo">não encontrado</span>'}<div class="grid-subtitulo">${escapar(i.documento || "")}</div></td>
                <td class="grid-numero text-nowrap">${escapar(i.nosso_numero || "")}</td>
                <td><strong>${escapar(i.ocorrencia || "")}</strong> ${escapar(i.descricao || TIPOS_OCORRENCIA[i.tipo] || i.tipo || "")}${i.motivos ? `<div class="grid-subtitulo">motivos: ${escapar(i.motivos)}</div>` : ""}</td>
                <td class="text-nowrap">${dataBr(i.data)}${i.data_credito ? `<div class="grid-subtitulo">crédito ${dataBr(i.data_credito)}</div>` : ""}</td>
                <td class="text-right grid-numero text-nowrap">${Number(i.valor_pago) ? moeda(i.valor_pago) : ""}${Number(i.juros) ? `<div class="grid-subtitulo">juros ${moeda(i.juros)}</div>` : ""}${Number(i.desconto) ? `<div class="grid-subtitulo">desconto ${moeda(i.desconto)}</div>` : ""}${Number(i.tarifa) ? `<div class="grid-subtitulo">tarifa ${moeda(i.tarifa)}</div>` : ""}</td>
                <td>${seloOcorrencia(i.situacao)}<div class="small ${i.situacao === "ERRO" ? "text-danger" : "text-muted"}">${escapar(i.mensagem || "")}</div></td></tr>`), "O retorno não tem ocorrências novas (todas já tinham vindo em outro arquivo).")}
        <p class="ajuda small text-muted mt-3 mb-0">"Com erro": o Maestria ERP não conseguiu aplicar a ocorrência (ex.: título já baixado de outro jeito); confira o título e, se preciso, faça a baixa manual em Recebimentos.</p>`);
}

function janelaHistorico(id) {
    const x = retornos.get(String(id)) || {};
    const $m = janela("Histórico de alterações", escapar(x.nome_arquivo || `Retorno ${id}`), "modal-lg");
    $m.find(".modal-body").html(`
        <div id="historico_retorno" class="collapse">
            <p class="historico-status text-muted mb-0">Carregando...</p>
            <ul class="historico-lista"></ul>
            <div class="text-center"><button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button></div>
        </div>`);
    iniciarHistorico({ tabela: "cobranca_retorno", registroId: id, secao: "#historico_retorno" });
    $m.find("#historico_retorno").collapse("show");
}

/** Liga as ações ([data-acao-retorno]); verRemessas(tipo) troca para "Remessas" filtradas pelo tipo. */
export function ligarAcoesRetorno({ verRemessas }) {
    $(document).on("click", "[data-acao-retorno]", function (e) {
        e.preventDefault();
        const id = $(this).data("codigo");
        const acao = $(this).data("acao-retorno");
        if (acao === "ocorrencias") janelaOcorrencias(id);
        else if (acao === "historico") janelaHistorico(id);
        else if (acao === "remessas" && verRemessas) verRemessas((retornos.get(String(id)) || {}).tipo);
    });
}

// ---------- Importar retorno ----------

function lerArquivo(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result || ""));
        leitor.onerror = () => reject(leitor.error);
        leitor.readAsText(arquivo, "ISO-8859-1");
    });
}

function resumoImportacao(d) {
    const porOcorrencia = Object.entries(d.porOcorrencia || {}).map(([oc, n]) => `<li>${escapar(oc)}: <b>${escapar(n)}</b></li>`).join("");
    return `
        <div class="alert alert-success mb-3"><i class="fas fa-check mr-1"></i>Retorno importado: ${escapar(d.tipo_nome || "")} · ${escapar(d.banco || "")} · arquivo nº ${escapar(d.nsa || "")}${d.teste ? ' · <span class="badge badge-warning">arquivo de teste</span>' : ""}</div>
        <div class="pd-indicadores mb-3">
            <div class="pd-indicador"><small>Ocorrências</small><strong>${escapar(d.ocorrencias)}</strong>${d.repetidas ? `<small>${plural(d.repetidas, "repetida", "repetidas")}</small>` : ""}</div>
            <div class="pd-indicador"><small>Confirmados</small><strong>${escapar(d.confirmados)}</strong></div>
            <div class="pd-indicador"><small>Baixados (pagos)</small><strong>${escapar(d.baixados)}</strong><small>${moeda(d.valorPago)}</small></div>
            <div class="pd-indicador${Number(d.rejeitados) ? " alerta" : ""}"><small>Rejeitados</small><strong>${escapar(d.rejeitados)}</strong></div>
            <div class="pd-indicador${Number(d.erros) ? " alerta" : ""}"><small>Com erro</small><strong>${escapar(d.erros)}</strong></div>
        </div>
        ${porOcorrencia ? `<h6 class="font-weight-bold">Por ocorrência do banco</h6><ul class="small mb-2">${porOcorrencia}</ul>` : ""}
        ${d.repetidas ? `<p class="small text-muted mb-1">${plural(d.repetidas, "ocorrência já tinha", "ocorrências já tinham")} vindo em outro arquivo e não ${Number(d.repetidas) === 1 ? "foi aplicada" : "foram aplicadas"} de novo.</p>` : ""}
        ${Number(d.rejeitados) ? '<p class="small text-muted mb-1">Boletos rejeitados: corrija o título (ex.: endereço ou documento do cliente) e registre de novo em Recebimentos &gt; Cobranças; ele vai na próxima remessa.</p>' : ""}
        <button type="button" class="btn btn-light border btn-sm mt-2" data-acao-retorno="ocorrencias" data-codigo="${escapar(d.id)}"><i class="fas fa-list mr-1"></i>Ver ocorrências</button>`;
}

/** Pergunta o tipo de recebimento do arquivo (vários tipos no mesmo banco e beneficiário). */
async function escolherTipo(tipos) {
    const opcoes = Object.fromEntries((tipos || []).map((t) => [String(t.codigo), `${t.nome} (tipo ${t.codigo})`]));
    const r = await Swal.fire({
        icon: "question", title: "De qual tipo de recebimento é o arquivo?",
        text: "Mais de um tipo de recebimento usa este banco e este código de beneficiário. Escolha o tipo do arquivo de retorno.",
        input: "select", inputOptions: opcoes, inputPlaceholder: "Escolha o tipo de recebimento",
        showCancelButton: true, confirmButtonText: "Importar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
        inputValidator: (v) => (v ? undefined : "Escolha o tipo de recebimento."),
    });
    return r.isConfirmed ? r.value : null;
}

/** Abre o modal; aoConcluir() depois de importar (recarrega as grids). */
export function abrirImportarRetorno({ aoConcluir }) {
    const $m = janela("Importar retorno do banco", "Arquivo de retorno da cobrança (CNAB 240) baixado do banco", "modal-lg");
    $m.find(".modal-body").html(`
        <div class="form-group">
            <label for="arquivo_retorno" class="obrigatorio">Arquivo de retorno</label>
            <input type="file" id="arquivo_retorno" class="form-control-file" accept=".ret,.RET,.txt,.TXT">
            <div class="ajuda form-text text-muted small">O retorno diz o que o banco fez com cada boleto: entrada confirmada (passa a "registrado"), rejeitada (com o motivo), pago (o título é baixado sozinho na conta do tipo de recebimento, com juros, desconto e tarifa) ou baixado. O Maestria ERP reconhece o banco e o tipo de recebimento pelo próprio arquivo, e o mesmo arquivo nunca é processado duas vezes.</div>
        </div>
        <div id="retorno_resultado"></div>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="btn_importar_retorno"><i class="fas fa-file-import mr-1"></i>Importar</button>');

    async function enviar(corpo) {
        const r = await api_requisicao("POST", "/cobranca_bancaria/retorno", corpo);
        if (r.ok) return r;
        const d = r.dados || {};
        if (r.status === 422 && d.escolher_tipo) {
            const tipo = await escolherTipo(d.tipos);
            return tipo ? enviar({ ...corpo, tipo }) : null;
        }
        if (r.status === 409 && d.retorno_id) {
            const c = await Swal.fire({
                icon: "info", title: "Retorno já importado", text: r.mensagem || "Este arquivo de retorno já foi importado.",
                showCancelButton: true, confirmButtonText: "Ver as ocorrências", cancelButtonText: "Fechar", confirmButtonColor: "#1e1d3f",
            });
            if (c.isConfirmed) janelaOcorrencias(d.retorno_id);
            return null;
        }
        avisarErro(r, "Não foi possível importar o retorno");
        return null;
    }

    $m.on("click", "#btn_importar_retorno", async function () {
        const arquivo = $m.find("#arquivo_retorno")[0].files[0];
        if (!arquivo) {
            $m.find("#arquivo_retorno").addClass("is-invalid").trigger("focus");
            return toastr["warning"]("Escolha o arquivo de retorno (.RET).");
        }
        $m.find("#arquivo_retorno").removeClass("is-invalid");
        const $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Importando...');
        let conteudo = "";
        try { conteudo = await lerArquivo(arquivo); } catch (e) { conteudo = ""; }
        const r = conteudo ? await enviar({ conteudo, nome: arquivo.name }) : (avisarErro({ ok: false, status: 422, mensagem: "Não foi possível ler o arquivo escolhido." }, "Não foi possível importar o retorno"), null);
        $b.prop("disabled", false).html('<i class="fas fa-file-import mr-1"></i>Importar');
        if (!r) return;
        const d = r.dados || {};
        retornos.set(String(d.id), { id: d.id, nome_arquivo: arquivo.name, tipo_nome: d.tipo_nome });
        $m.find("#retorno_resultado").html(resumoImportacao(d));
        $m.find("#arquivo_retorno").val("");
        toastr["success"](`Retorno importado: ${plural(d.baixados || 0, "título baixado", "títulos baixados")}, ${plural(d.rejeitados || 0, "rejeitado", "rejeitados")}.`);
        if (aoConcluir) aoConcluir();
    });
    $m.on("shown.bs.modal", () => $m.find("#arquivo_retorno").trigger("focus"));
}
