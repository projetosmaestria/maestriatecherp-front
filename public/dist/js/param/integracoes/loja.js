import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Loja de integrações (Parâmetros e Configurações > Parâmetros > Loja de integrações).
 * Catálogo da API: GET /integracoes/catalogo?empresa=; ativar/desativar: POST/DELETE /integracoes/:chave/empresa/:id.
 * Ativar só registra a integração para a empresa (aparece no menu Integrações); ligar é na tela de cada uma.
 * Integrações ainda não refeitas no Maestria ERP só avisam onde ficam no SAX desktop; as em desenvolvimento, o que falta para liberar.
 */

const CHAVE_FILTROS = "loja_integracoes_filtros";
const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const normalizar = (t) => String(t ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

let dados = null;
let logos = {};
let rapido = "todas";
let tempoBusca = null;

function lerFiltros() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "{}") || {}; } catch (e) { return {}; }
}
function gravarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ busca: $("#busca_loja").val(), rapido, empresa: $("#empresa_loja").val() }));
    } catch (e) { /* sem sessionStorage: segue sem lembrar */ }
}

/** Texto claro ou escuro conforme a cor de fundo do monograma. */
function corTexto(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!m) return "#fff";
    const n = parseInt(m[1], 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    return (0.299 * r + 0.587 * g + 0.114 * b) > 165 ? "#1f2937" : "#fff";
}

function iniciais(nome) {
    const partes = String(nome).replace(/\(.*?\)/g, "").replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).filter(Boolean);
    if (!partes.length) return "?";
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[1][0]).toUpperCase();
}

function htmlLogo(i) {
    const arquivo = logos[i.logo];
    if (arquivo) return `<div class="loja-logo"><img src="${base()}/dist/img/integracoes/${encodeURIComponent(arquivo)}" alt="Logo ${escapar(i.nome)}" loading="lazy"></div>`;
    const cor = /^#[0-9a-f]{6}$/i.test(i.cor || "") ? i.cor : "#6b7280";
    return `<div class="loja-logo" aria-hidden="true"><span class="loja-monograma" style="background:${cor};color:${corTexto(cor)}">${escapar(iniciais(i.nome))}</span></div>`;
}

function selos(i) {
    const s = [];
    if (i.web === "informativa") s.push(`<span class="badge badge-light border"><i class="fas fa-map-marker-alt mr-1"></i>Configurado em ${escapar(i.local)}</span>`);
    if (i.ativada) s.push('<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ativada</span>');
    if (i.ligada) s.push('<span class="badge badge-outline-success border border-success text-success">Ligada</span>');
    if (i.web === "a_refatorar") s.push('<span class="badge badge-warning">A refatorar</span>');
    if (i.web === "descontinuada") s.push('<span class="badge badge-secondary">Descontinuada</span>');
    if (i.web === "em_desenvolvimento") s.push('<span class="badge badge-info"><i class="fas fa-tools mr-1"></i>Em desenvolvimento</span>');
    if (i.web === "refeita" && !i.ativada) s.push('<span class="badge badge-primary">Disponível no Maestria ERP</span>');
    return s.join("");
}

