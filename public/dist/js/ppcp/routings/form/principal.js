import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { textos, buscarProduto, buscarGrupo, buscarSetor, buscarCelula, buscarRecurso, buscarFerramenta, buscarRoteiro } from "./buscas.js";

/*
 * Formulário do roteiro de produção (criar, editar e visualizar): cabeçalho (produto, nº do roteiro e setor) e a
 * grade de etapas editável (incluir, remover, reordenar; célula, recurso e ferramenta por modal de busca).
 * Grava tudo de uma vez: POST /operacoes ou PUT /operacoes/:id com { tipo, produto_id ou grupo_id, roteiro, setor_id, etapas: [...] }.
 * "Roteiro para": Produto (P) ou Grupo de produtos (G); o roteiro do grupo vale para os produtos do grupo sem roteiro
 * próprio. O tipo, o produto e o grupo não mudam depois de gravados.
 */

let modo = "create";
let alterado = false;
let etapas = [];
let roteiroCarregado = null;

const urlBase = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const leitura = () => modo === "view";

// ---------- tempos ----------

/** "1:30" -> "01:30:00"; "45" (minutos) -> "00:45:00"; vazio -> "00:00:00"; inválido -> null. */
function normalizarTempo(valor) {
    const t = String(valor ?? "").trim();
    if (!t) return "00:00:00";
    let h; let m; let s = 0;
    if (/^\d+$/.test(t)) { h = Math.floor(Number(t) / 60); m = Number(t) % 60; }
    else {
        const p = /^(\d{1,4}):([0-5]?\d)(?::([0-5]?\d))?$/.exec(t);
        if (!p) return null;
        [h, m, s] = [Number(p[1]), Number(p[2]), Number(p[3] || 0)];
    }
    if (h > 999) return null;
    const d = (n) => String(n).padStart(2, "0");
    return `${d(h)}:${d(m)}:${d(s)}`;
}
const segundos = (t) => { const [h, m, s] = String(t || "").split(":").map((n) => parseInt(n, 10) || 0); return h * 3600 + m * 60 + s; };
function legivel(total) {
    const h = Math.floor(total / 3600); const m = Math.floor((total % 3600) / 60); const s = total % 60;
    if (!total) return "0 min";
    if (!h && !m) return `${s} s`;
    return [h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
}

// ---------- campos de busca do cabeçalho ----------

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || "");
    $("#" + campo + "_texto").val(valor ? texto : "").removeClass("is-invalid");
}

const tipoAtual = () => ($("#tipo").val() === "G" ? "G" : "P");

// Mostra o campo do produto ou do grupo conforme "Roteiro para"
function mostrarTipo() {
    const grupo = tipoAtual() === "G";
    $("#bloco_produto").toggleClass("d-none", grupo);
    $("#bloco_grupo").toggleClass("d-none", !grupo);
    if (!grupo) $("#info_grupo").addClass("d-none");
}

// Aviso do roteiro de grupo: quantos produtos fabricados do grupo vão usá-lo e quantos têm roteiro próprio
function avisoGrupo(g, { novo = false, usam = null } = {}) {
    if (!g) { $("#info_grupo").addClass("d-none"); return; }
    const n = (v) => Number(v || 0).toLocaleString("pt-BR");
    let usamTexto;
    if (novo) usamTexto = `${n(g.sem_proprio)} produto${g.sem_proprio === 1 ? "" : "s"} fabricado${g.sem_proprio === 1 ? "" : "s"} do grupo não ${g.sem_proprio === 1 ? "tem" : "têm"} roteiro próprio e ${g.sem_proprio === 1 ? "pode" : "podem"} usar este roteiro`;
    else if (usam) usamTexto = `${n(usam)} produto${usam === 1 ? "" : "s"} deste grupo ${usam === 1 ? "usa" : "usam"} este roteiro (não ${usam === 1 ? "tem" : "têm"} roteiro próprio)`;
    else if (g.sem_proprio) usamTexto = `Nenhum produto usa este roteiro agora: ${g.sem_proprio === 1 ? "o produto" : `os ${n(g.sem_proprio)} produtos`} sem roteiro próprio ${g.sem_proprio === 1 ? "usa" : "usam"} o padrão do grupo (ou o de menor número)`;
    else usamTexto = "Nenhum produto usa este roteiro agora: todos os produtos fabricados do grupo têm roteiro próprio";
    $("#info_grupo").removeClass("d-none").html(`<i class="fas fa-layer-group mr-1"></i>${usamTexto}; ${n(g.com_proprio)} ${g.com_proprio === 1 ? "tem" : "têm"} roteiro próprio e não ${g.com_proprio === 1 ? "usa" : "usam"}.
        <span class="text-muted">Produto com roteiro próprio nunca usa o do grupo. Com mais de um roteiro no grupo, a OP sugere o padrão do grupo (ou o de menor número).</span>`);
}

