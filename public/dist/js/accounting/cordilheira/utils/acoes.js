import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { baixarDaApi } from "../../../helpers/api/baixar.js";
import { abrirExportacao } from "../../../helpers/exportacao.js";
import { itensMenu as montarItens, janela, escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";

/*
 * Ações dos lotes do Cordilheira, usadas na listagem, na prévia e na página do lote: baixar, relatório, gerar de novo,
 * encerrar, reabrir e excluir. A API confere a permissão (1070) e devolve o motivo quando não dá.
 */

const COR = "#1e1d3f";
export const API = "/contabil_cordilheira";
export const periodo = (r) => (r.data_inicial === r.data_final ? dataBr(r.data_inicial) : `${dataBr(r.data_inicial)} a ${dataBr(r.data_final)}`);
export const lancamentos = (n) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? "lançamento" : "lançamentos"}`;
const caminho = (r) => `${API}/${encodeURIComponent(r.codigo)}`;

/* ---------------- pendências (erros e avisos da conferência) */

// Onde se corrige cada pendência
const CADASTROS = {
    plano_contabil: (c) => ["accounting/accounting_plan/edit/", c, "Abrir a conta"],
    contabil_historico: (c) => ["accounting/histories/edit/", c, "Abrir o histórico"],
    empresas: (c) => ["general/companies/edit/", c, "Abrir a empresa"],
};
/** Uma linha por pendência, com o link do cadastro em outra aba: a janela continua aberta para conferir de novo. */
export function listaPendencias(pendencias) {
    return `<ul class="list-unstyled mb-0">${pendencias.map((p) => {
        const [rota, codigo, texto] = CADASTROS[p.cadastro] ? CADASTROS[p.cadastro](p.codigo) : [];
        const link = rota && codigo ? ` <a href="${base()}/${rota}${encodeURIComponent(codigo)}" target="_blank" rel="noopener" class="text-nowrap">${texto} <i class="fas fa-external-link-alt fa-xs"></i></a>` : "";
        const exemplos = p.lancamentos && p.lancamentos.length ? `<div class="grid-subtitulo">${p.lancamentos.length === 1 ? "Lançamento" : "Lançamentos"} ${p.lancamentos.join(", ")}${p.qtd > p.lancamentos.length ? ` e mais ${(p.qtd - p.lancamentos.length).toLocaleString("pt-BR")}` : ""}</div>` : "";
        return `<li class="mb-2">${escapar(p.mensagem)}${link}${exemplos}</li>`;
    }).join("")}</ul>`;
}

/** Erro da API: com pendências, a janela traz a lista e os links; sem elas, o aviso comum. */
export async function mostrarErro(r, titulo) {
    const pendencias = r.dados && r.dados.pendencias;
    if (!pendencias || !pendencias.length) { await avisarErroApi(r, titulo); return; }
    await Swal.fire({
        icon: "warning", title: titulo, confirmButtonText: "Entendi", confirmButtonColor: COR, width: 640,
        html: `<p>Corrija os itens abaixo e gere de novo.</p><div class="text-left small">${listaPendencias(pendencias)}</div>`,
    });
}

async function confirmar({ titulo, html, botao, icone = "question" }) {
    const d = await Swal.fire({ icon: icone, title: titulo, html, showCancelButton: true, confirmButtonText: botao, cancelButtonText: "Cancelar", confirmButtonColor: COR });
    return d.isConfirmed;
}
/** Envia e avisa; devolve os dados ou null quando a API recusou (o aviso já apareceu). */
async function enviar(metodo, url, corpo, falha) {
    const r = await api_requisicao(metodo, url, corpo);
    if (!r.ok) { await mostrarErro(r, falha); return null; }
    toastr["success"](escapar(r.dados.message));
    return r.dados;
}

/* ---------------- arquivos */

/** Um lote baixa o TXT; vários, um ZIP. */
export const baixar = (codigos) => (codigos.length === 1
    ? baixarDaApi(`${API}/${encodeURIComponent(codigos[0])}/arquivo`, `cordilheira_lote_${codigos[0]}.txt`)
    : baixarDaApi(`${API}/arquivos?lotes=${codigos.map(encodeURIComponent).join(",")}`, "cordilheira_lotes.zip"));

export function exportarLote(r, formato, { texto = "", total = null } = {}) {
    const params = new URLSearchParams({ lote: r.codigo, ...(texto ? { texto } : {}) });
    abrirExportacao({ url: `${base()}/accounting/cordilheira/exportar/${formato}?${params}`, formato, titulo: `Lote ${r.codigo} do Cordilheira`, total: total === null ? r.qtd_lancamentos : total });
}

/* ---------------- situação do lote */

export async function encerrar(r) {
    const aviso = r.alterados_depois ? `<p class="text-danger">${lancamentos(r.alterados_depois)} ${r.alterados_depois === 1 ? "mudou" : "mudaram"} depois do envio. Confira antes de encerrar.</p>` : "";
    const html = `${aviso}<p class="mb-0">Encerre depois de importar o arquivo no Cordilheira. O lote não poderá mais ser gerado de novo nem excluído.</p>`;
    return await confirmar({ titulo: `Encerrar o lote ${r.codigo}?`, html, botao: "Encerrar" }) ? enviar("POST", `${caminho(r)}/encerrar`, {}, "Não foi possível encerrar o lote") : null;
}

export async function reabrir(r) {
    const html = "<p class=\"mb-0\">O lote volta a poder ser gerado de novo ou excluído. Se o arquivo já foi importado no Cordilheira, desfaça a importação lá para não lançar duas vezes.</p>";
    return await confirmar({ titulo: `Reabrir o lote ${r.codigo}?`, html, botao: "Reabrir", icone: "warning" }) ? enviar("POST", `${caminho(r)}/reabrir`, {}, "Não foi possível reabrir o lote") : null;
}

export async function excluir(lista) {
    const encerrados = lista.filter((r) => r.situacao === "E");
    if (encerrados.length) {
        await Swal.fire({ icon: "info", title: "Há lote encerrado na seleção", text: `Desmarque ou reabra antes: ${encerrados.map((r) => r.codigo).join(", ")}.`, confirmButtonText: "Entendi" });
        return null;
    }
    const um = lista.length === 1;
    const html = `<p class="mb-0">O arquivo guardado é apagado e os lançamentos voltam para a fila da exportação.</p>`;
    return await confirmar({ titulo: um ? `Excluir o lote ${lista[0].codigo}?` : `Excluir ${lista.length} lotes?`, html, botao: "Excluir", icone: "warning" })
        ? enviar("DELETE", `${API}/${lista.map((r) => encodeURIComponent(r.codigo)).join(",")}`, null, "Não foi possível excluir") : null;
}

/** Janela "Gerar de novo": o mesmo número de lote, com os lançamentos que estão pendentes agora. */
export function refazer(r) {
    return new Promise((resolver) => {
        let feito = null;
        const $m = janela(`Gerar o lote ${r.codigo} de novo`, escapar(r.empresa_texto), "");
        $m.find(".modal-body").html(`
            <p>O número do lote continua o mesmo. O arquivo é refeito com os lançamentos do período que não estão em outro lote; os deste lote que ficarem fora do período voltam para a fila.</p>
            <div class="form-row">
                <div class="form-group col-6 mb-0"><label for="refazer_de" class="obrigatorio">De</label><input type="date" id="refazer_de" class="form-control" value="${escapar(r.data_inicial)}"></div>
                <div class="form-group col-6 mb-0"><label for="refazer_ate" class="obrigatorio">Até</label><input type="date" id="refazer_ate" class="form-control" value="${escapar(r.data_final)}"></div>
            </div>`);
        $m.find(".modal-footer").html('<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="refazer_gravar">Gerar de novo</button>');
        $m.on("click", "#refazer_gravar", async function () {
            const corpo = { data_inicial: $m.find("#refazer_de").val(), data_final: $m.find("#refazer_ate").val() };
            $m.find("#refazer_de").toggleClass("is-invalid", !corpo.data_inicial);
            $m.find("#refazer_ate").toggleClass("is-invalid", !corpo.data_final || corpo.data_final < corpo.data_inicial);
            if ($m.find(".is-invalid").trigger("focus").length) return;
            $(this).prop("disabled", true);
            feito = await enviar("PUT", `${caminho(r)}/refazer`, corpo, "Não foi possível gerar de novo");
            $(this).prop("disabled", false);
            if (feito) $m.modal("hide");
        });
        $m.on("hidden.bs.modal", () => resolver(feito));
    });
}

/* ---------------- menu */

const SEM_ARQUIVO = "O lote foi gerado no SAX desktop, que não guarda o arquivo aqui. Gere de novo para baixar pelo Maestria ERP.";
export const motivoSemArquivo = (r) => (r.tem_arquivo ? "" : SEM_ARQUIVO);

/** Itens do menu "Mais ações" de um lote. */
export function itensMenu(r) {
    const encerrado = r.situacao === "E" ? "O lote está encerrado. Reabra antes." : "";
    return montarItens([
        ["Arquivo", [
            ["baixar", "fa-download", "Baixar arquivo", { permissao: "consultar", indisponivel: motivoSemArquivo(r) }],
            ["gerar", "fa-sync-alt", "Gerar de novo", { indisponivel: encerrado }],
        ]],
        ["Lançamentos do lote", [
            ["pdf", "fa-file-pdf", "Relatório em PDF", { permissao: "exportar" }],
            ["xlsx", "fa-file-excel", "Exportar para Excel", { permissao: "exportar" }],
            ["csv", "fa-file-csv", "Exportar para CSV", { permissao: "exportar" }],
        ]],
        ["Lote", [
            r.situacao === "E" ? ["reabrir", "fa-lock-open", "Reabrir"] : ["encerrar", "fa-lock", "Encerrar", { indisponivel: r.qtd_lancamentos ? "" : "O lote não tem lançamentos." }],
            ["excluir", "fa-trash-alt", "Excluir", { indisponivel: encerrado }],
        ]],
    ], { atributo: "acao-cordilheira", codigo: r.codigo });
}

/** Liga os itens do menu dentro de `raiz`; registro(codigo) devolve o lote e aoConcluir(acao) atualiza a tela. */
export function ligarAcoes(raiz, { registro, aoConcluir }) {
    $(raiz).on("click", "[data-acao-cordilheira]", async function (e) {
        e.preventDefault();
        const r = registro(String($(this).attr("data-codigo")));
        if (!r) return;
        const acao = $(this).attr("data-acao-cordilheira");
        if (acao === "baixar") { baixar([r.codigo]); return; }
        if (["xlsx", "csv", "pdf"].includes(acao)) { exportarLote(r, acao); return; }
        const feito = await { gerar: refazer, encerrar, reabrir, excluir: (x) => excluir([x]) }[acao](r);
        if (feito) aoConcluir(acao);
    });
}

/** Total por lote gerado, para a mensagem final. */
export const resumoLotes = (lotes) => `<ul class="text-left small mb-0">${lotes.slice(0, 10).map((l) => `<li>Lote ${l.lote}: ${escapar(l.empresa_nome)}, ${periodo(l)}, ${lancamentos(l.qtd_lancamentos)}, ${moeda(l.total)}</li>`).join("")}${lotes.length > 10 ? `<li>e mais ${lotes.length - 10}</li>` : ""}</ul>`;
