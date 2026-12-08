import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { seloSituacao } from "./comum.js";

/*
 * Importar a planilha de retrabalhos (1048.07). O PHP lê a planilha (ppcp/reworks/importar/ler, PhpSpreadsheet), acha a
 * linha do cabeçalho (ID, OP, CLIENTE, DEALER, CIDADE, UF, DATA ABERTURA, DATA DA OCORRÊNCIA, CLASSIFICAÇÃO,
 * DESCRIÇÃO DO PRODUTO, STATUS; o título e o logo ficam nas linhas de cima) e devolve as linhas; a API confere cada uma
 * (POST /retrabalho/importar com simular: true: incluir, atualizar, ignorar ou erro, com os avisos) e grava só depois
 * da confirmação (simular: false). O ID da planilha não duplica: repetir a importação ignora as linhas já importadas
 * (ou as regrava, com "atualizar").
 */

const ACOES = { incluir: ["Incluir", "success"], atualizar: ["Atualizar", "primary"], ignorar: ["Já importada", "secondary"], erro: ["Com erro", "danger"] };
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");

function modal() {
    $("#modal-importar-retrabalhos").remove();
    $("body").append(`
        <div class="modal fade" id="modal-importar-retrabalhos" tabindex="-1" role="dialog" aria-labelledby="titulo_importar_retrabalhos" aria-hidden="true">
            <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_importar_retrabalhos">Importar planilha de retrabalhos</h5>
                        <div class="grid-subtitulo">Planilha com as colunas ID, OP (número do pedido), CLIENTE, DEALER, CIDADE, UF, DATA ABERTURA, DATA DA OCORRÊNCIA, CLASSIFICAÇÃO, DESCRIÇÃO DO PRODUTO e STATUS</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <div class="form-row align-items-end">
                            <div class="form-group col-lg-8">
                                <label for="ri_arquivo">Planilha (XLSX, XLS ou CSV)</label>
                                <div class="custom-file">
                                    <input type="file" class="custom-file-input" id="ri_arquivo" accept=".xlsx,.xls,.csv">
                                    <label class="custom-file-label" for="ri_arquivo" data-browse="Escolher">Escolha a planilha</label>
                                </div>
                            </div>
                            <div class="form-group col-lg-4">
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="ri_atualizar">
                                    <label class="custom-control-label" for="ri_atualizar">Atualizar as linhas já importadas</label>
                                </div>
                            </div>
                        </div>
                        <p class="ajuda mt-n2">Nada é gravado agora: primeiro aparece a conferência de cada linha. Cliente, dealer, cidade e UF vêm do pedido (as diferenças viram aviso).
                            O ID não duplica: importar de novo a mesma planilha ignora as linhas já importadas.</p>
                        <div id="ri_previa"></div>
                    </div>
                    <div class="modal-footer">
                        <span class="mr-auto grid-subtitulo" id="ri_resumo"></span>
                        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                        <button type="button" class="btn btn-primary" id="ri_confirmar" disabled><i class="fas fa-check mr-1"></i>Importar</button>
                    </div>
                </div>
            </div>
        </div>`);
    return $("#modal-importar-retrabalhos");
}

function desenharPrevia(resultado, numeros) {
    const linhas = resultado.linhas || [];
    const filtro = $("#ri_filtro").val() || "";
    const visiveis = linhas.filter((l) => !filtro || l.acao === filtro || (filtro === "avisos" && l.avisos.length));
    const r = resultado.resumo || {};
    const botao = (valor, texto, qtd) => `<option value="${valor}">${texto}${qtd !== undefined ? ` (${numero(qtd)})` : ""}</option>`;
    return `
        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
            <span class="badge badge-success">${numero(r.incluir)} a incluir</span>
            ${r.atualizar ? `<span class="badge badge-primary">${numero(r.atualizar)} a atualizar</span>` : ""}
            <span class="badge badge-secondary">${numero(r.ignorar)} já importadas</span>
            <span class="badge badge-danger">${numero(r.erro)} com erro</span>
            <select id="ri_filtro" class="form-control form-control-sm ml-auto" style="max-width:220px" aria-label="Mostrar">
                ${botao("", "Todas as linhas", linhas.length)}${botao("incluir", "A incluir", r.incluir)}${botao("atualizar", "A atualizar", r.atualizar)}
                ${botao("ignorar", "Já importadas", r.ignorar)}${botao("erro", "Com erro", r.erro)}${botao("avisos", "Com avisos", linhas.filter((l) => l.avisos.length).length)}
            </select>
        </div>
        <div class="table-responsive"><table class="table table-sm grid-padrao mb-0">
            <thead><tr><th>Linha</th><th>ID</th><th>Pedido / cliente</th><th>Ocorrência</th><th>Classificação</th><th>Situação</th><th>Conferência</th></tr></thead>
            <tbody>${visiveis.slice(0, 500).map((l) => {
                const [nome, cor] = ACOES[l.acao] || [l.acao, "secondary"];
                const e = l.exibir || {};
                const mensagens = [...l.erros.map((t) => `<li class="text-danger">${escapar(t)}</li>`), ...l.avisos.map((t) => `<li>${escapar(t)}</li>`)].join("");
                return `<tr>
                    <td class="grid-numero">${escapar(numeros[l.linha - 1] || l.linha)}</td>
                    <td class="grid-numero">${escapar(l.id_origem || "—")}</td>
                    <td><div class="grid-numero">${escapar(e.pedido_numero || "—")}</div><div class="grid-subtitulo">${escapar([e.cliente, e.dealer, [e.cidade, e.uf].filter(Boolean).join("/")].filter(Boolean).join(" · "))}</div></td>
                    <td class="text-nowrap">${dataBr(e.data_ocorrencia) || "—"}</td>
                    <td>${escapar(e.classificacao_nome || "—")}</td>
                    <td>${e.situacao ? seloSituacao(e.situacao) : "—"}</td>
                    <td><span class="badge badge-${cor}">${nome}</span>${mensagens ? `<ul class="small mb-0 pl-3 mt-1">${mensagens}</ul>` : ""}</td></tr>`;
            }).join("") || '<tr><td colspan="7" class="text-muted text-center">Nenhuma linha com esse filtro.</td></tr>'}</tbody>
        </table></div>
        ${visiveis.length > 500 ? `<p class="grid-subtitulo mt-2 mb-0">Mostrando as primeiras 500 de ${numero(visiveis.length)} linhas.</p>` : ""}`;
}

