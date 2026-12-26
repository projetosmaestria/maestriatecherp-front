import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { baixarDaApi } from "../../../helpers/api/baixar.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { itensMenu as montarItens, escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { campoRecibo, arquivoEscolhido, problemaArquivo, enviarRecibo, linhaRecibo } from "../../utils/recibo.js";
import { API, mesBr, seloSituacao, seloFinalidade, tamanho, listaProblemas, quadroApuracao } from "./formato.js";

/*
 * Ações de um arquivo do SPED PIS/COFINS (linha da grid e prévia lateral): baixar, marcar como transmitido (383.03) e gerar a
 * retificadora. A API confere a permissão e a situação de novo.
 */

const COR = "#1e1d3f";
const podeBaixar = (r) => ["CONCLUIDA", "TRANSMITIDA"].includes(r.situacao);
const motivoSemArquivo = (r) => (r.situacao === "PROCESSANDO" ? "O arquivo ainda está sendo gerado. A lista se atualiza sozinha quando terminar." : "Esta geração terminou com erro e não tem arquivo. Veja o motivo e gere de novo.");

/** Itens do menu "Mais ações" de uma geração. */
export function itensMenu(r) {
    return montarItens([
        ["Arquivo", [
            ["baixar", "fa-download", "Baixar arquivo", podeBaixar(r) ? {} : { indisponivel: motivoSemArquivo(r) }],
            ["transmitida", "fa-paper-plane", "Marcar como transmitido", {
                permissao: "transmitida",
                ...(r.situacao === "CONCLUIDA" ? {} : { indisponivel: r.situacao === "TRANSMITIDA" ? "Este arquivo já está marcado como transmitido." : "Só um arquivo concluído pode ser marcado como transmitido." }),
            }],
        ]],
        ["Mês", [
            ["retificar", "fa-redo", "Gerar retificadora", podeBaixar(r) ? {} : { indisponivel: "A retificadora troca um arquivo que já foi transmitido." }],
            ["ver", "fa-eye", "Ver detalhes"],
        ]],
    ], { atributo: "acao-sped-pc", codigo: r.id });
}

/** Baixa o TXT (ISO-8859-1, como o validador da Receita recebe). */
export const baixar = (r) => baixarDaApi(`${API}/${encodeURIComponent(r.id)}/arquivo`, r.nome_arquivo || `SPED_PIS_COFINS_${r.id}.txt`);

/** Marca o arquivo como transmitido (data e recibo da Receita). Devolve true quando gravou. */
export async function marcarTransmitida(r) {
    const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
    const resposta = await Swal.fire({
        title: "Marcar como transmitido",
        html: `
            <p class="text-left small mb-3">SPED PIS/COFINS <b>${escapar(r.periodo)}</b> · ${escapar(r.empresa || "")}.
            Depois de marcado, o mês só aceita retificadora.</p>
            <div class="form-group text-left">
                <label for="sped_data_transmissao" class="obrigatorio">Data da transmissão</label>
                <input type="date" id="sped_data_transmissao" class="form-control" value="${hoje}" max="${hoje}">
            </div>
            <div class="form-group text-left mb-0">
                <label for="sped_recibo">Número do recibo</label>
                <input type="text" id="sped_recibo" class="form-control" maxlength="60" autocomplete="off">
                <div class="ajuda">São 41 letras e números. A retificadora do mês pede este número.</div>
            </div>${campoRecibo()}`,
        showCancelButton: true, confirmButtonText: "Marcar como transmitido", cancelButtonText: "Cancelar", confirmButtonColor: COR, focusConfirm: false,
        didOpen: () => document.getElementById("sped_recibo").focus(),
        preConfirm: () => {
            const data = document.getElementById("sped_data_transmissao").value;
            const recibo = document.getElementById("sped_recibo").value.trim();
            const erro = !data ? "Informe a data da transmissão." : recibo && recibo.replace(/[^0-9a-z]/gi, "").length !== 41 ? "O recibo tem 41 letras e números. Confira ou deixe em branco." : problemaArquivo(arquivoEscolhido());
            if (erro) { Swal.showValidationMessage(erro); return false; }
            return { data, recibo, arquivo: arquivoEscolhido() };
        },
    });
    if (!resposta.isConfirmed) return false;
    const resultado = await api_requisicao("PUT", `${API}/${encodeURIComponent(r.id)}/transmitida`, { data: resposta.value.data, recibo: resposta.value.recibo });
    if (!resultado.ok) { avisarErroApi(resultado, "Não foi possível marcar como transmitido"); return false; }
    toastr["success"](escapar(resultado.dados.message));
    // A marcação já valeu: se o arquivo do recibo falhar, o erro aparece e ele pode ser anexado depois pela prévia
    if (resposta.value.arquivo) await enviarRecibo(API, r.id, resposta.value.arquivo);
    return true;
}

/**
 * Liga os itens do menu (grid e prévia). registro(id) devolve a geração já carregada; aoGravar() recarrega a tela;
 * aoRetificar(r) e aoGerarMes(r, 'AAAA-MM') abrem a janela de geração; aoVer(id) abre a prévia.
 */
export function ligarAcoes(container, { registro, aoGravar, aoRetificar, aoGerarMes, aoVer }) {
    $(container).on("click", "[data-acao-sped-pc]", async function (e) {
        e.preventDefault();
        const r = registro(String($(this).attr("data-codigo")));
        if (!r) return;
        const acao = $(this).attr("data-acao-sped-pc");
        if (acao === "baixar") baixar(r);
        if (acao === "transmitida" && await marcarTransmitida(r)) aoGravar();
        if (acao === "retificar") aoRetificar(r);
        if (acao === "gerar_mes") aoGerarMes(r, $(this).attr("data-mes"));
        if (acao === "ver") aoVer(r.id);
    });
}

