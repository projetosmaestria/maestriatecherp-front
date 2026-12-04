import { api_requisicao, avisarErroApi } from "./api/requisicao.js";

/*
 * Mensagem de WhatsApp pelo MaestriaTech Chat para vários clientes (POST /xkeychat/mensagem, permissão 1032.03 conferida na API).
 * Usada em Clientes > Aniversariantes e onde houver seleção de clientes. A mensagem vai para a fila de envios; cliente com
 * "Não receber mensagens por WhatsApp" fica de fora (a resposta lista os que não receberão e o motivo).
 *
 *   abrirMensagemXkeychat({ clientes: ['10', '11'], origem: 'aniversario', textoPadrao: 'Olá, {primeiro_nome}!' })
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LIMITE_ANEXO = 15 * 1024 * 1024;

const lerArquivo = (arquivo) => new Promise((ok, falha) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(String(leitor.result).split(",")[1] || "");
    leitor.onerror = () => falha(leitor.error);
    leitor.readAsDataURL(arquivo);
});

export async function abrirMensagemXkeychat({ clientes, origem = "mensagem", textoPadrao = "", titulo = "Mensagem pelo WhatsApp (MaestriaTech Chat)" }) {
    const lista = [...new Set((clientes || []).map(String).filter(Boolean))];
    if (!lista.length) return Swal.fire({ icon: "info", title: "Selecione os clientes", text: "Marque na grid os clientes que vão receber a mensagem." });
    const ativo = await api_requisicao("GET", "/xkeychat/ativo");
    const empresas = ativo.ok ? (ativo.dados.empresas || []) : [];
    if (!empresas.length) {
        return Swal.fire({ icon: "info", title: "MaestriaTech Chat não está ativo", html: "Nenhuma empresa liberada para você tem o MaestriaTech Chat ativo. Configure em <b>Parâmetros &gt; Integrações &gt; MaestriaTech Chat</b>." });
    }
    const { value, isConfirmed } = await Swal.fire({
        title: escapar(titulo), width: 640, showCancelButton: true, confirmButtonText: '<i class="fab fa-whatsapp mr-1"></i> Enviar', cancelButtonText: "Cancelar", focusConfirm: false,
        html: `<div class="text-left">
            <p class="small text-muted">${lista.length} cliente(s). A mensagem entra na fila e sai pelo MaestriaTech Chat da empresa escolhida; quem pediu para não receber WhatsApp fica de fora.</p>
            <div class="form-group"><label for="xkm_empresa">Empresa que envia</label><select id="xkm_empresa" class="form-control">${empresas.map((e) => { const nome = ((ativo.dados.empresas_nomes || []).find((x) => Number(x.codigo) === Number(e)) || {}).nome; return `<option value="${e}">${e}${nome ? ` - ${$("<span>").text(nome).html()}` : ""}</option>`; }).join("")}</select></div>
            <div class="form-group"><label for="xkm_texto" class="obrigatorio">Mensagem</label><textarea id="xkm_texto" class="form-control" rows="5" maxlength="4000">${escapar(textoPadrao)}</textarea>
                <p class="ajuda mb-0">Use <code>{nome}</code>, <code>{apelido}</code> ou <code>{primeiro_nome}</code> para personalizar.</p></div>
            <div class="form-group mb-0"><label for="xkm_anexos">Anexos (opcional, até 5, 15 MB cada)</label><input type="file" id="xkm_anexos" class="form-control-file" multiple></div>
            <p class="ajuda">Fora da janela de 24 h do WhatsApp, só modelos aprovados são entregues: para cobrança e avisos em massa prefira os modelos de carta.</p>
        </div>`,
        preConfirm: async () => {
            const texto = $("#xkm_texto").val().trim();
            const arquivos = Array.from(($("#xkm_anexos")[0] || {}).files || []).slice(0, 5);
            if (!texto && !arquivos.length) { Swal.showValidationMessage("Escreva a mensagem ou anexe um arquivo."); return false; }
            if (arquivos.some((a) => a.size > LIMITE_ANEXO)) { Swal.showValidationMessage("Cada anexo pode ter até 15 MB."); return false; }
            const anexos = [];
            for (const a of arquivos) anexos.push({ nome: a.name, tipo: a.type || "application/octet-stream", base64: await lerArquivo(a) });
            return { empresa: Number($("#xkm_empresa").val()), texto, anexos };
        },
    });
    if (!isConfirmed) return null;
    const r = await api_requisicao("POST", "/xkeychat/mensagem", { ...value, clientes: lista, origem });
    if (!r.ok && !(r.dados && Array.isArray(r.dados.falhas) && r.dados.falhas.length)) return avisarErroApi(r, "Não foi possível enviar a mensagem");
    const falhas = (r.dados && r.dados.falhas) || [];
    Swal.fire({
        icon: falhas.length ? (r.dados.na_fila ? "warning" : "error") : "success", title: escapar(r.dados.message), width: 640,
        html: (falhas.length ? `<ul class="text-left small mb-2">${falhas.slice(0, 30).map((f) => `<li>${escapar(f.destinatario || `Cliente ${f.cliente}`)}: ${escapar(f.motivo)}</li>`).join("")}</ul>` : "")
            + `<p class="small text-muted mb-0">Acompanhe em <a href="${window.base_url || ""}/param/integracoes/xkeychat/envios" target="_blank" rel="noopener">Integrações &gt; Envios do MaestriaTech Chat</a>.</p>`,
    });
    return r.dados;
}
