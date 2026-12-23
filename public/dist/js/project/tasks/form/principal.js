import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { dataBr, base } from "../../../helpers/acoes_registro.js";
import { configBuscaProjeto, textoProjeto, configBuscaAtividade, textoAtividade } from "../../../helpers/buscas/financeiro.js";
import { configBuscaColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { iniciarLinhaTempo } from "./linha_tempo.js";
import { iniciarHorasTarefa } from "./horas.js";
import {
    escapar, textoValido, horas, seloSituacao, seloPrioridade, selosAlerta, barraPercentual, itensMenuTarefa, ligarMenuTarefa, TIPOS_DEPENDENCIA, gravarComEncerramento, donoDe, caminhoDeVolta,
} from "../utils/comum.js";

/*
 * Tarefa de projeto: um módulo para criar, editar e visualizar (iniciarFormulario(modo)). Projeto, atividade,
 * tarefa-mãe, responsável, auxiliares, interessados e predecessoras usam a busca padrão; o texto do campo tem o mesmo
 * formato ao escolher e ao carregar ("código - nome"). A versão lida vai junto na gravação (409 se outra pessoa
 * gravou antes). A API confere tudo de novo (422 com a lista).
 * Tarefa da oportunidade ou do lead do CRM (create?oportunidade=N ou create?lead=N) ou de um título do Financeiro
 * (create?recebimento=N ou create?pagamento=N, com o título e a descrição sugeridos), ou subtarefa de uma tarefa dela): o dono aparece no lugar do
 * projeto, travado, e os blocos só de projeto (.so-projeto: tipo, projeto, atividade, portal, dependências e horas)
 * somem; ao salvar volta para o registro dono quando veio de lá (data-voltar).
 */

let alterado = false;
let tarefa = null; // tarefa carregada (edit/view)
let auxiliares = []; // [{ codigo, nome, horas_alocadas, ativo }]
let interessados = []; // [{ codigo, nome, ativo }]
let predecessoras = []; // [{ codigo, titulo, situacao, tipo, defasagem_dias }]
let modoAtual = "create";
let crm = null; // dono que não é projeto: { tipo, id, rotulo, link } (oportunidade, lead, recebimento ou pagamento)

const DATAS = ["inicio_previsto", "fim_previsto", "inicio_real", "fim_real"];
const ROTULOS = { inicio_previsto: "Início previsto", fim_previsto: "Fim previsto", inicio_real: "Início real", fim_real: "Fim real" };
const leitura = () => modoAtual === "view";
const urlTarefa = (id, acao = "view") => `${base()}/project/tasks/${acao}/${encodeURIComponent(id)}`;
const vinculo = (codigo, nome) => (Number(codigo) > 0 ? `${codigo} - ${textoValido(nome) || "(não encontrado)"}` : "");
const hojeIso = () => new Date().toLocaleDateString("sv-SE");

/** "1.234,5" ou "1234.5" -> número; vazio -> null; inválido -> NaN. */
function lerNumero(texto) {
    const t = String(texto ?? "").trim();
    if (!t) return null;
    return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
}
const formatarNumero = (n) => (n === null || n === undefined || n === "" ? "" : Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 2 }));

function marcarAlterado() {
    alterado = true;
}

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || "");
    $("#" + campo + "_texto").val(valor ? texto : "").removeClass("is-invalid");
    marcarAlterado();
}

const campoBusca = (nome, codigoDe, formatar, depois = () => {}) => ({
    aoSelecionar: (r) => { definir(nome, codigoDe(r), formatar(r)); depois(); },
    aoLimpar: () => { definir(nome, "", ""); depois(); },
    temValor: () => !!$("#" + nome).val(),
});

/** Busca de tarefas do projeto escolhido (tarefa-mãe e predecessoras). */
function configBuscaTarefa({ titulo, projeto, excluir = [], soTarefas = false }) {
    return {
        titulo,
        endpoint: "/projeto_tarefa/",
        params: () => ({ projeto_id: projeto }),
        placeholder: "Título ou código (12* = código exato)",
        ordem: { campo: "estrutura", ordem: "asc" },
        item: (r) => {
            const fora = excluir.map(String).includes(String(r.id)) || (soTarefas && r.tipo === "M");
            return {
                codigo: r.id,
                titulo: `${"↳ ".repeat(Math.max(0, Number(r.nivel) - 1))}${r.tipo === "M" ? "◆ " : ""}${r.titulo}`,
                subtitulo: [textoValido(r.nome_responsavel), r.fim_previsto ? `prazo ${dataBr(r.fim_previsto)}` : ""].filter(Boolean).join(" · "),
                selo: fora ? { texto: "não disponível", cor: "secondary" } : null,
            };
        },
    };
}

/* ---------------------------------------------------------------- pessoas e dependências (listas) */

