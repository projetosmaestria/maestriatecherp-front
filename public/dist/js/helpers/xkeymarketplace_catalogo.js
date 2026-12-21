import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { janela, escapar } from "./acoes_registro.js";

/*
 * Mais ações > MaestriaTech Marketplace (etapa 6a da integração com o hub Plug4Market), compartilhado pelos cadastros:
 *   abrirAnunciosXkey(tipo, codigo, descricao)       Produtos, Grades e Padronizados (também Serviços padronizados):
 *                                                    anúncios por empresa (SKU, tabela, prazo, saldo, canais) e as fotos
 *                                                    enviadas, com "Enviar agora" (fila do SAX desktop ou envio na
 *                                                    hora pelo Maestria ERP, etapa 6b)
 *   abrirCategoriasXkey(tipo, codigo, descricao)     Grupos e Subgrupos: categoria principal e as categorias da loja
 *                                                    por empresa (só o último nível da árvore)
 *   abrirCaracteristicaXkey(codigo, descricao)       Características de grade: campo da variação e o código de cada
 *                                                    valor na loja por empresa (associar pela loja ou por planilha)
 * API: /integracao/plug4market/catalogo|categorias|caracteristica|empresa/:id/... (docs/xkey_marketplace/README.md).
 *
 * O item do menu só aparece com a integração ligada em alguma empresa liberada ao usuário (regra dos campos de
 * integração): marcarItemMenu() põe a classe "item-xkeymarketplace" no item "xkeymarketplace", escondido até
 * GET /integracoes/ativas confirmar (classe "xm-ativa" no <body>). Sem a permissão, os botões continuam visíveis e o
 * clique mostra o aviso; a API confere de novo.
 */

const CAMINHO_1014 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Supervisor &gt; 1014 - Parâmetros das integrações";
const CAMINHO_433 = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Configurações &gt; 433 - Integrações Maestria ERP";
const aviso = (o) => `Você não tem permissão para ${o}.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>`;
const AVISO_ALTERAR = (o) => `${aviso(o)}${CAMINHO_1014} &gt; Marcar Alterar (1014.03) — ou ${CAMINHO_433} &gt; Marcar Sincronizar Dados Plug4Market (433.74)</small>`;
const NOMES_OBJETO = {
    PRODUTO: "Cadastro do produto", ANUNCIO_PRODUTO: "Anúncio do Mercado Livre", FOTO_PRODUTO: "Fotos do produto",
    PADRONIZADO: "Cadastro do padronizado", ANUNCIO_PADRONIZADO: "Anúncio do Mercado Livre", FOTO_PADRONIZADO: "Fotos do padronizado",
};
const AVISO_ENVIAR = `${aviso("enviar à MaestriaTech Marketplace")}${CAMINHO_433} &gt; Marcar Sincronizar Dados Plug4Market (433.74)</small>`;
const SEM_EMPRESA = '<div class="alert alert-info mb-0">Nenhuma empresa liberada para você tem a integração MaestriaTech Marketplace configurada (Parâmetros e Configurações &gt; Integrações &gt; MaestriaTech Marketplace).</div>';
const NOME = { produto: "Produto", grade: "Grade", padronizado: "Padronizado", grupo: "Grupo", subgrupo: "Subgrupo" };

let consulta = null;

/** Confere (uma vez por página) se a MaestriaTech Marketplace está ligada em alguma empresa liberada e mostra os itens do menu. */
export function verificarXkeyMarketplace() {
    if (!consulta) {
        if (!document.getElementById("estilo-item-xkeymarketplace")) {
            $("head").append(`<style id="estilo-item-xkeymarketplace">.item-xkeymarketplace{display:none!important}body.xm-ativa .item-xkeymarketplace{display:block!important}
                .xm-anuncio{border-left:3px solid #1e1d3f}.xm-anuncio.xm-inativo{border-left-color:#adb5bd;opacity:.85}.xm-canais td,.xm-canais th{vertical-align:middle}
                .xm-arvore{max-height:320px;overflow:auto}.xm-arvore ul{list-style:none;padding-left:1.1rem;margin:0}.xm-arvore>ul{padding-left:0}
                .xm-usado{background:#f8d7da!important}</style>`);
        }
        consulta = api_requisicao("GET", "/integracoes/ativas").then((r) => {
            const item = r.ok ? (r.dados.data || []).find((i) => i.chave === "plug4market") : null;
            const ativa = !!(item && (item.empresas || []).some((e) => e.ligada !== false));
            $("body").toggleClass("xm-ativa", ativa);
            return ativa;
        }).catch(() => false);
    }
    return consulta;
}

/** Marca o item "xkeymarketplace" do HTML do menu (montado por itensMenu) para só aparecer com a integração ligada. */
export function marcarItemMenu(html) {
    verificarXkeyMarketplace();
    return html.replace(/class="dropdown-item"(?=[^>]*data-[a-z-]+="xkeymarketplace")/, 'class="dropdown-item item-xkeymarketplace"');
}

const situacaoEmpresa = (e) => (e.integracao_ativa === "S"
    ? `<span class="badge badge-success">Ligada${e.processado_por === "WEB" ? ", pelo Maestria ERP" : ", pelo SAX desktop"}</span>`
    : '<span class="badge badge-secondary">Integração desligada</span>');
const cabecalhoEmpresa = (e) => `<div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
    <div class="grid-titulo">${escapar(`${e.empresa_id} - ${e.empresa_nome || ""}`)}</div>${situacaoEmpresa(e)}</div>`;
const opcoes = (lista, atual, vazio) => `${vazio !== undefined ? `<option value="0">${escapar(vazio)}</option>` : ""}${lista.map((o) => `<option value="${escapar(o.valor)}" ${String(o.valor) === String(atual) ? "selected" : ""}>${escapar(o.nome)}</option>`).join("")}`;
let sequencia = 0;
const novoId = (prefixo) => `${prefixo}_${++sequencia}`;

