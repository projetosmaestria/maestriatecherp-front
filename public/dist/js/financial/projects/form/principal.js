import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaCliente, textoCliente, nomeCliente, documento } from "../../../helpers/buscas/cliente.js";
import { configBuscaColaborador, textoColaborador, nomeColaborador } from "../../../helpers/buscas/colaborador.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaGrupoProduto, textoGrupo } from "../../../helpers/buscas/grupo.js";
import { configBuscaLocalidade } from "../../../helpers/buscas/localidade.js";
import { escapar, rotaTela } from "../utils/listagem.js";
import { iniciarCampoProjuris, preencherProjuris, valorProjuris, problemaProjuris } from "../../../helpers/projuris_campo.js";

/*
 * Cadastro de projetos: um módulo para criar, editar e visualizar (iniciarFormulario(modo)).
 * Decisões em ../api/docs/projetos/decisoes.md. Status obrigatório (só os status de projeto); planejamento digitado
 * com o realizado calculado ao lado (só leitura); justificativa, premissas e restrições em texto simples (o RTF do
 * desktop é lido como texto e a tela avisa que a formatação se perde ao alterar); listas de interessados, clientes
 * vinculados e cidades sem repetir. Buscas compartilhadas de helpers/buscas/; o texto do campo tem o mesmo formato
 * ao escolher e ao carregar o projeto salvo ("código - nome").
 */

let alterado = false;
let exigirResponsavel = false;
let temStatus = true;
let modoAtual = "create";

const DATAS = ["data_inicio_estimado", "data_fim_estimado", "data_inicio_real", "data_fim_real", "data_visita_tecnica", "data_survey", "data_projeto", "data_aprovacao"];
const PLANEJAMENTO = ["esforco_estimado", "esforco_real", "custo_estimado", "custo_real", "receita_estimada", "receita_real"];
const TEXTOS = ["justificativa", "premissas", "restricoes", "observacao"];
const ROTULOS = {
    descricao: "Descrição", responsavel_id: "Responsável",
    data_inicio_estimado: "Início estimado", data_fim_estimado: "Fim estimado", data_inicio_real: "Início real", data_fim_real: "Fim real",
    esforco_estimado: "Esforço estimado", esforco_real: "Esforço real", custo_estimado: "Custo estimado", custo_real: "Custo real",
    receita_estimada: "Receita estimada", receita_real: "Receita real", qtde_clientes_estimado: "Clientes estimados", faturamento_estimado: "Faturamento estimado",
};

const urlBase = () => window.base_url || "";
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const textoVinculo = (codigo, nome) => (Number(codigo) > 0 ? `${codigo} - ${textoValido(nome) || "(não encontrado)"}` : "");
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const numeroCampo = (v) => (v === null || v === undefined || v === "" ? "" : String(v));

// ---------- Campos de busca simples ----------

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
    // Buscas compartilhadas do Maestria ERP (helpers/buscas/)
    cliente_id: () => abrirBusca({ ...configBuscaCliente({ titulo: "Cliente do projeto" }), ...campo("cliente_id", textoCliente) }),
    responsavel_id: () => abrirBusca({ ...configBuscaColaborador({ titulo: "Responsável pelo projeto" }), ...campo("responsavel_id", textoColaborador) }),
    fornecedor_id: () => abrirBusca({ ...configBuscaFornecedor({ titulo: "Fornecedor do projeto" }), ...campo("fornecedor_id", textoFornecedor) }),
    grupo_produto_id: () => abrirBusca({ ...configBuscaGrupoProduto({ titulo: "Grupo de produtos do projeto" }), ...campo("grupo_produto_id", textoGrupo) }),
    grupo_cliente_id: () => abrirBusca({
        titulo: "Grupo de clientes do projeto",
        endpoint: "/rede_grupo/",
        params: { ativo: "S" },
        placeholder: "Nome ou código da rede/grupo",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: textoValido(r.nome), detalhes: [{ icone: "fa-envelope", texto: textoValido(r.email) }] }),
        ...campo("grupo_cliente_id", (r) => `${r.codigo} - ${textoValido(r.nome)}`),
    }),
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

