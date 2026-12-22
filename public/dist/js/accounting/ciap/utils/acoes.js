import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { itensMenu as montarItens, janela, tabela, escapar, moeda, qtd, dataBr, base } from "../../../helpers/acoes_registro.js";
import { buscarNota, textoNota } from "../../../helpers/buscas/nota.js";

/*
 * Ações do CIAP: crédito, parcelas e baixa de um bem (menu da grid, prévia e visualização) e a busca de bens novos no
 * espelho fiscal. A API confere as permissões (398 e 399) e devolve o motivo quando não dá.
 */

const COR = "#375265";
export const nomeBem = (r) => `${r.codigo_bem} - ${r.produto_nome}`;
export const hoje = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

/** Envia e avisa; devolve os dados ou null quando a API recusou (o aviso já apareceu). */
export async function enviar(metodo, url, corpo, falha) {
    const r = await api_requisicao(metodo, url, corpo);
    if (!r.ok) { avisarErroApi(r, falha); return null; }
    if (r.dados && r.dados.message) toastr["success"](r.dados.message, "Sucesso");
    return r.dados || {};
}

const confirmar = async (title, text, confirmButtonText, perigo = false) => (await Swal.fire({
    icon: "warning", title, text, showCancelButton: true, confirmButtonText, cancelButtonText: "Cancelar", confirmButtonColor: perigo ? "#c0392b" : COR,
})).isConfirmed;

export const creditar = (codigos, valor) => enviar("POST", "/contabil_ciap/creditar", { codigos, creditar: valor }, valor === "S" ? "Não foi possível ativar o crédito" : "Não foi possível desativar o crédito");
export async function gerarParcelas(codigos, jaTem) {
    if (jaTem && !await confirmar("Gerar as parcelas de novo?", "As parcelas ainda não usadas em SPED são refeitas com o valor do bem, e as alterações manuais nelas se perdem.", "Gerar de novo")) return null;
    return enviar("POST", "/contabil_ciap/parcelas/gerar", { codigos }, "Não foi possível gerar as parcelas");
}

/** Itens do menu "Mais ações" de um bem. */
export function itensMenu(r) {
    const baixado = r.situacao === "B" ? "O bem já foi baixado: desfaça a baixa antes." : "";
    return montarItens([
        ["Crédito", [
            r.creditar === "S"
                ? ["desativar", "fa-toggle-off", "Desativar o crédito", { permissao: "creditar" }]
                : ["ativar", "fa-toggle-on", "Ativar o crédito", { permissao: "creditar" }],
            ["gerar", "fa-calendar-alt", r.geradas ? "Gerar as parcelas de novo" : "Gerar as parcelas", { indisponivel: baixado || (r.creditar === "S" ? "" : "Ative o crédito antes de gerar as parcelas.") }],
        ]],
        ["Bem", [
            r.situacao === "B" ? ["desfazer-baixa", "fa-undo", "Desfazer a baixa"] : ["baixa", "fa-sign-out-alt", "Baixar o bem"],
            ["produto", "fa-box", "Abrir o produto", { permissao: "livre" }],
        ]],
    ], { atributo: "acao-ciap", codigo: r.codigo });
}

