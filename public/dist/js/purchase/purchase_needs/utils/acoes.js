import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, base, qtd, dataBr, janela, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { quantidadeComprar } from "./editados.js";

/*
 * "Mais ações" da linha e da prévia, e as ações em lote de Compras > Necessidade de compra sobre os produtos marcados
 * (quantidade "Comprar" da grid, na unidade de compra):
 *   Gerar solicitações de compra (343.02) · Criar cotação (029.02) · Gerar orçamentos por fornecedor (027.02, preços
 *   zerados) · Transferir de outro setor (060.02 + 053.02, transferência em aberto).
 * Antes de cada uma, a API lista as solicitações aguardando, cotações em aberto e pedidos a receber dos produtos: o
 * aviso não bloqueia, o usuário escolhe continuar. Sem a permissão o item aparece e o clique mostra o aviso
 * (data-aviso-<ação> da .tela); a API confere de novo.
 */

const registros = new Map();
let opcoesTela = { setores: [], setores_transferencia: [], padrao_setores: [] };

export function lembrar(o) {
    if (o && o.produto !== undefined) registros.set(String(o.produto), { ...(registros.get(String(o.produto)) || {}), ...o });
}
export const registro = (produto) => registros.get(String(produto));
let setoresDoFiltro = () => [];
/** Opções da tela (GET /necessidade_compra/opcoes) e quem lê os setores escolhidos no filtro (padrão das janelas). */
export function definirOpcoes(o, { setoresFiltro } = {}) {
    opcoesTela = o || opcoesTela;
    if (setoresFiltro) setoresDoFiltro = setoresFiltro;
}

export function itensMenu(o) {
    lembrar(o);
    return montarItens([
        ["Consultar", [
            ["previa", "fa-search-plus", "Por que comprar (prévia)"],
            ["ver-produto", "fa-box", "Ver o produto"],
            ["movimentacao", "fa-boxes", "Movimentação de estoque do produto"],
        ]],
        ["Comprar só este", [
            ["solicitacoes", "fa-clipboard-list", "Gerar solicitação de compra"],
            ["cotacao", "fa-balance-scale", "Criar cotação"],
            ["orcamentos", "fa-file-invoice-dollar", "Gerar orçamento de compra"],
            ["transferir", "fa-exchange-alt", "Transferir de outro setor"],
        ]],
    ], { atributo: "acao-necessidade", codigo: o.produto });
}

export function itensLote() {
    return montarItens([["Com os produtos marcados", [
        ["solicitacoes", "fa-clipboard-list", "Gerar solicitações de compra"],
        ["cotacao", "fa-balance-scale", "Criar cotação"],
        ["orcamentos", "fa-file-invoice-dollar", "Gerar orçamentos por fornecedor"],
        ["transferir", "fa-exchange-alt", "Transferir de outro setor"],
    ]]], { atributo: "acao-lote", codigo: "" });
}

/** Sem a permissão (data-aviso-<chave> da .tela): mostra o aviso e devolve true. */
export function negado(chave) {
    const aviso = avisoPermissao(chave);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return true;
}

