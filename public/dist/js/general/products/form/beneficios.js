import { escapar } from "../utils/listagem.js";

/*
 * Benefício fiscal do produto por empresa e CST (beneficio_fiscal_produto), como a grade da aba Legislações do
 * SAX desktop: a NF-e leva o código (cBenef) da linha da empresa emissora que tem o CST do ICMS do item marcado.
 */

const CSTS = ["00", "10", "20", "30", "40", "41", "50", "51", "60", "61", "70", "90"];

let beneficios = [];
let empresas = [];
let leitura = false;
let aoAlterar = () => {};

const nomeEmpresa = (codigo, gravado = "") => {
    const e = empresas.find((x) => Number(x.codigo) === Number(codigo));
    return e ? `${e.codigo} - ${e.nome}${e.ativo === "N" ? " (inativa)" : ""}` : `${codigo} - ${gravado || "empresa não cadastrada"}`;
};

function opcoesEmpresa(b) {
    const lista = empresas.filter((e) => e.ativo !== "N" || Number(e.codigo) === Number(b.empresa));
    const opcoes = lista.map((e) => `<option value="${e.codigo}" ${Number(e.codigo) === Number(b.empresa) ? "selected" : ""}>${escapar(nomeEmpresa(e.codigo))}</option>`);
    // Empresa gravada que não existe mais: aparece para o usuário corrigir
    if (b.empresa && !lista.some((e) => Number(e.codigo) === Number(b.empresa))) {
        opcoes.push(`<option value="${b.empresa}" selected>${escapar(nomeEmpresa(b.empresa, b.empresa_nome))}</option>`);
    }
    return `<option value="">Escolha a empresa</option>${opcoes.join("")}`;
}

/** CSTs marcados em mais de uma linha da mesma empresa (a nota usaria qualquer uma delas). */
function conflitos() {
    const vistos = new Map();
    const repetidos = new Set();
    beneficios.forEach((b, i) => (b.csts || []).forEach((c) => {
        const chave = `${b.empresa}|${c}`;
        if (vistos.has(chave)) { repetidos.add(`${i}|${c}`); repetidos.add(`${vistos.get(chave)}|${c}`); } else vistos.set(chave, i);
    }));
    return repetidos;
}

function linha(b, i, repetidos) {
    const dis = leitura ? "disabled" : "";
    const id = (campo) => `bf_${campo}_${i}`;
    const marcados = new Set(b.csts || []);
    const csts = CSTS.map((c) => `
        <div class="custom-control custom-checkbox custom-control-inline mr-2">
            <input type="checkbox" class="custom-control-input bf-cst" data-cst="${c}" id="${id("cst" + c)}" ${marcados.has(c) ? "checked" : ""} ${dis}>
            <label class="custom-control-label${repetidos.has(`${i}|${c}`) ? " text-danger font-weight-bold" : ""}" for="${id("cst" + c)}">${c}</label>
        </div>`).join("");
    const aviso = [...repetidos].some((r) => r.startsWith(`${i}|`))
        ? '<div class="campo-alerta">CST em vermelho: também está em outra linha desta empresa. Deixe cada CST em uma só linha por empresa.</div>' : "";
    return `
        <div class="item-editavel" data-indice="${i}">
            <div class="row">
                <div class="col-12 col-md-5">
                    <div class="form-group">
                        <label for="${id("empresa")}" class="obrigatorio">Empresa</label>
                        <select class="form-control bf-campo" data-campo="empresa" id="${id("empresa")}" ${dis}>${opcoesEmpresa(b)}</select>
                    </div>
                </div>
                <div class="col-9 col-md-5">
                    <div class="form-group">
                        <label for="${id("codigo")}" class="obrigatorio">Código do benefício (cBenef)</label>
                        <input type="text" class="form-control bf-campo" data-campo="codigo" id="${id("codigo")}" maxlength="10" autocomplete="off" placeholder="Ex.: PR800005" value="${escapar(b.codigo || "")}" ${dis}>
                    </div>
                </div>
                <div class="col-3 col-md-2 d-flex align-items-end justify-content-end">
                    ${leitura ? "" : '<button type="button" class="btn btn-outline-danger mb-3 bf-remover" title="Remover benefício"><i class="fas fa-trash-alt"></i></button>'}
                </div>
                <div class="col-12">
                    <div class="form-group">
                        <label class="d-block">CST do ICMS em que o código vale</label>
                        <div>${csts}</div>
                        ${aviso}
                    </div>
                </div>
            </div>
        </div>`;
}

function desenhar() {
    const repetidos = conflitos();
    $("#lista_beneficios").html(beneficios.length
        ? beneficios.map((b, i) => linha(b, i, repetidos)).join("")
        : '<p class="text-muted mb-0">Nenhum benefício fiscal.</p>');
}

export function iniciarBeneficios({ lista = [], empresas: listaEmpresas = [], modo, alterou }) {
    leitura = modo === "view";
    empresas = listaEmpresas;
    aoAlterar = alterou || (() => {});
    beneficios = lista.map((b) => ({ ...b, csts: [...(b.csts || [])] }));
    desenhar();
    if (leitura) return;

    const indice = (el) => Number($(el).closest(".item-editavel").data("indice"));
    $("#btn_adicionar_beneficio").on("click", () => {
        const ativas = empresas.filter((e) => e.ativo !== "N");
        beneficios.push({ id: 0, codigo: "", empresa: ativas.length === 1 ? ativas[0].codigo : "", csts: [] });
        desenhar();
        aoAlterar();
        $(`#bf_codigo_${beneficios.length - 1}`).trigger("focus");
    });
    const $lista = $("#lista_beneficios");
    $lista.on("click", ".bf-remover", function () {
        beneficios.splice(indice(this), 1);
        desenhar();
        aoAlterar();
    });
    $lista.on("input change", ".bf-campo", function () {
        const campo = $(this).data("campo");
        beneficios[indice(this)][campo] = campo === "codigo" ? String($(this).val()).toUpperCase() : $(this).val();
        if (campo === "empresa") desenhar();
        aoAlterar();
    });
    $lista.on("change", ".bf-cst", function () {
        const b = beneficios[indice(this)];
        const cst = String($(this).data("cst"));
        b.csts = $(this).is(":checked") ? [...new Set([...b.csts, cst])] : b.csts.filter((c) => c !== cst);
        desenhar();
        aoAlterar();
    });
}

/** Benefícios para gravar; os problemas encontrados vão para a lista de pendências. */
export function coletarBeneficios(pendencias) {
    return beneficios.map((b, i) => {
        const codigo = String(b.codigo || "").trim().toUpperCase();
        const nome = `Benefício fiscal ${i + 1}`;
        if (!codigo) pendencias.push({ campo: `#bf_codigo_${i}`, texto: `${nome}: código (cBenef)` });
        if (!Number(b.empresa)) pendencias.push({ campo: `#bf_empresa_${i}`, texto: `${nome}: empresa` });
        if (!(b.csts || []).length) pendencias.push({ campo: `#bf_cst00_${i}`, texto: `${nome}: marque ao menos um CST` });
        return { id: b.id || 0, codigo, empresa: Number(b.empresa) || 0, csts: b.csts || [] };
    });
}
