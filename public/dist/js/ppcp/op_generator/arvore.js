import { escapar, plural } from "../utils/etapas.js";
import { temFilhos, tempoTotal, percorrer } from "./calculo.js";

/*
 * Gerador de OPs: desenho da árvore (classes .tn-arvore de telas_nova.css). Cada produto é uma linha com o recuo do
 * nível; as operações ficam recolhidas num resumo e cada uma abre os campos ao clicar em "Editar".
 */
export const dataHora = (v) => (v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)} ${v.slice(11, 16)}` : "—");
export const textoRoteiro = (r) => `Roteiro ${r.numero} ${r.origem === "grupo" ? `do grupo ${r.grupo}` : "do produto"}`;

const nomeDe = (lista, codigo, campo) => {
    const item = codigo ? lista.find((x) => String(x.CODIGO) === String(codigo)) : null;
    return item ? item[campo] : "";
};

/** Opções do campo: só cadastros ativos do vínculo, mais o já gravado na etapa mesmo que esteja inativo. */
function opcoes(lista, atual, campo, vazio) {
    const itens = lista.filter((x) => x.ATIVO !== "N" || String(x.CODIGO) === String(atual));
    return `<option value="">${itens.length ? vazio : "Nenhum vinculado"}</option>${itens.map((x) => `<option value="${escapar(x.CODIGO)}"${String(x.CODIGO) === String(atual) ? " selected" : ""}>${escapar(x[campo])}</option>`).join("")}`;
}

/** Resumo da operação numa linha: tempo, onde é feita e o período. */
export function resumoOperacao(op, cadastros) {
    const onde = [nomeDe(cadastros.celulas, op.cod_celula_ter, "NOME"), nomeDe(cadastros.maquinas, op.cod_maquina, "DESCRICAO"), nomeDe(cadastros.recursos, op.resource, "NOME")].filter(Boolean);
    return `<span class="grid-numero">${escapar(op.time || "00:00:00")}</span>${op.setup && !/^[0:]*$/.test(op.setup) ? ` + setup <span class="grid-numero">${escapar(op.setup)}</span>` : ""}
        · ${onde.length ? escapar(onde.join(" · ")) : "sem célula de trabalho"} · <span class="grid-numero">${dataHora(op.data_inicio)} a ${dataHora(op.data_fim)}</span>`;
}

function edicaoOperacao(no, op, i, cadastros) {
    const id = `op_${no.code.replace(/\./g, "_")}_${i}`;
    const maquinas = cadastros.maquinas.filter((m) => String(m.CELULA_TRAB) === String(op.cod_celula_ter));
    const recursos = cadastros.recursos.filter((r) => String(r.CODIGO) === String(op.resource) || (r.TIPO !== "O" && String(r.COD_TIPO) === String(op.cod_maquina)));
    const campo = (rotulo, nome, html) => `<div class="form-group"><label for="${id}_${nome}">${rotulo}</label>${html.replace("<@", `<`).replace("@>", ` id="${id}_${nome}" data-campo="${nome}">`)}</div>`;
    return `<div class="tn-op-campos">
        ${campo("Tempo (hh:mm:ss)", "time", `<@input type="text" inputmode="numeric" maxlength="8" class="form-control campo-op" value="${escapar(op.time || "00:00:00")}"@>`)}
        ${campo("Célula de trabalho", "cod_celula_ter", `<@select class="form-control campo-op"@>${opcoes(cadastros.celulas, op.cod_celula_ter, "NOME", "Escolha")}</select>`)}
        ${campo("Máquina", "cod_maquina", `<@select class="form-control campo-op"@>${opcoes(maquinas, op.cod_maquina, "DESCRICAO", "Escolha")}</select>`)}
        ${campo("Recurso", "resource", `<@select class="form-control campo-op"@>${opcoes(recursos, op.resource, "NOME", "Escolha")}</select>`)}
        ${campo("Início", "data_inicio", `<@input type="datetime-local" class="form-control campo-op" value="${op.data_inicio || ""}"@>`)}
        ${campo("Fim", "data_fim", `<@input type="datetime-local" class="form-control campo-op" value="${op.data_fim || ""}"@>`)}
    </div>`;
}

function htmlOperacoes(no, cadastros) {
    const ops = no.operations || [];
    const r = no.roteiro;
    const trocar = (no.roteiros || []).length > 1 ? '<button type="button" class="btn btn-link btn-sm btn-trocar-roteiro"><i class="fas fa-exchange-alt mr-1"></i>Trocar roteiro</button>' : "";
    if (!r) {
        return `<div class="tn-no-ops"><span class="badge badge-warning" title="O produto e o grupo dele não têm roteiro: a ordem não pode ser gerada até ele ser cadastrado">Sem roteiro</span>
            <span class="ajuda">Cadastre em PPCP &gt; Roteiros de produção para gerar a ordem.</span></div>`;
    }
    const lista = no.opsExpanded ? `<ol class="tn-ops">${ops.map((op, i) => `
        <li class="tn-op" data-op="${i}">
            <div class="tn-op-linha">
                <span class="tn-op-seq grid-numero">${escapar(op.seq)}</span>
                <div class="tn-op-texto"><div class="grid-titulo">${escapar(op.name || "Sem descrição")}</div><div class="grid-subtitulo tn-op-resumo">${resumoOperacao(op, cadastros)}</div></div>
                <button type="button" class="btn btn-sm btn-light border btn-editar-op" aria-expanded="${!!op.editando}">${op.editando ? "Fechar" : "Editar"}</button>
            </div>
            ${op.editando ? edicaoOperacao(no, op, i, cadastros) : ""}
        </li>`).join("")}</ol>` : "";
    return `<div class="tn-no-ops">
        <button type="button" class="btn btn-link btn-sm btn-ops" aria-expanded="${!!no.opsExpanded}"><i class="fas fa-chevron-${no.opsExpanded ? "up" : "down"} mr-1"></i>${plural(ops.length, "operação", "operações")} · <span class="tn-no-tempo grid-numero">${tempoTotal(no)}</span></button>
        <span class="grid-subtitulo">${escapar(textoRoteiro(r))}${r.padrao ? " (padrão)" : ""}</span>${trocar}
    </div>${lista}`;
}

function htmlNo(no, cadastros) {
    const pai = temFilhos(no);
    const detalhes = [`Cód. ${escapar(no.codigo_sax)}`, no.num_original ? `Ref. ${escapar(no.num_original)}` : "", escapar(no.marca_nome || "")].filter(Boolean).join(" · ");
    const id = `no_${no.code.replace(/\./g, "_")}`;
    const avisos = [
        no.temOp && no.level === 0 ? '<span class="badge badge-warning">Ordem já gerada</span>' : "",
        no.erro ? '<span class="badge badge-danger">Estrutura não carregada</span> <button type="button" class="btn btn-link btn-sm btn-repetir">Tentar de novo</button>' : "",
        !no.erro && !pai && no.level === 0 ? '<span class="badge badge-light border">Sem estrutura</span> <span class="ajuda">Não gera ordem: cadastre os componentes no cadastro do produto.</span>' : "",
    ].filter(Boolean).join(" ");
    return `<li class="tn-no${no.level === 0 ? " tn-no-raiz" : ""}${pai ? "" : " tn-no-insumo"}" data-no="${no.code}" style="--nivel:${no.level}">
        <div class="tn-no-linha">
            ${pai ? `<button type="button" class="tn-no-abrir" aria-expanded="${!!no.expanded}" aria-label="${no.expanded ? "Recolher" : "Mostrar"} os componentes de ${escapar(no.name)}"><i class="fas fa-chevron-right"></i></button>` : '<span class="tn-no-abrir" aria-hidden="true"></span>'}
            ${pai ? `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input chk-no" id="${id}"${no.checked ? " checked" : ""}><label class="custom-control-label" for="${id}"><span class="sr-only">Gerar ordem de ${escapar(no.name)}</span></label></div>` : ""}
            <div class="tn-no-texto">
                <div class="grid-titulo">${escapar(no.name)}</div>
                <div class="grid-subtitulo"><span class="grid-numero">${no.code}</span> · ${detalhes}</div>
                ${avisos ? `<div class="tn-no-avisos">${avisos}</div>` : ""}
            </div>
            <div class="tn-no-campos">
                <div class="form-group"><label for="${id}_q">Quantidade (${escapar(no.unit)})</label><input type="number" min="0" step="any" id="${id}_q" class="form-control campo-no" data-campo="qty" value="${no.qty}"${no.checked ? "" : " disabled"}></div>
                ${pai ? `<div class="form-group"><label for="${id}_i">Início</label><input type="datetime-local" id="${id}_i" class="form-control campo-no" data-campo="startDate" value="${no.startDate || ""}"></div>
                <div class="form-group"><label for="${id}_f">Fim</label><input type="datetime-local" id="${id}_f" class="form-control campo-no" data-campo="_endDate" value="${no._endDate || ""}"></div>` : ""}
            </div>
        </div>
        ${pai ? htmlOperacoes(no, cadastros) : ""}
    </li>`;
}

export function desenharArvore(container, raizes, cadastros) {
    const linhas = [];
    const visitar = (no) => {
        linhas.push(htmlNo(no, cadastros));
        if (no.expanded) (no.children || []).forEach(visitar);
    };
    raizes.forEach(visitar);
    container.html(`<ul class="tn-arvore">${linhas.join("")}</ul>`);
}

/** Atualiza valores, datas e resumos na tela sem redesenhar, para o campo em uso não perder o foco. */
export function atualizarValores(container, raizes, cadastros) {
    const linhas = new Map(container.find("[data-no]").get().map((li) => [li.dataset.no, li]));
    const trocarValor = (campo, valor) => { if (campo && campo !== document.activeElement) campo.value = valor ?? ""; };
    percorrer(raizes, (no) => {
        const li = linhas.get(no.code);
        if (!li) return;
        li.querySelectorAll(".campo-no").forEach((c) => trocarValor(c, no[c.dataset.campo]));
        const tempo = li.querySelector(".tn-no-tempo");
        if (tempo) tempo.textContent = tempoTotal(no);
        li.querySelectorAll("[data-op]").forEach((linha) => {
            const op = no.operations[Number(linha.dataset.op)];
            linha.querySelector(".tn-op-resumo").innerHTML = resumoOperacao(op, cadastros);
            linha.querySelectorAll('.campo-op[type="datetime-local"]').forEach((c) => trocarValor(c, op[c.dataset.campo]));
        });
    });
}
