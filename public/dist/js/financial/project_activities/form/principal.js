import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaProjeto, textoProjeto } from "../../../helpers/buscas/financeiro.js";
import { escapar, esforco } from "../utils/listagem.js";
import { iniciarCampoProjuris, preencherProjuris, valorProjuris, problemaProjuris } from "../../../helpers/projuris_campo.js";

/*
 * Cadastro de Atividades do projeto: um módulo para criar, editar e visualizar (iniciarFormulario(modo)).
 * Projeto e tipo de atividade usam a busca padrão; o texto do campo tem o mesmo formato ao escolher e ao carregar a
 * atividade salva ("código - descrição"). A API confere tudo de novo (422 com a lista).
 */

let alterado = false;

const DATAS = ["data_inicio_estimado", "data_fim_estimado", "data_inicio_real", "data_fim_real"];
const VALORES = ["custo_estimado", "custo_real", "recebimento_estimado", "recebimento_real", "percentual_honorario_devedor"];
const ROTULOS = {
    data_inicio_estimado: "Início estimado", data_fim_estimado: "Fim estimado", data_inicio_real: "Início real", data_fim_real: "Fim real",
    esforco_estimado: "Esforço estimado", esforco_real: "Esforço real",
    custo_estimado: "Custo estimado", custo_real: "Custo real", recebimento_estimado: "Receita estimada", recebimento_real: "Receita real",
    percentual_honorario_devedor: "Honorário devedor",
};
const ANDAMENTOS = {
    N: '<span class="badge badge-secondary">Não iniciada</span>',
    A: '<span class="badge badge-info">Em andamento</span>',
    C: '<span class="badge badge-success">Concluída</span>',
};

const urlBase = () => window.base_url || "";
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const textoVinculo = (codigo, nome) => (Number(codigo) > 0 ? `${codigo} - ${textoValido(nome) || "(não encontrado)"}` : "");

/** "1.234,5" ou "1234.5" -> número; vazio -> null; inválido -> NaN. */
function lerValor(texto) {
    const t = String(texto ?? "").trim();
    if (!t) return null;
    return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
}
const formatarValor = (n) => (n === null || n === undefined || n === "" ? "" : Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const esforcoValido = (t) => !t || (/^(\d{1,3}):([0-5]\d)$/.test(t) && Number(t.split(":")[0]) <= 838);

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || "");
    $("#" + campo + "_texto").val(valor ? texto : "").removeClass("is-invalid");
    alterado = true;
}

// Opções comuns da busca: gravar no campo e oferecer "Remover seleção"
function campo(nome, formatar) {
    return {
        aoSelecionar: (r) => definir(nome, r.codigo ?? r.id_projeto, formatar(r)),
        aoLimpar: () => definir(nome, "", ""),
        temValor: () => !!$("#" + nome).val(),
    };
}

const BUSCAS = {
    // Busca compartilhada de projetos (helpers/buscas/financeiro.js): só os ativos recebem atividades novas
    projeto_id: () => abrirBusca({ ...configBuscaProjeto({ titulo: "Projeto da atividade" }), ...campo("projeto_id", textoProjeto) }),
    tipo_id: () => abrirBusca({
        titulo: "Tipo de atividade",
        endpoint: "/projeto_atividade/tipos",
        placeholder: "Descrição ou código",
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao }),
        ...campo("tipo_id", (r) => `${r.codigo} - ${r.descricao}`),
    }),
};

