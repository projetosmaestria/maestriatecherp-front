import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, base, qtd, moeda, dataBr } from "../../helpers/acoes_registro.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Compras > Estoque > Relatório de produtos (desktop _Shared/RelProdutos.pas, TRel_Produtos, permissão 009.05).
 * Filtros do desktop, os 26 campos para escolher (viram as colunas da grid), agrupamento com uma linha de cabeçalho
 * por grupo (quantidade de produtos do grupo inteiro) e as seções "Exibir" de cada produto dentro da descrição
 * (API /relatorio_produtos, paginada no servidor). Custo médio e último custo só com 009.11.
 */

const CHAVE_FILTROS = "relatorio_produtos_filtros";
const CAMPOS_PADRAO = ["codigo", "descricao", "unidade", "estoque"];
const SECOES_COM_PERIODO = ["clientes", "fornecedores"];
const MAIS_FILTROS = ["codigo_de", "codigo_ate", "grupo", "subgrupo", "marca", "categoria", "fornecedor", "ncm", "setores", "local", "tipos",
    "data_de", "data_ate", "lancamento", "promocao", "canal"];
const SIM_NAO = ["indexado", "site", "fotos", "observacoes"];

const hojeIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const mesesAtras = (n) => { const d = new Date(); d.setMonth(d.getMonth() - n); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

// Como o desktop: só ativos, todos os tipos, ordem por descrição; campos: código, descrição, unidade e estoque
const padrao = () => ({
    texto: "", situacao: "ativos", campos: [...CAMPOS_PADRAO], exibir: [], agrupar: "nenhum", ordem: "descricao",
    codigo_de: "", codigo_ate: "", grupo: [], subgrupo: [], marca: [], categoria: [], fornecedor: "", fornecedor_texto: "", ncm: "",
    setores: [], local: "", tipos: [], indexado: "todos", site: "todos", fotos: "todos", observacoes: "todos",
    data: "cadastro", data_de: "", data_ate: "", lancamento: false, lancamento_de: "", lancamento_ate: "", promocao: false,
    canal: "", nao_integrados: false, clientes_de: "", clientes_ate: "", fornecedores_de: "", fornecedores_ate: "",
});

let opcoes = null;
let tabela = null;
let resposta = null;

const lista = (id) => ($(id).val() || []).map(String);
const textoSelecionado = (id) => $(`${id} option:selected`).map(function () { return $(this).text(); }).get().join(", ");
const casasQtd = () => (opcoes && opcoes.casas && opcoes.casas.quantidade) || 3;
const q = (v) => qtd(v, casasQtd());
const unitario = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: Math.max(2, (opcoes && opcoes.casas && opcoes.casas.unitario) || 2) });
// api_get devolve um texto ("HTTP error: 400") quando a API recusa, em vez de lançar
const respostaValida = (r) => r !== null && typeof r === "object";
const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;
const simNao = (v) => (v ? "Sim" : "Não");
const codigoNome = (codigo, nome) => (codigo ? `${codigo}${nome ? ` - ${nome}` : ""}` : "");
const ncm = (o) => {
    const n = String(o.ncm || "");
    const formatado = n.length === 8 ? `${n.slice(0, 4)}.${n.slice(4, 6)}.${n.slice(6)}` : n;
    return formatado ? `${formatado}${o.ex ? ` (EX ${o.ex})` : ""}` : "";
};

/* ---------------------------------------------------------------- filtros */