function desenharAuxiliares() {
    const $l = $("#lista_auxiliares");
    if (!auxiliares.length) {
        $l.html('<div class="text-muted small">Nenhum auxiliar.</div>');
        return;
    }
    $l.html(`<div class="table-responsive"><table class="table table-sm mb-0"><tbody>${auxiliares.map((p, i) => `
        <tr>
            <td class="align-middle">${escapar(`${p.codigo} - ${textoValido(p.nome) || "(não encontrado)"}`)}${p.ativo === "N" ? ' <span class="badge badge-secondary">inativo</span>' : ""}</td>
            <td style="width:9rem">${leitura()
                ? `<span class="grid-numero">${horas(p.horas_alocadas) || "—"}</span>`
                : `<input type="text" class="form-control form-control-sm text-right horas-auxiliar" data-indice="${i}" inputmode="decimal" placeholder="Horas" aria-label="Horas alocadas de ${escapar(p.nome)}" value="${escapar(formatarNumero(p.horas_alocadas))}">`}</td>
            ${leitura() ? "" : `<td style="width:2.5rem"><button type="button" class="btn btn-sm btn-light border remover-pessoa" data-lista="auxiliares" data-indice="${i}" title="Tirar" aria-label="Tirar ${escapar(p.nome)}"><i class="fas fa-times"></i></button></td>`}
        </tr>`).join("")}</tbody></table></div>`);
}

function desenharInteressados() {
    const $l = $("#lista_interessados");
    if (!interessados.length) {
        $l.html('<div class="text-muted small">Nenhum interessado.</div>');
        return;
    }
    $l.html(interessados.map((p, i) => `<span class="badge badge-light border p-2 mr-1 mb-1" style="font-size:.85rem;font-weight:500">
        ${escapar(`${p.codigo} - ${textoValido(p.nome) || "(não encontrado)"}`)}${p.ativo === "N" ? " (inativo)" : ""}
        ${leitura() ? "" : `<button type="button" class="btn btn-link btn-sm p-0 ml-1 remover-pessoa" data-lista="interessados" data-indice="${i}" title="Tirar" aria-label="Tirar ${escapar(p.nome)}"><i class="fas fa-times"></i></button>`}
    </span>`).join(""));
}

function desenharPredecessoras() {
    const $l = $("#lista_predecessoras");
    if (!predecessoras.length) {
        $l.html('<div class="text-muted small">Nenhuma predecessora: a tarefa pode começar a qualquer momento.</div>');
        return;
    }
    const opcoes = (atual) => Object.entries(TIPOS_DEPENDENCIA).map(([c, t]) => `<option value="${c}"${c === atual ? " selected" : ""}>${escapar(t)}</option>`).join("");
    $l.html(`<div class="table-responsive"><table class="table table-sm mb-0"><tbody>${predecessoras.map((d, i) => `
        <tr>
            <td class="align-middle"><a href="${urlTarefa(d.codigo)}">${escapar(`${d.codigo} - ${d.titulo}`)}</a> ${seloSituacao(d.situacao)}</td>
            <td style="width:13rem">${leitura()
                ? escapar(TIPOS_DEPENDENCIA[d.tipo] || d.tipo)
                : `<select class="form-control form-control-sm tipo-dependencia" data-indice="${i}" aria-label="Tipo da dependência">${opcoes(d.tipo)}</select>`}</td>
            <td style="width:8rem">${leitura()
                ? (Number(d.defasagem_dias) ? `${d.defasagem_dias > 0 ? "+" : ""}${d.defasagem_dias} dia(s)` : "")
                : `<input type="number" class="form-control form-control-sm text-right defasagem-dependencia" data-indice="${i}" min="-365" max="365" step="1" aria-label="Defasagem em dias" title="Defasagem em dias" value="${Number(d.defasagem_dias) || 0}">`}</td>
            ${leitura() ? "" : `<td style="width:2.5rem"><button type="button" class="btn btn-sm btn-light border remover-predecessora" data-indice="${i}" title="Tirar" aria-label="Tirar a predecessora"><i class="fas fa-times"></i></button></td>`}
        </tr>`).join("")}</tbody></table></div>`);
}

function desenharSucessoras(lista) {
    if (!lista || !lista.length) return;
    $("#bloco_sucessoras").removeClass("d-none");
    $("#lista_sucessoras").html(lista.map((d) => `<div><a href="${urlTarefa(d.codigo)}">${escapar(`${d.codigo} - ${d.titulo}`)}</a> ${seloSituacao(d.situacao)}
        <span class="text-muted small">${escapar(TIPOS_DEPENDENCIA[d.tipo] || d.tipo)}</span></div>`).join(""));
}

function incluirPessoa(lista, titulo) {
    abrirBusca({
        ...configBuscaColaborador({ titulo }),
        aoSelecionar: (r) => {
            const codigo = Number(r.codigo);
            if (codigo === Number($("#responsavel_id").val())) {
                toastr["info"]("Este colaborador já é o responsável da tarefa.");
                return;
            }
            const outra = lista === "auxiliares" ? interessados : auxiliares;
            if ([...auxiliares, ...interessados].some((p) => Number(p.codigo) === codigo)) {
                toastr["info"](outra.some((p) => Number(p.codigo) === codigo) ? `Já está como ${lista === "auxiliares" ? "interessado" : "auxiliar"}.` : "Já está na lista.");
                return;
            }
            const pessoa = { codigo, nome: textoColaborador(r).replace(/^\d+ - /, ""), ativo: r.ativo || "S" };
            if (lista === "auxiliares") auxiliares.push({ ...pessoa, horas_alocadas: null });
            else interessados.push(pessoa);
            marcarAlterado();
            desenharAuxiliares();
            desenharInteressados();
        },
    });
}

