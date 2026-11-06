import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { janela } from "../../../helpers/acoes_registro.js";
import { SITUACOES, escapar } from "../utils/listagem.js";
import { itensMenu, ligarAcoesCotacao, gerarOrcamentos, avisar } from "../utils/acoes.js";
import { desenharMapa, resumoMapa } from "./mapa.js";
import { abrirGradeRespostas } from "./respostas.js";
import { htmlLink, ligarLinks } from "./link.js";

/*
 * Compras > Cotações: formulário único (create/edit/view) da cotação de compra. Criar/editar: dados, produtos (manuais
 * ou das solicitações de compra pendentes) e fornecedores (com a sugestão de quem já vendeu os produtos). Visualizar:
 * fornecedores em cartões com a situação da resposta e "Digitar preços", mapa comparativo com a escolha do fornecedor
 * de cada item, "Marcar menores preços", "Gerar orçamentos", Mais ações e o histórico. API: /cotacoes_compra.
 */

const urlBase = () => window.base_url || "";
let modo = "create";
let alterado = false;
let cotacao = null;           // GET /cotacoes_compra/:id (view/edit)
let itens = [];               // [{ produto, nome, unidade, quantidade, data_previsao, solicitacao, solicitante_nome }]
let fornecedores = [];        // [{ fornecedor, nome, cidade, uf, email, celular, telefone, ... }]
let regras = { decimais_quantidade: 3, decimais_unitario: 4 };
let setores = [];

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const dataHoraBr = (d) => (dataBr(d) ? `${dataBr(d)} ${String(d).slice(11, 16)}`.trim() : "");
const qtdTexto = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: regras.decimais_quantidade });
const moeda = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const digitos = (t) => String(t || "").replace(/\D/g, "");

function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    return parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}

// ---------- Campos de busca ----------

function campoBusca(id, { valor, texto }) {
    $(`#${id}_id`).val(valor ?? "");
    $(`#${id}-texto`).text(texto || "").removeClass("is-invalid");
}

function configCampo(id, formatar) {
    return {
        aoSelecionar: (r) => { campoBusca(id, formatar(r)); alterado = true; },
        aoLimpar: () => { campoBusca(id, { valor: "", texto: "" }); alterado = true; },
        temValor: () => !!$(`#${id}_id`).val(),
    };
}

const BUSCAS = {
    comprador: () => abrirBusca({
        titulo: "Comprador", endpoint: "/colaborador/", params: { ativo: "S" }, placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.apelido && r.apelido !== r.nome ? r.apelido : "", detalhes: [{ icone: "fa-envelope", texto: r.email }] }),
        ...configCampo("comprador", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.nome}` })),
    }),
    centro_custo: () => abrirBusca({
        titulo: "Centro de custo", endpoint: "/centro_custo/", params: { ativo: "S" }, placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }),
        ...configCampo("centro_custo", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.nome}` })),
    }),
};

// ---------- Listas ----------

async function lista(endpoint, params) {
    const resposta = await api_get(endpoint, { limit: -1, offset: 0, ...params }).catch(() => null);
    return resposta && Array.isArray(resposta.data) ? resposta.data : [];
}

async function carregarListas() {
    const [empresas, listaSetores] = await Promise.all([lista("/empresa/", { situacao: "A", limit: 100 }), lista("/setor/", {})]);
    $("#filial").append(empresas.map((e) => $("<option>").val(e.codigo).text(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)));
    setores = listaSetores;
    preencherSetores();
}

/** Setores ativos da empresa escolhida (todos, se a empresa não tiver setor próprio). */
function preencherSetores(selecionado) {
    const atual = selecionado ?? $("#setor").val();
    const filial = String($("#filial").val() || "");
    const ativos = setores.filter((s) => s.ativo !== "N" || String(s.codigo) === String(atual));
    const daEmpresa = ativos.filter((s) => !filial || String((s.filial && s.filial.codigo) || "") === filial);
    const opcoes = daEmpresa.length ? daEmpresa : ativos;
    $("#setor").html('<option value="">Selecione</option>').append(opcoes.map((s) => $("<option>").val(s.codigo).text(`${s.codigo} - ${s.nome}`)));
    if (atual && !$("#setor option").filter((_, o) => o.value === String(atual)).length) $("#setor").append($("<option>").val(atual).text(`Setor ${atual}`));
    $("#setor").val(atual || "");
}

// ---------- Produtos ----------

