import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, qtd, dataBr, janela, falhou } from "../../../helpers/acoes_registro.js";

/*
 * Faturamento > Mais ações > "Declaração de conteúdo eletrônica (DC-e)": transmitir, consultar na SEFAZ, imprimir o DACE,
 * baixar o XML e cancelar, pelo SysNF. As regras (quais notas, pendências, o que cada situação permite) ficam na API:
 * /sysnf/dce/:id/situacao|previa|emitir|consultar|cancelar|pdf|xml (033.20).
 * A declaração de conteúdo em papel (sem transmissão) continua em ./documentos.js.
 */

const CORES = { N: "secondary", A: "success", C: "dark", P: "warning", R: "danger" };
const ALERTAS = {
    P: "A SEFAZ ainda não confirmou esta DC-e. Ela não é reenviada sozinha: use \"Consultar na SEFAZ\" para saber se foi autorizada.",
    R: "DC-e recusada. Corrija o que o último retorno aponta e transmita de novo.",
};
const JUSTIFICATIVA = { minimo: 15, maximo: 255 };
const BOTOES = [
    ["xml", "outline-secondary", "fa-download", "Baixar XML"],
    ["cancelar", "outline-danger", "fa-ban", "Cancelar DC-e"],
    ["consultar", "outline-secondary", "fa-sync-alt", "Consultar na SEFAZ"],
    ["imprimir", "primary", "fa-print", "Imprimir DACE"],
    ["transmitir", "primary", "fa-paper-plane", "Transmitir"],
];

const rota = (codigo, acao) => `/sysnf/dce/${encodeURIComponent(codigo)}/${acao}`;
const iniciar = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const lista = (itens) => `<ul class="mb-0 pl-3">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`;
const producao = (ambiente) => ambiente === "producao" || String(ambiente) === "1";
const seloAmbiente = (ambiente) => (ambiente ? `<span class="badge badge-${producao(ambiente) ? "danger" : "info"}">${producao(ambiente) ? "Produção" : "Homologação"}</span>` : "");

function desenharDados(s) {
    const linhas = [];
    const par = (rotulo, valor) => { if (valor) linhas.push(`<dt class="col-sm-4 font-weight-normal text-muted">${rotulo}</dt><dd class="col-sm-8 mb-1">${valor}</dd>`); };
    par("Chave de acesso", s.chave_acesso ? `<span class="text-monospace small text-break">${escapar(s.chave_acesso)}</span>` : "");
    par("Protocolo", escapar(s.protocolo));
    par("Autorizada em", dataBr(s.autorizada_em));
    par("Cancelada em", dataBr(s.cancelada_em));
    par("Protocolo do cancelamento", escapar(s.protocolo_cancelamento));
    par("Último retorno", escapar(s.motivo));
    return linhas.length ? `<dl class="row mb-0">${linhas.join("")}</dl>` : "";
}

/** O que será declarado, antes de transmitir: destinatário, itens e o que falta corrigir. */
function desenharPrevia(p) {
    const d = p.destinatario || {};
    const local = [d.municipio, d.uf].filter(Boolean).join("/");
    const itens = p.itens || [];
    return `${(p.pendencias || []).length ? `<div class="alert alert-warning"><b>Corrija antes de transmitir</b>${lista(p.pendencias)}</div>` : ""}
        ${(p.avisos || []).length ? `<div class="alert alert-info">${lista(p.avisos)}</div>` : ""}
        <div class="mb-2"><span class="text-muted">Destinatário:</span> <b>${escapar(d.nome || "não informado")}</b>${local ? ` <span class="text-muted">${escapar(local)}</span>` : ""}</div>
        <div class="table-responsive"><table class="table table-sm mb-0">
            <thead><tr><th>Conteúdo</th><th class="text-right">Qtde.</th><th class="text-right">Valor</th></tr></thead>
            <tbody>${itens.map((i) => `<tr><td>${escapar(i.descricao)}</td><td class="text-right">${qtd(i.quantidade)}</td><td class="text-right text-nowrap">${moeda(i.total)}</td></tr>`).join("")
                || '<tr><td colspan="3" class="text-muted">Nenhum item.</td></tr>'}</tbody>
            <tfoot><tr><th colspan="2">Total declarado</th><th class="text-right text-nowrap">${moeda(p.total)}</th></tr></tfoot>
        </table></div>`;
}

async function abrirArquivo(codigo, acao) {
    // A aba abre no clique: depois da espera o navegador a bloquearia como pop-up
    const aba = acao === "pdf" ? window.open("", "_blank") : null;
    const titulo = acao === "pdf" ? "Não foi possível gerar o DACE" : "Não foi possível baixar o XML";
    try {
        const resposta = await fetch(`${window.api_url}${rota(codigo, acao)}`, { headers: { "token-api-sax": window.headers["token-api-sax"], "x-access-token": window.headers["x-access-token"] } });
        if (!resposta.ok) {
            if (aba) aba.close();
            const dados = await resposta.json().catch(() => null);
            avisarErroApi({ ok: false, status: resposta.status, dados, mensagem: (dados && dados.message) || "" }, titulo);
            return;
        }
        const url = URL.createObjectURL(await resposta.blob());
        if (aba) {
            aba.location.href = url;
        } else {
            const link = document.createElement("a");
            link.href = url;
            link.download = ((resposta.headers.get("Content-Disposition") || "").match(/filename="([^"]+)"/) || [])[1] || `dce-${codigo}.${acao}`;
            document.body.appendChild(link);
            link.click();
            link.remove();
        }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
        if (aba) aba.close();
        toastr["error"](`${titulo} agora. Tente novamente.`);
    }
}

