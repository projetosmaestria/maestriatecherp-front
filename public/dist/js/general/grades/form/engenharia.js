import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar } from "../utils/listagem.js";
import { lerNumero, formatarNumero } from "../../products/form/numeros.js";

/*
 * Cadastro de grades: características técnicas (caracteristicas_grade), serviços (com_serv_grade), etiquetas
 * (grade_imagem) e a estrutura em modo de consulta. A estrutura em edição usa o mesmo módulo do cadastro de produtos
 * (products/form/estrutura.js). Tudo vai junto com a grade ao salvar; a API copia para os produtos da grade.
 */

const moeda = (v) => (v === null || v === undefined ? "—" : (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 4 }));
const qtd = (v) => formatarNumero(v, 7, 0);

// ---------- Características técnicas ----------

let caracteristicas = [];
let leituraCarac = false;

function desenharCaracteristicas() {
    const dis = leituraCarac ? "disabled" : "";
    const lista = leituraCarac ? caracteristicas.filter((c) => c.marcada) : caracteristicas;
    $("#resumo_secao_caracteristicas").text(`· ${caracteristicas.filter((c) => c.marcada).length || "nenhuma"} marcada(s)`);
    if (!lista.length) {
        $("#lista_caracteristicas_tecnicas").html(`<p class="text-muted mb-0">${leituraCarac ? "Nenhuma característica técnica." : "Nenhuma característica cadastrada (Produtos > Características)."}</p>`);
        return;
    }
    $("#lista_caracteristicas_tecnicas").html(`
        <table class="table grid-padrao table-sm mb-0">
            <thead><tr><th style="width: 3rem"></th><th>Característica</th><th style="width: 12rem">Valor</th><th style="width: 7rem">Multiplicar</th></tr></thead>
            <tbody>${lista.map((c) => {
                const i = caracteristicas.indexOf(c);
                return `<tr data-indice="${i}">
                    <td data-rotulo="Usar"><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input ct-marcada" id="ct_marcada_${i}" ${c.marcada ? "checked" : ""} ${dis}><label class="custom-control-label" for="ct_marcada_${i}"><span class="sr-only">Usar ${escapar(c.descricao)}</span></label></div></td>
                    <td data-rotulo="Característica"><span class="grid-titulo">${escapar(c.descricao)}</span><span class="grid-subtitulo">${c.tipo === "NUMERO" ? "Número" : "Texto"}${c.unidade ? ` · ${escapar(c.unidade)}` : ""}</span></td>
                    <td data-rotulo="Valor"><input type="text" class="form-control form-control-sm ct-valor" id="ct_valor_${i}" maxlength="20" value="${escapar(c.valor || "")}" ${c.tipo === "NUMERO" ? 'inputmode="decimal"' : ""} ${dis || (c.marcada ? "" : "disabled")}></td>
                    <td data-rotulo="Multiplicar"><div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input ct-mult" id="ct_mult_${i}" ${c.mult === "S" ? "checked" : ""} ${dis || (c.marcada ? "" : "disabled")}><label class="custom-control-label" for="ct_mult_${i}"><span class="sr-only">Multiplicar</span></label></div></td>
                </tr>`;
            }).join("")}</tbody>
        </table>`);
}

export function iniciarCaracteristicas({ lista = [], modo, alterou = () => {} }) {
    leituraCarac = modo === "view";
    caracteristicas = lista.map((c) => ({ ...c }));
    desenharCaracteristicas();
    if (leituraCarac) return;
    const $l = $("#lista_caracteristicas_tecnicas");
    const indice = (el) => Number($(el).closest("tr").data("indice"));
    $l.on("change", ".ct-marcada", function () {
        const c = caracteristicas[indice(this)];
        c.marcada = this.checked;
        $(`#ct_valor_${indice(this)}, #ct_mult_${indice(this)}`).prop("disabled", !this.checked);
        if (this.checked) $(`#ct_valor_${indice(this)}`).trigger("focus");
        $("#resumo_secao_caracteristicas").text(`· ${caracteristicas.filter((x) => x.marcada).length || "nenhuma"} marcada(s)`);
        alterou();
    });
    $l.on("input", ".ct-valor", function () { caracteristicas[indice(this)].valor = $(this).val(); alterou(); });
    $l.on("change", ".ct-mult", function () { caracteristicas[indice(this)].mult = this.checked ? "S" : "N"; alterou(); });
}