/* ------------------------------------------------------------------ prévia */

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const secao = (titulo, html, classe = "") => (html ? `<section class="pd-secao"><h3${classe ? ` class="${classe}"` : ""}>${titulo}</h3>${html}</section>` : "");

/** Desenho da prévia lateral (GET /contabil_sped_contribuicoes/:id). */
export function desenharPrevia(d) {
    const { resumo, erro } = d;
    const avisos = Array.isArray(d.avisos) ? d.avisos : [];
    const bloqueios = erro && Array.isArray(erro.bloqueios) ? erro.bloqueios : [];
    const blocos = [
        `<div class="mb-3">${seloSituacao(d)} ${seloFinalidade(d)}</div>`,
        d.regerar ? `<div class="alert alert-warning py-2">O arquivo de ${escapar(mesBr(d.regerar))} foi gerado antes deste e partiu do saldo de créditos antigo. Se o saldo mudou, gere de novo.
            <button type="button" class="btn btn-link alert-link p-0 align-baseline" data-acao-sped-pc="gerar_mes" data-mes="${escapar(d.regerar)}" data-codigo="${escapar(d.id)}">Gerar ${escapar(mesBr(d.regerar))}</button></div>` : "",
        d.situacao === "ERRO" ? secao('<i class="fas fa-times-circle mr-1"></i>Por que não foi gerado', bloqueios.length ? listaProblemas(bloqueios, "danger", 15) : `<p class="mb-0 small">${escapar((erro && erro.mensagem) || "Erro na geração.")}</p>`, "text-danger") : "",
        resumo ? secao("Apuração", quadroApuracao(resumo.apuracao)) : "",
        avisos.length ? secao(`<i class="fas fa-exclamation-triangle mr-1"></i>${avisos.length === 1 ? "1 aviso" : `${avisos.length} avisos`} para conferir`, listaProblemas(avisos, "warning", 15), "text-warning") : "",
        resumo ? secao("Notas", [
            linha("Notas no arquivo", Number(resumo.notas).toLocaleString("pt-BR")),
            linha("Receitas", moeda((resumo.receitas || []).reduce((s, x) => s + x.valor, 0))),
            linha("Compras e despesas com crédito", moeda((resumo.creditos || []).reduce((s, x) => s + x.valor, 0))),
        ].join("")) : "",
        secao("Arquivo", [
            linha("Empresa", escapar(d.empresa)), linha("Regime", escapar(d.regime_nome)), linha("Leiaute", escapar(d.versao_leiaute || "")), linha("Linhas", d.linhas ? Number(d.linhas).toLocaleString("pt-BR") : ""), linha("Tamanho", tamanho(d.tamanho)),
            linha("Recibo do arquivo anterior", d.recibo_anterior ? `<span class="text-break small">${escapar(d.recibo_anterior)}</span>` : ""),
            linha("Arquivo", d.nome_arquivo ? `<span class="text-break small">${escapar(d.nome_arquivo)}</span>` : ""),
            linha("SHA-256", d.sha256 ? `<code class="text-break small" title="Serve para conferir se é o mesmo arquivo transmitido">${escapar(d.sha256)}</code>` : ""),
        ].join("")),
        secao("Geração e transmissão", [
            linha("Gerado por", escapar(d.usuario_nome)), linha("Iniciado em", dataBr(d.data_inicio)), linha("Concluído em", dataBr(d.data_fim)), linha("Transmitido em", dataBr(d.data_transmissao)),
            linha("Recibo", d.recibo ? `<span class="text-break small">${escapar(d.recibo)}</span>` : ""),
            linhaRecibo(d, d.situacao === "TRANSMITIDA"),
        ].join("")),
    ];
    if ($(".tela").attr("data-log") === "S") {
        blocos.push(`<div class="card mt-2 mb-0"><div class="card-header"><a data-toggle="collapse" href="#secao_historico_sped" role="button" aria-expanded="false" aria-controls="secao_historico_sped">
            <span>Histórico de alterações <span class="historico-total"></span></span><i class="fas fa-angle-down"></i></a></div>
            <div id="secao_historico_sped" class="collapse"><div class="card-body"><p class="historico-status text-muted mb-0">Carregando...</p><ul class="historico-lista"></ul>
            <div class="text-center"><button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button></div></div></div></div>`);
        // O painel põe o HTML logo depois de desenhar
        setTimeout(() => iniciarHistorico({ tabela: "sped_contrib_geracao", registroId: d.id, secao: "#secao_historico_sped" }), 0);
    }
    const aviso = avisoPermissao("transmitida");
    const rodape = `
        <button type="button" class="btn btn-primary" data-acao-sped-pc="baixar" data-codigo="${escapar(d.id)}" ${podeBaixar(d) ? "" : "disabled"}><i class="fas fa-download mr-1"></i>Baixar arquivo</button>
        ${d.situacao === "CONCLUIDA" ? `<button type="button" class="btn btn-light border" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-sped-pc="transmitida" data-codigo="${escapar(d.id)}"`}><i class="fas fa-paper-plane mr-1"></i>Marcar como transmitido</button>` : ""}
        <div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${itensMenu(d)}</div>
        </div>`;
    return { titulo: `SPED PIS/COFINS ${escapar(d.periodo)}`, subtitulo: escapar(d.empresa || ""), corpo: blocos.join(""), rodape };
}
