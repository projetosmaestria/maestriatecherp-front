import { escapar, moeda, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, tabela, listaPaginada, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" da empresa (linha da listagem e prévia). As integrações do desktop (~50 telas de parâmetro) que
 * ainda não foram refeitas ficam no SAX desktop; aqui só o que faz sentido na web:
 *   - Parâmetros da empresa, Receitas SPED Fiscal (o assunto do SPED nos parâmetros), Conciliadora (menu Integrações) e WhatsApp/MaestriaTech Chat (aba Aplicativo);
 *   - Integrações ativas (janela só leitura, sem nenhum dado de acesso);
 *   - atalhos já filtrados pela empresa: faturamentos (033.01) e contas a pagar (115.01);
 *   - janelas de consulta: contas a receber em aberto (102.01), usuários liberados e séries/transações.
 */

const empresas = new Map();
export function lembrar(e) {
    if (!e || e.codigo === undefined) return;
    empresas.set(String(e.codigo), { ...(empresas.get(String(e.codigo)) || {}), ...e });
}

const GRUPOS = [
    ["Configurar", [
        ["ver_parametros", "fa-sliders-h", "Parâmetros da empresa"],
        ["receitas_sped", "fa-file-code", "Receitas SPED Fiscal"],
        ["ver_conciliadora", "fa-credit-card", "Conciliadora (cartões)"],
        ["ver_whatsapp", "fab fa-whatsapp", "MaestriaTech Chat (WhatsApp)"],
        ["integracoes", "fa-plug", "Integrações ativas"],
    ]],
    ["Consultar", [
        ["faturamentos", "fa-file-invoice", "Notas / faturamentos da empresa"],
        ["receber", "fa-hand-holding-usd", "Contas a receber em aberto"],
        ["pagar", "fa-file-invoice-dollar", "Contas a pagar da empresa"],
        ["usuarios", "fa-users", "Usuários liberados"],
        ["series", "fa-list-ol", "Séries e transações"],
    ]],
];

export function itensMenu(e) {
    lembrar(e);
    return montarItens(GRUPOS, { atributo: "acao-empresa", codigo: e.codigo });
}

const nomeDe = (e) => e.nome_fantasia || e.razao_social || `Empresa ${e.codigo}`;
const subtitulo = (e) => `${escapar(nomeDe(e))}${e.cnpj ? ` · ${escapar(e.cnpj)}` : ""}`;

async function integracoes(e) {
    const $m = janela("Integrações ativas", subtitulo(e), "modal-lg");
    try {
        const d = await consultar(`/empresa/${encodeURIComponent(e.codigo)}/integracoes`);
        $m.find(".modal-body").html(`
            <p class="text-muted small">Só os nomes das integrações ativadas para esta empresa (na Loja de integrações ou ligadas no SAX desktop). Usuários, senhas, tokens e chaves nunca aparecem aqui.</p>
            ${d.data.length ? `<ul class="list-group">${d.data.map((i) => `<li class="list-group-item d-flex align-items-center flex-wrap" style="gap:.35rem"><i class="fas fa-plug ${i.ligada ? "text-success" : "text-muted"} mr-1"></i>${escapar(i.nome)}${i.ligada ? ' <span class="badge badge-success">Ligada</span>' : ' <span class="badge badge-light border">Ativada</span>'}${i.tela ? ` <a class="ml-auto small" href="${window.base_url || ""}/${i.tela}/${encodeURIComponent(e.codigo)}">Configurar</a>` : ""}</li>`).join("")}</ul>` : '<p class="mb-0">Nenhuma integração ativada para esta empresa.</p>'}
            <a class="btn btn-outline-primary btn-sm mt-3" href="${window.base_url || ""}/param/integracoes/loja/${encodeURIComponent(e.codigo)}"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>`);
    } catch (r) { falhou($m, r); }
}

async function usuarios(e) {
    const $m = janela("Usuários liberados", subtitulo(e), "modal-lg");
    try {
        const d = await consultar(`/empresa/${encodeURIComponent(e.codigo)}/usuarios`);
        $m.find(".modal-body").html(`
            <p class="text-muted small">Colaboradores com esta empresa liberada em Cadastros &gt; Colaboradores &gt; Liberação de filial. Supervisores veem todas as empresas mesmo sem a liberação.</p>
            ${tabela([["Colaborador"], ["E-mail"], ["Situação"]], d.data.map((u) => `<tr><td><div class="grid-titulo">${escapar(u.apelido || u.nome)}${u.supervisor === "S" ? ' <span class="badge badge-light border">Supervisor</span>' : ""}</div><div class="grid-subtitulo">${escapar(u.nome || "")} · Cód. ${escapar(u.codigo)}</div></td><td>${escapar(u.email || "—")}</td><td>${String(u.ativo || "S").toUpperCase() === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'}</td></tr>`), "Nenhum colaborador tem esta empresa liberada.")}`);
    } catch (r) { falhou($m, r); }
}

const MODELOS = { 55: "NF-e", 65: "NFC-e", 57: "CT-e", 58: "MDF-e", 99: "NFS-e", "01": "Nota modelo 1" };
async function series(e) {
    const $m = janela("Séries e transações", subtitulo(e));
    try {
        const d = await consultar(`/empresa/${encodeURIComponent(e.codigo)}/series_transacoes`);
        $m.find(".modal-body").html(`
            <p class="text-muted small">Consulta. O cadastro de séries e transações da empresa é feito no SAX desktop.</p>
            <h6 class="mt-2">Séries</h6>
            ${tabela([["Nome"], ["Série"], ["Modelo"], ["Origem"], ["Última numeração", true]], d.series.map((s) => `<tr><td>${escapar(s.nome)}${s.gerar === "N" ? ' <span class="badge badge-light border">não gera</span>' : ""}</td><td class="grid-numero">${escapar(s.serie)}</td><td>${escapar(MODELOS[s.modelo] || s.modelo)}</td><td>${s.origem === "T" ? "Terceiros" : "Própria"}</td><td class="text-right grid-numero">${Number(s.ultima || 0).toLocaleString("pt-BR")}</td></tr>`), "Nenhuma série cadastrada.")}
            <h6 class="mt-3">Transações</h6>
            ${tabela([["Código"], ["Nome"], ["Tipo"], ["Gera financeiro"]], d.transacoes.map((t) => `<tr><td class="grid-numero">${escapar(t.codigo)}</td><td>${escapar(t.nome)}</td><td>${t.ent_sai === "E" ? "Entrada" : "Saída"}</td><td>${t.gera_financeiro === "S" ? "Sim" : "Não"}</td></tr>`), "Nenhuma transação cadastrada.")}`);
    } catch (r) { falhou($m, r); }
}

function receber(e) {
    listaPaginada({
        titulo: "Contas a receber em aberto", subtitulo: subtitulo(e),
        url: `/contas_receber?filial=${encodeURIComponent(e.codigo)}&situacao=pendentes`,
        vazio: "Nenhum título em aberto nesta empresa.",
        cabecalho: [["Documento"], ["Cliente"], ["Vencimento"], ["Valor", true]],
        resumo: (d) => `${Number(d.total).toLocaleString("pt-BR")} título(s) em aberto`,
        desenhar: (t) => {
            const vencido = t.vencimento && t.vencimento < new Date().toISOString().slice(0, 10);
            return `<tr><td class="grid-numero">${escapar(t.documento || t.codigo)}</td><td>${escapar(t.cliente_nome || "")}</td><td class="${vencido ? "text-danger" : ""}">${dataBr(t.vencimento)}</td><td class="text-right grid-numero">${moeda(t.valor)}</td></tr>`;
        },
    });
}

const abrir = (rota) => { location.href = `${base()}/${rota}`; };

export function executar(acao, e) {
    const rotulo = nomeDe(e);
    switch (acao) {
        case "ver_parametros": return abrir(`param/companies/parameters/${e.codigo}`);
        case "receitas_sped": return abrir(`param/companies/parameters/${e.codigo}?assunto=sped_fiscal`);
        case "ver_conciliadora": return abrir(`param/integracoes/conciliadora/${e.codigo}`);
        case "ver_whatsapp": return abrir(`param/companies/parameters/${e.codigo}#tab-aplicativo`);
        case "integracoes": return integracoes(e);
        case "usuarios": return usuarios(e);
        case "series": return series(e);
        case "receber": return receber(e);
        case "faturamentos":
            return abrirTelaFiltrada({ chave: "faturamentos", rota: "financial/billings", condicao: condicaoEm("filial", e.codigo, rotulo), filtros: { texto: "", ent_sai: "", situacao_nfe: "", data_inicial: "", data_final: "" } });
        case "pagar":
            return abrirTelaFiltrada({ chave: "pagamentos", rota: "financial/payments", condicao: condicaoEm("filial", e.codigo, rotulo), filtros: { texto: "", situacao: "todos", aprovado: "", filial: "", data_inicial: "", data_final: "" } });
        default: return null;
    }
}

export function ligarAcoesEmpresa() {
    $(document).on("click", "[data-acao-empresa]", function (ev) {
        ev.preventDefault();
        const e = empresas.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        executar($(this).data("acao-empresa"), e);
    });
}
