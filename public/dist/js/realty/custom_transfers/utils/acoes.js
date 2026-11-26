import { escapar, base, itensMenu as montarItens, janela } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Menu "Mais ações" do Repasse personalizado (linha da grid, rodapé da prévia e visualização), com os botões da consulta
 * do desktop (u_consultaRepassePersonalizado.pas: Alterar = reapurar, Excluir, Imprimir) e o "Excel" da apuração:
 *   - Relatório (457.01): imprimir (modal com as opções do desktop: ordem Vencimento/Referência, proprietário em nova
 *     página e detalhes dos extras → PDF), reapurar, exportar os itens apurados (XLSX/CSV) e excluir;
 *   - Abrir: o proprietário (002.01) e a ordem de repasse (456.01), quando o relatório tem.
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<permissão> da .tela).
 */

const registros = new Map();
let aoMudar = null;
const abrirAba = (url) => { window.open(url, "_blank", "noopener"); };

export function configurarAcoes({ depoisDeMudar }) {
    aoMudar = depoisDeMudar || null;
}

export function lembrar(r) {
    if (!r || r.id === undefined) return;
    registros.set(String(r.id), { ...(registros.get(String(r.id)) || {}), ...r });
}

export const registro = (id) => registros.get(String(id)) || null;

export function itensMenu(r) {
    lembrar(r);
    return montarItens([
        ["Relatório", [
            ["imprimir", "fa-print", "Imprimir relatório (PDF)", { permissao: "repasse" }],
            ["reapurar", "fa-sync-alt", "Reapurar", { permissao: "repasse" }],
            ["itens_xlsx", "fa-file-excel", "Exportar os itens apurados (XLSX)", { permissao: "repasse" }],
            ["itens_csv", "fa-file-csv", "Exportar os itens apurados (CSV)", { permissao: "repasse" }],
            ["excluir", "fa-trash-alt", "Excluir", { permissao: "repasse" }],
        ]],
        ["Abrir", [
            ...(r.proprietario ? [["proprietario", "fa-user-tie", "Ver o proprietário"]] : []),
            ...(r.ordem_repasse ? [["ordem", "fa-file-invoice-dollar", "Abrir a ordem de repasse"]] : []),
        ]],
    ], { atributo: "acao-repasse", codigo: r.id });
}

const subtitulo = (r) => `Relatório ${escapar(r.id)} · ${escapar(r.proprietario_nome)} · ${escapar(r.periodo_texto || "")}`;

/** Opções do relatório do desktop (Ordem de impressão, Proprietário em nova página, Exibir detalhes dos extras) e o PDF. */
export function imprimirRelatorio(r) {
    const $m = janela("Imprimir relatório", subtitulo(r), "modal-md");
    $m.find(".modal-body").html(`
        <div class="form-group">
            <label class="d-block mb-1" id="rp_ordem_rotulo">Ordem de impressão</label>
            <div class="btn-group btn-group-toggle w-100" data-toggle="buttons" role="group" aria-labelledby="rp_ordem_rotulo">
                <label class="btn btn-outline-secondary active"><input type="radio" name="rp_ordem" value="vencimento" checked> Vencimento</label>
                <label class="btn btn-outline-secondary"><input type="radio" name="rp_ordem" value="referencia"> Referência</label>
            </div>
            <div class="ajuda">Dentro de cada proprietário e empresa: pelo vencimento do repasse ou pela referência (mês/ano, da mais recente).</div>
        </div>
        <div class="custom-control custom-checkbox mb-2">
            <input type="checkbox" class="custom-control-input" id="rp_nova_pagina" checked>
            <label class="custom-control-label" for="rp_nova_pagina">Proprietário em nova página</label>
        </div>
        <div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input" id="rp_extras" ${r.exibir_extras !== "N" ? "checked" : ""}>
            <label class="custom-control-label" for="rp_extras">Exibir detalhes dos extras</label>
            <div class="ajuda">Abaixo de cada item com outros valores, os lançamentos extras do imóvel na ordem de repasse (serviço, valor e D/C).</div>
        </div>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="rp_gerar"><i class="fas fa-file-pdf mr-1"></i>Gerar PDF</button>');
    $m.on("click", "#rp_gerar", () => {
        const params = new URLSearchParams({
            ordem: $m.find("input[name=rp_ordem]:checked").val() || "vencimento",
            nova_pagina: $("#rp_nova_pagina").is(":checked") ? "S" : "N",
            extras: $("#rp_extras").is(":checked") ? "S" : "N",
        });
        abrirAba(`${base()}/realty/custom_transfers/relatorio/${encodeURIComponent(r.id)}?${params}`);
        $m.modal("hide");
    });
}

/** Exclui os relatórios (itens e relatório). Tudo ou nada: a API devolve o motivo (403, 404 ou 409). */
export async function excluirRelatorios(ids, { depois } = {}) {
    const lista = ids.map(String).filter(Boolean);
    if (!lista.length) return false;
    const confirmar = await Swal.fire({
        icon: "warning",
        title: lista.length === 1 ? `Excluir o relatório ${lista[0]}?` : `Excluir ${lista.length} relatórios?`,
        html: "Os itens apurados e o relatório são apagados. Para ter o relatório de novo, faça uma nova apuração.",
        showCancelButton: true,
        confirmButtonText: "Excluir",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#c0392b",
        focusCancel: true,
    });
    if (!confirmar.isConfirmed) return false;
    const resultado = await api_requisicao("DELETE", `/repasse_personalizado/${lista.join(",")}`);
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível excluir");
        return false;
    }
    toastr["success"](resultado.dados.message, "Sucesso");
    if (depois) depois();
    return true;
}

/** Atalho para outra tela: sem a permissão dela, o aviso (o item do menu já mostra, isto é a segunda conferência). */
function irPara(permissao, url) {
    const aviso = avisoPermissao(permissao);
    if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    location.href = url;
    return null;
}

/** Cliques do menu (linha, prévia, visualização). */
export function ligarAcoes() {
    $(document).on("click", "[data-acao-repasse]", function (e) {
        e.preventDefault();
        const acao = String($(this).data("acao-repasse"));
        const r = registro($(this).data("codigo"));
        if (!r) return null;
        if (acao === "imprimir") return imprimirRelatorio(r);
        if (acao === "reapurar") return irPara("repasse", `${base()}/realty/custom_transfers/edit/${encodeURIComponent(r.id)}`);
        if (acao === "itens_xlsx" || acao === "itens_csv") return abrirAba(`${base()}/realty/custom_transfers/itens/${encodeURIComponent(r.id)}/${acao.slice(6)}`);
        if (acao === "excluir") return excluirRelatorios([r.id], { depois: aoMudar });
        if (acao === "proprietario") return irPara("proprietario", `${base()}/general/providers/view/${encodeURIComponent(r.proprietario)}`);
        if (acao === "ordem") return irPara("ordem", `${base()}/realty/transfer_orders/view/${encodeURIComponent(r.ordem_repasse)}`);
        return null;
    });
}
