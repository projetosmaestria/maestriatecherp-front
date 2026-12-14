import { criarListagem, rotaLead, textoStatus, seloOrigem, dataHora, itensMais } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, dataBr } from "../../helpers/acoes_registro.js";
import { avisoPermissao, linkPermitido } from "../../helpers/permissao.js";
import { seloCor } from "../leads/utils/comum.js";

/*
 * CRM e BI > Histórico de leads (443 - Histórico de Leads; TFRM_ConsultaAuditoriaLeads do desktop): consulta das notas
 * e do histórico automático de todos os leads, com filtros na barra (busca, período do registro, origem, contato
 * telefônico, usuário, evento, mídia e estratégia), filtro avançado, colunas escolhidas pelo usuário, exportação e a
 * prévia com a mensagem completa (clique na linha). Duplo clique, Enter ou "Abrir lead" abre o lead (191.01).
 */

const TELA = "crm_leads_historico";
const CHAVE_FILTROS = `${TELA}_filtros`;
const CHAVE_AVANCADO = `${TELA}_filtro_avancado`;
const SELECTS = ["tipo", "contato_telefonico", "usuario", "evento", "midia", "estrategia"];
let filtroAvancado = null;
// Linhas já carregadas (prévia e ações do menu sem ir de novo à API)
const linhas = new Map();

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim(), data_de: $("#filtro_data_de").val(), data_ate: $("#filtro_data_ate").val() };
    SELECTS.forEach((c) => { f[c] = $("#filtro_" + c).val() || ""; });
    return f;
}

function lerFiltros() {
    const filtros = Object.fromEntries(Object.entries(lerFiltrosRapidos()).filter(([, v]) => v !== ""));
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
    let f = null;
    try { f = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { /* armazenamento indisponível */ }
    f = f || {};
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_data_de").val(f.data_de || "");
    $("#filtro_data_ate").val(f.data_ate || "");
    SELECTS.forEach((c) => $("#filtro_" + c).val(f[c] !== undefined ? String(f[c]) : ""));
}

const textoSelecionado = (c) => ($("#filtro_" + c).val() ? $(`#filtro_${c} option:selected`).text() : "");

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.data_de || f.data_ate) partes.push(`registro ${f.data_de ? `de ${dataBr(f.data_de)} ` : ""}${f.data_ate ? `até ${dataBr(f.data_ate)}` : ""}`.trim());
    if (f.tipo) partes.push(f.tipo === "manual" ? "só notas" : "só automáticos");
    if (f.contato_telefonico) partes.push(f.contato_telefonico === "S" ? "com contato telefônico" : "sem contato telefônico");
    ["usuario", "evento", "midia", "estrategia"].forEach((c) => { if (f[c]) partes.push(textoSelecionado(c)); });
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} registro${total === 1 ? "" : "s"}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
}

/* ---------- prévia ---------- */

async function carregarRegistro(codigo) {
    if (linhas.has(String(codigo))) return linhas.get(String(codigo));
    const r = await api_get("/crm_lead_historico/", { ids: codigo, limit: 1, offset: 0 });
    const linha = r && Array.isArray(r.data) ? r.data[0] : null;
    if (!linha) throw { status: 404, mensagem: "Registro não encontrado (ou o lead não está visível para você)." };
    linhas.set(String(linha.codigo), linha);
    return linha;
}

const linhaPd = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");

function desenharRegistro(r) {
    const status = textoStatus(r.status);
    const selos = [seloOrigem(r), status ? `<span class="badge badge-light border">${escapar(status)}</span>` : "",
        r.contato_telefonico === "S" ? '<span class="badge badge-success"><i class="fas fa-phone mr-1"></i>Contato telefônico</span>' : ""].filter(Boolean).join(" ");
    const corpo = `
        <div class="mb-2 d-flex flex-wrap" style="gap:.35rem">${selos}</div>
        <div class="pd-secao">
            <h6>Mensagem</h6>
            <div class="border rounded p-2 bg-light historico-mensagem-completa" style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:40vh;overflow:auto">${escapar(r.mensagem) || '<span class="text-muted">Sem texto.</span>'}</div>
        </div>
        <div class="pd-secao">
            <h6>Registro</h6>
            ${linhaPd("Data e hora", dataHora(r))}
            ${linhaPd("Usuário", escapar(r.usuario))}
            ${linhaPd("Situação / tipo", escapar(status))}
            ${linhaPd("Alteração", dataBr(r.data_alteracao))}
            ${linhaPd("Código", escapar(r.codigo))}
        </div>
        <div class="pd-secao">
            <h6>Lead</h6>
            ${linhaPd("Lead", `${escapar(r.lead_nome)} <span class="text-muted">(nº ${escapar(r.lead_id)})</span>`)}
            ${linhaPd("Estratégia", escapar(r.estrategia))}
            ${linhaPd("Fase atual", r.fase ? seloCor(r.fase, r.fase_cor) : "")}
            ${linhaPd("Evento", escapar(r.evento))}
            ${linhaPd("Mídia", escapar(r.midia))}
        </div>`;
    const rodape = `
        <a ${linkPermitido(rotaLead(r.lead_id), "lead")} class="btn btn-primary"><i class="fas fa-external-link-alt mr-1"></i>Abrir lead</a>
        <div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${itensMais(r)}</div>
        </div>`;
    return {
        titulo: escapar(r.lead_nome || `Lead ${r.lead_id}`),
        subtitulo: `${dataHora(r) || "Sem data"} · ${escapar(r.usuario || "Usuário não informado")}`,
        corpo,
        rodape,
    };
}

