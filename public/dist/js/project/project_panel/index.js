import {
    escapar, brl, inteiro, num, pct, dataBr, hoje, iso, MESES, base, cartao, cartaoBloqueado,
    ligarSegmentos, marcarSegmento, carregarEmpresas, lerSalvos, guardarSalvos, consultar,
} from "../../helpers/tela_inicial.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaProjeto } from "../../helpers/buscas/financeiro.js";
import { linkPermitido } from "../../helpers/permissao.js";
import { corParaHex } from "../../general/status/utils/cores.js";
import { ligarAcoesProjeto, itensMenu, lembrar } from "../../financial/projects/utils/acoes.js";
import { desenharGraficos } from "./utils/graficos.js";
import { montarSecoes, ligarSecoes } from "./utils/secoes.js";
import { ligarExportacao } from "./utils/exportacao.js";
import { carregarPortal } from "./utils/portal.js";
import { SAUDE, seloSaude } from "../projeto_saude.js";

/*
 * Projetos > Consultas > Painel do projeto (proposta e contrato em ../api/docs/projetos/painel_projeto_proposta.md).
 * Um projeto por vez, escolhido pela busca compartilhada (Meus projetos / Todos, inativos), pelos recentes
 * (localStorage, só conveniência) ou por ?projeto=ID (&inicio=&fim=&empresa=; a URL acompanha a escolha).
 * Uma consulta, GET /projeto/:id/analise: faixa do projeto, andamento, resultado, "no período" (quando há período),
 * séries mensais e previsto × realizado; as seções carregam à parte (utils/secoes.js). Todo número vem pronto da API.
 * Bloco sem a permissão da tela de origem vem { bloqueado, mensagem }: o cartão mostra o cadeado (nunca some).
 * Período: projeto inteiro (padrão), mês ou ano (com ‹ › para navegar) ou datas livres; projeto, período e empresa
 * ficam no sessionStorage ao voltar para a tela. Exportar (PDF/XLSX, 1023.05): utils/exportacao.js.
 */

const CHAVE = "painel_projeto_filtros";
const CHAVE_RECENTES = "painel_projeto_recentes";
const MAX_RECENTES = 8;
const PERIODOS = ["todo", "mes", "ano", "personalizado"];
const agora = new Date();
const filtros = {
    projeto: null, periodo: "todo", mes: `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`, ano: agora.getFullYear(),
    inicio: "", fim: "", empresa: "",
};
let dados = null;
let pedido = 0;

const bloqueado = (x) => !!(x && x.bloqueado);
const vazio = (v) => v === null || v === undefined;
const moeda = (v) => (vazio(v) ? "—" : brl(v));
const plural = (n, um, varios) => `${inteiro(n)} ${Number(n) === 1 ? um : varios}`;
const horas = (v) => `${num(v, 1)} h`;
const PAPEL = { responsavel: "Você é o responsável", interessado: "Você é interessado", ambos: "Você é o responsável e interessado" };
/** Linha do cartão com o cadeado: parte do número depende de um bloco sem permissão (o clique mostra o caminho). */
const linhaBloqueio = (x, texto) => (bloqueado(x) ? { html: `<button type="button" class="ti-kpi-bloqueado" data-aviso="${escapar(x.mensagem)}"><i class="fas fa-lock mr-1" aria-hidden="true"></i>${texto}</button>` } : null);
const ORIGEM = { planejamento: "do planejamento do cadastro", faturamento_estimado: "do faturamento estimado do cadastro", atividades: "da soma das atividades" };

// ---------- Período ----------

const ultimoDia = (a, m) => new Date(a, m, 0).getDate(); // m: 1-12
function periodoAtual() {
    if (filtros.periodo === "mes") {
        const [a, m] = filtros.mes.split("-").map(Number);
        return { inicio: `${filtros.mes}-01`, fim: `${filtros.mes}-${String(ultimoDia(a, m)).padStart(2, "0")}` };
    }
    if (filtros.periodo === "ano") return { inicio: `${filtros.ano}-01-01`, fim: `${filtros.ano}-12-31` };
    if (filtros.periodo === "personalizado" && filtros.inicio && filtros.fim && filtros.inicio <= filtros.fim) return { inicio: filtros.inicio, fim: filtros.fim };
    return null;
}

/** Período vindo da URL: mês inteiro e ano inteiro viram "Mês"/"Ano" (com a navegação); o resto, datas livres. */
function periodoDaUrl(inicio, fim) {
    if (!inicio || !fim || inicio > fim) return;
    const [a, m] = inicio.split("-").map(Number);
    if (inicio.endsWith("-01-01") && fim === `${a}-12-31`) { filtros.periodo = "ano"; filtros.ano = a; return; }
    if (inicio.endsWith("-01") && fim === `${inicio.slice(0, 7)}-${String(ultimoDia(a, m)).padStart(2, "0")}`) { filtros.periodo = "mes"; filtros.mes = inicio.slice(0, 7); return; }
    Object.assign(filtros, { periodo: "personalizado", inicio, fim });
}

function navegar(passo) {
    if (filtros.periodo === "mes") {
        const [a, m] = filtros.mes.split("-").map(Number);
        const d = new Date(a, m - 1 + passo, 1);
        filtros.mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    } else if (filtros.periodo === "ano") filtros.ano += passo;
}

function desenharPeriodo() {
    marcarSegmento(".pp-periodo", "periodo", filtros.periodo);
    const navega = filtros.periodo === "mes" || filtros.periodo === "ano";
    $("#pp_navegar").prop("hidden", !navega);
    $("#pp_rotulo_navegar").text(filtros.periodo === "ano" ? "Ano" : "Mês");
    if (filtros.periodo === "mes") $("#pp_navegar_texto").text(`${MESES[Number(filtros.mes.slice(5, 7)) - 1]}/${filtros.mes.slice(0, 4)}`);
    if (filtros.periodo === "ano") $("#pp_navegar_texto").text(String(filtros.ano));
    $("#pp_datas").prop("hidden", filtros.periodo !== "personalizado");
    $("#pp_inicio").val(filtros.inicio);
    $("#pp_fim").val(filtros.fim);
}

function consulta() {
    const p = new URLSearchParams();
    const per = periodoAtual();
    if (per) { p.set("inicio", per.inicio); p.set("fim", per.fim); }
    if (filtros.empresa) p.set("empresa", filtros.empresa);
    return p;
}

