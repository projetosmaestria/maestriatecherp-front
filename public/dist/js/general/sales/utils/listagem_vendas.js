import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Listagem comum de Vendas > Pedidos, Orçamentos e Ordens de serviço (API /pedidos_venda?tela=).
 * A view (general/sales/listagem_vendas.php) informa a tela e os avisos de permissão no container .tela;
 * as ações (aprovar, reprovar, estornar, cancelar, status) gravam pela API e recarregam a grid.
 */

const SITUACOES = {
    EA: ["Em aberto", "warning"],
    RE: ["Reprovado", "danger"],
    AI: ["Aprovado", "success"],
    AP: ["Aprovado parcial", "success"],
    FP: ["Faturado parcial", "info"],
    FI: ["Faturado", "primary"],
    BM: ["Baixado", "secondary"],
    CA: ["Cancelado", "secondary"],
};

// Índice da coluna -> campo de ordenação da API (0 é a caixa de seleção)
const ORDENACAO = { 1: "codigo", 2: "cliente", 3: "vendedor", 4: "previsao_entrega", 5: "total_geral", 6: "situacao" };

const base = () => window.base_url || "";
const moeda = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Cor do status do desktop (inteiro BGR) -> #rrggbb
function corStatus(bgr) {
    const n = parseInt(bgr, 10);
    if (!n && n !== 0) return "";
    const hex = (v) => v.toString(16).padStart(2, "0");
    return `#${hex(n & 0xff)}${hex((n >> 8) & 0xff)}${hex((n >> 16) & 0xff)}`;
}

function config() {
    const $tela = $(".tela");
    return {
        tela: $tela.data("tela"),
        rota: $tela.data("rota"),
        padrao: String($tela.data("padrao")),
        singular: $tela.data("singular"),
        plural: $tela.data("plural"),
    };
}

/* ---------- colunas ---------- */

function colunaNumero(r, tela) {
    const dias = r.dias_em_aberto > 0 ? ` · há ${r.dias_em_aberto} ${r.dias_em_aberto === 1 ? "dia" : "dias"}` : "";
    const origem = tela === "pedidos" && String(r.tipo) === "3" ? ' <span class="badge badge-light border">OS</span>' : "";
    const data = tela === "pedidos" && r.data_pedido ? dataBr(r.data_pedido) : dataBr(r.data_cadastro);
    return `<div class="grid-titulo grid-numero">${escapar(r.codigo)}${origem}</div><div class="grid-subtitulo text-nowrap">${data}${dias}</div>`;
}

function colunaCliente(r) {
    const nome = textoValido(r.cliente_nome) || `Cliente ${r.cliente_codigo}`;
    const apelido = textoValido(r.cliente_apelido);
    const local = [r.cliente_cidade, r.cliente_uf].filter(Boolean).join("/");
    const sub = [apelido && !nome.toLowerCase().includes(apelido.toLowerCase()) ? apelido : "", local].filter(Boolean).join(" · ");
    return `<div class="grid-titulo">${escapar(nome)}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
}

function colunaTotal(r) {
    const partes = [r.itens ? `${r.itens} ${r.itens === 1 ? "item" : "itens"}` : "", r.servicos ? `${r.servicos} ${r.servicos === 1 ? "serviço" : "serviços"}` : ""].filter(Boolean);
    return `<div class="grid-numero">${moeda(r.total_geral)}</div>${partes.length ? `<div class="grid-subtitulo">${partes.join(" · ")}</div>` : ""}`;
}

function colunaSituacao(r) {
    const [nome, cor] = SITUACOES[r.situacao] || [r.situacao_nome || r.situacao, "secondary"];
    let html = `<span class="badge badge-${cor}">${escapar(nome)}</span>`;
    if (r.status_nome) {
        const c = corStatus(r.status_cor);
        html += `<div class="grid-subtitulo mt-1">${c ? `<i class="fas fa-circle mr-1" style="color:${c}" aria-hidden="true"></i>` : ""}${escapar(r.status_nome)}</div>`;
    }
    return html;
}

/** Item do menu de ações: sem a permissão continua visível e o clique mostra o aviso. */
function itemAcao(acao, permissao, icone, texto, r, classe = "") {
    const aviso = avisoPermissao(permissao);
    const extra = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao="${acao}" data-codigo="${escapar(r.codigo)}"`;
    return `<a class="dropdown-item ${classe}" href="#" ${extra}><i class="fas ${icone} fa-fw mr-2"></i>${texto}</a>`;
}

