import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaCliente, nomeCliente } from "../../helpers/buscas/cliente.js";
import { configBuscaFornecedor, nomeFornecedor } from "../../helpers/buscas/fornecedor.js";
import { verOrigem } from "./acoes.js";

/*
 * Financeiro > Recebimentos / Pagamentos > Agrupar/desmembrar (TForm_AgrupaDuplicata do SAX desktop).
 * 1) marca os títulos de origem; 2) juros/multa/desconto; 3) parcelas novas (geradas pela API como o desktop e editáveis);
 * 4) dados das contas novas; 5) só no pagar, o rateio das parcelas. A API (/agrupamento_titulos/{R|P}) confere tudo de novo
 * ao gravar (422 com a lista; 409 se algum título mudou) e registra o log de auditoria.
 */

const $tela = $("#tela_agrupamento");
const TIPO = String($tela.data("tipo") || "R");
const RECEBER = TIPO === "R";
const API = `/agrupamento_titulos/${TIPO}`;
const urlBase = () => window.base_url || "";

const estado = {
    titulos: [],
    marcados: new Set(),
    parcelas: [],
    rateio: [],
    rateioTocado: false,
    parametros: {},
    tipos: [],
    series: [],
    avisados: new Set(),
};

// ---------- formatação ----------

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const valorTexto = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    return parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}
const dataIso = (d) => { const t = String(d || "").slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(t) && t > "1900-01-01" ? t : ""; };
const dataBr = (d) => (dataIso(d) ? dataIso(d).split("-").reverse().join("/") : "");
const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const diaSemana = (iso) => (dataIso(iso) ? new Date(`${iso}T12:00:00`).getDay() : -1);
const fimDeSemana = (iso) => [0, 6].includes(diaSemana(iso));
function hoje() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const competenciaDe = (iso) => (dataIso(iso) ? `${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

async function obter(url) {
    const r = await api_requisicao("GET", url);
    if (!r.ok) throw r;
    return r.dados;
}

// ---------- campos de busca ----------

function campoBusca(id, { valor, texto }) {
    const $t = $(`#${id}-texto`);
    $(`#${id}_id`).val(valor ?? "");
    $t.text(texto || $t.data("vazio") || "").toggleClass("text-muted", !texto).removeClass("is-invalid");
    $(`#${id}-limpar`).toggleClass("d-none", !valor);
}
const valorCampo = (id) => parseInt($(`#${id}_id`).val(), 10) || 0;

function configCampo(id, formatar, depois) {
    return {
        aoSelecionar: (r) => { campoBusca(id, formatar(r)); if (depois) depois(r); },
        aoLimpar: () => { campoBusca(id, { valor: "", texto: "" }); if (depois) depois(null); },
        temValor: () => !!$(`#${id}_id`).val(),
    };
}

