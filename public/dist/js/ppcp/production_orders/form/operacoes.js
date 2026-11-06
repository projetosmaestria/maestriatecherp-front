import { estado, marcarAlterado, escapar, normalizarTempo, segundos, legivel, calcularDatas, curta } from "./estado.js";
import { buscarCelula, buscarRecurso, buscarFerramenta, buscarEtapa, textos } from "./buscas.js";

/*
 * Operações da ordem (operacao_producao + apontamento): cópia das etapas do roteiro escolhido, na ordem da lista.
 * Edita tempo previsto, setup, recurso, célula e ferramenta/conjunto; inclui etapa de um roteiro do produto ou do grupo
 * (como o desktop); remove e reordena. As datas de cada operação são calculadas a partir do início (tempo + setup).
 * Na edição, a operação que já tem apontamento fica travada (não sai, não muda, não troca de posição).
 */

const novaDaEtapa = (e) => ({
    id: 0, etapa: Number(e.etapa), roteiro: Number(e.roteiro) || 0, descricao: e.descricao, tempo: e.tempo, setup: e.setup,
    recurso: Number(e.recurso) || 0, recurso_nome: e.recurso_nome || "", celula: Number(e.celula) || 0, celula_nome: e.celula_nome || "",
    ferramenta: Number(e.ferramenta) || 0, ferramenta_tipo: e.ferramenta_tipo || "F", ferramenta_nome: e.ferramenta_nome || "", apontada: false,
});

function campoBusca(i, campo, rotulo, valor, texto, travada) {
    const id = `op_${i}_${campo}`;
    const botoes = travada ? "" : `<div class="input-group-append">
        <button type="button" class="btn btn-outline-secondary btn-buscar-op" data-indice="${i}" data-campo="${campo}" title="Buscar"><i class="fas fa-search"></i></button>
        <button type="button" class="btn btn-outline-secondary btn-limpar-op" data-indice="${i}" data-campo="${campo}" title="Remover seleção"><i class="fas fa-times"></i></button>
    </div>`;
    return `<div class="form-group">
        <label for="${id}">${rotulo}</label>
        <div class="input-group"><input type="text" class="form-control campo-busca-op" id="${id}" data-indice="${i}" data-campo="${campo}" readonly
            value="${valor ? escapar(texto) : ""}" placeholder="Sem vínculo"${travada ? " disabled" : ""}>${botoes}</div>
    </div>`;
}

function htmlOperacao(o, i, datas) {
    const travada = o.apontada || estado.encerrada;
    const total = estado.operacoes.length;
    const des = travada ? " disabled" : "";
    const d = datas.etapas[i];
    const ordem = travada ? `<span class="etapa-numero">${i + 1}</span><i class="fas fa-lock text-muted" title="Operação com apontamento"></i>`
        : `<span class="etapa-alca" draggable="true" title="Arraste para mudar a ordem" aria-hidden="true"><i class="fas fa-grip-vertical"></i></span><span class="etapa-numero">${i + 1}</span>`;
    const botoes = travada ? "" : `<div class="etapa-botoes">
        <button type="button" class="btn btn-sm btn-light border btn-mover-op" data-indice="${i}" data-direcao="-1" title="Subir"${i === 0 ? " disabled" : ""}><i class="fas fa-arrow-up"></i></button>
        <button type="button" class="btn btn-sm btn-light border btn-mover-op" data-indice="${i}" data-direcao="1" title="Descer"${i === total - 1 ? " disabled" : ""}><i class="fas fa-arrow-down"></i></button>
        <button type="button" class="btn btn-sm btn-outline-danger btn-remover-op" data-indice="${i}" title="Remover operação"><i class="fas fa-trash-alt"></i></button>
    </div>`;
    return `<div class="etapa${travada ? " travada" : ""}" data-indice="${i}">
        <div class="etapa-ordem">${ordem}</div>
        <div class="etapa-campos">
            <div class="d-flex flex-wrap justify-content-between mb-1" style="gap:.25rem .75rem">
                <div><span class="grid-titulo">${escapar(o.descricao || `Etapa ${o.etapa}`)}</span>${o.apontada ? ' <span class="badge badge-info">Com apontamento</span>' : ""}</div>
                <div class="small text-muted grid-numero">${d ? `${curta(d.inicio)} → ${curta(d.fim)}` : ""}</div>
            </div>
            <div class="row">
                <div class="col-6 col-md-3 col-lg-2">
                    <div class="form-group">
                        <label for="op_${i}_tempo">Tempo previsto</label>
                        <input type="text" class="form-control campo-op campo-tempo-op" id="op_${i}_tempo" data-indice="${i}" data-campo="tempo" value="${escapar(o.tempo)}" inputmode="numeric" placeholder="00:00:00"${des}>
                    </div>
                </div>
                <div class="col-6 col-md-3 col-lg-2">
                    <div class="form-group">
                        <label for="op_${i}_setup">Setup</label>
                        <input type="text" class="form-control campo-op campo-tempo-op" id="op_${i}_setup" data-indice="${i}" data-campo="setup" value="${escapar(o.setup)}" inputmode="numeric" placeholder="00:00:00"${des}>
                    </div>
                </div>
                <div class="col-12 col-md-6 col-lg-3">${campoBusca(i, "recurso", "Recurso", o.recurso, textos.simples({ codigo: o.recurso, nome: o.recurso_nome }), travada)}</div>
                <div class="col-12 col-md-6 col-lg-2">${campoBusca(i, "celula", "Célula de trabalho", o.celula, textos.simples({ codigo: o.celula, nome: o.celula_nome }), travada)}</div>
                <div class="col-12 col-md-6 col-lg-3">${campoBusca(i, "ferramenta", "Ferramenta ou conjunto", o.ferramenta, `${o.ferramenta_tipo === "C" ? "Conjunto " : ""}${textos.simples({ codigo: o.ferramenta, nome: o.ferramenta_nome })}`, travada)}</div>
            </div>
        </div>
        ${botoes}
    </div>`;
}

