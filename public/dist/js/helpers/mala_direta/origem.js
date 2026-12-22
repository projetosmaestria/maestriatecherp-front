import { buscarVenda, textoVenda } from "../buscas/venda.js";
import { buscarNota, textoNota } from "../buscas/nota.js";
import { escapar, opcao, opcoesDe, comSelect2, comSegmentos, inteiroEntre, decimalOu, MAX_DADOS, NOME_DOCUMENTO } from "./comum.js";

/*
 * Origem das linhas nas malas diretas de grades e de séries/lotes: o cadastro (com os filtros de grupo, subgrupo, marca,
 * situação e indexado) ou um documento, como os radios do desktop. A view é param/mailing/origem.php.
 *
 *   prepararOrigem(opcoes)         preenche os selects e liga a escolha do documento
 *   camposDaOrigem(opcoes)         filtros para criarFiltros (./filtros.js)
 *   validarOrigem(filtros)         mensagem quando falta o documento
 *   registrosDaOrigem(marcadas)    linhas marcadas no formato de POST /etiquetas/gerar
 *   camposAvulsos(opcoes) / lerAvulsos(opcoes)   quantidade, cópias e dados da linha acrescentada à mão
 */

const DOCUMENTOS = {
    ORCAMENTO: { rotulo: "Número do orçamento", falta: "Informe o número do orçamento.", buscar: (c) => buscarVenda({ tela: "orcamentos", titulo: "Itens do orçamento", ...c }), texto: (r) => textoVenda(r, "orcamentos") },
    PEDIDO: { rotulo: "Número do pedido", falta: "Informe o número do pedido.", buscar: (c) => buscarVenda({ tela: "pedidos", titulo: "Itens do pedido", ...c }), texto: (r) => textoVenda(r, "pedidos") },
    // A nota é escolhida na busca: o código interno não é o número da NF
    FATURAMENTO: { rotulo: "Nota fiscal de saída", falta: "Escolha a nota fiscal de saída.", soBusca: true, buscar: (c) => buscarNota({ titulo: "Itens da nota de saída", ...c }), texto: textoNota },
    LOTE_MONTAGEM: { rotulo: "Código do lote de montagem", falta: "Informe o código do lote de montagem." },
};

const documentoAtual = () => DOCUMENTOS[$("#filtro_origem").val()] || null;
const doCadastro = () => !documentoAtual();
// Como o desktop: na nota, uma etiqueta por unidade; nas outras origens, o número fixo
const copiasPadrao = () => ($("#filtro_origem").val() === "FATURAMENTO" ? "QUANTIDADE_ITEM" : "FIXO");

function definirDocumento(codigo, texto) {
    $("#filtro_documento_texto").val(texto);
    $("#filtro_documento").val(codigo).trigger("change");
}

function procurarDocumento() {
    const doc = documentoAtual();
    if (!doc) return;
    if (!doc.buscar) {
        $("#filtro_documento_texto").trigger("focus");
        return;
    }
    doc.buscar({
        aoSelecionar: (r) => definirDocumento(r.codigo, doc.texto(r)),
        aoLimpar: () => definirDocumento("", ""),
        temValor: () => !!$("#filtro_documento").val(),
    });
}

/** Mostra os campos da origem escolhida e as cópias que ela aceita (pela quantidade do item, só nos documentos). */
function aplicarOrigem(opcoes) {
    const doc = documentoAtual();
    $(".grupo-cadastro").toggleClass("d-none", !!doc);
    $(".grupo-documento").toggleClass("d-none", !doc);
    if (doc) {
        $("#rotulo_documento").text(doc.rotulo);
        $("#filtro_documento_texto").prop("readonly", !!doc.soBusca).attr("placeholder", doc.soBusca ? "Clique para procurar a nota" : doc.buscar ? "Digite o número ou procure" : "Digite o código");
        $("#btnBuscarDocumento").toggleClass("d-none", !doc.buscar);
    }
    $("#filtro_copias").html(opcoesDe(opcoes.copias.filter((c) => doc || c.valor === "FIXO"))).val(copiasPadrao());
    aplicarCopias();
}

const aplicarCopias = () => $("#filtro_copias_fixo").toggleClass("d-none", $("#filtro_copias").val() !== "FIXO");

function preencherSubgrupos(opcoes) {
    const grupo = opcoes.grupos.find((g) => String(g.codigo) === String($("#filtro_grupo").val()));
    const atual = $("#filtro_subgrupo").val();
    $("#filtro_subgrupo").html(opcao("", "Todos") + opcoesDe(grupo && grupo.subgrupos)).prop("disabled", !grupo);
    $("#filtro_subgrupo").val(grupo && grupo.subgrupos.some((s) => String(s.codigo) === String(atual)) ? atual : "").trigger("change.select2");
}