/** Erro da API: 422 com a lista de problemas; os demais no padrão das telas. */
function avisar(r, titulo) {
    const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : null;
    if ((r.status === 422 || r.status === 409) && erros && erros.length) {
        return Swal.fire({ icon: "warning", title: titulo, html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
    }
    if (r.status === 422 && r.dados && Array.isArray(r.dados.problemas)) {
        return Swal.fire({ icon: "warning", title: titulo, html: `<ul class="text-left mb-0">${r.dados.problemas.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
    }
    return avisarErroApi(r, titulo);
}

/** Itens das ações: os marcados (já vistos na grid), com a quantidade que vale (editada ou sugerida). */
export function itensDe(produtos) {
    return produtos.map((p) => registro(p)).filter(Boolean).map((o) => ({ ...o, quantidade: quantidadeComprar(o) }));
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/**
 * Documentos em andamento dos produtos (aviso, sem bloquear). Devolve true para continuar.
 */
async function conferirAndamento(itens) {
    const r = await api_requisicao("POST", "/necessidade_compra/conferir", { produtos: itens.map((i) => i.produto) });
    if (!r.ok) { await avisar(r, "Não foi possível conferir os documentos em andamento"); return false; }
    const lista = (r.dados && r.dados.produtos) || [];
    if (!lista.length) return true;
    const link = (rota, c) => `<a href="${base()}/purchase/${rota}/view/${c}" target="_blank" rel="noopener">${c}</a>`;
    const linhas = lista.map((x) => `<li><b>${escapar(x.produto)} - ${escapar(x.descricao)}</b>: ${[
        x.solicitacoes.length ? `solicitação ${x.solicitacoes.slice(0, 5).map((c) => link("purchase_requests", c)).join(", ")} aguardando` : "",
        x.cotacoes.length ? `cotação ${x.cotacoes.slice(0, 5).map((c) => link("quotations", c)).join(", ")} em aberto` : "",
        x.pedidos.length ? `pedido ${x.pedidos.slice(0, 5).map((c) => link("purchase_orders", c)).join(", ")} a receber` : "",
    ].filter(Boolean).join("; ")}</li>`).join("");
    const c = await Swal.fire({
        icon: "warning", title: "Já tem compra em andamento",
        html: `<p class="text-left">${plural(lista.length, "produto marcado já tem", "produtos marcados já têm")} solicitação, cotação ou pedido em andamento:</p>
            <ul class="text-left small" style="max-height:40vh;overflow:auto">${linhas}</ul>
            <p class="text-left small text-muted mb-0">A conta já desconta o que a fórmula do estoque real considera. Confira para não comprar em dobro.</p>`,
        showCancelButton: true, confirmButtonText: "Continuar mesmo assim", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f", width: 640,
    });
    return c.isConfirmed;
}

function exigirItens(itens, { comQuantidade = true } = {}) {
    const validos = comQuantidade ? itens.filter((i) => i.quantidade > 0) : itens;
    if (!validos.length) {
        Swal.fire({ icon: "info", title: "Nada para comprar", text: comQuantidade ? "Os produtos marcados estão com a quantidade a comprar zerada. Digite a quantidade na coluna Comprar." : "Marque ao menos um produto." });
        return null;
    }
    return validos;
}

/** Empresas dos setores liberados (para a solicitação). */
const empresas = () => [...new Map(opcoesTela.setores.map((s) => [s.filial, { codigo: s.filial, nome: s.empresa || `Empresa ${s.filial}` }])).values()];
/** Setor que já vem escolhido nas janelas: o do filtro da tela quando há um só; senão, o primeiro padrão; senão, o primeiro da lista. */
const setorPadrao = (lista = opcoesTela.setores) => {
    const existe = (c) => (lista || []).some((s) => String(s.codigo) === String(c));
    const noFiltro = (setoresDoFiltro() || []).map(String);
    if (noFiltro.length === 1 && existe(noFiltro[0])) return noFiltro[0];
    const padrao = (opcoesTela.padrao_setores || []).map(String).find(existe);
    return padrao !== undefined ? padrao : lista && lista[0] ? String(lista[0].codigo) : "";
};
const opcoesSelect = (lista, atual, texto) => lista.map((x) => `<option value="${escapar(x.codigo)}"${String(x.codigo) === String(atual) ? " selected" : ""}>${escapar(texto(x))}</option>`).join("");
const campo = (id, rotulo, html, { obrigatorio = false, ajuda = "", classe = "col-12 col-md-6" } = {}) => `<div class="form-group ${classe}"><label for="${id}"${obrigatorio ? ' class="obrigatorio"' : ""}>${rotulo}</label>${html}${ajuda ? `<small class="ajuda">${ajuda}</small>` : ""}</div>`;

function tabelaItens(itens, { comFornecedor = false } = {}) {
    return `<div class="table-responsive" style="max-height:38vh"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Produto</th><th class="text-right">Comprar</th>${comFornecedor ? "<th>Fornecedor</th>" : ""}</tr></thead><tbody>
        ${itens.map((i) => `<tr><td><div class="grid-titulo">${escapar(i.descricao)}</div><div class="grid-subtitulo grid-numero">${escapar(i.produto)}</div></td>
            <td class="text-right text-nowrap"><span class="grid-numero">${qtd(i.quantidade, 4)}</span> ${escapar(i.unidade_compra)}</td>${comFornecedor ? `<td>${escapar(i.fornecedor_nome || "—")}</td>` : ""}</tr>`).join("")}
    </tbody></table></div>`;
}

/** Janela de ação com o botão principal no rodapé; `aoConfirmar($m)` devolve true para fechar. */
function janelaAcao(titulo, subtitulo, corpo, rotulo, aoConfirmar, tamanho = "modal-lg") {
    const $m = janela(titulo, subtitulo, tamanho);
    $m.find(".modal-body").html(corpo);
    const $botao = $(`<button type="button" class="btn btn-primary"><i class="fas fa-check mr-1"></i>${rotulo}</button>`);
    $m.find(".modal-footer").prepend($botao).find("[data-dismiss=modal]").text("Cancelar");
    $botao.on("click", async () => {
        $botao.prop("disabled", true);
        try { if (await aoConfirmar($m)) $m.modal("hide"); } finally { $botao.prop("disabled", false); }
    });
    return $m;
}

const amanha = (dias) => { const d = new Date(); d.setDate(d.getDate() + dias); return d.toLocaleDateString("sv-SE"); };

/* ---------------------------------------------------------------- solicitações */

export async function gerarSolicitacoes(todos) {
    if (negado("solicitacoes")) return false;
    const itens = exigirItens(todos);
    if (!itens || !(await conferirAndamento(itens))) return false;
    const lista = empresas();
    const filialPadrao = (opcoesTela.setores.find((s) => String(s.codigo) === String(setorPadrao())) || {}).filial || (lista[0] && lista[0].codigo);
    return new Promise((resolve) => {
        const corpo = `
            <div class="row">
                ${campo("nc_sol_filial", "Empresa", `<select id="nc_sol_filial" class="form-control">${opcoesSelect(lista, filialPadrao, (e) => `${e.codigo} - ${e.nome}`)}</select>`, { obrigatorio: true })}
                ${campo("nc_sol_data", "Data esperada", `<input type="date" id="nc_sol_data" class="form-control" min="${amanha(0)}">`, { ajuda: "Em branco, cada produto fica com o prazo de compra dele." })}
                <div class="col-12 d-none" id="nc_sol_urgencia" aria-live="polite">
                    <div class="text-danger small mb-1" id="nc_sol_urgentes"></div>
                    <div class="form-group"><label for="nc_sol_justificativa" class="obrigatorio text-danger">Justificativa da urgência</label>
                    <textarea id="nc_sol_justificativa" class="form-control" rows="2" maxlength="500" placeholder="Por que a compra não pode esperar o prazo normal"></textarea></div>
                </div>
                ${campo("nc_sol_obs", "Observação", `<textarea id="nc_sol_obs" class="form-control" rows="2" maxlength="1500" placeholder="Para que é a compra (opcional)"></textarea>`, { classe: "col-12", ajuda: "A origem (Necessidade de compra, data e seu nome) entra sozinha." })}
            </div>
            <p class="small text-muted mb-2">Uma solicitação aguardando por produto, na unidade base do produto (a quantidade abaixo é convertida).</p>
            ${tabelaItens(itens)}`;
        let feito = false;
        // Data antes do prazo de compra de algum produto = urgência: mostra quais e pede uma justificativa para eles
        let previsao = { filial: "", produtos: {} };
        let urgentes = [];
        const conferirUrgencia = async () => {
            const filial = String($("#nc_sol_filial").val() || "");
            if (previsao.filial !== filial) {
                const p = await api_requisicao("GET", `/solicitacoes_compra/previsao?filial=${encodeURIComponent(filial)}&produtos=${itens.map((i) => i.produto).join(",")}`);
                if (filial !== String($("#nc_sol_filial").val() || "")) return;
                previsao = { filial: p.ok ? filial : "", produtos: (p.ok && p.dados && p.dados.produtos) || {} };
            }
            const data = $("#nc_sol_data").val();
            urgentes = data ? itens.filter((i) => { const x = previsao.produtos[i.produto]; return x && x.data && data < x.data; }) : [];
            $("#nc_sol_data").toggleClass("text-danger border-danger", !!urgentes.length);
            $("#nc_sol_urgencia").toggleClass("d-none", !urgentes.length);
            $("#nc_sol_urgentes").html(urgentes.length ? `<b>Urgente</b> para ${plural(urgentes.length, "produto", "produtos")}: ${urgentes.slice(0, 5).map((i) => `${escapar(i.descricao || `produto ${i.produto}`)} (prazo normal ${dataBr(previsao.produtos[i.produto].data)})`).join("; ")}${urgentes.length > 5 ? ` e mais ${urgentes.length - 5}` : ""}.` : "");
        };
        const $m = janelaAcao("Gerar solicitações de compra", plural(itens.length, "produto", "produtos"), corpo, "Gerar solicitações", async () => {
            await conferirUrgencia();
            const justificativa = String($("#nc_sol_justificativa").val() || "").trim();
            $("#nc_sol_justificativa").toggleClass("is-invalid", !!urgentes.length && !justificativa);
            if (urgentes.length && !justificativa) {
                toastr["warning"]("Informe a justificativa da urgência.");
                $("#nc_sol_justificativa").trigger("focus");
                return false;
            }
            const r = await api_requisicao("POST", "/necessidade_compra/solicitacoes", {
                filial: $("#nc_sol_filial").val(), data_expec_receb: $("#nc_sol_data").val(), justificativa_urgencia: justificativa, observacao: $("#nc_sol_obs").val(),
                itens: itens.map((i) => ({ produto: i.produto, quantidade: i.quantidade })),
            });
            if (!r.ok) { await avisar(r, "Não foi possível gerar as solicitações"); return false; }
            toastr["success"](r.mensagem || "Solicitações geradas.", "Sucesso");
            feito = true;
            return true;
        });
        $m.on("change input", "#nc_sol_data, #nc_sol_filial", conferirUrgencia);
        $m.on("hidden.bs.modal", () => resolve(feito));
    });
}

/* ---------------------------------------------------------------- cotação */

async function fornecedoresSugeridos(itens) {
    const r = await api_requisicao("GET", `/necessidade_compra/sugestao_fornecedores?produtos=${itens.map((i) => i.produto).join(",")}`);
    return r.ok && r.dados ? r.dados.data || [] : [];
}

export async function criarCotacao(todos) {
    if (negado("cotacao")) return false;
    const itens = exigirItens(todos);
    if (!itens || !(await conferirAndamento(itens))) return false;
    const sugeridos = await fornecedoresSugeridos(itens);
    const prazo = `${amanha(3)}T17:00`;
    return new Promise((resolve) => {
        const linhaForn = (f, marcado) => `<div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input nc-cot-forn" id="nc_cf_${f.fornecedor}" value="${f.fornecedor}"${marcado ? " checked" : ""}>
            <label class="custom-control-label" for="nc_cf_${f.fornecedor}">${escapar(f.nome)} <span class="grid-subtitulo">${f.produtos ? `· atende ${plural(f.produtos, "produto", "produtos")}` : ""}${f.ult_compra ? ` · última compra ${dataBr(f.ult_compra)}` : ""}</span></label></div>`;
        const corpo = `
            <div class="row">
                ${campo("nc_cot_setor", "Setor que vai receber", `<select id="nc_cot_setor" class="form-control">${opcoesSelect(opcoesTela.setores, setorPadrao(), (s) => `${s.nome} (${s.empresa || `empresa ${s.filial}`})`)}</select>`, { obrigatorio: true, ajuda: "A empresa da cotação é a do setor." })}
                ${campo("nc_cot_prazo", "Prazo para os fornecedores responderem", `<input type="datetime-local" id="nc_cot_prazo" class="form-control" value="${prazo}">`, { obrigatorio: true })}
                ${campo("nc_cot_obs", "Observação interna", `<input type="text" id="nc_cot_obs" class="form-control" maxlength="150">`, { classe: "col-12", ajuda: "A origem (Necessidade de compra, data e seu nome) entra sozinha." })}
            </div>
            <h6 class="mt-1">Fornecedores</h6>
            <div id="nc_cot_fornecedores" class="mb-2">${sugeridos.length ? sugeridos.map((f, n) => linhaForn(f, n < 5)).join("") : '<p class="text-muted small mb-1">Os produtos não têm fornecedores no cadastro. Inclua ao menos um ou deixe para incluir na cotação.</p>'}</div>
            <button type="button" class="btn btn-sm btn-outline-secondary mb-3" id="nc_cot_mais"><i class="fas fa-plus mr-1"></i>Incluir outro fornecedor</button>
            ${tabelaItens(itens)}`;
        let feito = false;
        const $m = janelaAcao("Criar cotação", plural(itens.length, "produto", "produtos"), corpo, "Criar cotação", async () => {
            const setor = opcoesTela.setores.find((s) => String(s.codigo) === String($("#nc_cot_setor").val()));
            const r = await api_requisicao("POST", "/necessidade_compra/cotacao", {
                filial: setor ? setor.filial : 0, setor: setor ? setor.codigo : 0, prazo_resposta: $("#nc_cot_prazo").val(), observacoes: $("#nc_cot_obs").val(),
                fornecedores: $(".nc-cot-forn:checked").map((_, el) => Number(el.value)).get(),
                itens: itens.map((i) => ({ produto: i.produto, quantidade: i.quantidade })),
            });
            if (!r.ok) { await avisar(r, "Não foi possível criar a cotação"); return false; }
            feito = true;
            const codigo = r.dados && r.dados.codigo;
            Swal.fire({
                icon: "success", title: `Cotação ${escapar(codigo)} criada`, html: "A cotação está em aberto. Envie o link aos fornecedores pela tela da cotação.",
                showCancelButton: true, confirmButtonText: "Abrir a cotação", cancelButtonText: "Continuar aqui", confirmButtonColor: "#1e1d3f",
            }).then((x) => { if (x.isConfirmed) location.href = `${base()}/purchase/quotations/view/${encodeURIComponent(codigo)}`; });
            return true;
        });
        $m.on("click", "#nc_cot_mais", () => buscarFornecedor({
            titulo: "Incluir fornecedor na cotação",
            aoSelecionar: (f) => {
                if ($(`#nc_cf_${f.codigo}`).length) { $(`#nc_cf_${f.codigo}`).prop("checked", true); return; }
                $("#nc_cot_fornecedores").find("p.text-muted").remove();
                $("#nc_cot_fornecedores").append(linhaForn({ fornecedor: f.codigo, nome: textoFornecedor(f) }, true));
            },
        }));
        $m.on("hidden.bs.modal", () => resolve(feito));
    });
}

