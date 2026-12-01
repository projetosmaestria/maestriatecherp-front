import { base, itensMenu as montarItens, janela, escapar, moeda } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { carregarResumo, dataBr } from "./detalhe.js";

/*
 * Menu "Mais ações" do Movimento de aluguel por período (linha da grid e rodapé da prévia): a ordem de locação (455.01),
 * o locatário (001.01), o proprietário (002.01), o imóvel (445.01) e os títulos gerados pela ordem para a locação e o
 * proprietário (janela com os títulos e o atalho para cada um no Contas a receber, 102.01). Sem a permissão o item aparece
 * e o clique mostra o aviso (data-aviso-<ação> da .tela).
 */

const registros = new Map();

export function lembrar(r) {
    if (!r || !r.chave) return;
    registros.set(String(r.chave), { ...(registros.get(String(r.chave)) || {}), ...r });
}

export const registro = (chave) => registros.get(String(chave)) || null;

export const urlOrdem = (r) => `${base()}/realty/lease_orders/view/${encodeURIComponent(r.ordem)}`;

export function itensMenu(r) {
    lembrar(r);
    return montarItens([
        ["Ordem", [
            ["ordem", "fa-file-invoice-dollar", `Abrir a ordem de locação ${r.ordem}`, { permissao: "ordem" }],
            ["titulos", "fa-receipt", "Títulos gerados no Contas a receber", { permissao: "titulos" }],
        ]],
        ["Abrir", [
            ...(r.locatario ? [["locatario", "fa-user", "Ver o locatário", { permissao: "locatario" }]] : []),
            ...(r.proprietario ? [["proprietario", "fa-user-tie", "Ver o proprietário", { permissao: "proprietario" }]] : []),
            ...(r.imovel && r.tipo_imovel !== "S" ? [["imovel", "fa-building", "Ver o imóvel", { permissao: "imovel" }]] : []),
        ]],
    ], { atributo: "acao-movimento", codigo: r.chave });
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

/** Abre a ordem de locação (duplo clique, Enter e "Abrir a ordem"). */
export const abrirOrdem = (r) => irPara("ordem", urlOrdem(r));

/** Janela com os títulos a receber gerados pela ordem para a locação, o imóvel e o proprietário (sem repetir o título). */
async function abrirTitulos(r) {
    if (negado("titulos")) return;
    const $m = janela("Títulos gerados", `Ordem ${escapar(r.ordem)} · ${escapar(r.imovel_nome)} · ${escapar(r.proprietario_nome)}`, "modal-lg");
    try {
        const dados = r.titulos ? r : await carregarResumo(r.chave);
        const lista = dados.titulos || [];
        $m.find(".modal-body").html(lista.length
            ? `<div class="table-responsive"><table class="table table-sm mb-0">
                <thead><tr><th>Documento</th><th>Vencimento</th><th class="text-right">Valor</th><th class="text-right">Pago</th><th></th></tr></thead>
                <tbody>${lista.map((t) => `<tr>
                    <td class="grid-numero">${escapar(t.documento)}<div class="grid-subtitulo">Cód. ${escapar(t.codigo)}</div></td>
                    <td>${escapar(dataBr(t.vencimento))}${t.data_pagamento ? `<div class="grid-subtitulo">Pago em ${escapar(dataBr(t.data_pagamento))}</div>` : ""}</td>
                    <td class="text-right text-nowrap">${moeda(t.valor)}</td>
                    <td class="text-right text-nowrap">${Number(t.valor_pago) ? moeda(t.valor_pago) : '<span class="badge badge-warning">Pendente</span>'}</td>
                    <td class="text-right"><a class="btn btn-sm btn-light border" href="${base()}/financial/receipts/view/${encodeURIComponent(t.codigo)}">Abrir</a></td>
                </tr>`).join("")}</tbody></table></div>`
            : '<p class="text-muted mb-0">A ordem ainda não gerou títulos a receber para esta locação e este proprietário (ordem em aberto ou em prévia).</p>');
    } catch (e) {
        $m.find(".modal-body").html(`<p class="text-danger mb-0">${escapar((e && e.mensagem) || "Não foi possível carregar os títulos agora.")}</p>`);
    }
}

/** Cliques do menu (linha e prévia). */
export function ligarAcoes() {
    $(document).on("click", "[data-acao-movimento]", function (e) {
        e.preventDefault();
        const acao = String($(this).data("acao-movimento"));
        const r = registro($(this).data("codigo"));
        if (!r) return null;
        if (acao === "ordem") return abrirOrdem(r);
        if (acao === "titulos") return abrirTitulos(r);
        if (acao === "locatario") return irPara("locatario", `${base()}/general/clients/view/${encodeURIComponent(r.locatario)}`);
        if (acao === "proprietario") return irPara("proprietario", `${base()}/general/providers/view/${encodeURIComponent(r.proprietario)}`);
        if (acao === "imovel") return irPara("imovel", `${base()}/realty/properties/view/${encodeURIComponent(r.imovel)}`);
        return null;
    });
}