function desenharItens() {
    const leitura = modo === "view";
    $("#itens_vazio").toggleClass("d-none", itens.length > 0);
    $("#resumo_itens").text(itens.length ? `· ${itens.length} ${itens.length === 1 ? "produto" : "produtos"}` : "");
    if (leitura) {
        $("#lista_itens").html(itens.length ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-0">
            <thead><tr><th>Produto</th><th class="text-right">Quantidade</th><th class="d-none d-md-table-cell">Para</th><th class="d-none d-md-table-cell">Solicitação</th></tr></thead>
            <tbody>${itens.map((i) => `<tr>
                <td><div class="grid-titulo" style="font-size:inherit">${escapar(i.nome)}</div><div class="grid-subtitulo">${i.produto}${i.num_original ? ` · ref. ${escapar(i.num_original)}` : ""}${i.solicitacao ? `<span class="d-md-none"> · solicitação ${i.solicitacao}</span>` : ""}</div></td>
                <td class="text-right text-nowrap">${qtdTexto(i.quantidade)} ${escapar(i.unidade)}</td>
                <td class="d-none d-md-table-cell">${dataBr(i.data_previsao)}</td>
                <td class="d-none d-md-table-cell">${i.solicitacao ? `${i.solicitacao}${i.solicitante_nome ? `<div class="grid-subtitulo">${escapar(i.solicitante_nome)}</div>` : ""}` : ""}</td></tr>`).join("")}</tbody></table></div>` : "");
        return;
    }
    $("#lista_itens").html(itens.map((i, n) => `
        <div class="item-cotacao" data-indice="${n}">
            <div class="row">
                <div class="col-12 col-lg-6">
                    <div class="form-group">
                        <label>Produto ${n + 1}${i.solicitacao ? ` <span class="badge badge-info" title="Solicitação de compra ${i.solicitacao}${i.solicitante_nome ? ` de ${escapar(i.solicitante_nome)}` : ""}">solicitação ${i.solicitacao}</span>` : ""}</label>
                        <div class="input-group">
                            <span class="form-control text-truncate" title="${escapar(`${i.produto} - ${i.nome}`)}">${escapar(`${i.produto} - ${i.nome}`)}</span>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-default item-remover" title="Remover ${escapar(i.nome)}"><i class="fas fa-trash-alt text-danger"></i></button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-6 col-lg-3">
                    <div class="form-group">
                        <label for="item_quantidade_${n}" class="obrigatorio">Quantidade (${escapar(i.unidade)})</label>
                        <input type="text" id="item_quantidade_${n}" class="form-control text-right item-quantidade" inputmode="decimal" value="${qtdTexto(i.quantidade)}">
                    </div>
                </div>
                <div class="col-6 col-lg-3">
                    <div class="form-group">
                        <label for="item_previsao_${n}">Para quando</label>
                        <input type="date" id="item_previsao_${n}" class="form-control item-previsao" value="${escapar(i.data_previsao || "")}">
                    </div>
                </div>
            </div>
        </div>`).join(""));
}

function buscarProduto() {
    abrirBusca({
        titulo: "Adicionar produto",
        endpoint: "/produto/cadastro",
        params: { ativo: "S" },
        placeholder: "Nome, referência, código de barras ou código (177* = código exato)",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (p) => ({
            titulo: `${p.codigo} - ${String(p.descricao || "").trim()}`,
            subtitulo: [p.grupo_nome, p.marca_nome].filter(Boolean).join(" · "),
            detalhes: [
                { icone: "fa-barcode", texto: p.num_fabricante },
                { icone: "fa-tag", texto: p.num_original ? `Ref. ${p.num_original}` : "" },
                { icone: "fa-boxes", texto: p.estoque !== null && p.estoque !== undefined ? `Estoque ${qtdTexto(p.estoque)}${p.unidade ? " " + p.unidade : ""}` : "" },
                { icone: "fa-check", texto: itens.some((i) => String(i.produto) === String(p.codigo)) ? "Já está na cotação" : "" },
            ],
            selo: p.grade ? { texto: "Com grade", cor: "secondary" } : null,
        }),
        aoSelecionar: (p) => {
            if (Number(p.grade) > 0) {
                Swal.fire({ icon: "info", title: "Produto com grade", text: "Produtos com grade (tamanho, cor...) ainda são cotados pelo SAX desktop.", confirmButtonColor: "#758da6" });
                return;
            }
            const existente = itens.findIndex((i) => String(i.produto) === String(p.codigo));
            if (existente >= 0) {
                Swal.fire({ icon: "info", title: "Produto já incluído", text: `Este produto já está na linha ${existente + 1}: ajuste a quantidade nela.`, confirmButtonColor: "#758da6" });
                return;
            }
            itens.push({ produto: Number(p.codigo), nome: String(p.descricao || "").trim(), unidade: p.unidade || "UND", quantidade: 1, data_previsao: "", solicitacao: 0, num_original: p.num_original || "" });
            alterado = true;
            desenharItens();
            $(`#item_quantidade_${itens.length - 1}`).trigger("focus").trigger("select");
        },
    });
}

