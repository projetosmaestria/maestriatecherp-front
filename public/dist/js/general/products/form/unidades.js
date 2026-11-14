import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar } from "../utils/listagem.js";
import { lerNumero, formatarNumero } from "./numeros.js";

/*
 * Unidades de medida do produto (unid_prod): cada linha liga uma unidade do cadastro com a quantidade
 * que ela representa, o fator de valor e as marcações de padrão de entrada (compras) e de saída (vendas).
 */

let unidades = [];
let leitura = false;
let tributaria = true;
let aoAlterar = () => {};

const novaUnidade = () => ({
    codigo: 0, codunid: 0, sigla: "", descricao: "", fracionavel: "S", fator_qtde: 1, fator_val: 1,
    padr_ent: unidades.length ? "N" : "S", padr_sai: unidades.length ? "N" : "S",
    codigo_barras: "", sigla_unidade_tributaria: "", conversao_unidade_tributaria: 0,
});

function linha(u, i) {
    const dis = leitura ? "disabled" : "";
    const unidade = u.codunid ? `${escapar(u.sigla)} - ${escapar(u.descricao)}` : "";
    const id = (campo) => `un_${campo}_${i}`;
    return `
        <div class="item-editavel" data-indice="${i}">
            <div class="row">
                <div class="col-12 col-md-4">
                    <div class="form-group">
                        <label for="${id("unidade")}" class="obrigatorio">Unidade</label>
                        <div class="input-group">
                            <input type="text" class="form-control campo-busca un-buscar" id="${id("unidade")}" value="${unidade}" readonly placeholder="Escolha a unidade" ${dis}>
                            ${leitura ? "" : `<div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary un-buscar" title="Buscar"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-danger un-remover" title="Remover unidade"><i class="fas fa-trash-alt"></i></button>
                            </div>`}
                        </div>
                    </div>
                </div>
                <div class="col-6 col-md-2">
                    <div class="form-group">
                        <label for="${id("fator_qtde")}">Quantidade</label>
                        <input type="text" inputmode="decimal" class="form-control text-right un-campo" data-campo="fator_qtde" id="${id("fator_qtde")}" value="${formatarNumero(u.fator_qtde, 7, 0)}" ${dis}>
                    </div>
                </div>
                <div class="col-6 col-md-2">
                    <div class="form-group">
                        <label for="${id("fator_val")}">Fator de valor</label>
                        <input type="text" inputmode="decimal" class="form-control text-right un-campo" data-campo="fator_val" id="${id("fator_val")}" value="${formatarNumero(u.fator_val, 7, 0)}" ${dis}>
                    </div>
                </div>
                <div class="col-12 col-md-4">
                    <label class="d-block">Uso</label>
                    <div class="d-flex flex-wrap" style="gap: .25rem 1rem">
                        <div class="custom-control custom-radio">
                            <input type="radio" class="custom-control-input un-padrao" name="un_padr_ent" data-campo="padr_ent" id="${id("padr_ent")}" ${u.padr_ent === "S" ? "checked" : ""} ${dis}>
                            <label class="custom-control-label" for="${id("padr_ent")}">Padrão de entrada</label>
                        </div>
                        <div class="custom-control custom-radio">
                            <input type="radio" class="custom-control-input un-padrao" name="un_padr_sai" data-campo="padr_sai" id="${id("padr_sai")}" ${u.padr_sai === "S" ? "checked" : ""} ${dis}>
                            <label class="custom-control-label" for="${id("padr_sai")}">Padrão de saída</label>
                        </div>
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input un-fracionavel" id="${id("fracionavel")}" ${u.fracionavel !== "N" ? "checked" : ""} ${dis}>
                            <label class="custom-control-label" for="${id("fracionavel")}">Fracionável</label>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-md-4">
                    <div class="form-group mb-md-1">
                        <label for="${id("codigo_barras")}">Código de barras da unidade</label>
                        <input type="text" class="form-control un-campo" data-campo="codigo_barras" id="${id("codigo_barras")}" maxlength="20" value="${escapar(u.codigo_barras || "")}" ${dis}>
                    </div>
                </div>
                ${tributaria ? `<div class="col-6 col-md-2">
                    <div class="form-group mb-md-1">
                        <label for="${id("sigla_unidade_tributaria")}">Unid. tributária</label>
                        <input type="text" class="form-control un-campo" data-campo="sigla_unidade_tributaria" id="${id("sigla_unidade_tributaria")}" maxlength="10" value="${escapar(u.sigla_unidade_tributaria || "")}" ${dis}>
                    </div>
                </div>
                <div class="col-6 col-md-2">
                    <div class="form-group mb-md-1">
                        <label for="${id("conversao_unidade_tributaria")}">Conversão trib.</label>
                        <input type="text" inputmode="decimal" class="form-control text-right un-campo" data-campo="conversao_unidade_tributaria" id="${id("conversao_unidade_tributaria")}" value="${Number(u.conversao_unidade_tributaria) ? formatarNumero(u.conversao_unidade_tributaria, 7, 0) : ""}" ${dis}>
                    </div>
                </div>` : ""}
            </div>
        </div>`;
}

function desenhar() {
    $("#resumo_unidades").text(unidades.length ? `(${unidades.length})` : "");
    $("#lista_unidades").html(unidades.length
        ? unidades.map(linha).join("")
        : '<p class="text-muted mb-0">Nenhuma unidade. Adicione ao menos uma.</p>');
}

