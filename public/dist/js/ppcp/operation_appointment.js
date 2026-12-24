import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";
import { avisoPermissao } from "../helpers/permissao.js";
import { iniciarHistorico } from "../helpers/historico.js";
import { buscarFornecedor, textoFornecedor } from "../helpers/buscas/fornecedor.js";
import { buscarRecurso, buscarCelula } from "./routings/form/buscas.js";

/*
 * PPCP > Apontamento direto: terminal de chão de fábrica do SAX desktop (u_cadastrooperacao.pas). Lê o código de
 * barras da operação (Enter ou ?cod_barras=) e aponta pela API /apontamento/* (a mesma do aplicativo):
 *   entradas (fornecedor obrigatório na célula externa), iniciar (F4) e finalizar (F5) o apontamento, pausar com motivo
 *   (F6) e retomar (F7), apontamento manual (400.11), observações (F9), finalizar a operação (F10), trocar recurso e
 *   célula da operação (400.06/400.07) e o histórico da operação (log_alteracao, tabela apontamento).
 * Cronômetros como o desktop: tempo decorrido desde o início da operação, tempo de esforço (soma dos apontamentos,
 * contando o aberto até agora ou até o início da pausa) e tempo restante da célula (tempo da célula − esforço, "(-)"
 * quando passou). Sem a permissão o botão aparece e o clique mostra o aviso (data-aviso-* na .tela).
 */