/** Recalcula as datas das operações e, se pedido, a previsão de término. */
export function desenharOperacoes({ previsao = false } = {}) {
    const datas = calcularDatas($("#inicio").val(), estado.operacoes);
    $("#lista_operacoes").html(estado.operacoes.map((o, i) => htmlOperacao(o, i, datas)).join(""));
    $("#sem_operacoes").toggleClass("d-none", estado.operacoes.length > 0);
    const tempo = estado.operacoes.reduce((s, o) => s + segundos(normalizarTempo(o.tempo) || ""), 0);
    const setup = estado.operacoes.reduce((s, o) => s + segundos(normalizarTempo(o.setup) || ""), 0);
    $("#resumo_operacoes").text(estado.operacoes.length ? `· ${estado.operacoes.length} operaç${estado.operacoes.length > 1 ? "ões" : "ão"} · ${legivel(tempo)}${setup ? ` + ${legivel(setup)} de setup` : ""}` : "");
    $("#btn_incluir_etapa").prop("disabled", estado.encerrada);
    if (previsao && estado.operacoes.length) {
        const p = datas.previsao;
        const pad = (n) => String(n).padStart(2, "0");
        $("#previsao").val(`${p.getFullYear()}-${pad(p.getMonth() + 1)}-${pad(p.getDate())}T${pad(p.getHours())}:${pad(p.getMinutes())}`);
    }
}

/** Operações do roteiro escolhido (etapas vindas do preparar) ou da ordem gravada (edição/duplicar). */
export function definirOperacoes(lista, { daEtapa = false, semIds = false } = {}) {
    estado.operacoes = (lista || []).map((o) => {
        const op = daEtapa ? novaDaEtapa(o) : { ...o };
        if (semIds) { op.id = 0; op.apontada = false; }
        return op;
    });
    desenharOperacoes({ previsao: true });
}

function mover(de, para) {
    if (para < 0 || para >= estado.operacoes.length || de === para) return;
    if (estado.operacoes[de].apontada || estado.operacoes[para].apontada) {
        Swal.fire({ icon: "info", title: "Operação com apontamento", text: "As operações que já têm apontamento não mudam de posição." });
        return;
    }
    const [o] = estado.operacoes.splice(de, 1);
    estado.operacoes.splice(para, 0, o);
    marcarAlterado();
    desenharOperacoes({ previsao: true });
}