function coletar() {
    const dados = {
        // Gravado como foi digitado (maiúsculas e minúsculas)
        descricao: String($("#descricao").val() ?? "").trim(),
        projeto_id: $("#projeto_id").val() || 0,
        tipo_id: $("#tipo_id").val() || 0,
        esforco_estimado: String($("#esforco_estimado").val() ?? "").trim(),
        esforco_real: String($("#esforco_real").val() ?? "").trim(),
        observacao: String($("#observacao").val() ?? ""),
    };
    DATAS.forEach((c) => (dados[c] = $("#" + c).val() || ""));
    VALORES.forEach((c) => {
        const v = lerValor($("#" + c).val());
        dados[c] = v === null ? "" : v;
    });
    // Só com a integração com o ProJuris ligada (campo visível)
    const projuris = valorProjuris();
    if (projuris !== undefined) dados.projuris_id = projuris;
    return dados;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = [];
    if (!d.descricao) pendentes.push({ campo: "#descricao", texto: "Informe a descrição" });
    if (!Number(d.projeto_id)) pendentes.push({ campo: "#projeto_id_texto", texto: "Escolha o projeto da atividade" });
    [["data_inicio_estimado", "data_fim_estimado"], ["data_inicio_real", "data_fim_real"]].forEach(([ini, fim]) => {
        if (d[ini] && d[fim] && d[fim] < d[ini]) pendentes.push({ campo: "#" + fim, texto: `${ROTULOS[fim]} não pode ser antes do ${ROTULOS[ini].toLowerCase()}` });
    });
    ["esforco_estimado", "esforco_real"].forEach((c) => {
        if (!esforcoValido(d[c])) pendentes.push({ campo: "#" + c, texto: `${ROTULOS[c]}: informe horas e minutos (hh:mm), até 838 horas` });
    });
    VALORES.forEach((c) => {
        const v = d[c];
        if (v === "") return;
        if (!Number.isFinite(v)) pendentes.push({ campo: "#" + c, texto: `${ROTULOS[c]}: valor inválido` });
        else if (v < 0) pendentes.push({ campo: "#" + c, texto: `${ROTULOS[c]}: o valor não pode ser negativo` });
        else if (c === "percentual_honorario_devedor" && v >= 1000) pendentes.push({ campo: "#" + c, texto: "Honorário devedor: informe um percentual de 0 a 999,99" });
    });
    if (problemaProjuris()) pendentes.push({ campo: "#projuris_id", texto: problemaProjuris() });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/projeto_atividade/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/projeto_atividade/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // Erro da API (403, 422 com a lista): os dados continuam na tela
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a atividade");
        return;
    }
    alterado = false;
    const id = resultado.dados.id_atividade;
    toastr["success"](modo === "edit" ? "Atividade atualizada." : `Atividade ${id} cadastrada.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/financial/project_activities/view/" + id), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/projeto_atividade/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.ok ? { status: 404, mensagem: "Atividade não encontrada." } : resultado, "Atividade não disponível");
        location.href = urlBase() + "/financial/project_activities";
        return false;
    }
    const r = resultado.dados;
    $("#descricao").val(r.descricao ?? "");
    $("#projeto_id").val(Number(r.lig_id_projeto) > 0 ? r.lig_id_projeto : "");
    $("#projeto_id_texto").val(textoVinculo(r.lig_id_projeto, r.nome_projeto) + (r.projeto_ativo === "N" ? " (inativo)" : ""));
    $("#tipo_id").val(Number(r.lig_id_cadatividade) > 0 ? r.lig_id_cadatividade : "");
    $("#tipo_id_texto").val(textoVinculo(r.lig_id_cadatividade, r.nome_tipo));
    // Datas "0000-00-00" do desktop ficam em branco
    DATAS.forEach((c) => $("#" + c).val(r[c] && String(r[c]) > "1900" ? String(r[c]).slice(0, 10) : ""));
    $("#esforco_estimado").val(esforco(r.esforco_estimado));
    $("#esforco_real").val(esforco(r.esforco_real));
    VALORES.forEach((c) => $("#" + c).val(formatarValor(r[c])));
    $("#observacao").val(r.observacao ?? "");
    preencherProjuris(r.projuris_id);
    if (String(r.observacao || "").trim()) {
        $("#secao_observacao").addClass("show");
        $('[href="#secao_observacao"]').attr("aria-expanded", "true");
    }
    $("#selo_andamento").html(ANDAMENTOS[r.andamento] || "");
    const usos = Array.isArray(r.usos) ? r.usos : [];
    $("#uso").text(usos.length ? usos.join(", ") : "Não está em uso");
    return true;
}

/** Nova atividade a partir do cadastro do projeto (?projeto=ID): o projeto já vem escolhido. */
async function projetoInicial() {
    const codigo = Number($("#form-cadastro").data("projeto")) || 0;
    if (!codigo) return;
    const p = await api_get("/projeto/" + codigo).catch(() => null);
    if (p && p.id_projeto) {
        $("#projeto_id").val(p.id_projeto);
        $("#projeto_id_texto").val(textoProjeto(p));
    }
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "projeto_atividades", registroId: $("#id").val() });
        } else {
            await projetoInicial();
        }
        // Código no ProJuris: unidade de nível 3 (atividade), só com a integração ligada
        iniciarCampoProjuris({ lista: "unidades", nivel: 3, modo });
        if (modo === "view") return;

        $("#form-cadastro").on("click", ".btn-buscar, .campo-busca", function () {
            const nome = $(this).data("campo");
            if (BUSCAS[nome]) BUSCAS[nome]();
        });
        $("#form-cadastro").on("click", ".btn-limpar", function () {
            definir($(this).data("campo"), "", "");
        });
        // Valores no formato brasileiro ao sair do campo
        $(VALORES.map((c) => "#" + c).join(",")).on("blur", function () {
            const v = lerValor($(this).val());
            if (v !== null && Number.isFinite(v)) $(this).val(formatarValor(v));
        });
        // Esforço: "12" vira "12:00" e "1230" vira "12:30"
        $("#esforco_estimado, #esforco_real").on("blur", function () {
            const t = String($(this).val() ?? "").trim();
            if (/^\d{1,3}$/.test(t)) $(this).val(`${t.padStart(2, "0")}:00`);
            else if (/^\d{4}$/.test(t)) $(this).val(`${t.slice(0, 2)}:${t.slice(2)}`);
        });

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input:not(.campo-busca)", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-cadastro").on("input change", "input, select, textarea", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#descricao").trigger("focus");
    });
}
