import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";
import { escapar, dataBr, base, janela, falhou } from "../helpers/acoes_registro.js";
import { avisoPermissao } from "../helpers/permissao.js";
import { abrirBusca } from "../helpers/modal_busca.js";
import { configBuscaColaborador, textoColaborador } from "../helpers/buscas/colaborador.js";
import { seloSituacao, seloPrioridade, selosAlerta, PRIORIDADES } from "../project/tasks/utils/comum.js";

/*
 * Tarefas ligadas a um título do Financeiro ("Adicionar Tarefa" do SAX desktop), comuns a Recebimentos ("R", 102.28)
 * e Pagamentos ("G", 115.19). É a mesma tarefa de Projetos e do CRM: aparece em Minhas tarefas, com o título na origem.
 *
 *   ITEM_TAREFA                                         item do "Mais ações" (permissão data-aviso-tarefa da .tela)
 *   abrirTarefa({ tipo, codigos, subtitulo, aoConcluir })   janela: uma tarefa por título, até 100
 *   ligarTarefasLote({ tipo, marcados, aoConcluir }) / atualizarBotaoTarefas(qtd)   botão #btnTarefas do cabeçalho
 *   resumoTarefas(tipo, codigo) / secaoTarefas(tipo, codigo, resumo)    seção da prévia
 *   carregarTarefas(tipo, codigo)                       seção "Tarefas" do formulário (includes/tarefas_titulo.php)
 *   confirmarTarefas(resultado)                         exclusão do título com tarefas (409 confirmar_tarefas)
 */

const MAX_LOTE = 100;
const LADO = {
    R: { nome: "Recebimento", rota: "financial/receipts", parametro: "recebimento" },
    G: { nome: "Pagamento", rota: "financial/payments", parametro: "pagamento" },
};

export const ITEM_TAREFA = ["tarefa", "fa-tasks", "Adicionar tarefa"];

const formularioCompleto = (tipo, codigo) => `${base()}/project/tasks/create?${LADO[tipo].parametro}=${encodeURIComponent(codigo)}&voltar=${encodeURIComponent(`${LADO[tipo].rota}/view/${codigo}`)}`;