/* ---------------------------------------------------------------- dono (CRM ou título do Financeiro) */

const voltarPara = () => caminhoDeVolta($("#form-cadastro").data("voltar"));

/** Tarefa do CRM ou de título: mostra o dono no lugar do projeto e esconde o que é só de projeto. */
function aplicarCrm(dono) {
    crm = dono && dono.tipo ? dono : null;
    $(".so-projeto").toggleClass("d-none", !!crm);
    $("#grupo_horas_previstas").toggleClass("d-none", !!crm || $("#tipo").val() === "M");
    $("#grupo_oportunidade").toggleClass("d-none", !crm);
    if (!crm) return;
    const nomes = donoDe(crm.tipo);
    $("#grupo_oportunidade label").text(nomes.nome);
    $("#oportunidade_texto").val(crm.rotulo || `${nomes.nome} nº ${crm.id}`);
    $("#ajuda_oportunidade").text(["R", "G"].includes(crm.tipo)
        ? `Tarefa ${nomes.daDo}: criar, alterar e excluir pedem a permissão Adicionar Tarefa (${crm.tipo === "R" ? "102.28" : "115.19"}); o responsável pode mudar a situação e concluir sem ela.`
        : "Tarefa do CRM: quem pode alterar a oportunidade ou o lead cria e altera as tarefas dele. Sem atividade, predecessoras, horas e portal do cliente (só nas tarefas de projeto).");
    $("#link_oportunidade").attr({ title: nomes.abrir, "aria-label": nomes.abrir }).attr("href", crm.link ? `${base()}/${crm.link}` : "#").toggleClass("d-none", !crm.link);
    $("#tipo").val("T");
    // Permissões do dono (conferidas pela API em pode_alterar), não as da 1045
    const editar = $("#btnEditar");
    if (tarefa && tarefa.pode_alterar) editar.removeAttr("data-sem-permissao").attr("href", urlTarefa(tarefa.id, "edit"));
    else if (tarefa) {
        editar.attr({
            href: "#",
            "data-sem-permissao": `Para alterar as tarefas ${nomes.daDo}, solicite a um supervisor a liberação de ${nomes.liberar}.`,
        });
    }
    if (tarefa) {
        const sub = $("#btnNovaSubtarefa");
        if (tarefa.pode_alterar) sub.removeAttr("data-sem-permissao").attr("href", `${base()}/project/tasks/create?pai=${encodeURIComponent(tarefa.id)}${voltarPara() ? `&voltar=${encodeURIComponent(voltarPara())}` : ""}`);
        else sub.addClass("d-none");
    }
}

const donoDaTarefa = (t) => (t && t.crm_tipo ? { tipo: t.crm_tipo, id: Number(t.crm_id), rotulo: t.crm_rotulo, link: t.crm_link } : null);

/* ---------------------------------------------------------------- tipo, mãe e campos calculados */

/** Marco: um dia só, sem horas nem %. Tarefa com subtarefas: previsto, horas e % calculados. */
function ajustarCampos() {
    const marco = $("#tipo").val() === "M";
    const mae = tarefa && Number(tarefa.qtd_subtarefas) > 0;
    $("#grupo_inicio_previsto, #grupo_percentual").toggleClass("d-none", marco);
    $("#grupo_horas_previstas").toggleClass("d-none", marco || !!crm);
    $("#grupo_fim_previsto label").text(marco ? "Data do marco" : ROTULOS.fim_previsto).toggleClass("obrigatorio", marco);
    $("#aviso_mae").toggleClass("d-none", !mae);
    if (!leitura()) {
        $("#inicio_previsto, #fim_previsto, #horas_previstas, #percentual").prop("disabled", !!mae);
        $("#tipo").prop("disabled", !!mae);
        $("#tipo").val($("#tipo").val()); // os botões segmentados acompanham o "desabilitado"
    }
    // Projeto e atividade vêm da tarefa-mãe
    const temMae = !!$("#pai_id").val();
    $("#grupo_projeto_id .btn-buscar, #grupo_projeto_id .btn-limpar, #grupo_atividade_id .btn-buscar, #grupo_atividade_id .btn-limpar").prop("disabled", temMae || leitura());
}

/** Ao escolher a tarefa-mãe: projeto e atividade dela. */
async function aplicarMae(id) {
    if (!id) {
        ajustarCampos();
        return;
    }
    const r = await api_requisicao("GET", "/projeto_tarefa/" + encodeURIComponent(id));
    if (!r.ok) {
        avisarErroApi(r, "Tarefa-mãe não disponível");
        definir("pai_id", "", "");
        ajustarCampos();
        return;
    }
    const m = r.dados;
    aplicarCrm(donoDaTarefa(m));
    $("#projeto_id").val(m.projeto_id || "");
    $("#projeto_id_texto").val(vinculo(m.projeto_id, m.nome_projeto));
    $("#atividade_id").val(m.atividade_id || "");
    $("#atividade_id_texto").val(m.atividade_id ? vinculo(m.atividade_id, m.nome_atividade) : "");
    ajustarCampos();
}