/** Solicitações de compra aguardando da empresa: o usuário marca e elas viram itens ligados à solicitação (como o desktop). */
async function trazerSolicitacoes() {
    const filial = $("#filial").val();
    if (!filial) {
        Swal.fire({ icon: "info", title: "Escolha a empresa", text: "As solicitações pendentes são as da empresa da cotação.", confirmButtonColor: "#758da6" });
        return;
    }
    const $m = janela("Solicitações de compra pendentes", `Aguardando atendimento na empresa ${escapar($("#filial option:selected").text())}`);
    const r = await api_requisicao("GET", `/cotacoes_compra/solicitacoes?filial=${encodeURIComponent(filial)}&cotacao=${cotacao ? cotacao.codigo : 0}`);
    if (!r.ok) { $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${escapar(r.mensagem || "Não foi possível consultar as solicitações.")}</div>`); return; }
    const jaLigadas = new Set(itens.map((i) => Number(i.solicitacao)).filter(Boolean));
    const disponiveis = r.dados.data.filter((s) => !jaLigadas.has(Number(s.codigo)));
    if (!disponiveis.length) { $m.find(".modal-body").html('<p class="text-muted mb-0">Nenhuma solicitação de compra aguardando nesta empresa.</p>'); return; }
    $m.find(".modal-body").html(`
        <div class="custom-control custom-checkbox mb-2"><input type="checkbox" class="custom-control-input" id="sol_todas" checked><label class="custom-control-label" for="sol_todas">Marcar todas (${disponiveis.length})</label></div>
        ${disponiveis.map((s) => `<label class="border rounded p-2 mb-2 d-flex" style="gap:.6rem;cursor:pointer">
            <input type="checkbox" class="sol-item mt-1" value="${s.codigo}" checked>
            <span class="flex-grow-1"><span class="grid-titulo" style="font-size:inherit">${escapar(`${s.produto} - ${s.descricao}`)}</span>
                <span class="d-block grid-subtitulo">${qtdTexto(s.quantidade)} ${escapar(s.unidade || "")} · solicitação ${s.codigo} de ${dataBr(s.data)}${s.solicitante_nome ? ` · ${escapar(s.solicitante_nome)}` : ""}${s.data_expec_receb ? ` · para ${dataBr(s.data_expec_receb)}` : ""}</span>
                ${textoValido(s.observacao) ? `<span class="d-block small text-muted">${escapar(s.observacao)}</span>` : ""}</span></label>`).join("")}`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="sol_adicionar"><i class="fas fa-plus mr-1"></i>Adicionar marcadas</button>');
    $m.on("change", "#sol_todas", function () { $m.find(".sol-item").prop("checked", this.checked); });
    $m.on("click", "#sol_adicionar", () => {
        const marcadas = new Set($m.find(".sol-item:checked").map((_, e) => Number(e.value)).get());
        const avisos = [];
        let incluidas = 0;
        for (const s of disponiveis.filter((x) => marcadas.has(Number(x.codigo)))) {
            const existente = itens.find((i) => Number(i.produto) === Number(s.produto));
            if (existente && existente.solicitacao) { avisos.push(`${s.produto} - ${s.descricao}: já está na cotação ligada à solicitação ${existente.solicitacao}; a solicitação ${s.codigo} ficou de fora.`); continue; }
            if (existente) {
                // Produto já incluído à mão: liga a solicitação e soma a quantidade
                existente.solicitacao = Number(s.codigo); existente.solicitante_nome = s.solicitante_nome; existente.quantidade = (Number(existente.quantidade) || 0) + Number(s.quantidade);
            } else {
                itens.push({ produto: Number(s.produto), nome: s.descricao, unidade: s.unidade || "UND", quantidade: Number(s.quantidade), data_previsao: s.data_expec_receb || "", solicitacao: Number(s.codigo), solicitante_nome: s.solicitante_nome });
            }
            incluidas++;
        }
        alterado = alterado || incluidas > 0;
        desenharItens();
        $m.modal("hide");
        if (avisos.length) Swal.fire({ icon: "info", title: `${incluidas} solicitação(ões) incluída(s)`, html: `<ul class="text-left mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>`, confirmButtonColor: "#758da6" });
        else if (incluidas) toastr["success"](`${incluidas} ${incluidas === 1 ? "solicitação incluída" : "solicitações incluídas"}.`);
    });
}

/**
 * "Criar cotação com as marcadas" de Compras > Solicitações de compra: a listagem grava { filial, codigos } no
 * sessionStorage (chave cotacao_compra_solicitacoes) e abre a cotação nova, que traz esses itens ligados às solicitações.
 */
async function receberSolicitacoes() {
    let pedido = null;
    try {
        pedido = JSON.parse(sessionStorage.getItem("cotacao_compra_solicitacoes") || "null");
        sessionStorage.removeItem("cotacao_compra_solicitacoes");
    } catch (e) { pedido = null; }
    if (!pedido || !Array.isArray(pedido.codigos) || !pedido.codigos.length || Date.now() - Number(pedido.em || 0) > 10 * 60000) return;
    if (pedido.filial) { $("#filial").val(pedido.filial); preencherSetores(); }
    const r = await api_requisicao("GET", `/cotacoes_compra/solicitacoes?filial=${encodeURIComponent($("#filial").val() || "")}&cotacao=0`);
    if (!r.ok) { Swal.fire({ icon: "warning", title: "Solicitações não incluídas", text: r.mensagem || "Use \"Trazer solicitações de compra pendentes\"." }); return; }
    const pedidas = new Set(pedido.codigos.map(Number));
    const achadas = r.dados.data.filter((s) => pedidas.has(Number(s.codigo)));
    for (const s of achadas) {
        if (itens.some((i) => Number(i.produto) === Number(s.produto))) continue;
        itens.push({ produto: Number(s.produto), nome: s.descricao, unidade: s.unidade || "UND", quantidade: Number(s.quantidade), data_previsao: s.data_expec_receb || "", solicitacao: Number(s.codigo), solicitante_nome: s.solicitante_nome });
    }
    alterado = achadas.length > 0;
    desenharItens();
    const faltaram = pedidas.size - achadas.length;
    if (faltaram) Swal.fire({ icon: "info", title: `${achadas.length} de ${pedidas.size} solicitações incluídas`, text: "As demais deixaram de estar aguardando ou já entraram em outra cotação.", confirmButtonColor: "#758da6" });
    else toastr["success"](`${achadas.length} ${achadas.length === 1 ? "solicitação incluída" : "solicitações incluídas"}. Agora escolha os fornecedores.`);
}

// ---------- Fornecedores ----------

const SELOS_RESPOSTA = { C: "success", D: "danger", N: "light border", E: "info", V: "info", R: "warning", X: "secondary" };