export function ligarOperacoes() {
    const $lista = $("#lista_operacoes");
    $lista.on("input", ".campo-op", function () { $(this).removeClass("is-invalid"); marcarAlterado(); });
    $lista.on("change", ".campo-tempo-op", function () {
        const i = Number($(this).data("indice"));
        const campo = $(this).data("campo");
        const normal = normalizarTempo($(this).val());
        if (normal === null) { $(this).addClass("is-invalid"); estado.operacoes[i][campo] = $(this).val(); return; }
        estado.operacoes[i][campo] = normal;
        desenharOperacoes({ previsao: true });
    });
    $lista.on("click", ".btn-buscar-op, .campo-busca-op", function () {
        if ($(this).is(":disabled")) return;
        const i = Number($(this).data("indice"));
        const campo = $(this).data("campo");
        const o = estado.operacoes[i];
        const nomes = { recurso: "recurso_nome", celula: "celula_nome", ferramenta: "ferramenta_nome" };
        const gravar = (r) => {
            o[campo] = r ? Number(r.codigo) : 0;
            o[nomes[campo]] = r ? r.nome : "";
            if (campo === "ferramenta") o.ferramenta_tipo = r && r.tipo_item === "C" ? "C" : "F";
            marcarAlterado();
            desenharOperacoes();
        };
        const opcoes = { aoSelecionar: gravar, aoLimpar: () => gravar(null), temValor: () => !!o[campo] };
        if (campo === "recurso") buscarRecurso(opcoes);
        if (campo === "celula") buscarCelula(opcoes);
        if (campo === "ferramenta") buscarFerramenta({ ...opcoes, tipoAtual: o.ferramenta_tipo });
    });
    $lista.on("click", ".btn-limpar-op", function () {
        const o = estado.operacoes[Number($(this).data("indice"))];
        const campo = $(this).data("campo");
        o[campo] = 0;
        o[{ recurso: "recurso_nome", celula: "celula_nome", ferramenta: "ferramenta_nome" }[campo]] = "";
        marcarAlterado();
        desenharOperacoes();
    });
    $lista.on("click", ".btn-mover-op", function () {
        const i = Number($(this).data("indice"));
        mover(i, i + Number($(this).data("direcao")));
    });
    $lista.on("click", ".btn-remover-op", async function () {
        const i = Number($(this).data("indice"));
        const ok = await Swal.fire({ icon: "question", title: `Remover a operação ${i + 1}?`, text: estado.operacoes[i].descricao || "", showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar" });
        if (!ok.isConfirmed) return;
        estado.operacoes.splice(i, 1);
        marcarAlterado();
        desenharOperacoes({ previsao: true });
    });
    let arrastando = null;
    $lista.on("dragstart", ".etapa-alca", function (ev) {
        arrastando = Number($(this).closest(".etapa").data("indice"));
        $(this).closest(".etapa").addClass("arrastando");
        ev.originalEvent.dataTransfer.effectAllowed = "move";
        ev.originalEvent.dataTransfer.setData("text/plain", String(arrastando));
    });
    $lista.on("dragover", ".etapa", function (ev) { if (arrastando === null) return; ev.preventDefault(); $(".etapa.alvo").removeClass("alvo"); $(this).addClass("alvo"); });
    $lista.on("drop", ".etapa", function (ev) { ev.preventDefault(); if (arrastando !== null) mover(arrastando, Number($(this).data("indice"))); arrastando = null; });
    $lista.on("dragend", ".etapa-alca", () => { arrastando = null; $(".etapa").removeClass("arrastando alvo"); });

    $("#btn_incluir_etapa").on("click", () => {
        if (!estado.produto) { Swal.fire({ icon: "info", title: "Escolha o produto primeiro" }); return; }
        buscarEtapa(estado.produto.codigo, (e) => {
            if (estado.operacoes.some((o) => Number(o.etapa) === Number(e.etapa))) { Swal.fire({ icon: "warning", title: "Etapa repetida", text: "Esta etapa já está na ordem." }); return; }
            estado.operacoes.push(novaDaEtapa(e));
            marcarAlterado();
            desenharOperacoes({ previsao: true });
        });
    });
}

export const operacoesParaEnvio = () => estado.operacoes.map((o) => ({
    id: o.id || 0, etapa: o.etapa, tempo: o.tempo, setup: o.setup, recurso: Number(o.recurso) || 0, celula: Number(o.celula) || 0,
    ferramenta: Number(o.ferramenta) || 0, ferramenta_tipo: o.ferramenta ? o.ferramenta_tipo || "F" : "F",
}));