function colunaAcoes(r, tela) {
    const itens = [];
    const aberto = r.situacao === "EA";
    const aprovado = ["AI", "AP"].includes(r.situacao);
    if (aberto) {
        const aviso = avisoPermissao("alterar");
        itens.push(`<a class="dropdown-item" ${aviso ? `href="#" data-sem-permissao="${escapar(aviso)}"` : `href="${base()}/sales/details/${r.codigo}"`}><i class="fas fa-pen fa-fw mr-2"></i>Editar</a>`);
        itens.push(itemAcao("aprovar", "aprovar", "fa-check", tela === "orcamentos" ? "Aprovar (virar pedido)" : "Aprovar", r, "text-success"));
        itens.push(itemAcao("reprovar", "reprovar", "fa-times", "Reprovar", r, "text-danger"));
    }
    if (aprovado) {
        itens.push(`<a class="dropdown-item" href="javascript:void(0);" ${avisoPermissao("separar")
            ? `data-sem-permissao="${escapar(avisoPermissao("separar"))}"`
            : `data-toggle="modal" data-target="#modalSepProdutos" data-id="${escapar(r.codigo)}"`}><i class="fas fa-boxes fa-fw mr-2"></i>Separar produtos</a>`);
        itens.push(itemAcao("estornar", "estornar", "fa-undo", "Estornar (voltar a orçamento)", r));
        itens.push(itemAcao("cancelar", "cancelar", "fa-ban", "Cancelar pedido", r, "text-danger"));
    }
    if (r.situacao !== "CA") itens.push(itemAcao("status", "status", "fa-tag", "Alterar status", r));

    return `
        <div class="btn-group">
            <a href="${base()}/sales/details_view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${itens.length ? `
            <button type="button" class="btn btn-sm btn-light border dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" data-boundary="window" aria-expanded="false" title="Mais ações">
                <span class="sr-only">Mais ações</span>
            </button>
            <div class="dropdown-menu dropdown-menu-right">${itens.join("")}</div>` : ""}
        </div>`;
}

function htmlTabela(c) {
    const data = { orcamentos: "Validade", os: "Previsão", pedidos: "Entrega" }[c.tela];
    return `
        <table id="datatable-vendas" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Nº / data</th>
                    <th>Cliente</th>
                    <th>Vendedor</th>
                    <th>${data}</th>
                    <th>Total</th>
                    <th>Situação</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/* ---------- filtros ---------- */

function lerFiltros() {
    return {
        texto: $("#filtro_texto").val().trim(),
        situacao: $("#filtro_situacao").val(),
        status: $("#filtro_status").val() || "",
        origem: $("#filtro_origem").length ? $("#filtro_origem").val() : "",
        filial: $("#filtro_filial").val() || "",
        data_tipo: $("#filtro_data_tipo").val(),
        data_inicio: $("#filtro_data_inicio").val(),
        data_fim: $("#filtro_data_fim").val(),
    };
}

function aplicarFiltros(f, c) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_situacao").val($(`#filtro_situacao option[value="${f.situacao}"]`).length ? f.situacao : c.padrao);
    $("#filtro_status").val(f.status || "");
    $("#filtro_origem").val(f.origem || "");
    $("#filtro_filial").val(f.filial || "");
    $("#filtro_data_tipo").val(f.data_tipo || "cadastro");
    $("#filtro_data_inicio").val(f.data_inicio || "");
    $("#filtro_data_fim").val(f.data_fim || "");
}

