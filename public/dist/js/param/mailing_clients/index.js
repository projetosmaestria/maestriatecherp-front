import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarGrid, MAX_COPIAS } from "./grid.js";
import { abrirEtiquetasMala } from "./etiquetas.js";

/*
 * Parâmetros > Mala direta de clientes (TForm_EtiqClientes do desktop, Utilitários > Etiquetas > Clientes): filtros do
 * cadastro, atividades, regiões, aniversário e compras; lista de clientes ou de sócios com o endereço escolhido;
 * cópias, quantidade e dados adicionais por linha; impressão pelo motor de etiquetas (origem CLIENTE).
 * API: GET /mala_direta/clientes(/opcoes) e POST /etiquetas/gerar, todos com a 086.01.
 */

const CHAVE_FILTROS = "mala_direta_clientes_filtros";
const SEM_ATIVIDADE = "sem";
const SEM_SUBREGIAO = "sem";
const qtd = (n) => Number(n || 0).toLocaleString("pt-BR");
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let grid = null;
let opcoes = null;
// Endereço e tipo da lista que está na grid (a impressão usa os mesmos)
let listaAtual = null;

// ------------------------------------------------------------------ filtros
// Cada item conta um filtro no selo de "Mais filtros" (de/até contam juntos)
const MAIS_FILTROS = [["#filtro_cliente"], ["#filtro_codigo_de", "#filtro_codigo_ate"], ["#filtro_vendedor"], ["#filtro_rede_grupo"], ["#filtro_forma_pagamento"],
    ["#filtro_cidade"], ["#filtro_estado"], ["#filtro_aniversario_de", "#filtro_aniversario_ate"]];

function diaMes(v) {
    const d = String(v || "").replace(/\D/g, "");
    return d.length >= 3 ? `${d.slice(0, 2)}/${d.slice(2, 4)}` : d;
}

function lerFiltros() {
    const atividades = $("#filtro_atividades").val() || [];
    const regioes = $("#filtro_regioes").val() || [];
    const f = {
        texto: $("#filtro_texto").val().trim(),
        tipo: $("#filtro_tipo").val() || "CLIENTES",
        endereco: $("#filtro_endereco").val() || "PRINCIPAL",
        ativo: $("#filtro_ativo").val() || "TODOS",
        cliente: $("#filtro_cliente").val() || "",
        codigo_de: $("#filtro_codigo_de").val() || "",
        codigo_ate: $("#filtro_codigo_ate").val() || "",
        vendedor: $("#filtro_vendedor").val() || "",
        rede_grupo: $("#filtro_rede_grupo").val() || "",
        forma_pagamento: $("#filtro_forma_pagamento").val() || "",
        cidade: $("#filtro_cidade").val() || "",
        estado: $("#filtro_estado").val() || "",
        atividades: atividades.filter((a) => a !== SEM_ATIVIDADE).join(","),
        sem_atividade: atividades.includes(SEM_ATIVIDADE) ? "S" : "",
        regioes: regioes.filter((x) => x.startsWith("r")).map((x) => x.slice(1)).join(","),
        subregioes: regioes.filter((x) => x.startsWith("s")).map((x) => x.slice(1)).join(","),
        sem_subregiao: regioes.includes(SEM_SUBREGIAO) ? "S" : "",
        pessoa: $("#filtro_pessoa").val() || "TODAS",
        aniversario_de: $("#filtro_aniversario_de").val().trim(),
        aniversario_ate: $("#filtro_aniversario_ate").val().trim(),
        compra: $("#filtro_compra").val() || "TODOS",
        compra_data: $("#filtro_compra").val() !== "TODOS" ? $("#filtro_compra_data").val() || "" : "",
        so_contatos: $("#filtro_so_contatos").is(":checked") ? "S" : "",
        nunca_faturou: $("#filtro_nunca_faturou").is(":checked") ? "S" : "",
        ordem: $("#filtro_ordem").val() || "NOME",
    };
    return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== ""));
}

