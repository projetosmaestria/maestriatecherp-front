import { buscarFornecedor, nomeFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { escapar } from "../utils/listagem.js";
import { lerNumero, formatarNumero } from "./numeros.js";

/*
 * Autores do produto (módulo Editora), como a aba Edição > Autores do SAX desktop: o autor é um fornecedor e cada um
 * tem o % de comissão de direitos autorais que a apuração da Editora usa. A seção só aparece com o módulo Editora
 * contratado (ou, sem ele, só para consulta quando o produto já tem autores gravados).
 */

let autores = [];
let leitura = false;
let aoAlterar = () => {};

function total() {
    return autores.reduce((s, a) => s + (Number(a.comissao) || 0), 0);
}

function linha(a, i) {
    const dis = leitura ? "disabled" : "";
    const id = (campo) => `au_${campo}_${i}`;
    const nome = a.autor ? `${a.autor} - ${nomeFornecedor(a)}${a.ativo === "N" ? " (inativo)" : ""}` : "";
    return `
        <div class="item-editavel" data-indice="${i}">
            <div class="row">
                <div class="col-12 col-md-8">
                    <div class="form-group">
                        <label for="${id("autor")}" class="obrigatorio">Autor</label>
                        <div class="input-group">
                            <input type="text" class="form-control campo-busca au-buscar" id="${id("autor")}" value="${escapar(nome)}" readonly placeholder="Escolha o autor (cadastro de fornecedores)" ${dis}>
                            ${leitura ? "" : `<div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary au-buscar" title="Buscar"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-danger au-remover" title="Remover autor"><i class="fas fa-trash-alt"></i></button>
                            </div>`}
                        </div>
                    </div>
                </div>
                <div class="col-12 col-md-4">
                    <div class="form-group">
                        <label for="${id("comissao")}">Comissão (%)</label>
                        <input type="text" class="form-control campo-numero au-comissao" data-casas="2" id="${id("comissao")}" inputmode="decimal" autocomplete="off" value="${escapar(formatarNumero(a.comissao || 0, 2))}" ${dis}>
                    </div>
                </div>
            </div>
        </div>`;
}

function desenharTotal() {
    const soma = total();
    $("#total_autores").text(autores.length ? `Comissão total: ${formatarNumero(soma, 2)}%` : "")
        .toggleClass("text-danger", soma > 100);
}

function desenhar() {
    $("#lista_autores").html(autores.length
        ? autores.map(linha).join("")
        : '<p class="text-muted mb-0">Nenhum autor vinculado.</p>');
    desenharTotal();
}

function escolher(i) {
    buscarFornecedor({
        titulo: "Autor do produto",
        aoSelecionar: (r) => {
            const a = autores[i];
            a.autor = Number(r.codigo);
            a.nome_fantasia = r.nome_fantasia ?? r.fantasia ?? "";
            a.razao_social = r.razao_social ?? r.nome ?? "";
            a.ativo = r.ativo;
            desenhar();
            aoAlterar();
            $(`#au_comissao_${i}`).trigger("focus").trigger("select");
        },
    });
}

/** Mostra a seção com o módulo Editora ou quando já há autores gravados (sem o módulo, só para consulta). */
export function iniciarAutores({ lista = [], editora = false, modo, alterou }) {
    autores = lista.map((a) => ({ ...a }));
    const visivel = editora || autores.length > 0;
    $("#bloco_autores").toggleClass("d-none", !visivel);
    if (!visivel) return;
    leitura = modo === "view" || !editora;
    aoAlterar = alterou || (() => {});
    if (!editora) $("#btn_adicionar_autor").remove();
    desenhar();
    if (leitura) return;

    const indice = (el) => Number($(el).closest(".item-editavel").data("indice"));
    $("#btn_adicionar_autor").on("click", () => {
        autores.push({ autor: 0, comissao: 0 });
        desenhar();
        aoAlterar();
        escolher(autores.length - 1);
    });
    const $lista = $("#lista_autores");
    $lista.on("click", ".au-buscar", function () { escolher(indice(this)); });
    $lista.on("click", ".au-remover", function () {
        autores.splice(indice(this), 1);
        desenhar();
        aoAlterar();
    });
    $lista.on("input change", ".au-comissao", function () {
        autores[indice(this)].comissao = lerNumero($(this).val());
        desenharTotal();
        aoAlterar();
    });
}

/** Autores para gravar (undefined sem o módulo: a API mantém os gravados); os problemas vão para as pendências. */
export function coletarAutores(pendencias) {
    if (leitura || $("#bloco_autores").hasClass("d-none")) return undefined;
    const vistos = new Set();
    const lista = autores.map((a, i) => {
        const autor = Number(a.autor) || 0;
        const comissao = Number(a.comissao) || 0;
        if (!autor) pendencias.push({ campo: `#au_autor_${i}`, texto: `Autor ${i + 1}: escolha o autor` });
        else if (vistos.has(autor)) pendencias.push({ campo: `#au_autor_${i}`, texto: `Autor ${i + 1}: o autor já está na lista` });
        vistos.add(autor);
        if (comissao < 0 || comissao > 100) pendencias.push({ campo: `#au_comissao_${i}`, texto: `Autor ${i + 1}: comissão entre 0 e 100%` });
        return { autor, comissao };
    });
    if (total() > 100) pendencias.push({ campo: "#au_comissao_0", texto: "A soma das comissões dos autores passa de 100%" });
    return lista;
}