/** Janela da baixa: motivo, data, nota de saída (venda) e se a parcela do mês é apropriada. */
export async function baixar(r) {
    if (avisoPermissao("baixa")) return null;
    let nota = null;
    return new Promise((resolver) => {
        let resultado = null;
        const $m = janela("Baixar o bem", escapar(nomeBem(r)), "");
        $m.find(".modal-body").html(`
            <div class="form-group"><label for="baixa_tipo" class="obrigatorio">Motivo</label>
                <select id="baixa_tipo" class="form-control"><option value="AT">Venda ou transferência</option><option value="PE">Perda, extravio ou deterioração</option><option value="OT">Outra saída</option></select></div>
            <div class="form-group"><label for="baixa_data" class="obrigatorio">Data da saída</label><input type="date" id="baixa_data" class="form-control" value="${hoje()}" min="${escapar(r.data_entrada || "1996-01-01")}" max="2099-12-31"></div>
            <div class="form-group" id="baixa_grupo_nota"><label for="baixa_nota" class="obrigatorio">Nota de saída</label>
                <button type="button" id="baixa_nota" class="form-control text-left text-truncate text-muted">Selecione a nota</button><div class="ajuda">Nota da mesma empresa que tenha este produto.</div></div>
            <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input" id="baixa_apropriar"><label class="custom-control-label" for="baixa_apropriar">Apropriar a parcela do mês da baixa</label></div>
            <div class="ajuda">As parcelas seguintes ainda não usadas em SPED são retiradas. Confirme com o contador se a parcela do mês da saída é creditada no seu estado.</div>`);
        $m.find(".modal-footer").html('<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="baixa_gravar">Baixar o bem</button>');
        $m.on("change", "#baixa_tipo", function () { $m.find("#baixa_grupo_nota").toggleClass("d-none", this.value !== "AT"); });
        $m.on("click", "#baixa_nota", () => buscarNota({
            titulo: "Nota de saída do bem", params: { cli_for: "", ent_sai: "S", filial: r.filial },
            aoSelecionar: (x) => { nota = x; $m.find("#baixa_nota").text(textoNota(x)).removeClass("text-muted is-invalid"); },
        }));
        $m.on("click", "#baixa_gravar", async function () {
            const tipo = $m.find("#baixa_tipo").val();
            if (tipo === "AT" && !nota) { $m.find("#baixa_nota").addClass("is-invalid").trigger("focus"); return; }
            $(this).prop("disabled", true);
            const dados = await enviar("POST", `/contabil_ciap/${encodeURIComponent(r.codigo)}/baixa`, {
                tipo, data: $m.find("#baixa_data").val(), nota: tipo === "AT" ? nota.codigo : null, apropriar: $m.find("#baixa_apropriar").is(":checked") ? "S" : "N",
            }, "Não foi possível baixar o bem");
            $(this).prop("disabled", false);
            if (dados) { resultado = dados; $m.modal("hide"); }
        });
        $m.on("hidden.bs.modal", () => resolver(resultado));
    });
}

export async function desfazerBaixa(r) {
    if (!await confirmar("Desfazer a baixa?", "O bem volta a apropriar o crédito e as parcelas que faltam são geradas de novo.", "Desfazer a baixa")) return null;
    return enviar("DELETE", `/contabil_ciap/${encodeURIComponent(r.codigo)}/baixa`, undefined, "Não foi possível desfazer a baixa");
}

/** Liga os itens do menu. registro(codigo) devolve o bem já carregado; aoConcluir() recarrega a tela. */
export function ligarAcoes(container, { registro, aoConcluir }) {
    const executar = {
        ativar: (r) => creditar([r.codigo], "S"),
        desativar: (r) => creditar([r.codigo], "N"),
        gerar: (r) => gerarParcelas([r.codigo], r.geradas > 0),
        baixa: baixar,
        "desfazer-baixa": desfazerBaixa,
        produto: (r) => { location.href = `${base()}/general/products/view/${encodeURIComponent(r.produto)}`; return null; },
    };
    $(container).on("click", "[data-acao-ciap]", async function (e) {
        e.preventDefault();
        const r = registro(String($(this).attr("data-codigo")));
        const acao = executar[$(this).attr("data-acao-ciap")];
        if (r && acao && await acao(r)) aoConcluir();
    });
}

