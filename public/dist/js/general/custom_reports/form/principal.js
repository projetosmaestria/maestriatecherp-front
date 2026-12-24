import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { criarFiltroAvancado } from "../../../helpers/filtro_avancado.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { API, ROTA, caminho } from "../utils/acoes.js";
import { mostrarResultado } from "../utils/resultado.js";
import { desenharPeriodo, lerPeriodo, periodoIncompleto } from "../utils/periodo.js";
import { criarListas } from "./listas.js";
import { carregarModelos } from "./modelos.js";

/*
 * Montagem de um relatório (novo, cópia ou alteração): assunto, período, colunas, grupos, totais e filtros, com a prévia
 * dos dados ao lado, refeita a cada mudança. Tudo vem do catálogo do assunto e a API confere de novo ao gerar e ao salvar.
 */

const ESPERA_PREVIA = 700;
const DEF_VAZIA = () => ({ fonte: "", periodo: null, filtro: null, colunas: [], grupos: [], totais: [], ordem: [], detalhe: "N", opcoes: {}, grafico: null });

const estado = { cat: null, def: DEF_VAZIA() };
let assuntos = [];
let alterado = false;
let pronto = false;      // evita prévia e "alterado" enquanto a tela é preenchida
let filtro = null;
let listas = null;
let pedido = 0;
let temporizador = null;

/* ---------------- prévia */

const mensagem = (texto, icone = "fa-info-circle") => $("#previa_relatorio").html(`<p class="cr-vazio"><i class="fas ${icone} mr-1"></i>${texto}</p>`);

function pendencias(paraAplicar) {
    const lista = [];
    if (!estado.cat) return ["Escolha o assunto do relatório"];
    const { def } = estado;
    if (def.periodo && periodoIncompleto(def.periodo) && (paraAplicar || def.periodo.perguntar !== "S")) lista.push("Informe as datas do período");
    if ((!def.grupos.length || def.detalhe === "S") && !def.colunas.length) lista.push("Escolha ao menos uma coluna");
    if (def.grupos.length && def.detalhe !== "S" && !def.totais.length) lista.push("Escolha ao menos um total");
    return lista.concat(filtro ? filtro.pendencias(paraAplicar) : []);
}

function montagem() {
    return { ...estado.def, filtro: filtro ? filtro.rascunho() : null };
}

function agendarPrevia() {
    clearTimeout(temporizador);
    pedido++;
    const falta = pendencias(true);
    if (falta.length) { mensagem(`Para ver a prévia: ${falta.map((t) => escapar(t.charAt(0).toLowerCase() + t.slice(1))).join("; ")}.`); return; }
    $("#previa_estado").html('<span class="spinner-border spinner-border-sm mr-1"></span> atualizando…');
    temporizador = setTimeout(gerarPrevia, ESPERA_PREVIA);
}

async function gerarPrevia() {
    const meu = ++pedido;
    const r = await api_requisicao("POST", `${API}/executar`, { modo: "previa", definicao: montagem() }, { silencioso: true });
    if (meu !== pedido) return; // já há uma mudança mais nova
    $("#previa_estado").text("");
    if (r.ok) { mostrarResultado($("#previa_relatorio"), r.dados, { previa: true }); return; }
    // 403 e 422 já vêm escritos para o usuário, com HTML montado pela API
    $("#previa_relatorio").html(`<div class="alert alert-warning mb-0">${[403, 422, 503].includes(r.status) && r.mensagem ? r.mensagem : "Não foi possível gerar a prévia agora. Tente de novo em instantes."}</div>`);
}

function mudou() {
    if (!pronto) return;
    alterado = true;
    agendarPrevia();
}

/* ---------------- assunto */

function desenharAssuntos() {
    const modulos = [...new Set(assuntos.map((a) => a.modulo))];
    $("#fonte").html(`<option value="">Escolha…</option>${modulos.map((m) => `<optgroup label="${escapar(m)}">${assuntos.filter((a) => a.modulo === m)
        .map((a) => `<option value="${escapar(a.fonte)}">${escapar(a.nome)}${a.bloqueado ? " (sem permissão)" : ""}</option>`).join("")}</optgroup>`).join("")}`);
}