function descreverFiltros(c, total, valorTotal) {
    const f = lerFiltros();
    const partes = [$("#filtro_situacao option:selected").text().toLowerCase()];
    if (f.status) partes.push(`status ${$("#filtro_status option:selected").text()}`);
    if (f.origem) partes.push(f.origem === "os" ? "origem OS" : "origem orçamento");
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.data_inicio || f.data_fim) {
        const rotulo = $("#filtro_data_tipo option:selected").text().toLowerCase();
        partes.push(`${rotulo} ${f.data_inicio ? "de " + dataBr(f.data_inicio) : ""}${f.data_inicio && f.data_fim ? " " : ""}${f.data_fim ? "até " + dataBr(f.data_fim) : ""}`);
    }
    if (f.texto) partes.push(`"${f.texto}"`);
    const nome = total === 1 ? c.singular : c.plural;
    const valor = total ? ` · ${moeda(valorTotal)}` : "";
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${nome}${valor} · ${partes.join(" · ")}`);
}

async function carregarOpcoes(c) {
    const [empresas, status] = await Promise.all([
        api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null),
        api_get("/status/", { situacao: "", limit: 200, offset: 0 }).catch(() => null),
    ]);
    const listaEmpresas = empresas && Array.isArray(empresas.data) ? empresas.data : [];
    $("#filtro_filial").append(listaEmpresas.map((e) => $("<option>").val(e.codigo).text(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)));
    if (listaEmpresas.length <= 1) $("#filtro_filial").closest(".form-group").addClass("d-none");

    // Só os status usados na fase da tela (orçamentos/OS ou pedidos). O filtro mostra também os inativos, para achar
    // registros antigos; a troca de status oferece só os ativos.
    const campo = c.tela === "pedidos" ? "exibir_em_pedidos" : "exibir_em_orcamentos";
    const daFase = (status && Array.isArray(status.data) ? status.data : []).filter((s) => s[campo] !== "N");
    $("#filtro_status").append(daFase.map((s) => $("<option>").val(s.codigo).text(s.situacao === "False" ? `${s.descricao} (inativo)` : s.descricao)));
    return daFase.filter((s) => s.situacao !== "False");
}

/* ---------- ações ---------- */

const ACOES = {
    aprovar: { titulo: "Aprovar", pergunta: (c, n) => (c.tela === "orcamentos" ? `Aprovar o orçamento ${n}? Ele passa a ser um pedido de venda.` : `Aprovar a ordem de serviço ${n}? Ela passa para Pedidos.`), botao: "Aprovar", cor: "#16a34a" },
    reprovar: { titulo: "Reprovar", pergunta: (c, n) => `Reprovar ${c.tela === "os" ? "a ordem de serviço" : "o orçamento"} ${n}?`, botao: "Reprovar", cor: "#dc2626", motivo: true },
    estornar: { titulo: "Estornar pedido", pergunta: (c, n) => `Estornar o pedido ${n}? Ele volta a ficar em aberto (orçamento ou OS).`, botao: "Estornar", cor: "#d97706", motivo: true },
    cancelar: { titulo: "Cancelar pedido", pergunta: (c, n) => `Cancelar o pedido ${n}? Esta ação não pode ser desfeita pelo SAX Web.`, botao: "Cancelar pedido", cor: "#dc2626", motivo: true },
};

async function executarAcao(acao, codigo, c, tabela) {
    const a = ACOES[acao];
    const resposta = await Swal.fire({
        icon: "question",
        title: a.titulo,
        text: a.pergunta(c, codigo),
        input: a.motivo ? "textarea" : undefined,
        inputLabel: a.motivo ? "Motivo" : undefined,
        inputPlaceholder: a.motivo ? "Explique o motivo (fica nas observações do registro)" : undefined,
        inputAttributes: a.motivo ? { maxlength: 500 } : undefined,
        inputValidator: a.motivo ? (v) => (!String(v || "").trim() ? "Informe o motivo." : undefined) : undefined,
        showCancelButton: true,
        confirmButtonText: a.botao,
        confirmButtonColor: a.cor,
        cancelButtonText: "Voltar",
        focusCancel: !a.motivo,
    });
    if (!resposta.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/pedidos_venda/${codigo}/${acao}`, a.motivo ? { motivo: String(resposta.value).trim() } : {});
    if (!resultado.ok) return avisarErroApi(resultado, `Não foi possível ${a.titulo.toLowerCase()}`);
    toastr["success"](resultado.mensagem || "Feito.", "Sucesso");
    tabela.ajax.reload(null, false);
}