/* ---------------------------------------------------------------- orçamentos por fornecedor */

export async function gerarOrcamentos(todos) {
    if (negado("orcamentos")) return false;
    const itens = exigirItens(todos);
    if (!itens || !(await conferirAndamento(itens))) return false;
    const sugeridos = await fornecedoresSugeridos(itens);
    // Fornecedor de cada item: o da linha (último fornecedor); sem ele, o primeiro sugerido que atende o produto
    const escolha = new Map(itens.map((i) => [i.produto, i.fornecedor ? { codigo: i.fornecedor, nome: i.fornecedor_nome } : null]));
    const nomes = new Map(sugeridos.map((f) => [f.fornecedor, f.nome]));
    return new Promise((resolve) => {
        const desenhar = () => {
            const grupos = new Map();
            itens.forEach((i) => {
                const f = escolha.get(i.produto);
                const k = f ? String(f.codigo) : "0";
                if (!grupos.has(k)) grupos.set(k, { f, itens: [] });
                grupos.get(k).itens.push(i);
            });
            return [...grupos.values()].sort((a, b) => (a.f ? 1 : 0) - (b.f ? 1 : 0)).map((g) => `
                <div class="border rounded p-2 mb-2${g.f ? "" : " border-warning"}">
                    <div class="d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                        <b>${g.f ? escapar(`${g.f.codigo} - ${g.f.nome || nomes.get(Number(g.f.codigo)) || ""}`) : '<span class="text-warning"><i class="fas fa-exclamation-triangle mr-1"></i>Sem fornecedor: escolha um para cada produto</span>'}</b>
                        <span class="grid-subtitulo">${plural(g.itens.length, "produto", "produtos")}</span>
                    </div>
                    ${g.itens.map((i) => `<div class="d-flex flex-wrap justify-content-between align-items-center border-top mt-1 pt-1" style="gap:.5rem">
                        <span><span class="grid-numero">${escapar(i.produto)}</span> ${escapar(i.descricao)} · <b>${qtd(i.quantidade, 4)} ${escapar(i.unidade_compra)}</b></span>
                        <span class="d-flex" style="gap:.25rem">
                            <select class="form-control form-control-sm nc-orc-forn" data-produto="${escapar(i.produto)}" style="max-width:220px" aria-label="Fornecedor de ${escapar(i.descricao)}">
                                <option value="">Trocar fornecedor…</option>
                                ${sugeridos.filter((f) => f.codigos.includes(Number(i.produto))).map((f) => `<option value="${f.fornecedor}">${escapar(f.nome)}</option>`).join("")}
                            </select>
                            <button type="button" class="btn btn-sm btn-light border nc-orc-buscar" data-produto="${escapar(i.produto)}" title="Buscar outro fornecedor"><i class="fas fa-search"></i></button>
                        </span>
                    </div>`).join("")}
                </div>`).join("");
        };
        const corpo = `
            <div class="row">
                ${campo("nc_orc_setor", "Setor que vai receber", `<select id="nc_orc_setor" class="form-control">${opcoesSelect(opcoesTela.setores, setorPadrao(), (s) => `${s.nome} (${s.empresa || `empresa ${s.filial}`})`)}</select>`, { obrigatorio: true, ajuda: "A empresa dos orçamentos é a do setor." })}
                <div class="col-12 col-md-6"><div class="alert alert-info small mb-3">Um orçamento em aberto por fornecedor, com os <b>preços zerados</b> para o comprador negociar. Depois, siga a aprovação normal em Orçamentos de compra.</div></div>
                <div class="col-12"><div class="custom-control custom-checkbox mb-3">
                    <input type="checkbox" class="custom-control-input" id="nc_orc_vincular" checked>
                    <label class="custom-control-label" for="nc_orc_vincular">Vincular as solicitações de compra aguardando destes produtos aos orçamentos</label>
                    <small class="ajuda d-block">As solicitações da mesma empresa que não estão em cotação passam a <b>Em compra</b> e o solicitante é avisado.</small>
                </div></div>
            </div>
            <div id="nc_orc_grupos">${desenhar()}</div>`;
        let feito = false;
        const $m = janelaAcao("Gerar orçamentos de compra por fornecedor", plural(itens.length, "produto", "produtos"), corpo, "Gerar orçamentos", async () => {
            const sem = itens.filter((i) => !escolha.get(i.produto));
            if (sem.length) { Swal.fire({ icon: "warning", title: "Escolha o fornecedor", text: `${plural(sem.length, "produto está", "produtos estão")} sem fornecedor.` }); return false; }
            const setor = opcoesTela.setores.find((s) => String(s.codigo) === String($("#nc_orc_setor").val()));
            const porForn = new Map();
            itens.forEach((i) => {
                const k = Number(escolha.get(i.produto).codigo);
                if (!porForn.has(k)) porForn.set(k, []);
                porForn.get(k).push({ produto: i.produto, quantidade: i.quantidade });
            });
            const r = await api_requisicao("POST", "/necessidade_compra/orcamentos", {
                filial: setor ? setor.filial : 0, setor: setor ? setor.codigo : 0,
                vincular_solicitacoes: $("#nc_orc_vincular").is(":checked"),
                grupos: [...porForn.entries()].map(([fornecedor, lista]) => ({ fornecedor, itens: lista })),
            });
            if (!r.ok) { await avisar(r, "Não foi possível gerar os orçamentos"); return false; }
            feito = true;
            const gerados = (r.dados && r.dados.orcamentos) || [];
            Swal.fire({
                icon: "success", title: plural(gerados.length, "orçamento gerado", "orçamentos gerados"),
                html: `<ul class="text-left mb-0">${gerados.map((g) => `<li><a href="${base()}/purchase/purchase_quotes/view/${g.codigo}">Orçamento ${g.codigo}</a> · ${escapar(g.nome)} (${plural(g.itens, "produto", "produtos")})${g.solicitacoes && g.solicitacoes.length ? ` · ${plural(g.solicitacoes.length, "solicitação vinculada", "solicitações vinculadas")}` : ""}</li>`).join("")}</ul>`,
                confirmButtonText: "Entendi", confirmButtonColor: "#1e1d3f",
            });
            return true;
        }, "modal-xl");
        const trocar = (produto, f) => { escolha.set(Number(produto), f); $("#nc_orc_grupos").html(desenhar()); };
        $m.on("change", ".nc-orc-forn", function () {
            const v = Number($(this).val());
            if (v) trocar($(this).data("produto"), { codigo: v, nome: nomes.get(v) || "" });
        });
        $m.on("click", ".nc-orc-buscar", function () {
            const produto = $(this).data("produto");
            buscarFornecedor({ titulo: "Fornecedor do orçamento", aoSelecionar: (f) => { nomes.set(Number(f.codigo), textoFornecedor(f).replace(/^\d+ - /, "")); trocar(produto, { codigo: f.codigo, nome: nomes.get(Number(f.codigo)) }); } });
        });
        $m.on("hidden.bs.modal", () => resolve(feito));
    });
}

