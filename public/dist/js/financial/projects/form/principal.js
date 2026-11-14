import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaCliente, textoCliente } from "../../../helpers/buscas/cliente.js";
import { configBuscaColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { escapar } from "../utils/listagem.js";
import { iniciarCampoProjuris, preencherProjuris, valorProjuris, problemaProjuris } from "../../../helpers/projuris_campo.js";

/*
 * Cadastro de Projetos (obras): um módulo para criar, editar e visualizar (iniciarFormulario(modo)).
 * Cliente, responsável e centro de custo usam a busca padrão; o texto do campo tem o mesmo formato ao
 * escolher e ao carregar o projeto salvo ("código - nome").
 */

let alterado = false;
let exigirResponsavel = false;

const DATAS = ["data_inicio_estimado", "data_fim_estimado", "data_inicio_real", "data_fim_real", "data_visita_tecnica", "data_survey", "data_projeto"];
const ROTULOS = {
    descricao: "Descrição", responsavel_id: "Responsável",
    data_inicio_estimado: "Início estimado", data_fim_estimado: "Fim estimado", data_inicio_real: "Início real", data_fim_real: "Fim real",
};

const urlBase = () => window.base_url || "";
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const textoVinculo = (codigo, nome) => (Number(codigo) > 0 ? `${codigo} - ${textoValido(nome) || "(não encontrado)"}` : "");

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || "");
    $("#" + campo + "_texto").val(valor ? texto : "").removeClass("is-invalid");
    alterado = true;
}

// Opções comuns da busca: gravar no campo e oferecer "Remover seleção"
function campo(nome, formatar) {
    return {
        aoSelecionar: (r) => definir(nome, r.codigo, formatar(r)),
        aoLimpar: () => definir(nome, "", ""),
        temValor: () => !!$("#" + nome).val(),
    };
}

const BUSCAS = {
    // Buscas compartilhadas do SAX Web (helpers/buscas/)
    cliente_id: () => abrirBusca({ ...configBuscaCliente({ titulo: "Cliente do projeto" }), ...campo("cliente_id", textoCliente) }),
    responsavel_id: () => abrirBusca({ ...configBuscaColaborador({ titulo: "Responsável pelo projeto" }), ...campo("responsavel_id", textoColaborador) }),
    centro_custo_id: () => abrirBusca({
        titulo: "Centro de custo do projeto",
        endpoint: "/centro_custo/",
        params: { ativo: "S" },
        placeholder: "Descrição ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: Number(r.qtd_lancamentos) ? `${Number(r.qtd_lancamentos).toLocaleString("pt-BR")} lançamento(s)` : "" }),
        ...campo("centro_custo_id", (r) => `${r.codigo} - ${r.nome}`),
    }),
};

