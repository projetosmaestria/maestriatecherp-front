import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, telefoneValido, textoValido } from "./listagem.js";
import { qtdUnidade } from "../../../helpers/acoes_registro.js";
import { abrirSaldos } from "../../../helpers/janela_saldos.js";
import { abrirCatalogos } from "./catalogos.js";
import { abrirEfetuarContato } from "../../../helpers/contato_efetuado.js";
import { abrirPromessas } from "../../../helpers/promessas_cliente.js";
import { abrirVinculoMercos, marcarItemMercos } from "../../../helpers/mercos_vinculo.js";
import { abrirContratoCorreios, marcarItemCorreios } from "./contrato_correios.js";

/*
 * Menu "Mais ações" do cliente (linha da listagem e prévia), com as ações do menu de contexto da consulta de clientes
 * do SAX desktop. Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela). As consultas
 * abrem numa janela (API /cliente/:id/compras, /saldos, /historicos, /historico_vendedor, /conta_corrente); "Efetuar contato" usa o modal
 * de helpers/contato_efetuado.js (API /cliente/:id/contatos_efetuados, 482); "Promessas do cliente", helpers/promessas_cliente.js; os atalhos abrem as telas
 * de Vendas e Veículos já com o filtro avançado do cliente; os catálogos do cliente (utils/catalogos.js) e um lote novo
 * de catálogos com o cliente (Gestão de Vendas > Catálogos - Lotes).
 */

const base = () => window.base_url || "";
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") + String(d).slice(10) : "");
const digitos = (t) => String(t || "").replace(/\D/g, "");

// Dados do cliente usados pelas ações (vindos da linha da grid ou da prévia)
const clientes = new Map();
function lembrar(c) {
    if (!c || c.codigo === undefined) return;
    clientes.set(String(c.codigo), { ...(clientes.get(String(c.codigo)) || {}), ...c });
}

const GRUPOS = [
    ["Consultar", [
        ["posicao", "fa-chart-line", "Posição do cliente"],
        ["produtos", "fa-box-open", "Produtos comprados"],
        ["servicos", "fa-tools", "Serviços comprados"],
        ["saldos", "fa-exchange-alt", "Movimentos de saldo/R.M.A."],
        ["historicos", "fa-comment-dots", "Históricos"],
        ["promessas", "fa-calendar-check", "Promessas do cliente"],
        ["vendedor", "fa-user-tie", "Histórico de vendedores"],
    ]],
    ["Relatórios", [
        ["conta-corrente", "fa-file-invoice-dollar", "Conta corrente do cliente"],
    ]],
    ["Ver deste cliente", [
        ["pedidos", "fa-file-invoice", "Pedidos de venda"],
        ["orcamentos", "fa-file-alt", "Orçamentos"],
        ["os", "fa-clipboard-list", "Ordens de serviço"],
        ["veiculos", "fa-truck", "Veículos"],
    ]],
    ["Gestão de Vendas", [
        ["catalogos", "fa-book-open", "Catálogos enviados"],
        ["catalogos-lote", "fa-layer-group", "Catálogos - Lote"],
    ]],
    ["Contato", [
        ["contatos", "fa-phone-alt", "Efetuar contato"],
        ["whatsapp", "fab fa-whatsapp", "Conversar no WhatsApp"],
        ["mapa", "fa-map-marker-alt", "Ver no mapa"],
        ["rota", "fa-route", "Traçar rota"],
    ]],
    ["Ações", [
        ["credito", "fa-hand-holding-usd", "Liberar crédito"],
        ["novo-fornecedor", "fa-truck-loading", "Novo fornecedor a partir do cliente"],
        ["correios", "fa-box", "Contrato dos Correios"],
        ["mercos", "fa-handshake", "Mercos"],
    ]],
];