const BUSCAS = {
    projeto_id: () => abrirBusca({
        ...configBuscaProjeto({ titulo: "Projeto da tarefa" }),
        ...campoBusca("projeto_id", (r) => r.id_projeto, textoProjeto, () => {
            // Atividade e predecessoras são do projeto
            definir("atividade_id", "", "");
            if (predecessoras.length) {
                predecessoras = [];
                desenharPredecessoras();
                toastr["info"]("As predecessoras foram retiradas: elas eram de outro projeto.");
            }
        }),
    }),
    atividade_id: () => {
        const projeto = Number($("#projeto_id").val());
        if (!projeto) {
            toastr["info"]("Escolha primeiro o projeto.");
            return;
        }
        abrirBusca({ ...configBuscaAtividade(projeto), ...campoBusca("atividade_id", (r) => r.id_atividade, textoAtividade) });
    },
    pai_id: () => {
        const projeto = Number($("#projeto_id").val());
        if (crm) return buscarMaeCrm();
        if (!projeto) {
            toastr["info"]("Escolha primeiro o projeto: a tarefa-mãe é uma tarefa dele.");
            return;
        }
        const proprio = tarefa ? [tarefa.id] : [];
        abrirBusca({
            ...configBuscaTarefa({ titulo: "Tarefa-mãe", projeto, excluir: proprio, soTarefas: true }),
            aoSelecionar: (r) => {
                if (r.tipo === "M") return toastr["warning"]("Um marco não pode ter subtarefas.");
                if (proprio.map(String).includes(String(r.id))) return toastr["warning"]("A tarefa não pode ser mãe dela mesma.");
                if (Number(r.nivel) >= 3) return toastr["warning"]("Limite de 3 níveis: esta já é uma subtarefa de subtarefa.");
                definir("pai_id", r.id, `${r.id} - ${r.titulo}`);
                aplicarMae(r.id);
            },
            aoLimpar: () => { definir("pai_id", "", ""); ajustarCampos(); },
            temValor: () => !!$("#pai_id").val(),
        });
    },
    responsavel_id: () => abrirBusca({
        ...configBuscaColaborador({ titulo: "Responsável pela tarefa" }),
        ...campoBusca("responsavel_id", (r) => r.codigo, textoColaborador, () => {
            // O responsável não fica também como auxiliar ou interessado
            const codigo = Number($("#responsavel_id").val());
            auxiliares = auxiliares.filter((p) => Number(p.codigo) !== codigo);
            interessados = interessados.filter((p) => Number(p.codigo) !== codigo);
            desenharAuxiliares();
            desenharInteressados();
        }),
    }),
};

/** Tarefa-mãe de uma tarefa do CRM: uma tarefa do mesmo registro. */
function buscarMaeCrm() {
    const proprio = tarefa ? [tarefa.id] : [];
    abrirBusca({
        ...configBuscaTarefa({ titulo: "Tarefa-mãe", projeto: "", excluir: proprio, soTarefas: true }),
        params: () => ({ crm_tipo: crm.tipo, crm_id: crm.id }),
        aoSelecionar: (r) => {
            if (proprio.map(String).includes(String(r.id))) return toastr["warning"]("A tarefa não pode ser mãe dela mesma.");
            if (Number(r.nivel) >= 3) return toastr["warning"]("Limite de 3 níveis: esta já é uma subtarefa de subtarefa.");
            definir("pai_id", r.id, `${r.id} - ${r.titulo}`);
        },
        aoLimpar: () => { definir("pai_id", "", ""); ajustarCampos(); },
        temValor: () => !!$("#pai_id").val(),
    });
}

function incluirPredecessora() {
    const projeto = Number($("#projeto_id").val());
    if (!projeto) {
        toastr["info"]("Escolha primeiro o projeto: as predecessoras são tarefas dele.");
        return;
    }
    const excluir = [...(tarefa ? [tarefa.id] : []), ...predecessoras.map((d) => d.codigo)];
    abrirBusca({
        ...configBuscaTarefa({ titulo: "Predecessora", projeto, excluir }),
        aoSelecionar: (r) => {
            if (excluir.map(String).includes(String(r.id))) {
                toastr["info"](tarefa && String(r.id) === String(tarefa.id) ? "A tarefa não pode depender dela mesma." : "Já está na lista.");
                return;
            }
            predecessoras.push({ codigo: r.id, titulo: r.titulo, situacao: r.situacao, tipo: "TI", defasagem_dias: 0 });
            marcarAlterado();
            desenharPredecessoras();
        },
    });
}

/* ---------------------------------------------------------------- coletar, validar e salvar */

