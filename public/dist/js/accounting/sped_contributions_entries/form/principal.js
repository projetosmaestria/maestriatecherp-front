import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, moeda } from "../../../helpers/acoes_registro.js";
import { lerNumero, formatarNumero } from "../../../general/products/form/numeros.js";
import { buscarCliente, textoCliente } from "../../../helpers/buscas/cliente.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { buscarContaContabil, textoContaContabil } from "../../../helpers/buscas/contabil.js";
import { API } from "../../sped_contributions/utils/formato.js";
import { TIPOS, camposDoTipo } from "./campos.js";

/*
 * Lançamento do PIS/COFINS (criar, editar e visualizar). Primeiro o tipo; os campos de cada um vêm de campos.js. O tipo não
 * muda depois de gravado. A API calcula o imposto e confere tudo de novo.
 */

const COR = "#1e1d3f";
const LISTAGEM = () => `${window.base_url || ""}/accounting/sped_contributions_entries`;
let leitura = false;
let novo = true;
let alterado = false;
let tabelas = {};
let pessoas = [];
let valores = {}; // o que está na tela, com os nomes da API
let textos = {}; // texto do cliente/fornecedor e da conta escolhidos

const avaliar = (regra, padrao) => (typeof regra === "function" ? !!regra(valores) : regra === undefined ? padrao : regra);
const listaDe = (c) => (typeof c.lista === "function" ? c.lista(tabelas, valores) : tabelas[c.lista] || []);
const COMUNS = [
    { chave: "filial", rotulo: "Empresa", tipo: "lista", coluna: "col-12 col-md-6", exigido: true, lista: () => pessoas.flatMap((p) => p.empresas) },
    { chave: "competencia", rotulo: "Mês", tipo: "mes", coluna: "col-6 col-md-3", exigido: true },
];
const DESCRICAO = { chave: "descricao", rotulo: "Descrição", tipo: "texto", maximo: 255, coluna: "col-12", exigido: true };
const campos = () => (valores.tipo ? [...COMUNS, ...camposDoTipo(valores.tipo), DESCRICAO] : []);
const visiveis = () => campos().filter((c) => avaliar(c.quando, true));

/* ------------------------------------------------------------------ desenho */

function controle(c) {
    const v = valores[c.chave] ?? "";
    const comum = `id="${c.chave}" data-chave="${c.chave}" data-tipo="${c.tipo}"${leitura ? " disabled" : ""}`;
    const entrada = (tipo, valor, extra = "") => `<input type="${tipo}" class="form-control" ${comum} value="${escapar(valor)}" autocomplete="off" ${extra}>`;
    switch (c.tipo) {
        case "lista": {
            const itens = listaDe(c);
            const fora = v !== "" && !itens.some((i) => String(i.valor) === String(v));
            return `<select class="form-control" ${comum}><option value="">${avaliar(c.exigido, false) ? "Escolha" : "Nenhum"}</option>${fora && leitura ? `<option selected>${escapar(v)}</option>` : ""}${itens.map((i) => `<option value="${escapar(i.valor)}"${String(i.valor) === String(v) ? " selected" : ""}>${escapar(i.texto)}</option>`).join("")}</select>`;
        }
        case "moeda": return entrada("text", v === "" ? "" : formatarNumero(v), 'inputmode="decimal"').replace('form-control"', 'form-control text-right"');
        case "taxa": return entrada("text", v === "" ? "" : formatarNumero(v, 4, 2), 'inputmode="decimal"').replace('form-control"', 'form-control text-right"');
        case "inteiro": return entrada("number", v, 'min="1" max="360" step="1"');
        case "mes": return entrada("month", v, 'min="2000-01" max="2099-12"');
        case "data": return entrada("date", v);
        case "sn": return `<div class="custom-control custom-switch pt-2"><input type="checkbox" class="custom-control-input" ${comum}${v === "S" ? " checked" : ""}><label class="custom-control-label" for="${c.chave}">${c.rotulo}</label></div>`;
        case "participante": return `<div class="input-group"><input type="text" class="form-control" id="participante" readonly value="${escapar(textos.participante || "")}" placeholder="Escolha o cliente ou o fornecedor">
            ${leitura ? "" : '<div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="CLIENTE">Cliente</button><button type="button" class="btn btn-outline-secondary" data-busca="FORNECEDOR">Fornecedor</button></div>'}</div>`;
        case "conta": return `<div class="input-group"><input type="text" class="form-control" id="conta" readonly value="${escapar(textos.conta || "")}" placeholder="${leitura ? "" : "Escolha a conta"}">
            ${leitura ? "" : '<div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="CONTA" aria-label="Buscar conta contábil"><i class="fas fa-search"></i></button></div>'}</div>`;
        default: return entrada("text", v, `maxlength="${c.maximo || 60}"`);
    }
}