/** Erro de gravação: 422 com a lista numa mensagem; demais pelo aviso padrão. */
function avisarGravacao(r, titulo) {
    if (r.status === 422 && r.dados && Array.isArray(r.dados.erros) && r.dados.erros.length) {
        return Swal.fire({ icon: "warning", title: "Nada foi gravado", html: `<p class="mb-1">${escapar(titulo)}:</p><ul class="text-left small mb-0">${r.dados.erros.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` });
    }
    return avisarErroApi(r, titulo);
}

/** Liga o aviso de alterações não salvas ao fechar a janela. */
function avisarAoFechar($m, alterado) {
    let confirmado = false;
    $m.on("hide.bs.modal", (ev) => {
        if (confirmado || !alterado()) return;
        ev.preventDefault();
        Swal.fire({ icon: "question", title: "Sair sem salvar?", text: "As alterações feitas nesta janela serão perdidas.", showCancelButton: true, confirmButtonText: "Sair sem salvar", cancelButtonText: "Voltar" })
            .then((c) => { if (c.isConfirmed) { confirmado = true; $m.modal("hide"); } });
    });
}

// ================================================================================================= anúncios

let tabelasPreco = null;
/** Tabelas de preços (ativas e a já usada), para os selects dos anúncios e dos canais. */
function carregarTabelas() {
    if (!tabelasPreco) {
        tabelasPreco = api_requisicao("GET", "/tabela_precos?limit=500").then((r) => (r.ok ? (r.dados.data || []).map((t) => ({ valor: Number(t.codigo), nome: `${t.codigo} - ${t.descricao}${t.ativo === "N" ? " (inativa)" : ""}`, ativo: t.ativo !== "N" })) : []))
            .catch(() => []);
    }
    return tabelasPreco;
}

function linhaCanal(c, d, comMl, tabelas) {
    const canais = d.canais.map((x) => ({ valor: x.id, nome: `${x.descricao}${x.ativo === "N" ? " (inativo)" : ""}` }));
    return `<tr class="xm-canal" data-id="${c.id || ""}">
        <td style="min-width:160px"><select class="form-control form-control-sm xm-canal-id" aria-label="Canal de venda"><option value="0">Escolha…</option>${opcoes(canais, c.canal_id)}</select></td>
        <td style="min-width:160px"><select class="form-control form-control-sm xm-canal-tabela" aria-label="Tabela de preços do canal"><option value="0">Escolha…</option>${opcoes(tabelas, c.tabela_preco_id)}</select></td>
        ${comMl ? `<td style="min-width:130px"><input type="text" class="form-control form-control-sm xm-canal-ml" maxlength="50" value="${escapar(c.anuncio_ml || "")}" placeholder="MLB…" aria-label="Anúncio no Mercado Livre"></td>` : ""}
        <td class="text-right"><button type="button" class="btn btn-link btn-sm text-danger xm-canal-remover" aria-label="Tirar o canal"><i class="fas fa-times"></i></button></td>
    </tr>`;
}