async function sugerirNumero(codigo) {
    const grupo = tipoAtual() === "G";
    const r = await api_get("/operacoes/proximo", grupo ? { grupo_id: codigo } : { produto_id: codigo }).catch(() => null);
    if (!r) return;
    $("#roteiro").val(r.roteiro).removeClass("is-invalid");
    const outros = (r.roteiros || []).map((x) => x.roteiro);
    const quem = grupo ? "Este grupo" : "Este produto";
    $("#ajuda_roteiro").text(outros.length
        ? `${quem} já tem o${outros.length > 1 ? "s" : ""} roteiro${outros.length > 1 ? "s" : ""} ${outros.join(", ")}; sugerido o ${r.roteiro}.`
        : `Primeiro roteiro deste ${grupo ? "grupo" : "produto"}.`);
    if (grupo) avisoGrupo(r.produtos_grupo, { novo: true });
}

// ---------- etapas ----------

const novaEtapa = () => ({ codigo: "", descricao: "", cod_celula_ter: 0, celula: "", cod_recurso: 0, recurso: "", ferramenta: 0, ferramenta_tipo: "F", ferramenta_nome: "", tempo_prev: "00:00:00", setup: "00:00:00", lote_padrao: 0 });

function campoBusca(i, campo, rotulo, valor, texto, obrigatorio) {
    const id = `etapa_${i}_${campo}`;
    const botoes = leitura() ? "" : `<div class="input-group-append">
        <button type="button" class="btn btn-outline-secondary btn-buscar-etapa" data-indice="${i}" data-campo="${campo}" title="Buscar"><i class="fas fa-search"></i></button>
        ${obrigatorio ? "" : `<button type="button" class="btn btn-outline-secondary btn-limpar-etapa" data-indice="${i}" data-campo="${campo}" title="Remover seleção"><i class="fas fa-times"></i></button>`}
    </div>`;
    return `<div class="form-group">
        <label for="${id}"${obrigatorio ? ' class="obrigatorio"' : ""}>${rotulo}</label>
        <div class="input-group"><input type="text" class="form-control campo-busca-etapa" id="${id}" data-indice="${i}" data-campo="${campo}" readonly
            value="${valor ? escapar(texto) : ""}" placeholder="${obrigatorio ? "Selecione" : "Opcional"}"${leitura() ? " disabled" : ""}>${botoes}</div>
    </div>`;
}