function coletar() {
    const dados = {
        titulo: String($("#titulo").val() ?? "").trim(),
        tipo: $("#tipo").val(),
        projeto_id: Number($("#projeto_id").val()) || 0,
        atividade_id: Number($("#atividade_id").val()) || 0,
        pai_id: Number($("#pai_id").val()) || 0,
        descricao: String($("#descricao").val() ?? ""),
        responsavel_id: Number($("#responsavel_id").val()) || 0,
        situacao: $("#situacao").val(),
        prioridade: Number($("#prioridade").val()) || 2,
        auxiliares: auxiliares.map((p) => ({ colaborador_id: p.codigo, horas_alocadas: p.horas_alocadas })),
        interessados: interessados.map((p) => ({ colaborador_id: p.codigo })),
        dependencias: predecessoras.map((d) => ({ predecessora_id: d.codigo, tipo: d.tipo, defasagem_dias: Number(d.defasagem_dias) || 0 })),
        visivel_cliente: $("#visivel_cliente").is(":checked") ? "S" : "N",
        pede_aprovacao: $("#pede_aprovacao").is(":checked") ? "S" : "N",
    };
    DATAS.forEach((c) => (dados[c] = $("#" + c).val() || ""));
    const horasPrevistas = lerNumero($("#horas_previstas").val());
    dados.horas_previstas = horasPrevistas === null ? "" : horasPrevistas;
    const percentual = lerNumero($("#percentual").val());
    dados.percentual = percentual === null ? 0 : percentual;
    // Tarefa com subtarefas: previsto, horas e % vêm delas (a API ignora)
    if (tarefa && Number(tarefa.qtd_subtarefas) > 0) ["inicio_previsto", "fim_previsto", "horas_previstas", "percentual"].forEach((c) => delete dados[c]);
    if (dados.tipo === "M") {
        dados.inicio_previsto = dados.fim_previsto;
        dados.horas_previstas = "";
    }
    if (crm) {
        // Tarefa do CRM: só o básico (a API recusa os campos de projeto); o dono vai só na inclusão
        ["tipo", "projeto_id", "atividade_id", "dependencias", "horas_previstas", "visivel_cliente", "pede_aprovacao"].forEach((c) => delete dados[c]);
        dados.auxiliares = auxiliares.map((p) => ({ colaborador_id: p.codigo }));
        if (!tarefa && !dados.pai_id) {
            dados.crm_tipo = crm.tipo;
            dados.crm_id = crm.id;
        }
    }
    if (tarefa) dados.versao = Number($("#versao").val()) || 0;
    return dados;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = [];
    if (!d.titulo) pendentes.push({ campo: "#titulo", texto: "Informe o título" });
    if (!crm && !d.projeto_id) pendentes.push({ campo: "#projeto_id_texto", texto: "Escolha o projeto da tarefa" });
    if (d.tipo === "M" && !d.fim_previsto) pendentes.push({ campo: "#fim_previsto", texto: "Informe a data do marco" });
    if (d.pede_aprovacao === "S" && d.visivel_cliente !== "S") pendentes.push({ campo: "#visivel_cliente", texto: 'Para pedir a aprovação do cliente, marque também "Visível ao cliente"' });
    if (d.tipo !== "M" && d.inicio_previsto && d.fim_previsto && d.fim_previsto < d.inicio_previsto) {
        pendentes.push({ campo: "#fim_previsto", texto: "O fim previsto não pode ser antes do início previsto" });
    }
    if (d.inicio_real && d.fim_real && d.fim_real < d.inicio_real) pendentes.push({ campo: "#fim_real", texto: "O fim real não pode ser antes do início real" });
    ["inicio_real", "fim_real"].forEach((c) => {
        if (d[c] && d[c] > hojeIso()) pendentes.push({ campo: "#" + c, texto: `${ROTULOS[c]}: não pode ser depois de hoje` });
    });
    if (d.horas_previstas !== undefined && d.horas_previstas !== "" && (!Number.isFinite(d.horas_previstas) || d.horas_previstas < 0)) {
        pendentes.push({ campo: "#horas_previstas", texto: "Horas previstas: valor inválido" });
    }
    if (d.percentual !== undefined && (!Number.isFinite(d.percentual) || d.percentual < 0 || d.percentual > 100)) {
        pendentes.push({ campo: "#percentual", texto: "Concluído: informe de 0 a 100%" });
    }
    auxiliares.forEach((p, i) => {
        if (p.horas_alocadas !== null && (!Number.isFinite(p.horas_alocadas) || p.horas_alocadas < 0)) {
            pendentes.push({ campo: `.horas-auxiliar[data-indice="${i}"]`, texto: `Horas alocadas de ${p.nome}: valor inválido` });
        }
    });
    predecessoras.forEach((p, i) => {
        if (!Number.isInteger(Number(p.defasagem_dias)) || Math.abs(Number(p.defasagem_dias)) > 365) {
            pendentes.push({ campo: `.defasagem-dependencia[data-indice="${i}"]`, texto: `Predecessora ${p.codigo}: defasagem de -365 a 365 dias` });
        }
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
    const editar = modoAtual === "edit";
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = await gravarComEncerramento((extras) => (editar
        ? api_requisicao("PUT", "/projeto_tarefa/" + encodeURIComponent($("#id").val()), { ...coletar(), ...extras })
        : api_requisicao("POST", "/projeto_tarefa/", { ...coletar(), ...extras })));
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (resultado.cancelado) return;

    // Erro da API (403, 409 de versão, 422 com a lista): os dados continuam na tela
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a tarefa");
        return;
    }
    alterado = false;
    const id = resultado.dados.id;
    toastr["success"](editar ? "Tarefa atualizada." : `Tarefa ${id} cadastrada.`, "Sucesso");
    // Veio do registro dono (oportunidade, lead ou título): volta para ele; senão, abre a tarefa
    setTimeout(() => (location.href = voltarPara() ? `${base()}/${voltarPara()}` : urlTarefa(id)), 600);
}

/* ---------------------------------------------------------------- carregar */

function preencher(t) {
    $("#versao").val(t.versao);
    $("#titulo").val(t.titulo ?? "");
    $("#tipo").val(t.tipo === "M" ? "M" : "T");
    $("#projeto_id").val(t.projeto_id || "");
    $("#projeto_id_texto").val(vinculo(t.projeto_id, t.nome_projeto) + (t.projeto_ativo === "N" ? " (inativo)" : ""));
    $("#atividade_id").val(t.atividade_id || "");
    $("#atividade_id_texto").val(vinculo(t.atividade_id, t.nome_atividade));
    $("#pai_id").val(t.pai_id || "");
    $("#pai_id_texto").val(vinculo(t.pai_id, t.titulo_pai));
    $("#descricao").val(t.descricao ?? "");
    $("#responsavel_id").val(t.responsavel_id || "");
    $("#responsavel_id_texto").val(vinculo(t.responsavel_id, t.nome_responsavel));
    $("#situacao").val(t.situacao);
    $("#prioridade").val(String(t.prioridade || 2));
    DATAS.forEach((c) => $("#" + c).val(t[c] ? String(t[c]).slice(0, 10) : ""));
    $("#horas_previstas").val(formatarNumero(t.horas_previstas));
    $("#percentual").val(formatarNumero(t.percentual));
    $("#visivel_cliente").prop("checked", t.visivel_cliente === "S");
    $("#pede_aprovacao").prop("checked", t.pede_aprovacao === "S");
    auxiliares = (t.auxiliares || []).map((p) => ({ ...p, codigo: Number(p.codigo) }));
    interessados = (t.interessados || []).map((p) => ({ ...p, codigo: Number(p.codigo) }));
    predecessoras = (t.predecessoras || []).map((d) => ({ ...d, codigo: Number(d.codigo) }));
    desenharAuxiliares();
    desenharInteressados();
    desenharPredecessoras();
    desenharSucessoras(t.sucessoras);
    desenharSubtarefas(t);

    const marco = t.tipo === "M" ? '<span class="badge badge-primary"><i class="fas fa-flag mr-1"></i>Marco</span> ' : "";
    $("#selos_tarefa").html(`${marco}${seloSituacao(t.situacao)} ${seloPrioridade(t.prioridade)} ${selosAlerta(t)}
        ${t.tipo === "M" ? "" : `<span class="d-inline-block align-middle ml-1" style="width:9rem">${barraPercentual(t.percentual)}</span>`}`);
    desenharAprovacao(t);
}

/** Portal do cliente: situação da aprovação (sem o script do portal na base, o pedido de aprovação não aparece). */
const APROVACAO = {
    P: '<i class="fas fa-hourglass-half text-warning mr-1"></i>Aguardando o cliente',
    A: '<i class="fas fa-check-circle text-success mr-1"></i>Aprovada pelo cliente',
    J: '<i class="fas fa-undo text-danger mr-1"></i>Ajuste pedido pelo cliente',
    N: '<i class="fas fa-info-circle text-muted mr-1"></i>Ainda não enviada: o cliente responde quando a tarefa estiver "Em revisão"',
};
function desenharAprovacao(t) {
    $("#grupo_pede_aprovacao").toggleClass("d-none", t.portal_disponivel === false);
    const quem = t.aprovacao_pessoa ? ` por ${escapar(t.aprovacao_pessoa)}` : "";
    const quando = t.aprovacao_em ? ` em ${dataBr(t.aprovacao_em)}` : "";
    $("#situacao_aprovacao").html(APROVACAO[t.aprovacao] ? `${APROVACAO[t.aprovacao]}${["A", "J"].includes(t.aprovacao) ? quem + quando : ""}` : "");
    const selo = { P: '<span class="badge badge-warning">aguardando o cliente</span>', A: '<span class="badge badge-success">aprovada pelo cliente</span>', J: '<span class="badge badge-danger">ajuste pedido pelo cliente</span>' }[t.aprovacao];
    if (selo) $("#selos_tarefa").append(` ${selo}`);
    if (t.visivel_cliente === "S") $("#selos_tarefa").append(' <span class="badge badge-info"><i class="fas fa-eye mr-1"></i>visível ao cliente</span>');
}

function desenharSubtarefas(t) {
    const lista = t.subtarefas || [];
    const abertas = lista.filter((s) => !["C", "X"].includes(s.situacao)).length;
    $("#resumo_subtarefas").text(lista.length ? `· ${lista.length - abertas} de ${lista.length} concluídas ou canceladas` : "· nenhuma");
    if (t.tipo === "M" || Number(t.nivel) >= 3) $("#btnNovaSubtarefa").addClass("d-none");
    if (!lista.length) {
        $("#lista_subtarefas").html('<div class="text-muted small">Nenhuma subtarefa.</div>');
        return;
    }
    if (abertas) {
        $("#secao_subtarefas").addClass("show");
        $('[href="#secao_subtarefas"]').attr("aria-expanded", "true");
    }
    $("#lista_subtarefas").html(`<div class="table-responsive"><table class="table table-sm mb-0"><tbody>${lista.map((s) => `
        <tr>
            <td><a href="${urlTarefa(s.codigo)}">${s.tipo === "M" ? "◆ " : ""}${escapar(s.titulo)}</a>${Number(s.qtd_subtarefas) ? ` <span class="text-muted small">(${s.qtd_subtarefas} subtarefas)</span>` : ""}
                <div class="grid-subtitulo">${escapar(textoValido(s.nome_responsavel) || "Sem responsável")}${s.fim_previsto ? ` · prazo ${dataBr(s.fim_previsto)}` : ""}${s.atrasada === "S" ? ' <span class="badge badge-danger">atrasada</span>' : ""}</div></td>
            <td class="text-right align-middle" style="width:10rem">${seloSituacao(s.situacao)}</td>
            <td class="align-middle d-none d-md-table-cell" style="width:9rem">${s.tipo === "M" ? "" : barraPercentual(s.percentual)}</td>
        </tr>`).join("")}</tbody></table></div>`);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/projeto_tarefa/" + encodeURIComponent($("#id").val()));
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.ok ? { status: 404, mensagem: "Tarefa não encontrada." } : resultado, "Tarefa não disponível");
        location.href = `${base()}/project/tasks`;
        return false;
    }
    tarefa = resultado.dados;
    // Alterar: só quem tem direito na tarefa (responsável, auxiliar, quem criou, responsável do projeto ou 1045.06)
    if (modoAtual === "edit" && !tarefa.pode_alterar) {
        await Swal.fire({
            icon: "info",
            title: "Somente consulta",
            text: tarefa.crm_tipo
                ? `Para alterar as tarefas ${donoDe(tarefa.crm_tipo).daDo} ${donoDe(tarefa.crm_tipo).regra}. A tarefa será aberta para consulta.`
                : "Você só altera tarefas em que é o responsável, auxiliar ou quem criou, ou dos projetos de que é o responsável. A tarefa será aberta para consulta.",
        });
        location.href = urlTarefa(tarefa.id);
        return false;
    }
    preencher(tarefa);
    aplicarCrm(donoDaTarefa(tarefa));
    return true;
}

