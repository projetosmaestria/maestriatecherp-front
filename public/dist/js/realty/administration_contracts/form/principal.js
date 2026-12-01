import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { buscarImovel, textoImovel } from "../../../helpers/buscas/imovel.js";
import { tabelaExtras, tabelaRegistros } from "../utils/acoes.js";

/*
 * Cadastro do contrato de administração (criar, duplicar, editar e visualizar), como u_cadastroContratoAdm.pas:
 *   - empresa (só as liberadas; o contrato novo já vem com a empresa do login), imóvel (box ativo e administrado, um
 *     contrato ativo por imóvel) e vigência obrigatórios; o fim é calculado pelo início e pela duração em anos;
 *   - ao escolher o imóvel, o valor do aluguel e a vigência vêm da locação ativa (no contrato novo, se vazios) e o
 *     aluguel garantido do último contrato do imóvel;
 *   - proprietários do repasse (fornecedores) com quota, taxa de administração, principal e "recebe repasse": quotas
 *     somando 100% e um único principal; "Preencher com os proprietários do imóvel" traz os sócios do imóvel;
 *   - nota de serviço (item da lista de serviços, tributação do município e NBS) e anexos (JPG, JPEG ou PDF até 1,5 MB);
 *   - duplicação (?duplicar=<número>): contrato novo com os dados do de origem, sem a vigência; os anexos vão junto.
 * A API confere tudo de novo (422 com a lista dos problemas).
 */

const EXTENSOES = { jpg: ".JPG", jpeg: ".JPEG", pdf: ".PDF" };
const TAMANHO_MAX = 1.5 * 1024 * 1024;
const SITUACOES = { A: "Ativo", I: "Inativo", C: "Cancelado" };

let modo = "create";
let alterado = false;
let opcoes = { empresas: [], padrao: null, aluguel_garantido: "N" };
let registro = null;
let imovel = null;
let proprietarios = [];
let editando = -1;
let anexosExistentes = [];
let anexosNovos = [];
let anexosRemover = [];
let anexosOrigem = [];

const urlBase = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join("/") : "");
const num = (v, casas = 2) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const lerNumero = (seletor) => { const v = parseFloat(String($(seletor).val() ?? "").replace(",", ".")); return Number.isFinite(v) ? v : 0; };
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const leitura = () => modo === "view";
const duplicadoDe = () => Number($("#duplicado_de").val()) || 0;
const marcarAlterado = () => { if (!leitura()) alterado = true; };
const revisar = (titulo, problemas) => Swal.fire({ icon: "warning", title: titulo, html: `<ul class="text-left mb-0">${problemas.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` })
    .then(() => $(problemas[0].campo).trigger("focus"));

// ---------------------------------------------------------------- empresas