/** Endereço da tela com o projeto e o filtro atual (dá para salvar ou mandar o link). */
function atualizarUrl() {
    const q = new URLSearchParams(filtros.projeto ? { projeto: filtros.projeto } : {});
    consulta().forEach((v, k) => q.set(k, v));
    try { history.replaceState(null, "", `${location.pathname}${q.toString() ? `?${q}` : ""}`); } catch (e) { /* sem history */ }
}

// ---------- Recentes ----------

function lerRecentes() {
    try { return (JSON.parse(localStorage.getItem(CHAVE_RECENTES) || "[]") || []).filter((c) => Number(c) > 0).slice(0, MAX_RECENTES); } catch (e) { return []; }
}
function guardarRecente(codigo) {
    const lista = [Number(codigo), ...lerRecentes().filter((c) => Number(c) !== Number(codigo))].slice(0, MAX_RECENTES);
    try { localStorage.setItem(CHAVE_RECENTES, JSON.stringify(lista)); } catch (e) { /* armazenamento indisponível */ }
}

async function desenharRecentes() {
    const codigos = lerRecentes();
    if (!codigos.length) return $("#pp_recentes").html("");
    const r = await consultar(`/projeto/?${new URLSearchParams({ codigos: codigos.join(","), ativo: "todos", limit: MAX_RECENTES, offset: 0 })}`);
    const lista = r.ok && r.dados && Array.isArray(r.dados.data) ? r.dados.data : [];
    if (!lista.length) return $("#pp_recentes").html("");
    $("#pp_recentes").html(`<span class="ti-rotulo">Recentes</span>${lista.map((p) => `<button type="button" class="pp-recente" data-projeto="${escapar(p.id_projeto)}"
        aria-pressed="${Number(p.id_projeto) === Number(filtros.projeto)}" title="${escapar(`${p.id_projeto} - ${p.descricao}`)}">${escapar(p.descricao || `Projeto ${p.id_projeto}`)}</button>`).join("")}`);
}

// ---------- Sem projeto: Meus projetos ----------

async function desenharMeus() {
    $("#pp_meus").html('<p class="ti-sub"><i class="fas fa-spinner fa-spin mr-1" aria-hidden="true"></i> Carregando…</p>');
    const r = await consultar(`/projeto/?${new URLSearchParams({ meus: 1, ativo: "S", limit: 10, offset: 0 })}`);
    if (!r.ok) {
        if (r.status === 403) return $("#pp_meus").html(`<p class="ti-vazio"><i class="fas fa-lock mr-1"></i> Sem permissão para consultar projetos. <button type="button" class="ti-kpi-bloqueado" data-aviso="${escapar(r.mensagem)}">Ver o caminho da permissão</button></p>`);
        return $("#pp_meus").html('<p class="ti-vazio">Não foi possível carregar os seus projetos agora.</p>');
    }
    const lista = (r.dados && r.dados.data) || [];
    if (!lista.length) return $("#pp_meus").html('<p class="ti-vazio">Você não é responsável nem interessado em nenhum projeto ativo. Use "Buscar projeto" para escolher qualquer projeto.</p>');
    $("#pp_meus").html(`<ul class="ti-projetos">${lista.map((p) => `<li class="ti-proj">
        <div class="ti-proj-topo"><button type="button" class="ti-proj-nome pp-escolher-projeto" data-projeto="${escapar(p.id_projeto)}">${escapar(p.descricao || `Projeto ${p.id_projeto}`)}</button>
        ${p.nome_status ? `<span class="ti-selo ti-selo-neutro"><span class="ti-status-cor"${vazio(p.cor_status) ? "" : ` style="background:${corParaHex(p.cor_status)}"`}></span>${escapar(p.nome_status)}</span>` : '<span class="ti-selo ti-selo-aviso">Sem status</span>'}
        ${p.atrasado === "S" ? `<span class="ti-selo ti-selo-alerta">${plural(p.dias_atraso, "dia", "dias")} de atraso</span>` : ""}</div>
        <span class="ti-sub">Cód. ${escapar(p.id_projeto)}${p.nome_cliente ? ` · ${escapar(p.nome_cliente)}` : ""} · ${escapar(PAPEL[p.papel] || "")}${p.data_fim_estimado ? ` · fim estimado ${dataBr(p.data_fim_estimado)}` : ""}</span>
    </li>`).join("")}</ul>`);
}

// ---------- Faixa do projeto ----------

function seloStatus(status) {
    if (!status) return '<span class="ti-selo ti-selo-aviso">Sem status</span>';
    const cor = vazio(status.cor) ? "" : ` style="background:${corParaHex(status.cor)}"`;
    return `<span class="ti-selo ti-selo-neutro"><span class="ti-status-cor"${cor}></span>${escapar(status.nome || `Status ${status.codigo}`)}</span>`;
}

