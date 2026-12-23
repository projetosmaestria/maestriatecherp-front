import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { irParaEtapa, escapar, numero, plural } from "../utils/etapas.js";
import { criarEscolhaPedido, rotuloPedido } from "../utils/escolha_pedido.js";
import { lerPlanilha } from "./planilha.js";
import { desenharRevisao, resumoDaAnalise } from "./revisao.js";

/*
 * PPCP > Importador de estruturas (424.02; 009.02 para criar produtos e 009.03 para mudar os já cadastrados):
 * 1. pedido, 2. produto do pedido e planilha, 3. revisão do que será criado e substituído e 4. resultado.
 * A leitura fica em planilha.js e a revisão em revisao.js; a API confere e grava tudo ou nada.
 */
const AZUL = "#375265";
const TAMANHO_MAXIMO = 10 * 1024 * 1024;
let pedido = null;
let produtos = [];
let produto = null;
let leitura = null;
let analise = null;

const base = () => window.base_url || "";
const erroPlanilha = (texto) => { $("#erro_planilha").toggleClass("d-none", !texto).text(texto || ""); };
const corpo = () => ({ pedido_id: pedido.codigo, produto_pai_id: produto.codigo, itens: leitura.linhas });

async function abrirPedido(escolhido) {
    const r = await api_requisicao("GET", `/pedido/${encodeURIComponent(escolhido.codigo)}?tela=ppcp`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível abrir o pedido"); return; }
    if (!r.dados || !r.dados.codigo) { Swal.fire({ icon: "warning", title: "Pedido não encontrado", text: "O pedido foi excluído ou é de outro vendedor. Atualize a lista e escolha de novo.", confirmButtonColor: AZUL }); return; }
    produtos = ((r.dados && r.dados.produtos) || []).map((i) => ({ codigo: (i.produto || {}).codigo ?? i.produto_id, descricao: (i.produto || {}).descricao || "Item sem descrição", ref: (i.produto || {}).num_original || "", quantidade: i.quantidade, unidade: i.unidade || "UN" }));
    if (!produtos.length) { Swal.fire({ icon: "warning", title: "Pedido sem produtos", text: "Este pedido não tem produtos para receber a estrutura.", confirmButtonColor: AZUL }); return; }
    pedido = escolhido;
    leitura = null;
    $(".pedido-escolhido").html(rotuloPedido(pedido));
    $("#produtos_pedido").html(produtos.map((p, i) => `
        <label class="tn-opcao"><input type="radio" name="produto_pedido" value="${i}"${produtos.length === 1 ? " checked" : ""}>
            <span><span class="grid-titulo">${escapar(p.descricao)}</span><br><span class="grid-subtitulo">Cód. ${escapar(p.codigo)}${p.ref ? ` · Ref. ${escapar(p.ref)}` : ""} · ${numero(p.quantidade)} ${escapar(p.unidade)}</span></span></label>`).join(""));
    produto = produtos.length === 1 ? produtos[0] : null;
    erroPlanilha("");
    atualizarEnvio();
    irParaEtapa(2);
}

function atualizarEnvio() {
    $("#area_planilha").toggleClass("desativada", !produto);
    $("#arquivo_planilha").prop("disabled", !produto);
    $("#texto_planilha").text(produto ? "Arraste a planilha para cá ou toque para escolher o arquivo" : "Escolha antes o produto que vai receber a estrutura");
}

async function receberArquivo(arquivo) {
    $("#arquivo_planilha").val("");
    if (!arquivo || !produto) return;
    erroPlanilha("");
    if (!/\.xlsx?$/i.test(arquivo.name)) { erroPlanilha("Envie uma planilha do Excel (XLSX ou XLS)."); return; }
    if (arquivo.size > TAMANHO_MAXIMO) { erroPlanilha("A planilha passa de 10 MB. Retire imagens e abas que não são da estrutura."); return; }
    try {
        leitura = await lerPlanilha(arquivo);
    } catch (e) { erroPlanilha(e.message); return; }
    $("#nome_planilha").text(`${arquivo.name} · ${produto.descricao}`);
    analisar();
}

async function analisar() {
    const r = await api_requisicao("POST", "/prod_engenharia/importar/analisar", corpo());
    if (!r.ok) { avisarErroApi(r, "Não foi possível conferir a planilha"); return; }
    analise = r.dados;
    desenharRevisao($("#revisao"), analise, leitura.avisos);
    const s = resumoDaAnalise(analise);
    const muda = s.novos || s.estruturas.length || s.roteiros.length;
    $("#btnImportar").prop("disabled", !(analise.pode_gravar && muda && !analise.permissoes.length));
    irParaEtapa(3);
}

async function importar() {
    const s = resumoDaAnalise(analise);
    const partes = [s.novos && `criar ${plural(s.novos, "produto", "produtos")}`, s.estruturas.length && `gravar ${plural(s.estruturas.length, "estrutura", "estruturas")}`, s.roteiros.length && `gravar ${plural(s.roteiros.length, "roteiro", "roteiros")}`].filter(Boolean);
    const ok = await Swal.fire({
        icon: s.substituidos ? "warning" : "question", title: "Importar a estrutura?",
        text: `A importação vai ${partes.join(", ").replace(/, ([^,]*)$/, " e $1")}.${s.substituidos ? ` ${plural(s.substituidos, "cadastro atual será substituído", "cadastros atuais serão substituídos")}.` : ""}`,
        showCancelButton: true, confirmButtonColor: AZUL, confirmButtonText: "Importar", cancelButtonText: "Cancelar",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("POST", "/prod_engenharia/importar", corpo());
    if (!r.ok || !r.dados.success) { avisarErroApi(r, "Nada foi importado"); return; }
    mostrarResultado(r.dados);
}

function mostrarResultado(d) {
    const link = (codigo, texto) => `<a class="btn btn-sm btn-light border" href="${base()}/general/products/edit/${encodeURIComponent(codigo)}">${texto}</a>`;
    $("#resumo_resultado").text(`${plural(d.estruturas, "estrutura gravada", "estruturas gravadas")}, ${plural(d.roteiros, "roteiro gravado", "roteiros gravados")} e ${plural(d.produtos_criados.length, "produto criado", "produtos criados")}.`);
    $("#produtos_resultado").html(`<li class="tn-resultado"><div><div class="grid-titulo">${escapar(produto.descricao)}</div><div class="grid-subtitulo">Produto do pedido</div></div>${link(d.produto, "Abrir produto")}</li>${
        d.produtos_criados.map((p) => `<li class="tn-resultado"><div><div class="grid-titulo">${escapar(p.descricao)}</div><div class="grid-subtitulo">Produto criado: complete grupo, marca e dados fiscais</div></div>${link(p.codigo, "Completar cadastro")}</li>`).join("")}`);
    leitura = null;
    irParaEtapa(4);
    $("#titulo_resultado").trigger("focus");
}

criarEscolhaPedido({ chave: "importador_estruturas", aoEscolher: abrirPedido });
$("#produtos_pedido").on("change", "input", function () { produto = produtos[Number(this.value)]; erroPlanilha(""); atualizarEnvio(); });
$("#arquivo_planilha").on("change", function () { receberArquivo(this.files[0]); });
$("#area_planilha")
    .on("dragover", function (e) { e.preventDefault(); $(this).toggleClass("sobre", !!produto); })
    .on("dragleave drop", function () { $(this).removeClass("sobre"); })
    .on("drop", (e) => { e.preventDefault(); receberArquivo(e.originalEvent.dataTransfer.files[0]); });
$(".btn-trocar-pedido").on("click", () => irParaEtapa(1));
$("#btnOutraPlanilha").on("click", () => { leitura = null; irParaEtapa(2); });
$("#btnConferirDeNovo").on("click", analisar);
$("#btnImportar").on("click", importar);
window.addEventListener("beforeunload", (e) => { if (leitura) e.preventDefault(); });
