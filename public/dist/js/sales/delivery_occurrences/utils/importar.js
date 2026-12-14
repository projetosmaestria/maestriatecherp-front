import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { dataHoraBr, seloEfeito } from "./listagem.js";
import { mensagemHtml } from "./acoes.js";

/*
 * Importar arquivo OCOREN (486.01): o usuário escolhe um ou mais arquivos (.txt, layouts 3.1 e 5.0); cada um passa pela
 * prévia da API (POST /ocorrencias_entrega/previa, sem gravar) e aparece num cartão com o layout, a transportadora, as
 * contagens, o que será aplicado em cada nota, as pendências e os erros por linha. Na confirmação, cada arquivo marcado
 * é importado numa transação própria (POST /importar): 409 = arquivo já importado, 422 = sem ocorrência válida.
 */

const MAX_BYTES = 5 * 1024 * 1024;
const SITUACOES = { A: ["Será aplicada", "success"], N: ["Nota não encontrada", "warning"], M: ["Mais de uma nota", "warning"], E: ["Empresa não encontrada", "secondary"], R: ["Repetida (não grava)", "light border"], L: ["Empresa não liberada (não grava)", "light border"] };
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
/** "1 linha com erro" / "3 linhas com erro". */
const plural = (v, um, varios) => `${numero(v)} ${Number(v) === 1 ? um : varios}`;
const cnpj = (t) => { const d = String(t || "").toUpperCase().replace(/[^0-9A-Z]/g, ""); return d.length === 14 ? d.replace(/^([0-9A-Z]{2})([0-9A-Z]{3})([0-9A-Z]{3})([0-9A-Z]{4})(\d{2})$/, "$1.$2.$3/$4-$5") : d; }; // CNPJ alfanumérico: letras ficam

function lerBase64(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result).replace(/^data:[^,]*,/, ""));
        leitor.onerror = () => reject(leitor.error);
        leitor.readAsDataURL(arquivo);
    });
}

function modal() {
    $("#modal-importar-ocoren").remove();
    $("body").append(`
        <div class="modal fade" id="modal-importar-ocoren" tabindex="-1" role="dialog" aria-labelledby="titulo_importar_ocoren" aria-hidden="true">
            <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_importar_ocoren">Importar arquivo OCOREN</h5>
                        <div class="grid-subtitulo">Arquivo de ocorrências de entrega enviado pela transportadora (layouts 3.1 e 5.0)</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <div class="form-group">
                            <label for="oe_arquivos">Arquivos (.txt)</label>
                            <div class="custom-file">
                                <input type="file" class="custom-file-input" id="oe_arquivos" accept=".txt,.TXT,text/plain" multiple>
                                <label class="custom-file-label" for="oe_arquivos" data-browse="Escolher">Escolha um ou mais arquivos</label>
                            </div>
                            <small class="ajuda">Nada é gravado agora: primeiro aparece a prévia de cada arquivo. O mesmo arquivo não é importado duas vezes.</small>
                        </div>
                        <div id="oe_previas"></div>
                    </div>
                    <div class="modal-footer">
                        <span class="mr-auto grid-subtitulo" id="oe_resumo_importacao"></span>
                        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                        <button type="button" class="btn btn-primary" id="oe_confirmar" disabled><i class="fas fa-check mr-1"></i>Importar</button>
                    </div>
                </div>
            </div>
        </div>`);
    const $m = $("#modal-importar-ocoren");
    $m.on("hidden.bs.modal", () => $m.remove()).modal("show");
    return $m;
}

function contagens(r) {
    const itens = [
        ["Ocorrências", r.ocorrencias], ["Serão aplicadas", r.aplicar], ["Entregas", r.entregas], ["Coletas", r.coletas],
        ["Problemas", r.problemas], ["Pendentes", r.pendentes], ["Repetidas", r.repetidas], ["Empresa não liberada", r.ignoradas], ["Linhas com erro", r.erros],
    ];
    return `<div class="oe-contagens">${itens.map(([t, v]) => `<div><small>${t}</small><strong>${numero(v)}</strong></div>`).join("")}</div>`;
}

