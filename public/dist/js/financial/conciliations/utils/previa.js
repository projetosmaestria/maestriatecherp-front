import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../../helpers/painel_detalhe.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { moeda, dataBr, escapar } from "../../../helpers/acoes_registro.js";
import { menu, itensLinha, sugestaoHtml, botaoPrincipal, ACOES } from "./extrato.js";
import { itensLancamento } from "./lancamentos.js";
import { executarAcao } from "./acoes.js";

/*
 * Prévia do registro nas duas abas da Conciliação bancária (painel lateral, helpers/painel_detalhe.js):
 *   Lançamentos da conta  GET /conciliacao_bancaria/lancamentos/:id/resumo — valor e situação, datas e saldo da conta
 *                         depois do lançamento (conciliados), classificação, origem e títulos baixados (com cadeado sem
 *                         120.09 / 120.08) e as linhas do extrato ligadas; duplo clique ou Enter abre "Detalhes da baixa"
 *   Extrato do banco      GET /conciliacao_bancaria/extrato/linhas/:id/resumo — a linha, dados do banco e da importação,
 *                         a sugestão (ou o vínculo / o motivo de ignorar) e, nas pendentes, outros pares com o mesmo valor
 *                         ("Usar"); duplo clique ou Enter abre o detalhe da linha
 * Rodapé com a ação principal e o menu "Mais ações" da linha (as mesmas ações da grid, utils/acoes.js). Uma prévia por
 * aba: trocar de aba fecha a da outra.
 */