const nomePessoa = (r) => (RECEBER ? nomeCliente(r) : nomeFornecedor(r));
const configPessoa = (titulo) => (RECEBER ? configBuscaCliente({ titulo }) : configBuscaFornecedor({ titulo }));
const buscaPlano = (titulo) => ({
    titulo, endpoint: "/plano_financeiro/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
    item: (r) => ({
        codigo: r.codigo, titulo: r.nome, subtitulo: r.cod_contabil || "",
        selo: r.receita_despesa === "R" ? { texto: "Receita", cor: "success" } : r.receita_despesa === "D" ? { texto: "Despesa", cor: "danger" } : null,
    }),
});
const buscaCentro = () => ({ titulo: "Centro de custo", endpoint: "/centro_custo/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }) });
const comCodigo = (r, nome) => ({ valor: r.codigo, texto: `${r.codigo} - ${nome}` });

const BUSCAS = {
    filtro_pessoa: () => abrirBusca({ ...configPessoa($tela.data("pessoa")), ...configCampo("filtro_pessoa", (r) => comCodigo(r, nomePessoa(r)), () => carregarTitulos()) }),
    filtro_plano: () => abrirBusca({ ...buscaPlano("Plano financeiro"), ...configCampo("filtro_plano", (r) => comCodigo(r, r.nome), () => carregarTitulos()) }),
    pessoa: () => abrirBusca({ ...configPessoa($tela.data("pessoa")), ...configCampo("pessoa", (r) => comCodigo(r, nomePessoa(r))) }),
    plano: () => abrirBusca({ ...buscaPlano("Plano financeiro das contas novas"), ...configCampo("plano", (r) => comCodigo(r, r.nome)) }),
    centro: () => abrirBusca({ ...buscaCentro(), ...configCampo("centro", (r) => comCodigo(r, r.nome)) }),
    vendedor: () => abrirBusca({
        titulo: "Vendedor", endpoint: "/colaborador/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.apelido || "", detalhes: [{ icone: "fa-envelope", texto: r.email }] }),
        ...configCampo("vendedor", (r) => comCodigo(r, r.nome)),
    }),
    rt_plano: () => abrirBusca({ ...buscaPlano("Plano financeiro do rateio"), ...configCampo("rt_plano", (r) => comCodigo(r, r.nome)) }),
    rt_centro: () => abrirBusca({ ...buscaCentro(), ...configCampo("rt_centro", (r) => comCodigo(r, r.nome)) }),
    rt_projeto: () => abrirBusca({
        titulo: "Projeto", endpoint: "/projeto/", params: { ativo: "S" }, placeholder: "Descrição do projeto", ordem: { campo: "id_projeto", ordem: "desc" },
        item: (r) => ({ codigo: r.id_projeto, titulo: r.descricao }),
        ...configCampo("rt_projeto", (r) => ({ valor: r.id_projeto, texto: `${r.id_projeto} - ${r.descricao}` }), () => campoBusca("rt_atividade", { valor: "", texto: "" })),
    }),
    rt_atividade: () => {
        const projeto = valorCampo("rt_projeto");
        if (!projeto) return toastr["info"]("Escolha o projeto antes da atividade.");
        abrirBusca({
            titulo: `Atividades do projeto ${projeto}`, endpoint: "/projeto_atividade/", params: () => ({ id_projeto: projeto }), placeholder: "Descrição da atividade",
            ordem: { campo: "id_atividade", ordem: "desc" }, item: (r) => ({ codigo: r.id_atividade, titulo: r.descricao }),
            ...configCampo("rt_atividade", (r) => ({ valor: r.id_atividade, texto: `${r.id_atividade} - ${r.descricao}` })),
        });
    },
};

function ligarBuscas() {
    Object.entries(BUSCAS).forEach(([id, abrir]) => {
        if (!$(`#${id}-buscar`).length) return;
        $(`#${id}-buscar`).on("click", abrir);
        $(`#${id}-texto`).on("click keydown", (e) => {
            if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            abrir();
        });
        $(`#${id}-limpar`).on("click", () => {
            campoBusca(id, { valor: "", texto: "" });
            if (id.startsWith("filtro_")) carregarTitulos();
            if (id === "rt_projeto") campoBusca("rt_atividade", { valor: "", texto: "" });
        });
        campoBusca(id, { valor: "", texto: "" });
    });
}

// ---------- listas (empresas, tipos, séries) ----------

async function carregarListas() {
    const [e, t, s] = await Promise.all([
        api_requisicao("GET", "/empresa/?situacao=A&limit=100&offset=0"),
        api_requisicao("GET", `/tipo_recebimento/?ativo=S&limit=300&offset=0&ordem=${encodeURIComponent(JSON.stringify([{ campo: "nome", ordem: "asc" }]))}`),
        api_requisicao("GET", "/serie/?limit=300&offset=0"),
    ]);
    const empresas = e.ok && Array.isArray(e.dados && e.dados.data) ? e.dados.data : [];
    estado.tipos = t.ok && Array.isArray(t.dados && t.dados.data) ? t.dados.data : [];
    estado.series = s.ok && Array.isArray(s.dados && s.dados.data) ? s.dados.data : [];
    const opcoes = empresas.map((x) => `<option value="${escapar(x.codigo)}">${escapar(`${x.codigo} - ${x.nome_fantasia || x.razao_social}`)}</option>`).join("");
    $("#filtro_filial").html(`<option value="">Todas</option>${opcoes}`);
    $("#filial").html(`<option value="">Selecione</option>${opcoes}`);
    if (empresas.length === 1) $("#filial").val(empresas[0].codigo);
    $("#filtro_tipo").html(`<option value="">Todos</option>${estado.tipos.map((x) => `<option value="${escapar(x.codigo)}">${escapar(x.nome)}</option>`).join("")}`);
    preencherListasDaEmpresa();
}

// Tipos de recebimento/pagamento e séries são por empresa
function preencherListasDaEmpresa(tipoSelecionado, serieSelecionada) {
    const filial = String($("#filial").val() || "");
    const tipoAtual = String(tipoSelecionado ?? $("#tipo_recebimento").val() ?? "");
    const tipos = estado.tipos.filter((x) => !filial || !x.filial || String(x.filial) === filial || String(x.codigo) === tipoAtual);
    $("#tipo_recebimento").html(`<option value="">Selecione</option>${tipos.map((x) => `<option value="${escapar(x.codigo)}">${escapar(x.nome)}</option>`).join("")}`).val(tipoAtual);
    if (tipoAtual && !tipos.some((x) => String(x.codigo) === tipoAtual)) $("#tipo_recebimento").append(`<option value="${escapar(tipoAtual)}">Tipo ${escapar(tipoAtual)}</option>`).val(tipoAtual);
    const serieAtual = String(serieSelecionada ?? $("#serie").val() ?? "0");
    const series = estado.series.filter((x) => !filial || String(x.filial) === filial || String(x.codigo) === serieAtual);
    $("#serie").html(`<option value="0">(Nenhuma)</option>${series.map((x) => `<option value="${escapar(x.codigo)}">${escapar(x.nome)}</option>`).join("")}`).val(serieAtual || "0");
    atualizarAjudaAcrescimo();
}

function atualizarAjudaAcrescimo() {
    if (!RECEBER) return;
    const t = estado.tipos.find((x) => String(x.codigo) === String($("#tipo_recebimento").val()));
    const acrescimo = t ? Number(t.acrescimo) || 0 : 0;
    $("#ajuda_acrescimo").text(acrescimo > 0 ? `Cada título novo recebe o acréscimo de ${moeda(acrescimo)} deste tipo.` : "");
}

// ---------- 1. títulos de origem ----------

function filtros() {
    const p = new URLSearchParams();
    const add = (k, v) => { if (v) p.set(k, v); };
    add("pessoa", valorCampo("filtro_pessoa"));
    add("plano", valorCampo("filtro_plano"));
    add("tipo_recebimento", $("#filtro_tipo").val());
    add("vencimento_inicial", $("#filtro_vencimento_inicial").val());
    add("vencimento_final", $("#filtro_vencimento_final").val());
    add("filial", $("#filtro_filial").val());
    return p.toString();
}

let carregando = 0;
async function carregarTitulos() {
    const pedido = ++carregando;
    $("#grid_titulos tbody").html('<tr><td colspan="7" class="text-center text-muted py-4"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</td></tr>');
    let d;
    try { d = await obter(`${API}/titulos?${filtros()}`); } catch (r) {
        if (pedido !== carregando) return;
        $("#grid_titulos tbody").html('<tr><td colspan="7" class="text-center text-danger py-4">Não foi possível carregar os títulos.</td></tr>');
        return avisarErroApi(r, "Não foi possível carregar os títulos");
    }
    if (pedido !== carregando) return;
    estado.titulos = d.data || [];
    estado.parametros = d.parametros || estado.parametros;
    // Mantém marcados só os que continuam na lista
    const disponiveis = new Set(estado.titulos.filter((t) => t.selecionavel).map((t) => String(t.codigo)));
    estado.marcados = new Set([...estado.marcados].filter((c) => disponiveis.has(c)));
    desenharTitulos(d.mais);
    aoMudarMarcados();
}

function desenharTitulos(mais) {
    const linhas = estado.titulos.map((t) => {
        const codigo = String(t.codigo);
        const marcado = estado.marcados.has(codigo);
        const selos = [
            t.gerado_por_agrupamento ? `<a href="#" class="badge badge-info ver-origem" data-codigo="${escapar(codigo)}" title="Ver os títulos de origem">Gerado por agrupamento <i class="fas fa-search ml-1"></i></a>` : "",
            t.boleto ? `<span class="badge badge-light border" title="${escapar(t.motivo)}"><i class="fas fa-barcode mr-1"></i>Com boleto</span>` : "",
            !RECEBER && t.liberado !== "S" ? '<span class="badge badge-warning">Sem aprovação</span>' : "",
            t.dias_atraso > 0 ? `<span class="badge badge-danger">${t.dias_atraso} dia(s) em atraso</span>` : "",
        ].filter(Boolean).join(" ");
        return `<tr data-codigo="${escapar(codigo)}" class="${marcado ? "selected" : ""} ${t.selecionavel ? "" : "text-muted"}">
            <td class="text-center">${t.selecionavel ? `<input type="checkbox" class="marcar-titulo" value="${escapar(codigo)}" ${marcado ? "checked" : ""} aria-label="Marcar o título ${escapar(codigo)}">` : '<i class="fas fa-lock text-muted" title="Título com boleto emitido"></i>'}</td>
            <td class="text-wrap" style="min-width:200px"><div class="grid-titulo grid-numero">${escapar(t.documento || "(sem documento)")}${t.parcela ? ` <small class="text-muted">parc. ${escapar(t.parcela)}</small>` : ""}</div>
                <div class="grid-subtitulo">Título ${escapar(codigo)} · ${escapar(t.tipo_nome || "")}${t.filial ? ` · empresa ${escapar(t.filial)}` : ""}</div>${selos ? `<div class="mt-1">${selos}</div>` : ""}</td>
            <td class="text-wrap" style="min-width:180px"><div>${escapar(t.pessoa_nome || "")}</div><div class="grid-subtitulo">${escapar(t.pessoa)}</div></td>
            <td class="text-nowrap">${dataBr(t.vencimento)}<div class="grid-subtitulo ${fimDeSemana(t.vencimento) ? "text-danger font-weight-bold" : ""}">${diaSemana(t.vencimento) >= 0 ? DIAS[diaSemana(t.vencimento)] : ""}</div></td>
            <td class="text-right grid-numero">${moeda(t.valor)}</td>
            <td class="text-right grid-numero">${t.juros ? moeda(t.juros) : "—"}</td>
            <td class="text-right grid-numero">${t.multa ? moeda(t.multa) : "—"}</td>
        </tr>`;
    });
    $("#grid_titulos tbody").html(linhas.join("") || '<tr><td colspan="7" class="text-center text-muted py-4">Nenhum título em aberto livre para agrupar com estes filtros.</td></tr>');
    $("#resumo_titulos").html(`${estado.titulos.length.toLocaleString("pt-BR")} título(s)${mais ? " — mostrando os 500 primeiros: use os filtros" : ""}`);
}

const marcados = () => estado.titulos.filter((t) => estado.marcados.has(String(t.codigo)));

function avisarSegundoAgrupamento(t) {
    if (!t.gerado_por_agrupamento || estado.avisados.has(String(t.codigo))) return;
    estado.avisados.add(String(t.codigo));
    const comissao = RECEBER && estado.parametros.comissao_por_parcela ? "<br>As operações que envolverem o novo título gerado não serão computadas na comissão." : "";
    Swal.fire({ icon: "info", title: "Título gerado por agrupamento", html: `O título ${escapar(t.codigo)} é resultado de um agrupamento/desmembramento. Agrupá-lo de novo não poderá ser desfeito pelo cancelamento do agrupamento anterior.${comissao}`, confirmButtonColor: "#1e1d3f" });
}

// ---------- 2. valores ----------

let ultimoTotal = null;
function totais() {
    const lista = marcados();
    const base = r2(lista.reduce((s, t) => s + Number(t.valor || 0), 0));
    if ($("#cobrar_juros").is(":checked")) $("#juros").val(valorTexto(lista.reduce((s, t) => s + Number(t.juros || 0), 0)));
    if ($("#cobrar_multa").is(":checked")) $("#multa").val(valorTexto(lista.reduce((s, t) => s + Number(t.multa || 0), 0)));
    const juros = r2(numeroDigitado($("#juros").val()));
    const multa = r2(numeroDigitado($("#multa").val()));
    const desconto = r2(numeroDigitado($("#desconto").val()));
    return { quantidade: lista.length, base, juros, multa, desconto, total: r2(base + juros + multa - desconto) };
}

function atualizarTotais() {
    const t = totais();
    $("#qtd_marcados").text(t.quantidade);
    $("#valor_titulos").text(moeda(t.base));
    $("#total_agrupado").text(moeda(t.total)).toggleClass("text-danger", t.total < 0);
    $("#btnEfetuar").prop("disabled", !t.quantidade);
    if (t.total !== ultimoTotal) {
        ultimoTotal = t.total;
        agendarParcelas();
    }
    desenharRateio();
    return t;
}

function aoMudarMarcados() {
    $("#marcar_todos").prop("checked", estado.titulos.some((t) => t.selecionavel) && estado.titulos.filter((t) => t.selecionavel).every((t) => estado.marcados.has(String(t.codigo))));
    sugerirDados();
    atualizarTotais();
    if (!RECEBER) carregarRateio();
}

// Dados das contas novas: sugeridos pelo primeiro título marcado enquanto o usuário não escolheu
function sugerirDados() {
    const t = marcados()[0];
    if (!t) return;
    if (!$("#filial").val() && t.filial) { $("#filial").val(t.filial); preencherListasDaEmpresa(); }
    if (!valorCampo("pessoa")) campoBusca("pessoa", { valor: t.pessoa, texto: `${t.pessoa} - ${t.pessoa_nome || ""}` });
    if (!$("#tipo_recebimento").val() && t.tipo_recebimento) { preencherListasDaEmpresa(String(t.tipo_recebimento)); }
    if (!valorCampo("plano") && t.plano) campoBusca("plano", { valor: t.plano, texto: `${t.plano} - ${t.plano_nome || ""}` });
    if (!valorCampo("centro") && Number(t.centro) > 0) campoBusca("centro", { valor: t.centro, texto: `${t.centro} - ${t.centro_nome || ""}` });
    if (RECEBER && !valorCampo("vendedor") && t.vendedor) campoBusca("vendedor", { valor: t.vendedor, texto: `${t.vendedor} - ${t.vendedor_nome || ""}` });
}

// ---------- 3. parcelas ----------

let temporizadorParcelas = null;
function agendarParcelas() {
    clearTimeout(temporizadorParcelas);
    temporizadorParcelas = setTimeout(gerarParcelas, 250);
}

async function gerarParcelas() {
    const t = totais();
    const q = new URLSearchParams({
        total: t.total > 0 ? t.total : 0, quantidade: Math.max(1, parseInt($("#qtd_parcelas").val(), 10) || 1), modo: $("#modo_parcelas").val(),
        primeira: parseInt($("#primeira_parcela").val(), 10) || 0, intervalo: parseInt($("#intervalo_parcelas").val(), 10) || 0,
    });
    let d;
    try { d = await obter(`${API}/parcelas?${q}`); } catch (r) { return avisarErroApi(r, "Não foi possível gerar as parcelas"); }
    const documentos = estado.parcelas.map((p) => p.documento);
    estado.parcelas = d.data.map((p, i) => ({ ...p, documento: documentos[i] || "" }));
    if ($("#documento_base").val().trim() && estado.parcelas.some((p) => !p.documento)) preencherDocumentos(false);
    desenharParcelas();
}

function preencherDocumentos(sobrescrever = true) {
    const base = $("#documento_base").val().trim();
    if (!base) return $("#documento_base").trigger("focus");
    const unica = estado.parcelas.length === 1;
    estado.parcelas.forEach((p) => {
        if (sobrescrever || !p.documento) p.documento = unica ? base : `${base}-${String(p.parcela).padStart(2, "0")}`;
    });
    desenharParcelas();
}

function desenharParcelas() {
    const max = RECEBER ? 50 : 30;
    $("#grid_parcelas tbody").html(estado.parcelas.map((p, i) => `
        <tr data-i="${i}">
            <td class="grid-numero">${String(p.parcela).padStart(2, "0")}</td>
            <td><input type="text" class="form-control form-control-sm p-documento" maxlength="${max}" value="${escapar(p.documento)}" aria-label="Documento da parcela ${p.parcela}"></td>
            <td><input type="text" class="form-control form-control-sm text-right p-valor" inputmode="decimal" value="${valorTexto(p.valor)}" aria-label="Valor da parcela ${p.parcela}"></td>
            <td><input type="text" class="form-control form-control-sm p-competencia" maxlength="7" placeholder="MM/AAAA" value="${escapar(p.competencia)}" aria-label="Competência da parcela ${p.parcela}"></td>
            <td><input type="date" class="form-control form-control-sm p-vencimento" value="${escapar(p.vencimento)}" aria-label="Vencimento da parcela ${p.parcela}"></td>
            <td class="text-nowrap p-dia ${fimDeSemana(p.vencimento) ? "text-danger font-weight-bold" : ""}">${diaSemana(p.vencimento) >= 0 ? DIAS[diaSemana(p.vencimento)] : ""}</td>
        </tr>`).join(""));
    resumoParcelas();
}

function resumoParcelas() {
    const soma = r2(estado.parcelas.reduce((s, p) => s + (Number(p.valor) || 0), 0));
    const total = totais().total;
    const diferenca = r2(total - soma);
    const dia0 = hoje();
    const prazo = estado.parcelas.length ? estado.parcelas.reduce((s, p) => s + (dataIso(p.vencimento) ? (new Date(`${p.vencimento}T12:00:00`) - new Date(`${dia0}T12:00:00`)) / 86400000 : 0), 0) / estado.parcelas.length : 0;
    $("#soma_parcelas").text(moeda(soma)).toggleClass("text-danger", Math.abs(diferenca) > 0.009);
    $("#info_parcelas").html(`Prazo médio: <strong>${prazo.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} dia(s)</strong>${Math.abs(diferenca) > 0.009 ? ` · <span class="text-danger">diferença de ${moeda(diferenca)} para o total</span>` : ""}`);
    desenharRateio();
}

// Valor editado: as parcelas seguintes dividem o que falta (a última fecha), como o Grid2CellValidate do desktop
function redistribuir(i, valor) {
    const total = totais().total;
    const n = estado.parcelas.length;
    const antes = r2(estado.parcelas.slice(0, i).reduce((s, p) => s + p.valor, 0));
    let atual = r2(Math.max(0, valor));
    if (i === n - 1) atual = r2(total - antes);
    else if (antes + atual > total) atual = r2(total - antes);
    estado.parcelas[i].valor = atual;
    const resto = r2(total - antes - atual);
    const seguintes = n - i - 1;
    if (seguintes > 0) {
        const parte = r2(resto / seguintes);
        let soma = 0;
        for (let k = i + 1; k < n; k++) {
            estado.parcelas[k].valor = k < n - 1 ? parte : r2(resto - soma);
            soma = r2(soma + estado.parcelas[k].valor);
        }
    }
    desenharParcelas();
}

// ---------- 5. rateio (contas a pagar) ----------

let temporizadorRateio = null;
function carregarRateio() {
    clearTimeout(temporizadorRateio);
    temporizadorRateio = setTimeout(async () => {
        const codigos = [...estado.marcados];
        if (!codigos.length) {
            if (!estado.rateioTocado) { estado.rateio = []; $("#gravar_rateio").prop("checked", false); }
            $("#grid_rateio_origem tbody").html("");
            return desenharRateio();
        }
        let d;
        try { d = await obter(`${API}/rateio?codigos=${encodeURIComponent(codigos.join(","))}`); } catch (r) { return avisarErroApi(r, "Não foi possível carregar o rateio"); }
        $("#grid_rateio_origem tbody").html(d.originais.map((l) => `<tr><td>${escapar(l.titulo)}${l.documento ? ` <small class="text-muted">${escapar(l.documento)}</small>` : ""}</td>
            <td>${escapar(l.plano)} - ${escapar(l.plano_nome)}</td><td>${l.centro ? `${escapar(l.centro)} - ${escapar(l.centro_nome)}` : "—"}</td>
            <td>${l.projeto ? `${escapar(l.projeto)} - ${escapar(l.projeto_nome)}` : "—"}</td><td class="text-right">${Number(l.percentual).toLocaleString("pt-BR", { maximumFractionDigits: 3 })}</td>
            <td class="text-right">${moeda(l.valor)}${l.id ? "" : ' <span class="badge badge-light border" title="Título sem rateio: entra com o plano e o centro de custo dele">sem rateio</span>'}</td></tr>`).join(""));
        if (!estado.rateioTocado) {
            estado.rateio = d.sugestao.map((l) => ({ ...l }));
            $("#gravar_rateio").prop("checked", !!d.tem_rateio);
        }
        desenharRateio();
    }, 300);
}

function desenharRateio() {
    if (RECEBER) return;
    const gravar = $("#gravar_rateio").is(":checked");
    $("#corpo_rateio").toggleClass("d-none", !gravar);
    const total = totais().total;
    $("#grid_rateio tbody").html(estado.rateio.map((l, i) => `
        <tr data-i="${i}">
            <td>${escapar(l.plano)} - ${escapar(l.plano_nome || "")}</td>
            <td>${l.centro ? `${escapar(l.centro)} - ${escapar(l.centro_nome || "")}` : "—"}</td>
            <td>${l.projeto ? `${escapar(l.projeto)} - ${escapar(l.projeto_nome || "")}${l.atividade ? `<div class="grid-subtitulo">${escapar(l.atividade)} - ${escapar(l.atividade_nome || "")}</div>` : ""}` : "—"}</td>
            <td><input type="text" class="form-control form-control-sm text-right r-percentual" inputmode="decimal" value="${Number(l.percentual).toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}" aria-label="Percentual da linha ${i + 1}"></td>
            <td class="text-right grid-numero">${moeda((total * Number(l.percentual || 0)) / 100)}</td>
            <td class="text-center"><button type="button" class="btn btn-sm btn-outline-danger r-remover" title="Remover a linha"><i class="fas fa-trash-alt"></i></button></td>
        </tr>`).join("") || '<tr><td colspan="6" class="text-center text-muted">Nenhuma linha de rateio.</td></tr>');
    const pct = estado.rateio.reduce((s, l) => s + (Number(l.percentual) || 0), 0);
    $("#rateio_percentual").text(`${pct.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}%`).toggleClass("text-danger", estado.rateio.length > 0 && Math.abs(pct - 100) > 0.011);
    $("#rateio_valor").text(moeda((total * pct) / 100));
}

function incluirRateio() {
    const plano = valorCampo("rt_plano");
    const percentual = Math.round(numeroDigitado($("#rt_percentual").val()) * 1000) / 1000;
    const pendentes = [];
    if (!plano) pendentes.push("Plano financeiro");
    if (!(percentual > 0)) pendentes.push("Percentual (maior que zero)");
    const atual = estado.rateio.reduce((s, l) => s + (Number(l.percentual) || 0), 0);
    if (percentual > 0 && atual + percentual > 100.011) pendentes.push(`Percentual: restam só ${(100 - atual).toLocaleString("pt-BR", { maximumFractionDigits: 3 })}% para fechar 100%`);
    if (pendentes.length) return Swal.fire({ icon: "warning", title: "Revise a linha do rateio", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
    const texto = (id) => String($(`#${id}-texto`).text() || "").replace(/^\d+\s-\s/, "");
    estado.rateio.push({
        plano, plano_nome: texto("rt_plano"), centro: valorCampo("rt_centro"), centro_nome: valorCampo("rt_centro") ? texto("rt_centro") : "",
        projeto: valorCampo("rt_projeto"), projeto_nome: valorCampo("rt_projeto") ? texto("rt_projeto") : "", atividade: valorCampo("rt_atividade"),
        atividade_nome: valorCampo("rt_atividade") ? texto("rt_atividade") : "", percentual,
    });
    estado.rateioTocado = true;
    ["rt_plano", "rt_centro", "rt_projeto", "rt_atividade"].forEach((id) => campoBusca(id, { valor: "", texto: "" }));
    $("#rt_percentual").val("");
    desenharRateio();
}

// ---------- efetuar ----------

function validar() {
    const t = totais();
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const pendente = (seletor, texto) => { pendentes.push({ seletor, texto }); if (seletor) $(seletor).addClass("is-invalid"); };
    if (!t.quantidade) pendente(null, "Marque os títulos de origem.");
    if (!(t.total > 0)) pendente("#desconto", "O total das parcelas novas precisa ser maior que zero.");
    if (!estado.parcelas.length) pendente("#qtd_parcelas", "Informe as parcelas novas.");
    estado.parcelas.forEach((p, i) => {
        const $l = $(`#grid_parcelas tr[data-i="${i}"]`);
        if (!String(p.documento || "").trim()) pendente($l.find(".p-documento"), `Parcela ${p.parcela}: documento.`);
        if (!(p.valor > 0)) pendente($l.find(".p-valor"), `Parcela ${p.parcela}: valor maior que zero.`);
        if (!dataIso(p.vencimento)) pendente($l.find(".p-vencimento"), `Parcela ${p.parcela}: vencimento.`);
        if (!/^(0[1-9]|1[0-2])\/\d{4}$/.test(String(p.competencia || ""))) pendente($l.find(".p-competencia"), `Parcela ${p.parcela}: competência (MM/AAAA).`);
    });
    const soma = r2(estado.parcelas.reduce((s, p) => s + p.valor, 0));
    if (estado.parcelas.length && Math.abs(soma - t.total) > 0.009) pendente("#soma_parcelas", `A soma das parcelas (${moeda(soma)}) precisa ser igual ao total (${moeda(t.total)}).`);
    if (!$("#filial").val()) pendente("#filial", "Empresa das contas novas.");
    if (!valorCampo("pessoa")) pendente("#pessoa-texto", `${$tela.data("pessoa")} das contas novas.`);
    if (!$("#tipo_recebimento").val()) pendente("#tipo_recebimento", `${RECEBER ? "Tipo de recebimento" : "Tipo de pagamento"} das contas novas.`);
    if (!valorCampo("plano")) pendente("#plano-texto", "Plano financeiro das contas novas.");
    if (RECEBER && !valorCampo("vendedor")) pendente("#vendedor-texto", "Vendedor das contas novas.");
    if (!RECEBER && $("#gravar_rateio").is(":checked")) {
        const pct = estado.rateio.reduce((s, l) => s + (Number(l.percentual) || 0), 0);
        if (!estado.rateio.length) pendente(null, "Rateio: inclua ao menos uma linha ou desligue \"Gravar rateio\".");
        else if (Math.abs(pct - 100) > 0.011) pendente("#rateio_percentual", `Rateio: o total precisa fechar 100% (está em ${pct.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}%).`);
    }
    if (!pendentes.length) return true;
    Swal.fire({ icon: "warning", title: "Revise antes de efetuar", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` }).then(() => {
        const primeiro = pendentes.find((p) => p.seletor);
        if (primeiro) $(primeiro.seletor).first().trigger("focus");
    });
    return false;
}

async function efetuar() {
    if (!validar()) return;
    const t = totais();
    const lista = marcados();
    const confirmar = await Swal.fire({
        icon: "question", title: "Efetuar agrupamento/desmembramento?",
        html: `<p class="mb-2">${lista.length} título(s) de origem (${moeda(t.base)}) viram <strong>${estado.parcelas.length} parcela(s)</strong> somando <strong>${moeda(t.total)}</strong>.</p>
            <p class="small text-muted mb-0">Os títulos de origem deixam de ser ${RECEBER ? "recebidos" : "pagos"} diretamente (a baixa passa a ser pelos títulos novos) e ficam com o desconto zerado.
            Para desfazer, use "Cancelar agrupamento/desmembramento" num título gerado, enquanto nenhum deles for baixado.</p>`,
        showCancelButton: true, confirmButtonText: "Efetuar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!confirmar.isConfirmed) return;
    const corpo = {
        codigos: lista.map((x) => x.codigo), juros: t.juros, multa: t.multa, desconto: t.desconto,
        parcelas: estado.parcelas.map((p) => ({ parcela: p.parcela, documento: String(p.documento).trim(), valor: p.valor, vencimento: p.vencimento, competencia: p.competencia })),
        dados: {
            filial: parseInt($("#filial").val(), 10) || 0, serie: parseInt($("#serie").val(), 10) || 0, pessoa: valorCampo("pessoa"), tipo_recebimento: parseInt($("#tipo_recebimento").val(), 10) || 0,
            plano: valorCampo("plano"), centro: valorCampo("centro"), vendedor: RECEBER ? valorCampo("vendedor") : 0,
        },
        rateio: !RECEBER && $("#gravar_rateio").is(":checked") ? estado.rateio.map((l) => ({ plano: l.plano, centro: l.centro || 0, projeto: l.projeto || 0, atividade: l.atividade || 0, percentual: l.percentual })) : null,
    };
    const $b = $("#btnEfetuar").prop("disabled", true);
    const r = await api_requisicao("POST", API, corpo);
    $b.prop("disabled", false);
    if (!r.ok) {
        const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : null;
        if (erros && erros.length > 1) return Swal.fire({ icon: "warning", title: "Não foi possível efetuar", html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
        if (r.status === 409) carregarTitulos();
        return avisarErroApi(r, "Não foi possível efetuar o agrupamento/desmembramento");
    }
    const d = r.dados;
    const caminho = RECEBER ? "financial/receipts" : "financial/payments";
    await Swal.fire({
        icon: "success", title: "Agrupamento/desmembramento efetuado", confirmButtonColor: "#1e1d3f", confirmButtonText: "Fechar", width: 640,
        html: `<p>${escapar(d.message)}</p><table class="table table-sm text-left mb-0"><thead><tr><th>Título</th><th>Documento</th><th>Vencimento</th><th class="text-right">Valor</th></tr></thead><tbody>
            ${d.gerados.map((g) => `<tr><td><a href="${urlBase()}/${caminho}/view/${encodeURIComponent(g.codigo)}" target="_blank" rel="noopener">${escapar(g.codigo)}</a></td><td>${escapar(g.documento)}</td><td>${dataBr(g.vencimento)}</td><td class="text-right">${moeda(g.valor)}</td></tr>`).join("")}
            </tbody></table>${!RECEBER ? '<p class="small text-muted mt-2 mb-0">Os pagamentos novos aguardam aprovação, como os lançados no desktop.</p>' : ""}`,
    });
    recomecar(false);
}

function recomecar(limparFiltros = true) {
    estado.marcados = new Set();
    estado.parcelas = [];
    estado.rateio = [];
    estado.rateioTocado = false;
    ultimoTotal = null;
    $("#juros, #multa, #desconto").val("0,00");
    $("#cobrar_juros, #cobrar_multa").prop("checked", false);
    $("#qtd_parcelas").val(1);
    $("#documento_base").val("");
    ["pessoa", "plano", "centro", "vendedor"].forEach((id) => $(`#${id}_id`).length && campoBusca(id, { valor: "", texto: "" }));
    $("#tipo_recebimento").val("");
    if (limparFiltros) {
        ["filtro_pessoa", "filtro_plano"].forEach((id) => campoBusca(id, { valor: "", texto: "" }));
        $("#filtro_tipo, #filtro_filial, #filtro_vencimento_inicial, #filtro_vencimento_final").val("");
    }
    carregarTitulos();
}

// ---------- início ----------

async function iniciar() {
    ligarBuscas();
    await carregarListas();
    let ini;
    try { ini = await obter(`${API}/inicio${$tela.data("titulo") ? `?titulo=${encodeURIComponent($tela.data("titulo"))}` : ""}`); } catch (r) {
        await avisarErroApi(r, "Não foi possível abrir o agrupamento");
        if (r.status === 403 || r.status === 404) location.href = `${urlBase()}/${$tela.data("listagem")}`;
        return;
    }
    estado.parametros = ini.parametros || {};
    if (RECEBER && estado.parametros.atualizar_indice) {
        $("#aviso_indice").removeClass("d-none").html('<i class="fas fa-exclamation-triangle mr-1"></i>O parâmetro "Atualizar títulos por índice financeiro" está ligado: o agrupamento de recebimentos (com o valor atualizado e os honorários) é feito no SAX desktop.');
        $("#btnEfetuar").addClass("d-none");
    }
    const t = ini.titulo;
    if (t) {
        if (t.agrupado || t.baixado) {
            toastr["info"](`O título ${t.codigo} ${t.baixado ? "já foi baixado" : "já foi agrupado/desmembrado"}; veja os títulos em aberto ${RECEBER ? "do cliente" : "do fornecedor"}.`);
        } else {
            estado.marcados.add(String(t.codigo));
        }
        campoBusca("filtro_pessoa", { valor: t.pessoa.codigo, texto: `${t.pessoa.codigo} - ${textoValido(t.pessoa.nome) || ""}` });
        if (t.plano && t.plano.codigo) campoBusca("filtro_plano", { valor: t.plano.codigo, texto: `${t.plano.codigo} - ${t.plano.nome || ""}` });
        if (t.tipo_recebimento) $("#filtro_tipo").val(String(t.tipo_recebimento));
        if (t.filial) $("#filtro_filial").val(String(t.filial));
    }
    await carregarTitulos();
    gerarParcelas();
}

$(function () {
    // títulos
    $("#grid_titulos").on("change", ".marcar-titulo", function () {
        const codigo = String($(this).val());
        if (this.checked) {
            estado.marcados.add(codigo);
            const t = estado.titulos.find((x) => String(x.codigo) === codigo);
            if (t && estado.parametros.segundo_agrupamento) avisarSegundoAgrupamento(t);
        } else estado.marcados.delete(codigo);
        $(this).closest("tr").toggleClass("selected", this.checked);
        aoMudarMarcados();
    });
    $("#grid_titulos").on("click", "tbody tr", function (e) {
        if ($(e.target).closest("input, a, label").length) return;
        const $c = $(this).find(".marcar-titulo");
        if ($c.length) $c.prop("checked", !$c.prop("checked")).trigger("change");
    });
    $("#grid_titulos").on("click", ".ver-origem", function (e) {
        e.preventDefault();
        e.stopPropagation();
        verOrigem(TIPO, $(this).data("codigo"));
    });
    $("#marcar_todos").on("change", function () {
        const marcar = this.checked;
        estado.titulos.filter((t) => t.selecionavel).forEach((t) => (marcar ? estado.marcados.add(String(t.codigo)) : estado.marcados.delete(String(t.codigo))));
        desenharTitulos();
        aoMudarMarcados();
    });
    $("#filtro_tipo, #filtro_filial, #filtro_vencimento_inicial, #filtro_vencimento_final").on("change", () => carregarTitulos());
    $("#btnFiltrar").on("click", () => carregarTitulos());
    $("#btnLimparFiltros").on("click", () => {
        ["filtro_pessoa", "filtro_plano"].forEach((id) => campoBusca(id, { valor: "", texto: "" }));
        $("#filtro_tipo, #filtro_filial, #filtro_vencimento_inicial, #filtro_vencimento_final").val("");
        carregarTitulos();
    });

    // valores
    // "calcular" preenche com a soma dos juros/multa de hoje dos títulos marcados; digitar um valor desliga o cálculo
    $("#cobrar_juros").on("change", function () { if (!this.checked) $("#juros").val("0,00"); atualizarTotais(); });
    $("#cobrar_multa").on("change", function () { if (!this.checked) $("#multa").val("0,00"); atualizarTotais(); });
    $("#juros").on("input", () => { $("#cobrar_juros").prop("checked", false); });
    $("#multa").on("input", () => { $("#cobrar_multa").prop("checked", false); });
    $("#juros, #multa, #desconto").on("blur", function () { $(this).val(valorTexto(Math.max(0, numeroDigitado($(this).val())))); atualizarTotais(); });
    $("#juros, #multa, #desconto").on("keydown", function (e) { if (e.key === "Enter") $(this).trigger("blur"); });

    // parcelas
    $("#qtd_parcelas, #primeira_parcela, #intervalo_parcelas").on("input change", agendarParcelas);
    $("#modo_parcelas").on("change", function () {
        const dia = $(this).val() === "dia";
        $("#rotulo_primeira").text(dia ? "Meses para a primeira parcela" : "Dias para a primeira parcela");
        $("#rotulo_intervalo").text(dia ? "Dia do vencimento" : "Intervalo (dias)");
        $("#intervalo_parcelas").attr("max", dia ? 31 : null).val(dia ? new Date().getDate() : 30);
        agendarParcelas();
    });
    $("#btnPreencherDocumentos").on("click", () => preencherDocumentos(true));
    $("#documento_base").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); preencherDocumentos(true); } });
    const linha = (el) => estado.parcelas[Number($(el).closest("tr").data("i"))];
    $("#grid_parcelas").on("input", ".p-documento", function () { linha(this).documento = $(this).val(); });
    $("#grid_parcelas").on("change", ".p-valor", function () { redistribuir(Number($(this).closest("tr").data("i")), numeroDigitado($(this).val())); });
    $("#grid_parcelas").on("keydown", ".p-valor", function (e) { if (e.key === "Enter") { e.preventDefault(); $(this).trigger("change"); } });
    $("#grid_parcelas").on("input", ".p-competencia", function () {
        const d = $(this).val().replace(/\D/g, "").slice(0, 6);
        $(this).val(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
        linha(this).competencia = $(this).val();
    });
    $("#grid_parcelas").on("change", ".p-vencimento", function () {
        const p = linha(this);
        const antiga = competenciaDe(p.vencimento);
        p.vencimento = $(this).val();
        // A competência acompanha o vencimento enquanto não foi mudada à mão
        if (!p.competencia || p.competencia === antiga) p.competencia = competenciaDe(p.vencimento);
        desenharParcelas();
    });

    // dados
    $("#filial").on("change", () => preencherListasDaEmpresa());
    $("#tipo_recebimento").on("change", atualizarAjudaAcrescimo);

    // rateio
    $("#gravar_rateio").on("change", () => { estado.rateioTocado = true; desenharRateio(); });
    $("#btnIncluirRateio").on("click", incluirRateio);
    $("#grid_rateio").on("change", ".r-percentual", function () {
        estado.rateio[Number($(this).closest("tr").data("i"))].percentual = Math.round(numeroDigitado($(this).val()) * 1000) / 1000;
        estado.rateioTocado = true;
        desenharRateio();
    });
    $("#grid_rateio").on("click", ".r-remover", function () {
        estado.rateio.splice(Number($(this).closest("tr").data("i")), 1);
        estado.rateioTocado = true;
        desenharRateio();
    });

    $("#btnEfetuar").on("click", efetuar);
    $("#btnRecomecar").on("click", () => recomecar(true));
    iniciar();
});