/** Janela da tarefa. Um título: título e descrição já preenchidos. Vários: uma tarefa para cada, com os mesmos dados. */
export async function abrirTarefa({ tipo, codigos, subtitulo = "", aoConcluir = () => {} }) {
    const lista = [...new Set(codigos.map(String))];
    if (lista.length > MAX_LOTE) return Swal.fire({ icon: "info", title: "Muitos títulos marcados", text: `Crie tarefas para até ${MAX_LOTE} títulos por vez (${lista.length} marcados).`, confirmButtonText: "Entendi" });
    const um = lista.length === 1;
    const { nome } = LADO[tipo];
    const $m = janela(um ? "Adicionar tarefa" : `Adicionar tarefa a ${lista.length} títulos`, um ? subtitulo : "Uma tarefa para cada título, com os mesmos dados", "modal-lg");
    let padrao = { titulo: "", descricao: "" };
    let aviso = "";
    if (um) {
        const r = await api_requisicao("GET", `/projeto_tarefa/crm/${tipo}/${encodeURIComponent(lista[0])}/resumo`);
        if (!r.ok) return falhou($m, r);
        if (!r.dados.pode_criar) return falhou($m, { status: 403, mensagem: r.dados.aviso_criar });
        padrao = (r.dados.registro && r.dados.registro.padrao) || padrao;
        const abertas = Number(r.dados.tarefas_abertas) || 0;
        if (abertas) aviso = `<div class="alert alert-light border"><i class="fas fa-info-circle text-info mr-1"></i>Este título já tem ${abertas} tarefa${abertas === 1 ? "" : "s"} aberta${abertas === 1 ? "" : "s"}.</div>`;
    }
    let responsavel = "";
    $m.find(".modal-body").html(`${aviso}
        <form id="tt_form" novalidate>
            <div class="form-group">
                <label for="tt_titulo"${um ? ' class="obrigatorio"' : ""}>Título da tarefa</label>
                <input type="text" id="tt_titulo" class="form-control" maxlength="200" autocomplete="off" value="${escapar(padrao.titulo)}" placeholder="${um ? "" : `${nome} e o documento de cada título`}">
                ${um ? "" : `<div class="ajuda">Em branco, cada tarefa fica com "${nome}" e o documento do título.</div>`}
            </div>
            <div class="form-row">
                <div class="form-group col-md-6">
                    <label for="tt_responsavel">Responsável</label>
                    <div class="input-group">
                        <input type="text" id="tt_responsavel" class="form-control" readonly placeholder="Escolher">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="tt_buscar" title="Escolher o responsável" aria-label="Escolher o responsável"><i class="fas fa-search"></i></button></div>
                    </div>
                </div>
                <div class="form-group col-md-6">
                    <label for="tt_prioridade">Prioridade</label>
                    <select id="tt_prioridade" class="form-control">${Object.entries(PRIORIDADES).map(([v, p]) => `<option value="${v}"${v === "2" ? " selected" : ""}>${p.texto}</option>`).join("")}</select>
                </div>
                <div class="form-group col-6"><label for="tt_inicio">Início previsto</label><input type="date" id="tt_inicio" class="form-control"></div>
                <div class="form-group col-6"><label for="tt_fim">Prazo</label><input type="date" id="tt_fim" class="form-control"></div>
            </div>
            <div class="form-group">
                <label for="tt_descricao">Descrição</label>
                <textarea id="tt_descricao" class="form-control" rows="4" maxlength="5000">${escapar(padrao.descricao)}</textarea>
            </div>
            ${um ? "" : `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="tt_historico" checked>
                <label class="custom-control-label" for="tt_historico">Incluir o histórico de cada título na descrição</label></div>`}
            ${um ? `<a class="small" href="${formularioCompleto(tipo, lista[0])}">Abrir o formulário completo (auxiliares, interessados e observações)</a>` : ""}
        </form>`);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="submit" form="tt_form" class="btn btn-primary"><i class="fas fa-check mr-1"></i>${um ? "Criar tarefa" : `Criar ${lista.length} tarefas`}</button>`);

    $m.on("click", "#tt_buscar, #tt_responsavel", () => abrirBusca({
        ...configBuscaColaborador({ titulo: "Responsável pela tarefa" }),
        aoSelecionar: (r) => { responsavel = r.codigo; $m.find("#tt_responsavel").val(textoColaborador(r)); },
        aoLimpar: () => { responsavel = ""; $m.find("#tt_responsavel").val(""); },
        temValor: () => !!responsavel,
    }));
    $m.on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
    $m.on("submit", "#tt_form", async (e) => {
        e.preventDefault();
        const v = (campo) => String($m.find(campo).val() || "").trim();
        const corpo = {
            tipo, titulos: lista, titulo: v("#tt_titulo"), descricao: v("#tt_descricao"), prioridade: Number(v("#tt_prioridade")) || 2,
            responsavel_id: responsavel || null, inicio_previsto: v("#tt_inicio") || null, fim_previsto: v("#tt_fim") || null,
            // Um título: a descrição da tela já traz o histórico
            historico: um ? false : $m.find("#tt_historico").is(":checked"),
        };
        const pendentes = [];
        if (um && !corpo.titulo) pendentes.push(["#tt_titulo", "Informe o título da tarefa"]);
        if (corpo.inicio_previsto && corpo.fim_previsto && corpo.fim_previsto < corpo.inicio_previsto) pendentes.push(["#tt_fim", "O prazo não pode ser antes do início"]);
        if (pendentes.length) {
            pendentes.forEach(([campo]) => $m.find(campo).addClass("is-invalid"));
            toastr["warning"](`${pendentes.map(([, texto]) => texto).join(". ")}.`);
            return $m.find(pendentes[0][0]).trigger("focus");
        }
        const $botao = $m.find(".modal-footer .btn-primary").prop("disabled", true);
        const r = await api_requisicao("POST", "/projeto_tarefa/titulos", corpo);
        $botao.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, um ? "Não foi possível criar a tarefa" : "Nenhuma tarefa foi criada");
        toastr["success"](r.dados.message);
        $m.modal("hide");
        aoConcluir();
    });
}

/** Botão "Tarefa" do cabeçalho: uma tarefa para cada título marcado na grade. */
export function ligarTarefasLote({ tipo, marcados, aoConcluir }) {
    $("#btnTarefas").on("click", () => {
        const codigos = marcados();
        if (!codigos.length) return toastr["info"]("Marque na primeira coluna os títulos.");
        abrirTarefa({ tipo, codigos, subtitulo: `Título ${escapar(codigos[0])}`, aoConcluir });
    });
}
export function atualizarBotaoTarefas(qtd) {
    $("#btnTarefas").prop("disabled", qtd === 0).html(`<i class="fas fa-tasks mr-1"></i> Tarefa${qtd ? ` (${qtd})` : ""}`);
}

/** Tarefas do título para a prévia; null quando a base ainda não tem as tarefas ou a consulta falhou. */
export async function resumoTarefas(tipo, codigo) {
    const r = await api_requisicao("GET", `/projeto_tarefa/crm/${tipo}/${encodeURIComponent(codigo)}/resumo`, null, { silencioso: true }).catch(() => null);
    return r && r.ok ? r.dados : null;
}

/** Seção "Tarefas" da prévia: abertas, atrasadas e a próxima. atributo: o do menu da tela (acao-receber / acao-pagar). */
export function secaoTarefas(codigo, resumo, atributo) {
    if (!resumo) return "";
    const aviso = avisoPermissao("tarefa");
    const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
    const p = resumo.proxima_tarefa;
    return `<section class="pd-secao"><h3>Tarefas</h3>
        <button type="button" class="btn btn-sm btn-outline-primary mb-2" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-${atributo}="tarefa" data-codigo="${escapar(codigo)}"`}><i class="fas fa-plus mr-1"></i>Adicionar tarefa</button>
        ${resumo.total ? `${linha("Abertas", String(resumo.tarefas_abertas || 0))}${resumo.tarefas_atrasadas ? linha("Atrasadas", `<span class="text-danger font-weight-bold">${resumo.tarefas_atrasadas}</span>`) : ""}
            ${p ? linha("Próxima", `<a href="${base()}/project/tasks/view/${encodeURIComponent(p.codigo)}">${escapar(p.titulo)}</a>${p.prazo ? ` · ${dataBr(p.prazo)}` : ""}`) : ""}` : '<p class="text-muted mb-0">Nenhuma tarefa.</p>'}</section>`;
}