function htmlCampo(c) {
    const rotulo = c.tipo === "sn" ? "" : `<label for="${c.chave}"${avaliar(c.exigido, false) ? ' class="obrigatorio"' : ""}>${c.rotulo}</label>`;
    return `<div class="${c.coluna || "col-12 col-md-4"}"><div class="form-group${c.tipo === "sn" ? " pt-md-4" : ""}">${rotulo}${controle(c)}${c.ajuda && !leitura ? `<div class="ajuda">${c.ajuda}</div>` : ""}</div></div>`;
}

const cartao = (titulo, lista, extra = "") => {
    const html = lista.filter((c) => avaliar(c.quando, true)).map(htmlCampo).join("");
    return html ? `<div class="card"><div class="card-header"><h2 class="card-title">${titulo}</h2></div><div class="card-body pb-1"><div class="row">${html}</div>${extra}</div></div>` : "";
};

function desenhar() {
    const foco = document.activeElement && document.activeElement.id;
    const t = TIPOS[valores.tipo];
    const tipos = tabelas.tipos.map((o) => `<option value="${escapar(o.valor)}"${o.valor === valores.tipo ? " selected" : ""}>${escapar(o.texto)}</option>`).join("");
    const seletor = `<div class="col-12 col-md-6"><div class="form-group"><label for="tipo" class="obrigatorio">Tipo do lançamento</label><select id="tipo" class="form-control"${novo ? "" : " disabled"}><option value="">Escolha</option>${tipos}</select>
        ${t && !leitura ? `<div class="ajuda">${t.ajuda}</div>` : ""}</div></div>`;
    $("#cartoes_lancamento").html(`
        <div class="card"><div class="card-header"><h2 class="card-title">Lançamento</h2></div><div class="card-body pb-1"><div class="row">${seletor}</div>${t ? `<div class="row">${[...COMUNS, ...t.periodo, DESCRICAO].filter((c) => avaliar(c.quando, true)).map(htmlCampo).join("")}</div>${t.aviso && !leitura ? `<p class="ajuda">${t.aviso}</p>` : ""}` : ""}</div></div>
        ${t ? cartao("Classificação", t.operacao) + cartao("Valores", t.valores, '<div class="d-flex flex-wrap justify-content-end mb-2" style="gap:.25rem 1.5rem" id="calculo" aria-live="polite"></div>') + cartao("Documento e conta", t.extras) : ""}`);
    $("#btn_salvar").prop("disabled", !t);
    calcular();
    if (foco && foco !== "tipo") $(`#${foco}`).trigger("focus");
}

function calcular() {
    const t = TIPOS[valores.tipo];
    if (!t || !t.calcula || !t.calcula(valores)) { $("#calculo").html(""); return; }
    const base = Math.max(0, (Number(valores.valor) || 0) - (Number(valores.valor_excluido) || 0));
    const imposto = (a) => moeda(Math.round(base * (Number(valores[a]) || 0) + 1e-7) / 100);
    $("#calculo").html(`<span>Base: <b>${moeda(base)}</b></span><span>PIS: <b>${imposto("aliquota_pis")}</b></span><span>COFINS: <b>${imposto("aliquota_cofins")}</b></span>`);
}

/* ------------------------------------------------------------------ mudanças */

const DEPENDEM = new Set(["cst", "sinal", "forma_uso", "origem_deducao", "competencia_fim"]); // mudam os campos que aparecem
/** Alíquotas básicas do regime da empresa, só para começar o preenchimento. */
function sugerirAliquotas() {
    const pessoa = pessoas.find((p) => p.empresas.some((e) => String(e.valor) === String(valores.filial)));
    const cumulativo = valores.cumulativo === "S" || (pessoa && pessoa.lucro === "P");
    if (!valores.aliquota_pis) valores.aliquota_pis = cumulativo ? 0.65 : 1.65;
    if (!valores.aliquota_cofins) valores.aliquota_cofins = cumulativo ? 3 : 7.6;
}

function trocarTipo(tipo) {
    valores = { tipo, filial: valores.filial, competencia: valores.competencia, descricao: valores.descricao };
    textos = {};
    campos().forEach((c) => { if (c.padrao && !valores[c.chave]) valores[c.chave] = c.padrao; });
    const t = TIPOS[tipo];
    if (t && t.calcula && t.calcula(valores)) sugerirAliquotas();
    desenhar();
}

function lerCampo(el) {
    const { chave, tipo } = el.dataset;
    if (tipo === "sn") return void (valores[chave] = el.checked ? "S" : "N");
    if (["moeda", "taxa"].includes(tipo)) return void (valores[chave] = el.value.trim() === "" ? "" : lerNumero(el.value));
    valores[chave] = el.value.trim();
}

