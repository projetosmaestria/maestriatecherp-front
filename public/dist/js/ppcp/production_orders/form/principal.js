import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { estado, marcarAlterado, escapar, lerNumero, arred, fmtQtd, lerDataHora, paraCampo, normalizarTempo, travado } from "./estado.js";
import { buscarProduto, buscarSetor, buscarResponsavel, textos } from "./buscas.js";
import { definirComponentes, reescalar, trocarSetorPadrao, ligarComponentes, componentesParaEnvio, desenharComponentes } from "./componentes.js";
import { definirOperacoes, desenharOperacoes, ligarOperacoes, operacoesParaEnvio } from "./operacoes.js";
import { definirPedidos, ligarPedidos, pedidosParaEnvio, somaPedidos } from "./pedidos.js";
import { definirCaracteristicas, desenharCaracteristicas, ligarCaracteristicas, caracteristicasParaEnvio, pendenciasCaracteristicas } from "./caracteristicas.js";
import { galeriaImagens, iniciarImagensPendentes, enviarPendentes } from "./imagens.js";

/*
 * PPCP > Ordens de produção > Nova ordem / Editar / Duplicar — a primeira forma de criar a ordem, nos moldes do cadastro
 * de produção do SAX desktop (CadProducao); a segunda é o Gerador de OPs (a partir do pedido de venda). As duas gravam
 * pelo mesmo serviço da API (services/ppcp/ordem_producao.js): POST /ordens_producao (424.02) e PUT /ordens_producao/:id
 * (424.03), com as mesmas regras, mensagens (422 com a lista, 409 com o que não pode mudar) e o histórico.
 * Dados da tela: GET /ordens_producao/preparar (produto, roteiros, etapas, componentes, padrões) e /:id/edicao.
 */

const urlBase = () => window.base_url || "";
const ROTULO_MODO = { create: "criada", duplicate: "criada", edit: "alterada" };

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || "");
    $("#" + campo + "_texto").val(valor ? texto : "").removeClass("is-invalid");
}