function cartaoAnuncio(a, e, d, comMl, tabelas) {
    const id = novoId("xm_a");
    const tabelasAnuncio = [{ valor: 0, nome: `Padrão da integração${e.tabela_padrao_nome ? ` (${e.tabela_padrao_nome})` : ""}` }, ...tabelas];
    return `<div class="card mb-2 xm-anuncio ${a.ativo === "N" ? "xm-inativo" : ""}" data-id="${a.id || ""}"><div class="card-body p-2 p-md-3">
        <div class="form-row">
            <div class="form-group col-12 col-md-4 mb-2">
                <label class="obrigatorio" for="${id}_sku">Código (SKU) na loja</label>
                <input type="text" class="form-control xm-sku grid-numero" id="${id}_sku" maxlength="100" value="${escapar(a.sku || "")}" placeholder="${escapar(e.sku_sugerido || "")}" autocomplete="off">
            </div>
            <div class="form-group col-12 col-md-5 mb-2">
                <label for="${id}_desc">Descrição no anúncio</label>
                <input type="text" class="form-control xm-descricao" id="${id}_desc" maxlength="250" value="${escapar(a.descricao || "")}" placeholder="${escapar(d.descricao_ecommerce || d.descricao || "")}">
            </div>
            <div class="form-group col-6 col-md-3 mb-2 d-flex flex-column justify-content-end">
                <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input xm-ativo" id="${id}_ativo" ${a.ativo === "N" ? "" : "checked"}><label class="custom-control-label" for="${id}_ativo">Ativo</label></div>
                <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input xm-painel" id="${id}_painel" ${a.ativo_painel === "N" ? "" : "checked"}><label class="custom-control-label" for="${id}_painel">Ativo no painel da loja</label></div>
            </div>
            <div class="form-group col-12 col-md-4 mb-2">
                <label for="${id}_tab">Tabela de preços</label>
                <select class="form-control xm-tabela" id="${id}_tab">${opcoes(tabelasAnuncio, a.tabela_preco_id || 0)}</select>
            </div>
            <div class="form-group col-6 col-md-2 mb-2">
                <label for="${id}_prazo">Prazo adicional</label>
                <input type="number" class="form-control xm-prazo" id="${id}_prazo" min="0" max="999" step="1" inputmode="numeric" value="${Number(a.prazo_adicional) || 0}">
            </div>
            <div class="form-group col-6 col-md-3 mb-2">
                <label for="${id}_tsaldo">Estoque enviado</label>
                <select class="form-control xm-tipo-saldo" id="${id}_tsaldo">${opcoes(d.tipos_saldo, a.tipo_saldo || "SALDO_REAL")}</select>
            </div>
            <div class="form-group col-6 col-md-3 mb-2 xm-saldo-campo">
                <label for="${id}_saldo" class="xm-saldo-rotulo">Saldo</label>
                <input type="number" class="form-control xm-saldo" id="${id}_saldo" min="0" step="any" inputmode="decimal" value="${Number(a.saldo_fixo) || 0}">
            </div>
        </div>
        <div class="table-responsive"><table class="table table-sm mb-1 xm-canais">
            <thead><tr><th>Canal de venda</th><th>Tabela de preços</th>${comMl ? "<th>Anúncio no Mercado Livre</th>" : ""}<th></th></tr></thead>
            <tbody>${(a.canais || []).map((c) => linhaCanal(c, d, comMl, tabelas)).join("")}</tbody>
        </table></div>
        <div class="d-flex flex-wrap" style="gap:.5rem">
            <button type="button" class="btn btn-outline-secondary btn-sm xm-canal-novo"><i class="fas fa-plus mr-1"></i>Canal</button>
            ${e.canais_padrao && e.canais_padrao.length ? '<button type="button" class="btn btn-outline-secondary btn-sm xm-canais-padrao"><i class="fas fa-layer-group mr-1"></i>Canais padrão da integração</button>' : ""}
            <button type="button" class="btn btn-outline-secondary btn-sm xm-buscar-canais" title="Traz os canais em que este SKU já está à venda no painel da MaestriaTech Marketplace" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(AVISO_ALTERAR("buscar os canais na MaestriaTech Marketplace"))}"`}><i class="fas fa-cloud-download-alt mr-1"></i>Buscar canais na loja</button>
            <button type="button" class="btn btn-outline-danger btn-sm ml-auto xm-anuncio-remover"><i class="fas fa-trash-alt mr-1"></i>Tirar o anúncio</button>
        </div>
    </div></div>`;
}

function cartaoEmpresa(e, d, comMl, tabelas) {
    return `<div class="card mb-3 xm-empresa" data-empresa="${e.empresa_id}"><div class="card-body p-3">
        ${cabecalhoEmpresa(e)}
        <div class="xm-anuncios">${(e.anuncios || []).map((a) => cartaoAnuncio(a, e, d, comMl, tabelas)).join("")}</div>
        <p class="ajuda xm-sem-anuncio ${(e.anuncios || []).length ? "d-none" : ""}">Sem anúncio nesta empresa: ${NOME[d.tipo] === "Grade" ? "a grade não" : `o ${NOME[d.tipo].toLowerCase()} não`} vai para a loja.</p>
        <button type="button" class="btn btn-outline-primary btn-sm xm-anuncio-novo"><i class="fas fa-plus mr-1"></i>Novo anúncio</button>
    </div></div>`;
}

function blocoFotos(fotos) {
    if (!Array.isArray(fotos)) return "";
    return `<div class="card mb-3"><div class="card-body p-3">
        <div class="grid-titulo mb-1">Fotos enviadas à loja</div>
        ${fotos.length ? `<div class="d-flex flex-wrap" style="gap:.25rem 1.25rem">${fotos.map((f) => `<div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input xm-foto" id="xm_foto_${f.codigo}" data-codigo="${f.codigo}" ${f.enviar === "S" ? "checked" : ""}>
            <label class="custom-control-label" for="xm_foto_${f.codigo}">Foto ${f.seq || f.codigo}${f.descricao ? ` · ${escapar(f.descricao)}` : ""}</label></div>`).join("")}</div>
            <p class="ajuda mb-0">As marcadas vão para a loja junto com o anúncio (valem para todas as empresas).</p>` : '<p class="ajuda mb-0">Este cadastro não tem fotos.</p>'}
    </div></div>`;
}

function ajustarSaldo($a) {
    const tipo = $a.find(".xm-tipo-saldo").val();
    $a.find(".xm-saldo-campo").toggleClass("d-none", tipo === "SALDO_REAL" || tipo === "DISPONIVEL");
    $a.find(".xm-saldo-rotulo").text(tipo === "RESERVA_PERCENTUAL" ? "Reserva (%)" : "Saldo reservado");
    $a.find(".xm-saldo").attr("max", tipo === "RESERVA_PERCENTUAL" ? 100 : null);
}

function lerCanais($a) {
    return $a.find(".xm-canal").map(function () {
        const $c = $(this);
        return { id: $c.data("id") || null, canal_id: Number($c.find(".xm-canal-id").val()) || 0, tabela_preco_id: Number($c.find(".xm-canal-tabela").val()) || 0, anuncio_ml: ($c.find(".xm-canal-ml").val() || "").trim() };
    }).get();
}

function lerAnuncios($m, d) {
    const empresas = $m.find(".xm-empresa").map(function () {
        return {
            empresa_id: Number($(this).data("empresa")),
            anuncios: $(this).find(".xm-anuncio").map(function () {
                const $a = $(this);
                const tipoSaldo = $a.find(".xm-tipo-saldo").val();
                return {
                    id: $a.data("id") || null, sku: $a.find(".xm-sku").val().trim(), descricao: $a.find(".xm-descricao").val().trim(),
                    tabela_preco_id: Number($a.find(".xm-tabela").val()) || 0, prazo_adicional: $a.find(".xm-prazo").val() === "" ? 0 : Number($a.find(".xm-prazo").val()),
                    tipo_saldo: tipoSaldo, saldo_fixo: tipoSaldo === "SALDO_REAL" || tipoSaldo === "DISPONIVEL" ? 0 : Number(String($a.find(".xm-saldo").val()).replace(",", ".")) || 0,
                    ativo: $a.find(".xm-ativo").is(":checked") ? "S" : "N", ativo_painel: $a.find(".xm-painel").is(":checked") ? "S" : "N",
                    canais: lerCanais($a),
                };
            }).get(),
        };
    }).get();
    const corpo = { empresas };
    if (Array.isArray(d.fotos) && d.fotos.length) corpo.fotos = $m.find(".xm-foto").map(function () { return { codigo: Number($(this).data("codigo")), enviar: $(this).is(":checked") ? "S" : "N" }; }).get();
    return corpo;
}

/** Validação da tela (a API confere de novo): lista todas as pendências numa só mensagem. */
function conferirAnuncios(corpo) {
    const erros = [];
    for (const e of corpo.empresas) {
        const skus = [];
        e.anuncios.forEach((a, i) => {
            const n = `Empresa ${e.empresa_id}, anúncio ${i + 1}`;
            if (!a.sku) erros.push(`${n}: informe o código (SKU) na loja.`);
            else if (/[\s"'\\/?#%]/.test(a.sku)) erros.push(`${n}: o SKU não aceita espaço nem os caracteres " ' \\ / ? # %.`);
            else if (skus.includes(a.sku.toLowerCase())) erros.push(`${n}: o SKU ${a.sku} está repetido nesta empresa.`);
            skus.push(a.sku.toLowerCase());
            if (!Number.isInteger(a.prazo_adicional) || a.prazo_adicional < 0 || a.prazo_adicional > 999) erros.push(`${n}: o prazo adicional deve ser um número inteiro de 0 a 999 dias.`);
            if (a.saldo_fixo < 0 || (a.tipo_saldo === "RESERVA_PERCENTUAL" && a.saldo_fixo > 100)) erros.push(`${n}: ${a.tipo_saldo === "RESERVA_PERCENTUAL" ? "a reserva vai de 0 a 100%" : "o saldo não pode ser negativo"}.`);
            const canais = [];
            a.canais.forEach((c, j) => {
                if (!c.canal_id) erros.push(`${n}, canal ${j + 1}: escolha o canal de venda.`);
                else if (canais.includes(c.canal_id)) erros.push(`${n}, canal ${j + 1}: canal repetido neste anúncio.`);
                if (!c.tabela_preco_id) erros.push(`${n}, canal ${j + 1}: escolha a tabela de preços.`);
                canais.push(c.canal_id);
            });
        });
    }
    return erros;
}

