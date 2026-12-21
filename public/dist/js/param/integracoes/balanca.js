import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { janela } from "../../helpers/acoes_registro.js";

/*
 * Parâmetros e Configurações > Integrações > Balanças — carga de produtos para balanças etiquetadoras (desktop:
 * Empresas > Integrações > Balança). Empresas: as liberadas com a integração ativada na Loja (GET /integracoes/ativas).
 * Balanças em GET/PUT /empresa/:id/integracao_balanca (um modelo por empresa; com produtos não exclui: 409, inative);
 * carga de cada balança ativa em GET /balanca_carga?empresa= (versão, total, de fora, última gravação da estação),
 * arquivo em GET /balanca_carga/:id/arquivo (433.91) e a lista em GET /balanca_carga/:id?produtos=1.
 */

let empresa = null;
let modelos = [];
let alterado = false;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataHoraBr = (v) => {
    if (!v) return "";
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
};
const cabecalhos = () => ({ "token-api-sax": window.headers["token-api-sax"], "x-access-token": window.headers["x-access-token"], ...(window.headers["x-empresa"] ? { "x-empresa": window.headers["x-empresa"] } : {}) });

function linhaBalanca(b = {}) {
    const opcoes = modelos.map((m) => `<option value="${m.codigo}" ${String(b.modelo) === m.codigo ? "selected" : ""}>${escapar(m.nome)}</option>`).join("");
    const id = b.id || "";
    const chave = id || `n${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const arquivos = (modelos.find((m) => m.codigo === String(b.modelo)) || {}).arquivos || "";
    return `<div class="form-row align-items-end border-bottom pb-2 mb-2 bal-linha" data-id="${id}">
        <div class="form-group col-12 col-md-4 mb-2"><label class="obrigatorio" for="bal_modelo_${chave}">Modelo</label>
            <select class="form-control campo-balanca bal-modelo" id="bal_modelo_${chave}"><option value="">Escolha…</option>${opcoes}</select>
            <div class="grid-subtitulo bal-arquivos">${escapar(arquivos)}</div></div>
        <div class="form-group col-12 col-md-5 mb-2"><label for="bal_caminho_${chave}">Pasta da carga</label>
            <input type="text" class="form-control campo-balanca bal-caminho" id="bal_caminho_${chave}" maxlength="255" value="${escapar(b.caminho || "")}" placeholder="Ex.: C:\\MGV7\\Importar"></div>
        <div class="form-group col-5 col-md-1 mb-2"><label class="d-block" for="bal_ativa_${chave}">Ativa</label>
            <div class="custom-control custom-switch mt-1"><input type="checkbox" class="custom-control-input campo-balanca bal-ativa" id="bal_ativa_${chave}" ${b.ativa === "N" ? "" : "checked"}>
            <label class="custom-control-label" for="bal_ativa_${chave}"><span class="sr-only">Ativa</span></label></div></div>
        <div class="form-group col-5 col-md-1 mb-2 text-md-right"><label class="d-block">Produtos</label><div class="grid-numero mt-1">${id ? Number(b.produtos || 0).toLocaleString("pt-BR") : "—"}</div></div>
        <div class="form-group col-2 col-md-1 mb-2 text-right"><button type="button" class="btn btn-link text-danger bal-remover" title="Excluir a balança" aria-label="Excluir a balança"><i class="fas fa-trash-alt"></i></button></div>
    </div>`;
}

function desenharBalancas(lista) {
    $("#lista_balancas").html(lista.map(linhaBalanca).join(""));
    $("#balancas_vazio").toggleClass("d-none", lista.length > 0);
}

function estado(c) {
    const ativas = c.balancas.filter((b) => b.ativa === "S").length;
    let selo;
    if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligada</span>';
    else if (!ativas) selo = '<span class="badge badge-warning">Ligada, sem balança ativa</span>';
    else selo = `<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada · ${ativas} balança${ativas === 1 ? "" : "s"}</span>`;
    $("#balanca_estado").html(selo);
}

function seloGravacao(c) {
    const g = c.gravada || {};
    if (!g.data) return '<span class="badge badge-light border">Ainda não gravada por uma estação</span>';
    if (!g.versao) return `<span class="badge badge-danger" title="${escapar(g.mensagem)}">Falhou na estação</span>`;
    return g.versao === c.versao ? '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Balança atualizada</span>'
        : '<span class="badge badge-warning">Carga nova a gravar</span>';
}

function cartaoCarga(c) {
    const g = c.gravada || {};
    const aviso = avisoPermissao("baixar");
    return `<div class="col-12 col-lg-6 mb-3"><div class="border rounded p-3 h-100" data-balanca="${c.id}">
        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
            <div class="grid-titulo">${escapar(c.modelo_nome)} <span class="grid-subtitulo font-weight-normal">· nº ${escapar(c.id)}</span></div>${seloGravacao(c)}
        </div>
        <div class="grid-subtitulo mb-2">${c.caminho ? `Pasta: ${escapar(c.caminho)}` : "Sem pasta: o Maestria ERP Balança usa a pasta configurada nele"} · ${escapar(c.arquivos.join(", ") || "sem arquivo")}</div>
        <div class="d-flex flex-wrap" style="gap:1rem">
            <div><div class="h5 mb-0 grid-numero">${Number(c.total).toLocaleString("pt-BR")}</div><small class="text-muted">produtos na carga</small></div>
            <div><div class="h5 mb-0 grid-numero ${c.fora ? "text-warning" : ""}">${Number(c.fora).toLocaleString("pt-BR")}</div><small class="text-muted">fora da carga</small></div>
        </div>
        ${g.data ? `<div class="small text-muted mt-2">Última gravação: ${escapar(dataHoraBr(g.data))}${g.estacao ? ` · ${escapar(g.estacao)}` : ""}${g.mensagem ? `<br>${escapar(g.mensagem)}` : ""}</div>` : ""}
        <div class="d-flex flex-wrap mt-3" style="gap:.5rem">
            <button type="button" class="btn btn-outline-secondary btn-sm bal-ver"><i class="fas fa-list mr-1"></i>Ver produtos</button>
            <button type="button" class="btn btn-outline-primary btn-sm bal-baixar" ${c.total ? "" : "disabled"} ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""}><i class="fas fa-download mr-1"></i>Baixar arquivo</button>
        </div>
    </div></div>`;
}

async function carregarCargas() {
    const r = await api_requisicao("GET", `/balanca_carga?empresa=${encodeURIComponent(empresa)}`);
    if (!r.ok) {
        $("#lista_cargas").html(`<div class="col-12"><div class="alert alert-warning mb-0">${escapar((r.dados && r.dados.message ? $("<div>").html(r.dados.message).text() : "") || "Não foi possível consultar a carga das balanças.")}</div></div>`);
        return;
    }
    const lista = r.dados.data || [];
    $("#lista_cargas").html(lista.map(cartaoCarga).join(""));
    $("#cargas_vazio").toggleClass("d-none", lista.length > 0);
}

async function carregar() {
    const r = await api_requisicao("GET", `/empresa/${encodeURIComponent(empresa)}/integracao_balanca`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível carregar a integração");
    const c = r.dados;
    modelos = c.modelos || [];
    $("#balanca_ativo").prop("checked", c.ativo === "S");
    desenharBalancas(c.balancas || []);
    estado(c);
    alterado = false;
    carregarCargas();
}

function lerTela() {
    return {
        ativo: $("#balanca_ativo").is(":checked") ? "S" : "N",
        balancas: $("#lista_balancas .bal-linha").map(function () {
            const $l = $(this);
            return { id: Number($l.data("id")) || 0, modelo: $l.find(".bal-modelo").val(), caminho: $l.find(".bal-caminho").val().trim(), ativa: $l.find(".bal-ativa").is(":checked") ? "S" : "N" };
        }).get(),
    };
}

function validar(d) {
    const problemas = [];
    const vistos = new Set();
    d.balancas.forEach((b, i) => {
        if (!b.modelo) problemas.push({ texto: `Balança ${i + 1}: escolha o modelo`, i });
        else if (vistos.has(b.modelo)) problemas.push({ texto: `Balança ${i + 1}: modelo repetido (um por empresa)`, i });
        vistos.add(b.modelo);
    });
    if (d.ativo === "S" && !d.balancas.some((b) => b.ativa === "S")) problemas.push({ texto: "Para ligar a integração, cadastre ao menos uma balança ativa" });
    return problemas;
}

async function salvar() {
    if ($("#btn_balanca_salvar").is("[data-sem-permissao]")) return;
    const d = lerTela();
    const problemas = validar(d);
    $("#lista_balancas .bal-modelo").removeClass("is-invalid");
    if (problemas.length) {
        problemas.filter((p) => p.i !== undefined).forEach((p) => $("#lista_balancas .bal-linha").eq(p.i).find(".bal-modelo").addClass("is-invalid"));
        await Swal.fire({ icon: "warning", title: "Revise as balanças", html: problemas.map((p) => escapar(p.texto)).join("<br>") });
        const $primeiro = $("#lista_balancas .is-invalid").first();
        if ($primeiro.length) $primeiro.trigger("focus"); else $("#btn_adicionar_balanca").trigger("focus");
        return;
    }
    const $botao = $("#btn_balanca_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/empresa/${encodeURIComponent(empresa)}/integracao_balanca`, d);
    $botao.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar as balanças");
    toastr.success(r.dados.message || "Integração com as balanças salva.");
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
    await carregar();
}