function desenharFaixa(d) {
    const p = d.projeto;
    const prazo = (d.andamento && d.andamento.prazo) || {};
    const z = p.prazos || {};
    const selos = [seloStatus(p.status)];
    if (prazo.situacao === "atrasado" || z.atrasado) selos.push(`<span class="ti-selo ti-selo-alerta">Atrasado ${plural(prazo.dias_atraso || z.dias_atraso, "dia", "dias")}</span>`);
    else if (prazo.situacao === "concluido") selos.push('<span class="ti-selo pp-selo-ok">Concluído</span>');
    else if (prazo.situacao === "nao_iniciado") selos.push('<span class="ti-selo ti-selo-aviso">Não iniciado</span>');
    if (p.ativo === "N") selos.push('<span class="ti-selo ti-selo-aviso">Inativo</span>');
    if (p.papel && PAPEL[p.papel]) selos.push(`<span class="ti-selo ti-selo-neutro" title="Seu papel neste projeto"><i class="fas ${p.papel === "interessado" ? "fa-eye" : "fa-user-check"}" aria-hidden="true"></i>${PAPEL[p.papel]}</span>`);

    const dado = (rotulo, valor, detalhe = "") => (valor ? `<div><dt>${rotulo}</dt><dd>${valor}${detalhe ? `<span class="ti-sub">${detalhe}</span>` : ""}</dd></div>` : "");
    const c = p.cliente;
    const r = p.responsavel;
    const vinc = (v) => (v ? escapar(v.nome || v.descricao || `Cód. ${v.codigo}`) : "");
    const periodo = (a, b) => [dataBr(a), dataBr(b)].filter(Boolean).join(" a ") || "—";

    // Barra de tempo: % do prazo decorrido (pode passar de 100%: atrasado)
    let barra = "";
    if (!vazio(prazo.percentual)) {
        const largura = Math.max(0, Math.min(100, Number(prazo.percentual)));
        const texto = prazo.situacao === "concluido" ? `concluído em ${dataBr(z.fim_real)}`
            : prazo.situacao === "atrasado" ? `${plural(prazo.dias_atraso, "dia", "dias")} além do fim estimado`
            : prazo.situacao === "nao_iniciado" ? "ainda não começou" : `${plural(prazo.dias_restantes, "dia restante", "dias restantes")}`;
        barra = `<div class="pp-tempo" title="${pct(prazo.percentual)} do prazo decorrido">
            <div class="pp-tempo-texto"><span>Prazo: <b>${inteiro(prazo.dias_decorridos)}</b> de ${plural(prazo.dias_previstos, "dia", "dias")} (${pct(prazo.percentual)})</span><span class="${prazo.situacao === "atrasado" ? "ti-atraso" : ""}">${texto}</span></div>
            <div class="ti-progresso pp-tempo-barra${prazo.situacao === "atrasado" ? " pp-tempo-atrasado" : ""}"><span style="width:${largura}%"></span></div>
            <div class="pp-tempo-texto ti-sub"><span>${dataBr(prazo.inicio)}</span><span>${dataBr(prazo.fim)}</span></div>
        </div>`;
    } else barra = '<p class="ti-sub mb-0">Sem prazo: informe o início e o fim estimados no cadastro para acompanhar o tempo.</p>';

    const menu = itensMenu({ id_projeto: p.codigo, descricao: p.descricao }, { semPainel: true });
    $("#pp_faixa").html(`
        <div class="pp-faixa-topo">
            <div class="pp-faixa-titulo">
                <h2>${escapar(p.descricao || `Projeto ${p.codigo}`)}</h2>
                <div class="pp-selos">${selos.join("")}</div>
                <span class="ti-sub">Cód. ${escapar(p.codigo)}${p.data_cadastro ? ` · cadastrado em ${dataBr(p.data_cadastro)}` : ""}${p.data_aprovacao ? ` · aprovado em ${dataBr(p.data_aprovacao)}` : ""}</span>
            </div>
            <div class="pp-faixa-acoes">
                <a class="ti-link-acao" href="${base()}/project/projects/view/${encodeURIComponent(p.codigo)}"><i class="fas fa-external-link-alt mr-1" aria-hidden="true"></i>Abrir cadastro</a>
                <a class="ti-link-acao" ${linkPermitido(`${base()}/project/projects/edit/${encodeURIComponent(p.codigo)}`, "alterar")}><i class="fas fa-pen mr-1" aria-hidden="true"></i>Editar</a>
                <div class="dropdown ti-dropdown">
                    <button type="button" class="ti-link-acao dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1" aria-hidden="true"></i>Mais ações</button>
                    <div class="dropdown-menu dropdown-menu-right menu-acoes-registro">${menu}</div>
                </div>
            </div>
        </div>
        <dl class="pp-faixa-dados">
            ${dado("Cliente", c ? escapar(c.fantasia || c.nome) : "—", c ? [c.fantasia && c.nome && c.fantasia !== c.nome ? escapar(c.nome) : "", c.cidade ? escapar(`${c.cidade}/${c.uf || ""}`) : ""].filter(Boolean).join(" · ") : "")}
            ${dado("Responsável", r ? escapar(r.nome || `Colaborador ${r.codigo}`) : "Sem responsável", r ? escapar(r.celular || r.telefone || "") : "")}
            ${dado("Centro de custo", vinc(p.centro_custo))}
            ${dado("Fornecedor", vinc(p.fornecedor))}
            ${dado("Estimado", periodo(z.inicio_estimado, z.fim_estimado))}
            ${dado("Real", periodo(z.inicio_real, z.fim_real))}
        </dl>
        ${barra}`);
    lembrar({ codigo: p.codigo, descricao: p.descricao });
}

// ---------- Andamento: saúde, avanço, atrasos, próximo marco e linha de base (etapa 6) ----------

const dias = (n) => plural(Math.abs(Number(n) || 0), "dia", "dias");
const linkTarefa = (id, texto) => (vazio(id) ? `<span class="pp-nome">${escapar(texto)}</span>`
    : `<a href="${base()}/project/tasks/view/${encodeURIComponent(id)}" title="${escapar(texto)}">${escapar(texto)}</a>`);
const sinalDias = (n) => (Number(n) > 0 ? `+${dias(n)}` : Number(n) < 0 ? `−${dias(n)}` : "no dia");

