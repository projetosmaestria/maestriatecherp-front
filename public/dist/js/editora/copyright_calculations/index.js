import { iniciarListagem, preencherSelect } from "../listagem.js";
import { confirmarEGravar, contar, selo, percentual, semPermissao } from "../comum.js";
import { iniciarNovaApuracao } from "./nova.js";
import { iniciarRelatorioItens } from "./relatorio.js";
import { tabelaDe } from "../relatorio.js";
import { criarPainelDetalhe } from "../../helpers/painel_detalhe.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, itensMenu, janela, falhou } from "../../helpers/acoes_registro.js";

/* Editora > Direitos autorais > Apuração (SAX desktop: ufrmApuracaoDireitosAutorais.pas). API /editora/apuracao_direitos. */

const ROTA = "/editora/apuracao_direitos";
const COLUNAS_ITENS = [["Nota", "numero_nf", "inteiro"], ["Emissão", "emissao", "data"], ["Produto", "produto_nome"], ["Autor", "autor_nome"], ["Documento", "documento"], ["Parcela", "parcela", "inteiro"], ["Recebida", "recebida_texto"],
    ["Base", "base", "valor"], ["%", "percentual_texto"], ["Direitos", "valor", "valor"]];
const periodo = (r) => `${dataBr(r.inicio)} a ${dataBr(r.fim)}`;
const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const situacao = (r) => (Number(r.pendentes) < Number(r.itens) ? selo(Number(r.pendentes) ? "Comissão em parte" : "Com comissão", "success") : selo("Sem comissão", "warning"));

function menu(r) {
    const usada = Number(r.pendentes) < Number(r.itens) ? "Já há comissão com itens desta apuração. Exclua a comissão antes." : "";
    return itensMenu([
        ["Apuração", [["itens", "fa-list", "Ver os itens", { permissao: "ver" }], ["refazer", "fa-sync-alt", "Refazer o cálculo", { indisponivel: usada }], ["excluir", "fa-trash", "Excluir", { indisponivel: usada }]]],
    ], { atributo: "acao-apuracao", codigo: r.codigo });
}

const desenhos = {
    apuracao: (r) => `<div class="grid-titulo">${escapar(r.descricao || `Apuração ${r.codigo}`)}</div><div class="grid-subtitulo">${escapar(r.produto_nome || "Todos os produtos")}</div>`,
    situacao,
};

async function carregar(codigo) {
    const r = await api_requisicao("GET", `${ROTA}/${codigo}`);
    if (!r.ok) throw r;
    return r.dados;
}

function desenharPrevia(d) {
    const porAutor = new Map();
    d.itens_apurados.forEach((i) => porAutor.set(i.autor_nome, (porAutor.get(i.autor_nome) || 0) + Number(i.valor)));
    const autores = [...porAutor].sort((a, b) => b[1] - a[1]).map(([nome, valor]) => linha(escapar(nome), `<span class="grid-numero">${moeda(valor)}</span>`)).join("");
    return {
        titulo: escapar(d.descricao || `Apuração ${d.codigo}`),
        subtitulo: `Apuração ${escapar(d.codigo)} · ${periodo(d)}<br>${situacao(d)}`,
        corpo: `
            <section class="pd-secao"><h3>Apuração</h3>
                ${linha("Empresa", escapar(d.empresa_nome || d.empresa))}
                ${linha("Produto", escapar(d.produto_nome || "Todos"))}
                ${linha("Gravada em", dataBr(d.data_cadastro))}
                ${linha("Itens", contar(d.totais.itens, "item", "itens"))}
                ${linha("Base de cálculo", `<span class="grid-numero">${moeda(d.totais.base)}</span>`)}
                ${linha("<strong>Direitos</strong>", `<strong class="grid-numero">${moeda(d.totais.valor)}</strong>`)}
                ${linha("De parcelas recebidas", `<span class="grid-numero">${moeda(d.totais.recebido)}</span>`)}
                ${linha("De parcelas em aberto", `<span class="grid-numero">${moeda(d.totais.aberto)}</span>`)}
            </section>
            <section class="pd-secao"><h3>Direitos por autor</h3>${autores || '<p class="text-muted mb-0">Nenhum item.</p>'}</section>`,
        rodape: `<button type="button" class="btn btn-primary" data-acao-apuracao="itens" data-codigo="${escapar(d.codigo)}"><i class="fas fa-list mr-1"></i>Ver os itens</button>
            <div class="btn-group dropup w-100"><button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${menu(d)}</div></div>`,
    };
}