/** Carrega o catálogo do assunto e desenha a montagem de `def` (ou a inicial do assunto). */
async function abrirAssunto(fonte, def = null) {
    const r = await api_requisicao("GET", `${API}/fontes/${encodeURIComponent(fonte)}`);
    if (!r.ok) { await avisarErroApi(r, "Não foi possível abrir o assunto"); return false; }
    pronto = false;
    estado.cat = r.dados;
    const inicial = r.dados.inicial || {};
    const nova = { ...DEF_VAZIA(), ...(def || { colunas: [...(inicial.colunas || [])], totais: (inicial.totais || []).map((t) => ({ ...t })) }), fonte };
    if (r.dados.datas.length && !nova.periodo) nova.periodo = { data: r.dados.datas[0].valor, tipo: "mes_atual", perguntar: "S" };
    Object.keys(estado.def).forEach((k) => delete estado.def[k]);
    Object.assign(estado.def, nova);

    const assunto = assuntos.find((a) => a.fonte === fonte);
    $("#fonte").val(fonte);
    $("#ajuda_fonte").text(assunto ? `${assunto.descricao} Uma linha por ${assunto.nivel}.` : "");
    $("#aviso_fonte").toggleClass("d-none", !r.dados.aviso).text(r.dados.aviso || "");

    $("#card_periodo").toggleClass("d-none", !estado.def.periodo);
    if (estado.def.periodo) {
        desenharPeriodo($("#campos_periodo"), estado.def.periodo, {
            datas: r.dados.datas, periodos: r.dados.periodos,
            aoMudar: (p) => { estado.def.periodo = { ...p, perguntar: $("#perguntar_periodo").is(":checked") ? "S" : "N" }; mudou(); },
        });
        $("#perguntar_periodo").prop("checked", estado.def.periodo.perguntar === "S");
    }
    $("#card_opcoes").toggleClass("d-none", !r.dados.opcoes.length);
    $("#lista_opcoes").html(r.dados.opcoes.map((o) => `<div class="custom-control custom-checkbox mb-2">
        <input type="checkbox" class="custom-control-input" id="opcao_${escapar(o.valor)}" data-opcao="${escapar(o.valor)}" ${estado.def.opcoes[o.valor] === "S" ? "checked" : ""}>
        <label class="custom-control-label" for="opcao_${escapar(o.valor)}">${escapar(o.texto)}</label>${o.ajuda ? `<div class="ajuda">${escapar(o.ajuda)}</div>` : ""}</div>`).join(""));

    listas.desenhar();
    // Um painel por assunto: os campos do filtro mudam com ele
    $("#filtro_relatorio").replaceWith('<div id="filtro_relatorio" class="filtro-avancado"></div>');
    filtro = criarFiltroAvancado({ painel: "#filtro_relatorio", embutido: true, nomePlural: "os registros", carregar: async () => ({ campos: r.dados.filtros }), aoMudar: mudou });
    await filtro.usar(estado.def.filtro);
    $("#montagem").removeClass("d-none");
    mostrarModelos(false);
    pronto = true;
    agendarPrevia();
    return true;
}