/** Saúde, Avanço × tempo (físico e financeiro), Atrasos, Próximo marco e Desvio da linha de base. Campo ausente: não mostra. */
function cartoesSaude(a, codigo) {
    const cards = [];
    let saude = null;
    const s = a.saude;
    if (s && SAUDE[s.situacao]) {
        const motivos = (Array.isArray(s.motivos) && s.motivos.length ? s.motivos : [s.motivo]).filter(Boolean);
        saude = (cartao(SAUDE[s.situacao].icone, "Saúde", `<span class="pp-saude-valor">${seloSaude(s.situacao, s.motivo, motivos)}</span>`, [
            s.motivo ? { html: escapar(s.motivo) } : null,
            motivos.length > 1 ? { html: `+ ${plural(motivos.length - 1, "outro motivo", "outros motivos")}`, dica: motivos.join(" · ") } : null,
        ], motivos.length ? `Motivos: ${motivos.join(" · ")}` : SAUDE[s.situacao].dica));
    }

    // Avanço × tempo: físico pelas tarefas (ou pelas atividades) × prazo decorrido, e o financeiro
    const av = a.avanco || {};
    const fin = a.financeiro;
    if (vazio(av.financeiro) && fin && !vazio(fin.percentual)) av.financeiro = fin.percentual;
    const pelo = av.base === "tarefas" ? "pelas tarefas" : av.base === "atividades" ? "pelas atividades" : "";
    const linhaFin = !vazio(av.financeiro)
        ? { html: `financeiro <b>${pct(av.financeiro)}</b>${fin && !vazio(fin.custo_realizado) ? ` · ${brl(fin.custo_realizado)} de ${moeda(fin.custo_estimado)}` : ""}`, classe: Number(av.financeiro) > 100 ? "ti-desce" : "ti-neutro" }
        : fin && !vazio(fin.custo_realizado) ? { html: `custo realizado ${brl(fin.custo_realizado)} (sem custo estimado)` } : null;
    const linhaMo = fin && !vazio(fin.mao_obra_realizada) ? { html: `mão de obra ${brl(fin.mao_obra_realizada)} de ${moeda(fin.mao_obra_prevista)}` } : null;
    if (vazio(av.fisico) && bloqueado(a.atividades) && av.base !== "tarefas") cards.push(cartaoBloqueado("fa-running", "Avanço × tempo", a.atividades.mensagem));
    else if (vazio(av.fisico)) cards.push(cartao("fa-running", "Avanço × tempo", "—", [{ html: "sem tarefas nem atividades para medir o avanço" }, linhaFin, linhaMo]));
    else if (vazio(av.tempo)) cards.push(cartao("fa-running", "Avanço físico", pct(av.fisico), [{ html: `${pelo ? `${pelo} · ` : ""}sem prazo para comparar` }, linhaFin, linhaMo]));
    else cards.push(cartao("fa-running", "Avanço × tempo", `${pct(av.fisico)} <small class="pp-kpi-menor">× ${pct(av.tempo)}</small>`, [
        av.abaixo_do_previsto ? { classe: "ti-desce", html: `<b>abaixo do previsto</b> (${num(Math.abs(av.diferenca), 1)} p.p.)` } : { classe: "ti-sobe", html: "<b>no ritmo do prazo</b>" },
        { html: `físico ${pelo || ""} × prazo decorrido` },
        linhaFin, linhaMo,
    ], `Avanço físico ${pelo ? `${pelo} ` : ""}(ponderado pelas horas previstas) comparado com o % do prazo já decorrido; financeiro: custo realizado ÷ custo estimado`));

    // Atrasos: tarefas vencidas e marcos perdidos (os nomes só para quem vê as tarefas do projeto)
    const at = a.atrasos;
    if (at) {
        const tv = Number(at.tarefas_vencidas) || 0;
        const mv = Number(at.marcos_vencidos) || 0;
        if (!tv && !mv) cards.push(cartao("fa-hourglass-end", "Atrasos", "0", [{ classe: "ti-sobe", html: "nenhuma tarefa vencida nem marco perdido" }]));
        else {
            const lista = Array.isArray(at.lista) ? at.lista.slice(0, 5) : [];
            const nomes = lista.length ? { html: `<ul class="pp-lista-curta">${lista.map((t) => `<li>${t.tipo === "M" ? '<i class="fas fa-flag mr-1" aria-hidden="true" title="Marco"></i>' : ""}${linkTarefa(t.id, t.titulo || `Tarefa ${t.id}`)}<span class="pp-dias">${dias(t.dias)}</span></li>`).join("")}</ul>` } : null;
            const resto = Array.isArray(at.lista) && at.lista.length > lista.length ? { html: `+ ${inteiro(at.lista.length - lista.length)} na lista de tarefas` } : null;
            cards.push(cartao("fa-hourglass-end", "Atrasos", `${inteiro(tv + mv)}`, [
                { classe: "ti-desce", html: `${plural(tv, "tarefa vencida", "tarefas vencidas")} · ${plural(mv, "marco perdido", "marcos perdidos")}` },
                nomes, resto,
                at.lista === null ? { html: "sem permissão para ver os nomes das tarefas" } : null,
            ], "Tarefas com o fim previsto vencido e não concluídas; marcos com a data vencida em aberto"));
        }
    }

    // Próximo marco
    if (a.proximo_marco !== undefined) {
        const m = a.proximo_marco;
        if (!m) cards.push(cartao("fa-flag", "Próximo marco", "—", [{ html: "nenhum marco em aberto" }]));
        else cards.push(cartao("fa-flag", "Próximo marco", dataBr(m.data) || "—", [
            m.titulo ? { html: linkTarefa(m.id, m.titulo) } : { html: "sem permissão para ver o nome" },
            vazio(m.dias) ? null : Number(m.dias) < 0 ? { classe: "ti-desce", html: `<b>${dias(m.dias)}</b> vencido` }
                : { classe: Number(m.dias) <= 7 ? "ti-neutro" : "ti-sobe", html: Number(m.dias) === 0 ? "<b>hoje</b>" : `em <b>${dias(m.dias)}</b>` },
        ], "O marco em aberto com a data mais próxima"));
    }

    // Desvio da linha de base (fim do projeto e marcos × a última linha de base)
    if (a.linha_base !== undefined) {
        const lb = a.linha_base;
        const link = `<a class="ti-link-acao" href="${base()}/project/schedule?projeto=${encodeURIComponent(codigo)}"><i class="fas fa-stream mr-1" aria-hidden="true"></i>Ver no cronograma</a>`;
        if (!lb) cards.push(cartao("fa-ruler-horizontal", "Desvio da linha de base", "—", [{ html: "nenhuma linha de base gravada" }, { html: link }]));
        else {
            const marcos = Array.isArray(lb.marcos) ? lb.marcos.filter((x) => Number(x.desvio_dias)) : [];
            const d = Number(lb.desvio_fim_dias);
            cards.push(cartao("fa-ruler-horizontal", "Desvio da linha de base", vazio(lb.desvio_fim_dias) ? "—" : `<span class="${d > 0 ? "ti-atraso" : ""}">${sinalDias(d)}</span>`, [
                { html: `fim do projeto · linha de base ${escapar(lb.numero ?? "")}${lb.descricao ? ` (${escapar(lb.descricao)})` : ""}${lb.data ? ` de ${dataBr(lb.data)}` : ""}` },
                marcos.length ? { classe: "ti-desce", html: `${plural(marcos.length, "marco deslocado", "marcos deslocados")}`, dica: marcos.map((x) => `${x.titulo || "Marco"}: ${sinalDias(x.desvio_dias)}`).join(" · ") } : null,
                { html: link },
            ], "Diferença entre o fim previsto hoje e o fim gravado na última linha de base (positivo = depois)"));
        }
    }
    return { saude, cards };
}

// ---------- Andamento ----------