const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const numero = (v) => { const n = parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const doisDigitos = (n) => String(n).padStart(2, "0");
const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`; };
const horaAgora = () => { const d = new Date(); return `${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}:${doisDigitos(d.getSeconds())}`; };
const COR_BOTAO = "#1e1d3f";

const SITUACOES = {
    "NAO INICIADA": { texto: "Não iniciada", cor: "secondary" },
    "EM ANDAMENTO": { texto: "Em andamento", cor: "primary" },
    PAUSADA: { texto: "Pausada", cor: "warning" },
    FINALIZADO: { texto: "Finalizada", cor: "success" },
};

/* ------------------------------------------------------------------ estado */

let op = null;            // GET /apontamento/barras/:cod
let entradas = [];
let apontamentos = [];
let paradas = [];
let motivos = null;       // motivos de pausa (carregados na primeira pausa)
let relogio = null;
let obsGravada = "";

const codAtual = () => (op ? op.cod_barras : "");
const terceirizada = () => !!(op && op.celula && op.celula.terceirizada);
const apontamentoAberto = () => apontamentos.find((a) => a.em_andamento) || null;
const pausaAberta = () => paradas.find((p) => p.em_andamento) || null;
const bloqueada = () => !op || op.situacao === "FINALIZADO" || op.op_encerrada;

/* ------------------------------------------------------------------ API */

const api = (metodo, endpoint, corpo = null) => api_requisicao(metodo, endpoint, corpo);

/** Erro da API: ordem das operações (422 com a lista), validações (400) e o aviso padrão (403/409/422/404...). */
function falhou(r, titulo) {
    const d = r.dados || {};
    if (r.status === 422 && Array.isArray(d.operacoes_pendentes) && d.operacoes_pendentes.length) {
        return Swal.fire({
            icon: "warning", title: "Siga a ordem das operações",
            html: `<p>${escapar(r.mensagem)}</p><ul class="text-left mb-0">${d.operacoes_pendentes.map((o) => `<li>${escapar(o.prioridade)}ª ${escapar(o.descricao)} · ${escapar((SITUACOES[o.situacao] || {}).texto || o.situacao || "não iniciada")} · cód. barras ${escapar(o.cod_barras)}</li>`).join("")}</ul>`,
            confirmButtonColor: COR_BOTAO,
        });
    }
    if (r.status === 400) return Swal.fire({ icon: "warning", title: titulo, text: r.mensagem || "Revise os dados e tente novamente.", confirmButtonColor: COR_BOTAO });
    return avisarErroApi(r, titulo);
}

/* ------------------------------------------------------------------ leitura e carga */

async function abrirOperacao(cod) {
    cod = String(cod || "").trim();
    if (!cod) {
        $("#cod_barras").trigger("focus");
        return;
    }
    if (!(await confirmarSaidaObs())) return;
    const r = await api("GET", `/apontamento/barras/${encodeURIComponent(cod)}`);
    if (!r.ok) {
        await falhou(r, "Operação não encontrada");
        $("#cod_barras").trigger("select").trigger("focus");
        return;
    }
    const mudou = !op || op.cod_barras !== r.dados.data.cod_barras;
    op = r.dados.data;
    $("#cod_barras").val(op.cod_barras);
    history.replaceState(null, "", `${location.pathname}?cod_barras=${encodeURIComponent(op.cod_barras)}`);
    await carregarListas();
    if (mudou) prepararOperacaoNova();
    desenharOperacao();
}

/** Recarrega a operação e as listas depois de uma gravação (mantém a operação aberta). */
async function recarregar() {
    if (!op) return;
    const r = await api("GET", `/apontamento/barras/${encodeURIComponent(op.cod_barras)}`);
    if (r.ok) op = r.dados.data;
    await carregarListas();
    desenharOperacao();
    reiniciarHistorico();
}

async function carregarListas() {
    const cb = encodeURIComponent(op.cod_barras);
    const [e, a, p] = await Promise.all([
        api("GET", `/apontamento/${cb}/entradas`),
        api("GET", `/apontamento/${cb}/apontamentos`),
        api("GET", `/apontamento/${cb}/paradas`),
    ]);
    entradas = e.ok ? e.dados.data || [] : [];
    apontamentos = a.ok ? a.dados.data || [] : [];
    paradas = p.ok ? p.dados.data || [] : [];
    if (!e.ok || !a.ok || !p.ok) toastr["warning"]("Não foi possível carregar todas as listas da operação. Tente ler o código de novo.");
}

/** Operação diferente: limpa formulários, observação e histórico. */
function prepararOperacaoNova() {
    obsGravada = op.observacao || "";
    $("#observacao").val(obsGravada);
    $("#obs_status").text("");
    limparFornecedor("entrada");
    limparFornecedor("manual");
    $("#entrada_quantidade").val("");
    $("#form_manual")[0].reset();
    $("#manual_perdido").val(0);
    $("#bloco_manual").collapse("hide");
    reiniciarHistorico(true);
}

function limparTela() {
    op = null;
    entradas = []; apontamentos = []; paradas = [];
    obsGravada = "";
    $("#observacao").val("");
    pararRelogio();
    $("#card_operacao, #secoes_operacao").addClass("d-none");
    $("#cod_barras").val("");
    history.replaceState(null, "", location.pathname);
    setTimeout(() => $("#cod_barras").trigger("focus"), 50);
}

/* ------------------------------------------------------------------ desenho */

function desenharOperacao() {
    const sit = SITUACOES[op.situacao] || { texto: op.situacao || "-", cor: "secondary" };
    $("#op_produto").text(op.produto_descricao || "Produto não identificado");
    $("#op_subtitulo").text([
        op.prioridade ? `${op.prioridade}ª operação` : "",
        op.operacao_descricao || "",
        `cód. barras ${op.cod_barras}`,
    ].filter(Boolean).join(" · "));
    $("#op_situacao").attr("class", `badge ap-selo badge-${sit.cor}`).text(sit.texto);
    $("#op_producao").text(`${op.producao_id || "-"}${op.lote ? ` · lote ${op.lote}` : ""}`);
    $("#op_quantidade").text(qtd(op.producao_quantidade));
    $("#op_celula").text(op.celula && op.celula.nome ? op.celula.nome : "Sem célula");
    $("#op_celula_tipo").attr("class", `badge ${terceirizada() ? "badge-info" : "badge-light"}`).text(op.celula && op.celula.tipo ? (terceirizada() ? "Externa" : "Interna") : "");
    $("#op_recurso").text(op.recurso && op.recurso.nome ? op.recurso.nome : "Sem recurso");
    $("#op_tempo_previsto").text(op.tempo_previsto && op.tempo_previsto !== "00:00:00" ? op.tempo_previsto : "-");
    const produzido = apontamentos.reduce((s, a) => s + numero(a.produzido), 0);
    const perdido = apontamentos.reduce((s, a) => s + numero(a.perdido), 0);
    $("#op_produzido").text(`${qtd(produzido)} / ${qtd(perdido)}`);

    let aviso = "";
    if (op.op_encerrada) aviso = `A ordem de produção ${escapar(op.producao_id)} está encerrada: a operação só pode ser consultada. Para apontar, estorne o encerramento em <a href="${base()}/ppcp/production_orders/view/${encodeURIComponent(op.producao_id)}">Ordens de produção</a>.`;
    else if (op.situacao === "FINALIZADO") aviso = "Esta operação está finalizada: só pode ser consultada.";
    $("#op_aviso").html(aviso).toggleClass("d-none", !aviso);

    $(".ap-fornecedor").toggleClass("d-none", !terceirizada());
    $(".ap-col-externa").toggle(terceirizada());
    $("#rotulo_manual_entrada").toggleClass("obrigatorio", terceirizada());

    desenharEntradas();
    desenharApontamentos();
    desenharParadas();
    atualizarBotoes();
    $("#obs_indicador").text(obsGravada ? "· há observação" : "");
    $("#card_operacao, #secoes_operacao").removeClass("d-none");
    iniciarRelogio();
}

function vazio(colunas, texto) {
    return `<tr><td colspan="${colunas}" class="text-center text-muted py-3">${texto}</td></tr>`;
}

function botaoExcluir(classe, id, titulo) {
    return `<button type="button" class="btn btn-sm btn-outline-danger ${classe}" data-id="${escapar(id)}" data-acao="excluir" title="${escapar(titulo)}"><i class="fas fa-trash"></i><span class="sr-only">${escapar(titulo)}</span></button>`;
}

function desenharEntradas() {
    const colunas = terceirizada() ? 5 : 4;
    const total = entradas.reduce((s, e) => s + numero(e.quantidade), 0);
    $("#total_entradas").text(entradas.length ? `· ${qtd(total)} de ${qtd(op.producao_quantidade)}` : "");
    $("#lista_entradas").html(entradas.length ? entradas.map((e) => `
        <tr>
            <td>${escapar(dataBr(e.data_entrada))} ${escapar(String(e.hora_entrada || "").slice(0, 5))}</td>
            <td class="text-right grid-numero">${qtd(e.quantidade)}</td>
            ${terceirizada() ? `<td>${escapar(e.fornecedor_nome || "-")}</td>` : ""}
            <td class="grid-numero">${escapar(e.cod_barras_entrada || "-")}</td>
            <td class="text-right">${bloqueada() ? "" : botaoExcluir("ap-excluir-entrada", e.id, "Excluir entrada")}</td>
        </tr>`).join("") : vazio(colunas, "Nenhuma entrada registrada."));

    // Entradas do apontamento manual
    const atual = $("#manual_entrada").val();
    $("#manual_entrada").html(`<option value="">${terceirizada() ? "Escolha a entrada" : entradas.length === 1 ? "A única entrada da operação" : "Sem entrada"}</option>`
        + entradas.map((e) => `<option value="${escapar(e.cod_barras_entrada)}">${escapar(e.cod_barras_entrada)} · ${qtd(e.quantidade)}${e.fornecedor_nome ? ` · ${escapar(e.fornecedor_nome)}` : ""}</option>`).join(""));
    if (atual && entradas.some((e) => e.cod_barras_entrada === atual)) $("#manual_entrada").val(atual);
    else if (entradas.length === 1 && terceirizada()) $("#manual_entrada").val(entradas[0].cod_barras_entrada);
}

const instante = (data, hora) => (data && hora ? new Date(`${String(data).slice(0, 10)}T${String(hora).slice(0, 8)}`) : null);

function duracao(segundos, comDias = true) {
    const negativo = segundos < 0;
    let s = Math.floor(Math.abs(segundos));
    const dias = Math.floor(s / 86400);
    s -= dias * 86400;
    const texto = `${doisDigitos(Math.floor(s / 3600))}:${doisDigitos(Math.floor((s % 3600) / 60))}:${doisDigitos(s % 60)}`;
    const total = comDias && dias > 0 ? `${dias} dia(s) e ${texto}` : (comDias ? texto : `${doisDigitos(dias * 24 + Math.floor(s / 3600))}:${texto.slice(3)}`);
    return negativo ? `(-)${total}` : total;
}

function desenharApontamentos() {
    const colunas = terceirizada() ? 8 : 7;
    const total = apontamentos.reduce((s, a) => s + numero(a.produzido), 0);
    $("#total_apontamentos").text(apontamentos.length ? `· produzido ${qtd(total)}` : "");
    $("#lista_apontamentos").html(apontamentos.length ? apontamentos.map((a) => {
        const ini = instante(a.data_inicio, a.hora_inicio);
        const fim = a.em_andamento ? null : instante(a.data_fim || a.data_inicio, a.hora_fim);
        const dur = ini && fim ? duracao((fim - ini) / 1000, false) : "";
        const acoes = bloqueada() ? "" : `${a.em_andamento ? `<button type="button" class="btn btn-sm btn-outline-primary ap-finalizar-item" data-id="${escapar(a.id)}" data-acao="apontar" title="Finalizar este apontamento"><i class="fas fa-flag-checkered"></i><span class="sr-only">Finalizar</span></button>` : ""}${botaoExcluir("ap-excluir-apontamento", a.id, "Excluir apontamento")}`;
        return `
        <tr>
            <td>${escapar(dataBr(a.data_inicio))} ${escapar(String(a.hora_inicio || "").slice(0, 5))}</td>
            <td>${a.em_andamento ? "-" : `${escapar(dataBr(a.data_fim))} ${escapar(String(a.hora_fim || "").slice(0, 5))}`}</td>
            <td class="text-right grid-numero">${escapar(dur || "-")}</td>
            <td class="text-right grid-numero">${qtd(a.produzido)}</td>
            <td class="text-right grid-numero">${qtd(a.perdido)}</td>
            ${terceirizada() ? `<td>${escapar(a.fornecedor_nome || "-")}</td>` : ""}
            <td>${a.em_andamento ? '<span class="badge badge-primary">Em andamento</span>' : '<span class="badge badge-success">Finalizado</span>'}</td>
            <td class="text-right text-nowrap">${acoes}</td>
        </tr>`;
    }).join("") : vazio(colunas, "Nenhum apontamento registrado."));
}

function desenharParadas() {
    $("#total_paradas").text(paradas.length ? `· ${paradas.length}` : "");
    $("#lista_paradas").html(paradas.length ? paradas.map((p) => `
        <tr>
            <td>${escapar(p.motivo_descricao || "Sem motivo")}</td>
            <td>${escapar(dataBr(p.data_inicio))} ${escapar(String(p.hora_inicio || "").slice(0, 5))}</td>
            <td>${p.em_andamento ? "-" : escapar(String(p.hora_fim || "").slice(0, 5))}</td>
            <td>${p.em_andamento ? '<span class="badge badge-warning">Em andamento</span>' : '<span class="badge badge-secondary">Encerrada</span>'}</td>
            <td class="text-right text-nowrap">${bloqueada() ? "" : `${p.em_andamento ? `<button type="button" class="btn btn-sm btn-outline-info ap-retomar-item" data-id="${escapar(p.id)}" data-acao="apontar" title="Encerrar a pausa e retomar"><i class="fas fa-play"></i><span class="sr-only">Retomar</span></button> ` : ""}${botaoExcluir("ap-excluir-parada", p.id, "Excluir pausa")}`}</td>
        </tr>`).join("") : vazio(5, "Nenhuma pausa registrada."));
    aplicarPermissoes($("#lista_entradas, #lista_apontamentos, #lista_paradas"));
}

/** Botões do terminal conforme a situação, como o desktop (cbSituacaoPropertiesChange). */
function atualizarBotoes() {
    const sit = op.situacao;
    const aberto = apontamentoAberto();
    const pausa = pausaAberta();
    const travada = bloqueada();
    $("#btn_iniciar").prop("disabled", travada || !!aberto || !!pausa || sit === "PAUSADA");
    $("#btn_pausar").prop("disabled", travada || sit !== "EM ANDAMENTO" || !!pausa);
    $("#btn_retomar").prop("disabled", travada || !(pausa || sit === "PAUSADA"));
    $("#btn_finalizar_apontamento").prop("disabled", travada || !aberto || !!pausa);
    $("#btn_finalizar_operacao").prop("disabled", travada || !["EM ANDAMENTO", "PAUSADA"].includes(sit));
    $("#form_entrada :input, #form_manual :input, #link_manual, #observacao, #btn_gravar_obs").prop("disabled", travada);
    $("#link_manual").toggleClass("disabled", travada);
    $("#btn_trocar_recurso, #btn_trocar_celula").prop("disabled", travada);
}

/* ------------------------------------------------------------------ cronômetros */

function segundosEsforco() {
    const pausa = pausaAberta();
    const agora = new Date();
    return apontamentos.reduce((s, a) => {
        const ini = instante(a.data_inicio, a.hora_inicio);
        if (!ini) return s;
        let fim = a.em_andamento ? (pausa ? instante(pausa.data_inicio, pausa.hora_inicio) || agora : agora) : instante(a.data_fim || a.data_inicio, a.hora_fim);
        if (!fim) return s;
        return s + Math.max(0, (fim - ini) / 1000);
    }, 0);
}

function segundosCelula() {
    const t = String((op.celula && op.celula.tempo_celula) || "");
    const m = t.match(/^(\d+):(\d{2}):(\d{2})/);
    return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
}

function atualizarCronometros() {
    if (!op) return;
    const iniciada = op.situacao !== "NAO INICIADA" && op.data_inicio && op.hora_inicio;
    const rodando = !bloqueada() && op.situacao === "EM ANDAMENTO";
    // Tempo decorrido: desde o início da operação (parado quando finalizada)
    const inicio = iniciada ? instante(op.data_inicio, op.hora_inicio) : null;
    $("#crono_decorrido").text(inicio && !bloqueada() ? duracao(Math.max(0, (new Date() - inicio) / 1000)) : (bloqueada() ? "—" : "00:00:00"));
    // Tempo de esforço: soma dos apontamentos
    const esforco = segundosEsforco();
    $("#crono_esforco").text(duracao(esforco));
    $("#crono_esforco").closest(".ap-cronometro").toggleClass("ap-rodando", rodando && !!apontamentoAberto());
    // Tempo restante da célula
    const celula = segundosCelula();
    if (celula > 0) {
        const restante = celula - esforco;
        $("#crono_restante").text(duracao(restante));
        $("#crono_celula_total").text(`tempo da célula: ${duracao(celula)}`);
        $("#crono_celula_bloco").toggleClass("ap-estourado", restante < 0);
    } else {
        $("#crono_restante").text("--:--:--");
        $("#crono_celula_total").text("tempo da célula não informado");
        $("#crono_celula_bloco").removeClass("ap-estourado");
    }
}

function iniciarRelogio() {
    pararRelogio();
    atualizarCronometros();
    if (!bloqueada()) relogio = setInterval(atualizarCronometros, 1000);
}

function pararRelogio() {
    if (relogio) clearInterval(relogio);
    relogio = null;
}

/* ------------------------------------------------------------------ permissões */

/** Sem a permissão da ação (data-aviso-<ação> na .tela), o botão continua visível e o clique mostra o aviso. */
function aplicarPermissoes($escopo = $(document)) {
    $escopo.find("[data-acao]").addBack("[data-acao]").each(function () {
        const aviso = avisoPermissao($(this).data("acao"));
        if (aviso) $(this).attr("data-sem-permissao", aviso);
    });
}

/* ------------------------------------------------------------------ fornecedor (célula externa) */

function limparFornecedor(prefixo) {
    $(`#${prefixo}_fornecedor`).val("");
    $(`#${prefixo}_fornecedor_texto`).val("");
}