async function carregarOpcoes() {
    const r = await api_get("/contrato_adm/opcoes").catch(() => null);
    opcoes = { empresas: [], padrao: null, aluguel_garantido: "N", ...(r || {}) };
    const $f = $("#filial").empty().append(new Option(opcoes.empresas.length ? "Escolha a empresa" : "Nenhuma empresa liberada para você", ""));
    opcoes.empresas.forEach((e) => $f.append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
}

function garantirEmpresa(filial, nome) {
    if (filial && !$(`#filial option[value="${Number(filial)}"]`).length) $("#filial").append(new Option(`${filial}${nome ? ` - ${nome}` : ""}`, filial));
    $("#filial").val(filial ? String(filial) : "");
}

// ---------------------------------------------------------------- vigência

/** Fim = início + anos − 1 dia (como o desktop). */
function calcularFim() {
    const inicio = $("#vigencia_inicial").val();
    const anos = Math.max(parseInt($("#duracao").val(), 10) || 0, 0);
    if (!inicio || !anos) return;
    const d = new Date(`${inicio}T12:00:00`);
    d.setFullYear(d.getFullYear() + anos);
    d.setDate(d.getDate() - 1);
    $("#vigencia_final").val(d.toISOString().slice(0, 10));
}

/** Duração em anos a partir das datas (quando a vigência vem da locação). */
function duracaoDasDatas(inicio, fim) {
    if (!inicio || !fim) return 1;
    const a = new Date(`${inicio}T12:00:00`);
    const b = new Date(`${fim}T12:00:00`);
    b.setDate(b.getDate() + 1);
    return Math.max(Math.round((b - a) / (365.25 * 86400000)), 1);
}

// ---------------------------------------------------------------- imóvel

function desenharLocacao() {
    const l = imovel && imovel.locacao;
    if (!imovel) return $("#bloco_locacao").html('<p class="text-muted mb-0">Escolha o imóvel para ver a locação ativa.</p>');
    if (!l) return $("#bloco_locacao").html('<p class="mb-0"><span class="badge badge-light border">Disponível</span> <span class="text-muted">imóvel sem contrato de locação ativo.</span></p>');
    const vigencia = [dataBr(l.inicio), dataBr(l.fim)].filter(Boolean).join(" a ");
    const podeUsar = !leitura();
    $("#bloco_locacao").html(`
        <div class="grid-titulo">${escapar(l.locatario_nome || `Locatário ${l.locatario}`)}</div>
        ${l.locatario_fantasia ? `<div class="grid-subtitulo">${escapar(l.locatario_fantasia)}</div>` : ""}
        <div class="mt-2">Contrato de locação <span class="grid-numero">${escapar(l.codigo)}</span>${vigencia ? ` · ${vigencia}` : ""}${l.valor ? ` · ${moeda(l.valor)}` : ""}</div>
        ${podeUsar ? '<button type="button" class="btn btn-sm btn-outline-secondary mt-2" id="btn_usar_locacao"><i class="fas fa-file-import mr-1"></i> Usar o valor e a vigência da locação</button>' : ""}`);
}

function desenharAlertaImovel() {
    const avisos = [];
    if (imovel) {
        if (imovel.tipo_admin === "P") avisos.push("Este é um imóvel próprio: não precisa de contrato de administração.");
        else if (!imovel.tipo_admin) avisos.push("O imóvel está sem tipo de administração (Imobiliária > Imóveis).");
        if (imovel.ativo !== "S") avisos.push("O imóvel está inativo.");
        if (imovel.contrato_ativo && $("#ativo").is(":checked")) {
            const c = imovel.contrato_ativo;
            avisos.push(`Já existe o contrato de administração <a href="${urlBase()}/realty/administration_contracts/view/${encodeURIComponent(c.codigo)}" target="_blank" rel="noopener">${escapar(c.codigo)}</a> ativo para este imóvel (vigência ${[dataBr(c.inicio), dataBr(c.fim)].filter(Boolean).join(" a ")}).`);
        }
    }
    $("#alerta_imovel").toggleClass("d-none", !avisos.length).html(avisos.join("<br>"));
    $("#btn_preencher_imovel").prop("disabled", !imovel).attr("title", imovel ? "Traz os sócios do imóvel com a quota de cada um" : "Escolha o imóvel primeiro");
}

/** Carrega os dados do imóvel escolhido (proprietários, locação, contrato ativo). novo: veio da busca agora. */
async function carregarImovel(codigo, { novo = false } = {}) {
    if (!codigo) { imovel = null; desenharLocacao(); desenharAlertaImovel(); return; }
    const params = {};
    if (registro && modo !== "create") params.contrato = registro.codigo;
    if (duplicadoDe()) params.duplicado_de = duplicadoDe();
    const consulta = new URLSearchParams(params).toString();
    const r = await api_requisicao("GET", `/contrato_adm/imovel/${encodeURIComponent(codigo)}${consulta ? `?${consulta}` : ""}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar o imóvel"); return; }
    imovel = r.dados;
    $("#imovel").val(imovel.codigo);
    $("#imovel_texto").val(`${imovel.codigo} - ${imovel.nome}`);
    desenharLocacao();
    desenharAlertaImovel();
    if (!novo || modo !== "create") return;
    // Contrato novo: empresa, aluguel garantido, valor e vigência sugeridos pelo imóvel e pela locação (DadosLocacao)
    if (!$("#filial").val() && imovel.filial) garantirEmpresa(imovel.filial);
    if (!duplicadoDe() && imovel.aluguel_garantido_ultimo) $("#aluguel_garantido").prop("checked", imovel.aluguel_garantido_ultimo === "S");
    if (imovel.locacao) usarLocacao({ soVazios: true });
}

function usarLocacao({ soVazios = false } = {}) {
    const l = imovel && imovel.locacao;
    if (!l) return;
    if (!soVazios || !lerNumero("#valor_aluguel")) $("#valor_aluguel").val(l.valor || "");
    if (l.inicio && l.fim && (!soVazios || !$("#vigencia_inicial").val())) {
        $("#vigencia_inicial").val(l.inicio);
        $("#vigencia_final").val(l.fim);
        $("#duracao").val(duracaoDasDatas(l.inicio, l.fim));
    }
    marcarAlterado();
}

async function escolherImovel() {
    buscarImovel({
        titulo: "Imóvel do contrato",
        params: () => ({ ativo: "S", ...($("#filial").val() ? { filial: $("#filial").val() } : {}) }),
        aoSelecionar: async (r) => {
            const anterior = Number($("#imovel").val()) || 0;
            if (anterior && anterior !== Number(r.codigo) && proprietarios.length) {
                // Como o desktop (LimparGridRepasse): outro imóvel, outros proprietários
                const resp = await Swal.fire({
                    icon: "question", title: "Trocar o imóvel?",
                    html: "A lista de repasse tem os proprietários do imóvel anterior. Apagar a lista?",
                    showCancelButton: true, showDenyButton: true, confirmButtonText: "Apagar a lista", denyButtonText: "Manter a lista", cancelButtonText: "Voltar",
                });
                if (resp.isDismissed) return;
                if (resp.isConfirmed) { proprietarios = []; limparLinhaProprietario(); desenharProprietarios(); }
            }
            marcarAlterado();
            await carregarImovel(r.codigo, { novo: true });
        },
    });
}

// ---------------------------------------------------------------- proprietários

const somaQuotas = () => Math.round(proprietarios.reduce((t, p) => t + (Number(p.quota) || 0), 0) * 100) / 100;

function desenharProprietarios() {
    const $corpo = $("#tabela_proprietarios tbody").empty();
    if (!proprietarios.length) {
        $corpo.append(`<tr><td colspan="${leitura() ? 5 : 6}" class="text-muted">Nenhum proprietário. ${leitura() ? "" : 'Use "Preencher com os proprietários do imóvel" ou escolha o fornecedor e clique em Adicionar.'}</td></tr>`);
    }
    proprietarios.forEach((p, i) => {
        const acoes = leitura() ? "" : `<td class="text-right text-nowrap">
            <button type="button" class="btn btn-sm btn-light border btn-editar-prop" data-i="${i}" title="Alterar"><i class="fas fa-pen"></i></button>
            <button type="button" class="btn btn-sm btn-light border btn-remover-prop" data-i="${i}" title="Retirar"><i class="fas fa-times text-danger"></i></button></td>`;
        $corpo.append(`<tr class="${i === editando ? "table-active" : ""}">
            <td><div class="grid-titulo">${escapar(p.nome || `Fornecedor ${p.fornecedor}`)}</div><div class="grid-subtitulo">Cód. ${escapar(p.fornecedor)}${p.cnpj ? ` · ${escapar(p.cnpj)}` : ""}</div></td>
            <td class="text-right grid-numero">${num(p.quota)}%</td>
            <td class="text-right grid-numero ${Number(p.taxa_adm) ? "" : "text-danger"}">${num(p.taxa_adm)}%</td>
            <td>${proprietarios.length === 1 || p.principal === "S" ? '<span class="badge badge-primary">Principal</span>' : ""}</td>
            <td>${p.repassar === "N" ? '<span class="badge badge-light border">Não</span>' : "Sim"}</td>${acoes}</tr>`);
    });
    const soma = somaQuotas();
    $("#soma_quotas").text(`${num(soma)}%`).toggleClass("text-danger", proprietarios.length > 0 && Math.abs(soma - 100) > 0.009);
    const principais = proprietarios.filter((p) => p.principal === "S").length;
    const avisos = [];
    if (proprietarios.length && Math.abs(soma - 100) > 0.009) avisos.push(`As quotas somam ${num(soma)}%; precisam somar 100%.`);
    if (proprietarios.length > 1 && principais !== 1) avisos.push(principais ? "Marque só um proprietário como principal." : "Marque um proprietário como principal.");
    if (proprietarios.some((p) => !(Number(p.taxa_adm) > 0))) avisos.push("Informe a taxa de administração de todos os proprietários.");
    $("#alerta_quotas").toggleClass("d-none", !avisos.length).text(avisos.join(" "));
}

function limparLinhaProprietario() {
    editando = -1;
    $("#prop_codigo").val("");
    $("#prop_texto").val("").removeData("fornecedor");
    $("#prop_quota").val("");
    $("#prop_principal").prop("checked", false);
    $("#prop_repassar").prop("checked", true);
    $("#btn_adicionar_prop span").text("Adicionar");
}

function buscarProprietario() {
    // Busca de fornecedor única do projeto (helpers/buscas/fornecedor.js)
    abrirBusca({
        ...configBuscaFornecedor({ titulo: "Proprietário (fornecedor)" }),
        aoSelecionar: (r) => {
            const nome = textoValido(r.razao_social) || textoValido(r.nome_fantasia) || `Fornecedor ${r.codigo}`;
            $("#prop_codigo").val(r.codigo);
            $("#prop_texto").val(`${r.codigo} - ${nome}`).data("fornecedor", { fornecedor: Number(r.codigo), nome, cnpj: r.cnpj || "" });
            // Quota sugerida: a do sócio no imóvel ou o que falta para 100%
            const socio = imovel && imovel.proprietarios.find((s) => s.fornecedor === Number(r.codigo));
            if (socio) { $("#prop_quota").val(socio.quota); $("#prop_principal").prop("checked", socio.principal === "S"); }
            else if (!$("#prop_quota").val()) { const resto = Math.round((100 - somaQuotas()) * 100) / 100; if (resto > 0) $("#prop_quota").val(resto); }
            $("#prop_quota").trigger("focus");
        },
    });
}

function adicionarProprietario() {
    const f = $("#prop_texto").data("fornecedor");
    const quota = Math.round(lerNumero("#prop_quota") * 100) / 100;
    const taxa = Math.round(lerNumero("#prop_taxa") * 100) / 100;
    const outros = proprietarios.filter((_, i) => i !== editando);
    const problemas = [];
    if (!f) problemas.push({ campo: "#btn_buscar_prop", texto: "Escolha o proprietário (fornecedor)." });
    else if (outros.some((p) => p.fornecedor === f.fornecedor)) problemas.push({ campo: "#btn_buscar_prop", texto: "Este proprietário já está na lista de repasse." });
    if (quota <= 0 || quota > 100) problemas.push({ campo: "#prop_quota", texto: "Informe a quota (maior que zero e até 100%)." });
    const somaOutros = outros.reduce((t, p) => t + p.quota, 0);
    if (quota > 0 && somaOutros + quota > 100.009) problemas.push({ campo: "#prop_quota", texto: `A soma das quotas passaria de 100% (já lançado: ${num(somaOutros)}%).` });
    if (taxa <= 0 || taxa > 100) problemas.push({ campo: "#prop_taxa", texto: "Informe a % da taxa de administração (maior que zero e até 100)." });
    if ($("#prop_principal").is(":checked") && outros.some((p) => p.principal === "S")) problemas.push({ campo: "#prop_principal", texto: "Já existe um proprietário principal." });
    if (problemas.length) return revisar("Revise o proprietário", problemas);
    const item = { ...f, quota, taxa_adm: taxa, principal: $("#prop_principal").is(":checked") ? "S" : "N", repassar: $("#prop_repassar").is(":checked") ? "S" : "N" };
    if (editando >= 0) proprietarios[editando] = item;
    else proprietarios.push(item);
    marcarAlterado();
    limparLinhaProprietario();
    desenharProprietarios();
}

function editarProprietario(i) {
    const p = proprietarios[i];
    editando = i;
    $("#prop_codigo").val(p.fornecedor);
    $("#prop_texto").val(`${p.fornecedor} - ${p.nome}`).data("fornecedor", { fornecedor: p.fornecedor, nome: p.nome, cnpj: p.cnpj || "" });
    $("#prop_quota").val(p.quota);
    $("#prop_taxa").val(p.taxa_adm);
    $("#prop_principal").prop("checked", p.principal === "S");
    $("#prop_repassar").prop("checked", p.repassar !== "N");
    $("#btn_adicionar_prop span").text("Atualizar");
    desenharProprietarios();
    $("#prop_quota").trigger("focus");
}

async function removerProprietario(i) {
    const p = proprietarios[i];
    const r = await Swal.fire({
        icon: "question", title: "Retirar o proprietário?", html: `${escapar(p.nome)} (cód. ${escapar(p.fornecedor)})<br><small class="text-muted">A retirada só vale ao salvar.</small>`,
        showCancelButton: true, confirmButtonText: "Retirar", cancelButtonText: "Cancelar",
    });
    if (!r.isConfirmed) return;
    proprietarios.splice(i, 1);
    if (editando === i) limparLinhaProprietario();
    else if (editando > i) editando -= 1;
    marcarAlterado();
    desenharProprietarios();
}

/** Preenche o repasse com os sócios do imóvel e a taxa informada (sem taxa, sugere 10%, como o desktop). */
async function preencherComImovel() {
    if (!imovel) return;
    if (!imovel.proprietarios.length) return Swal.fire({ icon: "info", title: "Imóvel sem proprietários", text: "Cadastre os proprietários do imóvel em Imobiliária > Imóveis ou adicione-os aqui." });
    const resp = await Swal.fire({
        icon: "question",
        title: "Preencher com os proprietários do imóvel?",
        html: `${imovel.proprietarios.length} proprietário(s) do imóvel ${escapar(imovel.nome)}, com a quota de cada um.${proprietarios.length ? "<br><b>Os proprietários que já estão na lista serão substituídos.</b>" : ""}`,
        input: "number",
        inputLabel: "Taxa de administração (%) de todos",
        inputValue: lerNumero("#prop_taxa") || 10,
        inputAttributes: { min: 0.01, max: 100, step: 0.01 },
        inputValidator: (v) => (!(Number(v) > 0 && Number(v) <= 100) ? "Informe a taxa (maior que zero e até 100)." : undefined),
        showCancelButton: true, confirmButtonText: "Preencher", cancelButtonText: "Cancelar",
    });
    if (!resp.isConfirmed) return;
    const taxa = Math.round(Number(resp.value) * 100) / 100;
    proprietarios = imovel.proprietarios.map((s) => ({ fornecedor: s.fornecedor, nome: s.nome || s.fantasia || "", cnpj: s.cnpj, quota: s.quota, taxa_adm: taxa, principal: s.principal, repassar: "S" }));
    $("#prop_taxa").val(taxa);
    limparLinhaProprietario();
    marcarAlterado();
    desenharProprietarios();
    const semQuota = imovel.proprietarios.filter((s) => !(s.quota > 0));
    if (semQuota.length) toastr["warning"](`Confira a quota de: ${semQuota.map((s) => s.nome).join(", ")}.`, "Quota zerada no imóvel");
}

// ---------------------------------------------------------------- nota de serviço

async function carregarTributacoes(item, selecionada = 0) {
    const lista = Number(item) ? await api_get("/contrato_adm/tributacoes", { item }).catch(() => []) : [];
    const opcoesTrib = Array.isArray(lista) ? lista : [];
    const $s = $("#tributacao_municipio_id").html('<option value="0">Nenhuma</option>' + opcoesTrib.map((t) => `<option value="${t.id}">${escapar(t.codigo)} - ${escapar(t.descricao)}</option>`).join(""));
    // Tributação gravada que não veio na lista: continua visível
    if (selecionada && !opcoesTrib.some((t) => Number(t.id) === Number(selecionada))) $s.append(new Option(registro && registro.tributacao_municipio ? registro.tributacao_municipio : `${selecionada}`, selecionada));
    $s.val(String(selecionada || 0));
}

function escolherItemServico() {
    abrirBusca({
        titulo: "Item da lista de serviços (LC 116)",
        endpoint: "/contrato_adm/lista_servicos",
        placeholder: "Código (ex.: 17.12) ou palavras da descrição",
        item: (r) => ({ codigo: r.codigo_servico, titulo: r.descricao, subtitulo: "", detalhes: [] }),
        aoSelecionar: (r) => {
            $("#item_servico").val(r.codigo);
            $("#item_servico_texto").val(`${r.codigo_servico} - ${r.descricao}`).attr("title", r.descricao);
            carregarTributacoes(r.codigo);
            marcarAlterado();
        },
        aoLimpar: () => { $("#item_servico").val(0); $("#item_servico_texto").val("").attr("title", ""); carregarTributacoes(0); marcarAlterado(); },
        temValor: () => Number($("#item_servico").val()) > 0,
    });
}

function escolherNbs() {
    abrirBusca({
        titulo: "Item NBS",
        endpoint: "/contrato_adm/nbs",
        placeholder: "Código (ex.: 1.1001) ou palavras da descrição",
        item: (r) => ({ codigo: r.codigo_nbs, titulo: r.descricao, subtitulo: "", detalhes: [] }),
        aoSelecionar: (r) => {
            $("#item_servico_nbs").val(r.codigo);
            $("#item_servico_nbs_texto").val(`${r.codigo_nbs} - ${r.descricao}`).attr("title", r.descricao);
            marcarAlterado();
        },
        aoLimpar: () => { $("#item_servico_nbs").val(0); $("#item_servico_nbs_texto").val("").attr("title", ""); marcarAlterado(); },
        temValor: () => Number($("#item_servico_nbs").val()) > 0,
    });
}

// ---------------------------------------------------------------- anexos

const tamanhoTexto = (b) => (b >= 1048576 ? `${num(b / 1048576, 1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const ehImagem = (tipo) => [".JPG", ".JPEG"].includes(String(tipo || "").toUpperCase());
const iconeAnexo = (tipo) => (tipo === ".PDF" ? "fa-file-pdf text-danger" : "fa-file-image text-primary");
const cartaoAnexo = (icone, titulo, sub, botoes) => `<div class="d-flex align-items-center border rounded p-2 mb-2" style="gap:.6rem">
    <i class="fas ${icone} fa-lg fa-fw"></i>
    <div class="flex-fill" style="min-width:0"><div class="grid-titulo text-truncate">${titulo}</div><div class="grid-subtitulo">${sub}</div></div>${botoes}</div>`;

function desenharAnexos() {
    const visiveis = anexosExistentes.filter((a) => !anexosRemover.includes(a.id));
    $("#qtd_anexos").text(visiveis.length + anexosNovos.length + anexosOrigem.length);
    const remover = (classe, atributo) => (leitura() ? "" : `<button type="button" class="btn btn-sm btn-light border ${classe}" ${atributo} title="Remover"><i class="fas fa-times text-danger"></i></button>`);
    const itens = [
        ...visiveis.map((a) => cartaoAnexo(iconeAnexo(a.tipo), escapar(a.descricao), `${escapar(a.tipo)} · ${tamanhoTexto(a.tamanho)}${a.data_cadastro ? ` · ${dataBr(a.data_cadastro)}` : ""}`,
            `${ehImagem(a.tipo) ? `<button type="button" class="btn btn-sm btn-light border btn-ver-anexo" data-id="${a.id}" title="Ver a imagem"><i class="fas fa-eye"></i></button>` : ""}
            <button type="button" class="btn btn-sm btn-light border btn-abrir-anexo" data-id="${a.id}" title="Abrir ou baixar"><i class="fas fa-download"></i><span class="d-none d-md-inline ml-1">Baixar</span></button>${remover("btn-remover-anexo", `data-id="${a.id}"`)}`)),
        ...anexosOrigem.map((a, i) => cartaoAnexo(iconeAnexo(a.tipo), `${escapar(a.descricao)} <span class="badge badge-info">do contrato ${duplicadoDe()}</span>`, `${escapar(a.tipo)} · ${tamanhoTexto(a.tamanho)}`,
            remover("btn-remover-anexo-origem", `data-i="${i}"`))),
        ...anexosNovos.map((a, i) => cartaoAnexo(iconeAnexo(a.tipo), `${escapar(a.descricao)} <span class="badge badge-warning">a gravar</span>`, `${escapar(a.arquivo)} · ${tamanhoTexto(a.tamanho)}`,
            `${ehImagem(a.tipo) ? `<button type="button" class="btn btn-sm btn-light border btn-ver-anexo-novo" data-i="${i}" title="Ver a imagem"><i class="fas fa-eye"></i></button>` : ""}${remover("btn-remover-anexo-novo", `data-i="${i}"`)}`)),
    ];
    $("#lista_anexos").html(itens.join("") || '<p class="text-muted mb-2">Nenhum anexo.</p>');
}

function mostrarPrevia(url, descricao) {
    $("#previa_anexo").removeClass("d-none").html(`<img src="${url}" alt="${escapar(descricao)}" class="img-fluid border rounded" style="max-height:360px"><div class="grid-subtitulo mt-1">${escapar(descricao)}</div>`);
}

function esconderPrevia() {
    $("#previa_anexo").addClass("d-none").empty();
}

function adicionarAnexo() {
    const descricao = $("#anexo_descricao").val().trim();
    const arquivo = $("#anexo_arquivo")[0].files[0];
    const problemas = [];
    if (!descricao) problemas.push({ campo: "#anexo_descricao", texto: "Informe a descrição do anexo." });
    const extensao = arquivo ? EXTENSOES[String(arquivo.name.split(".").pop() || "").toLowerCase()] : null;
    if (!arquivo) problemas.push({ campo: "#anexo_arquivo", texto: "Escolha o arquivo." });
    else if (!extensao) problemas.push({ campo: "#anexo_arquivo", texto: "Só são aceitos arquivos JPG, JPEG ou PDF." });
    else if (arquivo.size > TAMANHO_MAX) problemas.push({ campo: "#anexo_arquivo", texto: `O arquivo tem ${tamanhoTexto(arquivo.size)}; o máximo é 1,5 MB.` });
    if (problemas.length) return revisar("Revise o anexo", problemas);
    const leitor = new FileReader();
    leitor.onload = () => {
        const dataUrl = String(leitor.result);
        anexosNovos.push({ descricao, tipo: extensao, arquivo: arquivo.name, tamanho: arquivo.size, dataUrl, conteudo: dataUrl.replace(/^data:[^,]*,/, "") });
        $("#anexo_descricao").val("");
        $("#anexo_arquivo").val("");
        marcarAlterado();
        desenharAnexos();
        if (ehImagem(extensao)) mostrarPrevia(dataUrl, descricao);
    };
    leitor.onerror = () => toastr["error"]("Não foi possível ler o arquivo.");
    leitor.readAsDataURL(arquivo);
}

/** Arquivo gravado (a API devolve o conteúdo; o pedido leva o token do usuário). */
async function baixarAnexo(id) {
    const resposta = await fetch(`${window.api_url}/contrato_adm/${encodeURIComponent(registro.codigo)}/anexo/${encodeURIComponent(id)}`, { headers: { ...window.headers, Accept: "*/*" } });
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    return URL.createObjectURL(await resposta.blob());
}

/** Abre o anexo gravado numa nova aba (o navegador mostra o PDF ou a imagem, ou baixa o arquivo). */
async function abrirAnexo(id) {
    const aba = window.open("", "_blank");
    try {
        const url = await baixarAnexo(id);
        if (aba) aba.location.href = url;
        else window.open(url, "_blank");
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
        if (aba) aba.close();
        toastr["error"]("Não foi possível abrir o anexo agora. Tente novamente.");
    }
}

/** Mostra a imagem gravada na própria tela, abaixo da lista. */
async function verAnexo(id) {
    const a = anexosExistentes.find((x) => String(x.id) === String(id));
    try { mostrarPrevia(await baixarAnexo(id), a ? a.descricao : ""); } catch (e) { toastr["error"]("Não foi possível carregar a imagem agora."); }
}

// ---------------------------------------------------------------- carga

function preencher(r, { duplicacao = false } = {}) {
    garantirEmpresa(r.filial, r.empresa_nome);
    $("#imovel").val(r.imovel);
    $("#imovel_texto").val(r.imovel ? `${r.imovel} - ${r.imovel_nome || ""}` : "");
    $("#ativo").prop("checked", duplicacao ? true : r.ativo !== "N");
    $("#aluguel_garantido").prop("checked", r.aluguel_garantido === "S");
    $("#duracao").val(r.duracao || 1);
    if (!duplicacao) {
        $("#vigencia_inicial").val(r.vigencia_inicial || "");
        $("#vigencia_final").val(r.vigencia_final || "");
    }
    $("#valor_aluguel").val(r.valor_aluguel || "");
    $("#perc_taxa_adm13").val(r.perc_taxa_adm13 || "");
    $("#item_servico").val(r.item_servico || 0);
    $("#item_servico_texto").val(r.item_servico ? `${r.item_servico_codigo || r.item_servico} - ${r.item_servico_descricao || ""}` : "").attr("title", r.item_servico_descricao || "");
    $("#item_servico_nbs").val(r.item_servico_nbs || 0);
    $("#item_servico_nbs_texto").val(r.item_servico_nbs ? `${r.item_servico_nbs_codigo || r.item_servico_nbs} - ${r.item_servico_nbs_descricao || ""}` : "").attr("title", r.item_servico_nbs_descricao || "");
    carregarTributacoes(r.item_servico, r.tributacao_municipio_id);
    proprietarios = r.proprietarios.map((p) => ({ fornecedor: p.fornecedor, nome: p.nome || p.fantasia || "", cnpj: p.cnpj, quota: p.quota, taxa_adm: p.taxa_adm, principal: p.principal, repassar: p.repassar }));
    if (proprietarios[0]) $("#prop_taxa").val(proprietarios[0].taxa_adm);
}

async function carregar() {
    const resposta = await api_requisicao("GET", "/contrato_adm/" + encodeURIComponent($("#id").val()));
    if (!resposta.ok || !resposta.dados || resposta.dados.imovel === undefined) {
        Swal.fire({ icon: "error", title: "Contrato não encontrado", text: resposta.mensagem || "" }).then(() => (location.href = urlBase() + "/realty/administration_contracts"));
        return false;
    }
    registro = resposta.dados;
    preencher(registro);
    $("#data_cadastro").text(dataBr(registro.data_cadastro) || "—");
    $("#data_alteracao").text(dataBr(registro.data_alteracao) || "—");
    anexosExistentes = registro.anexos;
    const avisos = [];
    if (registro.situacao === "C") avisos.push(`<i class="fas fa-ban mr-1"></i> Contrato <b>cancelado</b> em ${dataBr(registro.data_cancelamento)}. O motivo está em "Registros do contrato".`);
    if (registro.data_duplicacao) avisos.push(`<i class="fas fa-copy mr-1"></i> Contrato duplicado (renovado) em ${dataBr(registro.data_duplicacao)}.`);
    $("#aviso_situacao").toggleClass("d-none", !avisos.length).html(avisos.join("<br>"));
    await carregarImovel(registro.imovel);
    return true;
}

/** Duplicação: dados do contrato de origem, sem a vigência; os anexos dele vão junto (podem ser retirados). */
async function carregarOrigem(codigo) {
    const resposta = await api_requisicao("GET", `/contrato_adm/${encodeURIComponent(codigo)}`);
    if (!resposta.ok) {
        Swal.fire({ icon: "error", title: "Contrato de origem não encontrado", text: resposta.mensagem || "" }).then(() => (location.href = urlBase() + "/realty/administration_contracts"));
        return false;
    }
    const origem = resposta.dados;
    const problemas = [];
    if (origem.data_duplicacao) problemas.push(`O contrato ${origem.codigo} já foi duplicado em ${dataBr(origem.data_duplicacao)}.`);
    if (origem.situacao === "C") problemas.push(`O contrato ${origem.codigo} está cancelado.`);
    if (problemas.length) {
        await Swal.fire({ icon: "warning", title: "Não é possível duplicar", text: problemas.join(" ") });
        location.href = urlBase() + "/realty/administration_contracts";
        return false;
    }
    preencher(origem, { duplicacao: true });
    anexosOrigem = origem.anexos;
    // Nova vigência: começa no dia seguinte ao fim do contrato de origem
    if (origem.vigencia_final) {
        const d = new Date(`${origem.vigencia_final}T12:00:00`);
        d.setDate(d.getDate() + 1);
        $("#vigencia_inicial").val(d.toISOString().slice(0, 10));
        calcularFim();
    }
    await carregarImovel(origem.imovel);
    return true;
}

async function carregarConsultas() {
    const id = encodeURIComponent($("#id").val());
    const [extras, registros] = await Promise.all([
        api_requisicao("GET", `/contrato_adm/${id}/extras`), api_requisicao("GET", `/contrato_adm/${id}/registros`),
    ]);
    $("#qtd_extras").text(extras.ok ? extras.dados.data.length : "—");
    $("#lista_extras").html(extras.ok ? tabelaExtras(extras.dados.data) : '<p class="text-muted mb-0">Não foi possível carregar os lançamentos extras.</p>');
    $("#qtd_registros").text(registros.ok ? registros.dados.data.length : "—");
    $("#lista_registros").html(registros.ok ? tabelaRegistros(registros.dados.data) : '<p class="text-muted mb-0">Não foi possível carregar os registros.</p>');
}

// ---------------------------------------------------------------- validação e gravação

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    if (!$("#filial").val()) pendentes.push({ campo: "#filial", texto: "Empresa (administradora)" });
    if (!$("#imovel").val()) pendentes.push({ campo: "#btn_buscar_imovel", texto: "Imóvel" });
    if (imovel && imovel.tipo_admin === "P" && (!registro || registro.imovel !== imovel.codigo)) pendentes.push({ campo: "#btn_buscar_imovel", texto: "O imóvel é próprio: não precisa de contrato de administração" });
    const inicio = $("#vigencia_inicial").val();
    const fim = $("#vigencia_final").val();
    if (!inicio) pendentes.push({ campo: "#vigencia_inicial", texto: "Início da vigência" });
    if (!fim) pendentes.push({ campo: "#vigencia_final", texto: "Fim da vigência" });
    if (inicio && fim && fim < inicio) pendentes.push({ campo: "#vigencia_final", texto: "O fim da vigência deve ser igual ou depois do início" });
    const anos = parseInt($("#duracao").val(), 10);
    if (!(anos >= 1 && anos <= 99)) pendentes.push({ campo: "#duracao", texto: "Duração: de 1 a 99 anos" });
    if (lerNumero("#valor_aluguel") < 0) pendentes.push({ campo: "#valor_aluguel", texto: "Valor do aluguel: não pode ser negativo" });
    const taxa13 = lerNumero("#perc_taxa_adm13");
    if (taxa13 < 0 || taxa13 > 100) pendentes.push({ campo: "#perc_taxa_adm13", texto: "% da taxa de administração do 13º: de 0 a 100" });
    if (!proprietarios.length) pendentes.push({ campo: "#btn_buscar_prop", texto: "Inclua ao menos um proprietário na lista de repasse" });
    const soma = somaQuotas();
    if (proprietarios.length && Math.abs(soma - 100) > 0.009) pendentes.push({ campo: "#prop_quota", texto: `As quotas dos proprietários somam ${num(soma)}%; precisam somar 100%` });
    const principais = proprietarios.filter((p) => p.principal === "S").length;
    if (proprietarios.length > 1 && principais !== 1) pendentes.push({ campo: "#prop_principal", texto: principais ? "Marque só um proprietário como principal" : "Marque um proprietário como principal" });
    if (proprietarios.some((p) => !(Number(p.taxa_adm) > 0))) pendentes.push({ campo: "#prop_taxa", texto: "Informe a taxa de administração de todos os proprietários" });
    if (editando >= 0) pendentes.push({ campo: "#btn_adicionar_prop", texto: 'Termine a alteração do proprietário (clique em "Atualizar")' });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;
    // Como o desktop: o aluguel garantido pede confirmação
    if ($("#aluguel_garantido").is(":checked") && (!registro || registro.aluguel_garantido !== "S")) {
        const r = await Swal.fire({
            icon: "question", title: "Gravar com aluguel garantido?",
            text: "Com aluguel garantido, a administradora repassa o aluguel ao proprietário mesmo sem o pagamento do locatário.",
            showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar",
        });
        if (!r.isConfirmed) return;
    }
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        filial: Number($("#filial").val()),
        imovel: Number($("#imovel").val()),
        vigencia_inicial: $("#vigencia_inicial").val(),
        vigencia_final: $("#vigencia_final").val(),
        duracao: parseInt($("#duracao").val(), 10) || 1,
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        aluguel_garantido: $("#aluguel_garantido").is(":checked") ? "S" : "N",
        valor_aluguel: lerNumero("#valor_aluguel"),
        perc_taxa_adm13: lerNumero("#perc_taxa_adm13"),
        item_servico: Number($("#item_servico").val()) || 0,
        tributacao_municipio_id: Number($("#tributacao_municipio_id").val()) || 0,
        item_servico_nbs: Number($("#item_servico_nbs").val()) || 0,
        proprietarios: proprietarios.map((p) => ({ fornecedor: p.fornecedor, quota: p.quota, taxa_adm: p.taxa_adm, principal: proprietarios.length === 1 ? "S" : p.principal, repassar: p.repassar })),
        anexos_novos: anexosNovos.map((a) => ({ descricao: a.descricao, tipo: a.tipo, conteudo: a.conteudo })),
        anexos_remover: anexosRemover,
    };
    if (duplicadoDe()) {
        dados.duplicado_de = duplicadoDe();
        dados.anexos_copiar = anexosOrigem.map((a) => a.id);
    }
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/contrato_adm/" + encodeURIComponent($("#id").val()), dados)
        : await api_requisicao("POST", "/contrato_adm/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o contrato");
        return;
    }

    alterado = false;
    const avisos = (resultado.dados && resultado.dados.avisos) || [];
    const codigo = resultado.dados && resultado.dados.codigo;
    const voltar = () => (location.href = `${urlBase()}/realty/administration_contracts${modo === "edit" ? "" : codigo ? `/view/${encodeURIComponent(codigo)}` : ""}`);
    const titulo = modo === "edit" ? "Contrato atualizado" : duplicadoDe() ? `Contrato ${codigo} criado (duplicação do ${duplicadoDe()})` : `Contrato ${codigo} cadastrado`;
    if (avisos.length) {
        await Swal.fire({ icon: "info", title: titulo, html: `<ul class="text-left mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` });
        voltar();
        return;
    }
    toastr["success"](titulo + ".", "Sucesso");
    setTimeout(voltar, 600);
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        await carregarOpcoes();
        if (modo === "create") {
            if (opcoes.padrao) $("#filial").val(String(opcoes.padrao));
            if (duplicadoDe()) {
                if (!(await carregarOrigem(duplicadoDe()))) return;
            } else {
                $("#aluguel_garantido").prop("checked", opcoes.aluguel_garantido === "S");
                $("#prop_taxa").val(10);
            }
        } else {
            iniciarHistorico({ tabela: "contrato_adm", registroId: $("#id").val() });
            if (!(await carregar())) return;
            carregarConsultas();
        }
        desenharProprietarios();
        desenharAnexos();

        $("#lista_anexos").on("click", ".btn-abrir-anexo", function () { abrirAnexo($(this).data("id")); });
        $("#lista_anexos").on("click", ".btn-ver-anexo", function () { verAnexo($(this).data("id")); });
        $("#lista_anexos").on("click", ".btn-ver-anexo-novo", function () { const a = anexosNovos[Number($(this).data("i"))]; if (a) mostrarPrevia(a.dataUrl, a.descricao); });
        if (leitura()) return;

        $("#btn_buscar_imovel, #imovel_texto").on("click", escolherImovel);
        $("#bloco_locacao").on("click", "#btn_usar_locacao", () => usarLocacao());
        $("#vigencia_inicial, #duracao").on("change input", calcularFim);
        $("#ativo").on("change", desenharAlertaImovel);
        $("#btn_preencher_imovel").on("click", preencherComImovel);
        $("#btn_apagar_lista").on("click", async () => {
            if (!proprietarios.length) return;
            const r = await Swal.fire({ icon: "question", title: "Apagar toda a lista de repasse?", showCancelButton: true, confirmButtonText: "Apagar", cancelButtonText: "Cancelar" });
            if (!r.isConfirmed) return;
            proprietarios = [];
            limparLinhaProprietario();
            marcarAlterado();
            desenharProprietarios();
        });
        $("#btn_buscar_prop, #prop_texto").on("click", buscarProprietario);
        $("#btn_adicionar_prop").on("click", adicionarProprietario);
        $("#prop_quota, #prop_taxa").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); adicionarProprietario(); } });
        $("#tabela_proprietarios").on("click", ".btn-editar-prop", function () { editarProprietario(Number($(this).data("i"))); });
        $("#tabela_proprietarios").on("click", ".btn-remover-prop", function () { removerProprietario(Number($(this).data("i"))); });
        $("#btn_item_servico, #item_servico_texto").on("click", escolherItemServico);
        $("#btn_item_nbs, #item_servico_nbs_texto").on("click", escolherNbs);
        $("#btn_adicionar_anexo").on("click", adicionarAnexo);
        $("#lista_anexos").on("click", ".btn-remover-anexo", function () { anexosRemover.push(Number($(this).data("id"))); marcarAlterado(); desenharAnexos(); esconderPrevia(); });
        $("#lista_anexos").on("click", ".btn-remover-anexo-novo", function () { anexosNovos.splice(Number($(this).data("i")), 1); desenharAnexos(); esconderPrevia(); });
        $("#lista_anexos").on("click", ".btn-remover-anexo-origem", function () { anexosOrigem.splice(Number($(this).data("i")), 1); marcarAlterado(); desenharAnexos(); });

        $("#form-contrato").on("input change", marcarAlterado);
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create" && !duplicadoDe()) $("#filial").trigger("focus");
        else $("#vigencia_inicial").trigger("focus");
    });
}
