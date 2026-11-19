import { CADASTROS, escapar, codigoNome } from "./definicoes.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { abrirBusca } from "../../helpers/modal_busca.js";

/*
 * Formulário dos cadastros auxiliares do PPCP (app/Views/ppcp/cadastros/form.php) nos modos create, edit e view.
 * Os campos de cada cadastro estão em app/Views/ppcp/cadastros/campos/<cadastro>.php e a configuração em
 * ./definicoes.js (tipos dos campos, obrigatórios, buscas e listas).
 */

const $tela = $("#tela_cadastro");
const chave = $tela.data("cadastro");
const modo = $tela.data("modo");
const def = CADASTROS[chave];
const rota = `${window.base_url || ""}/ppcp/cadastros/${chave}`;
const listas = {}; // id da lista -> itens
const inativas = {}; // campo -> { valor: texto } das opções inativas (def.inativos): só aparecem para quem já as usa
let alterado = false;
const marcarAlterado = () => (alterado = true);

/* ---------- números no formato brasileiro ---------- */

function lerNumero(campo) {
    let texto = String($("#" + campo).val() ?? "").trim();
    if (texto.includes(",")) texto = texto.replace(/\./g, "").replace(",", ".");
    return texto === "" ? 0 : Number(texto);
}

function mostrarNumero(campo, valor) {
    const casas = Number($("#" + campo).data("casas")) || 2;
    $("#" + campo).val((Number(valor) || 0).toLocaleString("pt-BR", { minimumFractionDigits: Math.min(casas, 2), maximumFractionDigits: casas }));
}

/* ---------- listas (ferramentas e conjuntos da máquina, ferramentas do conjunto) ---------- */

function desenharLista(id) {
    const cfg = def.listas[id];
    const itens = listas[id];
    const leitura = modo === "view";
    const $lista = $("#lista_" + id);
    if (!itens.length) {
        $lista.html(`<p class="text-muted mb-0">${escapar(leitura ? "Nenhum item." : cfg.vazia)}</p>`);
        return;
    }
    $lista.html(`<ul class="list-group">${itens.map((item, i) => {
        const l = cfg.linha(item);
        const quantidade = cfg.quantidade
            ? `<div class="mr-2" style="width: 7.5rem"><label class="small text-muted mb-0" for="qtd_${id}_${i}">${escapar(cfg.quantidade)}</label>
                 <input type="number" min="1" step="1" inputmode="numeric" class="form-control form-control-sm qtd-lista" id="qtd_${id}_${i}" data-lista="${id}" data-indice="${i}" value="${escapar(item.quantidade)}" ${leitura ? "disabled" : ""}></div>`
            : "";
        const botoes = leitura ? "" : `
            <div class="btn-group btn-group-sm flex-shrink-0">
                ${cfg.prioridade ? `<button type="button" class="btn btn-light border mover-lista" data-lista="${id}" data-indice="${i}" data-passo="-1" title="Subir na prioridade" ${i === 0 ? "disabled" : ""}><i class="fas fa-arrow-up"></i></button>
                <button type="button" class="btn btn-light border mover-lista" data-lista="${id}" data-indice="${i}" data-passo="1" title="Descer na prioridade" ${i === itens.length - 1 ? "disabled" : ""}><i class="fas fa-arrow-down"></i></button>` : ""}
                <button type="button" class="btn btn-light border text-danger remover-lista" data-lista="${id}" data-indice="${i}" title="Retirar da lista"><i class="fas fa-times"></i></button>
            </div>`;
        return `<li class="list-group-item d-flex align-items-center flex-wrap">
            ${cfg.prioridade ? `<span class="badge badge-light border mr-2" title="Prioridade">${i + 1}º</span>` : ""}
            <div class="flex-grow-1 mr-2" style="min-width: 10rem"><div class="grid-titulo">${escapar(l.titulo)}</div>${l.subtitulo ? `<div class="grid-subtitulo">${escapar(l.subtitulo)}</div>` : ""}</div>
            ${quantidade}${botoes}
        </li>`;
    }).join("")}</ul>`);
}