export function prepararOrigem(opcoes) {
    $("#filtro_origem").html(opcoesDe(opcoes.origens));
    $("#filtro_copias").html(opcoesDe(opcoes.copias));
    $("#filtro_copias_fixo").attr("max", opcoes.max_copias);
    comSegmentos("#filtro_situacao", opcoes.situacoes);
    comSegmentos("#filtro_indexado", opcoes.indexados);
    $("#filtro_ordem").html(opcoesDe(opcoes.ordens));
    $("#filtro_grupo").append(opcoesDe(opcoes.grupos));
    $("#filtro_marca").append(opcoesDe(opcoes.marcas));
    comSelect2("#filtro_grupo, #filtro_subgrupo", "Todos");
    comSelect2("#filtro_marca", "Todas");

    // Trocar a origem descarta o documento da anterior
    $("#filtro_origem").on("change", () => $("#filtro_documento, #filtro_documento_texto").val(""));
    $("#btnBuscarDocumento").on("click", procurarDocumento);
    $("#filtro_documento_texto").on("click", () => { if ((documentoAtual() || {}).soBusca) procurarDocumento(); });
    $("#filtro_documento_texto").on("input", function () {
        this.value = this.value.replace(/\D/g, "").slice(0, 10);
        $("#filtro_documento").val(this.value).trigger("change");
    });
}

export function camposDaOrigem(opcoes) {
    const doDocumento = () => !doCadastro();
    const comTexto = (nome) => (texto, valor) => (valor === "TODOS" ? "" : `${nome}: ${texto}`);
    return [
        { nome: "origem", padrao: "CADASTRO", aplicar: () => aplicarOrigem(opcoes), descrever: (texto, valor) => (valor === "CADASTRO" ? "" : texto) },
        { nome: "documento", ativo: doDocumento, descrever: (texto) => texto },
        { nome: "texto", ativo: doCadastro, descrever: (texto) => `Busca: "${texto}"` },
        { nome: "grupo", mais: true, ativo: doCadastro, aplicar: () => preencherSubgrupos(opcoes), descrever: (texto) => `Grupo ${texto}` },
        { nome: "subgrupo", mais: true, ativo: doCadastro, descrever: (texto) => `Subgrupo ${texto}` },
        { nome: "marca", mais: true, ativo: doCadastro, descrever: (texto) => `Marca ${texto}` },
        { nome: "situacao", padrao: "TODOS", mais: true, ativo: doCadastro, descrever: (texto, valor) => (valor === "TODOS" ? "" : texto) },
        { nome: "indexado", padrao: "TODOS", mais: true, ativo: doCadastro, descrever: comTexto("Indexado") },
        { nome: "ordem", padrao: "DESCRICAO", mais: true, ativo: doCadastro },
        { nome: "copias", padrao: copiasPadrao, aplicar: aplicarCopias, descrever: (texto, valor) => (valor === "FIXO" ? "" : `Cópias: ${texto.toLowerCase()}`) },
        { nome: "copias_fixo", padrao: 1, ativo: () => $("#filtro_copias").val() === "FIXO", descrever: (texto, valor) => `Cópias: ${valor} por linha` },
    ];
}

export function validarOrigem(filtros) {
    const doc = DOCUMENTOS[filtros.origem];
    return doc && !filtros.documento ? doc.falta : "";
}

export const registrosDaOrigem = (marcadas) => marcadas.map(({ linha, digitado }) => ({
    id: linha.id,
    copias: digitado.copias,
    quantidade: digitado.quantidade,
    dados_adicionais: digitado.dados,
    documento: linha.documento ? { origem: linha.documento.origem, id: linha.documento.id, item: linha.documento.item } : null,
}));

/** Célula da coluna Documento ("Pedido 123 · item 2"); as grades de uma nota vêm somadas, sem item. */
export const celulaDocumento = ({ documento: d }) => (d ? escapar(`${NOME_DOCUMENTO[d.origem] || d.origem} ${d.numero ?? ""}${d.item ? ` · item ${d.item}` : ""}`) : "");

export const camposAvulsos = (opcoes) => `
    <div class="form-group col-6"><label for="la_quantidade">Quantidade</label><input type="text" id="la_quantidade" class="form-control" value="1" inputmode="decimal" maxlength="12"></div>
    <div class="form-group col-6"><label for="la_copias">Cópias</label><input type="number" id="la_copias" class="form-control" value="1" min="1" max="${opcoes.max_copias}"></div>
    <div class="form-group col-12"><label for="la_dados">Dados adicionais</label><input type="text" id="la_dados" class="form-control" maxlength="${MAX_DADOS}"></div>`;

/** Valores da linha avulsa, ou null (com a mensagem na janela) quando a quantidade é inválida. */
export function lerAvulsos(opcoes) {
    const quantidade = decimalOu($("#la_quantidade").val(), null);
    if (quantidade === null) {
        Swal.showValidationMessage("Quantidade inválida.");
        return null;
    }
    return { quantidade, copias: inteiroEntre($("#la_copias").val(), 1, opcoes.max_copias, 1), dados_adicionais: String($("#la_dados").val() || "").slice(0, MAX_DADOS) };
}
