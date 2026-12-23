import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { aviso, janelaEnvio, lista, textos } from "./transmissao.js";
import { campoArquivo, erroDoArquivo, lerArquivo, marcarCampo, mensagemApi } from "./eventos.js";

/*
 * Recuperar o XML autorizado do MDF-e (POST /mdfe/:id/recuperar_xml). Primeiro sem arquivo: a API procura no Maestria ERP e no SysNF.
 * Se só o arquivo original resolve (404 xml_nao_encontrado), abre a janela para enviá-lo; a API confere a chave e o conteúdo
 * com os da SEFAZ antes de guardar.
 */

async function pronto(r, id, baixarXml) {
    const resposta = await Swal.fire({
        icon: "success", title: "XML do MDF-e", text: r.dados.mensagem || "O XML autorizado está guardado no Maestria ERP.",
        showCancelButton: true, confirmButtonText: "Baixar XML", cancelButtonText: "Fechar", returnFocus: false,
    });
    if (resposta.isConfirmed) baixarXml(id);
}

function abrirArquivo(id, motivo, { atualizar, baixarXml }) {
    const j = janelaEnvio("Recuperar XML");
    if (!j) return;
    j.subtitulo("Envie o XML original deste MDF-e");
    j.$corpo.html(`
        <div class="rx-retorno" aria-live="polite">${motivo ? aviso("alert-info", "fa-info-circle", "O arquivo original é necessário", escapar(motivo)) : ""}</div>
        ${campoArquivo("rx_arquivo", "Arquivo com o protocolo de autorização, de até 2 MB. Ele só é guardado se for o mesmo que a SEFAZ autorizou.")}`);
    j.acao('<button type="button" class="btn btn-primary rx-enviar"><i class="fas fa-file-upload mr-1"></i>Enviar arquivo</button>');
    const $arquivo = j.$corpo.find("#rx_arquivo");
    $arquivo.on("change", function () {
        const arquivo = this.files[0];
        j.$corpo.find(".custom-file-label").text(arquivo ? arquivo.name : "Escolha o arquivo");
        marcarCampo($arquivo, erroDoArquivo(arquivo));
    });
    j.$m.on("click", ".rx-enviar", async function () {
        const arquivo = $arquivo[0].files[0];
        marcarCampo($arquivo, arquivo ? erroDoArquivo(arquivo) : "Escolha o arquivo XML.");
        if ($arquivo.hasClass("is-invalid")) { $arquivo[0].focus(); return; }
        let ilegivel = false;
        const r = await j.enviar(this, "Conferindo…", async () => {
            let xml;
            try { xml = await lerArquivo(arquivo); } catch (e) { ilegivel = true; return null; }
            return api_requisicao("POST", `/mdfe/${encodeURIComponent(id)}/recuperar_xml`, { arquivo: xml }, { silencioso: true });
        });
        if (ilegivel) marcarCampo($arquivo, "Não foi possível ler o arquivo. Escolha de novo.");
        if (!r) return;
        if (r.status === 401) { avisarErroApi(r, "Recuperar XML"); return; }
        if (r.ok) {
            atualizar(id);
            j.seguir(() => pronto(r, id, baixarXml));
            return;
        }
        const mensagem = mensagemApi(r) || "O servidor não conferiu o arquivo. Tente de novo em instantes.";
        const erros = textos(r.dados && r.dados.erros).filter((x) => !mensagem.includes(x));
        j.$corpo.find(".rx-retorno").html(aviso("alert-danger", "fa-times-circle", "O XML não foi guardado", `<div>${escapar(mensagem)}</div>${erros.length ? lista(erros) : ""}`));
        j.$corpo.scrollTop(0);
    });
}

let buscando = false;

export async function recuperarXml(id, { atualizar, baixarXml }) {
    if (buscando) return;
    buscando = true;
    Swal.fire({ title: "Procurando o XML…", allowOutsideClick: false, allowEscapeKey: false, showConfirmButton: false, didOpen: () => Swal.showLoading() });
    const r = await api_requisicao("POST", `/mdfe/${encodeURIComponent(id)}/recuperar_xml`, {}, { silencioso: true });
    buscando = false;
    const codigo = r.dados && r.dados.codigo;
    if (r.ok) {
        if (r.dados.gravado) atualizar(id);
        pronto(r, id, baixarXml);
        return;
    }
    if (r.status === 404 && codigo === "xml_nao_encontrado") {
        Swal.close();
        abrirArquivo(id, r.mensagem, { atualizar, baixarXml });
        return;
    }
    if (![422, 503].includes(r.status) || !r.mensagem) {
        // 404 e 409 já dizem o motivo; o restante segue o padrão das telas
        if ([404, 409].includes(r.status) && r.mensagem) Swal.fire({ icon: "warning", title: "Recuperar XML", text: r.mensagem });
        else avisarErroApi(r, "Recuperar XML");
        return;
    }
    // SEFAZ ou SysNF fora do ar, ou XML guardado que não confere: o arquivo original ainda pode resolver
    const resposta = await Swal.fire({
        icon: "warning", title: "Recuperar XML", text: r.mensagem, showCancelButton: true, confirmButtonText: "Enviar arquivo", cancelButtonText: "Fechar", returnFocus: false,
    });
    if (resposta.isConfirmed) abrirArquivo(id, "", { atualizar, baixarXml });
}