/** Itens do menu (dentro de um .dropdown-menu); `c` = dados do cliente (código, nome, contatos, endereço). */
function itensMenu(c) {
    lembrar(c);
    return marcarItemCorreios(marcarItemMercos(GRUPOS.map(([titulo, itens], g) => `${g ? '<div class="dropdown-divider"></div>' : ""}<h6 class="dropdown-header">${titulo}</h6>${itens.map(([acao, icone, texto]) => {
        const aviso = avisoPermissao(acao);
        const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-cliente="${acao}" data-codigo="${escapar(c.codigo)}"`;
        const classeIcone = icone.startsWith("fab ") ? icone : `fas ${icone}`;
        return `<a class="dropdown-item" href="#" ${atributos}><i class="${classeIcone} fa-fw mr-2 text-muted"></i>${texto}</a>`;
    }).join("")}`).join("")));
}

// ---------- Atalhos: telas com o filtro avançado do cliente ----------

function abrirFiltrado(c, destino) {
    const nome = textoValido(c.apelido) || c.nome || `Cliente ${c.codigo}`;
    const condicao = { op: "E", itens: [{ campo: "cliente", operador: "em", valor: [String(c.codigo)], rotulos: { [String(c.codigo)]: `${c.codigo} - ${nome}` } }] };
    const estado = JSON.stringify({ aplicado: condicao, carregado: null });
    const telas = {
        pedidos: ["vendas_pedidos", "general/sales"], orcamentos: ["vendas_orcamentos", "general/quotes"],
        os: ["vendas_os", "general/work_orders"], veiculos: ["veiculos", "general/vehicles"],
    };
    const [chave, rota] = telas[destino];
    try {
        sessionStorage.setItem(`${chave}_filtro_avancado`, estado);
        // Vendas: todas as situações e sem período, para ver o histórico inteiro do cliente
        if (chave.startsWith("vendas_")) {
            sessionStorage.setItem(`${chave}_filtros`, JSON.stringify({ texto: "", situacao: "todas", status: "", origem: "", filial: "", data_tipo: "cadastro", data_inicio: "", data_fim: "" }));
        } else {
            sessionStorage.removeItem(`${chave}_filtros`);
        }
    } catch (e) { /* armazenamento indisponível: abre a tela sem o filtro */ }
    location.href = `${base()}/${rota}`;
}

// ---------- Contato ----------

function enderecoParaMapa(c) {
    return [[c.endereco, c.numero].filter((x) => textoValido(x)).join(", "), c.bairro, c.cidade, c.estado].map((x) => textoValido(x)).filter(Boolean).join(", ");
}

function contato(c, acao) {
    if (acao === "whatsapp") {
        const numero = [c.celular, c.telefone, c.telefone_res].map((t) => digitos(telefoneValido(t))).find((d) => d.length === 11);
        if (!numero) return toastr["warning"]("O cliente não tem celular válido no cadastro.");
        return window.open(`https://wa.me/55${numero}`, "_blank", "noopener");
    }
    const endereco = enderecoParaMapa(c);
    if (!endereco) return toastr["warning"]("O cliente não tem endereço no cadastro.");
    const url = acao === "mapa" ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(endereco)}`;
    window.open(url, "_blank", "noopener");
}

// ---------- Janela das consultas ----------

function janela(titulo, subtitulo) {
    $("#modal-acao-cliente").remove();
    $("body").append(`
        <div class="modal fade" id="modal-acao-cliente" tabindex="-1" role="dialog" aria-labelledby="titulo_acao_cliente" aria-hidden="true">
            <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_acao_cliente">${titulo}</h5><div class="grid-subtitulo">${subtitulo}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body"><div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>
                    <div class="modal-footer"><button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button></div>
                </div>
            </div>
        </div>`);
    const $m = $("#modal-acao-cliente");
    $m.on("hidden.bs.modal", () => $m.remove()).modal("show");
    return $m;
}

const nomeCliente = (c) => `${escapar(c.codigo)} · ${escapar(textoValido(c.apelido) || c.nome || "")}`;
const tabela = (cabecalho, linhas, vazio) => (linhas.length
    ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr>${cabecalho.map(([t, d]) => `<th${d ? ' class="text-right"' : ""}>${t}</th>`).join("")}</tr></thead><tbody>${linhas.join("")}</tbody></table></div>`
    : `<p class="text-muted mb-0">${vazio}</p>`);

async function consultar(url) {
    const r = await api_requisicao("GET", url);
    if (!r.ok) throw r;
    return r.dados;
}

