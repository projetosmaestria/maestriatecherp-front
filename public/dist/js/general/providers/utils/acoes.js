import { escapar, moeda, qtd, qtdUnidade, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, tabela, listaPaginada, abrirTelaFiltrada, condicaoEm, cartao } from "../../../helpers/acoes_registro.js";
import { abrirSaldos } from "../../../helpers/janela_saldos.js";
import { abrirVinculoMercos, marcarItemMercos } from "../../../helpers/mercos_vinculo.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * Menu "Mais ações" do fornecedor (linha da listagem e prévia), com as ações do menu de contexto da consulta de
 * fornecedores do SAX desktop. Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela).
 * As consultas abrem numa janela (API /fornecedor/:id/credito, /compras, /vinculados, /saldos, /contatos); os atalhos abrem Contas a
 * pagar, Faturamentos e Orçamentos de compra já com o filtro avançado do fornecedor. Com o módulo Shopping liberado
 * entra "Agrupar/desagrupar na chamada de capital" (PUT /fornecedor/:id/chamada-capital, permissão 002.03).
 */

const fornecedores = new Map();
export function lembrar(f) {
    if (!f || f.codigo === undefined) return;
    fornecedores.set(String(f.codigo), { ...(fornecedores.get(String(f.codigo)) || {}), ...f });
}

const GRUPOS = [
    ["Consultar", [
        ["credito", "fa-hand-holding-usd", "Crédito do fornecedor"],
        ["produtos", "fa-box-open", "Produtos comprados"],
        ["vinculados", "fa-link", "Produtos vinculados"],
        ["servicos", "fa-tools", "Serviços comprados"],
        ["saldos", "fa-exchange-alt", "Movimentos de saldo/R.M.A."],
    ]],
    ["Ver deste fornecedor", [
        ["pagar", "fa-file-invoice-dollar", "Contas a pagar"],
        ["notas", "fa-file-import", "Notas de entrada"],
        ["compras", "fa-shopping-cart", "Orçamentos de compra"],
        ["pedidos", "fa-truck-loading", "Pedidos de compra"],
    ]],
    ["Contato", [
        ["contatos", "fa-address-book", "Contatos"],
        ["whatsapp", "fab fa-whatsapp", "Conversar no WhatsApp"],
        ["mapa", "fa-map-marker-alt", "Ver no mapa"],
        ["rota", "fa-route", "Traçar rota"],
    ]],
    ["Ações", [
        ["novo-cliente", "fa-user-plus", "Novo cliente a partir do fornecedor"],
        ["mercos", "fa-handshake", "Mercos"],
    ]],
];

// Módulo Shopping liberado (GET /fornecedor/parametros, chamada_capital): mostra o agrupamento na chamada de capital
let chamadaCapitalAtiva = false;
export function definirChamadaCapital(ativa) {
    chamadaCapitalAtiva = !!ativa;
}
export const chamadaCapitalLigada = () => chamadaCapitalAtiva;

export function itensMenu(f) {
    lembrar(f);
    const grupos = chamadaCapitalAtiva
        ? GRUPOS.map(([titulo, itens]) => [titulo, titulo === "Ações"
            ? [...itens, ["chamada-capital", "fa-object-group", "Agrupar/desagrupar na chamada de capital", { permissao: "alterar" }]]
            : itens])
        : GRUPOS;
    return marcarItemMercos(montarItens(grupos, { atributo: "acao-fornecedor", codigo: f.codigo }));
}

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const nomeDe = (f) => textoValido(f.nome_fantasia) || textoValido(f.razao_social) || `Fornecedor ${f.codigo}`;
const titulo = (f) => `${escapar(f.codigo)} · ${escapar(nomeDe(f))}`;
const digitos = (t) => String(t || "").replace(/\D/g, "");

