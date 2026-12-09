import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, base, dataBr, moeda } from "../../../helpers/acoes_registro.js";
import { linkPermitido, avisoPermissao } from "../../../helpers/permissao.js";
import { buscarVenda } from "../../../helpers/buscas/venda.js";
import { buscarOrdemProducao, textoOrdemProducao } from "../../../helpers/buscas/ordem_producao.js";
import { menuAcoes, ligarAcoes, avisarRecusa, gerarOp, htmlCustos } from "../utils/acoes.js";
import { novaClassificacao } from "../utils/classificacoes.js";
import { seloSituacao, nomeCliente, cidadeUf, htmlAnexos, carregarMiniaturas, estilosAnexos, tamanho } from "../utils/comum.js";

/*
 * Retrabalho (Novo, Alterar e Ver) numa página curta: o pedido ou a OP original (um dos dois; cliente, dealer, cidade e
 * UF vêm do pedido, só leitura), o item/produto, a data da ocorrência, a classificação (com atalho para cadastrar), a
 * situação e a descrição; as fotos e arquivos; e, recolhidos, os custos (OP de retrabalho gerada ou vinculada, material,
 * horas, outros custos), os dados do registro e o histórico. A API valida e grava (POST/PUT /retrabalho).
 */

const MAX_ARQUIVO = 5 * 1024 * 1024;
const LIMITE_ARQUIVOS = 20;
let modo = "create";
let registro = null;      // registro lido (editar/ver)
let vinculo = null;       // resposta de GET /retrabalho/vinculo
let anexos = [];          // gravados (editar/ver)
const novos = [];         // [{ arquivo, url }] escolhidos antes de gravar (novo)
let alterado = false;
const tela = () => $(".tela").first();
const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** "1.500,50", "1500,5" ou "1500.50" -> 1500.5; vazio -> 0; texto inválido -> NaN. */
function lerValor(texto) {
    const t = String(texto ?? "").trim().replace(/\s|R\$/g, "");
    if (!t) return 0;
    const n = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
    return /^\d+(\.\d+)?$/.test(n) ? Math.round(parseFloat(n) * 100) / 100 : NaN;
}
const formatarValor = (v) => (Number(v) ? Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");

/* ------------------------------------------------------------------ pedido, OP e item */

const info = (rotulo, valor) => `<div><span>${rotulo}</span><b>${valor || "—"}</b></div>`;

function mostrarVinculo({ pedido, cliente, dealer, cidade, empresa, op }) {
    const html = [
        pedido ? info("Pedido", pedido) : "",
        info("Cliente", cliente),
        info("Dealer", dealer),
        info("Cidade/UF", cidade),
        empresa ? info("Empresa", empresa) : "",
        op ? info("OP original", op) : "",
    ].join("");
    $("#vinculo_info").html(html).toggleClass("d-none", !html);
}

/** Itens do pedido no select (o item gravado, se houver, fica escolhido). */
function preencherItens(itens, escolhido) {
    const $s = $("#item").empty().append('<option value="">Sem item específico</option>');
    itens.forEach((i) => $s.append(`<option value="${i.item}" data-produto="${i.produto}">${escapar(`${i.item} - ${i.descricao}${i.complemento ? ` (${i.complemento})` : ""} · ${Number(i.quantidade).toLocaleString("pt-BR")} ${i.unidade || ""}`)}</option>`));
    $s.val(escolhido ? String(escolhido) : (itens.length === 1 ? String(itens[0].item) : ""));
    if ($s.val() === null) $s.val("");
    $("#grupo_item").toggleClass("d-none", !itens.length);
}

/** Consulta o pedido (código ou número interno) ou a OP e preenche cliente, dealer, cidade/UF, itens e o aviso. */
async function carregarVinculo({ pedido = "", op = "" }, { item = null } = {}) {
    const params = new URLSearchParams(pedido ? { pedido } : { op });
    if (pedido && op) params.set("op", op);
    const r = await api_requisicao("GET", `/retrabalho/vinculo?${params}`);
    if (!r.ok) {
        if (r.status === 404) {
            const campo = pedido ? "#pedido_texto" : "#op_texto";
            $(campo).addClass("is-invalid");
            toastr["warning"](r.mensagem || "Não encontrado.");
        } else avisarErroApi(r, "Não foi possível consultar o pedido");
        return false;
    }
    vinculo = r.dados;
    const p = vinculo.pedido;
    if (p) {
        $("#pedido").val(p.codigo);
        $("#pedido_texto").val(p.numero).removeClass("is-invalid");
    } else if (!pedido) {
        $("#pedido").val("");
        $("#pedido_texto").val("");
    }
    if (vinculo.op && !pedido) {
        $("#op").val(vinculo.op.codigo);
        $("#op_texto").val(`${vinculo.op.codigo} - ${vinculo.op.descricao || ""}`).removeClass("is-invalid");
    }
    mostrarVinculo({
        pedido: p ? `${escapar(p.numero)}${p.data_pedido ? ` <small class="text-muted">de ${dataBr(p.data_pedido)}</small>` : ""}` : (vinculo.op ? "OP sem pedido" : ""),
        cliente: p ? escapar(p.cliente_apelido || p.cliente_nome) : "",
        dealer: p ? escapar(p.dealer || "") : "",
        cidade: p ? escapar([p.cidade, p.uf].filter(Boolean).join("/")) : "",
        empresa: p ? escapar(`${p.filial} - ${p.empresa || ""}`) : "",
    });
    // Item: o gravado; com a OP, o item do pedido que tem essa OP
    let escolhido = item;
    const opCodigo = Number($("#op").val()) || 0;
    if (!escolhido && opCodigo) {
        const doItem = (vinculo.itens || []).find((i) => (i.ops || []).includes(opCodigo));
        if (doItem) escolhido = doItem.item;
    }
    preencherItens(vinculo.itens || [], escolhido);
    if (!vinculo.itens.length && vinculo.op) {
        $("#grupo_item").addClass("d-none");
        $("#vinculo_info").append(info("Produto", escapar(`${vinculo.op.produto} - ${vinculo.op.descricao || ""}`)));
    }
    // Avisos: número interno aproximado, outros pedidos com o mesmo número e retrabalhos anteriores
    const avisos = [];
    if (vinculo.pedido_pelo_inicio_do_numero && p) avisos.push(`O pedido foi achado pelo início do número interno: <b>${escapar(p.id_interna)}</b>.`);
    if ((vinculo.outros_pedidos_mesmo_numero || []).length) avisos.push(`Há ${vinculo.outros_pedidos_mesmo_numero.length + 1} pedidos com este número: foi usado o mais recente (código ${escapar(p.codigo)}). Para outro, busque pela lupa.`);
    $("#aviso_pedido").html(avisos.join("<br>")).toggleClass("d-none", !avisos.length);
    const anteriores = (vinculo.retrabalhos_anteriores || []).filter((a) => !registro || a.codigo !== registro.codigo);
    $("#aviso_anteriores").toggleClass("d-none", !anteriores.length).html(anteriores.length
        ? `<i class="fas fa-history mr-1"></i>Este pedido já tem ${anteriores.length === 1 ? "1 retrabalho" : `${anteriores.length} retrabalhos`}: ${anteriores.slice(0, 5).map((a) =>
            `<a href="${base()}/ppcp/reworks/view/${a.codigo}" target="_blank" rel="noopener">nº ${a.codigo}</a> (${escapar(a.classificacao_nome || "sem classificação")}, ${escapar(a.situacao_nome.toLowerCase())}${a.data_ocorrencia ? `, ${dataBr(a.data_ocorrencia)}` : ""})`).join("; ")}${anteriores.length > 5 ? "…" : ""}`
        : "");
    return true;
}

function limparVinculo() {
    vinculo = null;
    $("#vinculo_info, #aviso_pedido, #aviso_anteriores, #grupo_item").addClass("d-none");
    $("#item").empty();
}

function ligarVinculo() {
    // Pedido digitado: Enter ou ao sair do campo
    let ultimoPedido = $("#pedido_texto").val();
    const conferirPedido = async () => {
        const t = String($("#pedido_texto").val() || "").trim();
        if (t === ultimoPedido) return;
        ultimoPedido = t;
        alterado = true;
        $("#pedido").val("");
        if (!t) { if ($("#op").val()) carregarVinculo({ op: $("#op").val() }); else limparVinculo(); return; }
        if (await carregarVinculo({ pedido: t })) ultimoPedido = $("#pedido_texto").val();
    };
    $("#pedido_texto").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); conferirPedido(); } }).on("change", conferirPedido);

    let ultimaOp = $("#op_texto").val();
    const conferirOp = async () => {
        const t = String($("#op_texto").val() || "").trim();
        if (t === ultimaOp) return;
        ultimaOp = t;
        alterado = true;
        const codigo = (t.match(/^\d+/) || [""])[0];
        $("#op").val(codigo);
        if (!codigo) { if (t) $("#op_texto").addClass("is-invalid"); if ($("#pedido").val()) await carregarVinculo({ pedido: $("#pedido").val() }); else limparVinculo(); return; }
        if (await carregarVinculo($("#pedido").val() ? { pedido: $("#pedido").val(), op: codigo } : { op: codigo })) ultimaOp = $("#op_texto").val();
    };
    $("#op_texto").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); conferirOp(); } }).on("change", conferirOp);

    $("#form-cadastro").on("click", "[data-busca]", function () {
        if ($(this).prop("disabled")) return;
        if ($(this).data("busca") === "pedido") {
            return buscarVenda({
                tela: "pedidos", titulo: "Pedido do retrabalho",
                aoSelecionar: async (r) => { alterado = true; $("#pedido").val(r.codigo); if (await carregarVinculo({ pedido: String(r.codigo) })) ultimoPedido = $("#pedido_texto").val(); },
                aoLimpar: () => { alterado = true; $("#pedido, #pedido_texto").val(""); ultimoPedido = ""; if ($("#op").val()) carregarVinculo({ op: $("#op").val() }); else limparVinculo(); },
                temValor: () => !!$("#pedido").val(),
            });
        }
        return buscarOrdemProducao({
            titulo: "OP original do retrabalho", situacao: "",
            aoSelecionar: async (o) => {
                alterado = true;
                $("#op").val(o.codigo);
                $("#op_texto").val(textoOrdemProducao(o)).removeClass("is-invalid");
                ultimaOp = $("#op_texto").val();
                await carregarVinculo($("#pedido").val() ? { pedido: $("#pedido").val(), op: o.codigo } : { op: o.codigo });
            },
            aoLimpar: () => { alterado = true; $("#op, #op_texto").val(""); ultimaOp = ""; if ($("#pedido").val()) carregarVinculo({ pedido: $("#pedido").val() }); else limparVinculo(); },
            temValor: () => !!$("#op").val(),
        });
    });
}