function botoes(i) {
    const aviso = avisoPermissao("ativar");
    const atrBloqueio = aviso ? ` data-sem-permissao="${escapar(aviso)}"` : "";
    const dataI = `data-chave="${escapar(i.chave)}"`;
    let principal = "";
    let menu = "";
    if (i.web === "refeita") {
        if (i.ativada) {
            principal = `<a class="btn btn-primary btn-sm btn-principal" href="${base()}/${escapar(i.tela)}/${encodeURIComponent(dados.empresa.codigo)}"><i class="fas fa-cog mr-1"></i> Configurar</a>`;
            menu = `<a class="dropdown-item text-danger btn-desativar" href="#" ${dataI}${atrBloqueio}><i class="fas fa-power-off mr-2"></i>Desativar nesta empresa</a>`;
        } else {
            principal = `<button type="button" class="btn btn-success btn-sm btn-principal btn-ativar" ${dataI}${atrBloqueio}><i class="fas fa-plus mr-1"></i> Ativar</button>`;
        }
    } else if (i.web === "descontinuada" || i.web === "em_desenvolvimento") {
        // Versão antiga (ex.: MaestriaTech Chat v1/V2) ou ainda não liberada (ex.: Shopee): sem ativar; o aviso diz para qual passar ou o que falta
        principal = `<button type="button" class="btn btn-outline-secondary btn-sm btn-principal btn-desktop" ${dataI}><i class="fas fa-info-circle mr-1"></i> Saiba mais</button>`;
        if (i.registrada && !i.ligada) menu = `<a class="dropdown-item text-danger btn-desativar" href="#" ${dataI}${atrBloqueio}><i class="fas fa-power-off mr-2"></i>Desativar nesta empresa</a>`;
    } else if (i.web === "a_refatorar") {
        principal = i.ativada
            ? `<button type="button" class="btn btn-outline-secondary btn-sm btn-principal btn-desktop" ${dataI}><i class="fas fa-desktop mr-1"></i> Onde configurar</button>`
            : `<button type="button" class="btn btn-outline-success btn-sm btn-principal btn-desktop" ${dataI}><i class="fas fa-plus mr-1"></i> Ativar</button>`;
        if (i.registrada && !i.ligada) menu = `<a class="dropdown-item text-danger btn-desativar" href="#" ${dataI}${atrBloqueio}><i class="fas fa-power-off mr-2"></i>Desativar nesta empresa</a>`;
    } else if (i.tela) {
        principal = `<a class="btn btn-outline-primary btn-sm btn-principal" href="${base()}/${escapar(i.tela)}"><i class="fas fa-external-link-alt mr-1"></i> Abrir ${escapar(String(i.local).split(">").pop().trim())}</a>`;
    } else {
        principal = `<button type="button" class="btn btn-outline-secondary btn-sm btn-principal btn-saiba" ${dataI}><i class="fas fa-info-circle mr-1"></i> Saiba mais</button>`;
    }
    const saiba = i.web !== "informativa" || i.tela
        ? `<a class="dropdown-item btn-saiba" href="#" ${dataI}><i class="fas fa-info-circle mr-2"></i>Saiba mais</a>` : "";
    const itens = saiba + menu;
    const tresPontos = itens ? `<div class="dropdown">
            <button type="button" class="btn btn-outline-secondary btn-sm" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" title="Mais opções" aria-label="Mais opções de ${escapar(i.nome)}"><i class="fas fa-ellipsis-v"></i></button>
            <div class="dropdown-menu dropdown-menu-right">${itens}</div></div>` : "";
    return `<div class="loja-acoes">${principal}${tresPontos}</div>`;
}

function cartao(i, bloco) {
    const busca = normalizar(`${i.nome} ${i.descricao} ${bloco.titulo} ${i.local || ""}`);
    return `<div class="loja-cartao ${i.ativada ? "ativada" : ""}" data-chave="${escapar(i.chave)}" data-busca="${escapar(busca)}"
            data-ativada="${i.ativada ? "S" : "N"}" data-disponivel="${!i.ativada && !["informativa", "em_desenvolvimento"].includes(i.web) ? "S" : "N"}">
        <div class="loja-topo">${htmlLogo(i)}<div class="loja-nome">${escapar(i.nome)}</div></div>
        <div class="loja-descricao" title="${escapar(i.descricao)}">${escapar(i.descricao)}</div>
        <div class="loja-selos">${selos(i)}</div>
        ${botoes(i)}
    </div>`;
}

function desenhar() {
    $("#blocos_loja").html(dados.blocos.map((b) => `
        <section class="loja-bloco" data-bloco="${escapar(b.chave)}">
            <div class="loja-bloco-titulo"><h2>${escapar(b.titulo)}</h2><span class="badge badge-light border loja-contagem"></span></div>
            <p>${escapar(b.descricao)}</p>
            <div class="loja-grade">${b.itens.map((i) => cartao(i, b)).join("")}</div>
        </section>`).join(""));
    filtrar();
}