function atalho(f, destino) {
    const condicao = condicaoEm("fornecedor", f.codigo, `${f.codigo} - ${nomeDe(f)}`);
    if (destino === "pagar") {
        return abrirTelaFiltrada({ chave: "pagamentos", rota: "financial/payments", condicao, filtros: { texto: "", situacao: "todos", aprovado: "", filial: "", data_inicial: "", data_final: "" } });
    }
    if (destino === "notas") {
        return abrirTelaFiltrada({ chave: "faturamentos", rota: "financial/billings", condicao, filtros: { texto: "", ent_sai: "E", situacao_nfe: "", data_inicial: "", data_final: "" } });
    }
    // Orçamentos e pedidos de compra ficam em telas separadas, como no desktop
    const pedidos = destino === "pedidos";
    return abrirTelaFiltrada({
        chave: pedidos ? "pedidos_compra" : "orcamentos_compra", rota: pedidos ? "purchase/purchase_orders" : "purchase/purchase_quotes",
        condicao, filtros: { texto: "", situacao: "", filial: "", data_inicio: "", data_fim: "" },
    });
}

function contato(f, acao) {
    if (acao === "whatsapp") {
        const numero = [f.celular, f.telefone].map(digitos).find((d) => d.length === 11 && !/^0+$/.test(d.slice(2)));
        if (!numero) return toastr["warning"]("O fornecedor não tem celular válido no cadastro.");
        return window.open(`https://wa.me/55${numero}`, "_blank", "noopener");
    }
    const endereco = [[f.endereco, f.numero].map(textoValido).filter(Boolean).join(", "), f.bairro, f.cidade, f.estado].map(textoValido).filter(Boolean).join(", ");
    if (!endereco) return toastr["warning"]("O fornecedor não tem endereço no cadastro.");
    const url = acao === "mapa" ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(endereco)}`;
    window.open(url, "_blank", "noopener");
}

function credito(f) {
    const $m = janela("Crédito do fornecedor", `${titulo(f)} · créditos e débitos lançados`, "modal-lg");
    // Extrato completo e lançamentos em Financeiro > Fornecedores > Créditos de fornecedores (111)
    $m.find(".modal-footer").prepend(`
        <a class="btn btn-outline-primary mr-auto" id="credito_abrir_tela" href="${base()}/financial/provider_credits"><i class="fas fa-list-ul mr-1"></i>Abrir em Créditos de fornecedores</a>
        <a class="btn btn-outline-secondary" href="${base()}/financial/provider_credits/create?fornecedor=${encodeURIComponent(f.codigo)}"><i class="fas fa-plus mr-1"></i>Novo lançamento</a>`);
    // A tela abre com o extrato do fornecedor, todas as datas
    $m.find("#credito_abrir_tela").on("click", () => {
        try {
            sessionStorage.setItem("creditos_fornecedores_filtros", JSON.stringify({ fornecedor: String(f.codigo), fornecedor_texto: `${f.codigo} - ${nomeDe(f)}`, data_inicial: "", data_final: "" }));
            sessionStorage.removeItem("creditos_fornecedores_filtro_avancado");
        } catch (e) { /* armazenamento indisponível */ }
    });
    listaPaginada({
        $m, url: `/fornecedor/${encodeURIComponent(f.codigo)}/credito`, vazio: "Nenhum lançamento de crédito.",
        cabecalho: [["Data"], ["Tipo"], ["Histórico"], ["Valor", 1]],
        resumo: (d) => `Saldo: <strong class="${d.saldo < 0 ? "text-danger" : ""}">${moeda(d.saldo)}</strong> · ${d.total.toLocaleString("pt-BR")} lançamento${d.total === 1 ? "" : "s"}`,
        desenhar: (x) => `<tr><td class="text-nowrap">${dataBr(x.data)}</td>
            <td>${x.tipo === "D" ? '<span class="badge badge-warning">Débito</span>' : '<span class="badge badge-success">Crédito</span>'}</td>
            <td style="white-space:pre-line">${escapar(x.historico)}</td>
            <td class="text-right grid-numero${x.tipo === "D" ? " text-danger" : ""}">${x.tipo === "D" ? "-" : ""}${moeda(x.valor)}</td></tr>`,
    });
}

/** Produtos ou serviços comprados: busca, período e agrupar por item ou cada compra. */
function compras(f, tipo) {
    const servicos = tipo === "servicos";
    const $m = janela(servicos ? "Serviços comprados" : "Produtos comprados", `${titulo(f)} · itens das notas de compra`);
    let agrupar = true;
    const filtros = `
        <div class="tela-filtros filtros-janela mb-2">
            <div class="form-group mb-0"><label for="ac_texto">Buscar</label><input type="search" id="ac_texto" class="form-control ac-filtro-texto" placeholder="${servicos ? "Serviço ou código" : "Produto, código ou nº do fabricante"}" autocomplete="off"></div>
            <div class="form-group mb-0"><label for="ac_inicial">De</label><input type="date" id="ac_inicial" class="form-control ac-filtro"></div>
            <div class="form-group mb-0"><label for="ac_final">Até</label><input type="date" id="ac_final" class="form-control ac-filtro"></div>
            <div class="form-group mb-0"><label class="d-block">&nbsp;</label>
                <div class="pilulas"><button type="button" class="btn btn-sm btn-secondary" data-agrupar="1">Por ${servicos ? "serviço" : "produto"}</button><button type="button" class="btn btn-sm btn-outline-secondary" data-agrupar="0">Cada compra</button></div>
            </div>
        </div>`;
    const nota = (x) => `<a href="${base()}/financial/billings/view/${x.nota_codigo}" target="_blank" rel="noopener">NF ${escapar(x.nota)}</a>`;
    const montar = () => listaPaginada({
        $m, filtros, url: `/fornecedor/${encodeURIComponent(f.codigo)}/compras?tipo=${tipo}`,
        vazio: servicos ? "Nenhum serviço comprado nestes filtros." : "Nenhum produto comprado nestes filtros.",
        params: () => ({ agrupar: agrupar ? 1 : 0, texto: $m.find("#ac_texto").val() || "", data_inicial: $m.find("#ac_inicial").val() || "", data_final: $m.find("#ac_final").val() || "" }),
        cabecalho: agrupar
            ? [[servicos ? "Serviço" : "Produto"], ["Compras", 1], ["Quantidade", 1], ["Último preço", 1], ["Total", 1], ["Última compra"]]
            : [["Data"], [servicos ? "Serviço" : "Produto"], ["Quantidade", 1], ["Unitário", 1], ["Total", 1], ["Nota"]],
        resumo: (d) => `${d.total.toLocaleString("pt-BR")} ${agrupar ? (servicos ? "serviços" : "produtos") : "compras"}`,
        desenhar: (x) => (agrupar
            ? `<tr><td><div class="grid-titulo">${escapar(x.descricao)}</div><div class="grid-subtitulo">Cód. ${escapar(x.codigo_exibido || x.codigo)}${x.unidade ? ` · ${escapar(x.unidade)}` : ""}</div></td>
                <td class="text-right grid-numero">${x.compras}</td><td class="text-right grid-numero">${qtd(x.quantidade)}${x.unidade ? ` ${escapar(x.unidade)}` : ""}</td>
                <td class="text-right grid-numero">${moeda(x.ultimo_preco)}${x.unidade ? `<div class="grid-subtitulo">por ${escapar(x.unidade)}</div>` : ""}</td><td class="text-right grid-numero">${moeda(x.valor)}</td><td class="text-nowrap">${dataBr(x.ultima)}</td></tr>`
            : `<tr><td class="text-nowrap">${dataBr(x.data)}</td><td><div class="grid-titulo">${escapar(x.descricao)}</div><div class="grid-subtitulo">Cód. ${escapar(x.codigo_exibido || x.codigo)}</div></td>
                <td class="text-right grid-numero">${qtdUnidade(x)}</td><td class="text-right grid-numero">${moeda(x.unitario)}</td>
                <td class="text-right grid-numero">${moeda(x.valor)}</td><td class="text-nowrap">${nota(x)}</td></tr>`),
    });
    let lista = montar();
    // Trocar o agrupamento muda o cabeçalho: a lista é montada de novo, mantendo o que foi digitado
    $m.on("click", "[data-agrupar]", function () {
        const valores = { texto: $m.find("#ac_texto").val(), inicial: $m.find("#ac_inicial").val(), final: $m.find("#ac_final").val() };
        agrupar = $(this).data("agrupar") === 1;
        $m.off("click", ".ac-mais").off("input", ".ac-filtro-texto").off("change", ".ac-filtro");
        lista = montar();
        $m.find("#ac_texto").val(valores.texto);
        $m.find("#ac_inicial").val(valores.inicial);
        $m.find("#ac_final").val(valores.final);
        $m.find("[data-agrupar]").each(function () { const ativo = ($(this).data("agrupar") === 1) === agrupar; $(this).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo); });
        lista.recarregar();
    });
    $m.on("shown.bs.modal", () => $m.find("#ac_texto").trigger("focus"));
}

function vinculados(f) {
    const $m = janela("Produtos vinculados", `${titulo(f)} · produtos com código no fornecedor`);
    listaPaginada({
        $m, url: `/fornecedor/${encodeURIComponent(f.codigo)}/vinculados`, vazio: "Nenhum produto vinculado a este fornecedor.",
        filtros: '<div class="form-group mb-2"><label for="ac_texto_v">Buscar</label><input type="search" id="ac_texto_v" class="form-control ac-filtro-texto" placeholder="Produto, código ou código no fornecedor" autocomplete="off"></div>',
        params: () => ({ texto: $m.find("#ac_texto_v").val() || "" }),
        cabecalho: [["Produto"], ["Código no fornecedor"], ["Última compra"], ["Último custo", 1], ["Situação"]],
        resumo: (d) => `${d.total.toLocaleString("pt-BR")} produto${d.total === 1 ? "" : "s"}`,
        desenhar: (x) => `<tr><td><div class="grid-titulo">${escapar(x.descricao)}</div><div class="grid-subtitulo">Cód. ${escapar(x.produto)}${x.referencia ? ` · Ref. ${escapar(x.referencia)}` : ""}</div></td>
            <td class="grid-numero">${escapar(x.codigo_fornecedor || "")}</td><td class="text-nowrap">${dataBr(x.ultima_compra) || "—"}</td>
            <td class="text-right grid-numero">${x.ultimo_custo === null ? '<i class="fas fa-lock text-muted" title="Sem a permissão Visualizar custos (009.11)"></i>' : `${moeda(x.ultimo_custo)}${x.unidade ? ` / ${escapar(x.unidade)}` : ""}`}</td>
            <td>${x.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'}</td></tr>`,
    });
    $m.on("shown.bs.modal", () => $m.find("#ac_texto_v").trigger("focus"));
}