/** Características marcadas para gravar. */
export function coletarCaracteristicas(pendencias) {
    return caracteristicas.filter((c) => c.marcada).map((c) => {
        const valor = String(c.valor || "").trim();
        if (c.tipo === "NUMERO" && valor && Number.isNaN(lerNumero(valor))) pendencias.push({ campo: `#ct_valor_${caracteristicas.indexOf(c)}`, texto: `Característica ${c.descricao}: informe um número` });
        return { carac: c.carac, valor, mult: c.mult === "S" ? "S" : "N" };
    });
}

/** Valores marcados (para a descrição da grade nova com "Apenas nas impressões"). */
export const caracteristicasMarcadas = () => caracteristicas.filter((c) => c.marcada);

// ---------- Serviços ----------

let servicos = [];
let leituraServ = false;
let aoAlterarServ = () => {};

function desenharServicos() {
    if (!servicos.length) {
        $("#lista_servicos").html(`<p class="text-muted mb-0">${leituraServ ? "Nenhum serviço." : "Nenhum serviço. Use Adicionar serviço para incluir mão de obra ou serviços de terceiros."}</p>`);
        return;
    }
    const dis = leituraServ ? "disabled" : "";
    $("#lista_servicos").html(servicos.map((s, i) => `
        <div class="item-editavel" data-indice="${i}">
            <div class="row align-items-end">
                <div class="col-12 col-md-7">
                    <div class="form-group">
                        <label for="sv_servico_${i}" class="obrigatorio">Serviço ${i + 1}</label>
                        <div class="input-group">
                            <input type="text" class="form-control campo-busca sv-buscar" id="sv_servico_${i}" readonly value="${s.servico ? escapar(`${s.servico} - ${s.descricao || ""}`) : ""}" placeholder="Escolha o serviço" ${dis}>
                            ${leituraServ ? "" : '<div class="input-group-append"><button type="button" class="btn btn-outline-secondary sv-buscar" title="Buscar serviço"><i class="fas fa-search"></i></button></div>'}
                        </div>
                    </div>
                </div>
                <div class="col-6 col-md-3">
                    <div class="form-group">
                        <label for="sv_quantidade_${i}" class="obrigatorio">Quantidade</label>
                        <input type="text" inputmode="decimal" class="form-control text-right sv-quantidade" id="sv_quantidade_${i}" value="${s.quantidade ? formatarNumero(s.quantidade, 2, 0) : ""}" ${dis}>
                    </div>
                </div>
                <div class="col-6 col-md-2 text-right">
                    ${leituraServ ? "" : '<button type="button" class="btn btn-sm btn-outline-danger sv-remover mb-3" title="Remover serviço"><i class="fas fa-trash-alt"></i></button>'}
                </div>
            </div>
            ${s.custo_medio !== undefined && s.custo_medio !== null ? `<div class="ajuda">Custo médio ${moeda(s.custo_medio)} · total ${moeda((Number(s.custo_medio) || 0) * (Number(s.quantidade) || 0))}</div>` : ""}
        </div>`).join(""));
}

function escolherServico(i) {
    abrirBusca({
        titulo: "Serviço",
        endpoint: "/servico/busca",
        params: { ativo: "S" },
        placeholder: "Descrição ou código do serviço",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (s) => ({ codigo: s.codigo, titulo: s.descricao, subtitulo: `Código ${s.codigo}${s.grupo ? ` · ${s.grupo}` : ""}`, detalhes: s.valor ? [{ icone: "fa-tag", texto: `Valor ${moeda(s.valor)}` }] : [] }),
        aoSelecionar: (s) => {
            if (servicos.some((x, j) => j !== i && Number(x.servico) === Number(s.codigo))) {
                Swal.fire({ icon: "info", title: "Serviço já incluído", text: "Some a quantidade na linha que já existe." });
                return;
            }
            servicos[i] = { ...servicos[i], servico: Number(s.codigo), descricao: s.descricao, custo_medio: undefined };
            desenharServicos();
            aoAlterarServ();
            $(`#sv_quantidade_${i}`).trigger("focus");
        },
    });
}