/* ------------------------------------------------------------------ fotos e arquivos */

function desenharAnexos() {
    const leitura = modo === "view";
    let html = htmlAnexos(anexos, { remover: modo === "edit" });
    if (novos.length) {
        html += `<div class="rt-anexos mt-2">${novos.map((n, i) => `<div class="rt-anexo">
            ${/^image\//.test(n.arquivo.type) ? `<img src="${n.url}" alt="${escapar(n.arquivo.name)}">` : '<span class="rt-anexo-icone"><i class="fas fa-file-alt text-muted"></i></span>'}
            <span class="rt-anexo-nome" title="${escapar(n.arquivo.name)}">${escapar(n.arquivo.name)} · ${tamanho(n.arquivo.size)}</span>
            <button type="button" class="btn btn-sm btn-light border rt-anexo-remover" data-novo-remover="${i}" title="Tirar ${escapar(n.arquivo.name)}"><i class="fas fa-times"></i><span class="sr-only">Tirar</span></button></div>`).join("")}</div>`;
    }
    $("#lista_anexos").html(html || `<p class="text-muted mb-2">${leitura ? "Nenhuma foto ou arquivo." : "Nenhuma foto ou arquivo ainda."}</p>`);
    $("#qtd_anexos").text(anexos.length + novos.length ? `(${anexos.length + novos.length})` : "");
    carregarMiniaturas("#lista_anexos");
}

function lerDataUrl(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result));
        leitor.onerror = () => reject(leitor.error);
        leitor.readAsDataURL(arquivo);
    });
}