/* ---------------------------------------------------------------- transferência entre setores */

export async function transferir(todos, filtrosConta) {
    if (negado("transferir")) return false;
    const itens = exigirItens(todos, { comQuantidade: false });
    if (!itens) return false;
    const setores = opcoesTela.setores_transferencia || [];
    const destinoPadrao = setorPadrao(setores);
    const origemPadrao = (setores.find((s) => String(s.codigo) !== String(destinoPadrao)) || {}).codigo;
    const textoSetor = (s) => `${s.nome} (${s.empresa || `empresa ${s.filial}`})`;
    return new Promise((resolve) => {
        const corpo = `
            <div class="row">
                ${campo("nc_tr_origem", "De (setor com sobra)", `<select id="nc_tr_origem" class="form-control">${opcoesSelect(setores, origemPadrao, textoSetor)}</select>`, { obrigatorio: true, classe: "col-12 col-md-4" })}
                ${campo("nc_tr_destino", "Para (setor com falta)", `<select id="nc_tr_destino" class="form-control">${opcoesSelect(setores, destinoPadrao, textoSetor)}</select>`, { obrigatorio: true, classe: "col-12 col-md-4" })}
                ${campo("nc_tr_op", "Ordem de produção", `<input type="number" id="nc_tr_op" class="form-control" min="1" placeholder="Código da OP">`, { classe: "col-12 col-md-4", ajuda: "Obrigatória para quem não tem a permissão 053.12, como na tela de Transferências." })}
            </div>
            <p class="small text-muted mb-2">A proposta é o menor valor entre a falta no destino e a sobra na origem (disponível acima do estoque alvo da própria origem), na unidade base. A transferência fica <b>em aberto</b>: efetue-a em Transferências entre setores (lotes, 053.06 e 053.11).</p>
            <div id="nc_tr_proposta"><div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Calculando…</div></div>`;
        let proposta = [];
        let feito = false;
        const $m = janelaAcao("Transferir de outro setor", plural(itens.length, "produto", "produtos"), corpo, "Gravar transferência em aberto", async () => {
            const lista = proposta.map((p) => ({ produto: p.produto, quantidade: Number($(`.nc-tr-qtd[data-produto="${p.produto}"]`).val()) || 0 })).filter((p) => p.quantidade > 0);
            if (!lista.length) { Swal.fire({ icon: "info", title: "Nada para transferir", text: "Nenhum produto tem sobra na origem. Escolha outro setor de origem ou digite a quantidade." }); return false; }
            const r = await api_requisicao("POST", "/necessidade_compra/transferencia", { origem: $("#nc_tr_origem").val(), destino: $("#nc_tr_destino").val(), producao: $("#nc_tr_op").val(), itens: lista });
            if (!r.ok) { await avisar(r, "Não foi possível gravar a transferência"); return false; }
            feito = true;
            const avisos = (r.dados && r.dados.avisos) || [];
            Swal.fire({
                icon: "success", title: `Transferência ${escapar(r.dados.codigo)} gravada em aberto`,
                html: `${avisos.length ? `<ul class="text-left small">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` : ""}Efetue-a na tela de Transferências entre setores.`,
                showCancelButton: true, confirmButtonText: "Abrir a transferência", cancelButtonText: "Continuar aqui", confirmButtonColor: "#1e1d3f",
            }).then((x) => { if (x.isConfirmed) location.href = `${base()}/purchase/stock_transfers/view/${encodeURIComponent(r.dados.codigo)}`; });
            return true;
        }, "modal-xl");
        const calcular = async () => {
            $("#nc_tr_proposta").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Calculando…</div>');
            const params = new URLSearchParams({ ...filtrosConta, origem: $("#nc_tr_origem").val(), destino: $("#nc_tr_destino").val(), produtos: itens.map((i) => i.produto).join(",") });
            const r = await api_requisicao("GET", `/necessidade_compra/transferencia/proposta?${params}`);
            if (!r.ok) {
                proposta = [];
                $("#nc_tr_proposta").html(`<div class="alert alert-warning mb-0">${escapar(((r.dados && r.dados.erros) || [r.mensagem || "Não foi possível calcular."]).join(" "))}</div>`);
                return;
            }
            proposta = r.dados.itens || [];
            $("#nc_tr_proposta").html(`<div class="table-responsive" style="max-height:40vh"><table class="table table-sm grid-padrao mb-0"><thead><tr>
                <th>Produto</th><th class="text-right">Falta no destino</th><th class="text-right">Sobra na origem</th><th class="text-right" style="width:160px">Transferir</th></tr></thead><tbody>
                ${proposta.map((p) => `<tr><td><div class="grid-titulo">${escapar(p.descricao)}</div><div class="grid-subtitulo"><span class="grid-numero">${escapar(p.produto)}</span>${p.controla_lote === "S" ? " · controla lote" : ""}</div></td>
                    <td class="text-right grid-numero">${qtd(p.falta_destino, 4)}</td>
                    <td class="text-right"><span class="grid-numero">${qtd(p.sobra_origem, 4)}</span><div class="grid-subtitulo">estoque ${qtd(p.estoque_origem, 4)} · alvo ${qtd(p.alvo_origem, 4)}</div></td>
                    <td class="text-right"><div class="input-group input-group-sm"><input type="number" min="0" step="any" class="form-control text-right nc-tr-qtd" data-produto="${escapar(p.produto)}" value="${p.quantidade}">
                        <div class="input-group-append"><span class="input-group-text">${escapar(p.unidade)}</span></div></div></td></tr>`).join("")}
                </tbody></table></div>
                <p class="small mt-2 mb-0">${r.dados.com_sobra ? `${plural(r.dados.com_sobra, "produto tem", "produtos têm")} sobra na origem.` : "Nenhum produto tem sobra na origem com a conta atual."}</p>`);
        };
        $m.on("change", "#nc_tr_origem, #nc_tr_destino", calcular);
        $m.on("hidden.bs.modal", () => resolve(feito));
        calcular();
    });
}

/* ---------------------------------------------------------------- Mais ações de um produto */

export function abrirMovimentacao(o) {
    try {
        sessionStorage.setItem("estoque_movimentacao_filtros", JSON.stringify({ produto: String(o.produto), produto_texto: `${o.produto} - ${o.descricao}`, visao: "movimentos" }));
    } catch (e) { /* abre sem o filtro */ }
    location.href = `${base()}/purchase/stock_movement`;
}
