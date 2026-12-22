import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaFornecedor } from "../../../helpers/buscas/fornecedor.js";

/*
 * Cadastro de imóvel (criar, editar e visualizar), como u_cadastroboxes.pas do desktop:
 *   - identificação, empresa (só as liberadas ao usuário; o cadastro novo já vem com a empresa do login) e tipo de
 *     administração obrigatórios; identificação repetida na empresa só gera aviso;
 *   - proprietários (fornecedores) com quota, % de taxa de administração do 13º e principal: quotas somando 100% e
 *     um único principal (com um só proprietário, ele é o principal);
 *   - valor sugerido, áreas, observação e anexos (JPG, JPEG, BMP ou PDF de até 1,5 MB, gravados ao salvar);
 *   - módulo Shopping: coeficientes (com os totais da empresa) e código externo.
 * A API confere tudo de novo (422 com a lista dos problemas; não inativa imóvel locado nem retira proprietário com
 * contrato de administração ativo).
 */

const TIPOS = { P: "Própria", A: "Administrada" };
const EXTENSOES = { jpg: ".JPG", jpeg: ".JPEG", bmp: ".BMP", pdf: ".PDF" };
const TAMANHO_MAX = 1.5 * 1024 * 1024;

let modo = "create";
let alterado = false;
let opcoes = { empresas: [], tipos: [], padrao: null, shopping: false };
let registro = null;
let proprietarios = [];
let editando = -1;
let anexosExistentes = [];
let anexosNovos = [];
let anexosRemover = [];
let totaisEmpresa = null;

const urlBase = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join("/") : "");
const num = (v, casas = 2) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const lerNumero = (seletor) => { const v = parseFloat(String($(seletor).val() ?? "").replace(",", ".")); return Number.isFinite(v) ? v : 0; };
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const leitura = () => modo === "view";
const marcarAlterado = () => { if (!leitura()) alterado = true; };

// ---------------------------------------------------------------- empresas e tipos

function desenharTipos() {
    const filial = Number($("#filial").val()) || 0;
    const atual = $("#tipo_admin_codigo").val() || (registro ? String(registro.tipo_admin_codigo || "") : "");
    const $s = $("#tipo_admin_codigo").empty().append(new Option(opcoes.tipos.length ? "Escolha o tipo" : "Nenhum tipo cadastrado", ""));
    // Os tipos da empresa escolhida primeiro; os demais (de outras empresas ou sem empresa) depois
    const grupos = new Map();
    opcoes.tipos.forEach((t) => {
        const chave = t.filial === filial ? "atual" : t.filial ? `e${t.filial}` : "geral";
        if (!grupos.has(chave)) grupos.set(chave, { rotulo: t.filial ? `Empresa ${t.filial}${t.empresa_nome ? ` - ${t.empresa_nome}` : ""}` : "Todas as empresas", tipos: [] });
        grupos.get(chave).tipos.push(t);
    });
    const ordem = [...grupos.keys()].sort((a, b) => (a === "atual" ? -1 : b === "atual" ? 1 : a.localeCompare(b, undefined, { numeric: true })));
    ordem.forEach((chave) => {
        const g = grupos.get(chave);
        const $grupo = $("<optgroup>").attr("label", g.rotulo);
        g.tipos.forEach((t) => $grupo.append(new Option(`${t.codigo} - ${t.tipo_nome}`, t.codigo)));
        $s.append($grupo);
    });
    // Tipo gravado que não existe mais: continua visível para não perder o valor
    if (atual && !$s.find(`option[value="${atual}"]`).length && atual !== "0") $s.append(new Option(`${atual} - não encontrado`, atual));
    $s.val(atual && atual !== "0" ? atual : "");
}