function coletar() {
    const dados = {
        // Gravado como foi digitado (maiúsculas e minúsculas)
        descricao: String($("#descricao").val() ?? "").trim(),
        cliente_id: $("#cliente_id").val() || 0,
        responsavel_id: $("#responsavel_id").val() || 0,
        centro_custo_id: $("#centro_custo_id").val() || 0,
        observacao: String($("#observacao").val() ?? ""),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
    DATAS.forEach((c) => (dados[c] = $("#" + c).val() || ""));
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
    if (problemaProjuris()) pendentes.push({ campo: "#projuris_id", texto: problemaProjuris() });
    if (exigirResponsavel && !Number(d.responsavel_id)) pendentes.push({ campo: "#responsavel_id_texto", texto: "Informe o responsável pelo projeto" });
    [["data_inicio_estimado", "data_fim_estimado"], ["data_inicio_real", "data_fim_real"]].forEach(([ini, fim]) => {
        if (d[ini] && d[fim] && d[fim] < d[ini]) pendentes.push({ campo: "#" + fim, texto: `${ROTULOS[fim]} não pode ser antes do ${ROTULOS[ini].toLowerCase()}` });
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

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/projeto/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/projeto/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // Erro da API (403, 422 com a lista): os dados continuam na tela
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar o projeto");
        return;
    }
    alterado = false;
    const id = resultado.dados.id_projeto;
    toastr["success"](modo === "edit" ? "Projeto atualizado." : `Projeto ${id} cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/financial/projects/view/" + id), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/projeto/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.ok ? { status: 404, mensagem: "Projeto não encontrado." } : resultado, "Projeto não disponível");
        location.href = urlBase() + "/financial/projects";
        return false;
    }
    const r = resultado.dados;
    $("#descricao").val(r.descricao ?? "");
    $("#ativo").prop("checked", r.ativo !== "N");
    const vinculos = { cliente_id: [r.lig_id_cliente, r.nome_cliente], responsavel_id: [r.lig_id_responsavel, r.nome_responsavel], centro_custo_id: [r.id_centrocusto, r.nome_centro_custo] };
    Object.entries(vinculos).forEach(([c, [codigo, nome]]) => {
        $("#" + c).val(Number(codigo) > 0 ? codigo : "");
        $("#" + c + "_texto").val(textoVinculo(codigo, nome));
    });
    // Datas "0000-00-00" do desktop ficam em branco
    DATAS.forEach((c) => $("#" + c).val(r[c] && String(r[c]) > "1900" ? String(r[c]).slice(0, 10) : ""));
    $("#observacao").val(r.observacao ?? "");
    preencherProjuris(r.projuris_id);
    if (String(r.observacao || "").trim()) {
        $("#secao_observacao").addClass("show");
        $('[href="#secao_observacao"]').attr("aria-expanded", "true");
    }
    const usos = Array.isArray(r.usos) ? r.usos : [];
    $("#uso").text(usos.length ? usos.join(", ") : "Não está em uso");
    return true;
}

// Atividades do projeto (seção recolhível): as mais recentes, com o andamento e o link para cada uma
const ANDAMENTOS = { N: ["secondary", "Não iniciada"], A: ["info", "Em andamento"], C: ["success", "Concluída"] };
async function carregarAtividades() {
    const r = await api_requisicao("GET", "/projeto_atividade/?" + new URLSearchParams({ id_projeto: $("#id").val(), limit: 20, ordem: JSON.stringify([{ campo: "data_inicio_estimado", ordem: "asc" }]) }));
    const lista = r.ok && r.dados && Array.isArray(r.dados.data) ? r.dados.data : null;
    if (!lista) { $("#lista_atividades").html('<li class="text-muted">Não foi possível carregar as atividades.</li>'); return; }
    const total = Number(r.dados.total) || 0;
    $("#atividades_resumo").text(`· ${total} ${total === 1 ? "atividade" : "atividades"}`);
    if (!lista.length) { $("#lista_atividades").html('<li class="text-muted">Nenhuma atividade cadastrada para este projeto.</li>'); return; }
    const data = (v) => (v && String(v) > "1900" ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
    $("#lista_atividades").html(lista.map((a) => {
        const [cor, texto] = ANDAMENTOS[a.andamento] || ANDAMENTOS.N;
        const prazo = [data(a.data_inicio_estimado), data(a.data_fim_estimado)].filter(Boolean).join(" a ");
        return `<li class="py-1 border-bottom">
            <a class="mr-2" href="${urlBase()}/financial/project_activities/view/${a.id_atividade}">${escapar(a.descricao)}</a>
            <span class="badge badge-${cor} mr-2">${texto}</span>
            ${prazo ? `<small class="text-muted">${prazo}</small>` : ""}
        </li>`;
    }).join("") + (total > lista.length ? `<li class="text-muted small pt-1">e mais ${total - lista.length}...</li>` : ""));
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "projeto", registroId: $("#id").val() });
            carregarAtividades();
        }
        iniciarCampoProjuris({ lista: "unidades", nivel: 2, modo });
        if (modo === "view") return;

        // Parâmetro do sistema: responsável obrigatório (a API confere de novo)
        const regras = await api_requisicao("GET", "/projeto/regras");
        exigirResponsavel = !!(regras.ok && regras.dados && regras.dados.exigir_responsavel);
        $("#responsavel_id_rotulo").toggleClass("obrigatorio", exigirResponsavel);

        $("#form-cadastro").on("click", ".btn-buscar, .campo-busca", function () {
            const nome = $(this).data("campo");
            if (BUSCAS[nome]) BUSCAS[nome]();
        });
        $("#form-cadastro").on("click", ".btn-limpar", function () {
            definir($(this).data("campo"), "", "");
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
