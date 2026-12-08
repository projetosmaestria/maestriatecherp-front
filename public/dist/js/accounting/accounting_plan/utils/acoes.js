import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Ações de Contábil e Escrita > Plano contábil: o menu de contexto da consulta do desktop (u_consultaPlanoContabil.pas)
 * que vale na web. As quatro primeiras agem no plano inteiro (ficam em "Ações do plano" no cabeçalho, no menu de cada
 * conta e no rodapé da prévia):
 *   - Atualizar titular das contas (064.03): a conta titular, o nível e sintética/analítica de todas as contas pelo código;
 *   - Sincronizar com o plano financeiro (064.03, só com o plano idêntico): copia o que falta e liga as contas, sem apagar;
 *   - Gerar plano idêntico ao plano financeiro (174.01): apaga e recria o plano contábil a partir do plano financeiro;
 *   - Ajustar estrutura do código (064.03): completa com zeros os grupos do código, no padrão 00.00.000.000.0000.0000.
 * Cada uma simula na API (?simular=1), mostra o que muda e só grava com a confirmação. A conta tem ainda o atalho para
 * a conta ligada no plano financeiro. Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-* na .tela).
 */

let opcoesPlano = { plano_identico: true, mensagem_identico: "" };

/** Opções da API (GET /plano_contabil/opcoes): plano idêntico, mensagem do bloqueio... */
export function definirOpcoes(o) {
    opcoesPlano = { ...opcoesPlano, ...(o || {}) };
}
export const opcoes = () => opcoesPlano;
export const planoIdentico = () => !!opcoesPlano.plano_identico;

const LINK_FINANCEIRO = () => `${base()}/financial/financial_plan`;
const qtd = (n) => (Number(n) || 0).toLocaleString("pt-BR");

/**
 * Aviso de que, com o plano idêntico, a conta é incluída, alterada ou excluída no plano financeiro (como o desktop,
 * que desabilita Novo, Alterar e Excluir), com o atalho para lá.
 */
export function avisarPlanoIdentico() {
    Swal.fire({
        icon: "info",
        title: "Plano contábil idêntico ao plano financeiro",
        html: `<p class="mb-2">${escapar(opcoesPlano.mensagem_identico)}</p>`,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-chart-line mr-1"></i> Abrir o plano financeiro',
        cancelButtonText: "Fechar",
    }).then((r) => {
        if (r.isConfirmed) location.href = LINK_FINANCEIRO();
    });
}
if (!window.__planoIdenticoLigado) {
    window.__planoIdenticoLigado = true;
    $(document).on("click", "[data-plano-identico]", (e) => {
        e.preventDefault();
        avisarPlanoIdentico();
    });
}

/** Atributos do link de incluir/alterar/excluir: com o plano idêntico, o aviso; senão o link com a permissão (linkPermitido). */
export function linkCadastro(atributosNormais) {
    return planoIdentico() ? 'href="#" data-plano-identico="1"' : atributosNormais;
}

const ACOES_PLANO = () => [
    ["titular", "fa-project-diagram", "Atualizar titular das contas", { permissao: "alterar" }],
    ["sincronizar", "fa-sync-alt", "Sincronizar com o plano financeiro", {
        permissao: "alterar",
        indisponivel: planoIdentico() ? "" : "Sincronizar só vale com o plano contábil idêntico ao plano financeiro (Parâmetros do sistema > Contábil: plano contábil). Com o parâmetro em Não, o plano contábil é cadastrado à parte.",
    }],
    ["gerar", "fa-clone", "Gerar plano idêntico ao plano financeiro", { permissao: "gerar" }],
    ["estrutura", "fa-ruler-combined", "Ajustar estrutura do código", { permissao: "alterar" }],
];

/** Itens de "Ações do plano" no cabeçalho da listagem. */
export function itensPlano() {
    return montarItens([["Plano contábil inteiro", ACOES_PLANO()]], { atributo: "acao-plano", codigo: "" });
}

/** Itens do menu "Mais ações" de uma conta da grid, da prévia ou da tela do registro. */
export function itensMenu(r) {
    return montarItens([
        ["Conta", [["financeiro", "fa-chart-line", "Abrir a conta no plano financeiro", {}]]],
        ["Plano contábil inteiro", ACOES_PLANO()],
    ], { atributo: "acao-plano", codigo: r.codigo });
}

