import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { escapar, textoValido, itensMenuTarefa, horas, SITUACOES, PRIORIDADES, gravarComEncerramento, donoDe } from "./comum.js";

/*
 * Visão "Quadro" (Kanban) de Projetos > Tarefas dos projetos e Minhas tarefas (gestão de projetos, etapa 5,
 * decisões 2 a 7 e 17). Colunas = as 6 situações fixas; cada coluna é uma busca na listagem
 * (GET /projeto_tarefa com visao=quadro — concluídas só dos últimos 30 dias — e a ordem prazo/prioridade), com os
 * mesmos filtros da tela, até 100 cartões e "Ver mais". "Cancelada" só com "Mostrar canceladas". Raias opcionais por
 * projeto ou responsável. Arrastar o cartão para outra coluna muda a situação (PUT /projeto_tarefa/:id/situacao, com
 * as regras da etapa 1); se a API recusar, o cartão volta e a mensagem aparece. No celular: abas por situação, sem
 * arrastar (a situação muda pela prévia ou pelo "Mais ações").
 */

const LIMITE = 100;
const ORDEM_COLUNAS = ["A", "E", "I", "R", "C", "X"];
const COLUNAS_EXTRAS = "horas_apontadas,comentarios";
const celular = () => window.matchMedia("(max-width: 767.98px)").matches;

const dataCurta = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().slice(0, 2).join("/") : "");
const anoDe = (iso) => (iso ? String(iso).slice(0, 4) : "");

function iniciais(nome) {
    const partes = textoValido(nome).split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p));
    if (!partes.length) return "";
    const primeira = partes[0][0];
    const ultima = partes.length > 1 ? partes[partes.length - 1][0] : partes[0][1] || "";
    return (primeira + ultima).toUpperCase();
}