async function preparar(params = {}) {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")).toString();
    const r = await api_requisicao("GET", `/ordens_producao/preparar${q ? `?${q}` : ""}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar os dados do produto"); return null; }
    return r.dados;
}

// ---------- padrões: empresas, responsável, setor do produto acabado, código ----------

function aplicarPadroes(pad, { novo }) {
    estado.padroes = pad;
    $("#filial").html(pad.empresas.map((e) => `<option value="${e.filial}">${escapar(`${e.filial} - ${e.nome}`)}</option>`).join(""));
    if (!pad.empresas.length) $("#filial").html('<option value="">Nenhuma empresa liberada</option>');
    if (novo) {
        if (pad.filial) $("#filial").val(String(pad.filial));
        if (pad.setor_acabado) definir("setor_acabado", pad.setor_acabado.codigo, textos.simples(pad.setor_acabado));
        if (pad.responsavel) definir("responsavel", pad.responsavel.codigo, textos.simples(pad.responsavel));
        $("#inicio").val(paraCampo(new Date()));
    }
    $("#ajuda_cod_producao").text(pad.repetir_cod_producao === "N"
        ? "Em branco, é o número da ordem. Digitado, não pode repetir o de outra ordem (parâmetro do sistema)."
        : "Em branco, é o número da ordem. Pode ser digitado (só números, até 7 dígitos).");
    $("#ajuda_responsavel").remove();
    $("#responsavel_texto").closest(".form-group").append(`<div class="ajuda" id="ajuda_responsavel">${pad.pode_trocar_responsavel
        ? "Quem acompanha a produção (por padrão, você)."
        : "Por padrão, você. Outro responsável só com a permissão 400.12 (Visualiza todas as produções)."}</div>`);
}

const decimais = () => {
    const e = (estado.padroes ? estado.padroes.empresas : []).find((x) => String(x.filial) === String($("#filial").val()));
    return e ? e.decimais : (estado.padroes ? estado.padroes.decimais : 3);
};

// ---------- produto e roteiro ----------

function rotuloRoteiro(r) {
    return `Roteiro ${r.numero} · ${r.origem === "grupo" ? `do grupo ${r.grupo}` : "do produto"}${r.padrao ? " ★" : ""} · ${r.etapas} etapa${r.etapas === 1 ? "" : "s"}${r.setor_nome ? ` · setor ${r.setor_nome}` : ""}`;
}

function aplicarProduto(prep) {
    estado.produto = prep.produto;
    estado.roteiros = prep.roteiros || [];
    estado.roteiroAtual = prep.roteiro || null;
    const p = prep.produto;
    definir("produto", p.codigo, textos.produto(p));
    $("#unidade_produto").text(p.unidade || "—");
    $("#ajuda_quantidade").text(`${p.fracionavel ? `Aceita até ${decimais()} casa(s) decimal(is).` : "Unidade não fracionável: sem casas decimais."} Os componentes acompanham a quantidade.`);
    $("#roteiro_id").prop("disabled", !estado.roteiros.length || travado()).html(estado.roteiros.length
        ? estado.roteiros.map((r) => `<option value="${r.codigo}">${escapar(rotuloRoteiro(r))}</option>`).join("")
        : '<option value="">Sem roteiro</option>');
    if (estado.roteiroAtual) $("#roteiro_id").val(String(estado.roteiroAtual.codigo));
    $("#ajuda_roteiro").text(estado.roteiroAtual
        ? (estado.roteiroAtual.origem === "grupo" ? `O produto não tem roteiro próprio: vale o roteiro do grupo ${estado.roteiroAtual.grupo}.` : "Roteiro do próprio produto (★ = padrão).")
        : "");
    $("#aviso_roteiro").toggleClass("d-none", !prep.aviso_roteiro).html(prep.aviso_roteiro ? `<i class="fas fa-exclamation-triangle mr-1"></i>${escapar(prep.aviso_roteiro)}` : "");
    const info = [p.grupo ? `Grupo ${p.grupo}` : "", p.referencia ? `Ref. ${p.referencia}` : "", p.tem_estrutura ? "" : "sem estrutura cadastrada", p.aplicacao ? `Aplicação: ${p.aplicacao}` : ""].filter(Boolean);
    $("#info_produto").toggleClass("d-none", !info.length).text(info.join(" · "));
}

async function escolherProduto(p) {
    const qtd = lerNumero($("#quantidade").val());
    const prep = await preparar({ produto: p.codigo, quantidade: qtd > 0 ? qtd : 1, filial: $("#filial").val() });
    if (!prep || !prep.produto) return;
    aplicarProduto(prep);
    if (!(qtd > 0)) $("#quantidade").val("1");
    definirOperacoes(prep.etapas, { daEtapa: true });
    definirComponentes(prep.componentes, qtd > 0 ? qtd : 1);
    definirCaracteristicas(prep.caracteristicas);
    marcarAlterado();
    $("#quantidade").trigger("focus").trigger("select");
}

async function trocarRoteiro() {
    const novo = Number($("#roteiro_id").val());
    const anterior = estado.roteiroAtual;
    if (!novo || (anterior && Number(anterior.codigo) === novo)) return;
    if (estado.operacoes.length) {
        const ok = await Swal.fire({ icon: "question", title: "Trocar o roteiro?", text: "As operações da ordem serão trocadas pelas etapas do roteiro escolhido (o que foi editado nelas se perde).", showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Cancelar" });
        if (!ok.isConfirmed) { $("#roteiro_id").val(anterior ? String(anterior.codigo) : ""); return; }
    }
    const prep = await preparar({ produto: estado.produto.codigo, quantidade: lerNumero($("#quantidade").val()) || 1, roteiro_id: novo, filial: $("#filial").val() });
    if (!prep) return;
    estado.roteiroAtual = prep.roteiro;
    $("#ajuda_roteiro").text(prep.roteiro && prep.roteiro.origem === "grupo" ? `Roteiro do grupo ${prep.roteiro.grupo}.` : "Roteiro do próprio produto (★ = padrão).");
    definirOperacoes(prep.etapas, { daEtapa: true });
    if (prep.roteiro && anterior && Number(prep.roteiro.setor) !== Number(anterior.setor)) await trocarSetorPadrao(anterior.setor, prep.roteiro.setor, prep.roteiro.setor_nome);
    marcarAlterado();
}

// ---------- carregar a ordem (editar / duplicar) ----------

async function carregarOrdem(id, { copia }) {
    const r = await api_requisicao("GET", `/ordens_producao/${encodeURIComponent(id)}/edicao`);
    if (!r.ok) {
        await avisarErroApi(r, "Ordem de produção não encontrada");
        location.href = `${urlBase()}/ppcp/production_orders`;
        return;
    }
    const op = r.dados;
    const prep = await preparar({ produto: op.produto, quantidade: op.quantidade, roteiro_id: op.roteiro_id || "", filial: op.filial });
    if (!prep) return;
    aplicarPadroes(prep.padroes, { novo: copia });
    if (!copia) {
        estado.travas = op.travas || [];
        estado.encerrada = op.situacao === "E";
    }
    aplicarProduto(prep);
    $("#quantidade").val(fmtQtd(op.quantidade, 7));
    if (!copia) {
        $("#filial").val(String(op.filial));
        $("#inicio").val(paraCampo(lerDataHora(op.inicio)));
        $("#previsao").val(paraCampo(lerDataHora(op.previsao)));
        $("#cod_producao").val(op.cod_producao || "");
        if (op.setor_acabado) definir("setor_acabado", op.setor_acabado, textos.simples({ codigo: op.setor_acabado, nome: op.setor_acabado_nome }));
        else definir("setor_acabado", "", "");
        definir("responsavel", op.responsavel, textos.simples({ codigo: op.responsavel, nome: op.responsavel_nome }));
        definirPedidos(op.pedidos);
    } else {
        $("#filial").val(String(op.filial));
        if (op.setor_acabado) definir("setor_acabado", op.setor_acabado, textos.simples({ codigo: op.setor_acabado, nome: op.setor_acabado_nome }));
        $("#aviso_copia").removeClass("d-none").html(`<i class="fas fa-copy mr-1"></i>Cópia da ordem <b>${escapar(op.codigo)}</b>: mesmo produto, quantidade, roteiro, componentes, operações e características, com início agora. Os pedidos de venda e as imagens não são copiados. Revise e salve.`);
    }
    $("#lote").val(op.lote || "");
    $("#observacoes").val(op.observacoes || "");
    $("#urgente").val(op.urgente === "S" ? "S" : "N").trigger("change");
    definirComponentes(op.componentes, op.quantidade);
    definirCaracteristicas(op.caracteristicas);
    definirOperacoes(op.operacoes, { semIds: copia });
    if (!copia) desenharOperacoes(); // na edição a previsão gravada é mantida até recalcular
    else desenharOperacoes({ previsao: true });

    // Edição: produto fixo; com apontamento/separação, quantidade e componentes travados; encerrada, só leitura
    if (!copia) {
        $("#produto_texto").prop("disabled", true).closest(".input-group").find(".btn").remove();
        if (estado.encerrada) {
            $("#aviso_travas").removeClass("d-none").html('<i class="fas fa-lock mr-1"></i>Esta ordem está <b>encerrada</b> e não pode ser alterada. Para mudar, estorne o encerramento (Mais ações &gt; Estornar encerramento).');
            $("#form-op").find("input, select, textarea, button").not("#btn_cancelar").prop("disabled", true);
        } else if (estado.travas.length) {
            $("#aviso_travas").removeClass("d-none").html(`<i class="fas fa-lock mr-1"></i>Esta ordem ${escapar(estado.travas.join(", "))}: a quantidade e os componentes não mudam, e as operações já apontadas ficam travadas. Lote, observações, datas, responsável e as operações ainda não apontadas podem ser alterados.`);
            $("#quantidade").prop("disabled", true);
        }
        if (estado.encerrada) desenharCaracteristicas();
        galeriaImagens(id, { leitura: estado.encerrada });
    }
    estado.alterado = false;
}

// ---------- validação e gravação ----------

function coletar() {
    const dados = {
        produto: Number($("#produto").val()) || 0,
        quantidade: arred(lerNumero($("#quantidade").val())),
        filial: Number($("#filial").val()) || 0,
        roteiro_id: Number($("#roteiro_id").val()) || undefined,
        cod_producao: $("#cod_producao").val().trim(),
        inicio: $("#inicio").val(),
        setor_acabado: Number($("#setor_acabado").val()) || 0,
        responsavel: Number($("#responsavel").val()) || 0,
        lote: $("#lote").val().trim(),
        urgente: $("#urgente").val() === "S" ? "S" : "N",
        observacoes: $("#observacoes").val(),
        componentes: componentesParaEnvio(),
        operacoes: operacoesParaEnvio(),
        pedidos: pedidosParaEnvio(),
        caracteristicas: caracteristicasParaEnvio(),
    };
    if ($("#previsao").val()) dados.previsao = $("#previsao").val();
    if (estado.modo === "duplicate") dados.duplicada_de = estado.id;
    return dados;
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (!d.produto) pendentes.push({ campo: "#produto_texto", texto: "Produto" });
    if (!(d.quantidade > 0)) pendentes.push({ campo: "#quantidade", texto: "Quantidade a produzir (maior que zero)" });
    else if (estado.produto && !travado()) {
        if (!estado.produto.fracionavel && !Number.isInteger(d.quantidade)) pendentes.push({ campo: "#quantidade", texto: `Quantidade sem casas decimais (a unidade ${estado.produto.unidade || ""} não é fracionável)` });
        else if ((String(d.quantidade).split(".")[1] || "").length > decimais()) pendentes.push({ campo: "#quantidade", texto: `Quantidade com até ${decimais()} casa(s) decimal(is)` });
    }
    if (d.produto && !d.roteiro_id) pendentes.push({ campo: "#roteiro_id", texto: "Roteiro de produção (o produto não tem roteiro, nem o grupo dele: cadastre em PPCP > Cadastros > Roteiros de produção)" });
    if (!d.filial) pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!lerDataHora(d.inicio)) pendentes.push({ campo: "#inicio", texto: "Data e hora de início" });
    if (d.previsao && lerDataHora(d.previsao) && lerDataHora(d.inicio) && lerDataHora(d.previsao) < lerDataHora(d.inicio)) pendentes.push({ campo: "#previsao", texto: "Previsão de término depois do início" });
    if (!d.responsavel) pendentes.push({ campo: "#responsavel_texto", texto: "Responsável pela produção" });
    if (d.cod_producao && !/^\d{1,7}$/.test(d.cod_producao)) pendentes.push({ campo: "#cod_producao", texto: "Código da produção: só números (até 7 dígitos)" });
    if (d.lote.length > 20) pendentes.push({ campo: "#lote", texto: "Lote: no máximo 20 caracteres" });
    if (d.produto && !d.componentes.length) pendentes.push({ campo: "#btn_incluir_componente", texto: "Ao menos um componente" });
    d.componentes.forEach((c, i) => {
        const nome = estado.componentes[i].descricao || `Componente ${i + 1}`;
        if (!(c.quantidade > 0)) pendentes.push({ campo: `#comp_${i}_qtd`, texto: `${nome}: quantidade` });
        if (!c.setor) pendentes.push({ campo: `#comp_${i}_setor`, texto: `${nome}: setor` });
    });
    if (d.produto && !d.operacoes.length) pendentes.push({ campo: "#btn_incluir_etapa", texto: "Ao menos uma operação" });
    d.operacoes.forEach((o, i) => {
        if (normalizarTempo(o.tempo) === null) pendentes.push({ campo: `#op_${i}_tempo`, texto: `Operação ${i + 1}: tempo previsto (horas:minutos:segundos)` });
        if (normalizarTempo(o.setup) === null) pendentes.push({ campo: `#op_${i}_setup`, texto: `Operação ${i + 1}: setup (horas:minutos:segundos)` });
    });
    if (d.quantidade > 0 && somaPedidos() > d.quantidade) pendentes.push({ campo: "#btn_incluir_pedido", texto: `Pedidos: a soma (${fmtQtd(somaPedidos())}) passa da quantidade a produzir` });
    pendentes.push(...pendenciasCaracteristicas());
    if (!pendentes.length) return d;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    const abrirSecao = (campo) => { const $s = $(campo).closest(".collapse"); if ($s.length) $s.collapse("show"); };
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` })
        .then(() => { abrirSecao(pendentes[0].campo); $(pendentes[0].campo).trigger("focus"); });
    return null;
}

/** Recusa da API: 422 com a lista de problemas, 409 com o que não pode mudar; os dados ficam na tela. */
function avisarRecusa(r) {
    const lista = r.dados && (r.dados.erros || r.dados.conflitos);
    if ((r.status === 422 || r.status === 409) && Array.isArray(lista) && lista.length) {
        return Swal.fire({
            icon: "warning", title: r.status === 409 ? "A ordem não pode ser alterada assim" : "A ordem não foi gravada",
            html: `<ul class="text-left mb-0">${lista.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul><p class="small text-muted mt-2 mb-0">Os dados continuam na tela.</p>`,
        });
    }
    return avisarErroApi(r, "A ordem não foi gravada");
}

async function salvar() {
    if (estado.encerrada) return;
    const dados = validar();
    if (!dados) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const r = estado.modo === "edit"
        ? await api_requisicao("PUT", `/ordens_producao/${encodeURIComponent(estado.id)}`, dados)
        : await api_requisicao("POST", "/ordens_producao", dados);
    const restaurar = () => $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) { restaurar(); avisarRecusa(r); return; }
    const codigo = r.dados.codigo;
    const falhas = await enviarPendentes(codigo);
    restaurar();
    estado.alterado = false;
    const resposta = await Swal.fire({
        icon: "success", title: `Ordem de produção ${escapar(codigo)} ${ROTULO_MODO[estado.modo]}`,
        html: `Código da produção <b>${escapar(r.dados.cod_producao || "")}</b>. Criar ou alterar a ordem não mexe no estoque: os componentes saem no encerramento.${falhas.length
            ? `<div class="alert alert-warning text-left small mt-3 mb-0">Imagens que não foram incluídas (inclua de novo em Editar):<ul class="mb-0 pl-3">${falhas.map((f) => `<li>${escapar(f.nome)}: ${escapar(f.motivo)}</li>`).join("")}</ul></div>` : ""}`,
        showDenyButton: true, showCancelButton: estado.modo !== "edit",
        confirmButtonText: '<i class="fas fa-eye mr-1"></i> Abrir a ordem', denyButtonText: '<i class="fas fa-file-pdf mr-1"></i> Imprimir relatório', cancelButtonText: '<i class="fas fa-plus mr-1"></i> Nova ordem',
        confirmButtonColor: "#1e1d3f", denyButtonColor: "#6c757d", allowOutsideClick: false,
    });
    if (resposta.isDenied) {
        const aviso = avisoPermissao("relatorio");
        if (aviso) await Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8" });
        else window.open(`${urlBase()}/ppcp/production_orders/relatorio/${encodeURIComponent(codigo)}`, "_blank");
    }
    location.href = resposta.dismiss === Swal.DismissReason.cancel ? `${urlBase()}/ppcp/production_orders/create` : `${urlBase()}/ppcp/production_orders/view/${encodeURIComponent(codigo)}`;
}

// ---------- eventos ----------

function ligarEventos() {
    $("#form-op").on("click", ".btn-buscar, .campo-busca", function () {
        if ($(this).is(":disabled")) return;
        const campo = $(this).data("campo");
        if (campo === "produto") {
            if (estado.modo === "edit") return;
            buscarProduto(async (p) => {
                if (estado.produto && (estado.operacoes.length || estado.componentes.length || estado.caracteristicasEditadas)) {
                    const ok = await Swal.fire({ icon: "question", title: "Trocar o produto?", text: `Os componentes, as operações, as características e os pedidos serão trocados pelos do produto escolhido.${estado.caracteristicasEditadas ? " O que foi editado nas características se perde." : ""}`, showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Cancelar" });
                    if (!ok.isConfirmed) return;
                    definirPedidos([]);
                }
                escolherProduto(p);
            });
        }
        if (campo === "setor_acabado") {
            buscarSetor({
                aoSelecionar: (s) => { definir("setor_acabado", s.codigo, textos.simples(s)); marcarAlterado(); },
                aoLimpar: () => { definir("setor_acabado", "", ""); marcarAlterado(); },
                temValor: () => !!$("#setor_acabado").val(),
            });
        }
        if (campo === "responsavel") {
            if (!estado.padroes || !estado.padroes.pode_trocar_responsavel) {
                const aviso = avisoPermissao("responsavel");
                Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso || "Para escolher outro responsável é preciso a permissão 400.12 (Visualiza todas as produções).", confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
                return;
            }
            buscarResponsavel((c) => { definir("responsavel", c.codigo, textos.simples({ codigo: c.codigo, nome: c.apelido || c.nome })); marcarAlterado(); });
        }
    });
    $("#form-op").on("click", ".btn-limpar", function () {
        const campo = $(this).data("campo");
        definir(campo, "", "");
        marcarAlterado();
    });
    $("#quantidade").on("change", function () {
        const q = lerNumero($(this).val());
        $(this).toggleClass("is-invalid", !(q > 0));
        marcarAlterado();
        if (q > 0) reescalar(arred(q));
    });
    $("#roteiro_id").on("change", trocarRoteiro);
    $("#inicio").on("change", () => { marcarAlterado(); desenharOperacoes({ previsao: true }); });
    $("#btn_recalcular").on("click", () => { desenharOperacoes({ previsao: true }); marcarAlterado(); });
    $("#filial").on("change", () => {
        marcarAlterado();
        if (estado.pedidos.length) toastr["warning"]("Os pedidos de venda precisam ser da mesma empresa da ordem.");
        if (estado.produto) $("#ajuda_quantidade").text(`${estado.produto.fracionavel ? `Aceita até ${decimais()} casa(s) decimal(is).` : "Unidade não fracionável: sem casas decimais."} Os componentes acompanham a quantidade.`);
    });
    $("#previsao, #cod_producao, #lote, #observacoes, #urgente").on("input change", marcarAlterado);
    $("#btn_salvar").on("click", salvar);
    $("#form-op").on("keydown", "input", (e) => { if (e.key === "Enter") { e.preventDefault(); $(e.target).trigger("change"); } });
    $(window).on("beforeunload", (e) => {
        if (!estado.alterado) return undefined;
        e.preventDefault();
        return "";
    });
    ligarComponentes();
    ligarOperacoes();
    ligarCaracteristicas();
    ligarPedidos({
        filialAtual: () => $("#filial").val(),
        aoAumentar: (total) => { $("#quantidade").val(fmtQtd(total, 7)); reescalar(total); },
    });
}

export function iniciarFormulario(modo) {
    estado.modo = modo;
    estado.id = Number($(".tela").data("id")) || 0;
    $(async function () {
        ligarEventos();
        definirPedidos([]);
        desenharComponentes();
        desenharCaracteristicas();
        if (modo !== "edit") iniciarImagensPendentes();
        if (modo === "edit") {
            iniciarHistorico({ tabela: "producoes", registroId: estado.id });
            await carregarOrdem(estado.id, { copia: false });
            return;
        }
        if (modo === "duplicate") {
            await carregarOrdem(estado.id, { copia: true });
            estado.alterado = true;
            return;
        }
        const prep = await preparar({});
        if (prep) aplicarPadroes(prep.padroes, { novo: true });
        desenharOperacoes();
        estado.alterado = false;
        $("#produto_texto").trigger("focus");
    });
}
