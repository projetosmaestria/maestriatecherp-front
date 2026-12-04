import { criarListagem, escapar, moeda, dataBr } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { linkPermitido } from "../../helpers/permissao.js";

/*
 * Compras > Custos e preços > Desbloqueio de produtos (RecalcPrecos do desktop): 1) escolher os produtos (bloqueados por
 * padrão; filtros, filtro avançado de produtos e grid com seleção); 2) "Apenas desbloquear" ou "Desbloquear e atualizar"
 * (custo pela última compra + preços de todas as tabelas), com a opção dos compostos; prévia por produto com os valores
 * antes → depois e o ajuste manual ("Ajustar novos valores" do desktop); 3) efetivar (POST /preco/desbloqueio).
 */

const CHAVE_FILTROS = "desbloqueio_produtos_filtros";
const CHAVE_AVANCADO = "desbloqueio_produtos_filtro_avancado";
const LIMITE = 500;

let filtroAvancado = null;
let tabela = null;
let linhas = new Map();
let totalFiltrado = 0;
// Ajustes manuais por produto: { codigo: { custo, precos: { tabela: preço } } }
let ajustes = {};
let alterado = false;

/* ---------------------------------------------------------------- filtros */

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        situacao: $("#filtro_situacao").val(),
        compra_inicio: $("#filtro_compra_inicio").val(),
        compra_fim: $("#filtro_compra_fim").val(),
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function restaurarFiltros() {
    try {
        const s = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!s) return;
        $("#filtro_texto").val(s.texto || "");
        $("#filtro_situacao").val(s.situacao || "B");
        $("#filtro_compra_inicio").val(s.compra_inicio || "");
        $("#filtro_compra_fim").val(s.compra_fim || "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [{ B: "bloqueados", L: "liberados", T: "todos" }[f.situacao] || ""];
    if (f.compra_inicio || f.compra_fim) partes.push(`última compra ${f.compra_inicio ? `de ${dataBr(f.compra_inicio)}` : ""} ${f.compra_fim ? `até ${dataBr(f.compra_fim)}` : ""}`.trim());
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push(filtroAvancado.descricao());
    return partes.filter(Boolean);
}

function mostrarResumoFiltros(total) {
    totalFiltrado = total;
    const qtd = total.toLocaleString("pt-BR");
    const partes = descreverFiltros();
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "produto" : "produtos"}${partes.length ? " · " + partes.join(" · ") : ""}`);
    $("#qtd_filtrados").text(`(${qtd})`).attr("title", total > LIMITE ? `Acima de ${LIMITE}: o desbloqueio vai para segundo plano` : "");
}

/* ---------------------------------------------------------------- seleção */

const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
const alcance = () => $("input[name=alcance]:checked").val();
const modo = () => $("input[name=modo]:checked").val();

function atualizarSelecao() {
    const qtd = selecionados().length;
    $("#qtd_selecionados").text(qtd ? `(${qtd.toLocaleString("pt-BR")})` : "(nenhum)");
    $("#btnEfetivar").html(`<i class="fas fa-unlock-alt mr-1"></i> Efetivar${alcance() === "selecionados" && qtd ? ` (${qtd})` : ""}`);
}

function atualizarModo() {
    const atualizar = modo() === "atualizar";
    $("#opcao_compostos").toggleClass("d-none", !atualizar);
    desenharAjustes();
}

function desenharAjustes() {
    const lista = Object.entries(ajustes);
    if (!lista.length || modo() !== "atualizar") { $("#resumo_ajustes").empty(); return; }
    $("#resumo_ajustes").html(`
        <div class="alert alert-info py-2 mb-0">
            <i class="fas fa-pen mr-1"></i> Valores ajustados à mão em ${lista.length} produto(s):
            ${lista.map(([c, a]) => `<span class="badge badge-light border ml-1">${escapar(c)}${a.custo !== undefined ? ` · custo ${moeda(a.custo)}` : ""}${Object.keys(a.precos || {}).length ? ` · ${Object.keys(a.precos).length} preço(s)` : ""}</span>`).join("")}
            <button type="button" class="btn btn-sm btn-link" id="btnLimparAjustes">Desfazer os ajustes</button>
        </div>`);
}

/** Seleção e corpo da efetivação/exportação, com as pendências (vazio quando está tudo certo). */
function montarCorpo() {
    const pendentes = [];
    let selecao;
    if (alcance() === "filtrados") {
        selecao = { filtros: lerFiltros() };
        if (!totalFiltrado) pendentes.push({ foco: "#filtro_texto", texto: "Nenhum produto com os filtros atuais" });
    } else {
        const codigos = selecionados();
        selecao = { codigos };
        if (!codigos.length) pendentes.push({ foco: "#grid-desbloqueio", texto: "Marque os produtos na grid (caixa da primeira coluna) ou escolha \"Todos os produtos filtrados\"" });
    }
    return { corpo: { selecao, modo: modo(), compostos: $("#ajustar_compostos").is(":checked"), ajustes: modo() === "atualizar" ? ajustes : {} }, pendentes };
}

function avisarPendencias(pendentes) {
    Swal.fire({
        icon: "warning",
        title: "Falta pouco",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#3d5170",
    }).then(() => {
        const $foco = $(pendentes[0].foco);
        if ($foco.length) { $foco[0].scrollIntoView({ block: "center" }); $foco.trigger("focus"); }
    });
}

/* ---------------------------------------------------------------- prévia do produto */

const REGRAS = { PRECO: "mantém o LBV, recalcula o preço", LUCRO: "mantém o preço, recalcula o LBV" };
const numeroDigitado = (v) => {
    const t = String(v ?? "").trim();
    if (t === "") return undefined;
    const n = Number(t.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) && n >= 0 ? n : NaN;
};
const valorCampo = (n, casas = 4) => (n === undefined || n === null ? "" : Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: casas, useGrouping: false }));

function htmlPrevia(p) {
    const c = p.custo;
    const compra = c.compra;
    const ajuste = ajustes[p.codigo] || { precos: {} };
    const variacao = c.variacao === null ? "—" : `${c.variacao > 0 ? "+" : ""}${c.variacao.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
    const componentes = c.componentes
        ? `<details class="small text-left mb-2"><summary>Como o custo foi calculado (regra da transação)</summary>
            <table class="mt-1"><tbody>
                ${[["Unitário da compra", c.componentes.unitario], ["Desconto", -c.componentes.desconto], ["PIS", -c.componentes.pis], ["COFINS", -c.componentes.cofins],
                    ["ICMS", -c.componentes.icms], ["ICMS recolhido", c.componentes.recol], ["ICMS-ST", c.componentes.st], ["IPI", c.componentes.ipi],
                    ["Frete", c.componentes.frete], ["Seguro", c.componentes.seguro], ["Outras despesas", c.componentes.outras], ["DIFAL", c.componentes.difal]]
                    .filter(([, v]) => Math.abs(v || 0) > 0.0000001).map(([r, v]) => `<tr><td>${r}</td><td class="num">${moeda(v)}</td></tr>`).join("")}
                <tr><th>Custo de aquisição</th><th class="num">${moeda(c.componentes.aquisicao)}</th></tr>
                ${compra && compra.media ? `<tr><td colspan="2">Média com o estoque antes da compra (${Number(c.estoque).toLocaleString("pt-BR")}) ao custo de ${moeda(c.anterior)}</td></tr>` : ""}
                ${p.indexado === "S" ? `<tr><td colspan="2">Produto indexado: valores divididos pelo índice ${Number(p.indice).toLocaleString("pt-BR")}</td></tr>` : ""}
            </tbody></table></details>`
        : "";
    return `
        <div class="dp-previa text-left">
            <div class="dp-compra">
                <div><small class="text-muted">Situação</small><strong>${p.bloqueado === "S" ? "Bloqueado" : "Liberado"}</strong></div>
                <div><small class="text-muted">Última compra</small><strong>${compra ? `NF ${escapar(compra.nota)} · ${dataBr(compra.data)}` : "Sem compra"}</strong><small>${compra ? escapar(compra.fornecedor) : ""}</small></div>
                <div><small class="text-muted">Transação</small><strong>${compra ? escapar(compra.transacao) : "—"}</strong><small>${c.manual ? "custo manual: ajuste se precisar" : (compra && compra.media ? "custo médio pelo estoque" : (compra ? "custo pela aquisição" : ""))}</small></div>
                <div><small class="text-muted">Custo médio</small><strong>${moeda(c.atual)} → ${moeda(c.novo)}</strong><small>variação ${variacao}${c.ajustado ? " · ajustado à mão" : ""}</small></div>
            </div>
            ${componentes}
            <label class="d-flex align-items-center mb-2" for="ajuste_custo"><span class="mr-2">Novo custo</span>
                <input type="text" inputmode="decimal" id="ajuste_custo" class="form-control form-control-sm" placeholder="${valorCampo(c.calculado)}" value="${valorCampo(ajuste.custo)}" aria-label="Novo custo">
            </label>
            <table>
                <thead><tr><th>Tabela</th><th class="num">Preço atual</th><th class="num">Preço novo</th><th class="num dp-ocultar-celular">LBV</th><th class="num dp-ocultar-celular">Ponto de equilíbrio</th></tr></thead>
                <tbody>
                    ${p.tabelas.map((t) => `
                        <tr>
                            <td>${escapar(t.descricao)}<div class="grid-subtitulo">${REGRAS[t.regra] || ""}${t.base ? " · usa outra tabela como base" : ""}${t.composicao ? ` · margem adicional ${t.composicao.toLocaleString("pt-BR")}%` : ""}</div></td>
                            <td class="num">${moeda(t.antes.preco)}</td>
                            <td class="num"><input type="text" inputmode="decimal" class="form-control form-control-sm ajuste-preco" data-tabela="${t.tabela}"
                                placeholder="${valorCampo(t.depois.preco)}" value="${valorCampo(ajuste.precos && ajuste.precos[t.tabela])}" aria-label="Preço novo em ${escapar(t.descricao)}"></td>
                            <td class="num dp-ocultar-celular">${t.antes.lbv.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% → <strong>${t.depois.lbv.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%</strong></td>
                            <td class="num dp-ocultar-celular">${moeda(t.depois.pe, 2)}</td>
                        </tr>`).join("") || '<tr><td colspan="5" class="text-muted">O produto não está em nenhuma tabela de preços.</td></tr>'}
                </tbody>
            </table>
            <p class="small text-muted mt-2 mb-0">Deixe em branco para usar o valor calculado. O preço novo digitado recalcula o LBV; as tabelas que usam outra como base acompanham o preço novo da base.</p>
        </div>`;
}

async function buscarPrevia(codigo, ajuste) {
    const r = await api_requisicao("POST", "/preco/desbloqueio/previa", { selecao: { codigos: [codigo] }, modo: "atualizar", ajustes: ajuste ? { [codigo]: ajuste } : {} });
    if (!r.ok) { avisarErroApi(r, "Não foi possível montar a prévia"); return null; }
    return r.dados.itens[0] || null;
}

function lerAjusteDaPrevia() {
    const erros = [];
    const custo = numeroDigitado($("#ajuste_custo").val());
    if (Number.isNaN(custo)) erros.push("Novo custo inválido");
    const precos = {};
    $(".ajuste-preco").each(function () {
        const v = numeroDigitado($(this).val());
        if (Number.isNaN(v)) erros.push(`Preço inválido na tabela ${$(this).data("tabela")}`);
        else if (v !== undefined) precos[$(this).data("tabela")] = v;
    });
    return { ajuste: { ...(custo !== undefined ? { custo } : {}), precos }, erros };
}

async function abrirPrevia(codigo) {
    let p = await buscarPrevia(codigo, ajustes[codigo]);
    if (!p) return;
    const mostrar = () => Swal.fire({
        title: `${escapar(p.codigo)} - ${escapar(p.descricao)}`,
        html: htmlPrevia(p),
        width: 900,
        showCancelButton: true,
        showDenyButton: true,
        confirmButtonText: "Usar estes valores",
        denyButtonText: "Recalcular",
        cancelButtonText: "Fechar",
        confirmButtonColor: "#3d5170",
        denyButtonColor: "#06afa8",
        preDeny: () => {
            const { erros } = lerAjusteDaPrevia();
            if (erros.length) { Swal.showValidationMessage(erros.join("; ")); return false; }
            return true;
        },
        preConfirm: () => {
            const { erros } = lerAjusteDaPrevia();
            if (erros.length) { Swal.showValidationMessage(erros.join("; ")); return false; }
            return true;
        },
        didOpen: () => $("#ajuste_custo").trigger("focus"),
    }).then(async (r) => {
        if (r.isDismissed) return;
        const { ajuste } = lerAjusteDaPrevia();
        const vazio = ajuste.custo === undefined && !Object.keys(ajuste.precos).length;
        if (r.isDenied) {
            p = await buscarPrevia(codigo, vazio ? null : ajuste);
            if (p) { if (!vazio) ajustes[codigo] = ajuste; mostrar(); }
            return;
        }
        if (vazio) delete ajustes[codigo]; else ajustes[codigo] = ajuste;
        alterado = true;
        if ($("input[name=modo]:checked").val() !== "atualizar" && !vazio) $("#modo_atualizar").prop("checked", true).trigger("change");
        // o produto ajustado entra na seleção
        if (!vazio && tabela) {
            tabela.rows().every(function () { if (String(this.data()[0]) === String(codigo)) tabela.cell(this.index(), 0).checkboxes.select(); });
        }
        desenharAjustes();
        atualizarSelecao();
    });
    mostrar();
}

/* ---------------------------------------------------------------- efetivar */

function irParaLog() {
    try {
        const hoje = new Date();
        const dia = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
        sessionStorage.setItem("log_usuario_filtros", JSON.stringify({ texto: "desbloqueio", data_inicio: dia, data_fim: "", usuario_id: "", tabela: "cad_prod", acao: "A" }));
    } catch (e) { /* armazenamento indisponível */ }
}

async function efetivar() {
    const { corpo, pendentes } = montarCorpo();
    if (pendentes.length) return avisarPendencias(pendentes);
    const qtd = corpo.selecao.codigos ? corpo.selecao.codigos.length : totalFiltrado;
    const atualizar = corpo.modo === "atualizar";
    const confirmacao = await Swal.fire({
        icon: "question",
        title: atualizar ? "Desbloquear e atualizar?" : "Apenas desbloquear?",
        html: `<p class="mb-2"><strong>${qtd.toLocaleString("pt-BR")} produto(s)</strong> ${atualizar
            ? "terão o custo novo gravado, os preços de todas as tabelas recalculados e serão liberados."
            : "serão liberados; custo e preços continuam como estão."}</p>
            ${atualizar && corpo.compostos ? '<p class="mb-2">Os produtos compostos que usam estes produtos também terão custo e preços ajustados.</p>' : ""}
            ${atualizar && Object.keys(corpo.ajustes).length ? `<p class="mb-2">${Object.keys(corpo.ajustes).length} produto(s) com valores ajustados à mão.</p>` : ""}
            <p class="small text-muted mb-0">${qtd > LIMITE ? `Acima de ${LIMITE} produtos o desbloqueio vai para segundo plano e o sino avisa quando terminar.` : "É tudo ou nada: se algum produto falhar, nada é gravado."} Cada produto fica com o registro no histórico.</p>`,
        showCancelButton: true,
        confirmButtonText: "Efetivar",
        cancelButtonText: "Revisar",
        confirmButtonColor: "#3d5170",
        focusCancel: true,
    });
    if (!confirmacao.isConfirmed) return;
    const $botao = $("#btnEfetivar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const resultado = await api_requisicao("POST", "/preco/desbloqueio", corpo);
    $botao.prop("disabled", false);
    atualizarSelecao();
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível efetivar o desbloqueio");
    const r = resultado.dados || {};
    const base = window.base_url || "";
    Swal.fire({
        icon: r.segundo_plano ? "info" : "success",
        title: r.segundo_plano ? "Em segundo plano" : "Desbloqueio efetivado",
        html: `<p class="mb-2">${escapar(r.message)}</p>${r.compostos ? `<p class="mb-2">${r.compostos} produto(s) composto(s) ajustado(s).</p>` : ""}
            <p class="small mb-0">O que mudou em cada produto fica no histórico do cadastro e em
            <a ${linkPermitido(`${base}/param/user_log`, "log")} id="link_log_usuario">Parâmetros &gt; Log de usuário</a>.</p>`,
        confirmButtonColor: "#3d5170",
        didOpen: () => $("#link_log_usuario").on("click", irParaLog),
    });
    ajustes = {};
    alterado = false;
    desenharAjustes();
    tabela.column(0).checkboxes.deselectAll();
    tabela.ajax.reload(null, false);
    atualizarSelecao();
}

/* ---------------------------------------------------------------- tela */

$(async function () {
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Mesmo filtro avançado (e os mesmos filtros salvos) da tela de produtos
    filtroAvancado = criarFiltroAvancado({
        tela: "produtos",
        catalogo: "/produto/cadastro/filtros",
        nomeSingular: "produto",
        nomePlural: "produtos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/preco/desbloqueio", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("produtos_desbloqueio")]);
    restaurarFiltros();

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, linhas } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumoFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect", atualizarSelecao);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "produtos_desbloqueio", estado: colunasGrid, aoAplicar: montarGrid }));

    // Clique na linha (fora da caixa) ou no botão "Prévia" abre a prévia do produto
    $("#grid-desbloqueio").on("click", "#datatable-desbloqueio tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (!dados) return;
        abrirPrevia(String(dados[0]));
    });
    $("#grid-desbloqueio").on("change", "#datatable-desbloqueio input[type=checkbox]", () => setTimeout(atualizarSelecao));

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_situacao, #filtro_compra_inicio, #filtro_compra_fim").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_compra_inicio, #filtro_compra_fim").val("");
        $("#filtro_situacao").val("B");
        tabela.column(0).checkboxes.deselectAll();
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("input[name=alcance]").on("change", atualizarSelecao);
    $("input[name=modo]").on("change", atualizarModo);
    $("#resumo_ajustes").on("click", "#btnLimparAjustes", () => { ajustes = {}; desenharAjustes(); });
    $("#btnEfetivar").on("click", efetivar);
    $("#btnRecomecar").on("click", () => {
        ajustes = {};
        alterado = false;
        tabela.column(0).checkboxes.deselectAll();
        $("#modo_atualizar").prop("checked", true);
        $("#ajustar_compostos").prop("checked", false);
        $("#alcance_selecionados").prop("checked", true);
        atualizarModo();
        atualizarSelecao();
        window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // Exporta a prévia (produto a produto, até 500)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const { corpo, pendentes } = montarCorpo();
        if (pendentes.length) return avisarPendencias(pendentes);
        const qtd = corpo.selecao.codigos ? corpo.selecao.codigos.length : totalFiltrado;
        if (qtd > LIMITE) {
            Swal.fire({ icon: "info", title: "Prévia até 500 produtos", text: "Para exportar a prévia, refine os filtros ou marque até 500 produtos.", confirmButtonColor: "#3d5170" });
            return;
        }
        const formato = $(this).data("formato");
        const params = new URLSearchParams({
            selecao: JSON.stringify(corpo.selecao),
            modo: corpo.modo,
            ajustes: JSON.stringify(corpo.ajustes),
            descricao: corpo.selecao.filtros ? `todos os filtrados (${descreverFiltros().join(" · ") || "sem filtros"})` : `${qtd} produto(s) marcado(s)`,
        });
        abrirExportacao({ url: `${window.base_url || ""}/purchase/product_unlock/exportar/${formato}?${params}`, formato, total: qtd, titulo: "Prévia do desbloqueio de produtos" });
    });

    window.addEventListener("beforeunload", (e) => {
        if (alterado && Object.keys(ajustes).length) { e.preventDefault(); e.returnValue = ""; }
    });

    atualizarModo();
    atualizarSelecao();
    $("#filtro_texto").trigger("focus");
});