function escolherFornecedor(prefixo) {
    buscarFornecedor({
        titulo: "Fornecedor da operação externa",
        aoSelecionar: (r) => {
            $(`#${prefixo}_fornecedor`).val(r.codigo);
            $(`#${prefixo}_fornecedor_texto`).val(textoFornecedor(r));
        },
        aoLimpar: () => limparFornecedor(prefixo),
        temValor: () => !!$(`#${prefixo}_fornecedor`).val(),
    });
}

/** Fornecedor da entrada (para sugerir no fim do apontamento da célula externa). */
function fornecedorDaEntrada(codBarrasEntrada) {
    const e = entradas.find((x) => x.cod_barras_entrada && x.cod_barras_entrada === codBarrasEntrada) || (entradas.length === 1 ? entradas[0] : null);
    return e && e.fornecedor_id ? { codigo: e.fornecedor_id, texto: `${e.fornecedor_id} - ${e.fornecedor_nome || ""}` } : null;
}

/* ------------------------------------------------------------------ respostas comuns */

/** Conta a pagar do fornecedor (célula externa) e encerramento automático da OP depois de finalizar. */
async function tratarRetornoFinal(d) {
    const conta = d && d.conta_pagar;
    if (conta && conta.pendenteLancamentoManual) {
        const s = conta.sugestao || {};
        await Swal.fire({
            icon: "info", title: "Lance a conta a pagar do fornecedor",
            html: `<p>O parâmetro do sistema pede o lançamento manual da conta a pagar do apontamento externo.</p>
                   <p class="mb-0 text-left small">Documento <b>${escapar(s.documento || op.cod_barras)}</b>${s.valor ? ` · valor sugerido <b>${(Number(s.valor) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</b>` : ""}<br>${escapar(s.historico || "")}</p>
                   <p class="mt-2 mb-0">Lance em Financeiro &gt; Contas a pagar.</p>`,
            confirmButtonColor: COR_BOTAO,
        });
    } else if (conta && conta.gerada) {
        toastr["info"](`Conta a pagar ${conta.codigo} gerada para o fornecedor (${(Number(conta.valor) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}).`);
    } else if (conta && conta.motivo) {
        toastr["warning"](conta.motivo);
    }

    const enc = d && d.op_encerrada;
    if (!enc) return;
    const urlOp = `${base()}/ppcp/production_orders/view/${encodeURIComponent(enc.producao)}`;
    if (enc.sucesso) {
        await Swal.fire({ icon: "success", title: "Ordem de produção encerrada", text: `Última operação finalizada: a ordem de produção ${enc.producao} foi encerrada automaticamente.`, confirmButtonColor: COR_BOTAO });
        return;
    }
    const lotes = Array.isArray(enc.lotes_necessarios) && enc.lotes_necessarios.length;
    const resposta = await Swal.fire({
        icon: "warning",
        title: lotes ? "Etapa finalizada; informe os lotes" : "Etapa finalizada; a ordem não foi encerrada",
        html: `<p>${escapar(String(enc.mensagem || "").replace(/<[^>]*>/g, ""))}</p>${lotes ? `<p class="small text-left mb-0">Falta informar lote/série de: ${enc.lotes_necessarios.map((l) => escapar(l.descricao || l.produto)).join(", ")}.</p>` : ""}
               <p class="mb-0 mt-2">Encerre a ordem de produção ${escapar(enc.producao)} pela tela de ordens de produção${lotes ? ", informando os lotes" : ""}.</p>`,
        showCancelButton: true, confirmButtonText: "Abrir a ordem de produção", cancelButtonText: "Agora não", confirmButtonColor: COR_BOTAO,
    });
    if (resposta.isConfirmed) window.open(urlOp, "_blank");
}

/* ------------------------------------------------------------------ entradas */

async function registrarEntrada() {
    const quantidade = numero($("#entrada_quantidade").val());
    const fornecedor = $("#entrada_fornecedor").val();
    const pendentes = [];
    if (!(quantidade > 0)) pendentes.push(["#entrada_quantidade", "Quantidade maior que zero"]);
    if (terceirizada() && !fornecedor) pendentes.push(["#btn_entrada_fornecedor", "Fornecedor (célula externa)"]);
    if (pendentes.length) return avisarPendentes(pendentes);
    const r = await api("POST", `/apontamento/${encodeURIComponent(codAtual())}/entradas`, { quantidade, fornecedor_id: fornecedor || null });
    if (!r.ok) return falhou(r, "Não foi possível registrar a entrada");
    toastr["success"](r.mensagem || "Entrada registrada.");
    $("#entrada_quantidade").val("");
    limparFornecedor("entrada");
    await recarregar();
}

function avisarPendentes(pendentes) {
    Swal.fire({
        icon: "warning", title: "Confira os campos",
        html: `Informe:<ul class="text-left mt-2 mb-0">${pendentes.map((p) => `<li>${escapar(p[1])}</li>`).join("")}</ul>`,
        confirmButtonColor: COR_BOTAO,
    }).then(() => $(pendentes[0][0]).trigger("focus"));
}

async function excluirEntrada(id) {
    const c = await Swal.fire({ icon: "warning", title: "Excluir a entrada?", text: "A entrada será removida da operação.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#c82333" });
    if (!c.isConfirmed) return;
    const r = await api("DELETE", `/apontamento/entradas/${encodeURIComponent(id)}`);
    if (!r.ok) return falhou(r, "Não foi possível excluir a entrada");
    toastr["success"](r.mensagem || "Entrada excluída.");
    await recarregar();
}

/* ------------------------------------------------------------------ apontamentos */

async function escolherEntrada(titulo) {
    const opcoes = {};
    entradas.forEach((e) => { opcoes[e.cod_barras_entrada] = `${e.cod_barras_entrada} · ${qtd(e.quantidade)}${e.fornecedor_nome ? ` · ${e.fornecedor_nome}` : ""}`; });
    const r = await Swal.fire({ icon: "question", title: titulo, input: "select", inputOptions: opcoes, inputPlaceholder: "Escolha a entrada", showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Cancelar", confirmButtonColor: COR_BOTAO, inputValidator: (v) => (!v ? "Escolha a entrada." : undefined) });
    return r.isConfirmed ? r.value : null;
}

async function iniciar() {
    if (!entradas.length) {
        await Swal.fire({ icon: "info", title: "Registre a entrada", text: "Antes de iniciar o apontamento, registre a entrada da quantidade nesta operação.", confirmButtonColor: COR_BOTAO });
        return $("#entrada_quantidade").trigger("focus");
    }
    let corpo = {};
    if (entradas.length > 1) {
        const cbe = await escolherEntrada("Qual entrada vai ser produzida?");
        if (!cbe) return;
        corpo = { cod_barras_entrada: cbe };
    }
    const r = await api("POST", `/apontamento/${encodeURIComponent(codAtual())}/apontamentos`, corpo);
    if (!r.ok) return falhou(r, "Não foi possível iniciar o apontamento");
    toastr["success"](r.mensagem || "Apontamento iniciado.");
    await recarregar();
}

let finalizandoId = null;

function abrirFinalizar(id, { finalizarOperacao = true } = {}) {
    const a = apontamentos.find((x) => String(x.id) === String(id));
    if (!a) return toastr["warning"]("Apontamento não encontrado. Leia o código de novo.");
    finalizandoId = a.id;
    // Sugestão do produzido: o que falta da OP (quantidade − produzido nos outros apontamentos), como o desktop
    const outros = apontamentos.filter((x) => x.id !== a.id).reduce((s, x) => s + numero(x.produzido), 0);
    const restante = Math.max(0, Math.round((numero(op.producao_quantidade) - outros) * 10000) / 10000);
    $("#finalizar_produzido").val(restante > 0 ? restante : "");
    $("#finalizar_perdido").val(0);
    $("#finalizar_operacao").prop("checked", finalizarOperacao);
    $("#finalizar_alerta").text("");
    $("#finalizar_resumo").text(`Início ${dataBr(a.data_inicio)} ${String(a.hora_inicio || "").slice(0, 5)} · quantidade da OP ${qtd(op.producao_quantidade)} · já produzido ${qtd(outros)}`);
    limparFornecedor("finalizar");
    if (terceirizada()) {
        const f = fornecedorDaEntrada(a.cod_barras_entrada);
        if (f) { $("#finalizar_fornecedor").val(f.codigo); $("#finalizar_fornecedor_texto").val(f.texto); }
    }
    $("#modal_finalizar").modal("show");
}

async function confirmarFinalizar() {
    const produzido = numero($("#finalizar_produzido").val());
    const perdido = numero($("#finalizar_perdido").val());
    const fornecedor = $("#finalizar_fornecedor").val();
    const finalizarOperacao = $("#finalizar_operacao").is(":checked");
    const pendentes = [];
    if (produzido < 0 || perdido < 0) pendentes.push("As quantidades não podem ser negativas.");
    else if (!(produzido > 0) && !(perdido > 0)) pendentes.push("Informe a quantidade produzida ou a perdida.");
    if (terceirizada() && !fornecedor) pendentes.push("Escolha o fornecedor (célula externa).");
    if (pendentes.length) {
        $("#finalizar_alerta").text(pendentes.join(" "));
        return $(produzido > 0 || perdido > 0 ? "#btn_finalizar_fornecedor" : "#finalizar_produzido").trigger("focus");
    }
    const $botao = $("#btn_confirmar_finalizar").prop("disabled", true);
    let r;
    try {
        r = await api("POST", `/apontamento/apontamentos/${encodeURIComponent(finalizandoId)}/finalizar`, {
            produzido, perdido, fornecedor_id: fornecedor || null, finalizar_operacao: finalizarOperacao,
        });
    } finally {
        $botao.prop("disabled", false);
    }
    if (!r.ok) return falhou(r, "Não foi possível finalizar o apontamento");
    $("#modal_finalizar").modal("hide");
    toastr["success"](finalizarOperacao ? "Apontamento e operação finalizados." : (r.mensagem || "Apontamento finalizado."));
    await tratarRetornoFinal(r.dados);
    if (finalizarOperacao) return limparTela();
    await recarregar();
}

/** Exclusão do apontamento; 409 requerConfirmacao (gerou conta a pagar em aberto) confirma e reenvia. */
async function excluirApontamento(id, { perguntar = true } = {}) {
    if (perguntar) {
        const c = await Swal.fire({ icon: "warning", title: "Excluir o apontamento?", text: "O tempo e as quantidades deste apontamento serão removidos.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#c82333" });
        if (!c.isConfirmed) return false;
    }
    let r = await api("DELETE", `/apontamento/apontamentos/${encodeURIComponent(id)}`);
    if (!r.ok && r.status === 409 && r.dados && r.dados.requerConfirmacao) {
        const c = await Swal.fire({ icon: "warning", title: "Conta a pagar vinculada", text: r.mensagem, showCancelButton: true, confirmButtonText: "Excluir apontamento e conta", cancelButtonText: "Cancelar", confirmButtonColor: "#c82333" });
        if (!c.isConfirmed) return false;
        r = await api("DELETE", `/apontamento/apontamentos/${encodeURIComponent(id)}`, { confirmarExclusaoContaPagar: true });
    }
    if (!r.ok) {
        await falhou(r, "Não foi possível excluir o apontamento");
        return false;
    }
    toastr["success"](r.mensagem || "Apontamento excluído.");
    return true;
}

async function gravarManual() {
    const corpo = {
        data_inicio: $("#manual_data_inicio").val(),
        hora_inicio: $("#manual_hora_inicio").val(),
        data_fim: $("#manual_data_fim").val(),
        hora_fim: $("#manual_hora_fim").val(),
        produzido: numero($("#manual_produzido").val()),
        perdido: numero($("#manual_perdido").val()),
        fornecedor_id: $("#manual_fornecedor").val() || null,
        cod_barras_entrada: $("#manual_entrada").val() || null,
    };
    const pendentes = [];
    if (!corpo.data_inicio || !corpo.hora_inicio) pendentes.push(["#manual_data_inicio", "Data e hora de início"]);
    if (!corpo.data_fim || !corpo.hora_fim) pendentes.push(["#manual_data_fim", "Data e hora de término"]);
    if (corpo.data_inicio && corpo.hora_inicio && corpo.data_fim && corpo.hora_fim && `${corpo.data_fim} ${corpo.hora_fim}` <= `${corpo.data_inicio} ${corpo.hora_inicio}`) pendentes.push(["#manual_hora_fim", "Término depois do início"]);
    if (corpo.produzido < 0 || corpo.perdido < 0) pendentes.push(["#manual_produzido", "Quantidades sem valor negativo"]);
    else if (!(corpo.produzido > 0) && !(corpo.perdido > 0)) pendentes.push(["#manual_produzido", "Quantidade produzida ou perdida"]);
    if (terceirizada() && !corpo.fornecedor_id) pendentes.push(["#btn_manual_fornecedor", "Fornecedor (célula externa)"]);
    if (terceirizada() && !corpo.cod_barras_entrada) pendentes.push(["#manual_entrada", "Entrada do apontamento (célula externa)"]);
    if (pendentes.length) return avisarPendentes(pendentes);
    const r = await api("POST", `/apontamento/${encodeURIComponent(codAtual())}/apontamentos/manual`, corpo);
    if (!r.ok) return falhou(r, "Não foi possível gravar o apontamento manual");
    toastr["success"](r.mensagem || "Apontamento manual gravado.");
    await tratarRetornoFinal(r.dados);
    $("#manual_produzido").val("");
    $("#manual_perdido").val(0);
    limparFornecedor("manual");
    await recarregar();
}

function prepararManual() {
    // Valores iniciais do desktop: início da operação (ou agora) e término agora
    const inicioOp = op && op.situacao !== "NAO INICIADA" && op.data_inicio ? op.data_inicio : "";
    if (!$("#manual_data_inicio").val()) $("#manual_data_inicio").val(inicioOp || hojeIso());
    if (!$("#manual_hora_inicio").val()) $("#manual_hora_inicio").val(inicioOp && op.hora_inicio ? String(op.hora_inicio).slice(0, 8) : horaAgora());
    if (!$("#manual_data_fim").val()) $("#manual_data_fim").val(hojeIso());
    if (!$("#manual_hora_fim").val()) $("#manual_hora_fim").val(horaAgora());
}

/* ------------------------------------------------------------------ pausas */

async function pausar() {
    if (!motivos) {
        const r = await api("GET", "/apontamento/motivos-parada");
        motivos = r.ok ? r.dados.data || [] : null;
        if (!r.ok) return falhou(r, "Não foi possível carregar os motivos de pausa");
    }
    if (!motivos.length) {
        return Swal.fire({ icon: "info", title: "Nenhum motivo de pausa", text: "Cadastre os motivos em Venda e Faturamento > Cadastros gerais > Status, marcando \"PPCP: motivo de pausa\" em Outros módulos.", confirmButtonColor: COR_BOTAO });
    }
    const opcoes = {};
    motivos.forEach((m) => { opcoes[m.id] = m.descricao; });
    const escolha = await Swal.fire({
        icon: "question", title: "Motivo da pausa", input: "select", inputOptions: opcoes, inputPlaceholder: "Escolha o motivo",
        showCancelButton: true, confirmButtonText: "Pausar", cancelButtonText: "Cancelar", confirmButtonColor: COR_BOTAO,
        inputValidator: (v) => (!v ? "Escolha o motivo da pausa." : undefined),
    });
    if (!escolha.isConfirmed) return;
    const r = await api("POST", `/apontamento/${encodeURIComponent(codAtual())}/paradas`, { motivo_id: escolha.value });
    if (!r.ok) return falhou(r, "Não foi possível pausar");
    toastr["success"](r.mensagem || "Operação pausada.");
    await recarregar();
}

async function retomar(id = null) {
    const pausa = id ? paradas.find((p) => String(p.id) === String(id)) : pausaAberta();
    if (!pausa) return toastr["warning"]("Não há pausa em andamento nesta operação.");
    const r = await api("POST", `/apontamento/paradas/${encodeURIComponent(pausa.id)}/finalizar`, {});
    if (!r.ok) return falhou(r, "Não foi possível retomar");
    toastr["success"]("Pausa encerrada: operação retomada.");
    await recarregar();
}

/** Exclui uma pausa lançada por engano (400.09); sem a pausa em andamento, a operação volta para em andamento. */
async function excluirParada(id) {
    const pausa = paradas.find((p) => String(p.id) === String(id));
    if (!pausa) return;
    const c = await Swal.fire({
        icon: "warning", title: "Excluir a pausa?",
        text: pausa.em_andamento ? "A pausa será removida e a operação volta para em andamento." : "A pausa será removida da operação.",
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#c82333",
    });
    if (!c.isConfirmed) return;
    const r = await api("DELETE", `/apontamento/paradas/${encodeURIComponent(id)}`);
    if (!r.ok) return falhou(r, "Não foi possível excluir a pausa");
    toastr["success"](r.mensagem || "Pausa excluída.");
    await recarregar();
}

/* ------------------------------------------------------------------ finalizar a operação (F10) */

async function finalizarOperacao() {
    const aberto = apontamentoAberto();
    if (aberto) {
        // Como o desktop: finalizar o apontamento aberto ou cancelá-lo e finalizar a operação
        const escolha = await Swal.fire({
            icon: "question", title: "Há um apontamento em andamento",
            text: "Finalize o apontamento informando o produzido (e a operação junto), ou exclua o apontamento e finalize a operação.",
            showDenyButton: true, showCancelButton: true,
            confirmButtonText: "Finalizar o apontamento", denyButtonText: "Excluir o apontamento e finalizar", cancelButtonText: "Cancelar",
            confirmButtonColor: COR_BOTAO, denyButtonColor: "#c82333",
        });
        if (escolha.isConfirmed) return abrirFinalizar(aberto.id, { finalizarOperacao: true });
        if (!escolha.isDenied) return;
        const aviso = avisoPermissao("excluir");
        if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        if (!(await excluirApontamento(aberto.id, { perguntar: false }))) return recarregar();
        await recarregar();
    }
    const produzido = apontamentos.reduce((s, a) => s + numero(a.produzido), 0);
    const quantidade = numero(op.producao_quantidade);
    const c = await Swal.fire({
        icon: produzido < quantidade ? "warning" : "question", title: "Finalizar a operação?",
        text: produzido < quantidade
            ? `A quantidade produzida (${qtd(produzido)}) é menor que a quantidade a produzir (${qtd(quantidade)}). Finalizar esta operação assim mesmo?`
            : "A operação será marcada como finalizada.",
        showCancelButton: true, confirmButtonText: "Finalizar", cancelButtonText: "Cancelar", confirmButtonColor: COR_BOTAO,
    });
    if (!c.isConfirmed) return;
    if (!(await gravarObservacao({ silencioso: true }))) return;
    const r = await api("POST", `/apontamento/${encodeURIComponent(codAtual())}/finalizar`, {});
    if (!r.ok) return falhou(r, "Não foi possível finalizar a operação");
    toastr["success"](r.mensagem || "Operação finalizada.");
    await tratarRetornoFinal(r.dados);
    limparTela();
}

/* ------------------------------------------------------------------ observações (F9) */

async function gravarObservacao({ silencioso = false } = {}) {
    const texto = String($("#observacao").val() || "");
    if (!op || texto === obsGravada) return true;
    if (silencioso && avisoPermissao("apontar")) return true;
    const r = await api("PUT", `/apontamento/${encodeURIComponent(codAtual())}/observacao`, { observacao: texto });
    if (!r.ok) {
        await falhou(r, "Não foi possível gravar a observação");
        return false;
    }
    obsGravada = texto;
    $("#obs_status").text("Observação gravada.");
    $("#obs_indicador").text(texto ? "· há observação" : "");
    if (!silencioso) toastr["success"]("Observação gravada.");
    reiniciarHistorico();
    return true;
}

async function confirmarSaidaObs() {
    if (!op || String($("#observacao").val() || "") === obsGravada) return true;
    const c = await Swal.fire({ icon: "warning", title: "Observação não gravada", text: "A observação desta operação foi alterada e não foi gravada.", showDenyButton: true, showCancelButton: true, confirmButtonText: "Gravar", denyButtonText: "Descartar", cancelButtonText: "Voltar", confirmButtonColor: COR_BOTAO });
    if (c.isConfirmed) return gravarObservacao();
    if (c.isDenied) { obsGravada = String($("#observacao").val() || ""); return true; }
    return false;
}

function abrirObservacoes() {
    $("#secao_observacoes").collapse("show");
    setTimeout(() => {
        const el = document.getElementById("observacao");
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
    }, 250);
}

/* ------------------------------------------------------------------ recurso e célula da operação */

async function trocar({ rota, campo, registro, rotulo }) {
    if (!op.operacao_producao_id) return toastr["warning"]("Esta operação não tem etapa da ordem de produção ligada.");
    const c = await Swal.fire({ icon: "question", title: `Alterar ${rotulo}?`, text: `Só esta operação passa para ${registro.codigo} - ${registro.nome || registro.titulo || ""}.`, showCancelButton: true, confirmButtonText: "Alterar", cancelButtonText: "Cancelar", confirmButtonColor: COR_BOTAO });
    if (!c.isConfirmed) return;
    const r = await api("POST", `/operacoes/painel/${encodeURIComponent(op.operacao_producao_id)}/${rota}`, { [campo]: registro.codigo });
    if (!r.ok) return falhou(r, `Não foi possível alterar ${rotulo}`);
    toastr["success"](r.mensagem || "Alteração gravada.");
    await recarregar();
}

/* ------------------------------------------------------------------ histórico */

function reiniciarHistorico(fechar = false) {
    const $secao = $("#secao_historico");
    if (!$secao.length || !op) return;
    $secao.off("show.bs.collapse");
    $secao.find(".historico-mais").off("click").addClass("d-none");
    $secao.find(".historico-lista").empty();
    $secao.find(".historico-status").text("Carregando...").removeClass("d-none");
    $(".historico-total").text("");
    if (fechar) $secao.collapse("hide");
    // Histórico completo: a operação, as entradas, os apontamentos e as pausas numa lista só (065.01)
    iniciarHistorico({ endpoint: `/apontamento/${encodeURIComponent(op.cod_barras)}/historico` });
    if ($secao.hasClass("show")) $secao.trigger("show.bs.collapse");
}

/* ------------------------------------------------------------------ atalhos de teclado do desktop */

const ATALHOS = { F4: "#btn_iniciar", F5: "#btn_finalizar_apontamento", F6: "#btn_pausar", F7: "#btn_retomar", F10: "#btn_finalizar_operacao" };

function ligarAtalhos() {
    document.addEventListener("keydown", (e) => {
        if (!op || $(".modal.show").length || (window.Swal && Swal.isVisible())) return;
        if (e.key === "F9") {
            e.preventDefault();
            return abrirObservacoes();
        }
        const alvo = ATALHOS[e.key];
        if (!alvo) return;
        e.preventDefault();
        const botao = document.querySelector(alvo);
        if (botao && !botao.disabled) botao.click();
    });
}

/* ------------------------------------------------------------------ início */

$(function () {
    aplicarPermissoes();
    ligarAtalhos();

    $("#form_leitura").on("submit", () => abrirOperacao($("#cod_barras").val()));
    $("#btn_limpar").on("click", async () => { if (await confirmarSaidaObs()) limparTela(); });

    $("#btn_iniciar").on("click", iniciar);
    $("#btn_pausar").on("click", pausar);
    $("#btn_retomar").on("click", () => retomar());
    $("#btn_finalizar_apontamento").on("click", () => {
        const aberto = apontamentoAberto();
        if (!aberto) return toastr["warning"]("Não há apontamento em andamento.");
        abrirFinalizar(aberto.id, { finalizarOperacao: true });
    });
    $("#btn_finalizar_operacao").on("click", finalizarOperacao);

    $("#form_entrada").on("submit", registrarEntrada);
    $("#btn_entrada_fornecedor").on("click", () => escolherFornecedor("entrada"));
    $("#btn_manual_fornecedor").on("click", () => escolherFornecedor("manual"));
    $("#btn_finalizar_fornecedor").on("click", () => escolherFornecedor("finalizar"));
    $("#manual_entrada").on("change", function () {
        const f = terceirizada() && !$("#manual_fornecedor").val() ? fornecedorDaEntrada($(this).val()) : null;
        if (f) { $("#manual_fornecedor").val(f.codigo); $("#manual_fornecedor_texto").val(f.texto); }
    });

    $("#lista_entradas").on("click", ".ap-excluir-entrada", function () { excluirEntrada($(this).data("id")); });
    $("#lista_apontamentos").on("click", ".ap-finalizar-item", function () { abrirFinalizar($(this).data("id"), { finalizarOperacao: false }); });
    $("#lista_apontamentos").on("click", ".ap-excluir-apontamento", async function () { if (await excluirApontamento($(this).data("id"))) await recarregar(); });
    $("#lista_paradas").on("click", ".ap-retomar-item", function () { retomar($(this).data("id")); });
    $("#lista_paradas").on("click", ".ap-excluir-parada", function () { excluirParada($(this).data("id")); });

    $("#bloco_manual").on("show.bs.collapse", (e) => (bloqueada() ? e.preventDefault() : prepararManual()));
    $("#form_manual").on("submit", gravarManual);
    $("#form_finalizar").on("submit", confirmarFinalizar);
    $("#modal_finalizar").on("shown.bs.modal", () => $("#finalizar_produzido").trigger("select").trigger("focus"));

    $("#btn_gravar_obs").on("click", () => gravarObservacao());

    $("#btn_trocar_recurso").attr("data-acao", "recurso").on("click", () => buscarRecurso({
        aoSelecionar: (registro) => trocar({ rota: "recurso", campo: "recurso_id", registro, rotulo: "o recurso" }),
    }));
    $("#btn_trocar_celula").attr("data-acao", "celula").on("click", () => buscarCelula({
        aoSelecionar: (registro) => trocar({ rota: "celula", campo: "celula_id", registro, rotulo: "a célula de trabalho" }),
    }));
    aplicarPermissoes($("#btn_trocar_recurso, #btn_trocar_celula"));

    window.addEventListener("beforeunload", (e) => {
        if (op && String($("#observacao").val() || "") !== obsGravada) {
            e.preventDefault();
            e.returnValue = "";
        }
    });

    // Aberto por Operações/Apontamentos ("Abrir apontamento"): ?cod_barras=<código da operação> já carrega a operação
    const inicial = new URLSearchParams(location.search).get("cod_barras");
    if (inicial) {
        $("#cod_barras").val(inicial);
        abrirOperacao(inicial);
    } else {
        $("#cod_barras").trigger("focus");
    }
});