/** Abre os anúncios do registro. tipo: produto | grade | padronizado. */
export async function abrirAnunciosXkey(tipo, codigo, descricao = "") {
    const $m = janela("MaestriaTech Marketplace", escapar(`${NOME[tipo]} ${codigo}${descricao ? ` · ${descricao}` : ""}`), "modal-xl");
    const comMl = tipo !== "grade";
    let d;
    let tabelas = [];
    let alterado = false;
    const desenhar = () => {
        const empresas = d.empresas || [];
        $m.find(".modal-body").html(`
            ${blocoFotos(d.fotos)}
            ${empresas.length ? empresas.map((e) => cartaoEmpresa(e, d, comMl, tabelas)).join("") : SEM_EMPRESA}
            <p class="ajuda mb-0">Cada SKU aponta para um só registro do Maestria ERP na empresa. Cada canal recebe o anúncio com o preço da tabela escolhida no canal; "Buscar canais na loja" traz os canais em que o SKU já está à venda no painel (confira e salve). "Enviar agora" põe o cadastro, os anúncios e as fotos na fila da integração${tipo === "grade" ? " (cada produto ativo da grade)" : ""}: nas empresas processadas pelo Maestria ERP o envio sai na hora; nas do SAX desktop, nos próximos minutos.</p>`);
        $m.find(".xm-anuncio").each(function () { ajustarSaldo($(this)); });
        return empresas.length > 0;
    };
    const [r, t] = await Promise.all([api_requisicao("GET", `/integracao/plug4market/catalogo/${tipo}/${encodeURIComponent(codigo)}`), carregarTabelas()]);
    if (!r.ok) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${(r.dados && r.dados.message) || "Não foi possível carregar os anúncios da MaestriaTech Marketplace."}</div>`);
        return;
    }
    d = r.dados;
    // Tabelas já usadas e que não vieram na lista (ex.: excluídas) continuam visíveis
    const usadas = new Map(t.map((x) => [x.valor, x]));
    const acrescentar = (id, nome) => { if (id > 0 && !usadas.has(id)) usadas.set(id, { valor: id, nome: `${id} - ${nome || "Tabela"}` }); };
    (d.canais || []).forEach((c) => acrescentar(c.tabela_preco_id, c.tabela_preco_nome));
    (d.empresas || []).forEach((e) => (e.anuncios || []).forEach((a) => { acrescentar(a.tabela_preco_id, a.tabela_preco_nome); (a.canais || []).forEach((c) => acrescentar(c.tabela_preco_id, c.tabela_preco_nome)); }));
    tabelas = [...usadas.values()];
    if (!desenhar()) return;

    const $rodape = $m.find(".modal-footer");
    $rodape.prepend(`<button type="button" class="btn btn-outline-primary xm-enviar" ${d.pode_enviar ? "" : `data-sem-permissao="${escapar(AVISO_ENVIAR)}"`}><i class="fas fa-paper-plane mr-1"></i>Enviar agora</button>`);
    $rodape.append(`<button type="button" class="btn btn-primary xm-salvar" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(AVISO_ALTERAR("alterar os anúncios da MaestriaTech Marketplace"))}"`}><i class="fas fa-save mr-1"></i>Salvar</button>`);
    avisarAoFechar($m, () => alterado);

    const canalPadrao = (e, $a, canalId) => {
        const canal = d.canais.find((c) => c.id === canalId) || {};
        const tabela = canal.tabela_preco_id || Number($a.find(".xm-tabela").val()) || e.tabela_padrao_id || 0;
        return linhaCanal({ canal_id: canalId, tabela_preco_id: tabela, anuncio_ml: "" }, d, comMl, tabelas);
    };
    const empresaDe = ($el) => (d.empresas || []).find((e) => e.empresa_id === Number($el.closest(".xm-empresa").data("empresa")));

    $m.on("change input", ".modal-body input, .modal-body select", () => { alterado = true; });
    $m.on("change", ".xm-tipo-saldo", function () { ajustarSaldo($(this).closest(".xm-anuncio")); });
    $m.on("change", ".xm-ativo", function () { $(this).closest(".xm-anuncio").toggleClass("xm-inativo", !$(this).is(":checked")); });
    $m.on("click", ".xm-anuncio-novo", function () {
        const e = empresaDe($(this));
        const $lista = $(this).closest(".xm-empresa").find(".xm-anuncios");
        const usado = $lista.find(".xm-sku").filter(function () { return $(this).val().trim().toLowerCase() === String(e.sku_sugerido || "").toLowerCase(); }).length > 0;
        const $a = $(cartaoAnuncio({ sku: usado ? "" : e.sku_sugerido, ativo: "S", ativo_painel: "S", tipo_saldo: "SALDO_REAL", canais: [] }, e, d, comMl, tabelas)).appendTo($lista);
        (e.canais_padrao || []).forEach((id) => $a.find(".xm-canais tbody").append(canalPadrao(e, $a, id)));
        ajustarSaldo($a);
        $(this).closest(".xm-empresa").find(".xm-sem-anuncio").addClass("d-none");
        $a.find(".xm-sku").trigger("focus");
        alterado = true;
    });
    $m.on("click", ".xm-anuncio-remover", async function () {
        const $a = $(this).closest(".xm-anuncio");
        if ($a.data("id")) {
            const c = await Swal.fire({ icon: "warning", title: "Tirar o anúncio?", text: "Ao salvar, o anúncio e os canais dele deixam de existir nesta empresa. Para só parar de vender, desmarque \"Ativo\".", showCancelButton: true, confirmButtonText: "Tirar", cancelButtonText: "Voltar" });
            if (!c.isConfirmed) return;
        }
        const $e = $a.closest(".xm-empresa");
        $a.remove();
        $e.find(".xm-sem-anuncio").toggleClass("d-none", $e.find(".xm-anuncio").length > 0);
        alterado = true;
    });
    $m.on("click", ".xm-canal-novo", function () {
        const $a = $(this).closest(".xm-anuncio");
        $a.find(".xm-canais tbody").append(linhaCanal({ canal_id: 0, tabela_preco_id: Number($a.find(".xm-tabela").val()) || empresaDe($a).tabela_padrao_id || 0 }, d, comMl, tabelas));
        alterado = true;
    });
    $m.on("click", ".xm-canais-padrao", function () {
        const $a = $(this).closest(".xm-anuncio");
        const e = empresaDe($a);
        const ja = $a.find(".xm-canal-id").map(function () { return Number($(this).val()); }).get();
        const faltam = (e.canais_padrao || []).filter((id) => !ja.includes(id));
        faltam.forEach((id) => $a.find(".xm-canais tbody").append(canalPadrao(e, $a, id)));
        if (!faltam.length) toastr.info("Os canais padrão já estão neste anúncio.");
        else alterado = true;
    });
    $m.on("change", ".xm-canal-id", function () {
        // Canal escolhido: traz a tabela de preços do canal, se a linha ainda não tiver uma
        const canal = d.canais.find((c) => c.id === Number($(this).val()));
        const $t = $(this).closest(".xm-canal").find(".xm-canal-tabela");
        if (canal && canal.tabela_preco_id && !(Number($t.val()) > 0)) $t.val(String(canal.tabela_preco_id));
    });
    $m.on("click", ".xm-canal-remover", function () { $(this).closest(".xm-canal").remove(); alterado = true; });
    $m.on("click", ".xm-buscar-canais", async function () {
        // "Buscar canais" do desktop: traz os canais em que o SKU já está à venda na loja; o usuário confere e salva
        if ($(this).is("[data-sem-permissao]")) return;
        const $a = $(this).closest(".xm-anuncio");
        const sku = $a.find(".xm-sku").val().trim();
        if (!sku) {
            await Swal.fire({ icon: "info", title: "Informe o SKU", text: "Os canais são buscados na MaestriaTech Marketplace pelo código (SKU) do anúncio." });
            $a.find(".xm-sku").trigger("focus");
            return;
        }
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao("POST", `/integracao/plug4market/catalogo/${tipo}/${encodeURIComponent(codigo)}/canais/buscar`, { empresa_id: Number($a.closest(".xm-empresa").data("empresa")), sku, canais: lerCanais($a) });
        $b.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível buscar os canais");
        const x = r.dados;
        if (x.alterado) {
            (x.canais || []).forEach((c) => acrescentar(c.tabela_preco_id, c.tabela_preco_nome));
            tabelas = [...usadas.values()];
            $a.find(".xm-canais tbody").html((x.canais || []).map((c) => linhaCanal(c, d, comMl, tabelas)).join(""));
            alterado = true;
        }
        const bloco = (titulo, itens) => (itens && itens.length ? `<p class="text-left small mb-1 mt-2"><b>${titulo}</b></p><ul class="text-left small mb-0">${itens.map((i) => `<li>${escapar(i)}</li>`).join("")}</ul>` : "");
        Swal.fire({
            icon: x.alterado ? "success" : (x.avisos || []).length ? "warning" : "info",
            title: x.alterado ? "Canais encontrados na loja" : "Nada novo na loja",
            html: `${x.alterado ? "Confira os canais do anúncio e clique em <b>Salvar</b> para guardar." : "Os anúncios e canais estão atualizados. Nenhuma alteração foi feita."}
                ${bloco("Canais incluídos", x.incluidos)}${bloco("Anúncios do Mercado Livre preenchidos", x.atualizados)}${bloco("Atenção", x.avisos)}`,
        });
    });

    const salvar = async () => {
        $m.find(".xm-usado").removeClass("xm-usado");
        const corpo = lerAnuncios($m, d);
        const erros = conferirAnuncios(corpo);
        if (erros.length) {
            await Swal.fire({ icon: "warning", title: "Revise os anúncios", html: `<ul class="text-left small mb-0">${erros.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` });
            return false;
        }
        const $b = $m.find(".xm-salvar").prop("disabled", true);
        const g = await api_requisicao("PUT", `/integracao/plug4market/catalogo/${tipo}/${encodeURIComponent(codigo)}`, corpo);
        $b.prop("disabled", false);
        if (!g.ok) {
            // SKU de outro registro na mesma empresa: destaca o campo
            ((g.dados && g.dados.usados) || []).forEach((u) => $m.find(`.xm-empresa[data-empresa="${u.empresa}"] .xm-sku`)
                .filter(function () { return $(this).val().trim().toLowerCase() === String(u.sku).toLowerCase(); }).addClass("xm-usado"));
            avisarGravacao(g, "Não foi possível gravar os anúncios");
            return false;
        }
        toastr.success(g.dados.message || "Anúncios da MaestriaTech Marketplace gravados.");
        d = { ...d, ...g.dados };
        alterado = false;
        desenhar();
        return true;
    };
    $m.on("click", ".xm-salvar", async function () { if (!$(this).is("[data-sem-permissao]")) await salvar(); });
    $m.on("click", ".xm-enviar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        if (alterado) {
            const c = await Swal.fire({ icon: "question", title: "Salvar antes de enviar?", text: "Há alterações não salvas nos anúncios. Elas precisam ser gravadas antes de enviar.", showCancelButton: true, confirmButtonText: "Salvar e enviar", cancelButtonText: "Voltar" });
            if (!c.isConfirmed || !await salvar()) return;
        }
        const $b = $(this).prop("disabled", true);
        const e = await api_requisicao("POST", `/integracao/plug4market/catalogo/${tipo}/${encodeURIComponent(codigo)}/enviar`, {});
        $b.prop("disabled", false);
        if (!e.ok) return avisarErroApi(e, "Não foi possível enviar à MaestriaTech Marketplace");
        const envio = e.dados.envio;
        const comErro = envio ? envio.itens.filter((i) => !i.ok) : [];
        const lista = comErro.length
            ? `<ul class="text-left small mt-2 mb-0">${comErro.map((i) => `<li><b>${escapar(NOMES_OBJETO[i.objeto] || i.objeto)} ${i.id_objeto}</b> (empresa ${i.empresa}): ${escapar(i.mensagem || "")}</li>`).join("")}</ul>`
            : "";
        Swal.fire({ icon: comErro.some((i) => !i.aguardar) ? "warning" : "success", title: envio ? "MaestriaTech Marketplace" : "Na fila da MaestriaTech Marketplace", html: `${escapar(e.dados.message)}${lista}` });
    });
}