function lerFiltrosTela() {
    const v = (id) => String($(`#filtro_${id}`).val() ?? "").trim();
    const marcado = (id) => $(`#filtro_${id}`).is(":checked");
    const f = {
        texto: v("texto"), situacao: v("situacao") || "ativos", campos: lista("#filtro_campos"), exibir: lista("#filtro_exibir"),
        agrupar: v("agrupar") || "nenhum", ordem: v("ordem") || "descricao", codigo_de: v("codigo_de"), codigo_ate: v("codigo_ate"),
        grupo: lista("#filtro_grupo"), subgrupo: lista("#filtro_subgrupo"), marca: lista("#filtro_marca"), categoria: lista("#filtro_categoria"),
        fornecedor: v("fornecedor"), fornecedor_texto: v("fornecedor_texto"), ncm: v("ncm").replace(/\D/g, ""), setores: lista("#filtro_setores"),
        local: v("local"), tipos: lista("#filtro_tipos"), data: v("data") || "cadastro", data_de: v("data_de"), data_ate: v("data_ate"),
        lancamento: marcado("lancamento"), lancamento_de: v("lancamento_de"), lancamento_ate: v("lancamento_ate"), promocao: marcado("promocao"),
        canal: v("canal"), nao_integrados: marcado("nao_integrados"), clientes_de: v("clientes_de"), clientes_ate: v("clientes_ate"),
        fornecedores_de: v("fornecedores_de"), fornecedores_ate: v("fornecedores_ate"),
    };
    SIM_NAO.forEach((k) => { f[k] = v(k) || "todos"; });
    return f;
}

/** Parâmetros da API (listas viram "1,2"; vazios e padrões saem). */
function parametros(f = lerFiltrosTela()) {
    const p = {
        texto: f.texto, situacao: f.situacao, agrupar: f.agrupar === "nenhum" ? "" : f.agrupar, ordem: f.ordem,
        codigo_de: f.codigo_de, codigo_ate: f.codigo_ate, grupo: f.grupo.join(","), subgrupo: f.subgrupo.join(","), marca: f.marca.join(","),
        categoria: f.categoria.join(","), fornecedor: f.fornecedor, ncm: f.ncm, setores: f.setores.join(","), local: f.local, tipos: f.tipos.join(","),
        data: f.data_de || f.data_ate ? f.data : "", data_de: f.data_de, data_ate: f.data_ate,
        lancamento: f.lancamento ? "S" : "", lancamento_de: f.lancamento ? f.lancamento_de : "", lancamento_ate: f.lancamento ? f.lancamento_ate : "",
        promocao: f.promocao ? "S" : "", canal: f.canal, nao_integrados: f.canal && f.nao_integrados ? "S" : "",
    };
    SIM_NAO.forEach((k) => { p[k] = f[k] === "todos" ? "" : f[k]; });
    f.exibir.forEach((s) => { p[`exibir_${s}`] = "S"; });
    SECOES_COM_PERIODO.filter((s) => f.exibir.includes(s)).forEach((s) => { p[`${s}_de`] = f[`${s}_de`]; p[`${s}_ate`] = f[`${s}_ate`]; });
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== "" && v !== undefined));
}

function definirFornecedor(codigo, texto) {
    $("#filtro_fornecedor").val(codigo || "");
    $("#filtro_fornecedor_texto").val(codigo ? texto : "").attr("title", codigo ? texto : "");
    $("#btnLimparFornecedor").toggleClass("d-none", !codigo);
}

function aplicarFiltros(f) {
    const valor = (id, v) => $(`#filtro_${id}`).val(v);
    const select2 = (id, v) => $(`#filtro_${id}`).val(v || []).trigger("change.select2");
    ["texto", "situacao", "agrupar", "ordem", "codigo_de", "codigo_ate", "ncm", "data", "data_de", "data_ate", "lancamento_de", "lancamento_ate",
        "clientes_de", "clientes_ate", "fornecedores_de", "fornecedores_ate", ...SIM_NAO].forEach((k) => valor(k, f[k] ?? padrao()[k]));
    const existentes = new Set(((opcoes && opcoes.campos) || []).map((c) => c.chave));
    select2("campos", (f.campos || CAMPOS_PADRAO).filter((c) => existentes.has(c)));
    ["exibir", "grupo", "subgrupo", "marca", "categoria", "setores", "tipos"].forEach((k) => select2(k, f[k]));
    valor("local", $(`#filtro_local option[value="${CSS.escape(f.local || "")}"]`).length ? f.local : "");
    valor("canal", $(`#filtro_canal option[value="${CSS.escape(f.canal || "")}"]`).length ? f.canal : "");
    $("#filtro_lancamento").prop("checked", !!f.lancamento);
    $("#filtro_promocao").prop("checked", !!f.promocao);
    $("#filtro_nao_integrados").prop("checked", !!f.nao_integrados);
    definirFornecedor(f.fornecedor, f.fornecedor_texto);
    mostrarDependentes();
}