function htmlEtapa(e, i) {
    const desab = leitura() ? " disabled" : "";
    const total = etapas.length;
    const ordem = leitura() ? `<span class="etapa-numero">${i + 1}</span>` : `
        <span class="etapa-alca" draggable="true" title="Arraste para mudar a ordem" aria-hidden="true"><i class="fas fa-grip-vertical"></i></span>
        <span class="etapa-numero">${i + 1}</span>`;
    const botoes = leitura() ? "" : `<div class="etapa-botoes">
        <button type="button" class="btn btn-sm btn-light border btn-mover" data-indice="${i}" data-direcao="-1" title="Subir"${i === 0 ? " disabled" : ""}><i class="fas fa-arrow-up"></i></button>
        <button type="button" class="btn btn-sm btn-light border btn-mover" data-indice="${i}" data-direcao="1" title="Descer"${i === total - 1 ? " disabled" : ""}><i class="fas fa-arrow-down"></i></button>
        <button type="button" class="btn btn-sm btn-outline-danger btn-remover-etapa" data-indice="${i}" title="Remover etapa"><i class="fas fa-trash-alt"></i></button>
    </div>`;
    return `
        <div class="etapa" data-indice="${i}">
            <div class="etapa-ordem">${ordem}</div>
            <div class="etapa-campos">
                <div class="row">
                    <div class="col-12 col-lg-4">
                        <div class="form-group">
                            <label for="etapa_${i}_descricao" class="obrigatorio">Descrição</label>
                            <input type="text" class="form-control campo-etapa" id="etapa_${i}_descricao" data-indice="${i}" data-campo="descricao" maxlength="100" value="${escapar(e.descricao)}" placeholder="Ex.: Corte das chapas"${desab}>
                        </div>
                    </div>
                    <div class="col-12 col-md-6 col-lg-4">${campoBusca(i, "cod_celula_ter", "Célula de trabalho", e.cod_celula_ter, textos.simples({ codigo: e.cod_celula_ter, nome: e.celula }), true)}</div>
                    <div class="col-12 col-md-6 col-lg-4">${campoBusca(i, "cod_recurso", "Recurso", e.cod_recurso, textos.simples({ codigo: e.cod_recurso, nome: e.recurso }), true)}</div>
                    <div class="col-12 col-md-6 col-lg-4">${campoBusca(i, "ferramenta", "Ferramenta ou conjunto", e.ferramenta, `${e.ferramenta_tipo === "C" ? "Conjunto " : ""}${textos.simples({ codigo: e.ferramenta, nome: e.ferramenta_nome })}`, false)}</div>
                    <div class="col-6 col-md-2 col-lg-3">
                        <div class="form-group">
                            <label for="etapa_${i}_tempo_prev">Tempo previsto</label>
                            <input type="text" class="form-control campo-etapa campo-tempo" id="etapa_${i}_tempo_prev" data-indice="${i}" data-campo="tempo_prev" value="${escapar(e.tempo_prev)}" inputmode="numeric" placeholder="00:00:00" title="Tempo da etapa na OP (não é multiplicado pela quantidade)"${desab}>
                        </div>
                    </div>
                    <div class="col-6 col-md-2 col-lg-3">
                        <div class="form-group">
                            <label for="etapa_${i}_setup">Setup</label>
                            <input type="text" class="form-control campo-etapa campo-tempo" id="etapa_${i}_setup" data-indice="${i}" data-campo="setup" value="${escapar(e.setup)}" inputmode="numeric" placeholder="00:00:00" title="Preparo, uma vez por OP"${desab}>
                        </div>
                    </div>
                    <div class="col-6 col-md-2 col-lg-2">
                        <div class="form-group">
                            <label for="etapa_${i}_lote_padrao">Lote padrão</label>
                            <input type="number" class="form-control campo-etapa" id="etapa_${i}_lote_padrao" data-indice="${i}" data-campo="lote_padrao" min="0" max="99999" step="any" inputmode="decimal" value="${Number(e.lote_padrao) || ""}"${desab}>
                        </div>
                    </div>
                </div>
                ${e.celula_externa ? '<div class="ajuda mt-n2 mb-2"><i class="fas fa-truck mr-1"></i>Célula externa: a etapa é feita por terceiro (entrada e apontamento com fornecedor).</div>' : ""}
            </div>
            ${botoes}
        </div>`;
}