// ---------------------------------------------------------------------------------------------------------------
// Peças das confirmações
// ---------------------------------------------------------------------------------------------------------------

const carregando = (texto) => Swal.fire({ title: "Calculando…", text: texto, allowOutsideClick: false, didOpen: () => Swal.showLoading() });

/** Tabela com rolagem (as listas podem ter dezenas de contas). */
function tabela(cabecalho, linhas, total) {
    if (!linhas.length) return "";
    return `<div class="table-responsive text-left plano-acao-tabela"><table class="table table-sm mb-1">
            <thead><tr>${cabecalho.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
            <tbody>${linhas.join("")}</tbody></table></div>
        ${total > linhas.length ? `<p class="small text-muted mb-2">… e mais ${qtd(total - linhas.length)}.</p>` : ""}`;
}

const caixa = (classe, icone, titulo, html) => `<div class="alert ${classe} text-left small mb-2"><div class="font-weight-bold mb-1"><i class="fas ${icone} mr-1"></i>${titulo}</div>${html}</div>`;

/** Simula a ação na API; devolve os dados ou null (o aviso da API já foi mostrado). */
async function simular(rota, texto, titulo) {
    carregando(texto);
    const r = await api_requisicao("POST", `/plano_contabil/${rota}?simular=1`, {});
    Swal.close();
    if (!r.ok) {
        avisarErroApi(r, titulo);
        return null;
    }
    return r.dados || {};
}