function cartaoFornecedor(f, n) {
    const leitura = modo === "view";
    const local = [f.cidade, f.uf].filter(Boolean).join("/");
    const cel = digitos(f.celular);
    const contatos = [
        textoValido(f.email) ? `<div><i class="fas fa-envelope fa-fw mr-1"></i>${escapar(f.email)}</div>` : '<div class="text-muted"><i class="fas fa-envelope fa-fw mr-1"></i>sem e-mail no cadastro</div>',
        cel.length >= 10 ? `<div><i class="fab fa-whatsapp fa-fw mr-1"></i>${escapar(f.celular)}</div>` : (digitos(f.telefone).length >= 10 ? `<div><i class="fas fa-phone fa-fw mr-1"></i>${escapar(f.telefone)}</div>` : ""),
    ].join("");
    const r = f.resposta || {};
    let selo = "";
    let detalhe = "";
    let acoes = "";
    if (leitura) {
        selo = f.orcamento
            ? `<a href="${urlBase()}/purchase/purchase_quotes/view/${f.orcamento}" class="badge badge-primary">Orçamento ${f.orcamento}</a>`
            : `<span class="badge badge-${SELOS_RESPOSTA[r.situacao] || "light border"}">${escapar(r.situacao_nome || "Aguardando resposta")}</span>`;
        const quem = r.respondido_por === "C" ? `digitada por ${escapar(r.respondido_usuario_nome || "comprador")}` : (r.respondido_por === "F" ? "pelo fornecedor" : "");
        detalhe = r.respondido_em ? `<div class="grid-subtitulo">${r.situacao === "D" ? "Recusou" : "Respondida"} em ${dataHoraBr(r.respondido_em)}${quem ? ` · ${quem}` : ""}${r.situacao === "D" && r.motivo_recusa ? ` · ${escapar(r.motivo_recusa)}` : ""}</div>` : "";
        const resumo = cotacao.mapa.fornecedores.find((x) => Number(x.fornecedor) === f.fornecedor) || {};
        if (resumo.itens_cotados) detalhe += `<div class="grid-subtitulo">${resumo.itens_cotados} de ${cotacao.itens.length} itens cotados · ${moeda(resumo.total_cotado)}</div>`;
        const podeDigitar = cotacao.situacao === "EA" && !f.orcamento;
        acoes = podeDigitar
            ? `<button type="button" class="btn btn-sm btn-outline-primary fc-digitar" data-fornecedor="${f.fornecedor}" ${avisoPermissao("respostas") ? `data-sem-permissao="${escapar(avisoPermissao("respostas"))}"` : ""}><i class="fas fa-keyboard mr-1"></i>${f.respondeu ? "Ver/alterar preços" : "Digitar preços"}</button>`
            : (f.respondeu ? `<button type="button" class="btn btn-sm btn-light border fc-ver" data-fornecedor="${f.fornecedor}"><i class="fas fa-eye mr-1"></i>Ver resposta</button>` : "");
    } else {
        acoes = f.orcamento
            ? `<span class="small text-muted">Já tem o orçamento ${f.orcamento}: não pode sair da cotação.</span>`
            : `<button type="button" class="btn btn-sm btn-light border fc-remover" data-indice="${n}"><i class="fas fa-trash-alt text-danger mr-1"></i>Remover</button>`;
    }
    return `<div class="fornecedor-cotacao" data-fornecedor="${f.fornecedor}">
        <div class="d-flex justify-content-between" style="gap:.5rem"><div class="grid-titulo">${escapar(f.nome)}</div><div>${selo}</div></div>
        <div class="grid-subtitulo">${[f.fornecedor, escapar(local)].filter(Boolean).join(" · ")}</div>
        <div class="fc-contato">${contatos}</div>
        ${detalhe}
        <div class="cotacao-link-acoes" data-fornecedor="${f.fornecedor}">${leitura ? htmlLink(cotacao, f) : ""}</div>
        <div class="fc-acoes">${acoes}</div>
    </div>`;
}

function desenharFornecedores() {
    $("#fornecedores_vazio").toggleClass("d-none", fornecedores.length > 0);
    const respondidos = fornecedores.filter((f) => f.respondeu).length;
    $("#resumo_fornecedores").text(fornecedores.length ? `· ${fornecedores.length}${modo === "view" ? ` · ${respondidos} ${respondidos === 1 ? "respondeu" : "responderam"}` : ""}` : "");
    $("#lista_fornecedores").html(fornecedores.map(cartaoFornecedor).join(""));
}

function nomeFornecedor(r) {
    return textoValido(r.nome_fantasia) || textoValido(r.razao_social) || textoValido(r.nome) || `Fornecedor ${r.codigo || r.fornecedor}`;
}

function incluirFornecedor(r) {
    const codigo = Number(r.codigo ?? r.fornecedor);
    if (fornecedores.some((f) => f.fornecedor === codigo)) return false;
    fornecedores.push({ fornecedor: codigo, nome: nomeFornecedor(r), cidade: r.cidade || "", uf: r.estado || r.uf || "", email: r.email || "", celular: r.celular || "", telefone: r.telefone || "" });
    alterado = true;
    return true;
}