/** Nova tarefa a partir de um atalho: subtarefa (?pai=ID) ou tarefa num projeto (?projeto=ID). */
async function valoresIniciais() {
    const pai = Number($("#form-cadastro").data("pai")) || 0;
    const projeto = Number($("#form-cadastro").data("projeto")) || 0;
    const [tipo, codigo] = [["O", "oportunidade"], ["L", "lead"], ["R", "recebimento"], ["G", "pagamento"]]
        .map(([t, campo]) => [t, Number($("#form-cadastro").data(campo)) || 0]).find(([, c]) => c) || [];
    if (codigo && !pai) {
        // Nova tarefa do registro dono: ele vem travado (resumo das tarefas do registro, com a permissão de consulta dele)
        const { nome } = donoDe(tipo);
        const r = await api_requisicao("GET", `/projeto_tarefa/crm/${tipo}/${encodeURIComponent(codigo)}/resumo`);
        if (!r.ok || !r.dados || !r.dados.registro) {
            await avisarErroApi(r.ok ? { status: 404, mensagem: `${nome} não encontrad${tipo === "O" ? "a" : "o"}.` } : r, `${nome} não disponível`);
            location.href = voltarPara() ? `${base()}/${voltarPara()}` : `${base()}/project/my_tasks`;
            return;
        }
        const registro = r.dados.registro;
        aplicarCrm(registro);
        // Título do Financeiro: título e descrição sugeridos ("Recebimento <documento>" e o histórico do lançamento)
        if (registro.padrao) {
            $("#titulo").val(registro.padrao.titulo || "");
            $("#descricao").val(registro.padrao.descricao || "");
        }
    } else if (pai) {
        const r = await api_requisicao("GET", "/projeto_tarefa/" + pai);
        if (r.ok && r.dados) {
            $("#pai_id").val(r.dados.id);
            $("#pai_id_texto").val(vinculo(r.dados.id, r.dados.titulo));
            await aplicarMae(r.dados.id);
        }
    } else if (projeto) {
        const p = await api_get("/projeto/" + projeto).catch(() => null);
        if (p && p.id_projeto) {
            $("#projeto_id").val(p.id_projeto);
            $("#projeto_id_texto").val(textoProjeto(p));
        }
    }
    desenharAuxiliares();
    desenharInteressados();
    desenharPredecessoras();
}