export function iniciarServicos({ lista = [], modo, alterou = () => {} }) {
    leituraServ = modo === "view";
    aoAlterarServ = alterou;
    servicos = lista.map((s) => ({ ...s }));
    desenharServicos();
    if (leituraServ) return;
    $("#btn_adicionar_servico").on("click", () => {
        servicos.push({ servico: 0, descricao: "", quantidade: 1 });
        desenharServicos();
        escolherServico(servicos.length - 1);
    });
    const $l = $("#lista_servicos");
    const indice = (el) => Number($(el).closest(".item-editavel").data("indice"));
    $l.on("click", ".sv-buscar", function () { escolherServico(indice(this)); });
    $l.on("click", ".sv-remover", function () { servicos.splice(indice(this), 1); desenharServicos(); aoAlterarServ(); });
    $l.on("input", ".sv-quantidade", function () {
        const v = lerNumero($(this).val());
        $(this).toggleClass("is-invalid", Number.isNaN(v) || v <= 0);
        servicos[indice(this)].quantidade = v;
        aoAlterarServ();
    });
}

export function coletarServicos(pendencias) {
    return servicos.map((s, i) => {
        if (!s.servico) pendencias.push({ campo: `#sv_servico_${i}`, texto: `Serviço ${i + 1}: escolha o serviço` });
        if (!(Number(s.quantidade) > 0)) pendencias.push({ campo: `#sv_quantidade_${i}`, texto: `Serviço ${i + 1}: a quantidade deve ser maior que zero` });
        return { servico: Number(s.servico) || 0, quantidade: Number(s.quantidade) || 0 };
    });
}

// ---------- Estrutura (consulta) ----------

/** Estrutura da grade só para consulta (a edição usa products/form/estrutura.js). */
export function desenharEstruturaLeitura(linhas = [], { ocultos = false } = {}) {
    $("#resumo_estrutura").text(`· ${linhas.length ? `${linhas.length} componente(s)` : "sem componentes"}`);
    if (!linhas.length) {
        $("#lista_estrutura").html('<p class="text-muted mb-0">Nenhum componente.</p>');
        return;
    }
    $("#lista_estrutura").html(`
        <table class="table grid-padrao table-sm mb-0">
            <thead><tr><th>Componente</th><th class="text-right">Quantidade</th><th class="text-right">Perda</th><th class="text-right">Custo total</th></tr></thead>
            <tbody>${linhas.map((l) => `
                <tr>
                    <td data-rotulo="Componente"><span class="grid-titulo">${l.subproduto} - ${escapar(l.descricao || "?")}</span><span class="grid-subtitulo">${escapar(l.unidade || "")}${l.ativo === "N" ? " · inativo" : ""}</span></td>
                    <td data-rotulo="Quantidade" class="text-right grid-numero">${qtd(l.quantidade)}</td>
                    <td data-rotulo="Perda" class="text-right grid-numero">${l.perda ? qtd(l.perda) : "—"}</td>
                    <td data-rotulo="Custo total" class="text-right grid-numero">${ocultos ? '<i class="fas fa-lock" title="Sem a permissão Visualizar custos (009.11)"></i>' : moeda(l.total_custo_medio)}</td>
                </tr>`).join("")}</tbody>
        </table>`);
}

// ---------- Etiquetas ----------

let etiquetas = [];
let leituraEtq = false;
let aoAlterarEtq = () => {};

