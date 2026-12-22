import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { itensMenu as montarItens, escapar } from "../../../helpers/acoes_registro.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirPeriodo } from "../../ciap/utils/periodo.js";
import { seloSituacao, seloFinalidade, dataHora, tamanho } from "./formato.js";

/*
 * Ações de uma geração do SPED Fiscal (linha da grid, prévia lateral): baixar o arquivo (GET /:id/arquivo),
 * marcar como transmitida (PUT /:id/transmitida, 383.03; sem ela o item aparece e o clique mostra o aviso —
 * data-aviso-transmitida na .tela) e gerar o substituto do período (abre a janela de geração com a finalidade 1).
 */

const podeBaixar = (r) => ["C", "T"].includes(r.situacao);
const motivoSemArquivo = (r) => (r.situacao === "P" ? "O arquivo ainda está sendo gerado. A grid atualiza sozinha quando terminar." : "Esta geração terminou com erro e não tem arquivo. Veja o motivo na prévia e gere de novo.");

/** Itens do menu "Mais ações" de uma geração. */
export function itensMenu(r) {
    return montarItens([
        ["Arquivo", [
            ["baixar", "fa-download", "Baixar arquivo", podeBaixar(r) ? {} : { indisponivel: motivoSemArquivo(r) }],
            ["transmitida", "fa-paper-plane", "Marcar como transmitida", {
                permissao: "transmitida",
                ...(r.situacao === "C" ? {} : { indisponivel: r.situacao === "T" ? "Esta geração já está marcada como transmitida." : "Só um arquivo concluído pode ser marcado como transmitido." }),
            }],
        ]],
        ["Período", [
            ["substituto", "fa-redo", "Gerar substituto", podeBaixar(r) ? {} : { indisponivel: "O substituto retifica um arquivo concluído ou transmitido do período." }],
            ["ciap", "fa-industry", "CIAP parcelas do período"],
            ["ver", "fa-eye", "Ver detalhes"],
        ]],
    ], { atributo: "acao-sped", codigo: r.id });
}

/** Baixa o TXT da geração (Latin-1, como a SEFAZ recebe). */
export async function baixar(r) {
    let resposta;
    try {
        resposta = await fetch(`${api_url}/contabil_sped_fiscal/${encodeURIComponent(r.id)}/arquivo`, { headers });
    } catch (e) {
        avisarErroApi({ ok: false, status: 0, dados: null, mensagem: "" }, "Não foi possível baixar o arquivo");
        return;
    }
    if (!resposta.ok) {
        const dados = await resposta.json().catch(() => null);
        avisarErroApi({ ok: false, status: resposta.status, dados, mensagem: (dados && dados.message) || "" }, "Não foi possível baixar o arquivo");
        return;
    }
    const disposicao = resposta.headers.get("Content-Disposition") || "";
    const nome = (disposicao.match(/filename="?([^";]+)"?/) || [])[1] || r.nome_arquivo || `SPED_FISCAL_${r.id}.txt`;
    const url = URL.createObjectURL(await resposta.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toastr["success"](`Arquivo ${nome} baixado.`);
}

/** Aviso "Acesso Negado" da ação (data-aviso-* da .tela); true quando o usuário não pode. */
function semPermissao(acao) {
    const aviso = avisoPermissao(acao);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    return true;
}

/** Marca a geração como transmitida (data e recibo da transmissão no PVA). Devolve true quando gravou. */
export async function marcarTransmitida(r) {
    if (semPermissao("transmitida")) return false;
    const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
    const resposta = await Swal.fire({
        title: "Marcar como transmitida",
        html: `
            <p class="text-left small mb-3">SPED Fiscal <b>${escapar(r.periodo)}</b> · ${escapar(r.empresa || "")} · ${escapar(r.finalidade_nome || "")}.
            Depois de marcado, o período só aceita arquivo substituto.</p>
            <div class="form-group text-left">
                <label for="sped_data_transmissao" class="obrigatorio">Data da transmissão</label>
                <input type="date" id="sped_data_transmissao" class="form-control" value="${hoje}" max="${hoje}">
            </div>
            <div class="form-group text-left mb-0">
                <label for="sped_recibo">Número do recibo</label>
                <input type="text" id="sped_recibo" class="form-control" maxlength="60" autocomplete="off" placeholder="Recibo de entrega do PVA">
                <div class="ajuda">Opcional, até 60 caracteres. Fica no histórico do arquivo.</div>
            </div>`,
        showCancelButton: true,
        confirmButtonText: "Marcar como transmitida",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#375265",
        focusConfirm: false,
        didOpen: () => document.getElementById("sped_recibo").focus(),
        preConfirm: () => {
            const data = document.getElementById("sped_data_transmissao").value;
            if (!data) {
                Swal.showValidationMessage("Informe a data da transmissão.");
                return false;
            }
            return { data, recibo: document.getElementById("sped_recibo").value.trim() };
        },
    });
    if (!resposta.isConfirmed) return false;
    const resultado = await api_requisicao("PUT", `/contabil_sped_fiscal/${encodeURIComponent(r.id)}/transmitida`, resposta.value);
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível marcar como transmitida");
        return false;
    }
    toastr["success"](resultado.dados.message || "Arquivo marcado como transmitido.", "Sucesso");
    return true;
}

/**
 * Liga os itens do menu (grid e prévia). registro(id) devolve a geração já carregada; aoGravar() recarrega a tela;
 * aoSubstituto(r) abre a janela de geração com a finalidade substituto; aoVer(id) abre a prévia.
 */