function falhou($m, r) {
    $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r && r.status === 403 ? r.mensagem : escapar((r && r.mensagem) || "Não foi possível carregar agora. Tente novamente.")}</div>`);
}

/** Produtos ou serviços comprados: busca, período, agrupar por item e "Carregar mais". */
function compras(c, tipo) {
    const servicos = tipo === "servicos";
    const $m = janela(servicos ? "Serviços comprados" : "Produtos comprados", `${nomeCliente(c)} · itens das notas de venda`);
    const estado = { offset: 0, agrupar: true, texto: "", inicial: "", final: "" };
    $m.find(".modal-body").html(`
        <div class="tela-filtros filtros-janela mb-2">
            <div class="form-group mb-0"><label for="ac_texto">Buscar</label><input type="search" id="ac_texto" class="form-control" placeholder="${servicos ? "Serviço ou código" : "Produto, código ou código de barras"}" autocomplete="off"></div>
            <div class="form-group mb-0"><label for="ac_inicial">De</label><input type="date" id="ac_inicial" class="form-control"></div>
            <div class="form-group mb-0"><label for="ac_final">Até</label><input type="date" id="ac_final" class="form-control"></div>
            <div class="form-group mb-0"><label class="d-block">&nbsp;</label>
                <div class="pilulas"><button type="button" class="btn btn-sm btn-secondary" data-agrupar="1">Por ${servicos ? "serviço" : "produto"}</button><button type="button" class="btn btn-sm btn-outline-secondary" data-agrupar="0">Cada compra</button></div>
            </div>
        </div>
        <div class="tela-resumo mb-2" id="ac_resumo"></div>
        <div id="ac_lista"></div>
        <div class="text-center mt-2"><button type="button" class="btn btn-light border d-none" id="ac_mais">Carregar mais</button></div>`);

    async function carregar(reiniciar) {
        if (reiniciar) estado.offset = 0;
        const params = new URLSearchParams({ tipo, limit: 50, offset: estado.offset, agrupar: estado.agrupar ? 1 : 0 });
        if (estado.texto) params.set("texto", estado.texto);
        if (estado.inicial) params.set("data_inicial", estado.inicial);
        if (estado.final) params.set("data_final", estado.final);
        let d;
        try { d = await consultar(`/cliente/${encodeURIComponent(c.codigo)}/compras?${params}`); } catch (r) { return falhou($m, r); }
        const linhas = d.data.map((x) => (estado.agrupar
            ? `<tr><td><div class="grid-titulo">${escapar(x.descricao || "")}</div><div class="grid-subtitulo">Cód. ${escapar(x.codigo)}${x.unidade ? ` · ${escapar(x.unidade)}` : ""}</div></td>
                <td class="text-right grid-numero">${x.compras}</td><td class="text-right grid-numero">${qtd(x.quantidade)}${x.unidade ? ` ${escapar(x.unidade)}` : ""}</td>
                <td class="text-right grid-numero">${moeda(x.ultimo_preco)}${x.unidade ? `<div class="grid-subtitulo">por ${escapar(x.unidade)}</div>` : ""}</td><td class="text-right grid-numero">${moeda(x.valor)}</td><td class="text-nowrap">${dataBr(x.ultima)}</td></tr>`
            : `<tr><td class="text-nowrap">${dataBr(x.data)}</td><td><div class="grid-titulo">${escapar(x.descricao || "")}</div><div class="grid-subtitulo">Cód. ${escapar(x.codigo)}</div></td>
                <td class="text-right grid-numero">${qtdUnidade(x)}</td><td class="text-right grid-numero">${moeda(x.unitario)}</td>
                <td class="text-right grid-numero">${moeda(x.valor)}</td><td class="text-nowrap"><a href="${base()}/financial/billings/view/${x.nota_codigo}" target="_blank" rel="noopener">NF ${escapar(x.nota)}${x.serie ? ` · ${escapar(x.serie)}` : ""}</a></td></tr>`));
        const cabecalho = estado.agrupar
            ? [[servicos ? "Serviço" : "Produto"], ["Compras", 1], ["Quantidade", 1], ["Último preço", 1], ["Total", 1], ["Última compra"]]
            : [["Data"], [servicos ? "Serviço" : "Produto"], ["Quantidade", 1], ["Unitário", 1], ["Total", 1], ["Nota"]];
        if (reiniciar || !estado.offset) $m.find("#ac_lista").html(tabela(cabecalho, linhas, servicos ? "Nenhum serviço comprado nestes filtros." : "Nenhum produto comprado nestes filtros."));
        else $m.find("#ac_lista tbody").append(linhas.join(""));
        estado.offset += d.data.length;
        $m.find("#ac_resumo").text(`${d.total.toLocaleString("pt-BR")} ${estado.agrupar ? (servicos ? "serviços" : "produtos") : "compras"}${Array.isArray(d.filiais) ? " · só das empresas liberadas para você (Colaboradores > Liberação de filial)" : ""}`);
        $m.find("#ac_mais").toggleClass("d-none", estado.offset >= d.total);
    }
    let temporizador = null;
    $m.on("input", "#ac_texto", function () { clearTimeout(temporizador); temporizador = setTimeout(() => { estado.texto = this.value.trim(); carregar(true); }, 350); });
    $m.on("change", "#ac_inicial, #ac_final", () => { estado.inicial = $m.find("#ac_inicial").val(); estado.final = $m.find("#ac_final").val(); carregar(true); });
    $m.on("click", "[data-agrupar]", function () {
        estado.agrupar = $(this).data("agrupar") === 1;
        $m.find("[data-agrupar]").each(function () { const ativo = ($(this).data("agrupar") === 1) === estado.agrupar; $(this).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo); });
        carregar(true);
    });
    $m.on("click", "#ac_mais", () => carregar(false));
    $m.on("shown.bs.modal", () => $m.find("#ac_texto").trigger("focus"));
    carregar(true);
}

/**
 * Conta corrente do cliente ("Imprimir > Conta corrente do cliente" do desktop): notas do período com o recebido e o
 * que falta receber dos títulos (API /cliente/:id/conta_corrente, 001.05), com os itens opcionais, e o relatório em
 * PDF, XLSX ou CSV com os mesmos filtros (general/clients/conta_corrente/:id/:formato).
 */
function contaCorrente(c) {
    const $m = janela("Conta corrente do cliente", `${nomeCliente(c)} · notas, recebido e a receber`);
    const hoje = new Date();
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    // Como o desktop: do primeiro dia do mês até hoje, todas as empresas liberadas
    const estado = { data_inicial: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), data_final: iso(hoje), filial: "", itens: false, so_financeiro: false };
    $m.find(".modal-body").html(`
        <div class="tela-filtros filtros-janela mb-2">
            <div class="form-group mb-0"><label for="cc_filial">Empresa</label><select id="cc_filial" class="form-control"><option value="">Todas as liberadas</option></select></div>
            <div class="form-group mb-0"><label for="cc_inicial">De</label><input type="date" id="cc_inicial" class="form-control" value="${estado.data_inicial}"></div>
            <div class="form-group mb-0"><label for="cc_final">Até</label><input type="date" id="cc_final" class="form-control" value="${estado.data_final}"></div>
            <div class="form-group mb-0"><label class="d-none d-md-block">&nbsp;</label>
                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="cc_itens"><label class="custom-control-label" for="cc_itens">Exibir itens das notas</label></div>
                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="cc_financeiro"><label class="custom-control-label" for="cc_financeiro">Só notas com financeiro</label></div>
            </div>
        </div>
        <div class="tela-resumo mb-2" id="cc_resumo"></div>
        <div id="cc_lista"><div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>`);
    $m.find(".modal-footer").html(`
        <button type="button" class="btn btn-light border mr-auto" data-dismiss="modal">Fechar</button>
        <button type="button" class="btn btn-outline-secondary" data-cc-formato="csv"><i class="fas fa-file-csv mr-1"></i>CSV</button>
        <button type="button" class="btn btn-outline-secondary" data-cc-formato="xlsx"><i class="fas fa-file-excel mr-1"></i>XLSX</button>
        <button type="button" class="btn btn-primary" data-cc-formato="pdf"><i class="fas fa-file-pdf mr-1"></i>Relatório em PDF</button>`);

    const params = () => {
        const p = new URLSearchParams();
        for (const k of ["data_inicial", "data_final", "filial"]) if (estado[k]) p.set(k, estado[k]);
        if (estado.itens) p.set("itens", "1");
        if (estado.so_financeiro) p.set("so_financeiro", "1");
        return p;
    };
    let empresasCarregadas = false;
    let pedido = 0;
    async function carregar() {
        if (estado.data_inicial && estado.data_final && estado.data_inicial > estado.data_final) {
            $m.find("#cc_lista").html('<div class="alert alert-warning mb-0">A data inicial é maior que a final.</div>');
            return;
        }
        const meu = ++pedido;
        $m.find("#cc_lista").css("opacity", 0.5);
        let d;
        try { d = await consultar(`/cliente/${encodeURIComponent(c.codigo)}/conta_corrente?${params()}`); } catch (r) { return falhou($m, r); }
        if (meu !== pedido) return;
        $m.find("#cc_lista").css("opacity", 1);
        if (!empresasCarregadas) {
            empresasCarregadas = true;
            $m.find("#cc_filial").append(d.empresas.map((e) => `<option value="${e.filial}">${String(e.filial).padStart(2, "0")} - ${escapar(e.nome || "")}</option>`).join(""));
        }
        const agrupado = d.totais.agrupado > 0;
        const linhas = d.notas.map((n) => {
            const itens = estado.itens ? (n.itens.length
                ? n.itens.map((i) => `<div class="d-flex justify-content-between grid-subtitulo" style="gap:.75rem"><span>${escapar(i.codigo)} - ${escapar(i.descricao)}</span><span class="text-nowrap">${qtdUnidade(i)} × ${moeda(i.unitario)} = ${moeda(i.total)}</span></div>`).join("")
                : '<div class="grid-subtitulo">Nota sem itens de produto ou serviço.</div>') : "";
            return `<tr>
                <td class="text-nowrap"><div class="grid-titulo"><a href="${base()}/financial/billings/view/${n.codigo}" target="_blank" rel="noopener">${escapar(n.serie ? `${n.serie} - ` : "")}${escapar(n.numero)}</a></div><div class="grid-subtitulo">${dataBr(n.emissao)} · Empresa ${String(n.filial).padStart(2, "0")}</div></td>
                <td><div>${escapar(n.transacao)}</div>${n.titulos ? "" : '<div class="grid-subtitulo">sem títulos no contas a receber</div>'}${itens}</td>
                <td class="text-right grid-numero">${moeda(n.total_nf)}<div class="grid-subtitulo">produtos ${moeda(n.total_produtos)}</div></td>
                <td class="text-right grid-numero">${moeda(n.recebido)}</td>
                <td class="text-right grid-numero">${moeda(n.a_receber)}${n.vencido > 0 ? `<div class="text-danger small">vencido ${moeda(n.vencido)}</div>` : ""}</td>
                ${agrupado ? `<td class="text-right grid-numero">${moeda(n.agrupado)}</td>` : ""}
            </tr>`;
        });
        const cab = [["Nota"], ["Transação"], ["Total da nota", 1], ["Recebido", 1], ["A receber", 1]].concat(agrupado ? [["Agrupado", 1]] : []);
        $m.find("#cc_lista").html(tabela(cab, linhas, "Nenhuma nota do cliente nestes filtros.")
            + (agrupado ? '<p class="ajuda mt-2 mb-0">Agrupado: títulos da nota que foram agrupados num novo título (o saldo segue nele).</p>' : ""));
        const t = d.totais;
        $m.find("#cc_resumo").html(`${t.notas.toLocaleString("pt-BR")} nota${t.notas === 1 ? "" : "s"} · total ${moeda(t.total_nf)} · recebido ${moeda(t.recebido)} · a receber <b>${moeda(t.a_receber)}</b>${t.vencido > 0 ? ` <span class="text-danger">(vencido ${moeda(t.vencido)})</span>` : ""}${d.limite_atingido ? ` · <span class="text-danger">mostrando as primeiras ${d.limite.toLocaleString("pt-BR")} notas: reduza o período</span>` : ""}`);
    }
    $m.on("change", "#cc_filial, #cc_inicial, #cc_final, #cc_itens, #cc_financeiro", () => {
        estado.filial = $m.find("#cc_filial").val();
        estado.data_inicial = $m.find("#cc_inicial").val();
        estado.data_final = $m.find("#cc_final").val();
        estado.itens = $m.find("#cc_itens").is(":checked");
        estado.so_financeiro = $m.find("#cc_financeiro").is(":checked");
        carregar();
    });
    $m.on("click", "[data-cc-formato]", function () {
        window.open(`${base()}/general/clients/conta_corrente/${encodeURIComponent(c.codigo)}/${$(this).data("cc-formato")}?${params()}`, "_blank", "noopener");
    });
    carregar();
}

/** Movimentos de saldo/R.M.A.: janela comum com Fornecedores (helpers/janela_saldos.js), com produto e período. */
function saldos(c) {
    abrirSaldos({ subtitulo: `${nomeCliente(c)} · produtos do cliente em poder da empresa`, url: `/cliente/${encodeURIComponent(c.codigo)}/saldos` });
}

/** Lista simples com "Carregar mais" (históricos e histórico de vendedores). */
async function listaPaginada(c, { titulo, subtitulo, url, desenhar, vazio }) {
    const $m = janela(titulo, `${nomeCliente(c)} · ${subtitulo}`);
    let offset = 0;
    async function carregar() {
        let d;
        try { d = await consultar(`${url}?limit=50&offset=${offset}`); } catch (r) { return falhou($m, r); }
        if (!offset) $m.find(".modal-body").html(`<div class="tela-resumo mb-2">${d.total.toLocaleString("pt-BR")} registro${d.total === 1 ? "" : "s"}</div><div class="lista-acao"></div><div class="text-center mt-2"><button type="button" class="btn btn-light border d-none ac-mais">Carregar mais</button></div>`);
        $m.find(".lista-acao").append(d.data.map(desenhar).join("") || (offset ? "" : `<p class="text-muted mb-0">${vazio}</p>`));
        offset += d.data.length;
        $m.find(".ac-mais").toggleClass("d-none", offset >= d.total);
    }
    $m.on("click", ".ac-mais", carregar);
    carregar();
}

const cartao = (topo, corpo) => `<div class="border rounded p-2 mb-2"><div class="d-flex flex-wrap justify-content-between" style="gap:.5rem">${topo}</div>${corpo ? `<div class="mt-1">${corpo}</div>` : ""}</div>`;

function historicos(c) {
    listaPaginada(c, {
        titulo: "Históricos", subtitulo: "observações e registros de cobrança", url: `/cliente/${encodeURIComponent(c.codigo)}/historicos`, vazio: "Nenhum histórico registrado.",
        desenhar: (h) => cartao(`<strong>${dataBr(h.data)} ${escapar(h.hora || "")}</strong><span class="grid-subtitulo">${[h.tipo ? escapar(h.tipo) : "", h.usuario ? `por ${escapar(h.usuario)}` : "", h.automatico === "S" ? "automático" : ""].filter(Boolean).join(" · ")}</span>`, escapar(h.mensagem || "")),
    });
}

function historicoVendedor(c) {
    listaPaginada(c, {
        titulo: "Histórico de vendedores", subtitulo: "quem atendeu o cliente ao longo do tempo", url: `/cliente/${encodeURIComponent(c.codigo)}/historico_vendedor`, vazio: "Nenhuma troca de vendedor registrada.",
        desenhar: (h) => cartao(`<strong>${escapar(h.vendedor || `Vendedor ${h.vendedor_id}`)}</strong><span class="grid-subtitulo">${dataBr(h.data)}${h.usuario ? ` · por ${escapar(h.usuario)}` : ""}</span>`, `<span class="grid-subtitulo">${escapar(h.observacao || "")}</span>`),
    });
}

/** Liberar crédito: até o crédito disponível (regra do desktop, MostraCredito.pas). */
async function liberarCredito(c, aoConcluir) {
    const r = await api_requisicao("GET", `/cliente/${encodeURIComponent(c.codigo)}/resumo`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível abrir o crédito do cliente");
    const f = r.dados.financeiro || {};
    if (f.bloqueado) return Swal.fire({ icon: "error", title: "Acesso Negado", html: f.mensagem, confirmButtonColor: "#06afa8" });
    if (!(f.credito > 0)) return Swal.fire({ icon: "info", title: "Sem crédito disponível", text: "O cliente não tem crédito (por exemplo, de devoluções) para liberar." });
    const resposta = await Swal.fire({
        title: "Liberar crédito",
        html: `<p class="mb-2">${nomeCliente(c)}</p><p class="mb-1">Crédito disponível: <b>${moeda(f.credito)}</b></p><p class="small text-muted mb-0">O valor liberado pode ser usado nas vendas e não pode passar do disponível.</p>`,
        input: "number", inputValue: f.credito_liberado, inputLabel: "Valor liberado (R$)",
        inputAttributes: { min: 0, max: f.credito, step: "0.01" },
        inputValidator: (v) => (v === "" || Number(v) < 0 ? "Informe um valor (zero ou mais)." : Number(v) > f.credito ? `Não é possível liberar mais que ${moeda(f.credito)}.` : undefined),
        showCancelButton: true, confirmButtonText: "Liberar", cancelButtonText: "Cancelar",
    });
    if (!resposta.isConfirmed) return;
    const gravou = await api_requisicao("PUT", `/cliente/${encodeURIComponent(c.codigo)}/credito`, { credito_liberado: Number(resposta.value) });
    if (!gravou.ok) return avisarErroApi(gravou, "Não foi possível liberar o crédito");
    toastr["success"](`Crédito liberado: ${moeda(gravou.dados.credito_liberado)}.`, "Sucesso");
    if (aoConcluir) aoConcluir(c.codigo);
}

/**
 * Liga o clique nos itens do menu (uma vez por página). `aoAlterar(codigo)` é chamado depois de uma ação que muda
 * o cliente (ex.: crédito), para a tela atualizar a prévia.
 */
function ligarAcoesCliente({ aoAlterar } = {}) {
    $(document).on("click", "[data-acao-cliente]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-cliente");
        const c = clientes.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        switch (acao) {
            case "posicao": location.href = `${base()}/general/clients/posicao/${encodeURIComponent(c.codigo)}`; break;
            case "produtos": case "servicos": compras(c, acao); break;
            case "saldos": saldos(c); break;
            case "historicos": historicos(c); break;
            case "promessas": abrirPromessas({ codigo: c.codigo, nome: textoValido(c.apelido) || c.nome }, aoAlterar); break;
            case "vendedor": historicoVendedor(c); break;
            case "conta-corrente": contaCorrente(c); break;
            case "pedidos": case "orcamentos": case "os": case "veiculos": abrirFiltrado(c, acao); break;
            case "whatsapp": case "mapa": case "rota": contato(c, acao); break;
            case "contatos": abrirEfetuarContato({ cliente: c, url: `/cliente/${encodeURIComponent(c.codigo)}/contatos_efetuados`, aoAlterar: (codigo) => aoAlterar && aoAlterar(codigo) }); break;
            case "credito": liberarCredito(c, aoAlterar); break;
            case "catalogos": abrirCatalogos(c, aoAlterar); break;
            case "correios": abrirContratoCorreios(c.codigo, textoValido(c.apelido) || c.nome || ""); break;
            case "mercos": abrirVinculoMercos("cliente", c.codigo, textoValido(c.apelido) || c.nome || ""); break;
            // Como o desktop: a tela de lotes abre com um lote novo já com o cliente (contatos que recebem catálogo)
            case "catalogos-lote": location.href = `${base()}/general/sales_management/lotes?cliente=${encodeURIComponent(c.codigo)}`; break;
            case "novo-fornecedor": location.href = `${base()}/general/providers/create?cliente=${encodeURIComponent(c.codigo)}`; break;
            default: break;
        }
    });
}

export { itensMenu, ligarAcoesCliente, lembrar, abrirFiltrado };
