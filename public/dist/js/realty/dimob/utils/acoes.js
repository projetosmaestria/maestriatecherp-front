import { base, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";
import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Menu "Mais ações" da Consulta Dimob (linha da grid, rodapé da prévia e visualização), com as ações da consulta do
 * desktop (u_consultaDimob.pas: "Imprimir" = informe de rendimentos e o menu "Alterar valores apurados para o Informe de
 * Rendimentos") e os atalhos do par:
 *   - Informe de rendimentos deste proprietário (462.01): abre a tela do informe com a empresa, o ano e o proprietário;
 *   - Alterar valores do mês (462.02): abre a visualização, onde se escolhe o mês;
 *   - Ver o proprietário (002.01) e o locatário (001.01); abrir a ordem de IR do ano (458.01).
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela).
 */

const registros = new Map();

export function lembrar(r) {
    if (!r || r.id === undefined) return;
    registros.set(String(r.id), { ...(registros.get(String(r.id)) || {}), ...r });
}

export const registro = (id) => registros.get(String(id)) || null;

export function itensMenu(r) {
    lembrar(r);
    return montarItens([
        ["Imposto de renda", [
            ["informe", "fa-file-invoice", "Informe de rendimentos deste proprietário", { permissao: "informe" }],
            ["alterar", "fa-pen", "Alterar valores do mês", { permissao: "alterar" }],
            ["ordem", "fa-search-dollar", "Abrir a ordem de IR do ano", { permissao: "ordem" }],
        ]],
        ["Abrir", [
            ...(r.proprietario ? [["proprietario", "fa-user-tie", "Ver o proprietário", { permissao: "proprietario" }]] : []),
            ...(r.locatario ? [["locatario", "fa-user", "Ver o locatário", { permissao: "locatario" }]] : []),
        ]],
    ], { atributo: "acao-dimob", codigo: r.id });
}

/** Tela do informe de rendimentos com a empresa, o ano e o proprietário (e o locatário, se pedido) já escolhidos. */
export function urlInforme(r, { comLocatario = false } = {}) {
    const p = { filial: r.filial, ano: r.ano, proprietario: r.proprietario, proprietario_nome: `${r.proprietario} - ${r.proprietario_nome}` };
    if (comLocatario && r.locatario) Object.assign(p, { locatario: r.locatario, locatario_nome: `${r.locatario} - ${r.locatario_nome}` });
    return `${base()}/realty/income_reports?${new URLSearchParams(p)}`;
}

function negado(permissao) {
    const aviso = avisoPermissao(permissao);
    if (aviso) Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    return !!aviso;
}

function irPara(permissao, url) {
    if (negado(permissao)) return null;
    location.href = url;
    return null;
}

/** A ordem IRPF da empresa e do ano (abre a visualização; sem ordem, a listagem filtrada pelo ano e pela empresa). */
async function abrirOrdem(r) {
    if (negado("ordem")) return;
    const resultado = await api_requisicao("GET", `/imposto_renda/?${new URLSearchParams({ ano: r.ano, filial: r.filial, limit: 1 })}`);
    const ordem = resultado.ok && resultado.dados && Array.isArray(resultado.dados.data) ? resultado.dados.data[0] : null;
    if (ordem) {
        location.href = `${base()}/realty/income_tax_orders/view/${encodeURIComponent(ordem.id)}`;
        return;
    }
    try {
        sessionStorage.setItem("imposto_renda_filtros", JSON.stringify({ texto: "", filial: String(r.filial || ""), ano: String(r.ano || "") }));
        sessionStorage.removeItem("imposto_renda_filtro_avancado");
    } catch (e) { /* armazenamento indisponível: abre sem o filtro */ }
    location.href = `${base()}/realty/income_tax_orders`;
}

/** Cliques do menu (linha, prévia, visualização). `aoAlterar(r)`: na visualização, abre a alteração do mês escolhido. */
export function ligarAcoes({ aoAlterar = null } = {}) {
    $(document).on("click", "[data-acao-dimob]", function (e) {
        e.preventDefault();
        const acao = String($(this).data("acao-dimob"));
        const r = registro($(this).data("codigo"));
        if (!r) return null;
        if (acao === "informe") return irPara("informe", urlInforme(r));
        if (acao === "alterar") {
            if (negado("alterar")) return null;
            if (aoAlterar) return aoAlterar(r);
            location.href = `${base()}/realty/dimob/view/${encodeURIComponent(r.id)}?alterar=1`;
            return null;
        }
        if (acao === "ordem") return abrirOrdem(r);
        if (acao === "proprietario") return irPara("proprietario", `${base()}/general/providers/view/${encodeURIComponent(r.proprietario)}`);
        if (acao === "locatario") return irPara("locatario", `${base()}/general/clients/view/${encodeURIComponent(r.locatario)}`);
        return null;
    });
}