function desenharAndamento(d) {
    const a = d.andamento;
    const pz = a.prazo || {};
    const extras = cartoesSaude(a, d.projeto.codigo);
    const cards = extras.saude ? [extras.saude] : [];
    if (vazio(pz.percentual)) cards.push(cartao("fa-calendar-alt", "Prazo", "Sem prazo", [{ html: "sem início ou fim estimado no cadastro" }]));
    else cards.push(cartao("fa-calendar-alt", "Prazo decorrido", pct(pz.percentual), [
        { html: `${inteiro(pz.dias_decorridos)} de ${plural(pz.dias_previstos, "dia", "dias")}` },
        pz.situacao === "atrasado" ? { classe: "ti-desce", html: `<b>${plural(pz.dias_atraso, "dia", "dias")}</b> de atraso` }
            : pz.situacao === "concluido" ? { classe: "ti-sobe", html: "<b>concluído</b>" }
            : pz.situacao === "nao_iniciado" ? { html: "não iniciado" } : { html: `${plural(pz.dias_restantes, "dia restante", "dias restantes")}` },
    ], "Dias do início (real ou estimado) até hoje, sobre os dias previstos até o fim estimado"));

    if (bloqueado(a.atividades)) cards.push(cartaoBloqueado("fa-tasks", "Atividades", a.atividades.mensagem));
    else if (!a.atividades || !Number(a.atividades.total)) cards.push(cartao("fa-tasks", "Atividades", "0", [{ html: "nenhuma atividade cadastrada" }]));
    else cards.push(cartao("fa-tasks", "Atividades concluídas", `${inteiro(a.atividades.concluidas)} de ${inteiro(a.atividades.total)}`, [
        { html: `${pct(a.atividades.percentual_concluido)} concluído` },
        { html: `${inteiro(a.atividades.em_andamento)} em andamento · ${inteiro(a.atividades.nao_iniciadas)} não iniciada(s)` },
        Number(a.atividades.vencidas) ? { classe: "ti-desce", html: `<b>${plural(a.atividades.vencidas, "vencida", "vencidas")}</b>` } : null,
    ], "Atividades do projeto pelo fim real (concluídas) e pelo início real (em andamento)"));

    cards.push(...extras.cards);

    const e = a.esforco || {};
    if (!Number(e.estimado) && !Number(e.real)) cards.push(cartao("fa-user-clock", "Esforço", "—", [{ html: "sem esforço informado no cadastro" }]));
    else cards.push(cartao("fa-user-clock", "Esforço real", horas(e.real), [
        { html: `estimado ${horas(e.estimado)}${vazio(e.percentual) ? "" : ` · ${pct(e.percentual)}`}` },
        Number(e.diferenca) > 0 ? { classe: "ti-desce", html: `<b>${horas(e.diferenca)}</b> acima do estimado` } : null,
    ], "Esforço estimado e real informados no cadastro do projeto"));

    // Horas apontadas (Horas > Apontamentos): calculadas dos lançamentos, sem as rejeitadas
    const h = a.horas;
    if (h) cards.push(cartao("fa-stopwatch", "Horas apontadas", horas(h.apontadas), [
        { html: h.previstas ? `previstas ${horas(h.previstas)}${vazio(h.percentual) ? "" : ` · <b>${pct(h.percentual)}</b>`}` : "sem horas previstas nas tarefas" },
        h.previstas && Number(h.apontadas) > Number(h.previstas) ? { classe: "ti-desce", html: `<b>${horas(h.apontadas - h.previstas)}</b> acima do previsto` } : null,
        h.aprovacao && Number(h.aguardando_aprovacao) ? { classe: "ti-neutro", html: `<b>${horas(h.aguardando_aprovacao)}</b> aguardando aprovação` } : null,
        { html: `${plural(h.pessoas, "pessoa", "pessoas")} · ${horas(h.faturaveis)} faturáveis` },
    ], "Horas lançadas em Horas > Apontamentos (sem as rejeitadas), comparadas com as horas previstas das tarefas"));

    if (bloqueado(a.ops)) cards.push(cartaoBloqueado("fa-industry", "Ordens de produção", a.ops.mensagem));
    else cards.push(cartao("fa-industry", "OPs abertas", inteiro(a.ops.abertas), [
        Number(a.ops.atrasadas) ? { classe: "ti-desce", html: `<b>${plural(a.ops.atrasadas, "atrasada", "atrasadas")}</b>` } : null,
        { html: `${inteiro(a.ops.encerradas)} encerrada(s) · ${inteiro(a.ops.total)} no total` },
    ], "Ordens de produção dos pedidos de origem do projeto"));

    if (bloqueado(a.a_faturar)) cards.push(cartaoBloqueado("fa-file-invoice", "A faturar", a.a_faturar.mensagem));
    else cards.push(cartao("fa-file-invoice", "Pedidos a faturar", brl(a.a_faturar.valor), [
        { html: plural(a.a_faturar.quantidade, "pedido aprovado", "pedidos aprovados") },
        { html: `${plural(a.a_faturar.orcamentos_em_aberto, "orçamento", "orçamentos")} em aberto · ${brl(a.a_faturar.valor_orcamentos_em_aberto)}` },
    ], "Pedidos aprovados ainda não faturados e orçamentos em aberto"));
    $("#pp_andamento").html(cards.join(""));
}

// ---------- Resultado ----------