async function carregarOpcoes() {
    const r = await api_get("/imovel/opcoes").catch(() => null);
    opcoes = { empresas: [], tipos: [], padrao: null, shopping: false, ...(r || {}) };
    const $f = $("#filial").empty().append(new Option(opcoes.empresas.length ? "Escolha a empresa" : "Nenhuma empresa liberada para você", ""));
    opcoes.empresas.forEach((e) => $f.append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    $("#card_shopping").toggleClass("d-none", !opcoes.shopping);
    desenharTipos();
}

// ---------------------------------------------------------------- identificação repetida

let temporizadorRepetido = null;
function conferirRepetido() {
    clearTimeout(temporizadorRepetido);
    temporizadorRepetido = setTimeout(async () => {
        const identificacao = $("#identificacao").val().trim();
        const filial = $("#filial").val();
        const $a = $("#alerta_repetido");
        if (!identificacao || !filial) return $a.addClass("d-none").empty();
        const lista = await api_get("/imovel/repetidos", { filial, identificacao, codigo: registro ? registro.codigo : "" }).catch(() => []);
        if (!Array.isArray(lista) || !lista.length) return $a.addClass("d-none").empty();
        $a.removeClass("d-none").html(`Já existe imóvel com esta identificação na empresa: ${lista.map((r) =>
            `<a href="${urlBase()}/realty/properties/view/${encodeURIComponent(r.codigo)}" target="_blank" rel="noopener">código ${escapar(r.codigo)}</a>`).join(", ")}. Você pode gravar mesmo assim.`);
    }, 400);
}

// ---------------------------------------------------------------- proprietários

const somaQuotas = () => Math.round(proprietarios.reduce((t, p) => t + (Number(p.quota) || 0), 0) * 100) / 100;

function desenharProprietarios() {
    const $corpo = $("#tabela_proprietarios tbody").empty();
    if (!proprietarios.length) {
        $corpo.append(`<tr><td colspan="${leitura() ? 4 : 5}" class="text-muted">Nenhum proprietário. ${leitura() ? "" : "Escolha o fornecedor, informe a quota e clique em Adicionar."}</td></tr>`);
    }
    proprietarios.forEach((p, i) => {
        const acoes = leitura() ? "" : `<td class="text-right text-nowrap">
            <button type="button" class="btn btn-sm btn-light border btn-editar-prop" data-i="${i}" title="Alterar"><i class="fas fa-pen"></i></button>
            <button type="button" class="btn btn-sm btn-light border btn-remover-prop" data-i="${i}" title="Retirar"><i class="fas fa-times text-danger"></i></button></td>`;
        $corpo.append(`<tr class="${i === editando ? "table-active" : ""}">
            <td><div class="grid-titulo">${escapar(p.nome || `Fornecedor ${p.fornecedor}`)}</div><div class="grid-subtitulo">Cód. ${escapar(p.fornecedor)}${p.cnpj ? ` · ${escapar(p.cnpj)}` : ""}</div></td>
            <td class="text-right grid-numero">${num(p.quota)}%</td>
            <td class="text-right grid-numero">${num(p.taxa_decimo)}%</td>
            <td>${proprietarios.length === 1 || p.principal === "S" ? '<span class="badge badge-primary">Principal</span>' : ""}</td>${acoes}</tr>`);
    });
    const soma = somaQuotas();
    $("#soma_quotas").text(`${num(soma)}%`).toggleClass("text-danger", proprietarios.length > 0 && Math.abs(soma - 100) > 0.001);
    const principais = proprietarios.filter((p) => p.principal === "S").length;
    const avisos = [];
    if (proprietarios.length && Math.abs(soma - 100) > 0.001) avisos.push(`As quotas somam ${num(soma)}%; precisam somar 100%.`);
    if (proprietarios.length > 1 && principais !== 1) avisos.push(principais ? "Marque só um proprietário como principal." : "Marque um proprietário como principal.");
    $("#alerta_quotas").toggleClass("d-none", !avisos.length).text(avisos.join(" "));
}

function limparLinhaProprietario() {
    editando = -1;
    $("#prop_codigo").val("");
    $("#prop_texto").val("").removeData("fornecedor");
    $("#prop_quota").val("");
    $("#prop_principal").prop("checked", false);
    $("#btn_adicionar_prop span").text("Adicionar");
}

function buscarFornecedor() {
    // Busca de fornecedor única do projeto (helpers/buscas/fornecedor.js)
    abrirBusca({
        ...configBuscaFornecedor({ titulo: "Proprietário (fornecedor)" }),
        aoSelecionar: (r) => {
            const nome = textoValido(r.razao_social) || textoValido(r.nome_fantasia) || `Fornecedor ${r.codigo}`;
            $("#prop_codigo").val(r.codigo);
            $("#prop_texto").val(`${r.codigo} - ${nome}`).data("fornecedor", { fornecedor: Number(r.codigo), nome, cnpj: r.cnpj || "" });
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
    else if (outros.some((p) => p.fornecedor === f.fornecedor)) problemas.push({ campo: "#btn_buscar_prop", texto: "Este proprietário já está na lista." });
    if (quota <= 0 || quota > 100) problemas.push({ campo: "#prop_quota", texto: "Informe a quota (maior que zero e até 100%)." });
    const somaOutros = outros.reduce((t, p) => t + p.quota, 0);
    if (quota > 0 && somaOutros + quota > 100.0001) problemas.push({ campo: "#prop_quota", texto: `A soma das quotas passaria de 100% (já lançado: ${num(somaOutros)}%).` });
    if (taxa <= 0 || taxa > 100) problemas.push({ campo: "#prop_taxa", texto: "Informe a % de taxa de administração do 13º (maior que zero e até 100)." });
    if ($("#prop_principal").is(":checked") && outros.some((p) => p.principal === "S")) problemas.push({ campo: "#prop_principal", texto: "Já existe um proprietário principal." });
    if (problemas.length) {
        Swal.fire({ icon: "warning", title: "Revise o proprietário", html: `<ul class="text-left mb-0">${problemas.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` })
            .then(() => $(problemas[0].campo).trigger("focus"));
        return;
    }
    const item = { ...f, quota, taxa_decimo: taxa, principal: $("#prop_principal").is(":checked") ? "S" : "N" };
    if (editando >= 0) proprietarios[editando] = item;
    else proprietarios.push(item);
    marcarAlterado();
    limparLinhaProprietario();
    desenharProprietarios();
    // Sobra de quota: já sugere para o próximo
    const resto = Math.round((100 - somaQuotas()) * 100) / 100;
    if (resto > 0) $("#prop_quota").val(resto);
}

function editarProprietario(i) {
    const p = proprietarios[i];
    editando = i;
    $("#prop_codigo").val(p.fornecedor);
    $("#prop_texto").val(`${p.fornecedor} - ${p.nome}`).data("fornecedor", { fornecedor: p.fornecedor, nome: p.nome, cnpj: p.cnpj || "" });
    $("#prop_quota").val(p.quota);
    $("#prop_taxa").val(p.taxa_decimo);
    $("#prop_principal").prop("checked", p.principal === "S");
    $("#btn_adicionar_prop span").text("Atualizar");
    desenharProprietarios();
    $("#prop_quota").trigger("focus");
}

async function removerProprietario(i) {
    const p = proprietarios[i];
    const r = await Swal.fire({
        icon: "question", title: "Retirar o proprietário?", html: `${escapar(p.nome)} (cód. ${escapar(p.fornecedor)})<br><small class="text-muted">A retirada só vale ao salvar. Proprietário com contrato de administração ativo neste imóvel não pode ser retirado.</small>`,
        showCancelButton: true, confirmButtonText: "Retirar", cancelButtonText: "Cancelar",
    });
    if (!r.isConfirmed) return;
    proprietarios.splice(i, 1);
    if (editando === i) limparLinhaProprietario();
    else if (editando > i) editando -= 1;
    marcarAlterado();
    desenharProprietarios();
}

// ---------------------------------------------------------------- anexos

const tamanhoTexto = (b) => (b >= 1048576 ? `${num(b / 1048576, 1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const iconeAnexo = (tipo) => (tipo === ".PDF" ? "fa-file-pdf text-danger" : "fa-file-image text-primary");

function desenharAnexos() {
    const visiveis = anexosExistentes.filter((a) => !anexosRemover.includes(a.id));
    $("#qtd_anexos").text(visiveis.length + anexosNovos.length);
    const itens = [
        ...visiveis.map((a) => `<div class="d-flex align-items-center border rounded p-2 mb-2" style="gap:.6rem">
            <i class="fas ${iconeAnexo(a.tipo)} fa-lg fa-fw"></i>
            <div class="flex-fill" style="min-width:0"><div class="grid-titulo text-truncate">${escapar(a.descricao)}</div><div class="grid-subtitulo">${escapar(a.tipo)} · ${tamanhoTexto(a.tamanho)}${a.data_cadastro ? ` · ${dataBr(a.data_cadastro)}` : ""}</div></div>
            <button type="button" class="btn btn-sm btn-light border btn-abrir-anexo" data-id="${a.id}" title="Abrir"><i class="fas fa-external-link-alt"></i><span class="d-none d-md-inline ml-1">Abrir</span></button>
            ${leitura() ? "" : `<button type="button" class="btn btn-sm btn-light border btn-remover-anexo" data-id="${a.id}" title="Remover"><i class="fas fa-times text-danger"></i></button>`}
        </div>`),
        ...anexosNovos.map((a, i) => `<div class="d-flex align-items-center border rounded p-2 mb-2" style="gap:.6rem">
            <i class="fas ${iconeAnexo(a.tipo)} fa-lg fa-fw"></i>
            <div class="flex-fill" style="min-width:0"><div class="grid-titulo text-truncate">${escapar(a.descricao)} <span class="badge badge-warning">a gravar</span></div><div class="grid-subtitulo">${escapar(a.arquivo)} · ${tamanhoTexto(a.tamanho)}</div></div>
            <button type="button" class="btn btn-sm btn-light border btn-remover-anexo-novo" data-i="${i}" title="Remover"><i class="fas fa-times text-danger"></i></button>
        </div>`),
    ];
    $("#lista_anexos").html(itens.join("") || '<p class="text-muted mb-2">Nenhum anexo.</p>');
}

function adicionarAnexo() {
    const descricao = $("#anexo_descricao").val().trim();
    const arquivo = $("#anexo_arquivo")[0].files[0];
    const problemas = [];
    if (!descricao) problemas.push({ campo: "#anexo_descricao", texto: "Informe a descrição do anexo." });
    const extensao = arquivo ? EXTENSOES[String(arquivo.name.split(".").pop() || "").toLowerCase()] : null;
    if (!arquivo) problemas.push({ campo: "#anexo_arquivo", texto: "Escolha o arquivo." });
    else if (!extensao) problemas.push({ campo: "#anexo_arquivo", texto: "Só são aceitos arquivos JPG, JPEG, BMP ou PDF." });
    else if (arquivo.size > TAMANHO_MAX) problemas.push({ campo: "#anexo_arquivo", texto: `O arquivo tem ${tamanhoTexto(arquivo.size)}; o máximo é 1,5 MB.` });
    if (problemas.length) {
        Swal.fire({ icon: "warning", title: "Revise o anexo", html: `<ul class="text-left mb-0">${problemas.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` })
            .then(() => $(problemas[0].campo).trigger("focus"));
        return;
    }
    const leitor = new FileReader();
    leitor.onload = () => {
        anexosNovos.push({ descricao, tipo: extensao, arquivo: arquivo.name, tamanho: arquivo.size, conteudo: String(leitor.result).replace(/^data:[^,]*,/, "") });
        $("#anexo_descricao").val("");
        $("#anexo_arquivo").val("");
        marcarAlterado();
        desenharAnexos();
    };
    leitor.onerror = () => toastr["error"]("Não foi possível ler o arquivo.");
    leitor.readAsDataURL(arquivo);
}

/** Abre o anexo gravado numa nova aba (a API devolve o arquivo; o pedido leva o token do usuário). */
async function abrirAnexo(id) {
    const aba = window.open("", "_blank");
    try {
        const resposta = await fetch(`${window.api_url}/imovel/${encodeURIComponent(registro.codigo)}/anexo/${id}`, { headers: { ...window.headers, Accept: "*/*" } });
        if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
        const url = URL.createObjectURL(await resposta.blob());
        if (aba) aba.location.href = url;
        else window.open(url, "_blank");
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
        if (aba) aba.close();
        toastr["error"]("Não foi possível abrir o anexo agora. Tente novamente.");
    }
}

// ---------------------------------------------------------------- shopping

async function carregarTotais() {
    if (!opcoes.shopping) return;
    const filial = $("#filial").val();
    totaisEmpresa = filial ? await api_get("/imovel/coeficientes", { filial, codigo: registro ? registro.codigo : "" }).catch(() => null) : null;
    atualizarTotais();
}

function atualizarTotais() {
    const campos = { condominio: "#coef_condominio", publicidade: "#coef_publicidade", chamada_capital: "#coef_chamada_capital" };
    Object.entries(campos).forEach(([chave, seletor]) => {
        // Imóvel inativo não entra na soma da empresa (como o desktop, que soma só os ativos)
        const proprio = $("#ativo").is(":checked") ? lerNumero(seletor) : 0;
        $(`#total_${chave}`).text(totaisEmpresa ? num((Number(totaisEmpresa[chave]) || 0) + proprio, 6) : "—");
    });
}

// ---------------------------------------------------------------- carga, validação e gravação

function desenharLocacao() {
    const lista = (registro && registro.locacoes) || [];
    const outras = Number(registro && registro.locacoes_outras_empresas) || 0;
    const avisoOutras = outras ? `<p class="ajuda mb-0 mt-2">Há ${outras} contrato${outras === 1 ? "" : "s"} de locação ativo${outras === 1 ? "" : "s"} em empresa não liberada para você.</p>` : "";
    if (!lista.length && outras) {
        $("#bloco_locacao").html(`${avisoOutras}<p class="ajuda mb-0">Enquanto houver contrato ativo, o imóvel não pode ser inativado.</p>`);
        return;
    }
    if (!lista.length) {
        $("#bloco_locacao").html('<p class="mb-0"><span class="badge badge-light border">Disponível</span> <span class="text-muted">sem contrato de locação ativo.</span></p>');
        return;
    }
    // No Shopping o box pode ter uma locação ativa em cada empresa (ex.: condomínio e publicidade)
    $("#bloco_locacao").html(lista.map((l, i) => {
        const vigencia = l.inicio && !l.fim ? `desde ${dataBr(l.inicio)}` : [dataBr(l.inicio), dataBr(l.fim)].filter(Boolean).join(" a ");
        const numero = l.shopping ? `<a href="${window.base_url || ""}/realty/shopping_leases/view/${encodeURIComponent(l.codigo)}" class="grid-numero">${escapar(l.codigo)}</a>` : `<span class="grid-numero">${escapar(l.codigo)}</span>`;
        return `<div class="${i ? "border-top pt-2 mt-2" : ""}">
        <div class="grid-titulo">${escapar(l.locatario_nome || `Locatário ${l.locatario}`)}</div>
        ${l.locatario_fantasia ? `<div class="grid-subtitulo">${escapar(l.locatario_fantasia)}</div>` : ""}
        <div class="mt-2">Contrato de locação ${numero}${vigencia ? ` · ${vigencia}` : ""}${l.valor ? ` · ${moeda(l.valor)}` : ""}</div>
        ${l.shopping && l.empresa_nome ? `<div class="grid-subtitulo">Empresa: ${escapar(l.empresa_nome)}</div>` : ""}</div>`;
    }).join("") + `${avisoOutras}
        <p class="ajuda mb-0 mt-2">${lista.length > 1 ? "Enquanto houver contrato ativo" : "Enquanto o contrato estiver ativo"}, o imóvel não pode ser inativado.</p>`);
}

async function carregar() {
    const resposta = await api_requisicao("GET", "/imovel/" + encodeURIComponent($("#id").val()));
    if (!resposta.ok || !resposta.dados || resposta.dados.identificacao === undefined) {
        Swal.fire({ icon: "error", title: "Imóvel não encontrado", text: resposta.mensagem || "" }).then(() => (location.href = urlBase() + "/realty/properties"));
        return false;
    }
    registro = resposta.dados;
    const r = registro;
    if (!$(`#filial option[value="${Number(r.filial)}"]`).length) $("#filial").append(new Option(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`, r.filial));
    $("#filial").val(String(r.filial));
    desenharTipos();
    $("#identificacao").val(r.identificacao);
    $("#ativo").prop("checked", r.ativo !== "N");
    $("#valor_locacao_sugerido").val(r.valor_locacao_sugerido || "");
    $("#area_interna").val(r.area_interna || "");
    $("#area_frontal").val(r.area_frontal || "");
    $("#observacao").val(r.observacao || "");
    $("#coef_condominio").val(r.coef_condominio || "");
    $("#coef_publicidade").val(r.coef_publicidade || "");
    $("#coef_chamada_capital").val(r.coef_chamada_capital || "");
    $("#codigo_externo").val(r.codigo_externo || "");
    $("#data_cadastro").text(dataBr(r.data_cadastro) || "—");
    $("#data_alteracao").text(dataBr(r.data_alteracao) || "—");
    $("#data_alteracao_valor").text(dataBr(r.data_alteracao_valor) || "—");
    $("#ultimo_reajuste").text(r.data_ultimo_reajuste ? `${dataBr(r.data_ultimo_reajuste)} · ${moeda(r.valor_ultimo_reajuste)}` : "—");
    proprietarios = r.proprietarios.map((p) => ({ fornecedor: p.fornecedor, nome: p.nome || p.fantasia || "", cnpj: p.cnpj, quota: p.quota, taxa_decimo: p.taxa_decimo, principal: p.principal }));
    anexosExistentes = r.anexos;
    desenharLocacao();
    return true;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    if (!$("#identificacao").val().trim()) pendentes.push({ campo: "#identificacao", texto: "Identificação do imóvel" });
    if (!$("#filial").val()) pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!$("#tipo_admin_codigo").val()) pendentes.push({ campo: "#tipo_admin_codigo", texto: "Tipo de administração" });
    if (!proprietarios.length) pendentes.push({ campo: "#btn_buscar_prop", texto: "Inclua ao menos um proprietário" });
    const soma = somaQuotas();
    if (proprietarios.length && Math.abs(soma - 100) > 0.001) pendentes.push({ campo: "#prop_quota", texto: `As quotas dos proprietários somam ${num(soma)}%; precisam somar 100%` });
    const principais = proprietarios.filter((p) => p.principal === "S").length;
    if (proprietarios.length > 1 && principais !== 1) pendentes.push({ campo: "#prop_principal", texto: principais ? "Marque só um proprietário como principal" : "Marque um proprietário como principal" });
    ["#valor_locacao_sugerido", "#area_interna", "#area_frontal"].forEach((s) => { if (lerNumero(s) < 0) pendentes.push({ campo: s, texto: `${$(`label[for="${s.slice(1)}"]`).text()}: não pode ser negativo` }); });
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
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        identificacao: $("#identificacao").val().trim(),
        filial: Number($("#filial").val()),
        tipo_admin_codigo: Number($("#tipo_admin_codigo").val()),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        valor_locacao_sugerido: lerNumero("#valor_locacao_sugerido"),
        area_interna: lerNumero("#area_interna"),
        area_frontal: lerNumero("#area_frontal"),
        observacao: $("#observacao").val(),
        proprietarios: proprietarios.map((p) => ({ fornecedor: p.fornecedor, quota: p.quota, taxa_decimo: p.taxa_decimo, principal: proprietarios.length === 1 ? "S" : p.principal })),
        anexos_novos: anexosNovos.map((a) => ({ descricao: a.descricao, tipo: a.tipo, conteudo: a.conteudo })),
        anexos_remover: anexosRemover,
    };
    if (opcoes.shopping) {
        Object.assign(dados, {
            coef_condominio: lerNumero("#coef_condominio"), coef_publicidade: lerNumero("#coef_publicidade"),
            coef_chamada_capital: lerNumero("#coef_chamada_capital"), codigo_externo: lerNumero("#codigo_externo"),
        });
    }
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/imovel/" + encodeURIComponent($("#id").val()), dados)
        : await api_requisicao("POST", "/imovel/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o imóvel");
        return;
    }

    alterado = false;
    const avisos = (resultado.dados && resultado.dados.avisos) || [];
    const voltar = () => (location.href = urlBase() + "/realty/properties");
    if (avisos.length) {
        await Swal.fire({ icon: "info", title: modo === "edit" ? "Imóvel atualizado" : "Imóvel cadastrado", html: `<ul class="text-left mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` });
        voltar();
        return;
    }
    toastr["success"](modo === "edit" ? "Imóvel atualizado." : "Imóvel cadastrado.", "Sucesso");
    setTimeout(voltar, 600);
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        await carregarOpcoes();
        if (modo === "create") {
            if (opcoes.padrao) $("#filial").val(String(opcoes.padrao));
            desenharTipos();
        } else {
            iniciarHistorico({ tabela: "boxes", registroId: $("#id").val() });
            if (!(await carregar())) return;
        }
        desenharProprietarios();
        desenharAnexos();
        carregarTotais();

        $("#lista_anexos").on("click", ".btn-abrir-anexo", function () { abrirAnexo($(this).data("id")); });
        if (leitura()) return;

        $("#filial").on("change", () => { desenharTipos(); conferirRepetido(); carregarTotais(); });
        $("#identificacao").on("input", conferirRepetido);
        $(".campo-coef, #ativo").on("input change", atualizarTotais);
        $("#btn_buscar_prop, #prop_texto").on("click", buscarFornecedor);
        $("#btn_adicionar_prop").on("click", adicionarProprietario);
        $("#prop_quota, #prop_taxa").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); adicionarProprietario(); } });
        $("#tabela_proprietarios").on("click", ".btn-editar-prop", function () { editarProprietario(Number($(this).data("i"))); });
        $("#tabela_proprietarios").on("click", ".btn-remover-prop", function () { removerProprietario(Number($(this).data("i"))); });
        $("#btn_adicionar_anexo").on("click", adicionarAnexo);
        $("#lista_anexos").on("click", ".btn-remover-anexo", function () {
            anexosRemover.push(Number($(this).data("id")));
            marcarAlterado();
            desenharAnexos();
        });
        $("#lista_anexos").on("click", ".btn-remover-anexo-novo", function () {
            anexosNovos.splice(Number($(this).data("i")), 1);
            desenharAnexos();
        });
        if (modo === "create") $("#prop_quota").val(100);
        const ativas = ((registro && registro.locacoes) || []).map((l) => l.codigo);
        if (ativas.length || (registro && registro.locacoes_outras_empresas)) {
            const texto = ativas.length > 1 ? `Contratos de locação ${ativas.join(" e ")} ativos` : ativas.length ? `Contrato de locação ${ativas[0]} ativo` : "Contrato de locação ativo em outra empresa";
            $("#ativo").closest(".form-group").find(".ajuda").text(`${texto}: o imóvel não pode ser inativado.`);
        }
        conferirRepetido();

        $("#form-imovel").on("input change", marcarAlterado);
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $("#identificacao").trigger("focus");
    });
}
