import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, dataBr, janela } from "../../../helpers/acoes_registro.js";

/*
 * Enviar por e-mail e Recuperar XML da Consulta CT-e (API /consulta_cte/:id/email e /recuperar_xml), como os itens do menu
 * de contexto do desktop. As regras, os impedimentos e a conferência do arquivo ficam na API.
 */

const lista = (itens) => `<ul class="text-left small mb-2">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`;

/** Mostra o aviso de permissão; devolve true quando o usuário não pode. */
function semPermissao(chave) {
    const aviso = avisoPermissao(chave);
    if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso });
    return Boolean(aviso);
}

/** Texto do arquivo na codificação que o XML declara (os do desktop podem vir em ISO-8859-1). */
async function lerXml(arquivo) {
    const bytes = await arquivo.arrayBuffer();
    const inicio = new TextDecoder("latin1").decode(bytes.slice(0, 200));
    const latin1 = /encoding=["'](iso-8859-1|windows-1252)["']/i.test(inicio);
    return new TextDecoder(latin1 ? "windows-1252" : "utf-8").decode(bytes);
}

/** `avisar(resposta, titulo)` mostra o erro da API; `atualizar(id)` recarrega a lista e a prévia. */
export function criarDocumento({ avisar, atualizar }) {
    async function email(id) {
        if (semPermissao("transmitir")) return;
        const p = await api_requisicao("GET", `/consulta_cte/${id}/email`);
        if (!p.ok) { avisar(p, "Enviar por e-mail"); return; }
        const d = p.dados;
        if (!d.pode) { Swal.fire({ icon: "warning", title: "Enviar por e-mail", html: `Não é possível agora:${lista(d.impedimentos)}` }); return; }

        const $m = janela("Enviar CT-e por e-mail", `CT-e ${escapar(`${d.serie ? `${d.serie}-` : ""}${d.numero}`)}${d.tomador ? ` · ${escapar(d.tomador)}` : ""}`, "");
        const origem = !d.para ? "O tomador não tem e-mail no cadastro."
            : d.do_cadastro_fiscal ? "Sugerido: e-mail fiscal do tomador." : "O tomador não tem e-mail fiscal: sugerido o e-mail do cadastro.";
        const avisos = [
            d.envio_anterior ? `Este CT-e já foi enviado por e-mail em ${escapar(dataBr(d.envio_anterior))}.` : "",
            d.ambiente === "homologacao" ? "CT-e de homologação, sem valor fiscal: confira se o destinatário deve mesmo receber." : "",
        ].filter(Boolean);
        $m.find(".modal-body").html(`${avisos.length ? `<div class="alert alert-info small">${avisos.join("<br>")}</div>` : ""}
            <div class="form-group">
                <label for="email_cte_para" class="obrigatorio">Para</label>
                <input type="text" id="email_cte_para" class="form-control" autocomplete="off" value="${escapar(d.para)}" placeholder="email@empresa.com.br">
                <div class="small text-muted mt-1">${origem} Separe vários e-mails com ponto e vírgula (até ${d.limites.destinatarios}).</div>
            </div>
            <div class="form-group mb-0">
                <label for="email_cte_mensagem">Mensagem (opcional)</label>
                <textarea id="email_cte_mensagem" class="form-control" rows="3" maxlength="${d.limites.mensagem}"></textarea>
                <div class="small text-muted mt-1">${d.dacte ? "Vão em anexo o XML e o DACTE." : "Vai em anexo só o XML."} Sai de ${escapar(d.remetente)}.</div>
            </div>`);
        $m.find(".modal-footer").append('<button type="button" class="btn btn-primary email-enviar"><i class="fas fa-paper-plane mr-1"></i>Enviar</button>');
        $m.on("shown.bs.modal", () => $m.find("#email_cte_para").trigger("focus"));
        $m.on("click", ".email-enviar", async function () {
            const para = $m.find("#email_cte_para").val().trim();
            if (!para) { toastr["warning"]("Informe o e-mail do destinatário."); $m.find("#email_cte_para").trigger("focus"); return; }
            const $b = $(this).prop("disabled", true);
            const r = await api_requisicao("POST", `/consulta_cte/${id}/email`, { para, mensagem: $m.find("#email_cte_mensagem").val() });
            $b.prop("disabled", false);
            if (!r.ok) { avisar(r, "E-mail não enviado"); return; } // os dados continuam na janela
            $m.modal("hide");
            atualizar(id);
            Swal.fire({
                icon: r.dados.aviso ? "warning" : "success", title: "E-mail enviado",
                html: `Para: ${r.dados.enviado_para.map(escapar).join(", ")}${r.dados.aviso ? `<p class="small mt-2 mb-0">${escapar(r.dados.aviso)}</p>` : ""}`,
            });
        });
    }

    /** Pede o arquivo do XML quando ele não está no Maestria ERP nem no SysNF. */
    async function pedirArquivo(id, motivo) {
        const r = await Swal.fire({
            icon: "info", title: "Anexar o XML", html: `<p class="mb-2">${escapar(motivo)}</p>`,
            input: "file", inputAttributes: { accept: ".xml,text/xml,application/xml", "aria-label": "Arquivo XML do CT-e" },
            inputValidator: (v) => (v ? undefined : "Escolha o arquivo XML."),
            showCancelButton: true, confirmButtonText: "Guardar XML", cancelButtonText: "Voltar",
        });
        if (r.isConfirmed) await tentar(id, await lerXml(r.value));
    }

    async function tentar(id, arquivo = "") {
        const r = await api_requisicao("POST", `/consulta_cte/${id}/recuperar_xml`, arquivo ? { arquivo } : {});
        if (r.ok) {
            atualizar(id);
            Swal.fire({ icon: r.dados.gravado ? "success" : "info", title: "XML do CT-e", text: r.dados.mensagem });
            return;
        }
        if (r.dados && ["xml_nao_encontrado", "arquivo_invalido"].includes(r.dados.codigo)) { await pedirArquivo(id, r.dados.message); return; }
        avisar(r, "Recuperar XML");
    }

    return { email, recuperarXml: (id) => (semPermissao("transmitir") ? undefined : tentar(id)) };
}
