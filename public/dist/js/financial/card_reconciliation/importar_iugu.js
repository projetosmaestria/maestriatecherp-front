import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

/*
 * Conciliação de cartões > Importar planilha da Iugu: escolhe a conta movimento da Iugu e o arquivo de movimento
 * exportado no painel da Iugu. Nada é gravado aqui: `aoConfirmar({ empresa, conta, nome, conteudo })` envia para a API
 * montar a prévia e devolve true para fechar a janela.
 */

const TAMANHO_MAXIMO = 10 * 1024 * 1024;
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const lerBase64 = (arquivo) => new Promise((resolver, rejeitar) => {
    const leitor = new FileReader();
    leitor.onload = () => resolver(String(leitor.result).split(",")[1] || "");
    leitor.onerror = () => rejeitar(leitor.error);
    leitor.readAsDataURL(arquivo);
});

async function abrirImportacaoIugu({ empresa, aoConfirmar }) {
    const r = await api_requisicao("GET", `/conciliacao_cartao/ajustes/contas?${new URLSearchParams({ empresa })}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível listar as contas de cartão");
    const contas = r.dados.data || [];
    if (!contas.length) {
        return Swal.fire({ icon: "warning", title: "Nenhuma conta de cartão", text: "Nenhuma conta movimento ativa desta empresa tem cartões cadastrados.", confirmButtonColor: "#06afa8" });
    }
    const sugerida = contas.find((c) => /iugu/i.test(c.nome));

    $("#modal-importar-iugu").remove();
    $("body").append(`
        <div class="modal fade" id="modal-importar-iugu" tabindex="-1" role="dialog" aria-labelledby="titulo_importar_iugu" aria-hidden="true">
            <div class="modal-dialog" role="document">
                <form class="modal-content" novalidate>
                    <div class="modal-header">
                        <h5 class="modal-title" id="titulo_importar_iugu">Importar planilha da Iugu</h5>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <p class="small">Cada fatura recebida é localizada pelo código da Iugu (coluna Código), que deve estar no NSU ou no Controle do cartão do lançamento: inteiro ou os 6 primeiros caracteres. Nada é gravado até você conciliar.</p>
                        <div class="form-group">
                            <label for="iugu_conta" class="obrigatorio">Conta movimento da Iugu</label>
                            <select id="iugu_conta" class="form-control">
                                ${sugerida ? "" : '<option value="">Escolha a conta</option>'}
                                ${contas.map((c) => `<option value="${c.id}" ${sugerida && c.id === sugerida.id ? "selected" : ""}>${c.id} - ${escapar(c.nome)}</option>`).join("")}
                            </select>
                        </div>
                        <div class="form-group mb-0">
                            <label for="iugu_arquivo" class="obrigatorio">Planilha de movimento</label>
                            <input type="file" id="iugu_arquivo" class="form-control-file" accept=".xls,.xlsx,.csv">
                            <small class="ajuda">XLS, XLSX ou CSV exportado no painel da Iugu, sem filtrar nem editar.</small>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                        <button type="submit" class="btn btn-primary" id="iugu_importar"><i class="fas fa-file-import mr-1"></i>Importar</button>
                    </div>
                </form>
            </div>
        </div>`);
    const $m = $("#modal-importar-iugu");
    $m.on("hidden.bs.modal", () => $m.remove());
    $m.find("form").on("submit", async (e) => {
        e.preventDefault();
        const conta = Number($("#iugu_conta").val()) || 0;
        const arquivo = $("#iugu_arquivo")[0].files[0];
        const problemas = [];
        if (!conta) problemas.push("Escolha a conta movimento da Iugu.");
        if (!arquivo) problemas.push("Escolha a planilha.");
        else if (!/\.(xls|xlsx|csv)$/i.test(arquivo.name)) problemas.push("A planilha precisa ser XLS, XLSX ou CSV.");
        else if (arquivo.size > TAMANHO_MAXIMO) problemas.push("O arquivo passa de 10 MB: exporte um período menor.");
        if (problemas.length) {
            await Swal.fire({ icon: "warning", title: "Revise a importação", html: problemas.join("<br>"), confirmButtonColor: "#06afa8" });
            return $(conta ? "#iugu_arquivo" : "#iugu_conta").trigger("focus");
        }
        const $botao = $("#iugu_importar").prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i>Lendo...');
        let ok = false;
        try {
            ok = await aoConfirmar({ empresa: Number(empresa), conta, nome: arquivo.name, conteudo: await lerBase64(arquivo) });
        } catch (erro) {
            Swal.fire({ icon: "error", title: "Não foi possível ler o arquivo", text: "Escolha a planilha de novo.", confirmButtonColor: "#06afa8" });
        }
        if (ok) $m.modal("hide");
        else $botao.prop("disabled", false).html('<i class="fas fa-file-import mr-1"></i>Importar');
    });
    $m.modal("show");
}

export { abrirImportacaoIugu };