async function arquivosEscolhidos(lista) {
    const problemas = [];
    const validos = [];
    for (const arquivo of lista) {
        if (arquivo.size > MAX_ARQUIVO) problemas.push(`${arquivo.name}: passa de 5 MB.`);
        else validos.push(arquivo);
    }
    if (anexos.length + novos.length + validos.length > LIMITE_ARQUIVOS) {
        problemas.push(`Até ${LIMITE_ARQUIVOS} fotos ou arquivos por retrabalho.`);
        validos.splice(Math.max(0, LIMITE_ARQUIVOS - anexos.length - novos.length));
    }
    if (problemas.length) Swal.fire({ icon: "warning", title: "Alguns arquivos ficaram de fora", html: `<ul class="text-left small mb-0">${problemas.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonText: "Entendi" });
    if (!validos.length) return;
    if (modo === "create") {
        validos.forEach((arquivo) => novos.push({ arquivo, url: URL.createObjectURL(arquivo) }));
        alterado = true;
        desenharAnexos();
        return;
    }
    // Alterar: grava na hora
    if (avisoPermissao("alterar")) { Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoPermissao("alterar"), confirmButtonText: "Entendi" }); return; }
    const lidos = await Promise.all(validos.map(async (a) => ({ nome: a.name, conteudo: await lerDataUrl(a) })));
    const r = await api_requisicao("POST", `/retrabalho/${registro.codigo}/anexos`, { anexos: lidos });
    if (!r.ok) { avisarRecusa(r, "Não foi possível incluir os arquivos"); return; }
    anexos = r.dados.data || [];
    desenharAnexos();
    toastr["success"](r.dados.message);
}

function ligarAnexos() {
    $("#arquivos").on("change", function () {
        const lista = [...(this.files || [])];
        this.value = "";
        if (lista.length) arquivosEscolhidos(lista);
    });
    $("#lista_anexos").on("click", "[data-novo-remover]", function () {
        const i = Number($(this).data("novo-remover"));
        URL.revokeObjectURL(novos[i].url);
        novos.splice(i, 1);
        desenharAnexos();
    });
    $("#lista_anexos").on("click", "[data-anexo-remover]", async function () {
        if (avisoPermissao("alterar")) { Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoPermissao("alterar"), confirmButtonText: "Entendi" }); return; }
        const id = Number($(this).data("anexo-remover"));
        const a = anexos.find((x) => x.id === id);
        const ok = await Swal.fire({ icon: "warning", title: "Excluir o arquivo?", html: `O arquivo <b>${escapar(a ? a.nome : id)}</b> sai do retrabalho.`, showCancelButton: true,
            confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33" });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/retrabalho/anexo/${id}`);
        if (!r.ok) { avisarRecusa(r, "Não foi possível excluir o arquivo"); return; }
        anexos = anexos.filter((x) => x.id !== id);
        desenharAnexos();
        toastr["success"](r.dados.message);
    });
}