// ================================================================================================ categorias

/** Monta a árvore da loja com caixa só no último nível. */
function arvoreHtml(nos, escolhidas, empresa) {
    const filhos = new Map();
    nos.forEach((n) => { const p = n.parent || ""; if (!filhos.has(p)) filhos.set(p, []); filhos.get(p).push(n); });
    const ramo = (pai) => `<ul>${(filhos.get(pai) || []).map((n) => {
        const folha = n.filhos !== "S" && !filhos.has(n.id);
        const id = `xm_cat_${empresa}_${String(n.id).replace(/[^\w-]/g, "_")}`;
        return `<li class="xm-no" data-texto="${escapar(String(n.texto || "").toLowerCase())}">${folha
            ? `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input xm-categoria" id="${id}" value="${escapar(n.alternative_id)}" ${escolhidas.includes(n.alternative_id) ? "checked" : ""}><label class="custom-control-label" for="${id}">${escapar(n.texto)} <span class="text-muted small grid-numero">${escapar(n.alternative_id)}</span></label></div>`
            : `<div class="font-weight-bold small text-muted mt-1"><i class="fas fa-folder-open mr-1"></i>${escapar(n.texto)}</div>${ramo(n.id)}`}</li>`;
    }).join("")}</ul>`;
    return ramo("");
}