// ---------- Listas: interessados, clientes vinculados e cidades (sem repetir) ----------

const listas = { interessados: [], clientes_vinculados: [], cidades: [] };
const LISTAS = {
    interessados: {
        chave: (i) => Number(i.codigo), singular: "interessado", plural: "interessados",
        desenhar: (i) => ({
            titulo: `${i.codigo} - ${textoValido(i.nome) || textoValido(i.apelido) || "(não encontrado)"}`,
            detalhes: [textoValido(i.email), textoValido(i.celular) || textoValido(i.telefone)].filter(Boolean).join(" · "),
        }),
        buscar: () => abrirBusca({
            ...configBuscaColaborador({ titulo: "Incluir interessado" }),
            aoSelecionar: (r) => incluir("interessados", { codigo: r.codigo, nome: nomeColaborador(r), apelido: r.apelido, email: r.email, celular: r.celular, telefone: r.telefone, existe: "S", ativo: r.ativo }),
        }),
    },
    clientes_vinculados: {
        chave: (i) => Number(i.codigo), singular: "cliente", plural: "clientes",
        desenhar: (i) => ({
            titulo: `${i.codigo} - ${textoValido(i.apelido) || textoValido(i.nome) || "(não encontrado)"}`,
            detalhes: [documento(i.documento), [textoValido(i.cidade), textoValido(i.uf)].filter(Boolean).join("/")].filter(Boolean).join(" · "),
        }),
        buscar: () => abrirBusca({
            ...configBuscaCliente({ titulo: "Incluir cliente vinculado" }),
            aoSelecionar: (r) => incluir("clientes_vinculados", { codigo: r.codigo, nome: nomeCliente(r), apelido: r.apelido, documento: r.doc || r.cpf, cidade: r.cidade, uf: r.estado, existe: "S", ativo: r.ativo }),
        }),
    },
    cidades: {
        chave: (i) => Number(i.codigo_ibge), singular: "cidade", plural: "cidades",
        desenhar: (i) => ({ titulo: i.nome ? `${i.nome}/${i.uf || ""}` : "(não encontrada)", detalhes: `IBGE ${i.codigo_ibge}` }),
        buscar: () => abrirBusca({
            ...configBuscaLocalidade({ titulo: "Incluir cidade" }),
            aoSelecionar: (r) => incluir("cidades", { codigo_ibge: Number(r.ibge), nome: r.nome, uf: r.uf, existe: "S" }),
        }),
    },
};

function incluir(nome, item) {
    const def = LISTAS[nome];
    if (listas[nome].some((i) => def.chave(i) === def.chave(item))) {
        toastr["warning"](`Este ${def.singular === "cidade" ? "município" : def.singular} já está na lista.`);
        return;
    }
    listas[nome].push(item);
    alterado = true;
    desenharLista(nome);
}

function desenharLista(nome) {
    const def = LISTAS[nome];
    const itens = listas[nome];
    const leitura = modoAtual === "view";
    $(`#${nome}_vazio`).toggleClass("d-none", itens.length > 0);
    $(`#secao_${nome}_resumo`).text(`· ${itens.length ? `${itens.length} ${itens.length === 1 ? def.singular : def.plural}` : (nome === "cidades" ? "nenhuma" : "nenhum")}`);
    $(`#lista_${nome}`).html(itens.map((i) => {
        const d = def.desenhar(i);
        const selo = i.existe === "N" ? '<span class="badge badge-danger ml-1">Não encontrado no cadastro</span>'
            : i.ativo === "N" ? '<span class="badge badge-secondary ml-1">Inativo</span>' : "";
        return `<li class="list-group-item d-flex justify-content-between align-items-center py-2">
            <div style="min-width:0"><div class="grid-titulo">${escapar(d.titulo)}${selo}</div>${d.detalhes ? `<div class="grid-subtitulo">${escapar(d.detalhes)}</div>` : ""}</div>
            ${leitura ? "" : `<button type="button" class="btn btn-sm btn-outline-danger ml-2 btn-tirar" data-lista="${nome}" data-chave="${def.chave(i)}" title="Tirar da lista" aria-label="Tirar da lista"><i class="fas fa-times"></i></button>`}
        </li>`;
    }).join(""));
}