/* ------------------------------------------------------------------ custos */

async function carregarCustos() {
    if (!registro) return;
    const r = await api_requisicao("GET", `/retrabalho/${registro.codigo}/custos`);
    if (!r.ok) { $("#custos_calculados").html(`<div class="alert alert-warning">${escapar(r.mensagem || "Não foi possível calcular os custos agora.")}</div>`); return; }
    const c = r.dados;
    $("#custos_calculados").html(htmlCustos(c));
    $("#resumo_custos").text(`· total ${moeda(c.total)}`);
    mostrarOpRetrabalho(registro.op_retrabalho);
}

function mostrarOpRetrabalho(op) {
    $("#op_retrabalho").val(op || "");
    $("#btn_gerar_op").toggleClass("d-none", !!op);
    // Na edição o botão fica sempre: com OP já vinculada, serve para trocar ou remover (a busca tem "Remover seleção")
    $("#btn_vincular_op").html(op ? '<i class="fas fa-link mr-1"></i> Trocar ou remover a OP' : '<i class="fas fa-link mr-1"></i> Vincular OP existente');
    $("#btn_abrir_op_retrabalho").toggleClass("d-none", !op).replaceWith(`<a ${linkPermitido(`${base()}/ppcp/production_orders/view/${op}`, "ver_op")} class="btn btn-light border${op ? "" : " d-none"}" id="btn_abrir_op_retrabalho"><i class="fas fa-external-link-alt mr-1"></i> Abrir a OP de retrabalho</a>`);
}

