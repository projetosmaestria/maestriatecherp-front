import { buscarFornecedor, nomeFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { escapar } from "../utils/listagem.js";
import { formatarNumero } from "./numeros.js";

/*
 * Fornecedores do produto (principal.for_prod), como a aba Fornecedores do SAX desktop: o fornecedor e o código
 * do produto nele (usado nos orçamentos e cotações de compra). Última compra e último custo vêm das compras e só
 * aparecem para consulta (o custo só com "Visualizar custos").
 */

let fornecedores = [];
let leitura = false;
let casas = 4;
let aoAlterar = () => {};

const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");

function linha(f, i) {
    const dis = leitura ? "disabled" : "";
    const id = (campo) => `fp_${campo}_${i}`;
    const nome = f.fornecedor ? `${f.fornecedor} - ${nomeFornecedor(f)}${f.ativo === "N" ? " (inativo)" : ""}` : "";
    const compra = f.ult_compra
        ? `Última compra em ${dataBr(f.ult_compra)}${f.ult_custo === null || f.ult_custo === undefined ? "" : ` · custo ${formatarNumero(f.ult_custo, casas)}`}`
        : f.id ? "Sem compra registrada" : "Novo vínculo";
    return `
        <div class="item-editavel" data-indice="${i}">
            <div class="row">
                <div class="col-12 col-md-6">
                    <div class="form-group">
                        <label for="${id("fornecedor")}" class="obrigatorio">Fornecedor</label>
                        <div class="input-group">
                            <input type="text" class="form-control campo-busca fp-buscar" id="${id("fornecedor")}" value="${escapar(nome)}" readonly placeholder="Escolha o fornecedor" ${dis}>
                            ${leitura ? "" : `<div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary fp-buscar" title="Buscar"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-danger fp-remover" title="Remover fornecedor"><i class="fas fa-trash-alt"></i></button>
                            </div>`}
                        </div>
                        <div class="grid-subtitulo mt-1">${escapar(compra)}</div>
                    </div>
                </div>
                <div class="col-12 col-md-6">
                    <div class="form-group">
                        <label for="${id("cod_prod")}">Código do produto no fornecedor</label>
                        <input type="text" class="form-control fp-campo" data-campo="cod_prod" id="${id("cod_prod")}" maxlength="200" autocomplete="off" value="${escapar(f.cod_prod || "")}" ${dis}>
                    </div>
                </div>
            </div>
        </div>`;
}

function desenhar() {
    $("#lista_fornecedores").html(fornecedores.length
        ? fornecedores.map(linha).join("")
        : '<p class="text-muted mb-0">Nenhum fornecedor vinculado.</p>');
}

function escolher(i) {
    buscarFornecedor({
        titulo: "Fornecedor do produto",
        aoSelecionar: (r) => {
            const f = fornecedores[i];
            f.fornecedor = Number(r.codigo);
            f.nome_fantasia = r.nome_fantasia ?? r.fantasia ?? "";
            f.razao_social = r.razao_social ?? r.nome ?? "";
            f.ativo = r.ativo;
            desenhar();
            aoAlterar();
            $(`#fp_cod_prod_${i}`).trigger("focus");
        },
    });
}

export function iniciarFornecedores({ lista = [], modo, alterou, casasValor = 4 }) {
    leitura = modo === "view";
    casas = casasValor;
    aoAlterar = alterou || (() => {});
    fornecedores = lista.map((f) => ({ ...f }));
    desenhar();
    if (leitura) return;

    const indice = (el) => Number($(el).closest(".item-editavel").data("indice"));
    $("#btn_adicionar_fornecedor").on("click", () => {
        fornecedores.push({ id: 0, fornecedor: 0, cod_prod: "" });
        desenhar();
        aoAlterar();
        escolher(fornecedores.length - 1);
    });
    const $lista = $("#lista_fornecedores");
    $lista.on("click", ".fp-buscar", function () { escolher(indice(this)); });
    $lista.on("click", ".fp-remover", function () {
        fornecedores.splice(indice(this), 1);
        desenhar();
        aoAlterar();
    });
    $lista.on("input change", ".fp-campo", function () {
        fornecedores[indice(this)][$(this).data("campo")] = $(this).val();
        aoAlterar();
    });
}

/** Fornecedores para gravar; os problemas encontrados vão para a lista de pendências. */
export function coletarFornecedores(pendencias) {
    return fornecedores.map((f, i) => {
        if (!Number(f.fornecedor)) pendencias.push({ campo: `#fp_fornecedor_${i}`, texto: `Fornecedor ${i + 1}: escolha o fornecedor` });
        return { id: f.id || 0, fornecedor: Number(f.fornecedor) || 0, cod_prod: String(f.cod_prod || "").trim() };
    });
}