/** Abre as categorias do grupo ou subgrupo. tipo: grupo | subgrupo. */
export async function abrirCategoriasXkey(tipo, codigo, descricao = "") {
    const $m = janela("MaestriaTech Marketplace", escapar(`${NOME[tipo]} ${codigo}${descricao ? ` · ${descricao}` : ""}`), "modal-lg");
    let d;
    let alterado = false;
    const arvores = new Map();
    const r = await api_requisicao("GET", `/integracao/plug4market/categorias/${tipo}/${encodeURIComponent(codigo)}`);
    if (!r.ok) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${(r.dados && r.dados.message) || "Não foi possível carregar as categorias da MaestriaTech Marketplace."}</div>`);
        return;
    }
    d = r.dados;
    const avisoAlterar = AVISO_ALTERAR("alterar as categorias da MaestriaTech Marketplace");
    const desenharArvore = (e) => {
        const $e = $m.find(`.xm-empresa[data-empresa="${e.empresa_id}"]`);
        const nos = arvores.get(e.empresa_id) || [];
        const escolhidas = (e.categorias || []).map((c) => c.alternative_id);
        const faltando = (e.categorias || []).filter((c) => !nos.some((n) => n.alternative_id === c.alternative_id));
        $e.find(".xm-arvore").html(nos.length
            ? arvoreHtml(nos, escolhidas, e.empresa_id)
            : '<p class="ajuda mb-0">As categorias da loja ainda não foram lidas nesta empresa: use "Atualizar categorias da loja".</p>');
        $e.find(".xm-faltando").html(faltando.length ? `<div class="alert alert-warning small py-2 mb-2">Escolhida(s) e não encontrada(s) na lista da loja: ${faltando.map((c) => escapar(c.descricao || c.alternative_id)).join(", ")}. Atualize as categorias; se continuar, ela não existe mais e sai ao salvar.</div>` : "");
    };
    const desenhar = () => {
        const empresas = d.empresas || [];
        $m.find(".modal-body").html(`
            <div class="form-group">
                <label for="xm_principal">Categoria principal no marketplace</label>
                <input type="text" class="form-control grid-numero" id="xm_principal" maxlength="50" value="${escapar(d.principal || "")}" placeholder="Ex.: MLB1234" autocomplete="off">
                <p class="ajuda mb-0">Código da categoria do marketplace (ex.: do Mercado Livre), igual para todas as empresas.</p>
            </div>
            ${empresas.length ? empresas.map((e) => `<div class="card mb-3 xm-empresa" data-empresa="${e.empresa_id}"><div class="card-body p-3">
                ${cabecalhoEmpresa(e)}
                <div class="d-flex flex-wrap mb-2" style="gap:.5rem">
                    <input type="search" class="form-control form-control-sm xm-busca" style="max-width:260px" placeholder="Buscar categoria" aria-label="Buscar categoria">
                    <button type="button" class="btn btn-outline-secondary btn-sm xm-atualizar" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(avisoAlterar)}"`}><i class="fas fa-sync-alt mr-1"></i>Atualizar categorias da loja</button>
                </div>
                <div class="xm-faltando"></div>
                <div class="xm-arvore border rounded p-2"><span class="spinner-border spinner-border-sm"></span></div>
            </div></div>`).join("") : SEM_EMPRESA}
            <p class="ajuda mb-0">Os produtos ${tipo === "grupo" ? "do grupo" : "do subgrupo"} vão para a loja nas categorias marcadas. Só o último nível da árvore pode ser escolhido.</p>`);
        empresas.forEach(async (e) => {
            if (!arvores.has(e.empresa_id)) {
                const a = await api_requisicao("GET", `/integracao/plug4market/empresa/${e.empresa_id}/categorias-loja`);
                arvores.set(e.empresa_id, a.ok ? (a.dados.categorias || []) : []);
            }
            desenharArvore(e);
        });
    };
    desenhar();
    $m.find(".modal-footer").append(`<button type="button" class="btn btn-primary xm-salvar" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(avisoAlterar)}"`}><i class="fas fa-save mr-1"></i>Salvar</button>`);
    avisarAoFechar($m, () => alterado);

    $m.on("change input", "#xm_principal, .xm-categoria", () => { alterado = true; });
    $m.on("input", ".xm-busca", function () {
        const termo = $(this).val().trim().toLowerCase();
        const $arv = $(this).closest(".xm-empresa").find(".xm-arvore");
        $arv.find(".xm-no").each(function () { $(this).toggle(!termo || $(this).text().toLowerCase().includes(termo)); });
    });
    $m.on("click", ".xm-atualizar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const $e = $(this).closest(".xm-empresa");
        const e = d.empresas.find((x) => x.empresa_id === Number($e.data("empresa")));
        // Guarda as marcações ainda não salvas
        e.categorias = $e.find(".xm-categoria:checked").map(function () { return { alternative_id: $(this).val() }; }).get().concat((e.categorias || []).filter((c) => !$e.find(`.xm-categoria[value="${CSS.escape(c.alternative_id)}"]`).length));
        const $b = $(this).prop("disabled", true);
        const a = await api_requisicao("GET", `/integracao/plug4market/empresa/${e.empresa_id}/categorias-loja?atualizar=1`);
        $b.prop("disabled", false);
        if (!a.ok) return avisarErroApi(a, "Não foi possível atualizar as categorias");
        arvores.set(e.empresa_id, a.dados.categorias || []);
        desenharArvore(e);
        toastr.success(a.dados.message || "Categorias atualizadas.");
    });
    $m.on("click", ".xm-salvar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const principal = $m.find("#xm_principal").val().trim();
        if (principal && !/^[0-9A-Za-z_.-]+$/.test(principal)) {
            Swal.fire({ icon: "warning", title: "Revise a categoria principal", text: "Use o código da categoria no marketplace (letras, números, ponto, - e _)." });
            $m.find("#xm_principal").trigger("focus");
            return;
        }
        const empresas = $m.find(".xm-empresa").map(function () {
            const id = Number($(this).data("empresa"));
            const carregada = (arvores.get(id) || []).length > 0;
            // Sem a árvore carregada, mantém as categorias gravadas
            const categorias = carregada ? $(this).find(".xm-categoria:checked").map(function () { return $(this).val(); }).get()
                : ((d.empresas.find((e) => e.empresa_id === id) || {}).categorias || []).map((c) => c.alternative_id);
            return { empresa_id: id, categorias };
        }).get();
        const $b = $(this).prop("disabled", true);
        const g = await api_requisicao("PUT", `/integracao/plug4market/categorias/${tipo}/${encodeURIComponent(codigo)}`, { principal, empresas });
        $b.prop("disabled", false);
        if (!g.ok) return avisarGravacao(g, "Não foi possível gravar as categorias");
        toastr.success(g.dados.message || "Categorias gravadas.");
        d = { ...d, ...g.dados };
        alterado = false;
        desenhar();
    });
}

// ============================================================================================ características

let carregandoXlsx = null;
function bibliotecaXlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (!carregandoXlsx) {
        carregandoXlsx = new Promise((ok, falha) => {
            const s = document.createElement("script");
            s.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
            s.onload = () => ok(window.XLSX);
            s.onerror = () => { carregandoXlsx = null; falha(new Error("Não foi possível carregar o leitor de planilhas.")); };
            document.head.appendChild(s);
        });
    }
    return carregandoXlsx;
}

/** Lê a planilha (colunas id e value, como a exportação de atributos da MaestriaTech Marketplace). Devolve [{ id, valor }]. */
async function lerPlanilha(arquivo) {
    const XLSX = await bibliotecaXlsx();
    const livro = XLSX.read(await arquivo.arrayBuffer(), { type: "array" });
    const linhas = XLSX.utils.sheet_to_json(livro.Sheets[livro.SheetNames[0]], { defval: "" });
    return linhas.map((l) => {
        const chave = (nomes) => { const k = Object.keys(l).find((x) => nomes.includes(String(x).trim().toLowerCase())); return k ? String(l[k]).trim() : ""; };
        return { id: chave(["id", "código", "codigo"]), valor: chave(["value", "valor"]) };
    }).filter((x) => x.id && x.valor);
}

/** Abre a característica de grade. */
export async function abrirCaracteristicaXkey(codigo, descricao = "") {
    const $m = janela("MaestriaTech Marketplace", escapar(`Característica ${codigo}${descricao ? ` · ${descricao}` : ""}`), "modal-xl");
    let d;
    let alterado = false;
    const r = await api_requisicao("GET", `/integracao/plug4market/caracteristica/${encodeURIComponent(codigo)}`);
    if (!r.ok) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${(r.dados && r.dados.message) || "Não foi possível carregar a característica na MaestriaTech Marketplace."}</div>`);
        return;
    }
    d = r.dados;
    const avisoAlterar = AVISO_ALTERAR("alterar a característica na MaestriaTech Marketplace");
    const desenhar = () => {
        const empresas = d.empresas || [];
        const sugestao = (d.tipos_atributo || []).some((t) => t.valor === d.campo) ? d.campo : "COR";
        $m.find(".modal-body").html(`
            <div class="form-row">
                <div class="form-group col-12 col-md-5">
                    <label for="xm_campo">Campo da variação na loja</label>
                    <select class="form-control" id="xm_campo"><option value="">Não enviar como variação</option>${opcoes(d.campos || [], d.campo)}</select>
                    <p class="ajuda mb-0">Em que campo da variação o valor desta característica vai para a loja (cor, tamanho...).</p>
                </div>
            </div>
            ${!(d.itens || []).length ? '<div class="alert alert-info">Esta característica não tem valores cadastrados.</div>' : ""}
            ${empresas.length ? empresas.map((e) => {
                const codigos = new Map((e.codigos || []).map((c) => [c.item, c.codigo]));
                return `<div class="card mb-3 xm-empresa" data-empresa="${e.empresa_id}"><div class="card-body p-3">
                    ${cabecalhoEmpresa(e)}
                    <div class="d-flex flex-wrap align-items-end mb-2" style="gap:.5rem">
                        <div><label class="small mb-0" for="xm_tipo_${e.empresa_id}">Atributo da loja</label>
                            <select class="form-control form-control-sm xm-tipo-atributo" id="xm_tipo_${e.empresa_id}">${opcoes(d.tipos_atributo || [], sugestao)}</select></div>
                        <button type="button" class="btn btn-outline-secondary btn-sm xm-buscar-atributos" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(avisoAlterar)}"`}><i class="fas fa-cloud-download-alt mr-1"></i>Associar pela loja</button>
                        <label class="btn btn-outline-secondary btn-sm mb-0 xm-planilha-rotulo" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(avisoAlterar)}"`}><i class="fas fa-file-excel mr-1"></i>Associar por planilha
                            <input type="file" class="d-none xm-planilha" accept=".xlsx,.xls,.ods,.csv" ${d.pode_alterar ? "" : "disabled"}></label>
                    </div>
                    <div class="table-responsive"><table class="table table-sm grid-padrao mb-0">
                        <thead><tr><th>Valor no Maestria ERP</th><th style="width:45%">Código na loja</th></tr></thead>
                        <tbody>${(d.itens || []).map((i) => `<tr class="xm-item" data-item="${i.item}" data-valor="${escapar(String(i.valor || "").toLowerCase())}" data-reduzido="${escapar(String(i.valor_reduzido || "").toLowerCase())}">
                            <td><div class="grid-titulo">${escapar(i.valor)}</div>${i.valor_reduzido && i.valor_reduzido !== i.valor ? `<div class="grid-subtitulo">${escapar(i.valor_reduzido)}</div>` : ""}</td>
                            <td><input type="text" class="form-control form-control-sm grid-numero xm-codigo" maxlength="50" value="${escapar(codigos.get(i.item) || "")}" aria-label="Código de ${escapar(i.valor)} na loja"></td></tr>`).join("")}</tbody>
                    </table></div>
                </div></div>`;
            }).join("") : SEM_EMPRESA}
            <p class="ajuda mb-0">"Associar pela loja" e "Associar por planilha" (colunas <b>id</b> e <b>value</b>) preenchem o código dos valores com o mesmo texto, sem diferenciar maiúsculas de minúsculas; os demais ficam como estão. Código em branco tira o vínculo ao salvar.</p>`);
    };
    desenhar();
    $m.find(".modal-footer").append(`<button type="button" class="btn btn-primary xm-salvar" ${d.pode_alterar ? "" : `data-sem-permissao="${escapar(avisoAlterar)}"`}><i class="fas fa-save mr-1"></i>Salvar</button>`);
    avisarAoFechar($m, () => alterado);

    /** Preenche os códigos pelos atributos [{ id, valor }] da loja, comparando o valor sem diferenciar maiúsculas. */
    const associar = ($e, atributos, origem) => {
        const mapa = new Map();
        atributos.forEach((a) => { const k = String(a.valor || "").trim().toLowerCase(); if (k && !mapa.has(k)) mapa.set(k, String(a.id)); });
        let n = 0;
        $e.find(".xm-item").each(function () {
            const id = mapa.get(String($(this).data("valor"))) || mapa.get(String($(this).data("reduzido")));
            if (id) { $(this).find(".xm-codigo").val(id); n += 1; }
        });
        if (n) alterado = true;
        const sem = $e.find(".xm-item").length - n;
        Swal.fire({ icon: n ? "success" : "info", title: n ? `${n} valor(es) associado(s)` : "Nenhum valor associado", text: `${atributos.length} atributo(s) lido(s) ${origem}.${sem > 0 ? ` ${sem} valor(es) do Maestria ERP sem o mesmo texto ficaram como estavam.` : ""} Confira e salve.` });
    };
    $m.on("change input", "#xm_campo, .xm-codigo", () => { alterado = true; });
    $m.on("click", ".xm-buscar-atributos", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const $e = $(this).closest(".xm-empresa");
        const $b = $(this).prop("disabled", true);
        const a = await api_requisicao("GET", `/integracao/plug4market/empresa/${$e.data("empresa")}/atributos?tipo=${encodeURIComponent($e.find(".xm-tipo-atributo").val())}`);
        $b.prop("disabled", false);
        if (!a.ok) return avisarErroApi(a, "Não foi possível buscar os atributos");
        associar($e, a.dados.atributos || [], "da loja");
    });
    $m.on("click", ".xm-planilha-rotulo[data-sem-permissao]", (ev) => ev.preventDefault());
    $m.on("change", ".xm-planilha", async function () {
        const arquivo = this.files && this.files[0];
        $(this).val("");
        if (!arquivo) return;
        try {
            const atributos = await lerPlanilha(arquivo);
            if (!atributos.length) return Swal.fire({ icon: "warning", title: "Planilha sem dados", text: "A planilha precisa das colunas id e value (o código e o texto do atributo na loja)." });
            associar($(this).closest(".xm-empresa"), atributos, "da planilha");
        } catch (erro) {
            Swal.fire({ icon: "error", title: "Não foi possível ler a planilha", text: erro.message });
        }
    });
    $m.on("click", ".xm-salvar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const empresas = $m.find(".xm-empresa").map(function () {
            return { empresa_id: Number($(this).data("empresa")), codigos: $(this).find(".xm-item").map(function () { return { item: Number($(this).data("item")), codigo: $(this).find(".xm-codigo").val().trim() }; }).get().filter((c) => c.codigo) };
        }).get();
        const $b = $(this).prop("disabled", true);
        const g = await api_requisicao("PUT", `/integracao/plug4market/caracteristica/${encodeURIComponent(codigo)}`, { campo: $m.find("#xm_campo").val(), empresas });
        $b.prop("disabled", false);
        if (!g.ok) return avisarGravacao(g, "Não foi possível gravar a característica");
        toastr.success(g.dados.message || "Característica gravada.");
        d = { ...d, ...g.dados };
        alterado = false;
        desenhar();
    });
}