function ligarCustos() {
    $("#btn_gerar_op").on("click", async () => {
        if (avisoPermissao("gerar_op")) { Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoPermissao("gerar_op"), confirmButtonText: "Entendi" }); return; }
        if (modo === "edit" && alterado) {
            Swal.fire({ icon: "info", title: "Grave antes", text: "Há alterações não gravadas. Salve o retrabalho e gere a OP de retrabalho em seguida.", confirmButtonText: "Entendi" });
            return;
        }
        const op = await gerarOp(registro.codigo);
        if (!op) return;
        const r = await api_requisicao("GET", `/retrabalho/${registro.codigo}`);
        if (r.ok) { registro = r.dados; $("#situacao").val(registro.situacao); $("#selos_retrabalho").html(seloSituacao(registro.situacao)); }
        await carregarCustos();
    });
    $("#btn_vincular_op").on("click", () => buscarOrdemProducao({
        titulo: "OP de retrabalho", situacao: "",
        aoSelecionar: (o) => {
            if (String(o.codigo) === String($("#op").val())) { toastr["warning"]("A OP de retrabalho precisa ser diferente da OP original."); return; }
            alterado = true;
            $("#op_retrabalho").val(o.codigo);
            $("#op_retrabalho_texto").text(`${textoOrdemProducao(o)} (grava ao salvar)`);
        },
        aoLimpar: () => { alterado = true; $("#op_retrabalho").val(""); $("#op_retrabalho_texto").text("Sem OP de retrabalho (grava ao salvar)"); },
        temValor: () => !!$("#op_retrabalho").val(),
    }));
}

/* ------------------------------------------------------------------ dados */

async function carregarClassificacoes(atual) {
    const r = await api_requisicao("GET", "/retrabalho_classificacao");
    const lista = (r.ok && r.dados && r.dados.data) || [];
    const $s = $("#classificacao");
    $s.find("option:gt(0)").remove();
    // Inativas só aparecem quando já são a do registro
    lista.filter((k) => k.ativo !== "N" || Number(k.codigo) === Number(atual)).forEach((k) => $s.append(`<option value="${k.codigo}">${escapar(k.nome)}${k.ativo === "N" ? " (inativa)" : ""}</option>`));
}