export function ligarAcoes(container, { registro, aoGravar, aoSubstituto, aoVer }) {
    $(container).on("click", "[data-acao-sped]", async function (e) {
        e.preventDefault();
        const r = registro(String($(this).attr("data-codigo")));
        if (!r) return;
        const acao = $(this).attr("data-acao-sped");
        if (acao === "baixar") baixar(r);
        if (acao === "transmitida" && await marcarTransmitida(r)) aoGravar();
        if (acao === "substituto") aoSubstituto(r);
        if (acao === "ciap") abrirPeriodo({ filial: r.filial, ano: r.ano, mes: r.mes });
        if (acao === "ver") aoVer(r.id);
    });
}

/* ------------------------------------------------------------------ prévia */

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");

function listaProblemas(itens, cor) {
    return `<ul class="list-unstyled mb-0">${itens.slice(0, 15).map((b) => `
        <li class="border-left border-${cor} pl-2 mb-2">
            <div class="small text-muted">${escapar(b.grupo || "Arquivo")}${b.quantidade > 1 ? ` · ${Number(b.quantidade).toLocaleString("pt-BR")} ocorrências` : ""}</div>
            <div>${escapar(b.mensagem)}</div>
            ${(b.exemplos || []).length ? `<div class="small text-muted">Ex.: ${escapar(b.exemplos.slice(0, 3).join("; "))}</div>` : ""}
        </li>`).join("")}${itens.length > 15 ? `<li class="small text-muted">e mais ${itens.length - 15}</li>` : ""}</ul>`;
}

/** Desenho da prévia lateral (GET /contabil_sped_fiscal/:id). */
export function desenharPrevia(d) {
    const historico = $(".tela").attr("data-historico") === "S";
    const blocos = [];
    blocos.push(`<div class="mb-3">${seloSituacao(d)} ${seloFinalidade(d)}</div>`);
    blocos.push(`<section class="pd-secao"><h3>Arquivo</h3>
        ${linha("Empresa", escapar(d.empresa || d.filial))}
        ${linha("Período", escapar(d.periodo))}
        ${linha("Leiaute / perfil", escapar(`${d.versao_leiaute || "—"} / ${d.perfil || "—"}`))}
        ${linha("Linhas", d.linhas ? Number(d.linhas).toLocaleString("pt-BR") : "")}
        ${linha("Tamanho", tamanho(d.tamanho))}
        ${linha("Arquivo", d.nome_arquivo ? `<span class="text-break small">${escapar(d.nome_arquivo)}</span>` : "")}
        ${d.sha256 ? linha("SHA-256", `<code class="text-break small" title="Resumo do arquivo para conferir que é o mesmo transmitido">${escapar(d.sha256)}</code>`) : ""}
        ${d.id_original ? linha("Substitui", `geração ${escapar(d.id_original)}`) : ""}
    </section>`);
    blocos.push(`<section class="pd-secao"><h3>Geração e transmissão</h3>
        ${linha("Gerado por", escapar(d.usuario_nome || ""))}
        ${linha("Iniciado em", dataHora(d.data_inicio))}
        ${linha("Concluído em", dataHora(d.data_fim))}
        ${linha("Transmitido em", dataHora(d.data_transmissao, false))}
        ${linha("Recibo", escapar(d.recibo || ""))}
    </section>`);
    if (d.situacao === "E" && d.erro) {
        const bloqueios = Array.isArray(d.erro.bloqueios) ? d.erro.bloqueios : [];
        blocos.push(`<section class="pd-secao"><h3 class="text-danger"><i class="fas fa-times-circle mr-1"></i>Por que não foi gerado</h3>
            ${bloqueios.length ? listaProblemas(bloqueios, "danger") : `<p class="mb-0 small">${escapar(d.erro.mensagem || "Erro na geração.")}</p>`}
        </section>`);
    }
    const avisos = Array.isArray(d.avisos) ? d.avisos : [];
    if (avisos.length) {
        blocos.push(`<section class="pd-secao"><h3 class="text-warning"><i class="fas fa-exclamation-triangle mr-1"></i>${avisos.length} aviso(s) para conferir</h3>${listaProblemas(avisos, "warning")}</section>`);
    }
    if (historico) {
        blocos.push(`<div class="card mt-2 mb-0"><div class="card-header"><a data-toggle="collapse" href="#secao_historico_sped" role="button" aria-expanded="false" aria-controls="secao_historico_sped">
            <span>Histórico de alterações <span class="historico-total"></span></span><i class="fas fa-angle-down"></i></a></div>
            <div id="secao_historico_sped" class="collapse"><div class="card-body"><p class="historico-status text-muted mb-0">Carregando...</p><ul class="historico-lista"></ul>
            <div class="text-center"><button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button></div></div></div></div>`);
        // O painel põe o HTML logo depois de desenhar
        setTimeout(() => iniciarHistorico({ tabela: "sped_geracao", registroId: d.id, secao: "#secao_historico_sped" }), 0);
    }
    const aviso = avisoPermissao("transmitida");
    const rodape = `
        <button type="button" class="btn btn-primary" data-acao-sped="baixar" data-codigo="${escapar(d.id)}" ${podeBaixar(d) ? "" : "disabled"}><i class="fas fa-download mr-1"></i>Baixar arquivo</button>
        ${d.situacao === "C" ? `<button type="button" class="btn btn-light border" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-sped="transmitida" data-codigo="${escapar(d.id)}"`}><i class="fas fa-paper-plane mr-1"></i>Marcar como transmitida</button>` : ""}
        <div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${itensMenu(d)}</div>
        </div>`;
    return {
        titulo: `SPED Fiscal ${escapar(d.periodo)}`,
        subtitulo: escapar(d.empresa || ""),
        corpo: blocos.join(""),
        rodape,
    };
}