function desenharEtiquetas() {
    $("#resumo_secao_etiquetas").text(`· ${etiquetas.length ? `${etiquetas.length} etiqueta(s)` : "nenhuma"}`);
    if (!etiquetas.length) {
        $("#lista_etiquetas").html('<p class="text-muted mb-0">Nenhuma etiqueta.</p>');
        return;
    }
    $("#lista_etiquetas").html(`<table class="table grid-padrao table-sm mb-0"><tbody>${etiquetas.map((e, i) => `
        <tr data-indice="${i}">
            <td data-rotulo="Etiqueta"><span class="grid-titulo">${i + 1}. ${escapar(e.descricao || `Etiqueta ${e.imagem}`)}</span><span class="grid-subtitulo">Código ${e.imagem}</span></td>
            ${leituraEtq ? "" : `<td class="text-right text-nowrap">
                <button type="button" class="btn btn-sm btn-outline-secondary et-subir" title="Subir" ${i === 0 ? "disabled" : ""}><i class="fas fa-arrow-up"></i></button>
                <button type="button" class="btn btn-sm btn-outline-secondary et-descer" title="Descer" ${i === etiquetas.length - 1 ? "disabled" : ""}><i class="fas fa-arrow-down"></i></button>
                <button type="button" class="btn btn-sm btn-outline-danger et-remover" title="Remover"><i class="fas fa-trash-alt"></i></button>
            </td>`}
        </tr>`).join("")}</tbody></table>`);
}

function buscarGrade(titulo, aoSelecionar) {
    abrirBusca({
        titulo,
        endpoint: "/grade/",
        placeholder: "Descrição ou código da grade",
        ordem: { campo: "codigo", ordem: "desc" },
        ordemBusca: { campo: "descricao", ordem: "asc" },
        item: (g) => ({ codigo: g.codigo, titulo: g.descricao, subtitulo: `Grade ${g.codigo}${g.grupo_nome ? ` · ${g.grupo_nome}` : ""}`, detalhes: g.eixos ? [{ icone: "fa-th", texto: g.eixos }] : [], selo: g.ativo === "N" ? { texto: "Inativa", cor: "secondary" } : null }),
        aoSelecionar,
    });
}
export { buscarGrade };

export function iniciarEtiquetas({ lista = [], modo, alterou = () => {} }) {
    leituraEtq = modo === "view";
    aoAlterarEtq = alterou;
    etiquetas = lista.map((e) => ({ imagem: Number(e.imagem), descricao: e.descricao }));
    desenharEtiquetas();
    if (leituraEtq) return;
    $("#btn_adicionar_etiqueta").on("click", () => abrirBusca({
        titulo: "Etiqueta do produto",
        endpoint: "/etiqueta_produto/",
        placeholder: "Descrição da etiqueta",
        item: (e) => ({ codigo: e.id, titulo: e.descricao || `Etiqueta ${e.id}`, subtitulo: `Código ${e.id}${e.nome_arquivo ? ` · ${e.nome_arquivo}` : ""}` }),
        aoSelecionar: (e) => {
            if (etiquetas.some((x) => x.imagem === Number(e.id))) return toastr["info"]("Esta etiqueta já está na grade.");
            etiquetas.push({ imagem: Number(e.id), descricao: e.descricao });
            desenharEtiquetas();
            aoAlterarEtq();
        },
    }));
    $("#btn_copiar_etiquetas").on("click", () => buscarGrade("Copiar as etiquetas de", async (g) => {
        const r = await api_requisicao("GET", `/grade/${encodeURIComponent(g.codigo)}/etiquetas`);
        if (!r.ok) return avisarErroApi(r, "Não foi possível copiar as etiquetas");
        if (!r.dados.etiquetas.length) return Swal.fire({ icon: "info", title: "Sem etiquetas", text: `A grade ${g.codigo} - ${g.descricao} não tem etiquetas.` });
        etiquetas = r.dados.etiquetas.map((e) => ({ imagem: Number(e.imagem), descricao: e.descricao }));
        desenharEtiquetas();
        aoAlterarEtq();
        toastr["success"](`${etiquetas.length} etiqueta(s) copiada(s). Salve a grade para gravar.`);
    }));
    const $l = $("#lista_etiquetas");
    const indice = (el) => Number($(el).closest("tr").data("indice"));
    $l.on("click", ".et-remover", function () { etiquetas.splice(indice(this), 1); desenharEtiquetas(); aoAlterarEtq(); });
    $l.on("click", ".et-subir, .et-descer", function () {
        const i = indice(this);
        const j = $(this).hasClass("et-subir") ? i - 1 : i + 1;
        if (j < 0 || j >= etiquetas.length) return;
        [etiquetas[i], etiquetas[j]] = [etiquetas[j], etiquetas[i]];
        desenharEtiquetas();
        aoAlterarEtq();
    });
}

export const coletarEtiquetas = () => etiquetas.map((e) => e.imagem);