function preencher(r) {
    $("#pedido").val(r.pedido || "");
    $("#pedido_texto").val(r.pedido ? r.pedido_numero : "");
    $("#op").val(r.op || "");
    $("#op_texto").val(r.op ? String(r.op) : "");
    $("#data_ocorrencia").val(r.data_ocorrencia || "");
    $("#classificacao").val(r.classificacao ? String(r.classificacao) : "");
    $("#situacao").val(r.situacao);
    $("#descricao").val(r.descricao || "");
    $("#outros_custos").val(formatarValor(r.outros_custos));
    $("#outros_custos_descricao").val(r.outros_custos_descricao || "");
    $("#data_abertura").val(r.data_abertura || "");
    $("#data_resolucao").val(r.data_resolucao || "");
    $("#dados_registro").html([
        info("Origem", escapar(r.origem_nome || "")),
        r.id_origem ? info("ID da planilha", escapar(r.id_origem)) : "",
        info("Registrado por", `${escapar(r.criado_por_nome || "")} <small class="text-muted">${dataBr(r.criado_em)}</small>`),
        r.alterado_em ? info("Alterado por", `${escapar(r.alterado_por_nome || "")} <small class="text-muted">${dataBr(r.alterado_em)}</small>`) : "",
    ].join(""));
}

/** Ver: os dados do pedido vêm do próprio registro (sem consultar o vínculo, que é da gravação). */
function mostrarVinculoDoRegistro(r) {
    mostrarVinculo({
        pedido: r.pedido ? escapar(r.pedido_numero) : "",
        cliente: escapar(nomeCliente(r)), dealer: escapar(r.dealer || ""), cidade: escapar(cidadeUf(r)),
        empresa: r.filial ? escapar(`${r.filial} - ${r.empresa || ""}`) : "",
    });
    if (r.produto) $("#vinculo_info").append(info("Produto", escapar(`${r.produto} - ${r.produto_descricao || ""}`) + (r.item ? ` <small class="text-muted">(item ${r.item})</small>` : "")));
}

function coletar() {
    const item = Number($("#item").val()) || 0;
    const pedido = $("#pedido").val() ? String($("#pedido").val()) : "";
    const op = Number($("#op").val()) || 0;
    // Produto: o do item; sem item, o da OP (sem itens do pedido) ou o já gravado, se o pedido e a OP não mudaram
    let produto = 0;
    if (item) produto = Number($("#item option:selected").data("produto")) || 0;
    else if (vinculo && vinculo.op && !(vinculo.itens || []).length) produto = vinculo.op.produto;
    else if (registro && !registro.item && String(registro.pedido || "") === pedido && Number(registro.op) === op) produto = registro.produto;
    return {
        pedido,
        op,
        item,
        produto,
        data_ocorrencia: $("#data_ocorrencia").val() || null,
        data_abertura: $("#data_abertura").val() || undefined,
        classificacao: $("#classificacao").val() ? Number($("#classificacao").val()) : null,
        situacao: $("#situacao").val(),
        descricao: String($("#descricao").val() || "").trim(),
        outros_custos: lerValor($("#outros_custos").val()),
        outros_custos_descricao: String($("#outros_custos_descricao").val() || "").trim(),
        op_retrabalho: Number($("#op_retrabalho").val()) || 0,
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.pedido && !d.op) {
        p.push(["#pedido_texto", String($("#pedido_texto").val() || "").trim()
            ? "Pedido (tecle Enter no número para conferir, ou busque pela lupa)" : "Pedido ou OP original (um dos dois)"]);
    }
    if (!d.descricao) p.push(["#descricao", "Descrição do problema"]);
    if (Number.isNaN(d.outros_custos)) p.push(["#outros_custos", "Outros custos (só números, ex.: 350,00)"]);
    if (d.data_ocorrencia && d.data_ocorrencia > hoje()) p.push(["#data_ocorrencia", "Data da ocorrência (não pode ser futura)"]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    if (p.some(([c]) => c === "#outros_custos")) $("#secao_custos").collapse("show");
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` })
        .then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar() {
    const d = coletar();
    if (!validar(d)) return;
    const $b = $("#btn_salvar").prop("disabled", true);
    const original = $b.html();
    $b.html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const terminar = () => { $b.prop("disabled", false).html(original); };

    if (modo === "create") {
        const corpo = { ...d, origem: "W" };
        if (novos.length) corpo.anexos_novos = await Promise.all(novos.map(async (n) => ({ nome: n.arquivo.name, conteudo: await lerDataUrl(n.arquivo) })));
        const r = await api_requisicao("POST", "/retrabalho", corpo);
        terminar();
        if (!r.ok) { avisarRecusa(r, "Não foi possível gravar o retrabalho"); return; }
        alterado = false;
        toastr["success"](r.dados.message, "Sucesso");
        setTimeout(() => (location.href = `${base()}/ppcp/reworks/view/${r.dados.codigo}`), 600);
        return;
    }
    const r = await api_requisicao("PUT", `/retrabalho/${registro.codigo}`, d);
    terminar();
    if (!r.ok) { avisarRecusa(r, "Não foi possível alterar o retrabalho"); return; }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/ppcp/reworks/view/${registro.codigo}`), 600);
}