/** Cartão da tarefa. */
function cartao(t, arrastavel) {
    const s = SITUACOES[t.situacao] ? t.situacao : "A";
    const marco = t.tipo === "M";
    const atrasada = t.atrasada === "S";
    const responsavel = textoValido(t.nome_responsavel);
    const prazo = t.fim_previsto
        ? `<span class="pq-info${atrasada ? " pq-atrasada" : ""}" title="${atrasada ? `Prazo vencido${Number(t.dias_atraso) > 0 ? ` há ${t.dias_atraso} ${Number(t.dias_atraso) === 1 ? "dia" : "dias"}` : ""}` : "Prazo"}: ${escapar(String(t.fim_previsto).split("-").reverse().join("/"))}">
            <i class="far fa-calendar${atrasada ? "-times" : ""}" aria-hidden="true"></i>${dataCurta(t.fim_previsto)}${anoDe(t.fim_previsto) !== String(new Date().getFullYear()) ? `/${anoDe(t.fim_previsto).slice(2)}` : ""}</span>`
        : '<span class="pq-info text-muted" title="Sem prazo"><i class="far fa-calendar" aria-hidden="true"></i>sem prazo</span>';
    const p = Number(t.prioridade) || 2;
    const prioridade = p !== 2 ? `<span class="badge badge-${PRIORIDADES[p].cor} pq-prioridade" title="Prioridade ${PRIORIDADES[p].texto.toLowerCase()}">${PRIORIDADES[p].texto}</span>` : "";
    const apontadas = Number(t.col_horas_apontadas) || 0;
    const previstas = Number(t.horas_previstas) || 0;
    const horasTxt = !marco && (apontadas || previstas)
        ? `<span class="pq-info${previstas && apontadas > previstas ? " text-danger" : ""}" title="Horas apontadas / previstas"><i class="far fa-clock" aria-hidden="true"></i>${horas(apontadas).replace(" h", "")}/${previstas ? horas(previstas) : "— h"}</span>` : "";
    const qtdSub = Number(t.qtd_subtarefas) || 0;
    const pct = Math.round(Number(t.percentual) || 0);
    const percentual = !marco && (qtdSub || pct)
        ? `<span class="pq-info" title="${qtdSub ? `${qtdSub - (Number(t.qtd_subtarefas_abertas) || 0)} de ${qtdSub} subtarefas concluídas ou canceladas · ` : ""}${pct}% concluído"><i class="fas fa-tasks" aria-hidden="true"></i>${pct}%</span>` : "";
    const comentarios = Number(t.col_comentarios) || 0;
    const comentTxt = comentarios ? `<span class="pq-info" title="${comentarios} ${comentarios === 1 ? "comentário" : "comentários"}"><i class="far fa-comment" aria-hidden="true"></i>${comentarios}</span>` : "";
    const aguardando = t.aguardando === "S" ? '<span class="pq-info" title="Aguardando: uma tarefa que vem antes ainda não terminou"><i class="fas fa-hourglass-half" aria-hidden="true"></i></span>' : "";
    const mae = t.pai_id ? `<div class="pq-cartao-mae" title="Subtarefa de ${escapar(t.titulo_pai || "")}"><i class="fas fa-level-up-alt fa-rotate-90 mr-1" aria-hidden="true"></i>Subtarefa de ${escapar(textoValido(t.titulo_pai) || `tarefa ${t.pai_id}`)}</div>` : "";
    const progresso = !marco && pct > 0 && pct < 100 ? `<div class="pq-progresso" aria-hidden="true"><span style="width:${pct}%"></span></div>` : "";
    return `
        <article class="pq-cartao sit-${s}${atrasada ? " atrasada" : ""}${marco ? " marco" : ""}" tabindex="0" data-id="${escapar(t.id)}"
            ${arrastavel ? 'draggable="true"' : ""} aria-label="${escapar(`${marco ? "Marco" : "Tarefa"} ${t.id}: ${t.titulo}`)}">
            <div class="pq-cartao-topo">
                <div class="pq-cartao-titulo">${marco ? '<span class="pq-losango" title="Marco" aria-hidden="true"></span>' : ""}${escapar(t.titulo)}</div>
                <div class="btn-group pq-cartao-menu">${botaoMaisAcoes(itensMenuTarefa(t))}</div>
            </div>
            ${mae}
            ${t.crm_tipo
                ? `<div class="pq-cartao-projeto" title="${escapar(textoValido(t.origem_texto))}"><i class="fas ${donoDe(t.crm_tipo).icone} mr-1" aria-hidden="true"></i>${escapar(textoValido(t.origem_texto) || `${donoDe(t.crm_tipo).nome} nº ${t.crm_id}`)}</div>`
                : `<div class="pq-cartao-projeto" title="${escapar(`${t.projeto_id} - ${textoValido(t.nome_projeto)}`)}">${escapar(textoValido(t.nome_projeto) || `Projeto ${t.projeto_id}`)}</div>`}
            ${progresso}
            <div class="pq-cartao-rodape">
                ${responsavel ? `<span class="pq-iniciais" title="Responsável: ${escapar(responsavel)}">${escapar(iniciais(responsavel))}</span>` : '<span class="pq-iniciais vazio" title="Sem responsável"><i class="fas fa-user" aria-hidden="true"></i></span>'}
                ${prazo}${prioridade}${horasTxt}${percentual}${comentTxt}${aguardando}
            </div>
        </article>`;
}

/**
 * Cria o quadro em `container`.
 *   getFiltros(): filtros da tela (os mesmos da lista; a situação da barra não vale no quadro: as colunas são as situações)
 *   getOpcoes(): { canceladas, principais, raias: "" | "projeto" | "responsavel" }
 *   aoCarregar(total): depois de carregar (resumo dos filtros)
 *   abrirPrevia(id), abrirTarefa(id), aoMudar(id): prévia, tarefa e depois de mudar a situação
 * Devolve { recarregar, buscar(id), destacar(id) }.
 */