async function verItens(codigo) {
    const $m = janela(`Itens da apuração ${escapar(codigo)}`, "Uma linha por parcela, produto e autor");
    let d;
    try { d = await carregar(codigo); } catch (r) { return falhou($m, r); }
    const itens = d.itens_apurados.map((i) => ({ ...i, recebida_texto: i.recebido === "S" ? "Sim" : "Não", percentual_texto: percentual(i.percentual) }));
    $m.find(".modal-body").html(`<div class="tela-resumo mb-2">${contar(d.totais.itens, "item", "itens")} · base ${moeda(d.totais.base)} · direitos ${moeda(d.totais.valor)}</div>${tabelaDe(COLUNAS_ITENS, itens, { vazio: "Esta apuração não tem itens." })}`);
}

/** Itens da mesma parcela, produto e autor em mais de uma apuração: a lista e a limpeza. */
async function verRepetidos(aoConcluir) {
    const r = await api_requisicao("GET", `${ROTA}/duplicadas`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível procurar os itens repetidos");
    if (!r.dados.total) return Swal.fire({ icon: "success", title: "Nenhum item repetido", text: "Nenhuma parcela entrou em mais de uma apuração para o mesmo produto e autor." });
    const $m = janela("Itens repetidos", "A mesma parcela, produto e autor em mais de uma apuração", "modal-lg");
    const colunas = [["Apuração", "apuracao", "inteiro"], ["Nota", "numero_nf", "inteiro"], ["Documento", "documento"], ["Parcela", "parcela", "inteiro"], ["Produto", "produto_nome"], ["Autor", "autor_nome"], ["Direitos", "valor", "valor"]];
    $m.find(".modal-body").html(`<p>${contar(r.dados.total, "item repete outro já apurado", "itens repetem outros já apurados")}. Ao remover, fica um de cada; os que já têm comissão não são removidos.</p>${tabelaDe(colunas, r.dados.data)}`);
    $m.find(".modal-footer").append('<button type="button" class="btn btn-danger" id="remover_repetidos"><i class="fas fa-trash mr-1"></i> Remover repetidos</button>');
    $m.on("click", "#remover_repetidos", async () => {
        if (semPermissao("excluir")) return;
        const feito = await confirmarEGravar({
            titulo: "Remover os itens repetidos?", html: "Fica um item de cada parcela, produto e autor.", botao: "Remover", perigo: true, metodo: "DELETE", rota: `${ROTA}/duplicadas`, falha: "Não foi possível remover",
        });
        if (feito) { $m.modal("hide"); aoConcluir(); }
    });
}

async function iniciar() {
    const painel = criarPainelDetalhe({ chave: "editora_apuracoes", carregar, desenhar: desenharPrevia });
    const lista = await iniciarListagem({
        tela: "editora_apuracoes", rota: ROTA, pagina: "copyright_calculations", nomes: { um: "apuração", varios: "apurações", titulo: "Apurações de direitos autorais" },
        filtros: ["situacao", "empresa"], preencher: (o) => preencherSelect("#filtro_empresa", o.empresa), desenhos, prioridades: { descricao: 1, valor: 3 }, menu,
        previa: { painel, abrir: verItens },
    });
    const aposGravar = () => { lista.recarregar({ manterPagina: true }); if (painel.aberto()) painel.abrir(painel.atual()); };

    const acoes = {
        itens: verItens,
        refazer: async (codigo) => {
            if (await confirmarEGravar({ titulo: "Refazer o cálculo?", html: `Os itens da apuração <b>${escapar(codigo)}</b> são apagados e calculados de novo com as notas e os percentuais de hoje.`, botao: "Refazer", metodo: "POST", rota: `${ROTA}/${codigo}/refazer`, falha: "Não foi possível refazer" })) aposGravar();
        },
        excluir: async (codigo) => {
            if (!(await confirmarEGravar({ titulo: "Excluir a apuração?", html: `A apuração <b>${escapar(codigo)}</b> e os itens dela são excluídos.`, botao: "Excluir", perigo: true, metodo: "DELETE", rota: `${ROTA}/${codigo}`, falha: "Não foi possível excluir" }))) return;
            if (painel.aberto() && String(painel.atual()) === String(codigo)) painel.fechar();
            lista.recarregar({ manterPagina: true });
        },
    };
    $(document).on("click", "[data-acao-apuracao][data-codigo]", function (e) {
        e.preventDefault();
        acoes[this.dataset.acaoApuracao](this.dataset.codigo);
    });
    $("#btnRepetidos").on("click", () => verRepetidos(aposGravar));
    iniciarNovaApuracao({ empresas: $("#filtro_empresa option:not(:first)").toArray(), aoGravar: (codigo) => { lista.recarregar(); if (codigo) painel.abrir(codigo); } });
    iniciarRelatorioItens();

    const daUrl = new URLSearchParams(location.search).get("abrir"); // vinda do Log de usuário
    if (/^\d+$/.test(daUrl || "")) painel.abrir(daUrl);
}

iniciar();
