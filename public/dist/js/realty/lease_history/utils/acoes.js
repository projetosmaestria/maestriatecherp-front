import { itensMenu as montarItens, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" do registro do histórico de locações (linha da listagem e prévia). A consulta do desktop
 * (u_consultaAuditoriaLocacao.pas) só tem o submenu de impressão (relatório do histórico da locação); na web entram
 * também os atalhos da locação do registro:
 *   - Ver todo o histórico desta locação (filtra a listagem pela locação);
 *   - Nova observação nesta locação;
 *   - Abrir a locação (permissão 449.01 da tela de Locações; sem ela o item mostra o aviso — data-aviso-abrir_locacao);
 *   - Relatório: histórico da locação (PDF), como o relatorioHistoricoLocacoes.fr3 do desktop.
 * Registro de contrato excluído não tem "Abrir a locação" nem "Nova observação".
 */

const registros = new Map();
let filtrarLocacao = null;

/** filtrar(numero): filtra a listagem pela locação (só na listagem). */
export function configurarAcoes({ filtrar } = {}) {
    filtrarLocacao = filtrar || null;
}

export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    registros.set(String(r.codigo), { ...(registros.get(String(r.codigo)) || {}), ...r });
}

/** Registro já carregado na grid ou na prévia. */
export const registro = (codigo) => registros.get(String(codigo)) || null;

export function itensMenu(r) {
    lembrar(r);
    const excluido = r.locacao_situacao === "X";
    const indisponivel = excluido ? { indisponivel: "O contrato desta locação foi excluído." } : {};
    return montarItens([
        ["Locação", [
            ["filtrar", "fa-filter", "Ver todo o histórico desta locação"],
            ["nova", "fa-plus", "Nova observação nesta locação", indisponivel],
            ["abrir_locacao", "fa-file-contract", "Abrir a locação", { permissao: "abrir_locacao", ...indisponivel }],
        ]],
        ["Relatórios", [["relatorio", "fa-file-pdf", "Histórico da locação (PDF)"]]],
    ], { atributo: "acao-historico", codigo: r.codigo });
}

export function ligarAcoesHistorico() {
    $(document).on("click", "[data-acao-historico]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-historico");
        const r = registros.get(String($(this).data("codigo")));
        if (!r) return;
        const numero = encodeURIComponent(r.locacao);
        if (acao === "filtrar") {
            if (filtrarLocacao) filtrarLocacao(r.locacao);
            else location.href = `${base()}/realty/lease_history?locacao=${numero}`;
        }
        if (acao === "nova") location.href = `${base()}/realty/lease_history/create?locacao=${numero}`;
        if (acao === "abrir_locacao") location.href = `${base()}/realty/leases/view/${numero}`;
        if (acao === "relatorio") window.open(`${base()}/realty/lease_history/relatorio/${numero}`, "_blank", "noopener");
    });
}