function buscarFornecedor() {
    abrirBusca({
        titulo: "Adicionar fornecedor", endpoint: "/fornecedor/", params: { ativo: "S" }, placeholder: "Nome, CNPJ, cidade ou código",
        ordem: { campo: "codigo", ordem: "desc" }, ordemBusca: { campo: "nome_exibicao", ordem: "asc" },
        item: (r) => {
            const fantasia = textoValido(r.nome_fantasia);
            const razao = textoValido(r.razao_social);
            return {
                codigo: r.codigo, titulo: fantasia || razao, subtitulo: fantasia && razao && fantasia !== razao ? razao : "",
                detalhes: [
                    { icone: "fa-map-marker-alt", texto: [r.cidade, r.estado].filter(Boolean).join(" - ") },
                    { icone: "fa-envelope", texto: r.email },
                    { icone: "fa-check", texto: fornecedores.some((f) => f.fornecedor === Number(r.codigo)) ? "Já está na cotação" : "" },
                ],
            };
        },
        aoSelecionar: (r) => {
            if (!incluirFornecedor(r)) { toastr["info"]("Este fornecedor já está na cotação."); return; }
            desenharFornecedores();
        },
    });
}

const moedaTexto = (v) => `R$ ${(parseFloat(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;

/**
 * Uma linha por produto da cotação que o fornecedor já vendeu: "Produto — 12 PR a R$ 16,75 em 15/09/2026 (NF 53657)".
 * Sem nota de compra visível, vale o que está no cadastro do produto ("do cadastro"). Sem 009.11, cadeado no lugar do preço.
 */
function ultimasComprasHtml(lista, custoBloqueado) {
    if (!lista.length) return "";
    const nomes = new Map(itens.map((i) => [Number(i.produto), i.nome || ""]));
    const linhas = lista.map((u) => {
        const nome = escapar(nomes.get(Number(u.produto)) || `Produto ${u.produto}`);
        const qtd = u.quantidade ? `${qtdTexto(u.quantidade)}${u.unidade ? " " + escapar(u.unidade) : ""} ` : "";
        const preco = u.unitario !== null && u.unitario !== undefined
            ? `a ${moedaTexto(u.unitario)}${u.unidade && !u.quantidade ? "/" + escapar(u.unidade) : ""}`
            : custoBloqueado ? '<a href="#" class="sug-custo-bloqueado text-muted" title="Sem permissão para ver custos"><i class="fas fa-lock"></i></a>' : "";
        const quando = u.data ? `em ${dataBr(u.data)}` : "";
        const origem = u.origem === "nota" ? (u.nota ? `(NF ${u.nota})` : "") : "(do cadastro)";
        return `<li>${nome} — ${[qtd + preco, quando, origem].map((t) => t.trim()).filter(Boolean).join(" ")}</li>`;
    });
    return `<span class="d-block small mt-1"><span class="text-muted">Última compra:</span><ul class="mb-0 pl-3">${linhas.join("")}</ul></span>`;
}

/** Fornecedores ativos que já venderam os produtos da cotação (os que cobrem mais itens primeiro). */
async function sugerirFornecedores() {
    if (!itens.length) {
        Swal.fire({ icon: "info", title: "Inclua os produtos antes", text: "A sugestão usa os produtos da cotação.", confirmButtonColor: "#758da6" });
        return;
    }
    const $m = janela("Fornecedores que já venderam estes produtos", "Pelos fornecedores do produto e pelas compras dos últimos 2 anos", "modal-lg");
    const r = await api_requisicao("GET", `/cotacoes_compra/sugestao_fornecedores?produtos=${itens.map((i) => i.produto).join(",")}&excluir=${fornecedores.map((f) => f.fornecedor).join(",")}`);
    if (!r.ok) { $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${escapar(r.mensagem || "Não foi possível consultar.")}</div>`); return; }
    const sugestoes = r.dados.data;
    if (!sugestoes.length) { $m.find(".modal-body").html('<p class="text-muted mb-0">Nenhum outro fornecedor vendeu estes produtos. Use "Adicionar fornecedor".</p>'); return; }
    $m.find(".modal-body").html(sugestoes.map((s) => `<label class="border rounded p-2 mb-2 d-flex" style="gap:.6rem;cursor:pointer">
        <input type="checkbox" class="sug-item mt-1" value="${s.fornecedor}">
        <span class="flex-grow-1"><span class="grid-titulo" style="font-size:inherit">${escapar(s.nome)}</span>
            <span class="d-block grid-subtitulo">${s.produtos} de ${itens.length} ${itens.length === 1 ? "produto" : "produtos"}${s.ultima_compra ? ` · última compra ${dataBr(s.ultima_compra)}` : ""}${s.cidade ? ` · ${escapar([s.cidade, s.uf].filter(Boolean).join("/"))}` : ""}</span>
            <span class="d-block small text-muted">${[s.email, s.celular].filter(textoValido).map(escapar).join(" · ") || "sem e-mail e celular no cadastro"}</span>
            ${ultimasComprasHtml(s.ultimas_compras || [], r.dados.custo_bloqueado)}</span></label>`).join(""));
    // Preço sem 009.11: o cadeado mostra o caminho da liberação (sem marcar o fornecedor)
    $m.on("click", ".sug-custo-bloqueado", (e) => {
        e.preventDefault();
        e.stopPropagation();
        Swal.fire({ icon: "warning", title: "Acesso Negado", html: r.dados.aviso_custo || "Você não tem permissão para ver os custos dos produtos.", confirmButtonColor: "#758da6" });
    });
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="sug_adicionar"><i class="fas fa-plus mr-1"></i>Adicionar marcados</button>');
    $m.on("click", "#sug_adicionar", () => {
        const marcados = new Set($m.find(".sug-item:checked").map((_, e) => Number(e.value)).get());
        sugestoes.filter((s) => marcados.has(Number(s.fornecedor))).forEach((s) => incluirFornecedor({ ...s, codigo: s.fornecedor }));
        desenharFornecedores();
        $m.modal("hide");
    });
}