async function alterarStatus(codigo, listaStatus, tabela) {
    const opcoes = Object.fromEntries(listaStatus.map((s) => [s.codigo, s.descricao]));
    const resposta = await Swal.fire({
        title: `Status do registro ${codigo}`,
        input: "select",
        inputOptions: opcoes,
        inputPlaceholder: "Escolha o status",
        inputValidator: (v) => (!v ? "Escolha um status." : undefined),
        showCancelButton: true,
        confirmButtonText: "Alterar status",
        cancelButtonText: "Voltar",
    });
    if (!resposta.isConfirmed) return;
    const resultado = await api_requisicao("PUT", `/pedidos_venda/${codigo}/status`, { status: Number(resposta.value) });
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível alterar o status");
    toastr["success"](resultado.mensagem || "Status alterado.", "Sucesso");
    tabela.ajax.reload(null, false);
}

/** Lista os registros que impediram a exclusão (nenhum dos selecionados é excluído). */
function avisarBloqueados(bloqueados, mensagem) {
    const lista = bloqueados.map((b) => `<li><b>${escapar(b.codigo)}</b>: ${escapar(b.motivo)}</li>`).join("");
    return Swal.fire({
        icon: "warning",
        title: mensagem || "Nenhum registro foi excluído",
        html: `<ul class="text-left mb-2">${lista}</ul><p class="text-left small mb-0">Desmarque esses e exclua os demais. Pedidos aprovados não são excluídos: use Estornar ou Cancelar.</p>`,
    });
}

/* ---------- tela ---------- */

