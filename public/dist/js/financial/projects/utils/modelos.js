import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { janela, escapar, base } from "../../../helpers/acoes_registro.js";
import { configBuscaCliente, textoCliente } from "../../../helpers/buscas/cliente.js";
import { configBuscaColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { configBuscaProjeto } from "../../../helpers/buscas/financeiro.js";

/*
 * Modelos de projeto (gestão de projetos, etapa 5; decisões 13 a 17 em ../api/docs/projetos/gestao_projetos_decisoes.md).
 *
 *   salvarComoModelo(p)        pede o nome e copia o projeto num modelo novo (POST /projeto/:id/salvar_modelo, 1023.06)
 *   novoDoModelo(p)            janela com nome, data de início, cliente, responsável e a troca das pessoas do modelo;
 *                              cria o projeto (POST /projeto/:id/novo_do_modelo, 1023.02) e abre o cadastro dele
 *   escolherModelo()           busca só os modelos (botão "Novo a partir de modelo" do cabeçalho) e segue no novoDoModelo
 * A API confere as permissões de novo (403 com o caminho), o nome repetido e as pessoas (422).
 */

const rotaTela = () => $(".tela[data-rota]").first().data("rota") || "financial/projects";
const hoje = () => new Date().toLocaleDateString("sv-SE");
const abrirProjeto = (codigo) => { location.href = `${base()}/${rotaTela()}/view/${encodeURIComponent(codigo)}`; };

export async function salvarComoModelo(p) {
    const nome = String(p.descricao || "").trim();
    const { value: descricao, isConfirmed } = await Swal.fire({
        title: "Salvar como modelo",
        html: `<p class="text-left small mb-2">Cria um <b>modelo de projeto</b> com as atividades, tarefas, subtarefas, marcos, dependências, horas previstas e pessoas de <b>${escapar(nome || `Projeto ${p.codigo}`)}</b>.
            Valores financeiros, comentários, arquivos e horas apontadas não são copiados; o projeto continua como está.</p>`,
        input: "text",
        inputLabel: "Nome do modelo",
        inputValue: `Modelo - ${nome}`.slice(0, 100),
        inputAttributes: { maxlength: 100, autocomplete: "off" },
        showCancelButton: true,
        confirmButtonText: "Salvar modelo",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#1e1d3f",
        inputValidator: (v) => (!String(v || "").trim() ? "Informe o nome do modelo" : undefined),
    });
    if (!isConfirmed) return;
    const r = await api_requisicao("POST", `/projeto/${encodeURIComponent(p.codigo)}/salvar_modelo`, { descricao: String(descricao).trim() });
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar o modelo");
    const c = r.dados.copiados || {};
    const abrir = await Swal.fire({
        icon: "success",
        title: "Modelo criado",
        html: `<p class="mb-1">${escapar(r.dados.descricao)}</p><p class="small text-muted mb-0">${c.atividades || 0} atividade(s), ${c.tarefas || 0} tarefa(s) e marco(s), ${c.dependencias || 0} dependência(s).
            Ele aparece em "Modelos" no filtro da listagem.</p>`,
        showCancelButton: true,
        confirmButtonText: "Abrir o modelo",
        cancelButtonText: "Fechar",
        confirmButtonColor: "#1e1d3f",
    });
    if (abrir.isConfirmed) abrirProjeto(r.dados.id_projeto);
}

/** Busca só os modelos de projeto e abre a janela do "Novo projeto a partir do modelo". */
export function escolherModelo() {
    abrirBusca({
        ...configBuscaProjeto({ titulo: "Escolher o modelo de projeto" }),
        params: { modelo: "S" },
        placeholder: "Nome ou código do modelo",
        ordem: { campo: "descricao", ordem: "asc" },
        aoSelecionar: (r) => novoDoModelo({ codigo: r.id_projeto, descricao: r.descricao }),
    });
}

// Campo escolhido por busca (texto só leitura + buscar + remover), dentro da janela
const campoBusca = (id, rotulo, placeholder, ajuda = "", obrigatorio = false) => `
    <div class="form-group">
        <label for="${id}_texto"${obrigatorio ? ' class="obrigatorio"' : ""}>${rotulo}</label>
        <div class="input-group">
            <input type="text" class="form-control campo-busca" id="${id}_texto" readonly placeholder="${escapar(placeholder)}">
            <div class="input-group-append">
                <button type="button" class="btn btn-outline-secondary" data-buscar="${id}" title="Buscar"><i class="fas fa-search"></i></button>
                <button type="button" class="btn btn-outline-secondary" data-limpar="${id}" title="Remover seleção"><i class="fas fa-times"></i></button>
            </div>
        </div>
        ${ajuda ? `<div class="ajuda">${ajuda}</div>` : ""}
    </div>`;

function linhaPessoa(x) {
    const selo = x.existe === "N" ? ' <span class="badge badge-danger">não encontrado</span>' : x.ativo === "N" ? ' <span class="badge badge-secondary">inativo</span>' : "";
    return `
        <li class="list-group-item px-2 py-2" data-pessoa="${x.codigo}">
            <div class="d-flex flex-wrap align-items-center" style="gap: .5rem">
                <div style="flex: 1 1 12rem; min-width: 0">
                    <div class="grid-titulo">${escapar(x.codigo)} - ${escapar(x.nome)}${selo}</div>
                    <div class="grid-subtitulo">${escapar((x.papeis || []).join(" · "))}</div>
                </div>
                <div class="input-group input-group-sm" style="flex: 0 1 17rem; min-width: 12rem; margin-left: auto">
                    <div class="input-group-prepend"><span class="input-group-text"><i class="fas fa-arrow-right" aria-hidden="true"></i><span class="sr-only">Troca por</span></span></div>
                    <input type="text" class="form-control campo-busca" data-troca-texto="${x.codigo}" readonly value="A mesma pessoa" aria-label="Quem fica no lugar de ${escapar(x.nome)}">
                    <div class="input-group-append">
                        <button type="button" class="btn btn-outline-secondary" data-trocar="${x.codigo}" title="Trocar por outro colaborador"><i class="fas fa-search"></i></button>
                        <button type="button" class="btn btn-outline-secondary" data-manter="${x.codigo}" title="Manter a mesma pessoa"><i class="fas fa-undo"></i></button>
                    </div>
                </div>
            </div>
        </li>`;
}

/** Janela do "Novo projeto a partir do modelo" (p: { codigo, descricao } do modelo). */
export async function novoDoModelo(p) {
    const $m = janela("Novo projeto a partir do modelo", escapar(`${p.codigo} - ${String(p.descricao || "").trim()}`), "modal-lg");
    const r = await api_requisicao("GET", `/projeto/${encodeURIComponent(p.codigo)}/pessoas_modelo`);
    if (!r.ok) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar o modelo agora.")}</div>`);
        return;
    }
    const d = r.dados;
    const pessoas = Array.isArray(d.pessoas) ? d.pessoas : [];
    const estado = { cliente: null, responsavel: undefined, troca: {} };
    const respModelo = pessoas.find((x) => x.responsavel_projeto);

    $m.find(".modal-body").html(`
        <form id="form_novo_do_modelo" novalidate onsubmit="return false">
            <p class="small text-muted">Copia ${d.atividades} atividade(s) e ${d.tarefas} tarefa(s) e marco(s) do modelo, com as dependências, as horas previstas e as pessoas.
                Os prazos são contados a partir da data de início, em dias corridos (o modelo começa em ${d.modelo.inicio ? d.modelo.inicio.split("-").reverse().join("/") : "—"}).
                Tudo começa "A fazer"; valores financeiros, comentários, arquivos e horas apontadas não são copiados.</p>
            <div class="row">
                <div class="col-12 col-md-8">
                    <div class="form-group">
                        <label for="ndm_descricao" class="obrigatorio">Nome do projeto</label>
                        <input type="text" class="form-control" id="ndm_descricao" maxlength="100" autocomplete="off">
                        <div class="ajuda">Até 100 caracteres, sem repetir o de outro projeto.</div>
                    </div>
                </div>
                <div class="col-12 col-md-4">
                    <div class="form-group">
                        <label for="ndm_inicio" class="obrigatorio">Data de início</label>
                        <input type="date" class="form-control" id="ndm_inicio" value="${hoje()}">
                    </div>
                </div>
            </div>
            <div class="row">
                <div class="col-12 col-md-6">${campoBusca("ndm_cliente", "Cliente", "Sem cliente", "Cliente para quem a obra é feita (opcional).")}</div>
                <div class="col-12 col-md-6">${campoBusca("ndm_responsavel", "Responsável", "Sem responsável", "Sem mudar, fica o responsável do modelo (com a troca abaixo).")}</div>
            </div>
            <h6 class="mt-2 mb-1">Pessoas do modelo</h6>
            <p class="ajuda mt-0 mb-2">Troque quem faz cada parte neste projeto. Sem troca, fica a mesma pessoa (responsável, auxiliar ou interessado das tarefas e interessado do projeto).</p>
            ${pessoas.length ? `<ul class="list-group mb-1" id="ndm_pessoas">${pessoas.map(linhaPessoa).join("")}</ul>` : '<p class="text-muted small mb-0">O modelo não tem pessoas.</p>'}
        </form>`);
    $m.find(".modal-footer").html(`
        <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="ndm_criar"><i class="fas fa-check mr-1"></i>Criar projeto</button>`);

    const textoResponsavel = () => {
        if (estado.responsavel === undefined) {
            if (!respModelo) return "";
            const troca = estado.troca[respModelo.codigo];
            return troca ? `${troca.texto} (do modelo, trocado)` : `${respModelo.codigo} - ${respModelo.nome} (do modelo)`;
        }
        return estado.responsavel ? estado.responsavel.texto : "";
    };
    const atualizar = () => {
        $m.find("#ndm_cliente_texto").val(estado.cliente ? estado.cliente.texto : "");
        $m.find("#ndm_responsavel_texto").val(textoResponsavel());
        pessoas.forEach((x) => $m.find(`[data-troca-texto="${x.codigo}"]`).val(estado.troca[x.codigo] ? estado.troca[x.codigo].texto : "A mesma pessoa"));
    };
    atualizar();
    $m.on("shown.bs.modal", () => $m.find("#ndm_descricao").trigger("focus"));
    $m.find("#ndm_descricao").trigger("focus");

    $m.on("click", "[data-buscar], #ndm_cliente_texto, #ndm_responsavel_texto", function () {
        const alvo = $(this).data("buscar") || this.id.replace("_texto", "");
        if (alvo === "ndm_cliente") {
            abrirBusca({ ...configBuscaCliente({ titulo: "Cliente do projeto" }), aoSelecionar: (c) => { estado.cliente = { codigo: c.codigo, texto: textoCliente(c) }; atualizar(); } });
        } else {
            abrirBusca({ ...configBuscaColaborador({ titulo: "Responsável pelo projeto" }), aoSelecionar: (c) => { estado.responsavel = { codigo: c.codigo, texto: textoColaborador(c) }; atualizar(); } });
        }
    });
    $m.on("click", "[data-limpar]", function () {
        if ($(this).data("limpar") === "ndm_cliente") estado.cliente = null;
        else estado.responsavel = null;
        atualizar();
    });
    $m.on("click", "[data-trocar], [data-troca-texto]", function () {
        const de = $(this).data("trocar") || $(this).data("troca-texto");
        const pessoa = pessoas.find((x) => String(x.codigo) === String(de));
        abrirBusca({
            ...configBuscaColaborador({ titulo: `No lugar de ${pessoa ? pessoa.nome : de}` }),
            aoSelecionar: (c) => {
                if (String(c.codigo) === String(de)) delete estado.troca[de];
                else estado.troca[de] = { codigo: c.codigo, texto: textoColaborador(c) };
                atualizar();
            },
        });
    });
    $m.on("click", "[data-manter]", function () {
        delete estado.troca[$(this).data("manter")];
        atualizar();
    });

    $m.on("click", "#ndm_criar", async function () {
        const descricao = String($m.find("#ndm_descricao").val() || "").trim();
        const inicio = $m.find("#ndm_inicio").val();
        const pendentes = [];
        if (!descricao) pendentes.push(["#ndm_descricao", "Informe o nome do projeto"]);
        if (!inicio) pendentes.push(["#ndm_inicio", "Informe a data de início"]);
        if (pendentes.length) {
            await Swal.fire({ icon: "warning", title: "Confira os campos", html: `<ul class="text-left mb-0">${pendentes.map(([, t]) => `<li>${t}</li>`).join("")}</ul>`, confirmButtonColor: "#06afa8" });
            $m.find(pendentes[0][0]).trigger("focus");
            return;
        }
        const corpo = {
            descricao, data_inicio: inicio, cliente_id: estado.cliente ? estado.cliente.codigo : 0,
            pessoas: Object.fromEntries(Object.entries(estado.troca).map(([de, para]) => [de, para.codigo])),
        };
        if (estado.responsavel !== undefined) corpo.responsavel_id = estado.responsavel ? estado.responsavel.codigo : 0;

        const $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Criando…');
        const resposta = await api_requisicao("POST", `/projeto/${encodeURIComponent(p.codigo)}/novo_do_modelo`, corpo);
        if (!resposta.ok) {
            $b.prop("disabled", false).html('<i class="fas fa-check mr-1"></i>Criar projeto');
            return avisarErroApi(resposta, "Não foi possível criar o projeto");
        }
        const c = resposta.dados.copiados || {};
        toastr["success"](`${c.atividades || 0} atividade(s) e ${c.tarefas || 0} tarefa(s) copiadas do modelo.`, "Projeto criado");
        $m.modal("hide");
        setTimeout(() => abrirProjeto(resposta.dados.id_projeto), 400);
    });
}