/** Visualização: "Mais ações" no cabeçalho (situação, subtarefa, ordem e atalhos do projeto). */
function acoesDaVisualizacao() {
    $("#acoes_tarefa").html(`<div class="dropdown">
        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" data-boundary="window" aria-expanded="false">
            <i class="fas fa-ellipsis-h mr-1"></i> Mais ações
        </button>
        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro">${itensMenuTarefa(tarefa)}</div>
    </div>`);
    ligarMenuTarefa({
        buscar: () => tarefa,
        aoMudar: () => location.reload(),
    });
}

export function iniciarFormulario(modo) {
    modoAtual = modo;
    $(async function () {
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "projeto_tarefa", registroId: $("#id").val() });
            iniciarLinhaTempo($("#id").val());
            if (!tarefa.crm_tipo) iniciarHorasTarefa(tarefa); // tarefa do CRM não tem horas
            if (modo === "view") acoesDaVisualizacao();
            // Voltar para a listagem de onde veio (Minhas tarefas ou Tarefas dos projetos); a tarefa do CRM não está
            // em Tarefas dos projetos
            if (/\/project\/my_tasks/.test(document.referrer) || (crm && !voltarPara())) $(".btn-voltar").attr("href", `${base()}/project/my_tasks`);
        } else {
            await valoresIniciais();
        }
        ajustarCampos();
        if (voltarPara()) $(".btn-voltar").attr("href", `${base()}/${voltarPara()}`);
        if (modo === "view") return;

        $("#form-cadastro").on("click", ".btn-buscar, .campo-busca", function () {
            const nome = $(this).data("campo");
            if ($(this).prop("disabled")) return;
            if (["projeto_id", "atividade_id"].includes(nome) && $("#pai_id").val()) {
                toastr["info"]("Projeto e atividade vêm da tarefa-mãe. Para mudar, tire a tarefa-mãe.");
                return;
            }
            if (BUSCAS[nome]) BUSCAS[nome]();
        });
        $("#form-cadastro").on("click", ".btn-limpar", function () {
            const nome = $(this).data("campo");
            definir(nome, "", "");
            if (nome === "pai_id") ajustarCampos();
            if (nome === "projeto_id") definir("atividade_id", "", "");
        });
        $("#tipo").on("change", ajustarCampos);
        $("#btnIncluirAuxiliar").on("click", () => incluirPessoa("auxiliares", "Auxiliar da tarefa"));
        $("#btnIncluirInteressado").on("click", () => incluirPessoa("interessados", "Interessado na tarefa"));
        $("#btnIncluirPredecessora").on("click", incluirPredecessora);
        $("#form-cadastro").on("click", ".remover-pessoa", function () {
            const lista = $(this).data("lista") === "auxiliares" ? auxiliares : interessados;
            lista.splice(Number($(this).data("indice")), 1);
            marcarAlterado();
            desenharAuxiliares();
            desenharInteressados();
        });
        $("#form-cadastro").on("change", ".horas-auxiliar", function () {
            const v = lerNumero($(this).val());
            auxiliares[Number($(this).data("indice"))].horas_alocadas = v;
            if (v !== null && Number.isFinite(v)) $(this).val(formatarNumero(v));
        });
        $("#form-cadastro").on("click", ".remover-predecessora", function () {
            predecessoras.splice(Number($(this).data("indice")), 1);
            marcarAlterado();
            desenharPredecessoras();
        });
        $("#form-cadastro").on("change", ".tipo-dependencia", function () {
            predecessoras[Number($(this).data("indice"))].tipo = $(this).val();
        });
        $("#form-cadastro").on("change", ".defasagem-dependencia", function () {
            predecessoras[Number($(this).data("indice"))].defasagem_dias = Number($(this).val()) || 0;
        });
        $("#horas_previstas, #percentual").on("blur", function () {
            const v = lerNumero($(this).val());
            if (v !== null && Number.isFinite(v)) $(this).val(formatarNumero(v));
        });
        // Concluída: fim real hoje e 100% (a API faz o mesmo); em andamento: início real hoje
        $("#situacao").on("change", function () {
            const s = $(this).val();
            if (s === "E" && !$("#inicio_real").val()) $("#inicio_real").val(hojeIso());
            if (s === "C") {
                if (!$("#fim_real").val()) $("#fim_real").val(hojeIso());
                if (!$("#inicio_real").val()) $("#inicio_real").val($("#fim_real").val());
                if (!$("#percentual").prop("disabled")) $("#percentual").val("100");
            }
        });

        $("#btn_salvar").on("click", salvar);
        $("#form-cadastro").on("keydown", "input:not(.campo-busca)", (e) => {
            if ($(e.target).closest(".linha-tempo").length) return; // caixa de comentário tem o próprio envio
            if (e.key === "Enter") {
                e.preventDefault();
                salvar();
            }
        });
        $("#form-cadastro").on("input change", "input, select, textarea", function () {
            if (!$(this).closest(".linha-tempo").length) marcarAlterado();
        });
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#titulo").trigger("focus");
    });
}