async function copiarMensagem(r) {
    const texto = String(r.mensagem || "");
    try {
        await navigator.clipboard.writeText(texto);
        toastr["success"]("Mensagem copiada.");
    } catch (e) {
        Swal.fire({ title: "Copie a mensagem", input: "textarea", inputValue: texto, confirmButtonText: "Fechar" });
    }
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo do registro ou do lead, salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/crm_lead_historico/filtros",
        nomeSingular: "registro",
        nomePlural: "registros",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/crm_lead_historico/", { ...lerFiltros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [catalogo, , colunasGrid] = await Promise.all([
        api_get("/crm_lead_historico/filtros", {}).catch(() => null),
        filtroAvancado.restaurar(lerAvancadoSalvo()),
        carregarColunasGrid(TELA),
    ]);
    // Listas dos filtros: as opções do catálogo do filtro avançado (usuários, eventos, mídias e estratégias)
    const campos = catalogo && Array.isArray(catalogo.campos) ? catalogo.campos : [];
    if (!campos.length) toastr["warning"]("Não foi possível carregar as listas dos filtros. Recarregue a página.");
    [["usuario", "usuario"], ["evento", "evento"], ["midia", "midia"], ["estrategia", "estrategia"]].forEach(([filtro, campo]) => {
        const c = campos.find((x) => x.campo === campo);
        (c && c.opcoes ? c.opcoes : []).forEach((o) => $("#filtro_" + filtro).append(new Option(String(o.texto ?? "").trim(), o.valor)));
    });
    restaurarFiltros();

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros,
            aoCarregar: (total, lista) => {
                lista.forEach((r) => linhas.set(String(r.codigo), r));
                descreverFiltros(total);
            },
            colunas: colunasEscolhidas(colunasGrid),
        }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(SELECTS.map((c) => "#filtro_" + c).join(", ") + ", #filtro_data_de, #filtro_data_ate").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_data_de, #filtro_data_ate").val("");
        SELECTS.forEach((c) => $("#filtro_" + c).val(""));
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: o clique na linha mostra a mensagem completa; duplo clique ou Enter abre o lead (191.01)
    const painel = criarPainelDetalhe({ chave: TELA, carregar: carregarRegistro, desenhar: desenharRegistro });
    const abrirLead = (codigo) => {
        const r = linhas.get(String(codigo));
        if (!r) return;
        const aviso = avisoPermissao("lead");
        if (aviso) {
            $(`<a href="#" data-sem-permissao="${escapar(aviso)}"></a>`).appendTo("body").trigger("click").remove();
            return;
        }
        location.href = rotaLead(r.lead_id);
    };
    ligarPreviaGrid({ painel, container: "#datatable-list-historico", grid: "#datatable-historico-lista", tabela: () => tabela, abrir: abrirLead });

    // Mais ações (linha da grid e rodapé da prévia)
    $(document).on("click", "[data-acao-historico]", async function (e) {
        e.preventDefault();
        const r = linhas.get(String($(this).data("codigo")));
        if (!r) return;
        const acao = $(this).data("acao-historico");
        if (acao === "abrir_lead") location.href = rotaLead(r.lead_id);
        if (acao === "copiar") copiarMensagem(r);
        if (acao === "so_lead") {
            // Filtro avançado "Código do lead = N" (aparece na etiqueta e pode ser retirado)
            await filtroAvancado.restaurar({ aplicado: { op: "E", itens: [{ campo: "lead_codigo", operador: "igual", valor: String(r.lead_id) }] }, carregado: null });
            painel.fechar();
            recarregar();
        }
    });

    // Exporta com os filtros e a ordem atuais da grid (ou só os selecionados)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const filtros = lerFiltros();
        const selecionados = tabela.column(0).checkboxes.selected().toArray().map(String);
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (selecionados.length) extras.ids = selecionados.join(",");
        ["usuario", "evento", "midia", "estrategia"].forEach((c) => { if (filtros[c]) extras[c + "_texto"] = textoSelecionado(c); });
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "data_hora", direcao });
        abrirExportacao({
            url: `${window.base_url || ""}/crm/leads_historico/exportar/${formato}?${params}`,
            formato, tabela, total: selecionados.length || null, titulo: "Histórico de leads",
        });
    });

    $("#filtro_texto").trigger("focus");
});