// ---------- Status ----------

function preencherStatus(opcoes, atual) {
    const $s = $("#status_id");
    // Status inativo só aparece se for o gravado no projeto
    const lista = opcoes.filter((s) => s.ativo !== "N" || String(s.codigo) === String(atual));
    $s.html('<option value="">Escolha o status</option>' + lista.map((s) => `<option value="${escapar(s.codigo)}">${escapar(s.descricao)}${s.ativo === "N" ? " (inativo)" : ""}</option>`).join(""));
    if (atual && !lista.some((s) => String(s.codigo) === String(atual))) {
        $s.append(`<option value="${escapar(atual)}">Status ${escapar(atual)} (não é de projeto)</option>`);
    }
    $s.val(atual ? String(atual) : "");
}

// ---------- Realizado (contas a pagar/receber do projeto) ----------

function desenharRealizado(r) {
    if (!r) return;
    const cadeado = (texto, bloco) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(bloco.mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;
    const pagar = r.pagar && r.pagar.bloqueado ? `<div class="pd-indicador">${cadeado("Contas a pagar: sem permissão", r.pagar)}</div>`
        : `<div class="pd-indicador"><small>Pago (custo realizado)</small><strong>${moeda(r.pagar.pago)}</strong><small>a pagar ${moeda(r.pagar.aberto)} · ${r.pagar.titulos} título${r.pagar.titulos === 1 ? "" : "s"}</small></div>`;
    const receber = r.receber && r.receber.bloqueado ? `<div class="pd-indicador">${cadeado("Contas a receber: sem permissão", r.receber)}</div>`
        : `<div class="pd-indicador"><small>Recebido (receita realizada)</small><strong>${moeda(r.receber.pago)}</strong><small>a receber ${moeda(r.receber.aberto)}${r.receber.so_os_seus ? " · só os seus" : ""}</small></div>`;
    const saldo = r.saldo === null || r.saldo === undefined ? ""
        : `<div class="pd-linha mt-2"><span>Saldo (recebido − pago)</span><span class="grid-numero ${r.saldo < 0 ? "text-danger" : ""}">${moeda(r.saldo)}</span></div>`;
    $("#realizado").html(`<div class="pd-indicadores">${pagar}${receber}</div>${saldo}`);
}

// ---------- Coleta, validação e gravação ----------

function coletar() {
    const dados = {
        // Gravado como foi digitado (maiúsculas e minúsculas)
        descricao: String($("#descricao").val() ?? "").trim(),
        status_id: $("#status_id").val() || 0,
        cliente_id: $("#cliente_id").val() || 0,
        responsavel_id: $("#responsavel_id").val() || 0,
        centro_custo_id: $("#centro_custo_id").val() || 0,
        fornecedor_id: $("#fornecedor_id").val() || 0,
        grupo_cliente_id: $("#grupo_cliente_id").val() || 0,
        grupo_produto_id: $("#grupo_produto_id").val() || 0,
        qtde_clientes_estimado: String($("#qtde_clientes_estimado").val() ?? "").trim(),
        faturamento_estimado: String($("#faturamento_estimado").val() ?? "").trim(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        interessados: listas.interessados.map((i) => Number(i.codigo)),
        clientes_vinculados: listas.clientes_vinculados.map((i) => Number(i.codigo)),
        cidades: listas.cidades.map((i) => Number(i.codigo_ibge)),
    };
    DATAS.forEach((c) => (dados[c] = $("#" + c).val() || ""));
    PLANEJAMENTO.forEach((c) => (dados[c] = String($("#" + c).val() ?? "").trim()));
    TEXTOS.forEach((c) => (dados[c] = String($("#" + c).val() ?? "")));
    // Modelo de projeto (só nas bases com os modelos; marcar ou desmarcar exige 1023.06 na API)
    if (!$("#modelo_grupo").hasClass("d-none")) dados.modelo = $("#modelo").is(":checked") ? "S" : "N";
    // Só com a integração com o ProJuris ligada (campo visível)
    const projuris = valorProjuris();
    if (projuris !== undefined) dados.projuris_id = projuris;
    return dados;
}

// Abre a seção recolhível do campo, para o foco chegar nele
function mostrarCampo(seletor) {
    const $secao = $(seletor).closest(".collapse");
    if ($secao.length && !$secao.hasClass("show")) {
        $secao.addClass("show");
        $(`[href="#${$secao.attr("id")}"]`).attr("aria-expanded", "true");
    }
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = [];
    if (!d.descricao) pendentes.push({ campo: "#descricao", texto: "Informe a descrição" });
    if (!temStatus) pendentes.push({ campo: "#status_id", texto: "Não há status de projeto cadastrado: cadastre um em Cadastros > Status marcando \"Projetos\"" });
    else if (!Number(d.status_id)) pendentes.push({ campo: "#status_id", texto: "Escolha o status do projeto" });
    if (problemaProjuris()) pendentes.push({ campo: "#projuris_id", texto: problemaProjuris() });
    if (exigirResponsavel && !Number(d.responsavel_id)) pendentes.push({ campo: "#responsavel_id_texto", texto: "Informe o responsável pelo projeto" });
    [["data_inicio_estimado", "data_fim_estimado"], ["data_inicio_real", "data_fim_real"]].forEach(([ini, fim]) => {
        if (d[ini] && d[fim] && d[fim] < d[ini]) pendentes.push({ campo: "#" + fim, texto: `${ROTULOS[fim]} não pode ser antes do ${ROTULOS[ini].toLowerCase()}` });
    });
    [...PLANEJAMENTO, "faturamento_estimado", "qtde_clientes_estimado"].forEach((c) => {
        const el = document.getElementById(c);
        if (el && el.validity && el.validity.badInput) pendentes.push({ campo: "#" + c, texto: `${ROTULOS[c]}: valor inválido` });
        else if (d[c] !== "" && Number(d[c]) < 0 && !c.startsWith("receita")) pendentes.push({ campo: "#" + c, texto: `${ROTULOS[c]}: o valor não pode ser negativo` });
    });
    if (d.qtde_clientes_estimado !== "" && !Number.isInteger(Number(d.qtde_clientes_estimado))) {
        pendentes.push({ campo: "#qtde_clientes_estimado", texto: "Clientes estimados: informe um número inteiro" });
    }
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => { mostrarCampo(pendentes[0].campo); $(pendentes[0].campo).trigger("focus"); });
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
    const id = resultado.dados.id_projeto || $("#id").val();
    toastr["success"](modo === "edit" ? "Projeto atualizado." : `Projeto ${id} cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = `${urlBase()}/${rotaTela()}/view/${id}`), 600);
}

// ---------- Carregar o projeto salvo ----------

function abrirSecaoSe(id, condicao) {
    if (!condicao) return;
    $("#" + id).addClass("show");
    $(`[href="#${id}"]`).attr("aria-expanded", "true");
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/projeto/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.ok ? { status: 404, mensagem: "Projeto não encontrado." } : resultado, "Projeto não disponível");
        location.href = `${urlBase()}/${rotaTela()}`;
        return null;
    }
    const r = resultado.dados;
    $("#descricao").val(r.descricao ?? "");
    $("#ativo").prop("checked", r.ativo !== "N");
    const vinculos = {
        cliente_id: [r.lig_id_cliente, r.nome_cliente], responsavel_id: [r.lig_id_responsavel, r.nome_responsavel],
        centro_custo_id: [r.id_centrocusto, r.nome_centro_custo], fornecedor_id: [r.fornecedor_id, r.nome_fornecedor],
        grupo_cliente_id: [r.grupo_cliente_id, r.nome_grupo_cliente], grupo_produto_id: [r.grupo_produto_id, r.nome_grupo_produto],
    };
    Object.entries(vinculos).forEach(([c, [codigo, nome]]) => {
        $("#" + c).val(Number(codigo) > 0 ? codigo : "");
        $("#" + c + "_texto").val(textoVinculo(codigo, nome));
    });
    $("#simulador_texto").val(textoVinculo(r.simulador_id, r.nome_simulador));
    // Datas "0000-00-00" do desktop ficam em branco
    DATAS.forEach((c) => $("#" + c).val(r[c] && String(r[c]) > "1900" ? String(r[c]).slice(0, 10) : ""));
    PLANEJAMENTO.forEach((c) => $("#" + c).val(numeroCampo(r[c])));
    $("#qtde_clientes_estimado").val(Number(r.qtde_clientes_estimado) ? r.qtde_clientes_estimado : "");
    $("#faturamento_estimado").val(Number(r.faturamento_estimado) ? r.faturamento_estimado : "");
    TEXTOS.forEach((c) => $("#" + c).val(r[c] ?? ""));
    (r.textos_formatados || []).forEach((c) => $(`#${c}_formatado`).removeClass("d-none"));
    preencherProjuris(r.projuris_id);
    mostrarModelo(r);

    listas.interessados = Array.isArray(r.interessados) ? r.interessados : [];
    listas.clientes_vinculados = Array.isArray(r.clientes_vinculados) ? r.clientes_vinculados : [];
    listas.cidades = Array.isArray(r.cidades) ? r.cidades : [];
    Object.keys(LISTAS).forEach(desenharLista);
    desenharRealizado(r.realizado);

    // Seções com conteúdo já abertas
    abrirSecaoSe("secao_planejamento", PLANEJAMENTO.some((c) => Number(r[c])));
    abrirSecaoSe("secao_textos", ["justificativa", "premissas", "restricoes"].some((c) => String(r[c] || "").trim()));
    abrirSecaoSe("secao_outras", Number(r.fornecedor_id) > 0 || Number(r.grupo_cliente_id) > 0 || Number(r.grupo_produto_id) > 0
        || Number(r.qtde_clientes_estimado) > 0 || Number(r.faturamento_estimado) > 0 || (r.data_aprovacao && String(r.data_aprovacao) > "1900") || Number(r.simulador_id) > 0);
    Object.keys(LISTAS).forEach((n) => abrirSecaoSe(`secao_${n}`, listas[n].length > 0));
    abrirSecaoSe("secao_observacao", String(r.observacao || "").trim());

    const usos = Array.isArray(r.usos) ? r.usos : [];
    $("#uso").text(usos.length ? usos.join(", ") : "Não está em uso");
    return r;
}

/** Marcação "Modelo de projeto", aviso do modelo e "Criado a partir do modelo X". */
function mostrarModelo(r) {
    if (!r.modelos_disponiveis) return;
    $("#modelo_grupo").removeClass("d-none");
    $("#modelo").prop("checked", r.modelo === "S");
    $("#aviso_modelo").toggleClass("d-none", r.modelo !== "S");
    if (Number(r.modelo_origem_id) > 0) {
        $("#link_origem_modelo").text(textoVinculo(r.modelo_origem_id, r.nome_modelo_origem))
            .attr("href", r.nome_modelo_origem ? `${urlBase()}/${rotaTela()}/view/${r.modelo_origem_id}` : "#");
        $("#aviso_origem_modelo").removeClass("d-none");
    }
}

// Atividades do projeto (seção recolhível): as mais recentes, com o andamento e o link para cada uma
const ANDAMENTOS = { N: ["secondary", "Não iniciada"], A: ["info", "Em andamento"], C: ["success", "Concluída"] };
async function carregarAtividades() {
    const r = await api_requisicao("GET", "/projeto_atividade/?" + new URLSearchParams({ id_projeto: $("#id").val(), limit: 20, ordem: JSON.stringify([{ campo: "data_inicio_estimado", ordem: "asc" }]) }));
    const lista = r.ok && r.dados && Array.isArray(r.dados.data) ? r.dados.data : null;
    if (!lista) { $("#lista_atividades").html(`<li class="text-muted">${r.status === 403 ? "Sem permissão para consultar as atividades (1033.01)." : "Não foi possível carregar as atividades."}</li>`); return; }
    const total = Number(r.dados.total) || 0;
    $("#secao_atividades_resumo").text(`· ${total} ${total === 1 ? "atividade" : "atividades"}`);
    if (!lista.length) { $("#lista_atividades").html('<li class="text-muted">Nenhuma atividade cadastrada para este projeto.</li>'); return; }
    const data = (v) => (v && String(v) > "1900" ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
    const rotaAtividades = rotaTela().replace(/projects$/, "project_activities");
    $("#lista_atividades").html(lista.map((a) => {
        const [cor, texto] = ANDAMENTOS[a.andamento] || ANDAMENTOS.N;
        const prazo = [data(a.data_inicio_estimado), data(a.data_fim_estimado)].filter(Boolean).join(" a ");
        return `<li class="py-1 border-bottom">
            <a class="mr-2" href="${urlBase()}/${rotaAtividades}/view/${a.id_atividade}">${escapar(a.descricao)}</a>
            <span class="badge badge-${cor} mr-2">${texto}</span>
            ${prazo ? `<small class="text-muted">${prazo}</small>` : ""}
        </li>`;
    }).join("") + (total > lista.length ? `<li class="text-muted small pt-1">e mais ${total - lista.length}...</li>` : ""));
}

export function iniciarFormulario(modo) {
    modoAtual = modo;
    $(async function () {
        // Regras do cadastro (parâmetros do sistema) e status de projeto; a API confere tudo de novo
        const pedidoRegras = api_requisicao("GET", "/projeto/regras");
        let projeto = null;
        if (modo !== "create") {
            projeto = await carregar();
            if (!projeto) return;
            iniciarHistorico({ tabela: "projeto", registroId: $("#id").val() });
            carregarAtividades();
        } else {
            Object.keys(LISTAS).forEach(desenharLista);
        }
        iniciarCampoProjuris({ lista: "unidades", nivel: 2, modo });

        const regras = await pedidoRegras;
        const dadosRegras = regras.ok && regras.dados ? regras.dados : {};
        preencherStatus(Array.isArray(dadosRegras.status) ? dadosRegras.status : [], projeto ? projeto.lig_id_status : "");
        if (modo === "view") return;

        temStatus = !regras.ok || dadosRegras.tem_status !== false;
        $("#aviso_sem_status").toggleClass("d-none", temStatus);
        exigirResponsavel = !!dadosRegras.exigir_responsavel;
        $("#responsavel_id_rotulo").toggleClass("obrigatorio", exigirResponsavel);
        $("#cidades_regra").toggleClass("d-none", !dadosRegras.cidade_em_um_projeto);
        if (modo === "create" && dadosRegras.modelos) $("#modelo_grupo").removeClass("d-none");
        $("#modelo").on("change", function () { $("#aviso_modelo").toggleClass("d-none", !this.checked); });

        $("#form-cadastro").on("click", ".btn-buscar, .campo-busca", function () {
            const nome = $(this).data("campo");
            if (BUSCAS[nome]) BUSCAS[nome]();
        });
        $("#form-cadastro").on("click", ".btn-limpar", function () {
            definir($(this).data("campo"), "", "");
        });
        $("#form-cadastro").on("click", ".btn-incluir", function () {
            LISTAS[$(this).data("lista")].buscar();
        });
        $("#form-cadastro").on("click", ".btn-tirar", function () {
            const nome = $(this).data("lista");
            const chave = Number($(this).data("chave"));
            listas[nome] = listas[nome].filter((i) => LISTAS[nome].chave(i) !== chave);
            alterado = true;
            desenharLista(nome);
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
