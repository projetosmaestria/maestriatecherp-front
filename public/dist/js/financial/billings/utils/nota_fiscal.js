import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, dataBr, janela } from "../../../helpers/acoes_registro.js";

/*
 * XML e e-mail da NF-e, da NFC-e e da NFS-e (menu "Mais ações" e card "Documento fiscal" do faturamento). As regras, os
 * impedimentos e a conferência do arquivo ficam na API (GET /faturamentos/:id/xml, POST /recuperar_xml, GET e POST /email;
 * 033.20). Depois de guardar o XML ou enviar o e-mail, o evento "faturamento-alterado" recarrega a tela.
 */

const TAMANHO_XML = 5 * 1024 * 1024;
const NOMES = { nfe: "NF-e", nfce: "NFC-e", nfse: "NFS-e" };
const rota = (codigo, acao) => `/faturamentos/${encodeURIComponent(codigo)}/${acao}`;
const avisarMudanca = (codigo) => document.dispatchEvent(new CustomEvent("faturamento-alterado", { detail: { codigo } }));

/** Qual documento a nota é: da prévia (documento) ou da linha da grid (modelo da série e total de serviços). */
export function documentoDa(f) {
    if (f.documento) return f.documento;
    const serie = f.serie_info || f.serie || {};
    const modelo = String(serie.modelo || "").trim();
    const tipo = modelo === "65" ? "nfce" : modelo !== "55" && Number(f.total_servicos) > 0 && (f.situacao_nfe || "N") === "N" ? "nfse" : "nfe";
    return { tipo, nome: NOMES[tipo], situacao: tipo === "nfse" ? (f.cancelada === "S" ? "C" : "") : f.situacao_nfe || "N" };
}

/** Sem a permissão mostra o aviso e devolve true. */
function semPermissao() {
    const aviso = avisoPermissao("email");
    if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso });
    return Boolean(aviso);
}

// ------------------------------------------------------------------ baixar o XML
// Headers da API para download (sem o Content-Type)
function headersDownload() {
    const h = { ...window.headers };
    delete h["Content-Type"];
    delete h["Access-Control-Allow-Origin"];
    delete h["Access-Control-Allow-Headers"];
    return h;
}

/**
 * Espelho da NF-e para conferência (menu Gerar Espelho XML / Imprimir Espelho do desktop): os dados atuais do faturamento, sem
 * emitir. formato: "pdf" (DANFE com a faixa "ESPELHO - SEM VALOR FISCAL", em outra aba) ou "xml" (arquivo sem assinatura).
 */
export async function abrirEspelho(codigo, formato) {
    const xml = formato === "xml";
    // A aba é aberta no clique: depois da resposta da API o navegador a bloquearia
    const aba = xml ? null : window.open("", "_blank");
    if (aba) aba.document.write("<p style='font-family:sans-serif'>Gerando o espelho…</p>");
    try {
        const resposta = await fetch(`${window.api_url}/sysnf/nfe/${encodeURIComponent(codigo)}/espelho?formato=${formato}`, { headers: headersDownload() });
        if (!resposta.ok) {
            if (aba) aba.close();
            const dados = await resposta.json().catch(() => null);
            return avisarErroApi({ ok: false, status: resposta.status, dados, mensagem: (dados && dados.message) || "" }, "Não foi possível gerar o espelho");
        }
        const url = URL.createObjectURL(await resposta.blob());
        if (aba) {
            aba.location.href = url;
        } else {
            const link = document.createElement("a");
            link.href = url;
            link.download = ((resposta.headers.get("Content-Disposition") || "").match(/filename="([^"]+)"/) || [])[1] || `espelho-${codigo}.${formato}`;
            document.body.appendChild(link);
            link.click();
            link.remove();
        }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
        if (aba) aba.close();
        toastr["error"]("Não foi possível gerar o espelho agora. Tente novamente.");
    }
}

export async function baixarXml(codigo, cancelamento = false) {
    try {
        const resposta = await fetch(`${window.api_url}${rota(codigo, "xml")}${cancelamento ? "?tipo=cancelamento" : ""}`, { headers: headersDownload() });
        if (!resposta.ok) {
            const dados = await resposta.json().catch(() => null);
            const mensagem = (dados && dados.message) || "";
            if (dados && dados.codigo === "xml_nao_guardado") {
                const r = await Swal.fire({
                    icon: "info", title: "XML não guardado", text: "O XML desta nota não está guardado no Maestria ERP. Quer recuperar agora?",
                    showCancelButton: true, confirmButtonText: "Recuperar XML", cancelButtonText: "Fechar", returnFocus: false,
                });
                return r.isConfirmed ? recuperarXml(codigo) : undefined;
            }
            return avisarErroApi({ ok: false, status: resposta.status, dados, mensagem }, "Não foi possível baixar o XML");
        }
        const nome = ((resposta.headers.get("Content-Disposition") || "").match(/filename="([^"]+)"/) || [])[1] || `nota-${codigo}.xml`;
        const url = URL.createObjectURL(await resposta.blob());
        const link = document.createElement("a");
        link.href = url;
        link.download = nome;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
        toastr["error"]("Não foi possível baixar o XML agora. Tente novamente.");
    }
    return undefined;
}

