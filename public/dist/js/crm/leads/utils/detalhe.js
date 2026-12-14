import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { avisoPermissao, linkPermitido } from "../../../helpers/permissao.js";
import { escapar, dataBr, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { documento } from "../../../helpers/buscas/cliente.js";
import { itensMenu, cartaoNota, gravarFase, novaNota, lembrar } from "./acoes.js";
import {
    seloProbabilidade, seloCor, seloConvertido, seloVencido, seloDuplicado, seloRetorno, rota, convertido, vencido,
    codigoFase, faseEncerra, textoValido, linhaContato, linhaEmail, dataValida,
} from "./comum.js";
import { corParaHex, corDoTexto } from "../../../general/status/utils/cores.js";
import { blocoPrevia as compromissos } from "./compromissos.js";

/*
 * Prévia do lead na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de GET /crm_lead/:id/resumo:
 * selos (situação, probabilidade, convertido, vencido, possível duplicado), régua de fases da estratégia (o clique muda
 * a fase, com a 191.03), contatos com ligar/WhatsApp/e-mail, evento e mídia, responsáveis, retorno (hoje e atrasado em
 * destaque), tarefas (GET /projeto_tarefa/crm/L/:id/resumo), próximos compromissos da Agenda e as últimas notas.
 */

export async function carregarResumo(codigo) {
    const [r, t] = await Promise.all([
        api_requisicao("GET", `/crm_lead/${encodeURIComponent(codigo)}/resumo`),
        api_requisicao("GET", `/projeto_tarefa/crm/L/${encodeURIComponent(codigo)}/resumo`),
    ]);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    lembrar(r.dados);
    // Tarefas: resumo das Minhas tarefas; sem ele vale o que o resumo do lead trouxer
    r.dados.tarefas_resumo = t.ok ? t.dados : null;
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const nome = (v, n) => textoValido(n) || textoValido(typeof v === "string" ? v : "");

function contatos(l) {
    const html = (l.contatos || []).map((c) => linhaContato(c.telefone, textoValido(c.tipo_texto || c.tipo) + (textoValido(c.observacao) ? ` · ${textoValido(c.observacao)}` : ""))).filter(Boolean);
    if (!html.length && l.telefone) html.push(linhaContato(l.telefone));
    html.push(linhaEmail(l.email));
    return html.filter(Boolean).join("") || '<p class="text-muted mb-0">Nenhum contato informado.</p>';
}

/** Fases da estratégia em sequência; a atual em destaque. O clique numa outra fase muda a fase (191.03). */
function fases(l) {
    const lista = l.fases || [];
    if (!lista.length) return '<p class="text-muted mb-0">A estratégia não tem fases.</p>';
    const aviso = avisoPermissao("alterar");
    const atualCodigo = Number(l.fase_id ?? (typeof l.fase === "number" ? l.fase : 0));
    const atual = lista.findIndex((f) => codigoFase(f) === atualCodigo);
    const travado = convertido(l);
    return `<div class="d-flex flex-wrap" style="gap:.35rem">${lista.map((f, i) => {
        const hex = corParaHex(f.cor);
        const eAtual = i === atual;
        const estilo = eAtual ? `background:${hex};color:${corDoTexto(hex)};border-color:${hex}` : i < atual ? `border-color:${hex};color:inherit` : "";
        const acao = eAtual ? 'aria-current="step" disabled'
            : travado ? 'data-indisponivel="O lead já foi convertido em cliente: a fase não muda mais."'
                : aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-pd-fase="${codigoFase(f)}" data-pd-codigo="${escapar(l.codigo)}"`;
        return `<button type="button" class="btn btn-sm btn-light border" style="${estilo}" ${acao} title="${eAtual ? "Fase atual" : `Mudar para ${escapar(f.descricao)}`}${faseEncerra(f) ? " (encerra a estratégia)" : ""}">
            ${i < atual ? '<i class="fas fa-check mr-1"></i>' : ""}${escapar(f.descricao)}${faseEncerra(f) ? ' <i class="fas fa-flag-checkered ml-1"></i>' : ""}</button>`;
    }).join("")}</div>`;
}

function retorno(l) {
    const r = l.retorno || {};
    const quando = r.data_hora || l.proximo_retorno || l.retorno_data_hora;
    if (!dataValida(quando)) return "";
    const concluido = r.concluido ?? l.retorno_concluido;
    return `<section class="pd-secao"><h3>Retorno</h3>
        ${linha("Quando", seloRetorno(quando, concluido))}
        ${linha("Responsável", escapar(nome(r.usuario, r.usuario_nome || l.retorno_usuario_nome)))}
    </section>`;
}

function tarefas(l) {
    const t = l.tarefas_resumo;
    const aviso = avisoPermissao("tarefa");
    const voltar = encodeURIComponent(`crm/leads/view/${l.codigo}`);
    const nova = `<a class="btn btn-sm btn-outline-primary mb-2" ${aviso ? `href="#" data-sem-permissao="${escapar(aviso)}"` : `href="${window.base_url}/project/tasks/create?lead=${encodeURIComponent(l.codigo)}&voltar=${voltar}"`}><i class="fas fa-plus mr-1"></i>Nova tarefa</a>`;
    if (t) {
        const proxima = t.proxima_tarefa
            ? linha("Próxima", `<a href="${window.base_url}/project/tasks/view/${encodeURIComponent(t.proxima_tarefa.codigo ?? t.proxima_tarefa.id)}">${escapar(t.proxima_tarefa.titulo)}</a>${t.proxima_tarefa.prazo ? ` · ${dataBr(t.proxima_tarefa.prazo)}` : ""}`)
            : "";
        const resumo = t.total
            ? `${linha("Abertas", String(t.tarefas_abertas || 0))}${t.tarefas_atrasadas ? linha("Atrasadas", `<span class="text-danger font-weight-bold">${t.tarefas_atrasadas}</span>`) : ""}${proxima}`
            : '<p class="text-muted mb-0">Nenhuma tarefa.</p>';
        return `<section class="pd-secao"><h3>Tarefas</h3>${nova}${resumo}</section>`;
    }
    // Sem o resumo das tarefas: as do próprio resumo do lead (próxima e atrasadas)
    const lista = Array.isArray(l.tarefas) ? l.tarefas : [];
    const itens = lista.map((x) => linha(
        x.atrasada === "S" || x.atrasada === true ? '<span class="text-danger">Atrasada</span>' : "Tarefa",
        `<a href="${window.base_url}/project/tasks/view/${encodeURIComponent(x.id ?? x.codigo)}">${escapar(x.titulo)}</a>${x.prazo || x.fim_previsto ? ` · ${dataBr(x.prazo || x.fim_previsto)}` : ""}`,
    )).join("");
    return `<section class="pd-secao"><h3>Tarefas</h3>${nova}${itens || '<p class="text-muted mb-0">Nenhuma tarefa aberta.</p>'}</section>`;
}

function notas(l) {
    const aviso = avisoPermissao("alterar");
    const botao = `<button type="button" class="btn btn-sm btn-outline-primary mb-2" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-pd-nota="${escapar(l.codigo)}"`}><i class="fas fa-comment-medical mr-1"></i>Nova nota</button>`;
    const lista = (l.notas || []).map(cartaoNota).join("");
    const todas = (l.notas || []).length ? `<a href="#" class="small" data-acao-lead="notas" data-codigo="${escapar(l.codigo)}">Ver todas as notas e o histórico</a>` : "";
    return `${botao}${lista || '<p class="text-muted mb-0">Nenhuma nota registrada.</p>'}${todas}`;
}

