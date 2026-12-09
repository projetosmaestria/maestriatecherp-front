import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu, urlPainel } from "./acoes.js";
import { rotaTela } from "./listagem.js";

/*
 * Prévia do projeto na listagem (painel lateral, helpers/painel_detalhe.js), com GET /projeto/:id/resumo:
 * identificação, status, prazos (atraso), implantação, planejamento, financeiro (contas a pagar e a receber do
 * projeto), vendas (orçamentos/pedidos), atividades, interessados, clientes vinculados e cidades. Blocos sem
 * permissão aparecem com cadeado e o clique mostra o caminho para liberar. Planejamento: custo estimado × pago e
 * receita estimada × recebida (decisão 14 de ../api/docs/projetos/painel_projeto_proposta.md); rodapé com o
 * botão "Painel do projeto".
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const plural = (n, um, varios) => `${Number(n || 0).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/projeto/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;
const vinculo = (v) => (v ? escapar(`${v.codigo} - ${textoValido(v.nome) || "(não encontrado)"}`) : "");

const SAUDE_PREVIA = {
    atrasado: ["badge-danger", "Atrasado"], atencao: ["badge-warning", "Atenção"], no_prazo: ["badge-success", "No prazo"],
    sem_cronograma: ["badge-secondary", "Sem cronograma"], concluido: ["", "Concluído", "background:#375265;color:#fff"],
};

function prazos(p) {
    const z = p.prazos || {};
    const andamento = { concluido: ["success", "Concluído"], em_andamento: ["info", "Em andamento"], nao_iniciado: ["secondary", "Não iniciado"] }[z.andamento] || ["secondary", "Não iniciado"];
    const periodo = (a, b) => [dataBr(a), dataBr(b)].filter(Boolean).join(" a ");
    // Saúde (gestão de projetos, etapa 6), quando o resumo traz: badges do Bootstrap nas cores de dist/css/projeto_saude.css
    const s = p.saude && SAUDE_PREVIA[p.saude.situacao];
    const saude = s ? `<span class="badge ${s[0]}"${s[2] ? ` style="${s[2]}"` : ""} title="${escapar((p.saude.motivos || []).join(" · ") || p.saude.motivo || "")}">${s[1]}</span>`
        + (p.saude.motivo ? `<div class="small text-muted">${escapar(p.saude.motivo)}</div>` : "") : "";
    return `
        ${linha("Saúde", saude)}
        ${linha("Andamento", `<span class="badge badge-${andamento[0]}">${andamento[1]}</span>${z.atrasado ? ` <span class="badge badge-danger">${plural(z.dias_atraso, "dia", "dias")} de atraso</span>` : ""}`)}
        ${linha("Estimado", periodo(z.inicio_estimado, z.fim_estimado))}
        ${linha("Real", periodo(z.inicio_real, z.fim_real))}
        ${linha("Aprovação", dataBr(p.data_aprovacao))}`;
}

function implantacao(p) {
    const i = p.implantacao || {};
    if (!i.visita_tecnica && !i.survey && !i.projeto) return "";
    return `<section class="pd-secao"><h3>Implantação</h3>
        ${linha("Visita técnica", dataBr(i.visita_tecnica))}${linha("Survey", dataBr(i.survey))}${linha("Projeto concluído", dataBr(i.projeto))}</section>`;
}

// Origem do valor estimado (planejamento do cadastro ou soma das atividades), na dica da linha
const ORIGEM_ESTIMADO = { planejamento: "do planejamento do cadastro", faturamento_estimado: "do faturamento estimado do cadastro", atividades: "da soma das atividades" };

function planejamento(p) {
    const pl = p.planejamento || {};
    const est = p.estimado || {};
    const fin = p.financeiro || {};
    const tem = (a, b) => Number(pl[a]) || Number(pl[b]);
    const par = (a, b, f) => `${f(pl[a])} / ${f(pl[b])}`;
    const horas = (v) => `${(Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} h`;
    const pct = (v) => `${(Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
    const dica = (x) => (x && ORIGEM_ESTIMADO[x.origem] ? ` title="Estimado ${ORIGEM_ESTIMADO[x.origem]}"` : "");
    // Custo: estimado × pago no contas a pagar (o "custo real" digitado no cadastro aparece como "informado")
    const pago = fin.pagar && !fin.pagar.bloqueado ? moeda(fin.pagar.pago) : "—";
    const custo = est.custo && Number(est.custo.valor)
        ? `<span${dica(est.custo)}>${moeda(est.custo.valor)}</span> / ${pago}` : (Number(pl.custo_real) ? `— / ${pago}` : "");
    const recebido = fin.receber && !fin.receber.bloqueado ? moeda(fin.receber.pago) : "—";
    const receita = est.receita && Number(est.receita.valor) ? `<span${dica(est.receita)}>${moeda(est.receita.valor)}</span> / ${recebido}` : "";
    const linhas = [
        tem("esforco_estimado", "esforco_real") ? linha("Esforço (est. / real)", par("esforco_estimado", "esforco_real", horas)) : "",
        custo ? linha("Custo estimado / pago", custo) : "",
        Number(pl.custo_real) ? linha("Custo informado", moeda(pl.custo_real)) : "",
        receita ? linha("Receita estimada / recebida", receita) : "",
        tem("receita_estimada", "receita_real") ? linha("Receita % (planejada / real)", par("receita_estimada", "receita_real", pct)) : "",
    ].join("");
    return linhas ? `<section class="pd-secao"><h3>Planejamento</h3>${linhas}</section>` : "";
}

function financeiro(p) {
    const f = p.financeiro || {};
    const pagar = f.pagar && f.pagar.bloqueado ? `<div class="pd-indicador">${bloqueado("Contas a pagar: sem permissão", f.pagar.mensagem)}</div>`
        : `<div class="pd-indicador${f.pagar.vencido > 0 ? " alerta" : ""}"><small>Pago</small><strong>${moeda(f.pagar.pago)}</strong><small>a pagar ${moeda(f.pagar.aberto)}${f.pagar.vencido > 0 ? ` · vencido ${moeda(f.pagar.vencido)}` : ""}</small></div>`;
    const receber = f.receber && f.receber.bloqueado ? `<div class="pd-indicador">${bloqueado("Contas a receber: sem permissão", f.receber.mensagem)}</div>`
        : `<div class="pd-indicador${f.receber.vencido > 0 ? " alerta" : ""}"><small>Recebido</small><strong>${moeda(f.receber.pago)}</strong><small>a receber ${moeda(f.receber.aberto)}${f.receber.so_os_seus ? " · só os seus" : ""}</small></div>`;
    const saldo = f.saldo === null || f.saldo === undefined ? "" : linha("Saldo (recebido − pago)", `<span class="grid-numero${f.saldo < 0 ? " text-danger" : ""}">${moeda(f.saldo)}</span>`);
    return `<div class="pd-indicadores">${pagar}${receber}</div>${saldo ? `<div class="mt-1">${saldo}</div>` : ""}`;
}

function vendas(p) {
    const v = p.vendas || {};
    if (v.bloqueado) return bloqueado("Orçamentos e pedidos: sem permissão", v.mensagem);
    if (!v.quantidade) return `<p class="text-muted mb-0">Nenhum orçamento ou pedido${v.so_os_seus ? " seu" : ""} neste projeto.</p>`;
    return `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Orçamentos/pedidos</small><strong>${v.quantidade}</strong><small>${moeda(v.valor_total)}</small></div>
            <div class="pd-indicador"><small>Faturados</small><strong>${v.faturados}</strong><small>${moeda(v.valor_faturados)}</small></div>
        </div>
        ${linha("Orçamentos em aberto / pedidos a faturar", `${v.em_aberto} / ${v.aprovados}`)}
        ${v.reprovados ? linha("Reprovados", String(v.reprovados)) : ""}
        ${v.notas ? linha("Faturado pelas notas", moeda(v.valor_faturado_nf)) : ""}
        ${v.cancelados ? linha("Cancelados", String(v.cancelados)) : ""}
        ${v.so_os_seus || v.so_produtos_do_resumo ? `<div class="grid-subtitulo mt-1">${[v.so_os_seus ? "Só os seus" : "", v.so_produtos_do_resumo ? "só com produtos marcados para o resumo de projetos" : ""].filter(Boolean).join(" · ")}</div>` : ""}`;
}

function atividades(p) {
    const a = p.atividades || {};
    if (!a.total) return '<p class="text-muted mb-0">Nenhuma atividade cadastrada.</p>';
    return `
        ${linha("Total", String(a.total))}
        ${linha("Concluídas / em andamento", `${a.concluidas} / ${a.em_andamento}`)}
        ${linha("Não iniciadas", String(a.nao_iniciadas))}
        ${a.vencidas ? linha("Vencidas", `<span class="badge badge-danger">${a.vencidas}</span>`) : ""}`;
}

function nomes(itens, texto, vazio, limite = 6) {
    const lista = Array.isArray(itens) ? itens : [];
    if (!lista.length) return `<p class="text-muted mb-0">${vazio}</p>`;
    const mostrados = lista.slice(0, limite).map((i) => `<div class="pd-linha pd-linha-item"><span>${escapar(texto(i))}</span><span>${i.existe === "N" ? '<span class="badge badge-danger">não encontrado</span>' : i.ativo === "N" ? '<span class="badge badge-secondary">inativo</span>' : ""}</span></div>`).join("");
    return mostrados + (lista.length > limite ? `<div class="grid-subtitulo">e mais ${lista.length - limite}…</div>` : "");
}

export function desenharResumo(p) {
    const selo = p.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>';
    const status = p.status ? ` <span class="badge badge-info">${escapar(textoValido(p.status.nome) || `Status ${p.status.codigo}`)}</span>` : ' <span class="badge badge-warning">Sem status</span>';
    // Modelo de projeto e "criado a partir do modelo" (gestão de projetos, etapa 5)
    const modelo = p.modelo === "S" ? ' <span class="badge badge-dark"><i class="fas fa-clone mr-1"></i>Modelo</span>' : "";
    const origem = p.modelo_origem ? ` · <span title="Criado a partir do modelo">Modelo: ${escapar(textoValido(p.modelo_origem.nome) || p.modelo_origem.codigo)}</span>` : "";
    const subtitulo = `Cód. ${escapar(p.codigo)} · ${selo}${modelo}${status}${origem}`;
    const interessado = (i) => `${textoValido(i.nome) || textoValido(i.apelido) || `Colaborador ${i.codigo}`}${textoValido(i.celular) || textoValido(i.telefone) ? ` · ${textoValido(i.celular) || textoValido(i.telefone)}` : ""}`;

    const corpo = `
        <section class="pd-secao">
            <h3>Identificação</h3>
            ${linha("Cliente", vinculo(p.cliente))}
            ${linha("Responsável", vinculo(p.responsavel))}
            ${linha("Centro de custo", vinculo(p.centro_custo))}
            ${linha("Fornecedor", vinculo(p.fornecedor))}
            ${linha("Cadastro", dataBr(p.data_cadastro))}
        </section>
        <section class="pd-secao"><h3>Prazos</h3>${prazos(p)}</section>
        ${implantacao(p)}
        ${planejamento(p)}
        <section class="pd-secao"><h3>Financeiro do projeto</h3>${financeiro(p)}</section>
        <section class="pd-secao"><h3>Vendas</h3>${vendas(p)}</section>
        <section class="pd-secao"><h3>Atividades</h3>${atividades(p)}</section>
        <section class="pd-secao"><h3>Interessados</h3>${nomes(p.interessados, interessado, "Nenhum interessado.")}</section>
        ${(p.clientes_vinculados || []).length ? `<section class="pd-secao"><h3>Clientes vinculados</h3>${nomes(p.clientes_vinculados, (c) => textoValido(c.apelido) || textoValido(c.nome) || `Cliente ${c.codigo}`, "")}</section>` : ""}
        ${(p.cidades || []).length ? `<section class="pd-secao"><h3>Cidades</h3>${nomes(p.cidades, (c) => (c.nome ? `${c.nome}/${c.uf || ""}` : `IBGE ${c.codigo_ibge}`), "")}</section>` : ""}`;

    const rota = `${base()}/${rotaTela()}`;
    const rodape = rodapePrevia({
        abrir: `${rota}/view/${encodeURIComponent(p.codigo)}`,
        editar: linkPermitido(`${rota}/edit/${encodeURIComponent(p.codigo)}`, "alterar"),
        menu: itensMenu({ id_projeto: p.codigo, descricao: p.descricao, modelo: p.modelo }),
    }) + `<a href="${urlPainel(p.codigo)}" class="btn btn-light border"><i class="fas fa-chart-line mr-1"></i>Painel do projeto</a>`;
    return { titulo: escapar(p.descricao), subtitulo, corpo, rodape };
}
