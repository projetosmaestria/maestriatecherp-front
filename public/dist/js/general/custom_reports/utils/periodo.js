import { escapar } from "../../../helpers/acoes_registro.js";

/* Período do relatório: data do assunto, período relativo ou datas. Usado na montagem e na abertura (sem a escolha da data). */

const opcoes = (lista, atual) => lista.map((o) => `<option value="${escapar(o.valor)}" ${o.valor === atual ? "selected" : ""}>${escapar(o.texto)}</option>`).join("");

/** Desenha os campos em `$onde` com os valores de `periodo` e chama aoMudar({ data, tipo, inicio, fim }). */
export function desenharPeriodo($onde, periodo, { datas = null, periodos, aoMudar }) {
    const nomeData = datas ? "" : ' <span class="text-muted font-weight-normal cr-nome-data"></span>';
    $onde.html(`
        <div class="row">
            ${datas ? `<div class="col-12 col-sm-6"><div class="form-group"><label for="cr_data" class="obrigatorio">Data usada</label>
                <select id="cr_data" class="form-control">${opcoes(datas, periodo.data)}</select></div></div>` : ""}
            <div class="col-12 col-sm-6"><div class="form-group"><label for="cr_tipo" class="obrigatorio">Período${nomeData}</label>
                <select id="cr_tipo" class="form-control">${opcoes(periodos, periodo.tipo)}</select></div></div>
            <div class="col-6 cr-datas"><div class="form-group"><label for="cr_inicio" class="obrigatorio">De</label>
                <input type="date" id="cr_inicio" class="form-control" value="${escapar(periodo.inicio || "")}"></div></div>
            <div class="col-6 cr-datas"><div class="form-group"><label for="cr_fim" class="obrigatorio">Até</label>
                <input type="date" id="cr_fim" class="form-control" value="${escapar(periodo.fim || "")}"></div></div>
        </div>`);
    const mostrar = () => $onde.find(".cr-datas").toggleClass("d-none", $onde.find("#cr_tipo").val() !== "personalizado");
    mostrar();
    $onde.off(".periodo").on("change.periodo", "select, input", () => {
        mostrar();
        aoMudar(lerPeriodo($onde, periodo.data));
    });
}

export function lerPeriodo($onde, dataPadrao = "") {
    const tipo = $onde.find("#cr_tipo").val();
    const p = { data: $onde.find("#cr_data").val() || dataPadrao, tipo };
    return tipo === "personalizado" ? { ...p, inicio: $onde.find("#cr_inicio").val(), fim: $onde.find("#cr_fim").val() } : p;
}

export const periodoIncompleto = (p) => !!p && p.tipo === "personalizado" && !(p.inicio && p.fim);