/** Seção "Tarefas" do formulário do título: a lista com responsável, prazo e situação, e o "Adicionar tarefa". */
export async function carregarTarefas(tipo, codigo) {
    $("#btn_nova_tarefa").off("click.tarefa").on("click.tarefa", () => abrirTarefa({ tipo, codigos: [codigo], subtitulo: `Título ${escapar(codigo)}`, aoConcluir: () => carregarTarefas(tipo, codigo) }));
    const r = await api_requisicao("GET", `/projeto_tarefa?crm_tipo=${tipo}&crm_id=${encodeURIComponent(codigo)}&limit=100&offset=0`, null, { silencioso: true });
    if (!r.ok || !r.dados || !Array.isArray(r.dados.data)) {
        return $("#lista_tarefas").html(`<p class="text-muted mb-0">${r.status === 403 ? "Sem permissão para ver as tarefas." : "Não foi possível carregar as tarefas."}</p>`);
    }
    const lista = r.dados.data;
    const abertas = lista.filter((t) => !["C", "X"].includes(t.situacao)).length;
    $("#resumo_tarefas").text(lista.length ? `(${abertas} aberta${abertas === 1 ? "" : "s"})` : "");
    $("#lista_tarefas").html(lista.map((t) => `
        <a class="d-flex flex-wrap justify-content-between align-items-center border-bottom py-2 text-reset" style="gap:.5rem" href="${base()}/project/tasks/view/${t.id}">
            <span style="overflow-wrap:anywhere"><span class="grid-titulo">${escapar(t.titulo)}</span>
                <span class="grid-subtitulo d-block">${escapar(String(t.nome_responsavel || "").trim() || "Sem responsável")}${t.fim_previsto ? ` · prazo ${dataBr(t.fim_previsto)}` : ""}</span></span>
            <span>${selosAlerta(t)} ${Number(t.prioridade) === 2 ? "" : seloPrioridade(t.prioridade)} ${seloSituacao(t.situacao)}</span>
        </a>`).join("") || '<p class="text-muted mb-0">Nenhuma tarefa neste título.</p>');
}

/** Exclusão de título com tarefas: mostra a quantidade e pergunta. true = excluir de novo com ?tarefas=1. */
export async function confirmarTarefas(resultado) {
    const c = await Swal.fire({
        icon: "warning", title: "Excluir também as tarefas?", text: resultado.mensagem,
        showCancelButton: true, confirmButtonText: "Excluir títulos e tarefas", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
    });
    return c.isConfirmed;
}
export const pedeTarefas = (r) => !r.ok && r.status === 409 && !!r.dados && r.dados.codigo === "confirmar_tarefas";