/** Contatos do fornecedor (janela "Contatos" do desktop): ligar, WhatsApp e e-mail; a edição fica no cadastro. */
async function contatos(f) {
    const $m = janela("Contatos", `${titulo(f)} · pessoas com quem falar no fornecedor`, "modal-lg");
    $m.find(".modal-footer").prepend(`<a class="btn btn-outline-primary mr-auto" ${linkPermitido(`${base()}/general/providers/edit/${encodeURIComponent(f.codigo)}#contatos`, "alterar")}><i class="fas fa-pen mr-1"></i>Editar contatos</a>`);
    let d;
    try { d = await consultar(`/fornecedor/${encodeURIComponent(f.codigo)}/contatos`); } catch (r) { return falhou($m, r); }
    const fone = (t) => (digitos(t) && !/^0+$/.test(digitos(t)) ? String(t).trim() : "");
    const ligar = (t) => (fone(t) ? `<a href="tel:${digitos(t)}">${escapar(fone(t))}</a>` : "");
    const whats = (t) => (digitos(t).length === 11 ? ` <a href="https://wa.me/55${digitos(t)}" target="_blank" rel="noopener" title="Conversar no WhatsApp"><i class="fab fa-whatsapp text-success"></i></a>` : "");
    const email = (e) => (textoValido(e) ? `<a href="mailto:${escapar(e)}">${escapar(e)}</a>` : "");
    const cad = d.cadastro || {};
    const geral = [ligar(cad.telefone), fone(cad.celular) ? ligar(cad.celular) + whats(cad.celular) : "", fone(cad.fax) ? `fax ${escapar(fone(cad.fax))}` : "", email(cad.email)].filter(Boolean);
    const itens = d.data.map((c) => cartao(
        `<strong>${escapar(c.nome)}</strong>${c.setor ? `<span class="grid-subtitulo">${escapar(c.setor)}</span>` : ""}`,
        [
            [ligar(c.telefone) + (c.ramal ? ` <span class="text-muted">r. ${escapar(c.ramal)}</span>` : ""), fone(c.celular) ? ligar(c.celular) + whats(c.celular) : "", fone(c.fax) ? `fax ${escapar(fone(c.fax))}` : "", email(c.email)].filter(Boolean).join(" · "),
            c.observacoes ? `<div class="small text-muted" style="white-space:pre-line">${escapar(c.observacoes)}</div>` : "",
        ].filter(Boolean).join(""),
    ));
    $m.find(".modal-body").html(`
        ${geral.length ? `<div class="tela-resumo mb-2">Cadastro: ${geral.join(" · ")}</div>` : ""}
        ${itens.join("") || '<p class="text-muted mb-0">Nenhum contato cadastrado. Inclua em Editar contatos.</p>'}`);
}

/**
 * "Agrupar/desagrupar proprietário na chamada de capital" do desktop: pergunta conforme a situação atual (que vem da
 * prévia ou é consultada agora) e grava a outra. Avisa a tela (evento fornecedor:atualizado) para recarregar a prévia.
 */
async function chamadaCapital(f) {
    let atual = f.agrup_chamadacap;
    if (atual !== "S" && atual !== "N") {
        try { atual = (await consultar(`/fornecedor/${encodeURIComponent(f.codigo)}/resumo`)).agrup_chamadacap; } catch (r) { return avisarErroApi(r, "Não foi possível consultar o fornecedor"); }
    }
    const agrupar = atual === "S" ? "N" : "S";
    const confirmacao = await Swal.fire({
        icon: "question",
        title: agrupar === "S" ? "Agrupar na chamada de capital" : "Desagrupar na chamada de capital",
        html: `<p class="mb-2">${titulo(f)}</p><p class="mb-0">${agrupar === "S"
            ? "Deseja <b>agrupar</b> os imóveis deste proprietário num só faturamento da chamada de capital?"
            : "Deseja <b>desagrupar</b> os imóveis deste proprietário? Cada imóvel passa a ter o próprio faturamento na chamada de capital."}</p>`,
        showCancelButton: true, focusCancel: true,
        confirmButtonText: agrupar === "S" ? "Agrupar" : "Desagrupar", cancelButtonText: "Cancelar",
    });
    if (!confirmacao.isConfirmed) return;
    const r = await api_requisicao("PUT", `/fornecedor/${encodeURIComponent(f.codigo)}/chamada-capital`, { agrupar });
    if (!r.ok) return avisarErroApi(r, "Não foi possível alterar o agrupamento");
    lembrar({ codigo: f.codigo, agrup_chamadacap: agrupar });
    toastr["success"](r.mensagem || "Agrupamento alterado.");
    $(document).trigger("fornecedor:atualizado", [String(f.codigo)]);
}

export function ligarAcoesFornecedor() {
    $(document).on("click", "[data-acao-fornecedor]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-fornecedor");
        const f = fornecedores.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        switch (acao) {
            case "credito": credito(f); break;
            case "mercos": abrirVinculoMercos("fornecedor", f.codigo, nomeDe(f)); break;
            case "produtos": case "servicos": compras(f, acao); break;
            case "vinculados": vinculados(f); break;
            case "saldos": abrirSaldos({ subtitulo: `${titulo(f)} · remessas e retornos de produtos com o fornecedor`, url: `/fornecedor/${encodeURIComponent(f.codigo)}/saldos` }); break;
            case "contatos": contatos(f); break;
            case "pagar": case "notas": case "compras": case "pedidos": atalho(f, acao); break;
            case "whatsapp": case "mapa": case "rota": contato(f, acao); break;
            case "chamada-capital": chamadaCapital(f); break;
            case "novo-cliente": location.href = `${base()}/general/clients/create?fornecedor=${encodeURIComponent(f.codigo)}`; break;
            default: break;
        }
    });
}

export { consultar, falhou, tabela };