/** Texto dos filtros (resumo da barra e da exportação). */
function descreverFiltros() {
    const f = lerFiltros();
    const partes = [];
    const opcaoTexto = (sel) => $(`${sel} option:selected`).map((_, o) => $(o).text()).get().join(", ");
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    if (f.cliente) partes.push(`Cliente ${$("#filtro_cliente_texto").val()}`);
    if (f.codigo_de || f.codigo_ate) partes.push(`Códigos ${f.codigo_de || "…"} a ${f.codigo_ate || "…"}`);
    if (f.vendedor) partes.push(`Vendedor ${$("#filtro_vendedor_texto").val()}`);
    if (f.rede_grupo) partes.push(`Rede ${opcaoTexto("#filtro_rede_grupo")}`);
    if (f.forma_pagamento) partes.push(`Forma de pagamento ${opcaoTexto("#filtro_forma_pagamento")}`);
    if (f.cidade || f.estado) partes.push([f.cidade, f.estado].filter(Boolean).join(" - "));
    if ((f.atividades || f.sem_atividade)) partes.push(`Atividades: ${opcaoTexto("#filtro_atividades")}`);
    if (f.regioes || f.subregioes || f.sem_subregiao) partes.push(`Regiões: ${opcaoTexto("#filtro_regioes")}`);
    if (f.ativo !== "TODOS") partes.push(f.ativo === "S" ? "Ativos" : "Inativos");
    if (f.pessoa !== "TODAS" && f.tipo !== "SOCIOS") partes.push(f.pessoa === "FISICA" ? "Pessoa física" : "Pessoa jurídica");
    if (f.aniversario_de || f.aniversario_ate) partes.push(`Aniversário ${f.aniversario_de || "01/01"} a ${f.aniversario_ate || "31/12"}`);
    if (f.compra !== "TODOS" && f.compra_data) partes.push(`${f.compra === "COMPROU_APOS" ? "Comprou a partir de" : "Não comprou depois de"} ${f.compra_data.split("-").reverse().join("/")}`);
    if (f.so_contatos) partes.push("Só contatos");
    if (f.nunca_faturou) partes.push("Nunca faturou");
    return partes;
}