function desenharResultado(d) {
    const r = d.resultado;
    const cards = [];
    const rec = r.receita || {};
    const est = rec.estimada || {};
    cards.push(cartao("fa-hand-holding-usd", "Receita recebida", moeda(rec.recebida), [
        { html: `estimada ${moeda(est.valor)}${vazio(rec.percentual_recebido) ? "" : ` · <b>${pct(rec.percentual_recebido)}</b> recebido`}` },
        { html: `vendida ${moeda(rec.vendida)} · faturada ${moeda(rec.faturada)}` },
        { html: `a receber ${moeda(rec.a_receber)}` },
        linhaBloqueio(r.receber, "recebido: sem permissão"), linhaBloqueio(r.vendas, "vendido e faturado: sem permissão"),
    ], est.origem ? `Receita estimada ${ORIGEM[est.origem] || ""}. Vendida: pedidos aprovados e faturados; faturada: notas de venda; recebida: valor pago dos títulos.` : "Sem receita estimada no cadastro nem nas atividades"));

    const cu = r.custo || {};
    const cest = cu.estimado || {};
    cards.push(cartao("fa-money-bill-wave", "Custo pago", moeda(cu.pago), [
        { html: `estimado ${moeda(cest.valor)}${vazio(cu.percentual_consumido) ? "" : ` · <b>${pct(cu.percentual_consumido)}</b> consumido`}` },
        { html: `a pagar ${moeda(cu.a_pagar)}${Number(cu.informado) ? ` · informado ${brl(cu.informado)}` : ""}` },
        Number(cu.estouro) > 0 ? { classe: "ti-desce", html: `<b>${brl(cu.estouro)}</b> acima do estimado` } : null,
        linhaBloqueio(r.pagar, "pago e a pagar: sem permissão"),
    ], `${cest.origem ? `Custo estimado ${ORIGEM[cest.origem] || ""}. ` : ""}Pago: valor pago dos títulos do contas a pagar; "informado" é o custo real digitado no cadastro.`));

    const mo = r.mao_de_obra;
    if (bloqueado(mo)) cards.push(cartaoBloqueado("fa-hard-hat", "Mão de obra", mo.mensagem));
    else if (mo) cards.push(cartao("fa-hard-hat", "Mão de obra", brl(mo.valor), [
        { html: `custo das horas apontadas (${horas(d.andamento.horas ? d.andamento.horas.apontadas : 0)})` },
        Number(mo.horas_sem_custo) ? { classe: "ti-desce", html: `<b>${horas(mo.horas_sem_custo)}</b> sem custo/hora cadastrado` } : null,
    ], "Horas apontadas × custo/hora de cada colaborador na data do lançamento (Horas > Custo/hora da equipe); não entra na margem, que usa o pago"));

    const m = r.margem || {};
    const linhaMargem = (rotulo, x) => (x && !vazio(x.valor) ? { html: `${rotulo} ${brl(x.valor)}${vazio(x.percentual) ? "" : ` (${pct(x.percentual)})`}` } : { html: `${rotulo} —`, dica: (x && x.motivo) || "" });
    const real = m.realizada || {};
    cards.push(cartao("fa-percentage", "Margem realizada", vazio(real.valor) ? "—" : `<span class="${real.valor < 0 ? "ti-atraso" : ""}">${brl(real.valor)}</span>`, [
        vazio(real.valor) ? { html: escapar(real.motivo || "") } : { html: `${pct(real.percentual)} sobre o recebido` },
        linhaMargem("prevista", m.prevista), linhaMargem("projetada", m.projetada),
    ], "Prevista: receita estimada − custo estimado; realizada: recebido − pago; projetada: (recebido + a receber) − (pago + a pagar)"));

    if (vazio(r.saldo)) {
        const x = bloqueado(r.pagar) ? r.pagar : r.receber;
        cards.push(cartaoBloqueado("fa-balance-scale", "Saldo (recebido − pago)", (x && x.mensagem) || "Sem permissão para ver o contas a receber e o contas a pagar."));
    } else cards.push(cartao("fa-balance-scale", "Saldo (recebido − pago)", `<span class="${r.saldo < 0 ? "ti-atraso" : ""}">${brl(r.saldo)}</span>`, [
        { html: "o mesmo saldo da prévia do projeto" },
    ], "Tudo o que já foi recebido menos o que já foi pago no projeto"));

    const titulos = (x, icone, titulo, verbo) => {
        if (bloqueado(x)) return cartaoBloqueado(icone, titulo, x.mensagem);
        return cartao(icone, titulo, brl(x.aberto), [
            { classe: Number(x.vencido) > 0 ? "ti-desce" : "ti-neutro", html: `<b>${brl(x.vencido)}</b> vencido${Number(x.titulos_vencidos) ? ` (${plural(x.titulos_vencidos, "título", "títulos")})` : ""}` },
            { html: `${plural(x.titulos_abertos, "título", "títulos")} em aberto · ${verbo} ${brl(x.pago)}${x.so_os_seus ? " · só os seus" : ""}` },
            Number(x.descontos) || Number(x.acrescimos) ? { html: `descontos ${brl(x.descontos)}${vazio(x.acrescimos) ? "" : ` · juros ${brl(x.acrescimos)}`}` } : null,
        ], "Títulos sem pagamento, de qualquer vencimento");
    };
    cards.push(titulos(r.receber, "fa-file-invoice-dollar", "A receber em aberto", "recebido"));
    cards.push(titulos(r.pagar, "fa-receipt", "A pagar em aberto", "pago"));

    const v = r.vendas;
    if (bloqueado(v)) cards.push(cartaoBloqueado("fa-shopping-cart", "Vendas", v.mensagem));
    else cards.push(cartao("fa-shopping-cart", "Total vendido", brl(v.valor_vendido), [
        { html: `${plural(v.pedidos, "pedido", "pedidos")} · ${inteiro(v.faturados)} faturado(s) · ${inteiro(v.nao_faturados)} a faturar` },
        { html: `${inteiro(v.em_aberto)} orçamento(s) em aberto · ${inteiro(v.reprovados)} reprovado(s)${Number(v.cancelados) ? ` · ${inteiro(v.cancelados)} cancelado(s)` : ""}` },
        Number(v.notas) ? { html: `faturado pelas notas ${brl(v.valor_faturado_nf)}` } : null,
        Number(v.custo_faturado) ? { html: `custo do faturado ${brl(v.custo_faturado)} · margem bruta ${brl(v.margem_bruta_faturada)}` } : null,
    ], "Pedidos aprovados e faturados do projeto (sem orçamentos e cancelados)"));

    const co = r.comissoes;
    if (bloqueado(co)) cards.push(cartaoBloqueado("fa-user-tag", "Comissões", co.mensagem));
    else {
        const c = co || {};
        const pg = c.pagamento || {};
        const faturamento = c.modo === "faturamento";
        const docs = faturamento ? plural(c.notas ?? c.documentos, "nota", "notas") : plural(c.pedidos ?? c.documentos, "pedido", "pedidos");
        cards.push(cartao("fa-user-tag", faturamento ? "Comissão sobre o faturamento" : "Comissão sobre o pedido", brl(c.valor), [
            { html: `${plural(c.vendedores, "vendedor", "vendedores")} · ${docs} · base ${brl(c.base)}` },
            { html: `gerada ${brl(pg.gerada)} · paga ${brl(pg.paga)}` },
            Number(pg.liberada_a_pagar) ? { classe: "ti-neutro", html: `<b>${brl(pg.liberada_a_pagar)}</b> liberada a pagar` } : { html: `liberada ${brl(pg.liberada)}` },
        ], faturamento ? "Comissões calculadas sobre as notas de venda do projeto, como no Relatório de comissões"
            : "Comissões calculadas sobre os pedidos do projeto, como no Relatório de comissões; gerada, paga e liberada vêm do Gerenciador de comissões"));
    }
    cards.push(...cartoesRetrabalhos(r));
    $("#pp_resultado").html(cards.join(""));
}

/**
 * Retrabalhos dos pedidos do projeto (1048.01): quantidade e custo. O custo não entra no pago nem nas margens; a margem
 * realizada já com ele vai à parte, no cartão do custo. A API sem os retrabalhos não manda o bloco: sem cartão.
 */
