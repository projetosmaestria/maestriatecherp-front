import { iniciarListagem, preencherSelect } from "../listagem.js";
import { confirmarEGravar, contar, selo, percentual } from "../comum.js";
import { quadros, tabelaDe } from "../relatorio.js";
import { camposDePagamento } from "./pagamento.js";
import { iniciarNovaComissao } from "./nova.js";
import { acoesDoLote } from "./lote.js";
import { criarPainelDetalhe } from "../../helpers/painel_detalhe.js";
import { campoDeBusca } from "../../helpers/mala_direta/filtros.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { api_requisicao } from "../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, itensMenu, janela, falhou } from "../../helpers/acoes_registro.js";

/* Editora > Direitos autorais > Comissão (SAX desktop: ufrmComissaoDireitosAutorais.pas). API /editora/comissao_direitos. */

const ROTA = "/editora/comissao_direitos";
const SITUACOES = { ABERTA: ["Não finalizada", "warning"], A_PAGAR: ["A pagar", "info"], PAGA: ["Paga", "success"] };
const COLUNAS_ITENS = [["Nota", "numero_nf", "inteiro"], ["Emissão", "emissao", "data"], ["Cliente", "cliente_nome"], ["Documento", "documento"], ["Parcela", "parcela", "inteiro"], ["Vencimento", "vencimento", "data"], ["Recebida", "recebido_texto"], ["Base", "base", "valor"], ["%", "percentual_texto"], ["Direitos", "valor", "valor"]];
const COLUNAS_DESPESAS = [["Título", "titulo", "inteiro"], ["Documento", "documento"], ["Fornecedor", "fornecedor"], ["Vencimento", "vencimento", "data"], ["Pagamento", "pagamento", "data"], ["Valor", "valor", "valor"]];

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const dinheiro = (rotulo, valor) => (Number(valor) ? linha(rotulo, `<span class="grid-numero">${moeda(valor)}</span>`) : "");
const situacao = (r) => selo(...(SITUACOES[r.situacao] || [r.situacao, "secondary"]));

function menu(r) {
    const finalizada = r.situacao !== "ABERTA";
    const jaFinalizado = finalizada ? "O lote já foi finalizado. Estorne a finalização antes." : "";
    return itensMenu([
        [`Lote ${escapar(r.lote)}`, [
            ["finalizar", "fa-check", "Finalizar e gerar os títulos", { indisponivel: finalizada ? "O lote já foi finalizado." : "" }],
            ["estornar", "fa-undo", "Estornar a finalização", { permissao: "excluir", indisponivel: finalizada ? "" : "O lote ainda não foi finalizado." }],
            ["ver-lote", "fa-filter", "Ver só este lote"],
            ["excluir-lote", "fa-trash", "Excluir o lote", { permissao: "excluir", indisponivel: jaFinalizado }],
        ]],
        ["Comissão", [["itens", "fa-list", "Ver os itens"], ["pagamento", "fa-file-invoice-dollar", "Ver o título a pagar", { indisponivel: r.titulo ? "" : "O título é gerado quando o lote é finalizado." }], ["excluir", "fa-trash", "Excluir", { indisponivel: jaFinalizado }]]],
    ], { atributo: "acao-comissao", codigo: r.codigo });
}

const desenhos = {
    comissao: (r) => `<div class="grid-titulo">${escapar(r.autor_nome || `Autor ${r.autor}`)}</div><div class="grid-subtitulo">${escapar([r.produto_nome, r.projeto_nome, r.atividade_nome].filter(Boolean).join(" · "))}</div>`,
    situacao,
};

async function carregar(codigo) {
    const r = await api_requisicao("GET", `${ROTA}/${codigo}`);
    if (!r.ok) throw r;
    return r.dados;
}

function desenharPrevia(d) {
    return {
        titulo: escapar(d.autor_nome || `Autor ${d.autor}`),
        subtitulo: `Comissão ${escapar(d.codigo)} · lote ${escapar(d.lote)}<br>${situacao(d)}`,
        corpo: `
            <section class="pd-secao"><h3>Comissão</h3>
                ${linha("Produto", escapar(d.produto_nome))}${linha("Projeto", escapar(d.projeto_nome))}${linha("Atividade", escapar(d.atividade_nome))}
                ${dinheiro("Vendas", d.vendas)}${dinheiro("Despesas do projeto", d.despesas)}${dinheiro("Comissão", d.comissao)}
                ${dinheiro("IRRF", d.irrf)}${dinheiro("PIS", d.pis)}${dinheiro("COFINS", d.cofins)}${dinheiro("CSLL", d.csll)}
                ${linha("<strong>A pagar</strong>", `<strong class="grid-numero">${moeda(d.pagar)}</strong>`)}
            </section>
            <section class="pd-secao"><h3>Pagamento</h3>
                ${linha("Vencimento", dataBr(d.vencimento))}${linha("Competência", escapar(d.competencia))}${linha("Tipo de pagamento", escapar(d.tipo_pagamento_nome))}
                ${linha("Plano financeiro", escapar(d.plano_nome))}${linha("Centro de custo", escapar(d.centro_custo_nome))}
                ${linha("Título", d.titulo ? `${escapar(d.titulo)}${d.documento ? ` (${escapar(d.documento)})` : ""}` : "Gerado ao finalizar")}
                ${linha("Finalizado em", dataBr(d.finalizacao))}${linha("Finalizado por", escapar(d.responsavel))}${linha("Pago em", dataBr(d.pagamento))}
            </section>
            <section class="pd-secao"><h3>Itens</h3><p class="mb-0">${contar(d.itens.length, "parcela", "parcelas")} com base de ${moeda(d.totais.base)}.</p></section>`,
        rodape: `<button type="button" class="btn btn-primary" data-acao-comissao="itens" data-codigo="${escapar(d.codigo)}"><i class="fas fa-list mr-1"></i>Ver os itens</button>
            <div class="btn-group dropup w-100"><button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${menu(d)}</div></div>`,
    };
}