function buscarUnidade(i) {
    abrirBusca({
        titulo: "Unidade de medida",
        endpoint: "/unidade_medida/",
        params: { ativo: "S" },
        placeholder: "Sigla ou descrição",
        ordem: { campo: "sigla", ordem: "asc" },
        item: (r) => ({
            codigo: r.codigo,
            titulo: `${r.sigla} - ${r.descricao}`,
            subtitulo: r.sigla_unidade_tributaria ? `Unidade tributária ${r.sigla_unidade_tributaria}` : "",
            detalhes: [{ icone: "fa-box", texto: `${Number(r.qtd_produtos) || 0} produto(s)` }],
        }),
        aoSelecionar: (r) => {
            if (unidades.some((u, j) => j !== i && Number(u.codunid) === Number(r.codigo))) {
                toastr["warning"](`A unidade ${r.sigla} já está no produto.`);
                return;
            }
            const u = unidades[i];
            u.codunid = r.codigo;
            u.sigla = r.sigla;
            u.descricao = r.descricao;
            desenhar();
            aoAlterar();
        },
    });
}

/** tributaria: false esconde a unidade tributária (a grade não guarda esse dado). */
export function iniciarUnidades({ lista = [], modo, alterou, tributaria: comTributaria = true }) {
    leitura = modo === "view";
    tributaria = comTributaria;
    aoAlterar = alterou || (() => {});
    unidades = lista.map((u) => ({ ...u }));
    if (!unidades.length && modo === "create") unidades.push(novaUnidade());
    desenhar();
    if (leitura) return;

    $("#btn_adicionar_unidade").on("click", () => {
        unidades.push(novaUnidade());
        desenhar();
        aoAlterar();
        buscarUnidade(unidades.length - 1);
    });
    const $lista = $("#lista_unidades");
    const indice = (el) => Number($(el).closest(".item-editavel").data("indice"));
    $lista.on("click", ".un-buscar", function () { buscarUnidade(indice(this)); });
    $lista.on("click", ".un-remover", function () {
        const i = indice(this);
        const removida = unidades.splice(i, 1)[0];
        // A marcação de padrão passa para a primeira unidade que sobrou
        ["padr_ent", "padr_sai"].forEach((campo) => {
            if (removida[campo] === "S" && unidades.length) unidades[0][campo] = "S";
        });
        desenhar();
        aoAlterar();
    });
    $lista.on("input change", ".un-campo", function () {
        unidades[indice(this)][$(this).data("campo")] = $(this).val();
        aoAlterar();
    });
    $lista.on("change", ".un-padrao", function () {
        const campo = $(this).data("campo");
        unidades.forEach((u, j) => (u[campo] = j === indice(this) ? "S" : "N"));
        aoAlterar();
    });
    $lista.on("change", ".un-fracionavel", function () {
        unidades[indice(this)].fracionavel = $(this).is(":checked") ? "S" : "N";
        aoAlterar();
    });
}

/**
 * Troca a lista pelas unidades de outro cadastro ("Copiar unidades de outra grade", btnCopiarUnidadeDeMediaClick do
 * desktop): `acrescentar` mantém as atuais (com as marcações de padrão delas) e inclui as que ainda não estão.
 */
export function trocarUnidades(lista, { acrescentar = false } = {}) {
    const novas = lista.map((u) => ({ ...novaUnidade(), ...u, codigo: 0 }));
    if (acrescentar) {
        novas.filter((u) => !unidades.some((x) => Number(x.codunid) === Number(u.codunid)))
            .forEach((u) => unidades.push({ ...u, padr_ent: unidades.length ? "N" : u.padr_ent, padr_sai: unidades.length ? "N" : u.padr_sai }));
    } else {
        unidades = novas;
    }
    desenhar();
    aoAlterar();
}

/** Unidades para gravar; os problemas encontrados vão para a lista de pendências. */
export function coletarUnidades(pendencias) {
    if (!unidades.length) pendencias.push({ campo: "#btn_adicionar_unidade", texto: "Ao menos uma unidade de medida" });
    return unidades.map((u, i) => {
        const dados = { ...u };
        ["fator_qtde", "fator_val", "conversao_unidade_tributaria"].forEach((campo) => (dados[campo] = lerNumero(u[campo])));
        dados.sigla_unidade_tributaria = String(u.sigla_unidade_tributaria || "").trim();
        dados.codigo_barras = String(u.codigo_barras || "").trim();
        const nome = u.sigla || `Unidade ${i + 1}`;
        if (!u.codunid) pendencias.push({ campo: `#un_unidade_${i}`, texto: `${nome}: escolha a unidade` });
        if (!(dados.fator_qtde > 0)) pendencias.push({ campo: `#un_fator_qtde_${i}`, texto: `${nome}: quantidade maior que zero` });
        if (!(dados.fator_val > 0)) pendencias.push({ campo: `#un_fator_val_${i}`, texto: `${nome}: fator de valor maior que zero` });
        if (Number.isNaN(dados.conversao_unidade_tributaria)) pendencias.push({ campo: `#un_conversao_unidade_tributaria_${i}`, texto: `${nome}: conversão tributária inválida` });
        return dados;
    });
}

/** Como o desktop: exatamente uma unidade com fator de valor e quantidade iguais a 1 (a unidade base). */
export function conferirUnidadeBase(lista, pendencias) {
    if (!lista.length) return;
    const base = lista.filter((u) => Number(u.fator_val) === 1 && Number(u.fator_qtde) === 1);
    if (base.length === 1) return;
    pendencias.push({
        campo: "#un_fator_qtde_0",
        texto: base.length
            ? `Só uma unidade pode ter quantidade e fator de valor iguais a 1 (hoje: ${base.map((u) => u.sigla).join(", ")})`
            : "Uma unidade precisa ter quantidade e fator de valor iguais a 1 (a unidade base)",
    });
}