function cartoesRetrabalhos(r) {
    const x = r.retrabalhos;
    if (!x) return [];
    if (bloqueado(x)) return [cartaoBloqueado("fa-redo", "Retrabalhos", x.mensagem)];
    const c = x.custo || {};
    const m = x.margem_com_retrabalho || {};
    const emAberto = Number(x.quantidade) - Number(x.resolvidos);
    return [
        cartao("fa-redo", "Retrabalhos", inteiro(x.quantidade), Number(x.quantidade) ? [
            { classe: emAberto ? "ti-neutro" : "", html: `<b>${inteiro(emAberto)}</b> não resolvido(s) · ${inteiro(x.resolvidos)} resolvido(s)` },
            { html: `${inteiro(x.abertos)} aberto(s) · ${inteiro(x.em_producao)} em produção · ${inteiro(x.enviados)} enviado(s)` },
            Number(x.pedidos) ? { html: `em ${plural(x.pedidos, "pedido", "pedidos")} do projeto` } : null,
        ] : [{ html: "nenhum retrabalho nos pedidos do projeto" }], "Retrabalhos registrados para os pedidos do projeto (PPCP > Retrabalhos)"),
        cartao("fa-tools", "Custo dos retrabalhos", brl(c.total), [
            { html: `material ${brl(c.material)} · mão de obra ${brl(c.mao_obra)} · despesas ${brl(c.despesas)}` },
            vazio(x.percentual_vendido) ? null : { html: `<b>${pct(x.percentual_vendido)}</b> do total vendido` },
            vazio(m.valor) ? { html: "margem com retrabalho —", dica: m.motivo || "" }
                : { classe: m.valor < 0 ? "ti-desce" : "", html: `margem realizada com retrabalho <b>${brl(m.valor)}</b>${vazio(m.percentual) ? "" : ` (${pct(m.percentual)})`}` },
            Number(x.despesas_pendentes) ? { classe: "ti-neutro", html: `${plural(x.despesas_pendentes, "despesa", "despesas")} aguardando aprovação` } : null,
            Number(c.horas_sem_custo) ? { classe: "ti-desce", html: `<b>${horas(c.horas_sem_custo)}</b> sem custo da hora nos parâmetros da empresa` } : null,
        ], "Material e horas da OP de retrabalho mais as despesas (sem as recusadas). Não entra no custo pago nem na margem realizada; a margem com retrabalho é a realizada menos este custo, sem descontar de novo as despesas já pagas no projeto"),
    ];
}

// ---------- No período ----------

function desenharNoPeriodo(d) {
    const n = d.no_periodo;
    $("#pp_bloco_periodo").prop("hidden", !n);
    if (!n) return $("#pp_periodo").html("");
    $("#pp_texto_periodo").text(`· ${dataBr(n.inicio)} a ${dataBr(n.fim)}`);
    const sem = (v, icone, titulo, motivo) => (vazio(v) ? cartaoBloqueado(icone, titulo, motivo) : null);
    const msgReceber = bloqueado(d.resultado.receber) ? d.resultado.receber.mensagem : "";
    const msgPagar = bloqueado(d.resultado.pagar) ? d.resultado.pagar.mensagem : "";
    const msgVendas = bloqueado(d.resultado.vendas) ? d.resultado.vendas.mensagem : "";
    const cards = [
        sem(n.recebido, "fa-hand-holding-usd", "Recebido", msgReceber) || cartao("fa-hand-holding-usd", "Recebido", brl(n.recebido), [
            { html: plural(n.titulos_recebidos, "título", "títulos") }, { html: `a receber vencendo ${brl(n.a_receber_vencendo)}` }], "Títulos pagos com a data do pagamento no período"),
        sem(n.pago, "fa-money-bill-wave", "Pago", msgPagar) || cartao("fa-money-bill-wave", "Pago", brl(n.pago), [
            { html: plural(n.titulos_pagos, "título", "títulos") }, { html: `a pagar vencendo ${brl(n.a_pagar_vencendo)}` }], "Títulos pagos com a data do pagamento no período"),
        vazio(n.saldo) ? cartaoBloqueado("fa-balance-scale", "Saldo do período", msgPagar || msgReceber) : cartao("fa-balance-scale", "Saldo do período", `<span class="${n.saldo < 0 ? "ti-atraso" : ""}">${brl(n.saldo)}</span>`, [{ html: "recebido − pago no período" }]),
        sem(n.lancados, "fa-file-alt", "Orçamentos/pedidos lançados", msgVendas) || cartao("fa-file-alt", "Orçamentos/pedidos lançados", inteiro(n.lancados), [
            { html: brl(n.valor_lancado) }, { html: `faturado pelas notas ${moeda(n.faturado_nf)}` }], "Pela data de cadastro (sem os cancelados); faturado pela data de emissão das notas"),
        cartao("fa-flag-checkered", "Atividades concluídas", vazio(n.atividades_concluidas) ? "—" : inteiro(n.atividades_concluidas), [
            { html: `OPs: ${vazio(n.ops_iniciadas) ? "—" : inteiro(n.ops_iniciadas)} iniciada(s) · ${vazio(n.ops_encerradas) ? "—" : inteiro(n.ops_encerradas)} encerrada(s)` }],
            "Atividades com o fim real no período; OPs pelo início e pelo encerramento"),
    ];
    $("#pp_periodo").html(cards.join(""));
}

function desenharAvisos(d) {
    const r = d.resultado;
    const avisos = [];
    if (r.receber && r.receber.so_os_seus) avisos.push("Contas a receber: você vê só os títulos em que é o vendedor (sem a permissão 102.14).");
    if (r.vendas && r.vendas.so_os_seus) avisos.push("Orçamentos e pedidos: você vê só os seus (sem as permissões 017.13 e 019.09).");
    if (r.vendas && r.vendas.so_produtos_do_resumo) avisos.push("Orçamentos e pedidos: entram só os produtos marcados para o resumo de projetos.");
    if (r.vendas && Number(r.vendas.notas_compartilhadas)) {
        avisos.push(`Faturamento: ${plural(r.vendas.notas_compartilhadas, "nota está", "notas estão")} ligada(s) também a pedidos de outro projeto (${brl(r.vendas.valor_notas_compartilhadas)}); cada nota conta inteira em cada projeto.`);
    }
    if (r.comissoes && Number(r.comissoes.notas_compartilhadas)) {
        avisos.push(`Comissões: ${plural(r.comissoes.notas_compartilhadas, "nota está", "notas estão")} ligada(s) também a pedidos de outro projeto e conta(m) inteira(s) em cada um.`);
    }
    $("#pp_avisos").toggleClass("d-none", !avisos.length).html(avisos.map(escapar).join("<br>"));
}