// ------------------------------------------------------------------ recuperar o XML
/** Texto do arquivo em UTF-8; o que não for UTF-8 é lido como ISO-8859-1. */
async function lerArquivo(arquivo) {
    const bytes = await arquivo.arrayBuffer();
    try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch (e) { return new TextDecoder("iso-8859-1").decode(bytes); }
}
const erroDoArquivo = (a) => (!a ? "Escolha o arquivo XML." : !/\.xml$/i.test(a.name) ? "Escolha um arquivo .xml." : a.size > TAMANHO_XML ? "O arquivo passa de 5 MB." : !a.size ? "O arquivo está vazio." : "");

async function pronto(codigo, dados) {
    if (dados.gravado) avisarMudanca(codigo);
    const r = await Swal.fire({
        icon: "success", title: dados.gravado ? "XML recuperado" : "XML já guardado", text: dados.mensagem,
        showCancelButton: true, confirmButtonText: "Baixar XML", cancelButtonText: "Fechar", returnFocus: false,
    });
    if (r.isConfirmed) baixarXml(codigo);
}

/** Pede o arquivo original; com o arquivo recusado, a janela continua aberta com o motivo. */
function pedirArquivo(codigo, motivo) {
    const $m = janela("Recuperar XML", "Anexe o XML original da nota", "");
    $m.find(".modal-body").html(`
        <div class="rx-retorno" aria-live="polite"><div class="alert alert-info small">${escapar(motivo)}</div></div>
        <div class="form-group mb-0">
            <label for="rx_arquivo" class="obrigatorio">Arquivo XML da nota</label>
            <div class="custom-file">
                <input type="file" class="custom-file-input" id="rx_arquivo" accept=".xml,text/xml,application/xml">
                <label class="custom-file-label text-truncate" for="rx_arquivo" data-browse="Escolher">Escolha o arquivo</label>
            </div>
            <div class="campo-alerta small text-danger" role="alert"></div>
            <small class="ajuda d-block">O arquivo só é guardado se for desta nota e igual ao que a SEFAZ autorizou.</small>
        </div>`);
    $m.find(".modal-footer").append('<button type="button" class="btn btn-primary rx-enviar"><i class="fas fa-file-upload mr-1"></i>Guardar XML</button>');
    const $arquivo = $m.find("#rx_arquivo");
    const marcar = (mensagem) => {
        $arquivo.toggleClass("is-invalid", Boolean(mensagem)).attr("aria-invalid", mensagem ? "true" : null);
        $m.find(".campo-alerta").text(mensagem);
    };
    $m.on("shown.bs.modal", () => $arquivo.trigger("focus"));
    $arquivo.on("change", function () {
        $m.find(".custom-file-label").text(this.files[0] ? this.files[0].name : "Escolha o arquivo");
        marcar(this.files[0] ? erroDoArquivo(this.files[0]) : "");
    });
    $m.on("click", ".rx-enviar", async function () {
        const erro = erroDoArquivo($arquivo[0].files[0]);
        marcar(erro);
        if (erro) return $arquivo.trigger("focus");
        const $b = $(this).prop("disabled", true);
        let r;
        try {
            r = await api_requisicao("POST", rota(codigo, "recuperar_xml"), { arquivo: await lerArquivo($arquivo[0].files[0]) });
        } catch (e) {
            return marcar("Não foi possível ler o arquivo. Escolha de novo.");
        } finally {
            $b.prop("disabled", false);
        }
        if (r.ok) return $m.one("hidden.bs.modal", () => pronto(codigo, r.dados)).modal("hide");
        if (![404, 409, 422, 503].includes(r.status) || !r.mensagem) return avisarErroApi(r, "Recuperar XML");
        $m.find(".rx-retorno").html(`<div class="alert alert-danger small"><b>O XML não foi guardado.</b> ${escapar(r.mensagem)}</div>`);
        return undefined;
    });
}