function adicionarNaLista(id) {
    const cfg = def.listas[id];
    abrirBusca({
        ...cfg.busca,
        aoSelecionar: (r) => {
            if (listas[id].some((i) => String(i[cfg.chave]) === String(r.codigo))) {
                toastr["info"]("Este item já está na lista.");
                return;
            }
            listas[id].push(cfg.deBusca(r));
            desenharLista(id);
            $("#lista_" + id).removeClass("is-invalid");
            marcarAlterado();
        },
    });
}

/* ---------- leitura e preenchimento ---------- */

function coletar() {
    const dados = {};
    Object.entries(def.campos).forEach(([campo, tipo]) => {
        const $c = $("#" + campo);
        if (tipo === "sn") dados[campo] = $c.is(":checked") ? "S" : "N";
        else if (tipo === "numero") dados[campo] = lerNumero(campo);
        else dados[campo] = String($c.val() ?? "").trim();
    });
    if (def.ativo) dados.ativo = $("#ativo").is(":checked") ? "S" : "N";
    Object.entries(listas).forEach(([id, itens]) => (dados[id] = itens.map((i) => ({ ...i }))));
    if (def.extras) Object.assign(dados, def.extras.coletar());
    return dados;
}

function preencher(r) {
    Object.entries(def.campos).forEach(([campo, tipo]) => {
        const $c = $("#" + campo);
        const valor = r[campo];
        if (tipo === "sn") $c.prop("checked", valor === "S");
        else if (tipo === "numero") mostrarNumero(campo, valor);
        else if (tipo === "busca") {
            const codigo = Number(valor) ? valor : "";
            $c.val(codigo);
            $("#" + campo + "-texto").text(codigoNome(codigo, r[(def.nomes || {})[campo]]));
        } else $c.val(valor ?? "");
        // Opção inativa gravada no registro: aparece só para ele, marcada como inativa
        const inativa = (inativas[campo] || {})[String(valor ?? "")];
        if ($c.is("select") && $c.val() === null && inativa) $c.append(new Option(`${inativa} (inativo)`, valor)).val(String(valor));
        // Valor gravado que não está na lista (ex.: código antigo): fica sem seleção
        if ($c.is("select") && $c.val() === null) $c.val($c.find("option:first").val());
    });
    if (def.ativo) $("#ativo").prop("checked", r.ativo !== "N");
    Object.keys(def.listas || {}).forEach((id) => {
        listas[id] = Array.isArray(r[id]) ? r[id].map((i) => ({ ...i })) : [];
        desenharLista(id);
    });
    if (def.extras) def.extras.preencher(r);
    if (def.aoMudar) def.aoMudar();
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = (def.obrigatorios || []).filter(([, , valido]) => !valido(d)).map(([campo, texto]) => ({ campo, texto }))
        .concat(def.extras && def.extras.validar ? def.extras.validar(d) : []);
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
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", `${def.api}/${$("#id").val()}`, coletar())
        : await api_requisicao("POST", `${def.api}/`, coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    // Erro: os dados continuam na tela
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar");
        return;
    }
    alterado = false;
    const id = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Alterações salvas." : `Cadastro nº ${id} incluído.`, "Sucesso");
    setTimeout(() => (location.href = `${rota}/view/${id}`), 600);
}

async function carregarOpcoes() {
    if (!def.opcoes) return;
    const resultado = await api_requisicao("GET", `${def.api}/opcoes`);
    const opcoes = resultado.ok && resultado.dados ? resultado.dados : {};
    Object.entries(def.opcoes).forEach(([campo, lista]) => {
        (opcoes[lista] || []).forEach((o) => {
            if (o.ativo === "N" && (def.inativos || {})[campo]) (inativas[campo] = inativas[campo] || {})[String(o.valor)] = o.texto;
            else $("#" + campo).append(new Option(o.texto, o.valor));
        });
    });
}

async function carregar(codigo = $("#id").val()) {
    const resultado = await api_requisicao("GET", `${def.api}/${codigo}`);
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Registro não encontrado." }, "Cadastro não disponível");
        location.href = rota;
        return false;
    }
    preencher(resultado.dados);
    return true;
}