/** Abre a importação. aoConcluir() roda depois de gravar. */
export function abrirImportacao({ aoConcluir = () => {} } = {}) {
    const aviso = avisoPermissao("importar");
    if (aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
        return;
    }
    const $m = modal();
    let lidas = null;   // { linhas, numeros, arquivo }
    let resultado = null;

    const simular = async () => {
        if (!lidas) return;
        $("#ri_confirmar").prop("disabled", true);
        $("#ri_previa").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Conferindo as linhas…</div>');
        const r = await api_requisicao("POST", "/retrabalho/importar", { linhas: lidas.linhas, simular: true, atualizar: $("#ri_atualizar").is(":checked") });
        if (!r.ok) {
            $("#ri_previa").html("");
            avisarErroApi(r, "Não foi possível conferir a planilha");
            return;
        }
        resultado = r.dados;
        $("#ri_previa").html(desenharPrevia(resultado, lidas.numeros));
        const gravaveis = (resultado.resumo.incluir || 0) + (resultado.resumo.atualizar || 0);
        $("#ri_confirmar").prop("disabled", !gravaveis).html(`<i class="fas fa-check mr-1"></i>Importar ${numero(gravaveis)} linha(s)`);
        $("#ri_resumo").text(`${lidas.arquivo}: ${numero(lidas.linhas.length)} linha(s) lida(s)${lidas.excedeu ? " (só as primeiras 5.000)" : ""}`);
    };

    $m.on("change", "#ri_arquivo", async function () {
        const arquivo = this.files && this.files[0];
        $(this).next(".custom-file-label").text(arquivo ? arquivo.name : "Escolha a planilha");
        lidas = null;
        resultado = null;
        $("#ri_previa").html("");
        $("#ri_resumo").text("");
        $("#ri_confirmar").prop("disabled", true).html('<i class="fas fa-check mr-1"></i>Importar');
        if (!arquivo) return;
        const dados = new FormData();
        dados.append("arquivo", arquivo);
        $("#ri_previa").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Lendo a planilha…</div>');
        let resposta;
        try {
            resposta = await fetch(`${window.base_url || ""}/ppcp/reworks/importar/ler`, { method: "POST", body: dados, credentials: "same-origin" });
        } catch (e) { resposta = null; }
        const json = resposta ? await resposta.json().catch(() => null) : null;
        if (!resposta || !resposta.ok || !json) {
            $("#ri_previa").html(`<div class="alert alert-warning mb-0">${json && json.message ? (resposta.status === 403 ? json.message : escapar(json.message)) : "Não foi possível ler a planilha agora."}</div>`);
            return;
        }
        if (!json.linhas.length) {
            $("#ri_previa").html('<div class="alert alert-warning mb-0">A planilha não tem linhas abaixo do cabeçalho.</div>');
            return;
        }
        lidas = json;
        simular();
    });
    $m.on("change", "#ri_atualizar", simular);
    $m.on("change", "#ri_filtro", () => {
        const filtro = $("#ri_filtro").val();
        $("#ri_previa").html(desenharPrevia(resultado, lidas.numeros));
        $("#ri_filtro").val(filtro);
    });
    $m.on("click", "#ri_confirmar", async () => {
        if (!resultado) return;
        const gravaveis = (resultado.resumo.incluir || 0) + (resultado.resumo.atualizar || 0);
        const ok = await Swal.fire({
            icon: "question", title: "Importar a planilha?",
            html: `Grava <b>${numero(gravaveis)}</b> retrabalho(s).${resultado.resumo.erro ? ` As <b>${numero(resultado.resumo.erro)}</b> linha(s) com erro não são importadas: corrija a planilha e importe de novo (as já gravadas são ignoradas).` : ""}`,
            showCancelButton: true, confirmButtonText: "Importar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
        });
        if (!ok.isConfirmed) return;
        $("#ri_confirmar").prop("disabled", true);
        const r = await api_requisicao("POST", "/retrabalho/importar", { linhas: lidas.linhas, simular: false, atualizar: $("#ri_atualizar").is(":checked") });
        if (!r.ok) {
            $("#ri_confirmar").prop("disabled", false);
            avisarErroApi(r, "Não foi possível importar a planilha");
            return;
        }
        $m.modal("hide");
        Swal.fire({ icon: r.dados.resumo.erro ? "warning" : "success", title: "Importação concluída", text: r.dados.message, confirmButtonText: "Entendi" });
        aoConcluir();
    });
    $m.on("hidden.bs.modal", () => $m.remove());
    $m.modal("show");
}
