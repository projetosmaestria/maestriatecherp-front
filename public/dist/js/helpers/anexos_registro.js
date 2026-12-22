import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { escapar, dataBr, janela, consultar, falhou } from "./acoes_registro.js";

/*
 * Janela de anexos de um registro (Mais ações > Anexos), nas tabelas do SAX desktop. Comum às vendas (orçamento, OS,
 * contrato e pedido) e aos títulos a receber e a pagar; a API de cada um responde no mesmo formato:
 *
 *   abrirAnexosRegistro({ url, subtitulo, exemplo, aoConcluir })
 *     url          endereço da lista na API (ex.: /contas_pagar/12/anexos); /:anexo abre, ?baixar=1 baixa
 *     exemplo      exemplo de descrição mostrado no campo
 *     aoConcluir() chamado depois de incluir ou remover (recarrega a grade ou a prévia)
 *
 * Sem a permissão de alterar (pode_alterar = false) os botões continuam e o clique mostra o aviso da API.
 */

const ICONES = { ".PDF": "fa-file-pdf text-danger", ".JPG": "fa-file-image text-info", ".PNG": "fa-file-image text-info", ".DOC": "fa-file-word text-primary", ".DOCX": "fa-file-word text-primary", ".XLS": "fa-file-excel text-success", ".XLSX": "fa-file-excel text-success" };
const tamanho = (b) => (b >= 1048576 ? `${(b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

function lerArquivo(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result || ""));
        leitor.onerror = () => reject(new Error(`Não foi possível ler ${arquivo.name}.`));
        leitor.readAsDataURL(arquivo);
    });
}

/** Baixa ou abre o arquivo pela API (precisa dos cabeçalhos do login, então não dá para ser um link direto). */
async function abrirArquivo(url, anexo, baixar) {
    const janelaNova = baixar ? null : window.open("", "_blank");
    try {
        const resposta = await fetch(`${api_url}${url}/${encodeURIComponent(anexo.id)}${baixar ? "?baixar=1" : ""}`, { headers });
        if (!resposta.ok) throw new Error((await resposta.json().catch(() => ({}))).message || "Não foi possível abrir o anexo.");
        const arquivo = URL.createObjectURL(await resposta.blob());
        if (janelaNova) {
            janelaNova.location.href = arquivo;
        } else {
            const a = document.createElement("a");
            a.href = arquivo;
            a.download = anexo.nome_arquivo || "anexo";
            document.body.appendChild(a);
            a.click();
            a.remove();
        }
        setTimeout(() => URL.revokeObjectURL(arquivo), 60000);
    } catch (e) {
        if (janelaNova) janelaNova.close();
        toastr["error"](e.message || "Não foi possível abrir o anexo.");
    }
}

function desenhar($m, url, d, exemplo, aoConcluir) {
    const semPermissao = d.pode_alterar ? "" : `data-sem-permissao="${escapar(d.aviso_alterar)}"`;
    const linhas = d.data.map((a) => `
        <li class="list-group-item d-flex flex-wrap align-items-center" style="gap:.5rem">
            <i class="fas ${ICONES[String(a.tipo).toUpperCase()] || "fa-file text-muted"} fa-lg fa-fw" aria-hidden="true"></i>
            <div class="mr-auto" style="min-width:0">
                <div class="grid-titulo text-truncate">${escapar(a.descricao)}</div>
                <div class="grid-subtitulo">${escapar(String(a.tipo || "").replace(".", "").toUpperCase())} · ${tamanho(a.tamanho)}${a.data_cadastro ? ` · ${dataBr(a.data_cadastro)}` : ""}</div>
            </div>
            <div class="btn-group">
                <button type="button" class="btn btn-sm btn-light border" data-anexo-abrir="${a.id}" title="Abrir"><i class="fas fa-eye"></i><span class="d-none d-sm-inline ml-1">Abrir</span></button>
                <button type="button" class="btn btn-sm btn-light border" data-anexo-baixar="${a.id}" title="Baixar"><i class="fas fa-download"></i><span class="sr-only">Baixar</span></button>
                <button type="button" class="btn btn-sm btn-light border text-danger" ${semPermissao || `data-anexo-remover="${a.id}"`} title="Remover"><i class="fas fa-trash-alt"></i><span class="sr-only">Remover</span></button>
            </div>
        </li>`).join("");
    const limiteMb = (d.tamanho_maximo / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
    $m.find(".modal-body").html(`
        ${d.exige_para_finalizar ? `<div class="alert alert-warning"><i class="fas fa-paperclip mr-2"></i>O tipo de pedido <b>${escapar(d.tipo_pedido_nome)}</b> exige pelo menos um arquivo anexado para finalizar (virar pedido).</div>` : ""}
        <form class="anexo-novo mb-3">
            <label class="font-weight-bold" for="anexo_arquivos">Incluir arquivos</label>
            <input type="file" id="anexo_arquivos" class="form-control-file" multiple accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.txt" ${semPermissao ? "disabled" : ""}>
            <div class="ajuda">PDF, imagem (JPG ou PNG), Word, Excel ou texto; até ${d.limite_por_envio} por vez, ${limiteMb} MB cada e ${d.limite_por_registro} por registro. O SAX desktop abre PDF, JPG e Word.</div>
            <div class="form-group mt-2 mb-2">
                <label for="anexo_descricao">Descrição <small class="text-muted">(opcional; sem ela, vale o nome do arquivo)</small></label>
                <input type="text" id="anexo_descricao" class="form-control" maxlength="50" placeholder="Ex.: ${escapar(exemplo)}" ${semPermissao ? "disabled" : ""}>
            </div>
            <button type="submit" class="btn btn-primary btn-sm" ${semPermissao}><i class="fas fa-paperclip mr-1"></i>Anexar</button>
        </form>
        <h6 class="text-muted text-uppercase small">Anexos (${d.data.length})</h6>
        ${d.data.length ? `<ul class="list-group">${linhas}</ul>` : '<p class="text-muted mb-0">Nenhum arquivo anexado.</p>'}`);
    const anexo = (id) => d.data.find((a) => String(a.id) === String(id));
    $m.off(".anexos");
    $m.on("click.anexos", "[data-anexo-abrir]", function () { abrirArquivo(url, anexo($(this).data("anexo-abrir")), false); });
    $m.on("click.anexos", "[data-anexo-baixar]", function () { abrirArquivo(url, anexo($(this).data("anexo-baixar")), true); });
    $m.on("click.anexos", "[data-anexo-remover]", async function () {
        const a = anexo($(this).data("anexo-remover"));
        const confirmar = await Swal.fire({
            icon: "warning", title: "Remover anexo", html: `Remover o anexo <b>${escapar(a.descricao)}</b>? Ele sai do registro também no SAX desktop.`,
            showCancelButton: true, confirmButtonText: "Remover", confirmButtonColor: "#dc2626", cancelButtonText: "Voltar", focusCancel: true,
        });
        if (!confirmar.isConfirmed) return;
        const r = await api_requisicao("DELETE", `${url}/${encodeURIComponent(a.id)}`);
        if (!r.ok) return avisarErroApi(r, "Não foi possível remover o anexo");
        toastr["success"](r.mensagem || "Anexo removido.", "Sucesso");
        carregar($m, url, exemplo, aoConcluir);
        aoConcluir();
    });
    $m.on("submit.anexos", ".anexo-novo", async (e) => {
        e.preventDefault();
        const arquivos = Array.from($m.find("#anexo_arquivos")[0].files || []);
        if (!arquivos.length) { $m.find("#anexo_arquivos").trigger("focus"); return toastr["warning"]("Escolha o arquivo."); }
        const grandes = arquivos.filter((f) => f.size > d.tamanho_maximo);
        if (grandes.length) return toastr["warning"](`${grandes.map((f) => f.name).join(", ")}: passa de ${limiteMb} MB.`);
        const descricao = String($m.find("#anexo_descricao").val() || "").trim();
        const $botao = $m.find(".anexo-novo [type=submit]").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Enviando…');
        try {
            const lista = await Promise.all(arquivos.map(async (f) => ({ nome: f.name, descricao: arquivos.length === 1 ? descricao : "", conteudo: await lerArquivo(f) })));
            const r = await api_requisicao("POST", url, { arquivos: lista });
            if (!r.ok) return avisarErroApi(r, "Não foi possível anexar");
            toastr["success"](r.mensagem || "Anexo incluído.", "Sucesso");
            carregar($m, url, exemplo, aoConcluir);
            aoConcluir();
        } catch (erro) {
            toastr["error"](erro.message || "Não foi possível ler o arquivo.");
        } finally {
            $botao.prop("disabled", false).html('<i class="fas fa-paperclip mr-1"></i>Anexar');
        }
    });
}

async function carregar($m, url, exemplo, aoConcluir) {
    let d;
    try { d = await consultar(url); } catch (r) { return falhou($m, r); }
    desenhar($m, url, d, exemplo, aoConcluir);
}

/** Janela dos anexos do registro. */
export function abrirAnexosRegistro({ url, subtitulo = "", exemplo = "Comprovante", aoConcluir = () => {} }) {
    const $m = janela("Anexos", subtitulo, "modal-lg");
    carregar($m, url, exemplo, aoConcluir);
}