export function iniciarListagemVendas() {
    $(async function () {
        const c = config();
        const CHAVE_FILTROS = `vendas_${c.tela}_filtros`;
        const listaStatus = await carregarOpcoes(c);
        try {
            const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
            if (salvos) aplicarFiltros(salvos, c);
        } catch (e) { /* armazenamento indisponível */ }

        $("#datatable-list-vendas").html(htmlTabela(c));
        let valorTotal = 0;
        const tabela = $("#datatable-vendas").DataTable({
            responsive: true,
            autoWidth: false,
            processing: true,
            serverSide: true,
            searching: false,
            pageLength: 25,
            lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
            order: [[1, "desc"]],
            language: { ...IDIOMA_DATATABLE, emptyTable: `Nenhum ${c.singular} encontrado`, zeroRecords: `Nenhum ${c.singular} encontrado` },
            sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
            columnDefs: [
                { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
                { targets: 1, responsivePriority: 4 },
                { targets: 2, responsivePriority: 1 },
                { targets: 3, responsivePriority: 7 },
                { targets: 4, orderable: c.tela !== "orcamentos", responsivePriority: 8, className: "text-nowrap" },
                { targets: 5, responsivePriority: 5, className: "text-right text-nowrap" },
                { targets: 6, responsivePriority: 6 },
                { targets: 7, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
            ],
            select: { style: "multi", selector: "td:first-child" },
            ajax: (data, callback) => {
                const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "desc" };
                const f = lerFiltros();
                const params = {
                    tela: c.tela,
                    offset: data.start,
                    limit: data.length,
                    ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "codigo", ordem: ordem.dir }]),
                    situacao: f.situacao,
                };
                ["texto", "status", "origem", "filial", "data_inicio", "data_fim"].forEach((k) => { if (f[k]) params[k] = f[k]; });
                if (f.data_inicio || f.data_fim) params.data_tipo = f.data_tipo;

                api_get("/pedidos_venda/", params)
                    .then((resposta) => {
                        const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
                        const total = resposta && resposta.total ? parseInt(resposta.total, 10) : 0;
                        valorTotal = resposta ? parseFloat(resposta.valor_total) || 0 : 0;
                        callback({
                            draw: data.draw,
                            recordsTotal: total,
                            recordsFiltered: total,
                            data: lista.map((r) => ({
                                codigo: r.codigo,
                                0: r.codigo,
                                1: colunaNumero(r, c.tela),
                                2: colunaCliente(r),
                                3: `<span class="text-nowrap">${escapar(textoValido(r.vendedor_nome))}</span>`,
                                4: dataBr(c.tela === "orcamentos" ? r.data_validade : r.previsao_entrega) || '<span class="grid-subtitulo">—</span>',
                                5: colunaTotal(r),
                                6: colunaSituacao(r),
                                7: colunaAcoes(r, c.tela),
                            })),
                        });
                    })
                    .catch(() => {
                        callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                        toastr["error"](`Não foi possível carregar os ${c.plural}. Tente novamente.`);
                    });
            },
        });
        // A separação de produtos recarrega a grid global "table" ao salvar
        window.table = tabela;
        tabela.on("draw", () => descreverFiltros(c, tabela.page.info().recordsDisplay, valorTotal));

        const recarregar = () => {
            try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
            tabela.ajax.reload();
        };
        let temporizador = null;
        $("#filtro_texto").on("input", () => {
            clearTimeout(temporizador);
            temporizador = setTimeout(recarregar, 350);
        });
        $("#filtro_situacao, #filtro_status, #filtro_origem, #filtro_filial, #filtro_data_inicio, #filtro_data_fim").on("change", recarregar);
        $("#filtro_data_tipo").on("change", () => { if ($("#filtro_data_inicio").val() || $("#filtro_data_fim").val()) recarregar(); });
        $("#btnLimparFiltros").on("click", () => {
            aplicarFiltros({}, c);
            recarregar();
            $("#filtro_texto").trigger("focus");
        });

        // Clique na linha abre o registro; caixa de seleção e botões mantêm o próprio comportamento
        $("#datatable-vendas tbody").on("click", "tr", function (e) {
            if ($(e.target).closest("td:first-child, a, button, input, .dtr-control, .dropdown-menu").length) return;
            const dados = tabela.row(this).data();
            if (dados) location.href = `${base()}/sales/details_view/${dados.codigo}`;
        });

        $(document).on("click", "#datatable-vendas [data-acao], .dtr-details [data-acao]", function (e) {
            e.preventDefault();
            const acao = $(this).data("acao");
            const codigo = $(this).data("codigo");
            if (acao === "status") alterarStatus(codigo, listaStatus, tabela);
            else executarAcao(acao, codigo, c, tabela);
        });

        // Remover selecionados (orçamentos e OS): tudo ou nada
        const selecionados = () => tabela.column(0).checkboxes.selected().toArray();
        const atualizarRemover = () => {
            const qtd = selecionados().length;
            $("#btnRemover:not([data-sem-permissao])").prop("disabled", qtd === 0);
            $("#btnRemover").html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
        };
        tabela.on("select deselect draw", atualizarRemover);
        $("#datatable-vendas").on("change", "input[type=checkbox]", () => setTimeout(atualizarRemover));
        $("#btnRemover[data-sem-permissao]").prop("disabled", false);
        $("#btnRemover").on("click", async function () {
            if ($(this).is("[data-sem-permissao]")) return;
            const ids = selecionados();
            if (!ids.length) return;
            const confirmar = await Swal.fire({
                icon: "warning",
                title: "Remover selecionados",
                html: `Remover definitivamente ${ids.length === 1 ? `o registro <b>${escapar(ids[0])}</b>` : `<b>${ids.length}</b> registros`}, com produtos, serviços, parcelas e observações?`,
                showCancelButton: true,
                confirmButtonText: "Remover",
                confirmButtonColor: "#dc2626",
                cancelButtonText: "Voltar",
                focusCancel: true,
            });
            if (!confirmar.isConfirmed) return;
            const resultado = await api_requisicao("DELETE", `/pedidos_venda/${ids.join(",")}`);
            if (!resultado.ok) {
                if (resultado.status === 409) return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem);
                return avisarErroApi(resultado, "Não foi possível remover");
            }
            toastr["success"](resultado.mensagem || "Removido.", "Sucesso");
            tabela.column(0).checkboxes.deselectAll();
            tabela.ajax.reload(null, false);
        });

        // Exporta todos os registros com os filtros e a ordem atuais da grid
        $(".btn-exportar").on("click", function (e) {
            e.preventDefault();
            const formato = $(this).data("formato");
            const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
            const params = new URLSearchParams({ ...lerFiltros(), ordem: ORDENACAO[coluna] || "codigo", direcao });
            const url = `${base()}/${c.rota}/exportar/${formato}?${params}`;
            if (formato === "pdf") {
                window.open(url, "_blank");
            } else {
                toastr["info"]("Gerando o arquivo. O download começa em instantes.");
                location.href = url;
            }
        });

        $("#filtro_texto").trigger("focus");
    });
}