function tabelaLinhas(linhas) {
    if (!linhas.length) return "";
    const mostrar = linhas.slice(0, 300);
    return `
        <details ${linhas.length <= 20 ? "open" : ""}>
            <summary class="small mb-1">O que será feito em cada ocorrência (${numero(linhas.length)})</summary>
            <div class="oe-tabela-previa table-responsive">
                <table class="table table-sm grid-padrao mb-0 w-100">
                    <thead><tr><th>Linha</th><th>Nota</th><th>Ocorrência</th><th>Data/hora</th><th>Situação</th></tr></thead>
                    <tbody>${mostrar.map((l) => {
                        const [texto, cor] = SITUACOES[l.situacao] || [l.situacao_texto, "secondary"];
                        return `<tr>
                            <td class="grid-numero">${escapar(l.linha)}</td>
                            <td><span class="grid-numero">${escapar(l.numero_nf)}${String(l.serie || "").trim() ? `/${escapar(String(l.serie).trim())}` : ""}</span>${l.empresa_nome ? `<div class="grid-subtitulo">${escapar(l.filial)} - ${escapar(l.empresa_nome)}</div>` : ""}</td>
                            <td class="grid-quebra"><div>${escapar(l.codigo)} - ${escapar(l.descricao)}</div><div class="grid-subtitulo">${seloEfeito(l.efeito, l.efeito_texto)}${l.texto_livre ? ` · ${escapar(l.texto_livre)}` : ""}</div></td>
                            <td class="text-nowrap">${escapar(dataHoraBr(l.data_hora))}</td>
                            <td class="grid-quebra"><span class="badge badge-${cor}">${escapar(texto)}</span>${l.mensagem ? `<div class="grid-subtitulo">${escapar(l.mensagem)}</div>` : ""}</td>
                        </tr>`;
                    }).join("")}</tbody>
                </table>
            </div>
            ${linhas.length > mostrar.length ? `<div class="grid-subtitulo mt-1">Mostrando as primeiras ${numero(mostrar.length)}.</div>` : ""}
        </details>`;
}

function errosLinhas(erros) {
    if (!erros || !erros.length) return "";
    return `<div class="alert alert-warning py-2 small mt-2 mb-0"><strong>${plural(erros.length, "linha com erro", "linhas com erro")}</strong> (${erros.length === 1 ? "não é importada" : "não são importadas"}):
        <ul class="mb-0 pl-3">${erros.slice(0, 30).map((e) => `<li>Linha ${escapar(e.linha)}: ${escapar(e.mensagem)}</li>`).join("")}</ul>
        ${erros.length > 30 ? `<div>… e mais ${numero(erros.length - 30)}.</div>` : ""}</div>`;
}

function cartaoPrevia(i, nome, p) {
    const transportadoras = (p.arquivo.transportadoras || []).map((t) => `${escapar(t.nome || "")} <span class="grid-subtitulo">${escapar(cnpj(t.cnpj))}</span>`).join("<br>");
    const ja = p.arquivo.ja_importado;
    const podeImportar = !ja && p.resumo.ocorrencias > 0;
    return `
        <div class="oe-arquivo-previa" data-indice="${i}">
            <div class="d-flex flex-wrap justify-content-between align-items-start" style="gap:.5rem">
                <div>
                    <div class="grid-titulo"><i class="fas fa-file-alt text-muted mr-1"></i>${escapar(nome)}</div>
                    <div class="grid-subtitulo">OCOREN ${escapar(p.arquivo.layout)}${transportadoras ? ` · ${transportadoras}` : ""}</div>
                </div>
                <div class="custom-control custom-checkbox">
                    <input type="checkbox" class="custom-control-input oe-incluir" id="oe_incluir_${i}" ${podeImportar ? "checked" : "disabled"}>
                    <label class="custom-control-label" for="oe_incluir_${i}">Importar este arquivo</label>
                </div>
            </div>
            ${ja ? `<div class="alert alert-info py-2 small mt-2 mb-0"><i class="fas fa-info-circle mr-1"></i>Este arquivo já foi importado em ${escapar(ja.importado_em)} (arquivo nº ${escapar(ja.id)}, ${escapar(ja.nome)}): não será importado de novo.</div>` : ""}
            ${contagens(p.resumo)}
            ${p.resumo.pendentes ? `<div class="small text-warning mb-1"><i class="fas fa-exclamation-triangle mr-1"></i>${plural(p.resumo.pendentes, "ocorrência ficará pendente", "ocorrências ficarão pendentes")} de vínculo: depois da importação, use "Vincular à nota" na grid.</div>` : ""}
            ${tabelaLinhas(p.linhas || [])}
            ${errosLinhas(p.erros)}
            <div class="oe-resultado mt-2"></div>
        </div>`;
}