function vinculos(l) {
    const cliente = l.cliente && (l.cliente.id || l.cliente.codigo);
    const ops = l.oportunidades || [];
    if (!cliente && !ops.length) return "";
    return `<section class="pd-secao"><h3>Cliente e oportunidades</h3>
        ${cliente ? linha("Cliente", `<a href="${window.base_url}/general/clients/view/${encodeURIComponent(cliente)}">${escapar(`${cliente} - ${textoValido(l.cliente.nome)}`)}</a>`) : ""}
        ${ops.map((o) => linha("Oportunidade", `<a href="${window.base_url}/crm/oportunidades/view/${encodeURIComponent(o.id ?? o.codigo)}">nº ${escapar(o.id ?? o.codigo)}</a>`)).join("")}
    </section>`;
}

export function desenharResumo(l) {
    const titulo = escapar(textoValido(l.nome) || `Lead ${l.codigo}`);
    const selos = [seloCor(nome(l.situacao, l.situacao_nome), l.situacao_cor), seloProbabilidade(l.probabilidade), seloConvertido(l), seloVencido(l), seloDuplicado(l)]
        .filter((s) => s && !s.includes("grid-subtitulo")).join(" ");
    const subtitulo = `Nº ${escapar(l.codigo)} · ${selos}`;
    const doc = documento(l.cpf_cnpj);
    const vencimento = dataValida(l.vencimento) ? `<span class="${vencido(l) && !convertido(l) ? "text-danger font-weight-bold" : ""}">${dataBr(l.vencimento)}${vencido(l) && !convertido(l) ? " (vencido)" : ""}</span>` : "";
    const corpo = `
        <section class="pd-secao">
            <h3>Contato</h3>
            ${doc ? `<div class="grid-subtitulo mb-1">${escapar(doc)}</div>` : ""}
            ${contatos(l)}
        </section>
        <section class="pd-secao"><h3>Fases · ${escapar(nome(l.estrategia, l.estrategia_nome) || "sem estratégia")}</h3>${fases(l)}</section>
        <section class="pd-secao">
            <h3>Origem e responsáveis</h3>
            ${linha("Evento", escapar(nome(l.evento, l.evento_nome)))}
            ${linha("Mídia", escapar(nome(l.midia, l.midia_nome)))}
            ${linha("Vendedor", escapar(nome(l.vendedor, l.vendedor_nome)))}
            ${linha("Operador", escapar(nome(l.operador, l.operador_nome)))}
            ${linha("Captador", escapar(nome(l.captador, l.captador_nome)))}
            ${linha("Cadastro", dataBr(l.data_cadastro))}
            ${linha("Vencimento", vencimento)}
        </section>
        ${retorno(l)}
        ${tarefas(l)}
        ${compromissos(l)}
        ${vinculos(l)}
        <section class="pd-secao"><h3>Últimas notas</h3>${notas(l)}</section>`;
    const rodape = rodapePrevia({
        abrir: rota(`/view/${encodeURIComponent(l.codigo)}`),
        editar: linkPermitido(rota(`/edit/${encodeURIComponent(l.codigo)}`), "alterar"),
        menu: itensMenu(l),
        rotuloAbrir: "Abrir lead",
    });
    return { titulo, subtitulo, corpo, rodape };
}

/** Cliques da prévia: mudar a fase e incluir nota (depois, o aoAtualizar de ligarAcoesLead recarrega a grid e a prévia). */
export function ligarPrevia(painel) {
    painel.elemento.on("click", "[data-pd-fase]", async function () {
        const $b = $(this);
        const codigo = String($b.data("pd-codigo"));
        painel.elemento.find("[data-pd-fase]").prop("disabled", true);
        const r = await gravarFase({ codigo }, $b.data("pd-fase"));
        if (!r) painel.elemento.find("[data-pd-fase]").prop("disabled", false);
    });
    painel.elemento.on("click", "[data-pd-nota]", function () {
        const codigo = String($(this).data("pd-nota"));
        novaNota({ codigo, nome: painel.elemento.find(".pd-titulo").text() });
    });
}