function resumoEtapas() {
    const tempo = etapas.reduce((s, e) => s + segundos(e.tempo_prev), 0);
    const setup = etapas.reduce((s, e) => s + segundos(e.setup), 0);
    $("#resumo_etapas").text(etapas.length ? `· ${etapas.length} etapa${etapas.length > 1 ? "s" : ""} · ${legivel(tempo)} previstos${setup ? ` + ${legivel(setup)} de setup` : ""}` : "");
}

function desenharEtapas(focar = null) {
    $("#lista_etapas").html(etapas.map(htmlEtapa).join(""));
    $("#sem_etapas").toggleClass("d-none", etapas.length > 0);
    resumoEtapas();
    if (focar !== null) $(`#etapa_${focar}_descricao`).trigger("focus");
}

function mover(de, para) {
    if (para < 0 || para >= etapas.length || de === para) return;
    const [e] = etapas.splice(de, 1);
    etapas.splice(para, 0, e);
    alterado = true;
    desenharEtapas();
}

function buscarDaEtapa(i, campo) {
    const e = etapas[i];
    const nomes = { cod_celula_ter: "celula", cod_recurso: "recurso", ferramenta: "ferramenta_nome" };
    const gravar = (r) => {
        e[campo] = r ? Number(r.codigo) : 0;
        e[nomes[campo]] = r ? r.nome : "";
        if (campo === "cod_celula_ter") e.celula_externa = !!(r && r.tipo === "E");
        if (campo === "ferramenta") e.ferramenta_tipo = r && r.tipo_item === "C" ? "C" : "F";
        alterado = true;
        desenharEtapas();
    };
    const opcoes = { aoSelecionar: gravar, aoLimpar: () => gravar(null), temValor: () => !!e[campo] };
    if (campo === "cod_celula_ter") buscarCelula(opcoes);
    if (campo === "cod_recurso") buscarRecurso(opcoes);
    if (campo === "ferramenta") buscarFerramenta({ ...opcoes, tipoAtual: e.ferramenta_tipo });
}

// Etapas de outro roteiro (cópia: sem os códigos, gravadas como novas)
function copiarEtapas(lista) {
    return lista.map((e) => ({ ...e, codigo: "" }));
}

// ---------- carregar, validar e salvar ----------

function preencher(r, { copia = false } = {}) {
    if (!copia) {
        roteiroCarregado = r;
        $("#tipo").val(r.tipo === "G" ? "G" : "P");
        mostrarTipo();
        if (r.tipo === "G") {
            definir("grupo_id", r.grupo.codigo, textos.grupo(r.grupo));
            avisoGrupo(r.produtos_grupo, { usam: r.produtos_grupo ? r.produtos_grupo.usam : 0 });
        } else definir("produto_id", r.produto_id, textos.produto({ codigo: r.produto.codigo, descricao: r.produto.descricao }));
        $("#roteiro").val(r.roteiro);
        if (r.tipo === "G") $("#ajuda_roteiro").text("Um grupo pode ter vários roteiros (ex.: um processo alternativo); a OP sugere o padrão do grupo.");
        definir("setor_id", r.setor_id, textos.simples({ codigo: r.setor.codigo, nome: r.setor.nome }));
        if (r.roteiro_padrao) {
            $("#info_padrao").removeClass("d-none").html(r.tipo === "G"
                ? '<i class="fas fa-star mr-1 text-warning"></i>É o roteiro padrão do grupo: usado ao gerar a OP dos produtos do grupo sem roteiro próprio quando nenhum outro é escolhido.'
                : '<i class="fas fa-star mr-1 text-warning"></i>É o roteiro usado ao gerar a OP deste produto quando nenhum outro é escolhido (roteiro padrão do produto).');
        }
        if (r.ops && r.ops.total) {
            $("#aviso_ops").removeClass("d-none").html(`<i class="fas fa-industry mr-1"></i>Este roteiro já gerou <b>${r.ops.total.toLocaleString("pt-BR")}</b> ordem(ns) de produção${r.ops.abertas ? ` (<b>${r.ops.abertas.toLocaleString("pt-BR")}</b> em aberto)` : ""}.
                ${modo === "edit" ? "As alterações valem para as próximas OPs; as já geradas mantêm as etapas que tinham." : ""}${r.ops.abertas || r.ops.apontamentos ? " Por isso ele não pode ser excluído." : ""}`);
        }
        etapas = r.etapas.map((e) => ({ ...e }));
    } else {
        // Duplicar: mesmo setor e etapas; o produto fica para o usuário escolher
        definir("setor_id", r.setor_id, textos.simples({ codigo: r.setor.codigo, nome: r.setor.nome }));
        etapas = copiarEtapas(r.etapas);
        const origem = r.tipo === "G" ? `do grupo <b>${escapar(r.grupo.nome)}</b>` : `de <b>${escapar(r.produto.descricao)}</b>`;
        $("#aviso_copia").removeClass("d-none").html(`<i class="fas fa-copy mr-1"></i>Etapas copiadas do roteiro ${escapar(r.roteiro)} ${origem}. Escolha para quem é o novo roteiro (produto ou grupo de produtos) e revise as etapas antes de salvar.`);
    }
    desenharEtapas();
}