export async function abrirDce(codigo, titulo, aoMudar) {
    const $m = janela("Declaração de conteúdo eletrônica (DC-e)", escapar(titulo), "modal-lg");
    let previa = null;

    async function carregar() {
        const r = await api_requisicao("GET", rota(codigo, "situacao"));
        if (!r.ok) return falhou($m, r);
        const s = r.dados || {};
        const acoes = s.acoes || {};
        previa = null;
        let erroPrevia = "";
        if (acoes.transmitir) {
            const p = await api_requisicao("GET", rota(codigo, "previa"));
            if (p.ok) previa = p.dados || {};
            else erroPrevia = p.mensagem || "Não foi possível conferir os dados agora. Feche e abra a janela de novo.";
        }
        const ambiente = s.ambiente || (previa && previa.ambiente);
        $m.find(".modal-body").html(`
            <div class="mb-3"><span class="badge badge-${CORES[s.situacao] || "secondary"}">${escapar(iniciar(s.situacao_texto || "não transmitida"))}</span> ${seloAmbiente(ambiente)}</div>
            ${s.aviso ? `<div class="alert alert-info">${escapar(s.aviso)}</div>` : ""}
            ${ALERTAS[s.situacao] ? `<div class="alert alert-warning">${ALERTAS[s.situacao]}</div>` : ""}
            ${desenharDados(s)}
            ${erroPrevia ? `<div class="alert alert-warning mt-3 mb-0">${escapar(erroPrevia)}</div>` : ""}
            ${previa ? `<div class="mt-3">${desenharPrevia(previa)}</div>` : ""}`);
        const visiveis = BOTOES.filter(([acao]) => acoes[acao]);
        $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>
            ${visiveis.map(([acao, cor, icone, rotulo]) => `<button type="button" class="btn btn-${cor}" data-dce="${acao}"${acao === "transmitir" && !(previa && previa.pronto) ? " disabled" : ""}><i class="fas ${icone} mr-1"></i> ${rotulo}</button>`).join("")}`);
        return null;
    }

    /** Depois de qualquer tentativa a situação é lida de novo: mesmo com erro ela pode ter mudado (recusada, sem confirmação). */
    async function executar(acao, corpo, erro, sucesso) {
        const r = await api_requisicao("POST", rota(codigo, acao), corpo);
        const d = r.dados || {};
        if (r.ok) toastr[d.atualizado === false ? "info" : "success"](sucesso(d));
        else await avisarErroApi(r, erro);
        await carregar();
        if (aoMudar) aoMudar();
    }

    const executores = {
        xml: () => abrirArquivo(codigo, "xml"),
        imprimir: () => abrirArquivo(codigo, "pdf"),
        consultar: () => executar("consultar", {}, "Não foi possível consultar a SEFAZ", (d) => d.mensagem || "Consulta feita."),
        async transmitir() {
            const real = producao(previa && previa.ambiente);
            const c = await Swal.fire({
                icon: real ? "warning" : "question", title: real ? "Transmitir a DC-e em PRODUÇÃO?" : "Transmitir a DC-e?",
                html: real ? "A declaração será registrada na SEFAZ <b>com validade</b>. Depois disso, só dá para cancelar." : "O ambiente é de <b>homologação</b>: a declaração é um teste, sem validade.",
                showCancelButton: true, confirmButtonText: "Transmitir", cancelButtonText: "Voltar",
            });
            if (c.isConfirmed) await executar("emitir", {}, "A DC-e não foi autorizada", () => "DC-e autorizada.");
        },
        async cancelar() {
            // O modal do Bootstrap prende o foco e impediria digitar no campo do aviso
            $(document).off("focusin.bs.modal");
            const c = await Swal.fire({
                icon: "warning", title: "Cancelar a DC-e?", input: "textarea", inputLabel: `Justificativa (${JUSTIFICATIVA.minimo} a ${JUSTIFICATIVA.maximo} caracteres)`,
                inputAttributes: { maxlength: JUSTIFICATIVA.maximo, rows: 3 }, text: "O cancelamento não pode ser desfeito. O faturamento continua como está.",
                showCancelButton: true, confirmButtonText: "Cancelar a DC-e", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
                inputValidator: (v) => (String(v || "").trim().length < JUSTIFICATIVA.minimo ? `Escreva pelo menos ${JUSTIFICATIVA.minimo} caracteres.` : null),
            });
            if (c.isConfirmed) await executar("cancelar", { justificativa: String(c.value).trim() }, "Não foi possível cancelar a DC-e", () => "DC-e cancelada.");
        },
    };
    $m.on("click", "[data-dce]", function () { executores[$(this).data("dce")](); });
    await carregar();
}
