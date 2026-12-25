import { escapar } from "../../../helpers/acoes_registro.js";

/* Período do relatório: data do assunto, período relativo ou datas. Usado na montagem e na abertura (sem a escolha da data). */

const opcoes = (lista, atual) => lista.map((o) => `<option value="${escapar(o.valor)}" ${o.valor === atual ? "selected" : ""}>${escapar(o.texto)}</option>`).join("");

/** Desenha os campos em `$onde` com os valores de `periodo` e chama aoMudar({ data, tipo, inicio, fim }). `prefixo` muda os ids quando há dois na página. */
export function desenharPeriodo($onde, periodo, { datas = null, periodos, aoMudar, prefixo = "cr" }) {
    const nomeData = datas ? "" : ' <span class="text-muted font-weight-normal cr-nome-data"></span>';
    $onde.html(`
        <div class="row">
            ${datas ? `<div class="col-12 col-sm-6"><div class="form-group"><label for="${prefixo}_data" class="obrigatorio">Data usada</label>
                <select id="${prefixo}_data" data-cr="data" class="form-control">${opcoes(datas, periodo.data)}</select></div></div>` : ""}
            <div class="col-12 col-sm-6"><div class="form-group"><label for="${prefixo}_tipo" class="obrigatorio">Período${nomeData}</label>
                <select id="${prefixo}_tipo" data-cr="tipo" class="form-control">${opcoes(periodos, periodo.tipo)}</select></div></div>
            <div class="col-6 cr-datas"><div class="form-group"><label for="${prefixo}_inicio" class="obrigatorio">De</label>
                <input type="date" id="${prefixo}_inicio" data-cr="inicio" class="form-control" value="${escapar(periodo.inicio || "")}"></div></div>
            <div class="col-6 cr-datas"><div class="form-group"><label for="${prefixo}_fim" class="obrigatorio">Até</label>
                <input type="date" id="${prefixo}_fim" data-cr="fim" class="form-control" value="${escapar(periodo.fim || "")}"></div></div>
        </div>`);
    const mostrar = () => $onde.find(".cr-datas").toggleClass("d-none", $onde.find("[data-cr=tipo]").val() !== "personalizado");
    mostrar();
    $onde.off(".periodo").on("change.periodo", "select, input", () => {
        mostrar();
        aoMudar(lerPeriodo($onde, periodo.data));
    });
}

export function lerPeriodo($onde, dataPadrao = "") {
    const tipo = $onde.find("[data-cr=tipo]").val();
    const p = { data: $onde.find("[data-cr=data]").val() || dataPadrao, tipo };
    return tipo === "personalizado" ? { ...p, inicio: $onde.find("[data-cr=inicio]").val(), fim: $onde.find("[data-cr=fim]").val() } : p;
}

export const periodoIncompleto = (p) => !!p && p.tipo === "personalizado" && !(p.inicio && p.fim);