// ---------- Carregar ----------

function descrever() {
    const partes = [];
    const per = periodoAtual();
    partes.push(per ? `Período ${dataBr(per.inicio)} a ${dataBr(per.fim)} (só "No período" e as seções)` : "Projeto inteiro");
    if (filtros.periodo === "personalizado" && !per) partes.push("informe as duas datas (a inicial antes da final) para filtrar");
    if (filtros.empresa) partes.push(`empresa ${$("#pp_empresa option:selected").text()}`);
    else partes.push("todas as empresas liberadas para você");
    $("#pp_resumo").text(partes.join(" · "));
}

function guardar() {
    guardarSalvos(CHAVE, filtros);
    atualizarUrl();
}

async function carregar() {
    guardar();
    desenharPeriodo();
    descrever();
    const meu = ++pedido;
    if (!filtros.projeto) {
        dados = null;
        $("#pp_conteudo").prop("hidden", true);
        $("#pp_inicio_vazio").prop("hidden", false);
        $("#pp_escolher_texto").text("Buscar projeto…");
        desenharRecentes();
        return desenharMeus();
    }
    $("#pp_inicio_vazio").prop("hidden", true);
    $("#pp_atualizar i").addClass("fa-spin");
    $("#pp_resumo").html('<i class="fas fa-spinner fa-spin mr-1" aria-hidden="true"></i> Calculando…');
    const q = consulta();
    const r = await consultar(`/projeto/${encodeURIComponent(filtros.projeto)}/analise?${q}`);
    if (meu !== pedido) return;
    $("#pp_atualizar i").removeClass("fa-spin");
    descrever();
    if (!r.ok) {
        const texto = r.status === 403 ? null
            : r.status === 404 ? "Projeto não encontrado, ou a empresa escolhida não está liberada para você."
            : r.status === 422 ? (r.mensagem || "Período inválido.") : "Não foi possível calcular o painel agora. Tente novamente.";
        if (r.status === 403) {
            return Swal.fire({ icon: "error", title: "Acesso Negado", html: (r.dados && (r.dados.mensagem || r.dados.message)) || "Você não tem permissão para consultar projetos.", confirmButtonColor: "#375265" });
        }
        if (r.status === 404 && !filtros.empresa) { filtros.projeto = null; carregar(); }
        return Swal.fire({ icon: "warning", title: "Painel do projeto", text: texto, confirmButtonColor: "#375265" });
    }
    dados = r.dados;
    guardarRecente(dados.projeto.codigo);
    desenharRecentes();
    $("#pp_escolher_texto").text(`${dados.projeto.codigo} - ${dados.projeto.descricao || ""}`);
    $("#pp_conteudo").prop("hidden", false);
    desenharFaixa(dados);
    desenharAvisos(dados);
    desenharAndamento(dados);
    desenharResultado(dados);
    desenharNoPeriodo(dados);
    desenharGraficos(dados, q.toString());
    montarSecoes({ codigo: dados.projeto.codigo, descricao: dados.projeto.descricao, consulta: q.toString(), dados });
    carregarPortal(dados.projeto.codigo);
}

function escolherProjeto(codigo) {
    filtros.projeto = Number(codigo) || null;
    carregar();
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function buscar() {
    abrirBusca({
        ...configBuscaProjeto({ titulo: "Escolher o projeto", filtros: true }),
        aoSelecionar: (r) => escolherProjeto(r.id_projeto),
    });
}

$(async function () {
    const salvos = lerSalvos(CHAVE);
    if (PERIODOS.includes(salvos.periodo)) filtros.periodo = salvos.periodo;
    if (/^\d{4}-\d{2}$/.test(salvos.mes || "")) filtros.mes = salvos.mes;
    if (Number(salvos.ano) > 1900) filtros.ano = Number(salvos.ano);
    if (/^\d{4}-\d{2}-\d{2}$/.test(salvos.inicio || "")) filtros.inicio = salvos.inicio;
    if (/^\d{4}-\d{2}-\d{2}$/.test(salvos.fim || "")) filtros.fim = salvos.fim;
    filtros.projeto = Number(salvos.projeto) || null;
    let empresa = salvos.empresa || "";

    // Abrir direto (?projeto=ID&inicio=&fim=&empresa=) vale mais que o que ficou salvo
    let inicial = {};
    try { inicial = JSON.parse($("#pp_painel").attr("data-inicial") || "{}") || {}; } catch (e) { inicial = {}; }
    if (Number(inicial.projeto) > 0) {
        filtros.projeto = Number(inicial.projeto);
        if (inicial.inicio && inicial.fim) periodoDaUrl(inicial.inicio, inicial.fim);
        else filtros.periodo = "todo";
        empresa = inicial.empresa || "";
    }

    ligarAcoesProjeto();
    ligarSecoes();
    ligarExportacao(() => ({ dados, consulta: consulta(), empresaNome: filtros.empresa ? $("#pp_empresa option:selected").text() : "" }));
    await carregarEmpresas("#pp_empresa", empresa);
    filtros.empresa = $("#pp_empresa").val() || "";

    let espera = null;
    const recarregar = () => { clearTimeout(espera); espera = setTimeout(carregar, 300); };
    ligarSegmentos(".pp-periodo", "periodo", (v) => {
        filtros.periodo = v;
        if (v === "personalizado" && !filtros.inicio && !filtros.fim) {
            const per = { inicio: `${filtros.mes}-01`, fim: hoje() };
            filtros.inicio = per.inicio <= per.fim ? per.inicio : iso(new Date(agora.getFullYear(), agora.getMonth(), 1));
            filtros.fim = per.fim;
        }
        desenharPeriodo();
        recarregar();
    });
    $("#pp_anterior").on("click", () => { navegar(-1); desenharPeriodo(); recarregar(); });
    $("#pp_proximo").on("click", () => { navegar(1); desenharPeriodo(); recarregar(); });
    $("#pp_inicio, #pp_fim").on("change", () => { filtros.inicio = $("#pp_inicio").val() || ""; filtros.fim = $("#pp_fim").val() || ""; recarregar(); });
    $("#pp_empresa").on("change", () => { filtros.empresa = $("#pp_empresa").val() || ""; recarregar(); });
    $("#pp_atualizar").on("click", carregar);
    $("#pp_escolher").on("click", buscar);
    $(document).on("click", ".pp-buscar", buscar);
    $(document).on("click", ".pp-recente, .pp-escolher-projeto", function () { escolherProjeto($(this).data("projeto")); });

    carregar();
});