// ---------- Visualização: mapa, respostas e ações ----------

function desenharMapaTela() {
    if (modo !== "view") return;
    const editavel = cotacao.situacao === "EA" && !avisoPermissao("vencedores");
    $("#mapa_conteudo").html(desenharMapa(cotacao, { editavel }));
    $("#resumo_mapa").text(cotacao.itens.length && cotacao.fornecedores.length ? resumoMapa(cotacao) : "");
    $("#acoes_mapa").toggleClass("d-none", cotacao.situacao !== "EA");
}

async function gravarVencedores(vencedores) {
    if (avisoPermissao("vencedores")) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoPermissao("vencedores"), confirmButtonColor: "#758da6" });
        return;
    }
    const r = await api_requisicao("PUT", `/cotacoes_compra/${cotacao.codigo}/vencedores`, { vencedores });
    if (!r.ok) await avisar(r, "Não foi possível escolher");
    await recarregar();
}

function ligarVisualizacao() {
    $("#mapa_conteudo").on("change", ".mc-radio", function () {
        gravarVencedores([{ produto: Number($(this).data("produto")), fornecedor: Number($(this).data("fornecedor")) }]);
    });
    $("#mapa_conteudo").on("click", ".mc-limpar", function (e) {
        e.preventDefault();
        gravarVencedores([{ produto: Number($(this).data("produto")), fornecedor: null }]);
    });
    $("#mapa_conteudo").on("click", ".mc-todos", function (e) {
        e.preventDefault();
        const fornecedor = Number($(this).data("fornecedor"));
        const lista = cotacao.mapa.itens.filter((i) => i.ofertas[fornecedor] && i.ofertas[fornecedor].cotado).map((i) => ({ produto: i.produto, fornecedor }));
        gravarVencedores(lista);
    });
    $("#btn_marcar_menores").on("click", async () => {
        if (avisoPermissao("vencedores")) { Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoPermissao("vencedores"), confirmButtonColor: "#758da6" }); return; }
        const r = await api_requisicao("POST", `/cotacoes_compra/${cotacao.codigo}/marcar_menores`, {});
        if (!r.ok) await avisar(r, "Não foi possível marcar os menores preços");
        else toastr["success"](r.mensagem, "Sucesso");
        await recarregar();
    });
    $("#btn_gerar_orcamentos").on("click", () => {
        if (avisoPermissao("gerar")) { Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoPermissao("gerar"), confirmButtonColor: "#758da6" }); return; }
        gerarOrcamentos(cotacao.codigo);
    });
    $("#lista_fornecedores").on("click", ".fc-digitar:not([data-sem-permissao]), .fc-ver", function () {
        const somenteVer = $(this).hasClass("fc-ver");
        if (somenteVer) return mostrarResposta(Number($(this).data("fornecedor")));
        abrirGradeRespostas(cotacao, $(this).data("fornecedor"), recarregar);
    });
    ligarAcoesCotacao({ alterou: () => recarregar(), excluiu: () => { location.href = `${urlBase()}/purchase/quotations`; } });
    ligarLinks({ obterCotacao: () => cotacao, recarregar });
}

/** Resposta de um fornecedor sem edição (cotação fechada ou com orçamento gerado). */
function mostrarResposta(codigo) {
    const f = cotacao.fornecedores.find((x) => x.fornecedor === codigo);
    const r = f.resposta;
    const ofertas = cotacao.ofertas.filter((o) => o.fornecedor === codigo);
    const $m = janela(`Resposta de ${escapar(f.nome)}`, `Cotação ${cotacao.codigo}`, "modal-lg");
    const linha = (rot, val) => (val ? `<div class="pd-linha"><span>${rot}</span><span>${val}</span></div>` : "");
    $m.find(".modal-body").html(`
        ${linha("Quem respondeu", escapar(r.contato_nome))}${linha("Telefone", escapar(r.contato_telefone))}${linha("E-mail", escapar(r.contato_email))}${linha("Prazos de pagamento", r.prazos_dias ? `${escapar(r.prazos_dias)} dias` : "")}
        ${linha("Condição", escapar(r.condicao_pagamento))}${linha("Frete", r.tipo_frete ? `${r.tipo_frete === "C" ? "CIF" : "FOB"}${r.valor_frete ? ` · ${moeda(r.valor_frete)}` : ""}` : "")}
        ${linha("Validade", dataBr(r.validade_proposta))}${linha("Prazo de entrega", r.prazo_entrega_dias ? `${r.prazo_entrega_dias} dias` : "")}${linha("Observação", escapar(r.observacao))}
        <div class="table-responsive mt-2"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Item</th><th class="text-right">Preço</th><th class="text-right">IPI</th><th>Marca</th></tr></thead><tbody>
        ${cotacao.itens.map((i) => { const o = ofertas.find((x) => x.produto === i.produto) || {}; return `<tr><td>${escapar(i.nome || i.descricao)}</td>
            <td class="text-right">${o.disponivel === "N" ? "não tem" : (o.preco ? moeda(o.preco) : "—")}</td><td class="text-right">${o.perc_ipi ? `${o.perc_ipi}%` : ""}</td><td>${escapar(o.marca || "")}</td></tr>`; }).join("")}
        </tbody></table></div>`);
}