/** Janela "Buscar no espelho": mostra os bens novos do período e inclui os da lista. */
export function abrirSincronizacao({ empresas, filial, aoConcluir }) {
    const $m = janela("Buscar no espelho fiscal", "Produtos do tipo Patrimônio com ICMS nas notas de compra");
    const inicio = `${hoje().slice(0, 4)}-01-01`;
    $m.find(".modal-body").html(`
        <div class="row">
            <div class="col-12 col-md-6"><div class="form-group"><label for="sinc_filial" class="obrigatorio">Empresa</label><select id="sinc_filial" class="form-control">${empresas.length > 1 ? '<option value="">Todas as liberadas</option>' : ""}${empresas.map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join("")}</select></div></div>
            <div class="col-6 col-md-3"><div class="form-group"><label for="sinc_inicio" class="obrigatorio">Entrada de</label><input type="date" id="sinc_inicio" class="form-control" value="${inicio}" min="1996-01-01" max="2099-12-31"></div></div>
            <div class="col-6 col-md-3"><div class="form-group"><label for="sinc_fim" class="obrigatorio">Até</label><input type="date" id="sinc_fim" class="form-control" value="${hoje()}" min="1996-01-01" max="2099-12-31"></div></div>
        </div>
        <div class="ajuda mb-2">Os bens entram sem crédito. Confira o cadastro e ative o crédito de cada um. O espelho fiscal do período precisa estar sincronizado.</div>
        <div id="sinc_lista"></div>`);
    $m.find("#sinc_filial").val(filial ? String(filial) : empresas.length > 1 ? "" : String((empresas[0] || {}).valor || ""));
    $m.find(".modal-footer").append('<button type="button" class="btn btn-primary" id="sinc_incluir" disabled>Incluir no CIAP</button>');
    const periodo = () => ({ filiais: $m.find("#sinc_filial").val() || empresas.map((e) => e.valor).join(","), data_inicial: $m.find("#sinc_inicio").val(), data_final: $m.find("#sinc_fim").val() });
    let pedido = 0;
    async function carregar() {
        const este = ++pedido;
        $m.find("#sinc_incluir").prop("disabled", true).text("Incluir no CIAP");
        $m.find("#sinc_lista").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Procurando…</div>');
        const r = await api_requisicao("GET", `/contabil_ciap/pendentes?${new URLSearchParams(periodo())}`);
        if (este !== pedido) return;
        if (!r.ok) { $m.find("#sinc_lista").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível procurar agora.")}</div>`); return; }
        const d = r.dados;
        $m.find("#sinc_lista").html(`${d.total >= d.limite ? `<div class="alert alert-warning py-2 small">Mostrando os primeiros ${qtd(d.limite, 0)} itens. Inclua e busque de novo para ver o restante.</div>` : ""}
            ${tabela([["Bem"], ["Nota de compra"], ["Entrada"], ["ICMS", true], ["DIFAL", true]], d.itens.map((i) => `
                <tr><td><div class="grid-titulo">${escapar(i.produto_nome)}</div><div class="grid-subtitulo">Produto ${escapar(i.produto)} · ${qtd(i.quantidade)} ${escapar(i.unidade)}</div></td>
                <td><div>NF ${escapar(i.numero_nf)}, item ${escapar(i.item)}</div><div class="grid-subtitulo">${escapar(i.fornecedor_nome)}</div></td>
                <td class="text-nowrap">${dataBr(i.data_entrada)}</td><td class="text-right text-nowrap grid-numero">${moeda(i.valor_icms)}</td><td class="text-right text-nowrap grid-numero">${moeda(i.valor_difal)}</td></tr>`),
            "Nenhum bem novo no espelho fiscal deste período.")}`);
        $m.find("#sinc_incluir").prop("disabled", !d.total).text(d.total ? `Incluir ${d.total} ${d.total === 1 ? "bem" : "bens"}` : "Incluir no CIAP");
    }
    $m.on("change", "#sinc_filial, #sinc_inicio, #sinc_fim", carregar);
    $m.on("click", "#sinc_incluir", async function () {
        $(this).prop("disabled", true);
        const dados = await enviar("POST", "/contabil_ciap/sincronizar", periodo(), "Não foi possível incluir os bens");
        if (dados) { $m.modal("hide"); aoConcluir(); } else $(this).prop("disabled", false);
    });
    carregar();
}