/** Campos que só valem com outro: período do lançamento, "não integrados" e períodos de clientes/fornecedores. */
function mostrarDependentes() {
    $("#grupo_lancamento").toggleClass("d-none", !$("#filtro_lancamento").is(":checked"));
    $("#filtro_nao_integrados").prop("disabled", !$("#filtro_canal").val());
    const exibir = lista("#filtro_exibir");
    let algum = false;
    SECOES_COM_PERIODO.forEach((s) => {
        const ativo = exibir.includes(s);
        algum = algum || ativo;
        $(`#grupo_periodo_${s}`).toggleClass("d-none", !ativo);
        // Primeira vez: os últimos 3 meses
        if (ativo && !$(`#filtro_${s}_de`).val() && !$(`#filtro_${s}_ate`).val()) {
            $(`#filtro_${s}_de`).val(mesesAtras(3));
            $(`#filtro_${s}_ate`).val(hojeIso());
        }
    });
    $("#painel_periodos").toggleClass("d-none", !algum);
}

function contarMaisFiltros() {
    const f = lerFiltrosTela();
    const n = MAIS_FILTROS.filter((k) => (Array.isArray(f[k]) ? f[k].length : f[k])).length + SIM_NAO.filter((k) => f[k] !== "todos").length;
    $(".mf-qtd").text(n || "").toggleClass("d-none", !n);
    return n;
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela())); } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };

/** Resumo: total de produtos (de tudo o que está filtrado) e os filtros em uso. */
function descrever() {
    const f = lerFiltrosTela();
    const total = resposta ? resposta.total : 0;
    const partes = [f.situacao === "todos" ? "ativos e inativos" : textoSelecionado("#filtro_situacao").toLowerCase()];
    if (f.agrupar !== "nenhum") partes.push(`agrupado por ${textoSelecionado("#filtro_agrupar").toLowerCase()}`);
    if (f.codigo_de || f.codigo_ate) partes.push(`código ${f.codigo_de || "…"} a ${f.codigo_ate || "…"}`);
    [["grupo", "grupo", "grupos"], ["subgrupo", "subgrupo", "subgrupos"], ["marca", "marca", "marcas"], ["categoria", "categoria", "categorias"],
        ["setores", "setor", "setores"], ["tipos", "tipo", "tipos"]].forEach(([k, um, varios]) => { if (f[k].length) partes.push(plural(f[k].length, um, varios)); });
    if (f.fornecedor) partes.push(`último fornecedor ${f.fornecedor_texto}`);
    if (f.ncm) partes.push(`NCM ${f.ncm}…`);
    if (f.local) partes.push(`local ${f.local}`);
    SIM_NAO.filter((k) => f[k] !== "todos").forEach((k) => partes.push(`${$(`label[for=filtro_${k}]`).text().toLowerCase()}: ${f[k] === "sim" ? "sim" : "não"}`));
    if (f.data_de || f.data_ate) partes.push(`${f.data} ${dataBr(f.data_de) || "…"} a ${dataBr(f.data_ate) || "…"}`);
    if (f.lancamento) partes.push("em lançamento");
    if (f.promocao) partes.push("em promoção");
    if (f.canal) partes.push(`${f.nao_integrados ? "não integrados" : "integrados"} com ${textoSelecionado("#filtro_canal")}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    $("#resumo_filtros").text(`${plural(total, "produto", "produtos")} · ${partes.join(" · ")}`);
}

/* ---------------------------------------------------------------- grid */

// Valor de cada campo (chaves de /relatorio_produtos/opcoes → campos)
const FORMATOS = {
    codigo: { classe: "text-nowrap", celula: (o) => `<span class="grid-numero">${o.codigo}</span>` },
    barras: { classe: "text-nowrap", celula: (o) => escapar(o.barras) },
    id1: { classe: "grid-quebra", celula: (o) => escapar(o.id1) },
    id2: { classe: "grid-quebra", celula: (o) => escapar(o.id2) },
    descricao: { classe: "grid-quebra", prioridade: 1, celula: (o) => celulaDescricao(o) },
    descricao_reduzida: { classe: "grid-quebra", celula: (o) => escapar(o.descricao_reduzida) },
    indexado: { classe: "text-nowrap", celula: (o) => simNao(o.indexado) },
    local: { classe: "grid-quebra", celula: (o) => escapar(o.local) },
    unidade: { classe: "text-nowrap", celula: (o) => escapar(o.unidade) },
    estoque: { classe: "text-right text-nowrap", prioridade: 2, celula: (o) => `<span class="grid-numero font-weight-bold${Number(o.estoque) < 0 ? " text-danger" : ""}">${q(o.estoque)}</span>` },
    custo_medio: { classe: "text-right text-nowrap", celula: (o) => unitario(o.custo_medio) },
    ult_custo: { classe: "text-right text-nowrap", celula: (o) => unitario(o.ult_custo) },
    ult_fornecedor: { classe: "grid-quebra", celula: (o) => escapar(codigoNome(o.ult_fornecedor, o.ult_fornecedor_nome)) },
    ult_compra: { classe: "text-nowrap", celula: (o) => dataBr(o.ult_compra) },
    grupo: { classe: "grid-quebra", celula: (o) => escapar(codigoNome(o.grupo, o.grupo_nome)) },
    subgrupo: { classe: "grid-quebra", celula: (o) => escapar(o.subgrupo ? o.subgrupo_nome || String(o.subgrupo) : "") },
    garantia: { classe: "text-right text-nowrap", celula: (o) => (o.garantia ? String(o.garantia) : "") },
    peso: { classe: "text-right text-nowrap", celula: (o) => (Number(o.peso) ? qtd(o.peso, 4) : "") },
    lote_serie: { classe: "text-nowrap", celula: (o) => simNao(o.lote_serie) },
    curva: { classe: "text-nowrap", celula: (o) => escapar(o.curva) },
    ativo: { classe: "text-nowrap", celula: (o) => simNao(o.ativo) },
    class_fiscal: { classe: "text-nowrap", celula: (o) => escapar(ncm(o)) },
    class_fiscal_descricao: { classe: "grid-quebra", celula: (o) => escapar(o.class_fiscal_descricao) },
    estoque_min: { classe: "text-right text-nowrap", celula: (o) => q(o.estoque_min) },
    marca: { classe: "grid-quebra", celula: (o) => escapar(codigoNome(o.marca, o.marca_nome)) },
    aplicacao: { classe: "grid-quebra", celula: (o) => escapar(o.aplicacao) },
};

/** Colunas: os campos escolhidos na ordem do desktop (a descrição sempre). */
function colunas() {
    const escolhidos = new Set([...lista("#filtro_campos"), "descricao"]);
    return ((opcoes && opcoes.campos) || []).filter((c) => escolhidos.has(c.chave) && FORMATOS[c.chave]).map((c) => ({ ...FORMATOS[c.chave], chave: c.chave, rotulo: c.rotulo }));
}

// Sem itens: composição, serviços e associados não aparecem (como o desktop); com `vazio`, aparece o aviso
const secao = (titulo, itens, vazio = "") => {
    if (!itens.length && !vazio) return "";
    return `<div class="rp-secao"><b>${titulo}</b>${itens.length ? `<ul>${itens.join("")}</ul>` : `<span class="rp-vazio">${vazio}</span>`}</div>`;
};

/** Seções pedidas ("Exibir") de um produto, como listas curtas abaixo da descrição. */
function secoes(o) {
    const partes = [];
    if (o.setores) partes.push(secao("Estoque por setor", o.setores.map((s) => `<li>${escapar(s.setor_nome)}: <b>${q(s.estoque)}</b> ${escapar(o.unidade)}${s.local ? ` · local ${escapar(s.local)}` : ""}</li>`), "Sem registro nos setores"));
    if (o.composicao) partes.push(secao("Composição", o.composicao.map((c) => `<li>${c.codigo} - ${escapar(c.descricao)}: <b>${q(c.quantidade)}</b> ${escapar(c.unidade)}</li>`)));
    if (o.servicos) partes.push(secao("Serviços", o.servicos.map((s) => `<li>${s.codigo} - ${escapar(s.descricao)}: <b>${q(s.quantidade)}</b></li>`)));
    if (o.associados) partes.push(secao("Associados", o.associados.map((a) => `<li>${a.codigo} - ${escapar(a.descricao)}: <b>${q(a.quantidade)}</b></li>`)));
    if (o.clientes) {
        const total = o.clientes.reduce((s, c) => s + Number(c.total || 0), 0);
        const itens = o.clientes.map((c) => `<li>${c.codigo} - ${escapar(c.nome)}: <b>${q(c.quantidade)}</b> ${escapar(o.unidade)} · ${moeda(c.total)} · última ${dataBr(c.ultima_venda)} (${escapar(c.serie)}-${c.nota})</li>`);
        partes.push(secao(`Clientes no período${o.clientes.length ? ` · ${plural(o.clientes.length, "cliente", "clientes")} · ${moeda(total)}` : ""}`, itens, "Nenhuma venda no período"));
    }
    if (o.fornecedores) {
        const itens = o.fornecedores.map((f) => `<li>${f.codigo} - ${escapar(f.nome)}${f.telefone ? ` · ${escapar(f.telefone)}` : ""}: último ${unitario(f.ultimo_valor)} em ${dataBr(f.ultima_compra)} (${plural(f.compras, "compra", "compras")})</li>`);
        partes.push(secao("Fornecedores no período", itens, "Nenhuma compra no período"));
    }
    return partes.join("");
}

function celulaDescricao(o) {
    const inativo = o.ativo ? "" : ' <span class="badge badge-secondary">Inativo</span>';
    return `<div class="grid-titulo">${escapar(o.descricao)}${inativo}</div>${secoes(o)}`;
}

function montarGrid() {
    if (tabela) { tabela.destroy(); tabela = null; }
    const cols = colunas();
    $("#datatable-list-relatorio-produtos").html(`
        <table id="datatable-relatorio-produtos" class="table grid-padrao">
            <thead><tr>${cols.map((c) => `<th${c.classe.includes("text-right") ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    let grupoDaLinha = [];
    tabela = $("#datatable-relatorio-produtos").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        ordering: false, // a ordem é a escolhida no filtro (como o desktop)
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        language: { ...IDIOMA_DATATABLE, processing: "Montando o relatório…" },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: cols.map((c, i) => ({ targets: i, className: c.classe, responsivePriority: c.prioridade || i + 3 })),
        ajax: (data, callback) => {
            api_get("/relatorio_produtos/", { ...parametros(), offset: data.start, limit: data.length })
                .then((r) => {
                    if (!respostaValida(r)) throw new Error(mensagemErro(r));
                    resposta = r;
                    const linhas = Array.isArray(r.data) ? r.data : [];
                    grupoDaLinha = linhas.map((o) => (o.agrupamento ? o.agrupamento.chave : null));
                    const total = Number(r.total) || 0;
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: linhas.map((o) => cols.map((c) => c.celula(o))) });
                })
                .catch((erro) => {
                    console.error("Relatório de produtos:", erro);
                    resposta = null;
                    grupoDaLinha = [];
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]((erro && erro.message) || "Não foi possível montar o relatório agora. Tente novamente.");
                });
        },
        // Cabeçalho do grupo antes da primeira linha de cada grupo na página, com a quantidade de produtos do grupo inteiro
        drawCallback: function () {
            const $corpo = $(this).find("tbody");
            $corpo.find("tr.rp-grupo").remove();
            if (!resposta || !(resposta.subtotais || []).length) return;
            const grupos = new Map(resposta.subtotais.map((s) => [s.chave, s]));
            const colspan = $(this).find("thead th:visible").length || cols.length;
            const titulo = textoSelecionado("#filtro_agrupar");
            let anterior;
            $corpo.children("tr").not(".child").each(function () {
                const indice = tabela.row(this).index();
                const chave = indice === undefined ? null : grupoDaLinha[indice];
                if (chave === null || chave === anterior) return;
                anterior = chave;
                const g = grupos.get(chave);
                if (!g) return;
                $(this).before(`<tr class="rp-grupo dtrg-group"><td colspan="${colspan}">${escapar(titulo)}: ${escapar(g.chave ? `${g.chave} - ${g.nome}` : g.nome)}<span class="rp-grupo-qtd">${plural(g.produtos, "produto", "produtos")}</span></td></tr>`);
            });
        },
    });
    tabela.on("draw", descrever);
}

/** Texto do erro da API (400 traz a mensagem do filtro; api_get devolve só "HTTP error: 400"). */
function mensagemErro(r) {
    const texto = String(r || "");
    if (texto.includes("403")) return "Você não tem permissão para um ou mais setores escolhidos.";
    if (texto.includes("400")) return conferirNaTela() || "Confira os filtros: algum valor não é aceito.";
    return "";
}

/** As mesmas conferências da API, para avisar antes de consultar. */
function conferirNaTela(f = lerFiltrosTela()) {
    if (f.codigo_de && f.codigo_ate && Number(f.codigo_de) > Number(f.codigo_ate)) return "O código inicial é maior que o final.";
    if (f.data_de && f.data_ate && f.data_de > f.data_ate) return "A data inicial é maior que a final.";
    for (const [s, nome] of [["clientes", "dos clientes"], ["fornecedores", "dos fornecedores"]]) {
        if (!f.exibir.includes(s)) continue;
        if (!f[`${s}_de`] || !f[`${s}_ate`]) return `Informe o período ${nome} (data inicial e final).`;
        if (f[`${s}_de`] > f[`${s}_ate`]) return `A data inicial do período ${nome} é maior que a final.`;
        if ((Date.parse(f[`${s}_ate`]) - Date.parse(f[`${s}_de`])) / 86400000 > 731) return `O período ${nome} pode ter no máximo 2 anos.`;
    }
    return "";
}

/* ---------------------------------------------------------------- opções */

async function carregarOpcoes() {
    const r = await api_get("/relatorio_produtos/opcoes", {}).catch(() => null);
    if (!respostaValida(r)) toastr["error"]("Não foi possível carregar as listas da tela.");
    opcoes = respostaValida(r) ? r : {
        campos: [{ chave: "codigo", rotulo: "Código" }, { chave: "descricao", rotulo: "Descrição", fixo: true }], secoes: [], grupos: [], subgrupos: [], marcas: [],
        categorias: [], tipos: [], setores: [], locais: [], canais: [], sim_nao: [], ordens: [], agrupamentos: [], casas: { quantidade: 3, unitario: 2 }, rotulos: {}, permissoes: {},
    };
    const opcoesDe = (itens) => (itens || []).map((x) => `<option value="${escapar(x.valor)}">${escapar(x.texto)}</option>`).join("");
    $("#filtro_campos").html(opcoes.campos.filter((c) => !c.fixo).map((c) => `<option value="${c.chave}">${escapar(c.rotulo)}</option>`).join(""));
    $("#filtro_exibir").html(opcoesDe(opcoes.secoes));
    $("#filtro_agrupar").html(opcoesDe(opcoes.agrupamentos));
    $("#filtro_ordem").html(opcoesDe(opcoes.ordens));
    $("#filtro_grupo").html(opcoesDe(opcoes.grupos));
    $("#filtro_subgrupo").html(opcoesDe(opcoes.subgrupos));
    $("#filtro_marca").html(opcoesDe(opcoes.marcas));
    $("#filtro_categoria").html(opcoesDe(opcoes.categorias));
    $("#filtro_tipos").html(opcoesDe(opcoes.tipos));
    $("[data-sim-nao]").html(opcoesDe(opcoes.sim_nao));
    const variasEmpresas = new Set(opcoes.setores.map((s) => s.filial)).size > 1;
    $("#filtro_setores").html(opcoes.setores.map((s) => `<option value="${s.codigo}">${s.codigo} - ${escapar(s.nome)}${variasEmpresas ? ` (${escapar(s.empresa)})` : ""}${s.compoe_atual ? "" : " (não compõe o estoque)"}</option>`).join(""));
    $("#filtro_local").append(opcoes.locais.map((l) => `<option value="${escapar(l)}">${escapar(l)}</option>`).join(""));
    if (opcoes.canais.length) {
        $("#filtro_canal").append(opcoesDe(opcoes.canais));
        $("#grupo_canal").removeClass("d-none");
    }
    if (opcoes.rotulos && opcoes.rotulos.marca) $("#rotulo_marca").text(opcoes.rotulos.marca);
    $("#filtro_campos, #filtro_exibir, #filtro_grupo, #filtro_subgrupo, #filtro_marca, #filtro_categoria, #filtro_setores, #filtro_tipos").each(function () {
        $(this).select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: $(this).data("placeholder"), closeOnSelect: false });
    });
}

$(async function () {
    await carregarOpcoes();
    aplicarFiltros({ ...padrao(), ...(lerSalvo() || {}) });
    contarMaisFiltros();

    const recarregar = () => {
        mostrarDependentes();
        guardarFiltros();
        contarMaisFiltros();
        const problema = conferirNaTela();
        if (problema) { toastr["warning"](problema); return; }
        if (tabela) tabela.ajax.reload();
    };
    montarGrid();

    let temporizador = null;
    $("#filtro_texto, #filtro_ncm, #filtro_codigo_de, #filtro_codigo_ate").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 450); });
    $("#filtro_situacao, #filtro_exibir, #filtro_agrupar, #filtro_ordem, #filtro_grupo, #filtro_subgrupo, #filtro_marca, #filtro_categoria, #filtro_setores, "
        + "#filtro_local, #filtro_tipos, #filtro_data, #filtro_data_de, #filtro_data_ate, #filtro_lancamento, #filtro_lancamento_de, #filtro_lancamento_ate, "
        + "#filtro_promocao, #filtro_canal, #filtro_nao_integrados, #filtro_clientes_de, #filtro_clientes_ate, #filtro_fornecedores_de, #filtro_fornecedores_ate, "
        + "[data-sim-nao]").on("change", recarregar);
    // Campos mudam as colunas: monta a grid de novo
    $("#filtro_campos").on("change", () => { guardarFiltros(); montarGrid(); });

    $("#btnBuscarFornecedor, #filtro_fornecedor_texto").on("click", () => buscarFornecedor({
        titulo: "Último fornecedor",
        params: {},
        aoSelecionar: (r) => { definirFornecedor(r.codigo, textoFornecedor(r)); recarregar(); },
        aoLimpar: () => { definirFornecedor("", ""); recarregar(); },
        temValor: () => !!$("#filtro_fornecedor").val(),
    }));
    $("#btnLimparFornecedor").on("click", () => { definirFornecedor("", ""); recarregar(); });

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });
    // Com algum filtro do painel em uso (voltando à tela), o painel já abre
    if (contarMaisFiltros()) $("#btnMaisFiltros").trigger("click");

    $("#btnLimparFiltros").on("click", () => {
        aplicarFiltros(padrao());
        guardarFiltros();
        contarMaisFiltros();
        montarGrid();
        $("#filtro_texto").trigger("focus");
    });

    // Exporta todos os produtos dos filtros (campos escolhidos e seções)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const problema = conferirNaTela();
        if (problema) { toastr["warning"](problema); return; }
        const formato = $(this).data("formato");
        const atual = lerFiltrosTela();
        const nomes = {
            campos: atual.campos.join(","),
            grupo_nome: atual.grupo.length ? textoSelecionado("#filtro_grupo") : "",
            subgrupo_nome: atual.subgrupo.length ? textoSelecionado("#filtro_subgrupo") : "",
            marca_nome: atual.marca.length ? textoSelecionado("#filtro_marca") : "",
            categoria_nome: atual.categoria.length ? textoSelecionado("#filtro_categoria") : "",
            tipos_nome: atual.tipos.length ? textoSelecionado("#filtro_tipos") : "",
            fornecedor_nome: atual.fornecedor ? atual.fornecedor_texto : "",
            canal_nome: atual.canal ? textoSelecionado("#filtro_canal") : "",
        };
        const params = new URLSearchParams(Object.fromEntries(Object.entries({ ...parametros(atual), ...nomes }).filter(([, v]) => v !== "")));
        abrirExportacao({ url: `${base()}/purchase/products_report/exportar/${formato}?${params}`, formato, tabela, titulo: "Relatório de produtos" });
    });

    $("#filtro_texto").trigger("focus");
});