function desenharCabecalhoVisualizacao() {
    const [nome, cor] = SITUACOES[cotacao.situacao] || [cotacao.situacao_nome, "secondary"];
    $("#selos_cotacao").html(`<span class="badge badge-${cor} p-2">${escapar(nome)}</span>`);
    $("#cotacao_subtitulo").text([cotacao.empresa || "Sem empresa", cotacao.comprador_nome ? `comprador ${cotacao.comprador_nome}` : "", cotacao.data_cadastro ? `cadastrada em ${dataBr(cotacao.data_cadastro)}` : ""].filter(Boolean).join(" · "));
    const avisos = [];
    if (cotacao.situacao === "RE") avisos.push(`<i class="fas fa-ban mr-1"></i>Cancelada${cotacao.cancelada_em ? ` em ${dataHoraBr(cotacao.cancelada_em)}` : ""}${cotacao.cancelada_por_nome ? ` por ${escapar(cotacao.cancelada_por_nome)}` : ""}${cotacao.motivo_cancelamento ? `: ${escapar(cotacao.motivo_cancelamento)}` : ""}. Use <b>Mais ações &gt; Reabrir</b> para voltar a usá-la.`);
    if (cotacao.situacao === "AP") avisos.push('<i class="fas fa-check-circle mr-1 text-success"></i>Aprovada: os orçamentos foram gerados. Para mudar preços ou escolhas, use <b>Mais ações &gt; Reabrir</b>.');
    if (cotacao.orcamentos.length) avisos.push(`Orçamentos gerados: ${cotacao.orcamentos.map((o) => `<a href="${urlBase()}/purchase/purchase_quotes/view/${o.codigo}">${o.codigo}</a> (${escapar(o.nome)})`).join(", ")}.`);
    if (!cotacao.filial) avisos.push('<i class="fas fa-exclamation-triangle mr-1 text-warning"></i>Cotação sem empresa (feita no SAX desktop): escolha a empresa em <b>Editar</b> antes de gerar orçamentos.');
    if (cotacao.servicos.length) avisos.push(`Esta cotação tem ${cotacao.servicos.length} ${cotacao.servicos.length === 1 ? "serviço" : "serviços"}, que por enquanto são cotados só no SAX desktop.`);
    $("#aviso_situacao").toggleClass("d-none", !avisos.length).html(avisos.join("<br>"));
    $("#btn_editar").toggleClass("d-none", cotacao.situacao !== "EA");
    $("#menu_mais_acoes").html(itensMenu({ ...cotacao, orcamentos: cotacao.orcamentos.length }));
    if (cotacao.servicos.length) {
        $("#servicos_leitura").removeClass("d-none").html(`<h3 class="h6 mb-1">Serviços <small class="text-muted">(só leitura; cotados no SAX desktop)</small></h3>
            <ul class="mb-0">${cotacao.servicos.map((s) => `<li>${escapar(`${s.servico} - ${s.descricao || ""}`)} · ${qtdTexto(s.quantidade)}</li>`).join("")}</ul>`);
    }
}

// ---------- Carregar e preencher ----------

function preencher(c) {
    $("#filial").val(c.filial || "");
    preencherSetores(c.setor_codigo || "");
    campoBusca("comprador", { valor: c.comprador_codigo || "", texto: c.comprador_codigo ? `${c.comprador_codigo} - ${c.comprador_nome || ""}` : "" });
    campoBusca("centro_custo", { valor: c.centro_custo_codigo || "", texto: c.centro_custo_codigo ? `${c.centro_custo_codigo} - ${c.centro_custo_nome || ""}` : "" });
    $("#prazo_resposta").val(c.prazo_resposta ? String(c.prazo_resposta).replace(" ", "T").slice(0, 16) : "");
    $("#mensagem_fornecedor").val(c.mensagem_fornecedor || "");
    $("#observacoes").val(c.observacoes || "");
    itens = c.itens.map((i) => ({ ...i, nome: i.descricao }));
    fornecedores = c.fornecedores.map((f) => ({ ...f }));
}

async function recarregar() {
    const id = $("#id").val();
    const r = await api_requisicao("GET", `/cotacoes_compra/${encodeURIComponent(id)}`);
    if (!r.ok) {
        await avisar(r, "Não foi possível abrir a cotação");
        if (r.status === 404 || r.status === 403) location.href = `${urlBase()}/purchase/quotations`;
        return false;
    }
    cotacao = r.dados;
    regras = cotacao.regras || regras;
    preencher(cotacao);
    if (modo === "view") {
        desenharCabecalhoVisualizacao();
        desenharMapaTela();
    }
    desenharItens();
    desenharFornecedores();
    alterado = false;
    return true;
}

// ---------- Gravar ----------