async function carregar() {
    const r = await api_requisicao("GET", `/retrabalho/${tela().data("id")}`);
    if (!r.ok || !r.dados) {
        await avisarErroApi(r.status ? r : { status: 404, mensagem: "Retrabalho não encontrado." }, "Retrabalho não disponível");
        location.href = `${base()}/ppcp/reworks`;
        return false;
    }
    registro = r.dados;
    anexos = registro.anexos || [];
    $("#titulo_codigo").text(`nº ${registro.codigo}`);
    $("#selos_retrabalho").html(seloSituacao(registro.situacao));
    await carregarClassificacoes(registro.classificacao);
    preencher(registro);
    return true;
}

export function iniciarFormulario(m) {
    modo = m;
    estilosAnexos();
    $(async function () {
        if (modo === "create") {
            await carregarClassificacoes(null);
            $("#situacao").val("A");
            $("#data_ocorrencia").val(hoje());
            $("#dados_registro").html(info("Origem", "Maestria ERP"));
        } else if (!(await carregar())) return;

        desenharAnexos();
        if (modo !== "create") {
            carregarCustos();
            iniciarHistorico({ tabela: "retrabalho", registroId: registro.codigo });
        }

        if (modo === "view") {
            mostrarVinculoDoRegistro(registro);
            $("#form-cadastro").find("input, select, textarea").prop("disabled", true);
            $("#btn_nova_classificacao, [data-busca]").prop("disabled", true);
            $("#form-cadastro .ajuda").not("#ajuda_anexos").addClass("d-none");
            $("#rotulo_pedido").removeClass("obrigatorio");
            $("#menu_retrabalho").html(menuAcoes(registro));
            $("#btn_editar").replaceWith(`<a ${linkPermitido(`${base()}/ppcp/reworks/edit/${registro.codigo}`, "alterar")} class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>`);
            ligarCustos();
            ligarAcoes({ aoConcluir: (x) => { if (x && x.excluido) location.href = `${base()}/ppcp/reworks`; else location.reload(); }, registro: () => registro });
            return;
        }

        if (modo === "edit") {
            if (registro.pedido || registro.op) await carregarVinculo(registro.pedido ? { pedido: String(registro.pedido), op: registro.op || "" } : { op: registro.op }, { item: registro.item });
            // Com só a OP, carregarVinculo troca o texto pela descrição da OP
        }
        ligarVinculo();
        ligarAnexos();
        ligarCustos();
        $("#btn_nova_classificacao").on("click", async () => {
            const k = await novaClassificacao();
            if (!k) return;
            await carregarClassificacoes(k.codigo);
            $("#classificacao").val(String(k.codigo));
            alterado = true;
        });
        $("#outros_custos").on("change", function () {
            const v = lerValor($(this).val());
            if (!Number.isNaN(v)) $(this).val(formatarValor(v)).removeClass("is-invalid");
        });
        $("#btn_salvar").on("click", salvar);
        $("#form-cadastro").on("input change", "input, select, textarea", function () {
            if (this.id !== "arquivos") alterado = true;
            if ($(this).hasClass("is-invalid") && String($(this).val() || "").trim()) $(this).removeClass("is-invalid");
        });
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        alterado = false;
        $(modo === "create" ? "#pedido_texto" : "#descricao").trigger("focus");
    });
}