/** Aplica busca e filtro rápido aos cartões (inclusive aos recursos exclusivos) e atualiza as contagens. */
function filtrar() {
    const termos = normalizar($("#busca_loja").val()).split(/\s+/).filter(Boolean);
    let visiveis = 0;
    let recursos = 0;
    $(".loja-bloco").each(function () {
        const $bloco = $(this);
        const tituloBloco = normalizar($bloco.find("h2").text());
        let qtd = 0;
        $bloco.find(".loja-cartao").each(function () {
            const $c = $(this);
            const texto = `${$c.data("busca")} ${tituloBloco}`;
            const okBusca = termos.every((t) => texto.includes(t));
            const okRapido = rapido === "todas" || (rapido === "ativadas" ? $c.data("ativada") === "S" : $c.data("disponivel") === "S");
            const mostra = okBusca && okRapido;
            $c.toggleClass("d-none", !mostra);
            if (mostra) qtd++;
        });
        $bloco.toggleClass("d-none", qtd === 0);
        $bloco.find(".loja-contagem").text(qtd);
        if (this.id !== "bloco_recursos") visiveis += qtd;
        else recursos = qtd;
    });
    $("#loja_vazia").toggleClass("d-none", visiveis + recursos > 0);
    if (dados) {
        const t = dados.totais;
        const filtros = [];
        if (termos.length) filtros.push(`busca "${$("#busca_loja").val().trim()}"`);
        if (rapido !== "todas") filtros.push(rapido === "ativadas" ? "só ativadas" : "só disponíveis");
        $("#resumo_loja").html(`<b>${escapar(dados.empresa.nome)}</b> · ${t.ativadas} ativada(s) de ${t.integracoes} integrações · mostrando ${visiveis}` +
            (filtros.length ? ` · ${escapar(filtros.join(", "))}` : ""));
    }
    gravarFiltros();
}

const integracao = (chave) => dados.blocos.flatMap((b) => b.itens).find((i) => i.chave === chave);

function avisoDesktop(i) {
    const texto = i.aviso || `Esta integração ainda é configurada no SAX desktop (${i.caminho_desktop}) e será refeita no Maestria ERP em breve.`;
    Swal.fire({
        icon: "info", title: i.nome,
        html: `<p class="mb-2">${escapar(texto)}</p>${i.ativada ? `<p class="small text-muted mb-0">${i.ligada ? "Ela já está ligada para esta empresa no SAX desktop." : "Ela está ativada para esta empresa."}</p>` : ""}`,
        confirmButtonText: "Entendi", confirmButtonColor: "#06afa8",
    });
}

function saibaMais(i) {
    if (["a_refatorar", "descontinuada", "em_desenvolvimento"].includes(i.web)) return avisoDesktop(i);
    const onde = i.web === "refeita"
        ? `Depois de ativada, a ${escapar(i.nome)} aparece no menu <b>Integrações</b>, onde você liga e configura a integração para cada empresa.`
        : i.tela ? `Fica configurada em <b>${escapar(i.local)}</b> e vale ${i.nivel === "conta" ? "por conta ou tipo de recebimento" : "para todas as empresas"}.`
            : escapar(i.caminho_desktop || "");
    Swal.fire({ icon: "info", title: i.nome, html: `<p class="mb-2">${escapar(i.descricao)}</p><p class="mb-0 small">${onde}</p>`, confirmButtonText: "Entendi", confirmButtonColor: "#06afa8" });
}

/** Esquece o cache do menu "Integrações" na sessão do Maestria ERP. */
async function renovarMenu() {
    try { await fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }); } catch (e) { /* o menu se renova em 10 minutos */ }
}

async function ativar(i) {
    const r = await api_requisicao("POST", `/integracoes/${encodeURIComponent(i.chave)}/empresa/${encodeURIComponent(dados.empresa.codigo)}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível ativar");
    await renovarMenu();
    const escolha = await Swal.fire({
        icon: "success", title: `${i.nome} ativada`,
        html: `Ela já aparece no menu <b>Integrações</b> para ${escapar(dados.empresa.nome)}. Ligue a integração e preencha os dados de acesso na configuração.`,
        showCancelButton: true, confirmButtonText: "Configurar agora", cancelButtonText: "Continuar na loja", confirmButtonColor: "#28a745",
    });
    if (escolha.isConfirmed) location.href = `${base()}/${i.tela}/${encodeURIComponent(dados.empresa.codigo)}`;
    else location.reload();
}

async function desativar(i) {
    const confirma = await Swal.fire({
        icon: "warning", title: `Desativar ${i.nome}?`,
        html: `Ela deixa de aparecer no menu <b>Integrações</b> para ${escapar(dados.empresa.nome)}. A configuração gravada é mantida e volta a valer se ela for ativada de novo.`,
        showCancelButton: true, confirmButtonText: "Desativar", cancelButtonText: "Cancelar", confirmButtonColor: "#dc3545",
    });
    if (!confirma.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/integracoes/${encodeURIComponent(i.chave)}/empresa/${encodeURIComponent(dados.empresa.codigo)}`);
    if (!r.ok) {
        if (r.status === 409 && i.tela) {
            const ir = await Swal.fire({ icon: "warning", title: "Desligue antes na configuração", text: r.mensagem, showCancelButton: true, confirmButtonText: "Abrir a configuração", cancelButtonText: "Fechar" });
            if (ir.isConfirmed) location.href = `${base()}/${i.tela}/${encodeURIComponent(dados.empresa.codigo)}`;
            return;
        }
        return avisarErroApi(r, "Não foi possível desativar");
    }
    await renovarMenu();
    toastr.success(r.mensagem || "Integração desativada.");
    setTimeout(() => location.reload(), 600);
}