async function trocarAssunto() {
    const novo = $("#fonte").val();
    const atual = estado.def.fonte;
    const voltar = () => $("#fonte").val(atual);
    if (!novo || novo === atual) { voltar(); return; }
    const assunto = assuntos.find((a) => a.fonte === novo);
    if (assunto && assunto.bloqueado) {
        voltar();
        Swal.fire({ icon: "error", title: "Acesso Negado", html: assunto.bloqueado, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
        return;
    }
    if (atual && alterado) {
        const d = await Swal.fire({ icon: "question", title: "Trocar o assunto?", text: "Os campos são outros: a montagem atual será apagada.", showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
        if (!d.isConfirmed) { voltar(); return; }
    }
    if (await abrirAssunto(novo)) alterado = true; else voltar();
}

/* ---------------- modelos prontos */

let temModelos = false;
/** Os modelos ocupam o lugar da prévia enquanto não há assunto, ou quando o usuário os abre de novo. */
function mostrarModelos(mostrar) {
    if (!temModelos) return;
    $("#card_modelos").toggleClass("d-none", !mostrar);
    $("#card_previa").toggleClass("d-none", mostrar);
}

async function usarModelo(m) {
    if (alterado && estado.def.fonte) {
        const d = await Swal.fire({ icon: "question", title: "Usar este modelo?", text: "A montagem atual será substituída.", showCancelButton: true, confirmButtonText: "Usar modelo", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
        if (!d.isConfirmed) return;
    }
    if (!(await abrirAssunto(m.fonte, m.definicao))) return;
    $("#nome").val(m.nome).removeClass("is-invalid");
    $("#descricao").val(m.descricao);
    alterado = true;
    window.scrollTo({ top: 0 });
    $("#nome").trigger("focus");
}

/* ---------------- salvar */

async function salvar(id) {
    const falta = [];
    $(".is-invalid").removeClass("is-invalid");
    if (!$("#nome").val().trim()) { falta.push("Informe o nome do relatório"); $("#nome").addClass("is-invalid"); }
    falta.push(...pendencias(false));
    if (falta.length) {
        if (filtro) filtro.pendencias(false, true);
        await Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${falta.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` });
        $(".is-invalid, .fa-pendente select, .fa-pendente input").first().trigger("focus");
        return;
    }
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        nome: $("#nome").val().trim(), descricao: $("#descricao").val().trim(), compartilhado: $("#compartilhado").is(":checked") ? "S" : "N",
        ativo: $("#ativo").is(":checked") ? "S" : "N", definicao: montagem(),
    };
    const r = await api_requisicao(id ? "PUT" : "POST", id ? `${API}/${id}` : API, dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 422) Swal.fire({ icon: "warning", title: "Não foi possível salvar o relatório", html: r.mensagem });
        else avisarErroApi(r, "Não foi possível salvar o relatório");
        return;
    }
    alterado = false;
    toastr["success"](r.mensagem || "Relatório salvo.");
    setTimeout(() => { location.href = caminho("view", id || r.dados.id); }, 500);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const id = modo === "edit" ? $("#id").val() : null;
        const copiar = modo === "create" ? new URLSearchParams(location.search).get("copiar") : null;
        const sair = () => { location.href = `${base()}/${ROTA}`; };

        listas = criarListas({ estado, aoMudar: mudou });
        const [fontes, salvo] = await Promise.all([
            api_requisicao("GET", `${API}/fontes`),
            id || copiar ? api_requisicao("GET", `${API}/${encodeURIComponent(id || copiar)}`) : null,
        ]);
        if (!fontes.ok) { await avisarErroApi(fontes, "Não foi possível carregar os assuntos"); sair(); return; }
        if (salvo && !salvo.ok) { await avisarErroApi(salvo, "Relatório não disponível"); sair(); return; }
        assuntos = fontes.dados.data;
        desenharAssuntos();
        listas.ligar();

        if (salvo) {
            const d = salvo.dados;
            if (id && !d.pode_alterar) {
                await Swal.fire({ icon: "info", title: "Relatório de outra pessoa", text: "Só quem criou (ou um supervisor) altera. Você pode salvar uma cópia sua.", confirmButtonText: "Entendi" });
                location.href = caminho("view", id);
                return;
            }
            $("#nome").val(id ? d.nome : `${d.nome} (cópia)`.slice(0, 80));
            $("#descricao").val(d.descricao || "");
            if (id) { $("#compartilhado").prop("checked", d.compartilhado === "S"); $("#ativo").prop("checked", d.ativo !== "N"); }
            if (!(await abrirAssunto(d.fonte, d.definicao))) { sair(); return; }
            alterado = !id;
        }
        if (id) iniciarHistorico({ tabela: "relatorio_personalizado", registroId: id });

        $("#fonte").on("change", trocarAssunto);
        $("#nome, #descricao, #ativo").on("input change", () => { alterado = true; });
        $("#compartilhado").on("change", function () {
            const aviso = avisoPermissao("compartilhar");
            if (this.checked && aviso) {
                this.checked = false;
                Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
                return;
            }
            alterado = true;
        });
        $("#perguntar_periodo").on("change", function () {
            estado.def.periodo = { ...lerPeriodo($("#campos_periodo")), perguntar: this.checked ? "S" : "N" };
            mudou();
        });
        $("#lista_opcoes").on("change", "[data-opcao]", function () { estado.def.opcoes[$(this).data("opcao")] = this.checked ? "S" : "N"; mudou(); });
        $("#btn_salvar").on("click", () => salvar(id));
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") {
            temModelos = !!(await carregarModelos(API, usarModelo));
            $("#btn_modelos").toggleClass("d-none", !temModelos).on("click", () => mostrarModelos(true));
            if (!salvo && !estado.def.fonte) mostrarModelos(true);
        }
        if (!salvo) $("#nome").trigger("focus");
    });
}