function buscar(qual) {
    const escolher = (chave, texto, codigo, tipo) => {
        textos[chave] = texto;
        valores[chave] = codigo;
        if (chave === "participante") valores.participante_tipo = tipo;
        alterado = true;
        $(`#${chave}`).val(texto).removeClass("is-invalid");
    };
    if (qual === "CONTA") return buscarContaContabil({ aoSelecionar: (r) => escolher("conta", textoContaContabil(r), r.codigo), aoLimpar: () => escolher("conta", "", null), temValor: () => !!valores.conta });
    const [abrir, texto] = qual === "CLIENTE" ? [buscarCliente, textoCliente] : [buscarFornecedor, textoFornecedor];
    return abrir({ params: {}, aoSelecionar: (r) => escolher("participante", texto(r), r.codigo, qual), aoLimpar: () => escolher("participante", "", null, null), temValor: () => !!valores.participante });
}

/* ------------------------------------------------------------------ gravação */

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const vazio = (c) => { const v = valores[c.chave]; return v === "" || v === null || v === undefined || (["moeda", "taxa"].includes(c.tipo) && !(Number(v) > 0) && !["valor_pis", "valor_cofins"].includes(c.chave)); };
    const pendentes = visiveis().flatMap((c) => {
        if (["moeda", "taxa"].includes(c.tipo) && valores[c.chave] !== "" && valores[c.chave] !== undefined && !(Number(valores[c.chave]) >= 0)) return [{ campo: c.chave, texto: `${c.rotulo}: valor inválido` }];
        return avaliar(c.exigido, false) && vazio(c) ? [{ campo: c.chave, texto: c.rotulo }] : [];
    });
    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(`#${p.campo}`).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`, confirmButtonColor: COR }).then(() => $(`#${pendentes[0].campo}`).trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;
    const corpo = { tipo: valores.tipo };
    visiveis().forEach((c) => { corpo[c.chave] = valores[c.chave] ?? null; });
    if (corpo.participante) corpo.participante_tipo = valores.participante_tipo;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const r = novo ? await api_requisicao("POST", `${API}/lancamentos`, corpo) : await api_requisicao("PUT", `${API}/lancamentos/${encodeURIComponent($("#id").val())}`, corpo);
    if (!r.ok) {
        $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(r, "Não foi possível salvar o lançamento");
        return;
    }
    alterado = false;
    toastr["success"](escapar(r.dados.message));
    setTimeout(() => (location.href = LISTAGEM()), 500);
}

/* ------------------------------------------------------------------ carga */

export function iniciarFormulario(modo) {
    leitura = modo === "view";
    novo = modo === "create";
    $(async function () {
        const id = $("#id").val();
        if (!novo) iniciarHistorico({ tabela: "sped_contrib_lancamento", registroId: id });
        const pedidos = [api_requisicao("GET", `${API}/tabelas`), api_requisicao("GET", `${API}/opcoes`)];
        if (!novo) pedidos.push(api_requisicao("GET", `${API}/lancamentos/${encodeURIComponent(id)}`));
        const respostas = await Promise.all(pedidos);
        const falha = respostas.find((r) => !r.ok);
        if (falha) {
            await avisarErroApi(falha, "Não foi possível abrir o lançamento");
            location.href = LISTAGEM();
            return;
        }
        tabelas = respostas[0].dados;
        const { pessoas: todas = [], ano, mes, filial } = respostas[1].dados;
        pessoas = todas.filter((p) => p.completa);
        if (novo) valores = { tipo: "", filial: filial || "", competencia: `${ano}-${String(mes).padStart(2, "0")}` };
        else {
            const d = respostas[2].dados;
            valores = { ...d };
            textos = { conta: d.conta_nome || "", participante: d.participante ? `${d.participante} - ${d.participante_nome || ""}` : "" };
            $("#titulo_lancamento").text(d.descricao);
        }
        desenhar();
        if (leitura) return;

        const $f = $("#form-lancamento-pc");
        $f.on("change", "#tipo", function () { alterado = true; trocarTipo(this.value); });
        $f.on("input change", "[data-chave]", function (e) {
            alterado = true;
            $(this).removeClass("is-invalid");
            lerCampo(this);
            if (e.type === "change" && DEPENDEM.has(this.dataset.chave)) {
                const t = TIPOS[valores.tipo];
                if (t.calcula && t.calcula(valores)) sugerirAliquotas();
                desenhar();
            } else calcular();
        });
        $f.on("blur", "[data-tipo=moeda], [data-tipo=taxa]", function () {
            const v = lerNumero(this.value);
            if (this.value.trim() !== "" && v >= 0) this.value = this.dataset.tipo === "taxa" ? formatarNumero(v, 4, 2) : formatarNumero(v);
        });
        $f.on("click", "[data-busca]", function () { buscar($(this).attr("data-busca")); });
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $(novo ? "#tipo" : "#descricao").trigger("focus");
    });
}