function coletar() {
    return {
        tipo: tipoAtual(),
        produto_id: tipoAtual() === "P" ? $("#produto_id").val() : "",
        grupo_id: tipoAtual() === "G" ? $("#grupo_id").val() : "",
        roteiro: $("#roteiro").val(),
        setor_id: $("#setor_id").val(),
        etapas: etapas.map((e) => ({
            codigo: e.codigo || "", descricao: String(e.descricao || "").trim(), cod_celula_ter: e.cod_celula_ter || 0, cod_recurso: e.cod_recurso || 0,
            ferramenta: e.ferramenta || 0, ferramenta_tipo: e.ferramenta ? e.ferramenta_tipo || "F" : "F", tempo_prev: e.tempo_prev, setup: e.setup, lote_padrao: e.lote_padrao || 0,
        })),
    };
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (d.tipo === "P" && !d.produto_id) pendentes.push({ campo: "#produto_id_texto", texto: "Produto" });
    if (d.tipo === "G" && !d.grupo_id) pendentes.push({ campo: "#grupo_id_texto", texto: "Grupo de produtos" });
    if (!(Number(d.roteiro) >= 1 && Number(d.roteiro) <= 9999 && Number.isInteger(Number(d.roteiro)))) pendentes.push({ campo: "#roteiro", texto: "Nº do roteiro (de 1 a 9999)" });
    if (!d.setor_id) pendentes.push({ campo: "#setor_id_texto", texto: "Setor de estoque" });
    if (!d.etapas.length) pendentes.push({ campo: "#btn_incluir_etapa", texto: "Ao menos uma etapa" });
    d.etapas.forEach((e, i) => {
        const n = i + 1;
        if (!e.descricao) pendentes.push({ campo: `#etapa_${i}_descricao`, texto: `Etapa ${n}: descrição` });
        if (!e.cod_celula_ter) pendentes.push({ campo: `#etapa_${i}_cod_celula_ter`, texto: `Etapa ${n}: célula de trabalho` });
        if (!e.cod_recurso) pendentes.push({ campo: `#etapa_${i}_cod_recurso`, texto: `Etapa ${n}: recurso` });
        if (normalizarTempo(e.tempo_prev) === null) pendentes.push({ campo: `#etapa_${i}_tempo_prev`, texto: `Etapa ${n}: tempo previsto (horas:minutos:segundos)` });
        if (normalizarTempo(e.setup) === null) pendentes.push({ campo: `#etapa_${i}_setup`, texto: `Etapa ${n}: setup (horas:minutos:segundos)` });
        if (Number(e.lote_padrao) < 0 || Number(e.lote_padrao) > 99999) pendentes.push({ campo: `#etapa_${i}_lote_padrao`, texto: `Etapa ${n}: lote padrão (de 0 a 99.999)` });
    });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar();
    // A API devolve o motivo (403 com o caminho da permissão, 422 com a lista dos problemas); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/operacoes/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/operacoes/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o roteiro");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Roteiro atualizado." : "Roteiro cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/ppcp/routings"), 600);
}