/** Grava a ação depois da confirmação; true quando gravou. */
async function gravar(rota, titulo, tituloSucesso) {
    Swal.fire({ title: "Gravando…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const r = await api_requisicao("POST", `/plano_contabil/${rota}`, {});
    if (!r.ok) {
        avisarErroApi(r, titulo);
        return false;
    }
    await Swal.fire({ icon: "success", title: tituloSucesso, text: (r.dados && r.dados.message) || "" });
    return true;
}

async function confirmar({ titulo, html, botao, largura = 760 }) {
    const r = await Swal.fire({
        icon: "question", title: titulo, html, width: largura,
        showCancelButton: true, confirmButtonText: botao, cancelButtonText: "Cancelar", focusCancel: true,
    });
    return r.isConfirmed;
}

// ---------------------------------------------------------------------------------------------------------------
// Ações
// ---------------------------------------------------------------------------------------------------------------

/** Atualizar titular das contas: conta titular (a superior pelo código), nível e sintética/analítica. */
export async function atualizarTitular() {
    const s = await simular("atualizar_titular", "Conferindo a conta superior de cada conta pelo código.", "Não foi possível atualizar o titular");
    if (!s) return false;
    const exemplos = Array.isArray(s.exemplos) ? s.exemplos : [];
    const semSuperior = Array.isArray(s.exemplos_sem_superior) ? s.exemplos_sem_superior : [];
    const avisoSemSuperior = s.sem_superior
        ? caixa("alert-warning", "fa-exclamation-triangle", `${qtd(s.sem_superior)} conta(s) com a conta superior não cadastrada`,
            `<p class="mb-1">Elas ficam sem titular até a conta superior ser cadastrada (ou o código ser ajustado):</p>
            <ul class="mb-0 pl-3 plano-acao-lista">${semSuperior.map((c) => `<li>${escapar(c.cod_contabil)} - ${escapar(c.nome)}</li>`).join("")}</ul>`)
        : "";
    if (!Number(s.alteradas)) {
        Swal.fire({ icon: "success", title: "Nada a atualizar", html: `<p>As ${qtd(s.total)} contas já estão com a conta titular, o nível e a classificação certos.</p>${avisoSemSuperior}`, width: 640 });
        return false;
    }
    const campo = (a, d) => (String(a) === String(d) ? escapar(d) : `<s class="text-muted">${escapar(a)}</s> → <b>${escapar(d)}</b>`);
    const linhas = exemplos.map((e) => `<tr><td class="text-nowrap">${escapar(e.cod_contabil)}<div class="small text-muted">${escapar(e.nome)}</div></td>
        <td>${campo(e.antes.titular, e.depois.titular)}</td><td class="text-nowrap">${campo(e.antes.nivel, e.depois.nivel)}</td><td>${campo(e.antes.ana_sin, e.depois.ana_sin)}</td></tr>`);
    const ok = await confirmar({
        titulo: "Atualizar o titular das contas?",
        botao: "Atualizar titular",
        html: `<p class="mb-2">${qtd(s.alteradas)} de ${qtd(s.total)} conta(s) mudam: a conta titular passa a ser a conta superior pelo código (01.01.001 → 01.01), o nível segue o código e a conta com subcontas fica sintética.</p>
            ${tabela(["Conta", "Titular", "Nível gravado", "Sintética/analítica"], linhas, Number(s.alteradas))}
            ${avisoSemSuperior}
            <p class="small text-muted mb-0">Cada conta alterada fica no histórico de alterações.</p>`,
    });
    return ok && gravar("atualizar_titular", "Não foi possível atualizar o titular", "Titular atualizado");
}

/** Sincronizar com o plano financeiro: copia o que falta e atualiza o que mudou, sem apagar nada. */
export async function sincronizar() {
    if (!planoIdentico()) {
        Swal.fire({ icon: "info", title: "Plano contábil cadastrado à parte", text: "Sincronizar só vale com o plano contábil idêntico ao plano financeiro (Parâmetros do sistema > Contábil: plano contábil)." });
        return false;
    }
    const s = await simular("sincronizar", "Comparando o plano financeiro com o plano contábil.", "Não foi possível sincronizar");
    if (!s) return false;
    const conflitos = Array.isArray(s.exemplos_conflitos) ? s.exemplos_conflitos : [];
    const avisoConflitos = s.conflitos
        ? caixa("alert-warning", "fa-exclamation-triangle", `${qtd(s.conflitos)} conta(s) do plano financeiro não são copiadas`,
            `<ul class="mb-0 pl-3 plano-acao-lista">${conflitos.map((c) => `<li>${escapar(c.cod_contabil || "(sem código)")} - ${escapar(c.nome)}: ${escapar(c.motivo)}</li>`).join("")}</ul>`)
        : "";
    const soContabil = s.so_contabil
        ? caixa("alert-info", "fa-info-circle", `${qtd(s.so_contabil)} conta(s) só no plano contábil`, "Ficam como estão: sincronizar não apaga nada. Para deixar o plano contábil igual ao financeiro, use \"Gerar plano idêntico\".")
        : "";
    if (!Number(s.incluidas) && !Number(s.alteradas) && !Number(s.ligadas)) {
        Swal.fire({ icon: "success", title: "Plano contábil em dia", html: `<p>As ${qtd(s.financeiro)} contas do plano financeiro já estão no plano contábil.</p>${avisoConflitos}${soContabil}`, width: 640 });
        return false;
    }
    const incluidas = (s.exemplos_incluidas || []).map((c) => `<tr><td class="text-nowrap">${escapar(c.cod_contabil)}</td><td>${escapar(c.nome)}</td><td><span class="badge badge-success">Incluída</span></td></tr>`);
    const alteradas = (s.exemplos_alteradas || []).map((c) => `<tr><td class="text-nowrap">${escapar(c.cod_contabil)}</td><td>${escapar(c.nome)}</td><td><span class="badge badge-info">${escapar((c.campos || []).join(", "))}</span></td></tr>`);
    const ok = await confirmar({
        titulo: "Sincronizar com o plano financeiro?",
        botao: "Sincronizar",
        html: `<ul class="text-left mb-2">
                <li><b>${qtd(s.incluidas)}</b> conta(s) do plano financeiro entram no plano contábil;</li>
                <li><b>${qtd(s.alteradas)}</b> conta(s) contábil(eis) são atualizadas com o nome, o código e a classificação do plano financeiro;</li>
                <li><b>${qtd(s.ligadas)}</b> conta(s) do plano financeiro ficam ligadas à cópia no plano contábil.</li>
            </ul>
            ${tabela(["Código", "Conta", "O que muda"], [...incluidas, ...alteradas], Number(s.incluidas) + Number(s.alteradas))}
            ${avisoConflitos}${soContabil}
            <p class="small text-muted mb-0">Nenhuma conta é apagada. As contas incluídas e alteradas ficam no histórico de alterações.</p>`,
    });
    return ok && gravar("sincronizar", "Não foi possível sincronizar", "Plano contábil sincronizado");
}

/** Gerar plano contábil idêntico: apaga e recria a partir do plano financeiro (barrado se sumiria conta em uso). */
export async function gerarIdentico() {
    const s = await simular("gerar_identico", "Conferindo as contas em uso e o plano financeiro.", "Não foi possível gerar o plano contábil");
    if (!s) return false;
    const perdidas = Array.isArray(s.perdidas) ? s.perdidas : [];
    const repetidos = Array.isArray(s.repetidos) ? s.repetidos : [];
    if (!s.pode_gerar) {
        Swal.fire({
            icon: "warning",
            title: "O plano contábil não pode ser gerado",
            width: 720,
            html: `${perdidas.length ? caixa("alert-warning", "fa-lock", `${qtd(perdidas.length)} conta(s) contábil(eis) em uso não existem no plano financeiro e sumiriam`,
                `<ul class="mb-0 pl-3 plano-acao-lista">${perdidas.map((p) => `<li>${escapar(p.cod_contabil)} - ${escapar(p.nome)} (reduzido ${escapar(p.reduzido)}): ${escapar((p.usos || []).join(", "))}</li>`).join("")}</ul>
                <p class="mb-0 mt-1">Cadastre essas contas no plano financeiro com o mesmo código reduzido ou use "Sincronizar com o plano financeiro", que não apaga nada.</p>`) : ""}
                ${repetidos.length ? caixa("alert-warning", "fa-clone", "O plano financeiro tem código contábil repetido ou vazio",
                `<ul class="mb-0 pl-3 plano-acao-lista">${repetidos.map((r) => `<li>${escapar(r.cod_contabil)}: ${qtd(r.contas)} conta(s)</li>`).join("")}</ul>`) : ""}`,
        });
        return false;
    }
    const ok = await confirmar({
        titulo: "Gerar o plano contábil idêntico ao plano financeiro?",
        botao: "Apagar e gerar de novo",
        largura: 640,
        html: `<ul class="text-left mb-2">
                <li>as <b>${qtd(s.contabil)}</b> conta(s) do plano contábil são <b>apagadas</b>${s.apagadas_sem_uso ? ` (${qtd(s.apagadas_sem_uso)} delas não existem no plano financeiro e não voltam; nenhuma está em uso)` : ""};</li>
                <li>as <b>${qtd(s.financeiro)}</b> conta(s) do plano financeiro são copiadas com o mesmo código reduzido;</li>
                <li>cada conta do plano financeiro fica ligada à sua cópia;</li>
                <li>os relatórios em que cada conta sai voltam ao padrão (todos) e o código relacional passa a ser o do plano financeiro.</li>
            </ul>
            <p class="small text-muted mb-0">Tudo é feito de uma vez: se algo falhar, o plano contábil fica como estava. Os lançamentos contábeis continuam nas mesmas contas (mesmo código reduzido).</p>`,
    });
    return ok && gravar("gerar_identico", "Não foi possível gerar o plano contábil", "Plano contábil gerado");
}

/** Ajustar estrutura do código: completa com zeros os grupos (1.1.01 → 01.01.001). */
export async function ajustarEstrutura() {
    const s = await simular("ajustar_estrutura", "Conferindo o código de cada conta no padrão.", "Não foi possível ajustar a estrutura");
    if (!s) return false;
    const conflitos = Array.isArray(s.conflitos) ? s.conflitos : [];
    const fora = Array.isArray(s.exemplos_fora_do_padrao) ? s.exemplos_fora_do_padrao : [];
    const avisoFora = s.fora_do_padrao
        ? caixa("alert-warning", "fa-exclamation-triangle", `${qtd(s.fora_do_padrao)} código(s) que o ajuste não resolve`,
            `<ul class="mb-0 pl-3 plano-acao-lista">${fora.map((c) => `<li>${escapar(c.cod_contabil)} - ${escapar(c.nome)}: ${escapar((c.avisos || []).join(", "))}</li>`).join("")}</ul>
            <p class="mb-0 mt-1">Corrija esses códigos na conta.</p>`)
        : "";
    if (conflitos.length) {
        Swal.fire({
            icon: "warning", title: "A estrutura não pode ser ajustada", width: 720,
            html: caixa("alert-warning", "fa-clone", "Códigos que ficariam repetidos",
                `<ul class="mb-0 pl-3 plano-acao-lista">${conflitos.map((c) => `<li>${escapar((c.contas || []).join(" e "))} → ${escapar(c.cod_contabil)}</li>`).join("")}</ul>
                <p class="mb-0 mt-1">Corrija essas contas antes de ajustar.</p>`) + avisoFora,
        });
        return false;
    }
    if (!Number(s.alteradas)) {
        Swal.fire({ icon: "success", title: "Nada a ajustar", html: `<p>Os códigos das ${qtd(s.total)} contas já estão no padrão 00.00.000.000.0000.0000.</p>${avisoFora}`, width: 640 });
        return false;
    }
    const linhas = (s.exemplos || []).map((e) => `<tr><td class="text-nowrap"><s class="text-muted">${escapar(e.de)}</s></td><td class="text-nowrap"><b>${escapar(e.para)}</b></td><td>${escapar(e.nome)}</td></tr>`);
    const avisoIdentico = s.plano_identico
        ? caixa("alert-info", "fa-info-circle", "Plano contábil idêntico ao plano financeiro",
            "O código ajustado aqui volta a ser o do plano financeiro na próxima cópia (ao gravar a conta no plano financeiro ou sincronizar). Para manter o ajuste, corrija o código também no plano financeiro.")
        : "";
    const ok = await confirmar({
        titulo: "Ajustar a estrutura do código?",
        botao: "Ajustar códigos",
        html: `<p class="mb-2">${qtd(s.alteradas)} de ${qtd(s.total)} código(s) ganham zeros à esquerda em cada grupo, no padrão 00.00.000.000.0000.0000 (o código reduzido não muda).</p>
            ${tabela(["Hoje", "Fica", "Conta"], linhas, Number(s.alteradas))}
            ${avisoIdentico}${avisoFora}
            <p class="small text-muted mb-0">Depois do ajuste, use "Atualizar titular das contas" para ligar cada conta à sua conta superior.</p>`,
    });
    return ok && gravar("ajustar_estrutura", "Não foi possível ajustar a estrutura", "Estrutura ajustada");
}

/** Abre a conta ligada no plano financeiro (com mais de uma ligada, deixa escolher). */
export async function abrirNoFinanceiro(codigo, registro) {
    let ligadas = registro && Array.isArray(registro.plano_financeiro) ? registro.plano_financeiro : null;
    if (!ligadas) {
        const r = await api_get(`/plano_contabil/${encodeURIComponent(codigo)}`).catch(() => null);
        ligadas = r && Array.isArray(r.plano_financeiro) ? r.plano_financeiro : [];
    }
    if (!ligadas.length) {
        Swal.fire({ icon: "info", title: "Sem ligação com o plano financeiro", text: "Nenhuma conta do plano financeiro está ligada a esta conta contábil." });
        return;
    }
    const url = (f) => `${LINK_FINANCEIRO()}/view/${encodeURIComponent(f.codigo)}`;
    if (ligadas.length === 1) {
        location.href = url(ligadas[0]);
        return;
    }
    Swal.fire({
        icon: "info",
        title: "Contas do plano financeiro ligadas",
        html: `<div class="list-group text-left">${ligadas.map((f) => `<a class="list-group-item list-group-item-action" href="${url(f)}">${escapar(f.cod_contabil)} - ${escapar(f.nome)}</a>`).join("")}</div>`,
        showConfirmButton: false,
        showCloseButton: true,
    });
}

/**
 * Liga os cliques dos itens do menu (cabeçalho, grid, prévia e tela do registro).
 * registro(codigo): os dados da conta, se já carregados; aoConcluir: recarrega o que estiver na tela.
 */
export function ligarAcoes(container, { registro = () => null, aoConcluir } = {}) {
    $(container).on("click", "[data-acao-plano]", async function (e) {
        e.preventDefault();
        const acao = $(this).attr("data-acao-plano");
        const codigo = $(this).attr("data-codigo");
        if (acao === "financeiro") {
            abrirNoFinanceiro(codigo, registro(codigo));
            return;
        }
        const executar = { titular: atualizarTitular, sincronizar, gerar: gerarIdentico, estrutura: ajustarEstrutura }[acao];
        if (executar && (await executar()) && aoConcluir) aoConcluir();
    });
}