function contarMaisFiltros() {
    let n = MAIS_FILTROS.filter((grupo) => grupo.some((s) => String($(s).val() || "").trim() !== "")).length;
    n += ($("#filtro_atividades").val() || []).length ? 1 : 0;
    n += ($("#filtro_regioes").val() || []).length ? 1 : 0;
    n += $("#filtro_pessoa").val() !== "TODAS" ? 1 : 0;
    n += $("#filtro_compra").val() !== "TODOS" ? 1 : 0;
    n += $("#filtro_so_contatos").is(":checked") ? 1 : 0;
    n += $("#filtro_nunca_faturou").is(":checked") ? 1 : 0;
    $("#qtd_mais_filtros").text(n).toggleClass("d-none", !n);
    $("#resumo_filtros").text(descreverFiltros().join(" · "));
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({
            ...lerFiltros(), atividades_sel: $("#filtro_atividades").val() || [], regioes_sel: $("#filtro_regioes").val() || [],
            cliente_texto: $("#filtro_cliente_texto").val(), vendedor_texto: $("#filtro_vendedor_texto").val(), compra_data_sel: $("#filtro_compra_data").val(),
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function mostrarBusca(campo, codigo, texto) {
    $(`#filtro_${campo}`).val(codigo || "");
    $(`#filtro_${campo}_texto`).val(codigo ? texto : "");
    const nome = campo.charAt(0).toUpperCase() + campo.slice(1);
    $(`#btnLimpar${nome}`).toggleClass("d-none", !codigo);
}

function restaurarFiltros() {
    let s = null;
    try { s = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { s = null; }
    if (!s) return false;
    $("#filtro_texto").val(s.texto || "");
    ["tipo", "endereco", "ativo", "pessoa", "compra", "ordem", "rede_grupo", "forma_pagamento", "estado", "codigo_de", "codigo_ate", "aniversario_de", "aniversario_ate"]
        .forEach((c) => { if (s[c] !== undefined) $(`#filtro_${c}`).val(s[c]); });
    if (s.cidade) $("#filtro_cidade").val(s.cidade).trigger("change.select2");
    $("#filtro_atividades").val(s.atividades_sel || []).trigger("change.select2");
    $("#filtro_regioes").val(s.regioes_sel || []).trigger("change.select2");
    mostrarBusca("cliente", s.cliente, s.cliente_texto);
    mostrarBusca("vendedor", s.vendedor, s.vendedor_texto);
    $("#filtro_compra_data").val(s.compra_data_sel || "").prop("disabled", $("#filtro_compra").val() === "TODOS");
    $("#filtro_so_contatos").prop("checked", s.so_contatos === "S");
    $("#filtro_nunca_faturou").prop("checked", s.nunca_faturou === "S");
    return true;
}

function limparFiltros() {
    $("#filtros-mala")[0].reset();
    $("#painel_mais_filtros").find("input[type=number], input[type=text], input[type=date]").val("");
    $("#filtro_tipo").val("CLIENTES");
    $("#filtro_endereco").val("PRINCIPAL");
    $("#filtro_ativo").val("TODOS");
    $("#filtro_pessoa").val("TODAS");
    $("#filtro_compra").val("TODOS");
    $("#filtro_compra_data").prop("disabled", true);
    $("#filtro_ordem").val("NOME");
    $("#filtro_rede_grupo, #filtro_forma_pagamento, #filtro_estado").val("");
    $("#filtro_cidade").val("").trigger("change.select2");
    $("#filtro_atividades, #filtro_regioes").val([]).trigger("change.select2");
    $("#filtro_so_contatos, #filtro_nunca_faturou").prop("checked", false);
    mostrarBusca("cliente", "", "");
    mostrarBusca("vendedor", "", "");
    try { sessionStorage.removeItem(CHAVE_FILTROS); } catch (e) { /* armazenamento indisponível */ }
    contarMaisFiltros();
}

// ------------------------------------------------------------------ opções
const opcao = (valor, texto) => `<option value="${escapar(valor)}">${escapar(texto)}</option>`;

function preencherOpcoes(o) {
    $("#filtro_rede_grupo").append(o.redes_grupos.map((r) => opcao(r.codigo, `${r.numero} - ${r.nome}`)).join(""));
    $("#filtro_forma_pagamento").append(o.formas_pagamento.map((r) => opcao(r.codigo, `${r.numero} - ${r.nome}`)).join(""));
    $("#filtro_cidade").append(o.cidades.map((c) => opcao(c, c)).join(""));
    $("#filtro_estado").append(o.estados.map((e) => opcao(e, e)).join(""));
    $("#filtro_atividades").html(opcao(SEM_ATIVIDADE, "Sem atividade") + o.atividades.map((a) => opcao(a.codigo, `${a.codigo} - ${a.nome}`)).join(""));
    const grupos = o.regioes.map((r) => `<optgroup label="${escapar(r.nome)}">${opcao(`r${r.codigo}`, `${r.nome} (toda a região)`)}${r.subregioes.map((s) => opcao(`s${s.codigo}`, s.nome)).join("")}</optgroup>`).join("");
    const orfas = o.subregioes_sem_regiao.length ? `<optgroup label="Sem região">${o.subregioes_sem_regiao.map((s) => opcao(`s${s.codigo}`, s.nome)).join("")}</optgroup>` : "";
    $("#filtro_regioes").html(opcao(SEM_SUBREGIAO, "Sem sub-região") + grupos + orfas);
    const select2 = (sel, extra = {}) => $(sel).select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: $(sel).data("placeholder") || "Todas", allowClear: true, ...extra });
    select2("#filtro_atividades", { closeOnSelect: false });
    select2("#filtro_regioes", { closeOnSelect: false });
    select2("#filtro_cidade", { placeholder: "Todas" });
}

// ------------------------------------------------------------------ lista
function atualizarResumo() {
    const c = grid.contagem();
    if (!listaAtual) return;
    const nome = listaAtual.tipo === "SOCIOS" ? ["sócio", "sócios"] : ["cliente", "clientes"];
    $("#mala_resumo").html(`<b>${qtd(c.total)}</b> ${c.total === 1 ? nome[0] : nome[1]} na lista · <b>${qtd(c.marcados)}</b> marcado${c.marcados === 1 ? "" : "s"} · ${qtd(c.etiquetas)} etiqueta${c.etiquetas === 1 ? "" : "s"} (com as cópias)`);
    $("#btnImprimirEtiquetas").prop("disabled", !c.marcados);
    $("#btnPreencherMarcados").prop("disabled", !c.marcados);
}

async function listar(filtros) {
    const params = new URLSearchParams(filtros).toString();
    return api_requisicao("GET", `/mala_direta/clientes?${params}`);
}

async function pesquisar() {
    const filtros = lerFiltros();
    guardarFiltros();
    contarMaisFiltros();
    const r = await listar(filtros);
    if (!r.ok) return avisarErroApi(r, "Não foi possível listar os clientes");
    listaAtual = { tipo: r.dados.filtros.tipo, endereco: r.dados.filtros.endereco, filtros };
    grid.trocar(r.dados.data, listaAtual.tipo === "SOCIOS");
    atualizarResumo();
    (r.dados.avisos || []).forEach((a) => toastr["warning"](a));
    if (!r.dados.total) toastr["info"]("Nenhum cliente atende aos filtros.");
}

/** Acrescenta um cliente (ou os sócios dele) sem os filtros, como o "Cliente" + Enter do desktop. */
function acrescentarCliente() {
    if (!listaAtual) listaAtual = { tipo: $("#filtro_tipo").val() || "CLIENTES", endereco: $("#filtro_endereco").val() || "PRINCIPAL", filtros: {} };
    buscarCliente({
        titulo: "Acrescentar cliente à lista",
        params: {},
        aoSelecionar: async (c) => {
            const r = await listar({ cliente: c.codigo, tipo: listaAtual.tipo, endereco: listaAtual.endereco });
            if (!r.ok) return avisarErroApi(r, "Não foi possível acrescentar o cliente");
            if (!r.dados.data.length) {
                return toastr["info"](listaAtual.tipo === "SOCIOS" ? `${textoCliente(c)} não tem sócios cadastrados.` : `${textoCliente(c)} não foi encontrado.`);
            }
            if (!grid.linhas().length) grid.trocar([], listaAtual.tipo === "SOCIOS");
            const n = grid.acrescentar(r.dados.data);
            toastr[n ? "success" : "info"](n ? `${textoCliente(c)} acrescentado à lista.` : `${textoCliente(c)} já está na lista.`);
            atualizarResumo();
        },
    });
}

async function preencherMarcados() {
    const r = await Swal.fire({
        title: "Preencher nos marcados",
        html: `
            <p class="small text-muted">Os campos em branco ficam como estão em cada linha.</p>
            <div class="form-row text-left">
                <div class="form-group col-6"><label for="pm_copias">Cópias</label><input type="number" id="pm_copias" class="form-control" min="1" max="${MAX_COPIAS}"></div>
                <div class="form-group col-6"><label for="pm_quantidade">Quantidade</label><input type="number" id="pm_quantidade" class="form-control" min="0" max="9999"></div>
                ${[1, 2, 3].map((n) => `<div class="form-group col-12"><label for="pm_dados${n}">Dados adicionais ${n}</label><input type="text" id="pm_dados${n}" class="form-control" maxlength="200"></div>`).join("")}
            </div>`,
        focusConfirm: false, showCancelButton: true, confirmButtonText: "Preencher", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
        preConfirm: () => {
            const n = (id, min, max) => {
                const v = $(id).val().trim();
                if (v === "") return null;
                const x = parseInt(v, 10);
                return Number.isFinite(x) ? Math.min(Math.max(x, min), max) : null;
            };
            const t = (id) => ($(id).val() === "" ? null : $(id).val().slice(0, 200));
            return { copias: n("#pm_copias", 1, MAX_COPIAS), quantidade: n("#pm_quantidade", 0, 9999), dados: [t("#pm_dados1"), t("#pm_dados2"), t("#pm_dados3")] };
        },
    });
    if (r.isConfirmed) grid.preencherMarcados(r.value);
}

function imprimir() {
    const registros = grid.registros();
    const c = grid.contagem();
    const nome = listaAtual.tipo === "SOCIOS" ? "sócio" : "cliente";
    const endereco = { PRINCIPAL: "endereço principal", COBRANCA: "endereço de cobrança", ENTREGA: "endereço de entrega" }[listaAtual.endereco];
    abrirEtiquetasMala({
        registros,
        malaDireta: { endereco: listaAtual.endereco, tipo: listaAtual.tipo },
        descricao: `${qtd(c.marcados)} ${nome}${c.marcados === 1 ? "" : "s"} marcado${c.marcados === 1 ? "" : "s"} · ${endereco}`,
    });
}

function exportar(formato) {
    const filtros = listaAtual ? listaAtual.filtros : lerFiltros();
    const params = new URLSearchParams({ ...filtros, filtros_texto: descreverFiltros().join(" · ") }).toString();
    abrirExportacao({ url: `${base_url}/param/mailing_clients/exportar/${formato}?${params}`, formato, total: grid.contagem().total, titulo: "Mala direta de clientes" });
}

// ------------------------------------------------------------------ início
$(async function () {
    grid = criarGrid({ aoMudar: atualizarResumo });

    const r = await api_requisicao("GET", "/mala_direta/clientes/opcoes");
    if (!r.ok) return avisarErroApi(r, "Não foi possível abrir a mala direta");
    opcoes = r.dados;
    preencherOpcoes(opcoes);
    const restaurados = restaurarFiltros();
    contarMaisFiltros();
    // Filtros restaurados no painel: ele já abre mostrando
    if (restaurados && Number($("#qtd_mais_filtros").text()) > 0) $("#painel_mais_filtros").removeClass("d-none");

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto);
    });
    $("#btnPesquisar").on("click", pesquisar);
    $("#filtro_texto").on("keydown", (e) => { if (e.key === "Enter") pesquisar(); });
    $("#painel_mais_filtros").on("keydown", "input", (e) => { if (e.key === "Enter") pesquisar(); });
    $("#btnLimparFiltros").on("click", limparFiltros);
    // Listar, endereço e ativos mudam a lista na hora quando já houve uma pesquisa
    $("#filtro_tipo, #filtro_endereco, #filtro_ativo").on("change", () => { contarMaisFiltros(); if (listaAtual) pesquisar(); });
    $("#painel_mais_filtros").on("change", "select, input", contarMaisFiltros);
    $("#filtro_compra").on("change", function () {
        const ligado = this.value !== "TODOS";
        $("#filtro_compra_data").prop("disabled", !ligado);
        if (ligado) $("#filtro_compra_data").trigger("focus");
    });
    $("#filtro_aniversario_de, #filtro_aniversario_ate").on("input", function () { this.value = diaMes(this.value); });

    $("#btnBuscarCliente, #filtro_cliente_texto").on("click", () => buscarCliente({
        titulo: "Filtrar pelo cliente", params: {},
        aoSelecionar: (c) => { mostrarBusca("cliente", c.codigo, textoCliente(c)); contarMaisFiltros(); },
        aoLimpar: () => { mostrarBusca("cliente", "", ""); contarMaisFiltros(); },
        temValor: () => !!$("#filtro_cliente").val(),
    }));
    $("#btnLimparCliente").on("click", () => { mostrarBusca("cliente", "", ""); contarMaisFiltros(); });
    $("#btnBuscarVendedor, #filtro_vendedor_texto").on("click", () => buscarColaborador({
        titulo: "Filtrar pelo vendedor", params: {},
        aoSelecionar: (c) => { mostrarBusca("vendedor", c.codigo, textoColaborador(c)); contarMaisFiltros(); },
        aoLimpar: () => { mostrarBusca("vendedor", "", ""); contarMaisFiltros(); },
        temValor: () => !!$("#filtro_vendedor").val(),
    }));
    $("#btnLimparVendedor").on("click", () => { mostrarBusca("vendedor", "", ""); contarMaisFiltros(); });

    $("#btnAdicionarCliente").on("click", acrescentarCliente);
    $("#btnPreencherMarcados").on("click", preencherMarcados);
    $("#btnImprimirEtiquetas").on("click", imprimir);
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });
});