async function carregar(codigo) {
    const r = await api_get(`/operacoes/${encodeURIComponent(codigo)}`, {}).catch(() => null);
    if (!r || typeof r !== "object" || !r.codigo) return null;
    return r;
}

// ---------- eventos ----------

function ligarEventos() {
    const $form = $("#form-roteiro");

    // Cabeçalho
    $form.on("click", ".btn-buscar, .campo-busca", function () {
        const campo = $(this).data("campo");
        if ($(this).is(":disabled")) return;
        if (campo === "produto_id") {
            buscarProduto((p) => {
                definir("produto_id", p.codigo, textos.produto(p));
                alterado = true;
                sugerirNumero(p.codigo);
            });
        }
        if (campo === "grupo_id") {
            buscarGrupo({
                aoSelecionar: (g) => { definir("grupo_id", g.codigo, textos.grupo(g)); alterado = true; sugerirNumero(g.codigo); },
                aoLimpar: () => { definir("grupo_id", "", ""); alterado = true; avisoGrupo(null); },
                temValor: () => !!$("#grupo_id").val(),
            });
        }
        if (campo === "setor_id") {
            buscarSetor({
                aoSelecionar: (s) => { definir("setor_id", s.codigo, textos.simples(s)); alterado = true; },
                aoLimpar: () => { definir("setor_id", "", ""); alterado = true; },
                temValor: () => !!$("#setor_id").val(),
            });
        }
    });

    // Etapas: campos de texto e tempos
    $("#lista_etapas").on("input change", ".campo-etapa", function () {
        const i = Number($(this).data("indice"));
        const campo = $(this).data("campo");
        etapas[i][campo] = campo === "lote_padrao" ? Number($(this).val()) || 0 : $(this).val();
        $(this).removeClass("is-invalid");
        alterado = true;
        if (campo !== "descricao") resumoEtapas();
    });
    $("#lista_etapas").on("blur", ".campo-tempo", function () {
        const i = Number($(this).data("indice"));
        const campo = $(this).data("campo");
        const normal = normalizarTempo($(this).val());
        if (normal === null) { $(this).addClass("is-invalid"); return; }
        etapas[i][campo] = normal;
        $(this).val(normal);
        resumoEtapas();
    });
    $("#lista_etapas").on("click", ".btn-buscar-etapa, .campo-busca-etapa", function () {
        if ($(this).is(":disabled")) return;
        buscarDaEtapa(Number($(this).data("indice")), $(this).data("campo"));
    });
    $("#lista_etapas").on("click", ".btn-limpar-etapa", function () {
        const i = Number($(this).data("indice"));
        const campo = $(this).data("campo");
        etapas[i][campo] = 0;
        if (campo === "ferramenta") { etapas[i].ferramenta_nome = ""; etapas[i].ferramenta_tipo = "F"; }
        alterado = true;
        desenharEtapas();
    });
    $("#lista_etapas").on("click", ".btn-mover", function () {
        const i = Number($(this).data("indice"));
        mover(i, i + Number($(this).data("direcao")));
    });
    $("#lista_etapas").on("click", ".btn-remover-etapa", async function () {
        const i = Number($(this).data("indice"));
        const e = etapas[i];
        if (e.descricao || e.cod_celula_ter || e.cod_recurso) {
            const ok = await Swal.fire({ icon: "question", title: `Remover a etapa ${i + 1}?`, text: e.descricao || "", showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar" });
            if (!ok.isConfirmed) return;
        }
        etapas.splice(i, 1);
        alterado = true;
        desenharEtapas();
    });

    // Arrastar pela alça (mouse); no celular, as setas
    let arrastando = null;
    $("#lista_etapas").on("dragstart", ".etapa-alca", function (ev) {
        arrastando = Number($(this).closest(".etapa").data("indice"));
        $(this).closest(".etapa").addClass("arrastando");
        ev.originalEvent.dataTransfer.effectAllowed = "move";
        ev.originalEvent.dataTransfer.setData("text/plain", String(arrastando));
    });
    $("#lista_etapas").on("dragover", ".etapa", function (ev) {
        if (arrastando === null) return;
        ev.preventDefault();
        $(".etapa.alvo").removeClass("alvo");
        $(this).addClass("alvo");
    });
    $("#lista_etapas").on("drop", ".etapa", function (ev) {
        ev.preventDefault();
        if (arrastando !== null) mover(arrastando, Number($(this).data("indice")));
        arrastando = null;
    });
    $("#lista_etapas").on("dragend", ".etapa-alca", () => { arrastando = null; $(".etapa").removeClass("arrastando alvo"); });

    $("#btn_incluir_etapa").on("click", () => {
        etapas.push(novaEtapa());
        alterado = true;
        desenharEtapas(etapas.length - 1);
    });
    $("#btn_copiar_etapas").on("click", () => {
        buscarRoteiro(async (origem) => {
            if (etapas.length) {
                const ok = await Swal.fire({ icon: "question", title: "Substituir as etapas?", text: `As ${etapas.length} etapa(s) da tela serão trocadas pelas do roteiro ${origem.roteiro} de ${origem.produto}.`, showCancelButton: true, confirmButtonText: "Substituir", cancelButtonText: "Cancelar" });
                if (!ok.isConfirmed) return;
            }
            const r = await carregar(origem.codigo);
            if (!r) { toastr["error"]("Não foi possível carregar o roteiro escolhido."); return; }
            etapas = copiarEtapas(r.etapas);
            alterado = true;
            desenharEtapas();
            toastr["info"](`${etapas.length} etapa(s) copiada(s). Revise e salve.`);
        });
    });

    $("#roteiro").on("input", function () { $(this).removeClass("is-invalid"); alterado = true; });
    // Troca de "Roteiro para" no cadastro novo: o número sugerido passa a ser o do produto ou do grupo escolhido
    $("#tipo").on("change", () => {
        mostrarTipo();
        alterado = true;
        const codigo = tipoAtual() === "G" ? $("#grupo_id").val() : $("#produto_id").val();
        if (codigo) sugerirNumero(codigo);
        else { $("#roteiro").val(""); $("#ajuda_roteiro").text(""); }
        $(tipoAtual() === "G" ? "#grupo_id_texto" : "#produto_id_texto").trigger("focus");
    });
    $("#btn_salvar").on("click", salvar);
    $form.on("keydown", "input", (e) => {
        if (e.key === "Enter") { e.preventDefault(); salvar(); }
    });
    $(window).on("beforeunload", (e) => {
        if (!alterado) return undefined;
        e.preventDefault();
        return "";
    });
}

export function iniciarFormulario(m) {
    modo = m;
    $(async function () {
        if (!leitura()) ligarEventos();

        if (modo !== "create") {
            iniciarHistorico({ tabela: "operacoes", registroId: $("#id").val() });
            const r = await carregar($("#id").val());
            if (!r) {
                Swal.fire({ icon: "error", title: "Roteiro não encontrado" }).then(() => (location.href = urlBase() + "/ppcp/routings"));
                return;
            }
            preencher(r);
            return;
        }

        // Novo: vazio ou cópia de outro roteiro ("Duplicar para outro produto")
        const copiar = $(".tela").data("copiar");
        if (copiar) {
            const r = await carregar(copiar);
            if (r) preencher(r, { copia: true });
            else desenharEtapas();
        } else {
            etapas = [novaEtapa()];
            desenharEtapas();
        }
        $("#roteiro").val("");
        $("#produto_id_texto").trigger("focus");
    });
}