const linha = (rotulo, valor) => (valor || valor === 0 ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;
const valorSinal = (tipo, valor) => `<span class="conc-valor ${tipo}">${tipo === "D" ? "−" : "+"}${moeda(valor)}</span>`;
const SITUACAO_LINHA = { conciliada: ["Conciliada", "badge-success"], ignorada: ["Ignorada", "badge-secondary"], sugerida: ["Sugerida", "badge-info"], revisar: ["Revisar", "badge-warning"], sem_par: ["Sem par", "badge-light border"] };

async function carregar(url) {
    const r = await api_requisicao("GET", url);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente." };
    return r.dados;
}

function contaTexto(c) {
    const det = [c.banco && !/^0+-?0*$/.test(c.banco) ? `banco ${escapar(c.banco)}` : "", c.agencia ? `ag. ${escapar(c.agencia)}` : "", c.conta ? `conta ${escapar(c.conta)}` : ""].filter(Boolean).join(" · ");
    return `${escapar(c.nome)}${det ? `<br><small class="text-muted">${det}</small>` : ""}`;
}

function rodape(principal, menuHtml) {
    return `${principal}
        <div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${menuHtml}</div>
        </div>`;
}

const botaoAcao = (acao, codigo, rotulo, { classe = "btn-light border", icone = "", permissao = "" } = {}) => {
    const aviso = permissao ? avisoPermissao(permissao) : "";
    const atr = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-conc="${acao}" data-codigo="${escapar(codigo)}"`;
    return `<button type="button" class="btn ${classe}" ${atr}>${icone ? `<i class="fas ${icone} mr-1"></i>` : ""}${rotulo}</button>`;
};

// ---------- Lançamentos da conta ----------

function desenharLancamento(d) {
    const m = d.lancamento;
    const conciliado = m.conciliado === "S";
    const titulo = escapar(m.historico || `Lançamento ${m.codigo}`);
    const selos = `${conciliado ? '<span class="badge badge-success">Conciliado</span>' : '<span class="badge badge-light border">Não conciliado</span>'} <span class="badge badge-light border">${m.tipo === "C" ? "Entrada" : "Saída"}</span>`;
    const subtitulo = `Lançamento ${escapar(m.codigo)} · ${selos}`;
    const indicadores = `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Valor</small><strong>${valorSinal(m.tipo, m.valor)}</strong><small>${dataBr(m.data_mvto)}</small></div>
            ${conciliado ? `<div class="pd-indicador${Number(m.saldo_apos) < 0 ? " alerta" : ""}"><small>Saldo da conta depois dele</small><strong>${moeda(m.saldo_apos)}</strong><small>conciliado em ${dataBr(m.data_conciliacao)}</small></div>` : '<div class="pd-indicador"><small>Conciliação</small><strong>Pendente</strong><small>marque e concilie na data escolhida</small></div>'}
        </div>`;
    const t = d.titulos;
    let titulos;
    if (t.bloqueado) titulos = bloqueado("Títulos baixados: sem permissão", t.mensagem);
    else if (!t.data.length) titulos = `<p class="text-muted mb-0">${t.ocultos ? `${t.ocultos} título(s) de empresa não liberada para você.` : "Lançamento direto: não há título ligado."}</p>`;
    else {
        titulos = t.data.map((x) => `
            <div class="border rounded p-2 mb-2">
                <div class="d-flex justify-content-between" style="gap:.5rem"><strong>${x.tipo === "R" ? "Receber" : "Pagar"} ${escapar(x.documento || x.codigo)}</strong><span class="grid-numero">${moeda(x.valor_pago)}</span></div>
                <div class="grid-subtitulo">${escapar(x.pessoa || "")}</div>
                <div class="grid-subtitulo">Vencimento ${dataBr(x.vencimento)}${x.data_pagamento ? ` · pago em ${dataBr(x.data_pagamento)}` : ""} · título de ${moeda(x.valor)}${Number(x.desconto) ? ` · desconto ${moeda(x.desconto)}` : ""}${Number(x.juros) + Number(x.multa) ? ` · juros/multa ${moeda(Number(x.juros) + Number(x.multa))}` : ""}</div>
            </div>`).join("")
            + (t.total > t.data.length ? `<p class="small text-muted mb-1">E mais ${t.total - t.data.length} título(s): veja em "Detalhes da baixa".</p>` : "")
            + (t.ocultos ? `<p class="small text-muted mb-0">${t.ocultos} título(s) de empresa não liberada para você.</p>` : "");
    }
    const o = d.origens;
    const origem = o.bloqueado ? bloqueado("Origem: sem permissão", o.mensagem) : `<ul class="pl-3 mb-0">${o.data.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>`;
    const extrato = d.extrato.length
        ? d.extrato.map((x) => `<div class="pd-linha pd-linha-item"><span>${dataBr(x.data)} · ${escapar(x.descricao)}<br><small class="text-muted">${x.origem === "F" ? "Open Finance" : "Arquivo OFX"}${x.acao_texto ? ` · ${escapar(x.acao_texto)}` : ""}</small></span><span>${valorSinal(x.tipo, x.valor)}</span></div>`).join("")
        : '<p class="text-muted mb-0">Nenhuma linha do extrato ligada a este lançamento.</p>';
    const corpo = `
        <section class="pd-secao">${indicadores}</section>
        <section class="pd-secao">
            <h3>Classificação</h3>
            ${linha("Conta", contaTexto(d.conta))}
            ${linha("Empresa", d.empresa ? escapar(d.empresa.nome) : "")}
            ${linha("Plano financeiro", m.plano ? `${escapar(m.plano)} - ${escapar(m.plano_nome || "")}` : "")}
            ${linha("Centro de custo", Number(m.centro) ? `${escapar(m.centro)} - ${escapar(m.centro_nome || "")}` : "")}
            ${linha("Data do lançamento", dataBr(m.data_mvto))}
            ${conciliado ? linha("Conciliado em", dataBr(m.data_conciliacao)) : ""}
        </section>
        <section class="pd-secao"><h3>Origem</h3>${origem}</section>
        <section class="pd-secao"><h3>Títulos baixados</h3>${titulos}</section>
        <section class="pd-secao"><h3>Extrato do banco</h3>${extrato}</section>`;
    const principal = [
        botaoAcao("detalhes", m.codigo, "Detalhes da baixa", { classe: "btn-primary", icone: "fa-receipt" }),
        conciliado
            ? botaoAcao("desconciliar_lanc", m.codigo, "Desconciliar", { icone: "fa-undo", permissao: "desconciliar" })
            : botaoAcao("conciliar_lanc", m.codigo, "Conciliar", { icone: "fa-check", permissao: "conciliar" }),
    ].join("");
    return { titulo, subtitulo, corpo, rodape: rodape(principal, menu(itensLancamento(m), m.codigo)) };
}

// ---------- Extrato do banco ----------

function desenharLinha(d) {
    const l = d.linha;
    const [rotulo, classe] = SITUACAO_LINHA[l.situacao] || ["", "badge-light border"];
    const titulo = escapar(l.descricao || `Linha ${l.codigo}`);
    const subtitulo = `${dataBr(l.data)} · <span class="badge ${classe}">${rotulo}</span>${l.situacao_banco === "P" && l.conciliado !== "S" ? ' <span class="badge badge-light border" title="Transação marcada como pendente no banco pelo Open Finance">Pendente no banco</span>' : ""}`;
    const imp = d.importacao;
    const pendente = l.situacao !== "conciliada" && l.situacao !== "ignorada";
    let par = "";
    if (l.situacao === "conciliada") {
        const v = l.vinculo || {};
        par = `<section class="pd-secao"><h3>Conciliada com</h3>
            ${(v.lancamentos || []).map((mv) => `<div class="pd-linha pd-linha-item"><span>Lançamento ${escapar(mv.id)}${mv.historico ? ` · ${escapar(mv.historico)}` : ""}<br><small class="text-muted">${dataBr(mv.data)}${mv.conciliado === "S" ? ` · conciliado em ${dataBr(mv.data_conciliacao)}` : ""}</small></span><span>${mv.valor !== undefined ? moeda(mv.valor) : ""}</span></div>`).join("") || '<p class="text-muted mb-0">Nenhum lançamento (pode ter sido excluído no desktop).</p>'}
            ${(v.titulos || []).length ? `<div class="grid-subtitulo mt-1">Títulos: ${v.titulos.map((x) => `${x.tipo === "R" ? "receber" : "pagar"} ${escapar(x.documento || x.codigo)}`).join(", ")}</div>` : ""}
            ${linha("Como", escapar(ACOES[l.acao] || ""))}
            ${linha("Conciliada em", l.conciliada_em ? dataBr(l.conciliada_em) : "")}
        </section>`;
    } else if (l.situacao === "ignorada") {
        par = `<section class="pd-secao"><h3>Ignorada</h3><p class="mb-0">${escapar(l.ignorada_motivo || "Sem motivo informado.")}</p></section>`;
    } else {
        par = `<section class="pd-secao"><h3>Sugestão</h3>${sugestaoHtml(l)}</section>`;
    }
    const candidatos = pendente ? `<section class="pd-secao"><h3>Outros pares com o mesmo valor</h3>${d.candidatos.length ? d.candidatos.map((c) => {
        const rotuloPar = c.tipo === "L" ? `Lançamento ${c.id} · ${c.historico} · ${moeda(c.valor)}` : `Título ${c.documento || c.id} · ${c.pessoa} · ${moeda(c.valor)}`;
        const aviso = avisoPermissao("conciliar");
        const atr = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-conc="usar_par" data-codigo="${l.codigo}" data-tipo="${c.tipo}" data-id="${c.id}"${c.tipo === "T" ? ` data-devido="${c.valor}"` : ""} data-rotulo="${escapar(rotuloPar)}"`;
        const texto = c.tipo === "L"
            ? `<strong>Lançamento ${escapar(c.id)}</strong><div class="grid-subtitulo">${escapar(c.historico)} · ${dataBr(c.data)}</div>`
            : `<strong>${c.pr === "R" ? "Receber" : "Pagar"} ${escapar(c.documento || c.id)}</strong><div class="grid-subtitulo">${escapar(c.pessoa)} · vence ${dataBr(c.vencimento)}</div>`;
        return `<div class="d-flex align-items-center border rounded p-2 mb-2" style="gap:.5rem"><div style="min-width:0;flex:1">${texto}</div><button type="button" class="btn btn-sm btn-outline-primary" ${atr}>Usar</button></div>`;
    }).join("") : '<p class="text-muted mb-0">Nenhum título em aberto ou lançamento não conciliado com o mesmo valor. Use "Buscar" para procurar por outro valor.</p>'}</section>` : "";
    const corpo = `
        <section class="pd-secao">
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>${l.tipo === "D" ? "Saída" : "Entrada"} no banco</small><strong>${valorSinal(l.tipo, l.valor)}</strong><small>${dataBr(l.data)}</small></div>
                <div class="pd-indicador"><small>Origem</small><strong>${l.origem === "F" ? "Open Finance" : "Arquivo OFX"}</strong><small>linha ${escapar(l.codigo)}</small></div>
            </div>
        </section>
        ${par}
        ${candidatos}
        <section class="pd-secao">
            <h3>Dados do banco</h3>
            ${linha("Documento", escapar(l.documento || ""))}
            ${linha("CPF/CNPJ", l.cnpj_cpf ? `<span class="grid-numero">${escapar(l.cnpj_cpf)}</span>` : "")}
            ${linha("Identificador", l.fitid ? `<span class="grid-numero">${escapar(l.fitid)}</span>` : "")}
            ${linha("Conta", contaTexto(d.conta))}
            ${linha("Empresa", d.empresa ? escapar(d.empresa.nome) : "")}
        </section>
        ${imp ? `<section class="pd-secao">
            <h3>Importação</h3>
            ${linha(imp.origem === "F" ? "Sincronização" : "Arquivo", escapar(imp.origem === "F" ? "Open Finance" : imp.arquivo || ""))}
            ${linha("Em", imp.data_importacao ? dataBr(imp.data_importacao) : "")}
            ${linha("Por", escapar(imp.usuario || ""))}
            ${linha("Período do extrato", imp.inicio ? `${dataBr(imp.inicio)} a ${dataBr(imp.fim)}` : "")}
        </section>` : ""}`;
    return { titulo, subtitulo, corpo, rodape: rodape(`${botaoPrincipal(l, { grande: true })}${l.situacao === "conciliada" ? "" : botaoAcao("abrir_linha", l.codigo, "Detalhe da linha", { icone: "fa-search" })}`, menu(itensLinha(l), l.codigo)) };
}

/**
 * Cria as duas prévias. `estado` é o da tela (tabelas, linhas e lançamentos da página); os registros carregados ficam em
 * estado.previaRegistros, para as ações do rodapé valerem mesmo quando o registro não está na página atual.
 */
export function criarPrevias(estado) {
    const ligadas = {};
    // Registros carregados pela prévia (os mapas da página são refeitos a cada carga da grade)
    estado.previaRegistros = { linhas: new Map(), lancamentos: new Map() };
    const paineis = {
        lancamentos: criarPainelDetalhe({
            chave: "conciliacao_lancamentos",
            carregar: async (id) => {
                const d = await carregar(`/conciliacao_bancaria/lancamentos/${encodeURIComponent(id)}/resumo`);
                estado.previaRegistros.lancamentos.set(Number(d.lancamento.codigo), d.lancamento);
                return d;
            },
            desenhar: desenharLancamento,
        }),
        extrato: criarPainelDetalhe({
            chave: "conciliacao_extrato",
            carregar: async (id) => {
                const d = await carregar(`/conciliacao_bancaria/extrato/linhas/${encodeURIComponent(id)}/resumo`);
                estado.previaRegistros.linhas.set(Number(d.linha.codigo), d.linha);
                return d;
            },
            desenhar: desenharLinha,
        }),
    };

    /** Liga a prévia da aba à grade (uma vez; a grade é recriada ao trocar as colunas, os eventos ficam no contêiner). */
    function ligar(aba) {
        if (ligadas[aba] || !paineis[aba]) return;
        const extrato = aba === "extrato";
        ligadas[aba] = ligarPreviaGrid({
            painel: paineis[aba],
            container: extrato ? "#area_extrato" : "#area_lancamentos",
            grid: extrato ? "#tabela_extrato" : "#tabela_lancamentos",
            tabela: () => estado.tabelas[aba],
            abrir: (codigo) => executarAcao(extrato ? "abrir_linha" : "detalhes", Number(codigo)),
        });
        // Celular: os cartões do extrato abrem a prévia (fora da caixa de marcar e dos botões)
        if (extrato) {
            $("#cards_extrato").on("click", ".conc-card", function (e) {
                if ($(e.target).closest("a, button, input, label, .dropdown-menu").length) return;
                const codigo = $(this).find(".cc-marcar").data("codigo");
                if (codigo) ligadas.extrato.mostrar(codigo);
            });
        }
    }

    return {
        /** Ao mostrar uma aba: liga a prévia dela e fecha a da outra. */
        aba(aba) {
            Object.entries(paineis).forEach(([nome, p]) => { if (nome !== aba && p.aberto()) p.fechar(); });
            ligar(aba);
        },
        /** Depois de gravar: recarrega a prévia aberta (a situação do registro pode ter mudado). */
        atualizar() {
            Object.values(paineis).forEach((p) => { if (p.aberto()) p.abrir(p.atual()); });
        },
    };
}