function abrirBuscaCampo(campo) {
    const config = typeof def.buscas[campo] === "function" ? def.buscas[campo]() : def.buscas[campo];
    const { texto, aoEscolher, ...busca } = config;
    abrirBusca({
        ...busca,
        aoSelecionar: (r) => {
            $("#" + campo).val(r.codigo);
            $("#" + campo + "-texto").text(texto(r)).removeClass("is-invalid");
            marcarAlterado();
            if (aoEscolher) aoEscolher(r, { api_requisicao, mostrarNumero, lerNumero });
        },
        aoLimpar: () => {
            $("#" + campo).val("");
            $("#" + campo + "-texto").text("");
            marcarAlterado();
        },
        temValor: () => !!$("#" + campo).val(),
    });
}

$(async function () {
    await carregarOpcoes();
    if (def.extras && def.extras.iniciar) def.extras.iniciar({ modo, marcarAlterado });
    if (modo === "create" && $tela.data("duplicar")) {
        // Duplicar (menu Mais ações da listagem): começa com os dados do outro registro, como um cadastro novo
        if (!(await carregar($tela.data("duplicar")))) return;
        const $foco = $("#" + def.foco);
        $foco.val(`${$foco.val()} (cópia)`.slice(0, Number($foco.attr("maxlength")) || 150));
        if (def.ativo) $("#ativo").prop("checked", true);
        alterado = true;
    } else if (modo === "create") {
        preencher({ ...def.padrao });
        // Lista obrigatória com uma opção só (ex.: um calendário): já vem escolhida
        Object.keys(def.opcoes || {}).forEach((campo) => {
            const $opcoes = $(`#${campo} option`).filter((i, o) => o.value !== "");
            if ($opcoes.length === 1 && $(`label[for=${campo}]`).hasClass("obrigatorio")) $("#" + campo).val($opcoes.val());
        });
    } else {
        if (!(await carregar())) return;
        iniciarHistorico({ tabela: $tela.data("tabela"), registroId: $("#id").val() });
    }
    if (modo === "view") return;

    $("#form-cadastro").on("click", ".campo-busca", function () { abrirBuscaCampo($(this).data("campo")); });
    $("#form-cadastro").on("keydown", "span.campo-busca", function (e) {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            abrirBuscaCampo($(this).data("campo"));
        }
    });
    $("#form-cadastro").on("click", ".btn-adicionar-lista", function () { adicionarNaLista($(this).data("lista")); });
    $("#form-cadastro").on("click", ".mover-lista", function () {
        const { lista, indice, passo } = $(this).data();
        const itens = listas[lista];
        const destino = indice + passo;
        if (destino < 0 || destino >= itens.length) return;
        [itens[indice], itens[destino]] = [itens[destino], itens[indice]];
        desenharLista(lista);
        marcarAlterado();
    });
    $("#form-cadastro").on("click", ".remover-lista", function () {
        const { lista, indice } = $(this).data();
        listas[lista].splice(indice, 1);
        desenharLista(lista);
        marcarAlterado();
    });
    $("#form-cadastro").on("input change", ".qtd-lista", function () {
        const { lista, indice } = $(this).data();
        listas[lista][indice].quantidade = $(this).val();
    });
    $(".numero").on("blur", function () {
        const valor = lerNumero(this.id);
        if (!Number.isNaN(valor)) mostrarNumero(this.id, valor);
    });
    // Tempo HH:MM: completa os dois pontos ao sair do campo (ex.: 230 -> 02:30)
    $("#tempo_celula").on("blur", function () {
        const t = String($(this).val()).trim();
        if (/^\d{3,4}$/.test(t)) $(this).val(`${t.slice(0, -2).padStart(2, "0")}:${t.slice(-2)}`);
        else if (/^\d{1,3}:\d{2}$/.test(t)) $(this).val(t.padStart(5, "0"));
    });
    if (def.aoMudar) $("#form-cadastro").on("change", "input, select", (e) => def.aoMudar(e));

    $("#btn_salvar").on("click", salvar);
    $("#form-cadastro").on("keydown", "input:not(.qtd-lista)", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            salvar();
        }
    });
    $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
    $("#ativo").on("change", marcarAlterado);
    window.addEventListener("beforeunload", (e) => {
        if (!alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
    $("#" + def.foco).trigger("focus");
});