async function verItens(codigo) {
    const $m = janela(`Itens da comissão ${escapar(codigo)}`, "Parcelas das notas que formam a comissão");
    let d;
    try { d = await carregar(codigo); } catch (r) { return falhou($m, r); }
    const itens = d.itens.map((i) => ({ ...i, recebido_texto: i.recebido === "S" ? "Sim" : "Não", percentual_texto: percentual(i.percentual) }));
    $m.find("#titulo_acao_registro + .grid-subtitulo").text(`${d.autor_nome} · ${d.produto_nome}`);
    $m.find(".modal-body").html(`${tabelaDe(COLUNAS_ITENS, itens, { vazio: "Esta comissão não tem itens." })}${d.despesas_projeto.length ? `<h6 class="mt-3">Despesas do projeto descontadas</h6>${tabelaDe(COLUNAS_DESPESAS, d.despesas_projeto)}` : ""}`);
}

/** Título a pagar: abre o Contas a pagar no título. */
const verTitulo = (r) => { location.href = `${window.base_url || ""}/financial/payments/view/${encodeURIComponent(r.titulo)}`; };

function mostrarTotais({ total, totais }) {
    $("#totais_lista").toggleClass("d-none", !total || !totais);
    if (totais) $("#totais_lista").html(quadros([["Vendas", moeda(totais.vendas)], ["Comissões", moeda(totais.comissao)], ["A pagar", moeda(totais.pagar)], ["Já pago", moeda(totais.pago)]]));
}

/** Filtro de lote ou painel pedidos na URL (vindos do Log de usuário). */
function filtroDaUrl() {
    const url = new URLSearchParams(location.search);
    const lote = url.get("lote");
    if (/^\d+$/.test(lote || "")) sessionStorage.setItem("editora_comissoes_filtros", JSON.stringify({ valores: { lote }, textos: {} }));
    return /^\d+$/.test(url.get("abrir") || "") ? url.get("abrir") : null;
}

async function iniciar() {
    const abrirAoEntrar = filtroDaUrl();
    const painel = criarPainelDetalhe({ chave: "editora_comissoes", carregar, desenhar: desenharPrevia });
    campoDeBusca({ nome: "autor", buscar: buscarFornecedor, texto: textoFornecedor, titulo: "Filtrar pelo autor" });
    const [tipos, lista] = await Promise.all([
        api_requisicao("GET", "/tipo_recebimento/?limit=200&offset=0"),
        iniciarListagem({
            tela: "editora_comissoes", rota: ROTA, pagina: "copyright_commissions", nomes: { um: "comissão", varios: "comissões", titulo: "Comissões de direitos autorais" },
            filtros: ["situacao", "lote", "autor", "empresa"], preencher: (o) => preencherSelect("#filtro_empresa", o.empresa), desenhos, prioridades: { autor: 1, pagar: 3 }, menu, aoCarregar: mostrarTotais,
            previa: { painel, abrir: verItens },
        }),
    ]);
    const tiposDePagamento = ((tipos.ok && tipos.dados.data) || []).map((t) => ({ codigo: t.codigo, nome: t.nome || t.descricao || t.codigo }));
    const aposGravar = () => { lista.recarregar({ manterPagina: true }); if (painel.aberto()) painel.abrir(painel.atual()); };
    const fecharERecarregar = () => { painel.fechar(); lista.recarregar(); };
    const lote = acoesDoLote({ pagamento: camposDePagamento("fl", tiposDePagamento), aoConcluir: aposGravar, aoExcluir: fecharERecarregar });
    const filtrarLote = (numero) => { $("#filtro_lote").val(numero).trigger("change"); };

    const acoes = {
        itens: (r) => verItens(r.codigo),
        pagamento: verTitulo,
        finalizar: (r) => lote.finalizar(r.lote),
        estornar: (r) => lote.estornar(r.lote),
        "ver-lote": (r) => filtrarLote(r.lote),
        "excluir-lote": (r) => lote.excluir(r.lote),
        excluir: async (r) => {
            const feito = await confirmarEGravar({
                titulo: "Excluir a comissão?", html: `A comissão <b>${escapar(r.codigo)}</b> de ${escapar(r.autor_nome)} sai do lote ${escapar(r.lote)}. Os itens apurados continuam e podem entrar em outro lote.`, botao: "Excluir", perigo: true,
                metodo: "DELETE", rota: `${ROTA}/${r.codigo}`, falha: "Não foi possível excluir",
            });
            if (feito) fecharERecarregar();
        },
    };
    $(document).on("click", "[data-acao-comissao]", async function (e) {
        e.preventDefault();
        const { acaoComissao, codigo } = this.dataset;
        acoes[acaoComissao](lista.registro(codigo) || await carregar(codigo));
    });
    $("#btnRelatorioDetalhado").on("click", function () {
        if (!$(this).is("[data-sem-permissao]")) lista.exportar("pdf", { detalhes: "S" });
    });
    iniciarNovaComissao({
        empresas: $("#filtro_empresa option:not(:first)").toArray(), pagamento: camposDePagamento("co", tiposDePagamento),
        aoGravar: (d) => { if (d.lote) filtrarLote(d.lote); else lista.recarregar(); },
    });
    if (abrirAoEntrar) painel.abrir(abrirAoEntrar);
}

iniciar();