async function carregar(empresa) {
    const r = await api_requisicao("GET", `/integracoes/catalogo${empresa ? `?empresa=${encodeURIComponent(empresa)}` : ""}`);
    if (!r.ok) {
        $("#blocos_loja").html('<p class="text-danger">Não foi possível carregar a loja de integrações.</p>');
        $("#resumo_loja").text("");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    dados = r.dados;
    const $sel = $("#empresa_loja").html(dados.empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}${e.situacao === "I" ? " (inativa)" : ""}</option>`).join(""));
    $sel.val(String(dados.empresa.codigo));
    $("#grupo_empresa").toggleClass("d-none", dados.empresas.length < 2);
    $("#aviso_preparo").toggleClass("d-none", dados.preparada).text(dados.preparada ? ""
        : "A loja ainda não foi preparada no banco desta empresa: dá para consultar, mas ativar fica disponível depois que o suporte da MaestriaTech aplicar a atualização do banco.");
    if (history.replaceState) history.replaceState(null, "", `${base()}/param/integracoes/loja/${dados.empresa.codigo}`);
    desenhar();
}

function limpar() {
    $("#busca_loja").val("");
    rapido = "todas";
    $(".loja-rapido [data-rapido]").removeClass("active").attr("aria-pressed", "false").filter('[data-rapido="todas"]').addClass("active").attr("aria-pressed", "true");
    filtrar();
    $("#busca_loja").trigger("focus");
}

$(function () {
    try { logos = JSON.parse(document.getElementById("loja_logos").textContent || "{}"); } catch (e) { logos = {}; }
    const salvos = lerFiltros();
    if (salvos.busca) $("#busca_loja").val(salvos.busca);
    if (["todas", "ativadas", "disponiveis"].includes(salvos.rapido)) rapido = salvos.rapido;
    $(".loja-rapido [data-rapido]").removeClass("active").attr("aria-pressed", "false").filter(`[data-rapido="${rapido}"]`).addClass("active").attr("aria-pressed", "true");

    $("#busca_loja").on("input", () => { clearTimeout(tempoBusca); tempoBusca = setTimeout(filtrar, 150); });
    $(".loja-rapido").on("click", "[data-rapido]", function () {
        rapido = $(this).data("rapido");
        $(".loja-rapido [data-rapido]").removeClass("active").attr("aria-pressed", "false");
        $(this).addClass("active").attr("aria-pressed", "true");
        filtrar();
    });
    $("#btn_limpar_loja, #btn_limpar_vazio").on("click", limpar);
    $("#empresa_loja").on("change", function () { carregar($(this).val()); });

    // Ações dos cartões (o aviso de permissão é tratado pelo template quando o botão tem data-sem-permissao)
    $("#blocos_loja").on("click", ".btn-ativar", function (e) {
        if (this.hasAttribute("data-sem-permissao")) return;
        e.preventDefault();
        ativar(integracao($(this).data("chave")));
    }).on("click", ".btn-desativar", function (e) {
        e.preventDefault();
        if (this.hasAttribute("data-sem-permissao")) return;
        desativar(integracao($(this).data("chave")));
    }).on("click", ".btn-desktop", function () {
        avisoDesktop(integracao($(this).data("chave")));
    }).on("click", ".btn-saiba", function (e) {
        e.preventDefault();
        saibaMais(integracao($(this).data("chave")));
    });
    $("#bloco_recursos").on("click", ".btn-recurso", function () {
        const liberado = $(this).data("liberado") === "S";
        Swal.fire({
            icon: "info", title: $(this).data("nome"),
            html: liberado
                ? "Este recurso exclusivo está <b>liberado pela MaestriaTech</b> para a sua empresa e já aparece no menu."
                : "Este é um recurso feito sob medida. Para saber se ele atende a sua empresa, fale com o comercial ou o suporte da MaestriaTech.",
            confirmButtonText: "Entendi", confirmButtonColor: "#06afa8",
        });
    });

    const inicial = $("#empresa_inicial").val() || salvos.empresa || "";
    carregar(inicial);
});