function cartaoErro(i, nome, mensagem) {
    return `<div class="oe-arquivo-previa border-warning" data-indice="${i}">
        <div class="grid-titulo"><i class="fas fa-file-alt text-muted mr-1"></i>${escapar(nome)}</div>
        <div class="alert alert-warning py-2 small mt-2 mb-0">${mensagem}</div></div>`;
}

/** Abre o modal de importação. `aoImportar()` recarrega a grid depois de importar. */
export function abrirImportacao(aoImportar) {
    const aviso = avisoPermissao("importar");
    if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    const $m = modal();
    let arquivos = [];

    const atualizarBotao = () => {
        const qtd = $m.find(".oe-incluir:checked").length;
        $m.find("#oe_confirmar").prop("disabled", qtd === 0).html(`<i class="fas fa-check mr-1"></i>Importar${qtd ? ` ${qtd} arquivo${qtd > 1 ? "s" : ""}` : ""}`);
    };
    $m.on("change", ".oe-incluir", atualizarBotao);

    $m.find("#oe_arquivos").on("change", async function () {
        const lista = [...this.files];
        $m.find(".custom-file-label").text(lista.length ? lista.map((f) => f.name).join(", ") : "Escolha um ou mais arquivos");
        arquivos = [];
        // Outra escolha de arquivos: o resultado da importação anterior sai do rodapé
        $m.find("#oe_resumo_importacao").text("");
        $m.find("#oe_confirmar").prop("disabled", true).html('<i class="fas fa-check mr-1"></i>Importar');
        const $previas = $m.find("#oe_previas").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Lendo os arquivos…</div>');
        const cartoes = [];
        for (const [i, f] of lista.entries()) {
            if (f.size > MAX_BYTES) { cartoes.push(cartaoErro(i, f.name, "O arquivo passa de 5 MB.")); arquivos.push(null); continue; }
            let conteudo;
            try { conteudo = await lerBase64(f); } catch (e) { cartoes.push(cartaoErro(i, f.name, "Não foi possível ler o arquivo.")); arquivos.push(null); continue; }
            const r = await api_requisicao("POST", "/ocorrencias_entrega/previa", { nome: f.name, conteudo });
            if (!r.ok) {
                cartoes.push(cartaoErro(i, f.name, r.status === 403 ? r.mensagem : mensagemHtml(r.mensagem || "Não foi possível ler o arquivo.")));
                arquivos.push(null);
                continue;
            }
            arquivos.push({ nome: f.name, conteudo });
            cartoes.push(cartaoPrevia(i, f.name, r.dados));
        }
        $previas.html(cartoes.join("") || "");
        atualizarBotao();
    });

    $m.find("#oe_confirmar").on("click", async function () {
        const $botao = $(this).prop("disabled", true);
        let importados = 0;
        for (const el of $m.find(".oe-arquivo-previa").toArray()) {
            const i = Number($(el).data("indice"));
            const $caixa = $(el).find(".oe-incluir");
            if (!$caixa.is(":checked") || !arquivos[i]) continue;
            const $res = $(el).find(".oe-resultado").html('<span class="text-muted small"><span class="spinner-border spinner-border-sm mr-1"></span>Importando…</span>');
            const r = await api_requisicao("POST", "/ocorrencias_entrega/importar", arquivos[i]);
            if (r.ok) {
                importados++;
                $caixa.prop("checked", false).prop("disabled", true);
                $res.html(`<div class="alert alert-success py-2 small mb-0"><i class="fas fa-check mr-1"></i>${escapar(r.dados.message || "Arquivo importado.")}${r.dados.avisos ? ` ${escapar(plural(r.dados.avisos, "aviso enviado", "avisos enviados"))} pelo sino.` : ""}</div>`);
            } else {
                const cor = r.status === 409 ? "info" : "warning";
                if (r.status === 409) $caixa.prop("checked", false).prop("disabled", true);
                $res.html(`<div class="alert alert-${cor} py-2 small mb-0">${r.status === 403 ? r.mensagem : mensagemHtml(r.mensagem || "Não foi possível importar o arquivo.")}</div>`);
            }
        }
        $m.find("#oe_resumo_importacao").text(importados ? `${plural(importados, "arquivo importado", "arquivos importados")}.` : "");
        atualizarBotao();
        $botao.prop("disabled", $m.find(".oe-incluir:checked").length === 0);
        if (importados && aoImportar) aoImportar();
    });
}