let recuperando = false;
/** Primeiro no Maestria ERP e no SysNF; se só o arquivo original resolve, abre a janela para anexá-lo. */
export async function recuperarXml(codigo) {
    if (recuperando || semPermissao()) return;
    recuperando = true;
    Swal.fire({ title: "Procurando o XML…", allowOutsideClick: false, allowEscapeKey: false, showConfirmButton: false, returnFocus: false, didOpen: () => Swal.showLoading() });
    const r = await api_requisicao("POST", rota(codigo, "recuperar_xml"), {});
    recuperando = false;
    Swal.close();
    if (r.ok) pronto(codigo, r.dados);
    else if (r.dados && r.dados.codigo === "xml_nao_encontrado") pedirArquivo(codigo, r.mensagem);
    else if ([404, 409, 422, 503].includes(r.status) && r.mensagem) Swal.fire({ icon: "warning", title: "Recuperar XML", text: r.mensagem, confirmButtonText: "Entendi" });
    else avisarErroApi(r, "Recuperar XML");
}

// ------------------------------------------------------------------ enviar por e-mail
const lista = (itens) => `<ul class="text-left mb-0 pl-3">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`;

/** Envio da nota por e-mail, com o destinatário sugerido e o aviso de já enviada. */
export async function enviarEmail(codigo) {
    if (semPermissao()) return;
    const p = await api_requisicao("GET", rota(codigo, "email"));
    if (!p.ok) { avisarErroApi(p, "Não foi possível abrir o envio por e-mail"); return; }
    const d = p.dados;
    if (!d.pode) {
        const semXml = d.impedimentos.length === 1 && d.impedimentos[0].includes("Recuperar XML");
        const r = await Swal.fire({
            icon: "info", title: "Envio por e-mail indisponível", html: d.impedimentos.length > 1 ? lista(d.impedimentos) : escapar(d.impedimentos[0]),
            showCancelButton: semXml, confirmButtonText: semXml ? "Recuperar XML" : "Entendi", cancelButtonText: "Fechar", returnFocus: false,
        });
        if (semXml && r.isConfirmed) recuperarXml(codigo);
        return;
    }
    const $m = janela(`Enviar a ${escapar(d.documento)} por e-mail`, `${escapar(d.documento)} nº ${escapar(d.numero)}${d.serie ? ` · série ${escapar(d.serie)}` : ""}${d.participante ? ` · ${escapar(d.participante)}` : ""}`, "");
    const avisos = [
        d.envio_anterior ? `Esta nota já foi enviada por e-mail em ${escapar(dataBr(d.envio_anterior))}. Se enviar, ela vai de novo.` : "",
        d.ambiente === "homologacao" ? "Nota de homologação, sem valor fiscal: confira se o destinatário deve mesmo receber." : "",
    ].filter(Boolean);
    const sugeridos = d.destinatarios.length ? `Sugerido: ${d.destinatarios.map((x) => escapar(x.origem)).join(" e ")}.` : "Não há e-mail no cadastro: digite o do destinatário.";
    $m.find(".modal-body").html(`${avisos.length ? `<div class="alert alert-warning small">${avisos.join("<br>")}</div>` : ""}
        <div class="form-group">
            <label for="email_para" class="obrigatorio">Para</label>
            <input type="text" id="email_para" class="form-control" autocomplete="off" value="${escapar(d.para)}" placeholder="email@empresa.com.br">
            <div class="ajuda">${sugeridos} Separe vários e-mails com ponto e vírgula (até ${d.limites.destinatarios}).</div>
        </div>
        <div class="form-group mb-0">
            <label for="email_mensagem">Mensagem (opcional)</label>
            <textarea id="email_mensagem" class="form-control" rows="3" maxlength="${d.limites.mensagem}"></textarea>
            <div class="ajuda">${d.pdf ? `Vão em anexo o XML e o ${escapar(d.pdf)} em PDF.` : "Vai em anexo só o XML."} Sai de ${escapar(d.remetente)}.</div>
        </div>`);
    $m.find(".modal-footer").append(`<button type="button" class="btn btn-primary" id="btn_enviar_email"><i class="fas fa-paper-plane mr-1"></i>${d.envio_anterior ? "Enviar de novo" : "Enviar"}</button>`);
    $m.on("shown.bs.modal", () => $m.find("#email_para").trigger("focus"));
    $m.on("click", "#btn_enviar_email", async function () {
        const para = String($m.find("#email_para").val() || "").trim();
        if (!para) {
            toastr["warning"]("Informe o e-mail do destinatário.");
            $m.find("#email_para").trigger("focus");
            return;
        }
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao("POST", rota(codigo, "email"), { para, mensagem: $m.find("#email_mensagem").val() || "" });
        $b.prop("disabled", false);
        if (!r.ok) { avisarErroApi(r, "E-mail não enviado"); return; } // os dados continuam na janela
        $m.modal("hide");
        avisarMudanca(codigo);
        if (r.dados.aviso) Swal.fire({ icon: "warning", title: "E-mail enviado", text: `${r.dados.message} ${r.dados.aviso}`, confirmButtonText: "Entendi" });
        else toastr["success"](r.dados.message || "E-mail enviado.", "Sucesso");
    });
}