async function verProdutos(id) {
    const $m = janela("Produtos na carga", "Carregando…");
    const r = await api_requisicao("GET", `/balanca_carga/${encodeURIComponent(id)}?produtos=1`);
    if (!r.ok) { $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${(r.dados && r.dados.message) || "Não foi possível carregar a carga."}</div>`); return; }
    const c = r.dados;
    $m.find(".grid-subtitulo").first().text(`${c.modelo_nome} · ${c.total} produto${c.total === 1 ? "" : "s"}${c.caminho ? ` · ${c.caminho}` : ""}`);
    const linhas = (c.produtos || []).map((p) => `<tr><td class="grid-numero">${escapar(p.codigo)}</td><td><div class="grid-titulo">${escapar(p.descricao)}</div><div class="grid-subtitulo">Tabela ${escapar(p.tabela_preco_id)}</div></td>
        <td>${p.tipo === "unidade" ? "Unidade" : "Peso (kg)"}</td><td class="text-right grid-numero">${moeda(p.preco)}</td></tr>`).join("");
    const fora = (c.fora || []).map((p) => `<tr><td class="grid-numero">${escapar(p.codigo)}</td><td>${escapar(p.descricao || "—")}</td><td>${escapar(p.motivo)}</td></tr>`).join("");
    $m.find(".modal-body").html(`
        ${c.produtos && c.produtos.length ? `<div class="table-responsive"><table class="table grid-padrao mb-3"><thead><tr><th>Código</th><th>Produto</th><th>Venda</th><th class="text-right">Preço</th></tr></thead><tbody>${linhas}</tbody></table></div>`
        : '<div class="alert alert-info">Nenhum produto na carga. Ligue os produtos à balança em Produtos &gt; Mais ações &gt; Balanças.</div>'}
        ${fora ? `<h6 class="font-weight-bold mt-2">Fora da carga</h6><div class="table-responsive"><table class="table grid-padrao mb-0"><thead><tr><th>Código</th><th>Produto</th><th>Motivo</th></tr></thead><tbody>${fora}</tbody></table></div>
            <p class="ajuda mb-0 mt-2">Produto inativo ou sem preço na tabela escolhida não vai para a balança: ative o produto ou informe o preço na tabela.</p>` : ""}`);
}

async function baixar(id, modelo, $botao) {
    $botao.prop("disabled", true);
    try {
        const r = await fetch(`${window.api_url}/balanca_carga/${encodeURIComponent(id)}/arquivo`, { headers: cabecalhos() });
        if (!r.ok) {
            const dados = await r.json().catch(() => null);
            return avisarErroApi({ ok: false, status: r.status, dados }, "Não foi possível baixar a carga");
        }
        const nome = `carga_${String(modelo || "balanca").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}_empresa${empresa}.zip`;
        const url = URL.createObjectURL(await r.blob());
        const a = document.createElement("a");
        a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
        Swal.fire({ icon: "error", title: "Não foi possível baixar a carga", text: "Sem conexão com o servidor. Tente de novo em instantes." });
    } finally {
        $botao.prop("disabled", false);
    }
}

function semEmpresa(titulo, texto) {
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#balanca_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a integração ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "balanca");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("A integração com balanças não está ativada", "Nenhuma empresa liberada para você tem a integração \"Balanças\" ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A integração com balanças não está ativada para esta empresa", `A empresa ${pedida} não tem a integração ativada ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#empresa_balanca").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/balanca/${encodeURIComponent($(this).val())}`; });
    $("#link_loja, #btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    if (history.replaceState) {
        try { history.replaceState(null, "", `${base()}/param/integracoes/balanca/${empresa}`); } catch (e) { /* ignora origem distinta */ }
    }
    $("#form_balanca").removeClass("d-none");

    $("#form_balanca").on("input change", ".campo-balanca", () => { alterado = true; });
    $("#lista_balancas").on("change", ".bal-modelo", function () {
        $(this).removeClass("is-invalid").closest(".form-group").find(".bal-arquivos").text((modelos.find((m) => m.codigo === $(this).val()) || {}).arquivos || "");
    });
    $("#btn_adicionar_balanca").on("click", () => {
        $("#lista_balancas").append(linhaBalanca({ ativa: "S" }));
        $("#balancas_vazio").addClass("d-none");
        $("#lista_balancas .bal-linha:last .bal-modelo").trigger("focus");
        alterado = true;
    });
    $("#lista_balancas").on("click", ".bal-remover", async function () {
        const $l = $(this).closest(".bal-linha");
        if ($l.data("id")) {
            const c = await Swal.fire({ icon: "question", title: "Excluir a balança?", text: "Ela sai da lista ao salvar. Balança com produtos não é excluída: marque-a como inativa.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar" });
            if (!c.isConfirmed) return;
        }
        $l.remove();
        $("#balancas_vazio").toggleClass("d-none", $("#lista_balancas .bal-linha").length > 0);
        alterado = true;
    });
    $("#lista_cargas").on("click", ".bal-ver", function () { verProdutos($(this).closest("[data-balanca]").data("balanca")); });
    $("#lista_cargas").on("click", ".bal-baixar", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const $c = $(this).closest("[data-balanca]");
        baixar($c.data("balanca"), $c.find(".grid-titulo").first().text(), $(this));
    });
    $("#btn_balanca_salvar").on("click", salvar);
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });

    await carregar();
    iniciarHistorico({ tabela: "balancas", registroId: empresa });
}

$(iniciar);