export function criarQuadro({ container, getFiltros, getOpcoes, aoCarregar, abrirPrevia, abrirTarefa, aoMudar }) {
    const $c = $(container);
    const dados = new Map(); // situação -> { total, lista }
    const porId = new Map();
    let pedido = 0;
    let ativa = "A";
    let destaque = null;

    const colunasVisiveis = () => ORDEM_COLUNAS.filter((s) => s !== "X" || getOpcoes().canceladas);

    function parametros(situacao, offset) {
        const params = { situacao, visao: "quadro", offset, limit: LIMITE, ordem: JSON.stringify([{ campo: "prazo_prioridade", ordem: "asc" }]), colunas: COLUNAS_EXTRAS };
        Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined && k !== "situacao") params[k] = v; });
        if (getOpcoes().principais) params.nivel_max = 1;
        return params;
    }

    async function buscarColuna(situacao, offset) {
        const r = await api_get("/projeto_tarefa/", parametros(situacao, offset));
        return { total: Number(r && r.total) || 0, lista: r && Array.isArray(r.data) ? r.data : [] };
    }

    async function recarregar() {
        const meu = ++pedido;
        const colunas = colunasVisiveis();
        if (!colunas.includes(ativa)) ativa = "A";
        if (!dados.size) $c.html('<div class="pq-carregando text-muted"><i class="fas fa-spinner fa-spin mr-2"></i>Carregando o quadro…</div>');
        else $c.addClass("pq-atualizando");
        try {
            const resultados = await Promise.all(colunas.map((s) => buscarColuna(s, 0)));
            if (meu !== pedido) return;
            dados.clear();
            porId.clear();
            colunas.forEach((s, i) => {
                dados.set(s, resultados[i]);
                resultados[i].lista.forEach((t) => porId.set(String(t.id), t));
            });
            desenhar();
            if (aoCarregar) aoCarregar([...dados.values()].reduce((soma, d) => soma + d.total, 0));
        } catch (e) {
            if (meu !== pedido) return;
            $c.html('<div class="alert alert-warning mb-0">Não foi possível carregar o quadro. Tente novamente.</div>');
        } finally {
            if (meu === pedido) $c.removeClass("pq-atualizando");
        }
    }

    async function verMais(situacao) {
        const atual = dados.get(situacao);
        if (!atual) return;
        const meu = pedido;
        const $botao = $c.find(`.pq-ver-mais[data-situacao="${situacao}"]`).prop("disabled", true);
        try {
            const r = await buscarColuna(situacao, atual.lista.length);
            if (meu !== pedido) return;
            const novos = r.lista.filter((t) => !porId.has(String(t.id)));
            novos.forEach((t) => porId.set(String(t.id), t));
            atual.lista.push(...novos);
            atual.total = r.total;
            desenhar();
        } catch (e) {
            $botao.prop("disabled", false);
            toastr["error"]("Não foi possível carregar mais tarefas. Tente novamente.");
        }
    }

    /** Raias: [{ chave, titulo }] na ordem do nome; sem raias, uma só. */
    function raias() {
        const tipo = getOpcoes().raias;
        if (!tipo) return [{ chave: "", titulo: "" }];
        const mapa = new Map();
        for (const d of dados.values()) {
            for (const t of d.lista) {
                const chave = chaveRaia(t);
                if (mapa.has(chave)) continue;
                const titulo = tipo === "projeto"
                    ? (t.crm_tipo ? textoValido(t.origem_texto) || `${donoDe(t.crm_tipo).nome} nº ${t.crm_id}` : `${t.projeto_id} - ${textoValido(t.nome_projeto) || "Projeto"}`)
                    : textoValido(t.nome_responsavel) || (Number(t.responsavel_id) ? `Colaborador ${t.responsavel_id}` : "Sem responsável");
                mapa.set(chave, { chave, titulo });
            }
        }
        return [...mapa.values()].sort((a, b) => (a.chave === "0") - (b.chave === "0") || a.titulo.localeCompare(b.titulo, "pt-BR"));
    }
    // Raia "por projeto": as tarefas do CRM e dos títulos ficam na raia do dono
    const chaveRaia = (t) => (getOpcoes().raias === "projeto" ? (t.crm_tipo ? `${t.crm_tipo}${t.crm_id}` : String(t.projeto_id))
        : getOpcoes().raias === "responsavel" ? String(t.responsavel_id || 0) : "");

    function desenhar() {
        const colunas = colunasVisiveis().filter((s) => dados.has(s));
        const arrastavel = !celular();
        const temRaias = !!getOpcoes().raias;
        const listaRaias = raias();
        const abas = `<div class="pq-abas" role="tablist" aria-label="Situações">${colunas.map((s) => `
            <button type="button" role="tab" class="pq-aba sit-${s}" data-situacao="${s}" aria-selected="${s === ativa}">
                ${SITUACOES[s].texto} <span class="pq-contagem">${dados.get(s).total.toLocaleString("pt-BR")}</span></button>`).join("")}</div>`;
        const cabecalho = `<div class="pq-linha pq-cabecalho">${colunas.map((s) => `
            <div class="pq-titulo-coluna sit-${s}" data-situacao="${s}">
                <i class="fas ${SITUACOES[s].icone}" aria-hidden="true"></i><span>${SITUACOES[s].texto}</span>
                <span class="pq-contagem" title="${dados.get(s).total} ${dados.get(s).total === 1 ? "tarefa" : "tarefas"}">${dados.get(s).total.toLocaleString("pt-BR")}</span>
                ${s === "C" ? '<small class="pq-nota" title="Concluídas nos últimos 30 dias">30 dias</small>' : ""}
            </div>`).join("")}</div>`;
        const corpo = listaRaias.map((raia) => {
            const celulas = colunas.map((s) => {
                const lista = dados.get(s).lista.filter((t) => !temRaias || chaveRaia(t) === raia.chave);
                return `<div class="pq-celula" data-situacao="${s}" aria-label="${escapar(SITUACOES[s].texto)}">
                    ${lista.length ? lista.map((t) => cartao(t, arrastavel)).join("") : `<div class="pq-vazio">${temRaias ? "" : "Nenhuma tarefa"}</div>`}</div>`;
            }).join("");
            const qtd = temRaias ? colunas.reduce((soma, s) => soma + dados.get(s).lista.filter((t) => chaveRaia(t) === raia.chave).length, 0) : 0;
            return `${temRaias ? `<div class="pq-raia-titulo"><span>${escapar(raia.titulo)}</span> <span class="pq-contagem">${qtd}</span></div>` : ""}
                <div class="pq-linha pq-raia">${celulas}</div>`;
        }).join("");
        const rodape = colunas.some((s) => dados.get(s).lista.length < dados.get(s).total)
            ? `<div class="pq-linha pq-rodape">${colunas.map((s) => {
                const d = dados.get(s);
                const faltam = d.total - d.lista.length;
                return `<div data-situacao="${s}">${faltam > 0 ? `<button type="button" class="btn btn-sm btn-light border btn-block pq-ver-mais" data-situacao="${s}">Ver mais (${faltam.toLocaleString("pt-BR")} ${faltam === 1 ? "restante" : "restantes"})</button>` : ""}</div>`;
            }).join("")}</div>` : "";
        const vazio = !porId.size ? '<div class="pq-sem-tarefas text-muted">Nenhuma tarefa com os filtros atuais.</div>' : "";
        $c.html(`${abas}${vazio}<div class="pq-quadro" data-ativa="${ativa}" style="--pq-colunas:${colunas.length}">${cabecalho}${corpo}${rodape}</div>`);
        if (destaque) destacar(destaque);
    }

    function destacar(id) {
        destaque = id ? String(id) : null;
        $c.find(".pq-cartao.ativo").removeClass("ativo");
        if (destaque) $c.find(`.pq-cartao[data-id="${CSS.escape(destaque)}"]`).addClass("ativo");
    }

    // ---------------------------------------------------------------- abas (celular), clique e teclado
    $c.on("click", ".pq-aba", function () {
        ativa = String($(this).data("situacao"));
        $c.find(".pq-aba").attr("aria-selected", function () { return String($(this).data("situacao") === ativa); });
        $c.find(".pq-quadro").attr("data-ativa", ativa);
    });
    $c.on("click", ".pq-ver-mais", function () { verMais(String($(this).data("situacao"))); });
    const foraDoMenu = (e) => !$(e.target).closest(".pq-cartao-menu, a, button").length;
    $c.on("click", ".pq-cartao", function (e) {
        if (!foraDoMenu(e)) return;
        const id = String($(this).data("id"));
        destacar(id);
        abrirPrevia(id);
    });
    $c.on("dblclick", ".pq-cartao", function (e) {
        if (foraDoMenu(e)) abrirTarefa(String($(this).data("id")));
    });
    $c.on("keydown", ".pq-cartao", function (e) {
        if (e.target !== this) return;
        if (e.key === "Enter" || e.key === " ") {
            // Enter no cartão abre a prévia (com a prévia aberta, o Enter da página abriria a tarefa)
            e.preventDefault();
            e.stopPropagation();
            const id = String($(this).data("id"));
            destacar(id);
            abrirPrevia(id);
        }
    });

    // ---------------------------------------------------------------- arrastar entre colunas
    let arrastando = null; // { id, origem: elemento pai, proximo: irmão seguinte }
    $c.on("dragstart", ".pq-cartao", function (e) {
        const ev = e.originalEvent;
        arrastando = { id: String($(this).data("id")), origem: this.parentNode, proximo: this.nextSibling, elemento: this };
        ev.dataTransfer.effectAllowed = "move";
        ev.dataTransfer.setData("text/plain", arrastando.id);
        setTimeout(() => $(this).addClass("arrastando"));
        $c.addClass("pq-arrastando");
    });
    $c.on("dragend", ".pq-cartao", function () {
        $(this).removeClass("arrastando");
        $c.removeClass("pq-arrastando").find(".pq-celula.alvo").removeClass("alvo");
    });
    const situacaoDe = (el) => String($(el).data("situacao"));
    $c.on("dragover", ".pq-celula", function (e) {
        if (!arrastando) return;
        const t = porId.get(arrastando.id);
        if (!t || situacaoDe(this) === t.situacao) return;
        e.preventDefault();
        e.originalEvent.dataTransfer.dropEffect = "move";
        $(this).addClass("alvo");
    });
    $c.on("dragleave", ".pq-celula", function (e) {
        if (!this.contains(e.originalEvent.relatedTarget)) $(this).removeClass("alvo");
    });
    $c.on("drop", ".pq-celula", async function (e) {
        e.preventDefault();
        $(this).removeClass("alvo");
        const ida = arrastando;
        arrastando = null;
        if (!ida) return;
        const t = porId.get(ida.id);
        const nova = situacaoDe(this);
        if (!t || nova === t.situacao) return;
        const voltar = () => {
            if (ida.origem && ida.origem.isConnected) ida.origem.insertBefore(ida.elemento, ida.proximo && ida.proximo.parentNode === ida.origem ? ida.proximo : null);
            $(ida.elemento).removeClass("pq-gravando");
        };
        // O cartão vai para a coluna de destino enquanto grava
        $(this).find(".pq-vazio").remove();
        this.insertBefore(ida.elemento, this.firstChild);
        $(ida.elemento).addClass("pq-gravando");
        if (nova === "X") {
            const ok = await Swal.fire({ icon: "question", title: "Cancelar a tarefa?", text: "A tarefa fica na lista como cancelada e não entra no % concluído.", showCancelButton: true, confirmButtonText: "Cancelar a tarefa", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
            if (!ok.isConfirmed) return voltar();
        }
        const r = await gravarComEncerramento((extras) => api_requisicao("PUT", `/projeto_tarefa/${encodeURIComponent(t.id)}/situacao`, { situacao: nova, versao: t.versao, ...extras }));
        if (r.cancelado) return voltar();
        if (!r.ok) {
            voltar();
            await avisarErroApi(r, "Não foi possível mudar a situação");
            if (r.status === 409) recarregar();
            return;
        }
        toastr["success"](`Situação: ${SITUACOES[nova].texto.toLowerCase()}.`, `Tarefa ${t.id}`);
        if (nova !== ativa && celular()) ativa = nova;
        await recarregar();
        if (aoMudar) aoMudar(t.id);
    });

    // Celular ⇄ desktop: liga/desliga o arrastar
    const mq = window.matchMedia("(max-width: 767.98px)");
    const aoTrocarTamanho = () => { if (dados.size && $c.is(":visible")) desenhar(); };
    if (mq.addEventListener) mq.addEventListener("change", aoTrocarTamanho);

    return {
        recarregar,
        buscar: (id) => porId.get(String(id)) || null,
        destacar,
        ids: () => [...$c.find(".pq-cartao")].map((el) => String(el.dataset.id)),
    };
}