function validar() {
    const erros = [];
    let primeiro = null;
    const marcar = (seletor, msg) => { erros.push(msg); $(seletor).addClass("is-invalid"); if (!primeiro) primeiro = seletor; };
    $(".is-invalid").removeClass("is-invalid");
    if (!$("#filial").val()) marcar("#filial", "Empresa");
    if (!$("#comprador_id").val()) marcar("#comprador-texto", "Comprador");
    if (!$("#prazo_resposta").val()) marcar("#prazo_resposta", "Prazo para resposta");
    if (!$("#setor").val()) marcar("#setor", "Setor de estoque");
    if (!itens.length) erros.push("Ao menos um produto");
    itens.forEach((i, n) => { if (!(Number(i.quantidade) > 0)) marcar(`#item_quantidade_${n}`, `Quantidade de ${i.nome}`); });
    if (erros.length) {
        Swal.fire({ icon: "warning", title: "Preencha os campos obrigatórios", html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>`, confirmButtonColor: "#758da6" })
            .then(() => { if (primeiro) $(primeiro).trigger("focus"); });
        return false;
    }
    return true;
}

async function salvar() {
    if (!validar()) return;
    const corpo = {
        filial: Number($("#filial").val()), comprador: Number($("#comprador_id").val()), setor: Number($("#setor").val()),
        centro_custo: Number($("#centro_custo_id").val()) || 0, prazo_resposta: $("#prazo_resposta").val(),
        mensagem_fornecedor: $("#mensagem_fornecedor").val().trim(), observacoes: $("#observacoes").val().trim(),
        itens: itens.map((i) => ({ produto: i.produto, quantidade: i.quantidade, data_previsao: i.data_previsao || "", solicitacao: i.solicitacao || 0 })),
        fornecedores: fornecedores.map((f) => ({ fornecedor: f.fornecedor })),
    };
    if (!corpo.fornecedores.length) {
        const r = await Swal.fire({ icon: "question", title: "Sem fornecedores", text: "A cotação ainda não tem fornecedores. Salvar assim mesmo e incluir depois?", showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
        if (!r.isConfirmed) return;
    }
    const id = $("#id").val();
    const r = await api_requisicao(id ? "PUT" : "POST", id ? `/cotacoes_compra/${id}` : "/cotacoes_compra/", corpo);
    if (!r.ok) { await avisar(r, "Não foi possível salvar a cotação"); return; }
    alterado = false;
    toastr["success"](r.mensagem || "Cotação salva.", "Sucesso");
    location.href = `${urlBase()}/purchase/quotations/view/${r.dados.codigo || id}`;
}

// ---------- Início ----------

export async function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        await carregarListas();
        const leitura = modo === "view";
        if (modo === "create") {
            const p = await api_get("/cotacoes_compra/padroes", {}).catch(() => null);
            if (p) {
                regras = p.regras || regras;
                if (p.filial) $("#filial").val(p.filial);
                preencherSetores(p.setor_codigo || "");
                if (p.comprador_codigo) campoBusca("comprador", { valor: p.comprador_codigo, texto: `${p.comprador_codigo} - ${p.comprador_nome}` });
                if (p.centro_custo_codigo) campoBusca("centro_custo", { valor: p.centro_custo_codigo, texto: `${p.centro_custo_codigo} - ${p.centro_custo_nome}` });
                if (p.prazo_resposta) $("#prazo_resposta").val(String(p.prazo_resposta).replace(" ", "T").slice(0, 16));
            }
            desenharItens();
            desenharFornecedores();
            await receberSolicitacoes();
        } else {
            if (!(await recarregar())) return;
            if (modo === "edit" && cotacao.situacao !== "EA") {
                await Swal.fire({ icon: "info", title: "Cotação não está em aberto", text: "Reabra a cotação para alterá-la.", confirmButtonColor: "#758da6" });
                location.href = `${urlBase()}/purchase/quotations/view/${cotacao.codigo}`;
                return;
            }
            if ($("#secao_historico").length) iniciarHistorico({ tabela: "cad_cota", registroId: cotacao.codigo });
        }

        if (leitura) {
            ligarVisualizacao();
            if (["#mapa", "#fornecedores"].includes(location.hash)) setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "smooth" }), 300);
            return;
        }

        $("#filial").on("change", () => { alterado = true; preencherSetores(); });
        $("#comprador-buscar, #comprador-texto").on("click", BUSCAS.comprador);
        $("#centro_custo-buscar, #centro_custo-texto").on("click", BUSCAS.centro_custo);
        $("#comprador-texto, #centro_custo-texto").on("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $(this).trigger("click"); } });
        $("#setor, #prazo_resposta, #mensagem_fornecedor, #observacoes").on("change input", () => { alterado = true; });
        $("#btn_adicionar_item").on("click", buscarProduto);
        $("#btn_solicitacoes").on("click", trazerSolicitacoes);
        $("#btn_adicionar_fornecedor").on("click", buscarFornecedor);
        $("#btn_sugerir_fornecedores").on("click", sugerirFornecedores);
        $("#lista_itens").on("click", ".item-remover", function () {
            itens.splice(Number($(this).closest(".item-cotacao").data("indice")), 1);
            alterado = true;
            desenharItens();
        });
        $("#lista_itens").on("change", ".item-quantidade", function () {
            const n = Number($(this).closest(".item-cotacao").data("indice"));
            itens[n].quantidade = numeroDigitado($(this).val());
            $(this).val(qtdTexto(itens[n].quantidade));
            alterado = true;
        });
        $("#lista_itens").on("change", ".item-previsao", function () {
            itens[Number($(this).closest(".item-cotacao").data("indice"))].data_previsao = $(this).val();
            alterado = true;
        });
        // Enter na quantidade desce para o próximo item
        $("#lista_itens").on("keydown", ".item-quantidade", function (e) {
            if (e.key !== "Enter") return;
            e.preventDefault();
            $(this).trigger("change");
            const prox = $(`#item_quantidade_${Number($(this).closest(".item-cotacao").data("indice")) + 1}`);
            if (prox.length) prox.trigger("focus").trigger("select");
        });
        $("#lista_fornecedores").on("click", ".fc-remover", function () {
            fornecedores.splice(Number($(this).data("indice")), 1);
            alterado = true;
            desenharFornecedores();
        });
        $("#btn_salvar").on("click", salvar);
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#filial").trigger("focus");
    });
}
