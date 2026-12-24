import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Importar tabela (1072.02): o arquivo escolhido passa pela prévia (POST /ibpt/conferir, sem gravar), que mostra a UF, a
 * vigência, os itens por tipo e o que muda. UF e vigência só são pedidas quando o arquivo não as traz. A confirmação
 * (POST /ibpt/importar) troca a tabela inteira de uma vez.
 */

const MAXIMO_BYTES = 15 * 1024 * 1024;
const UFS = "AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO".split(" ");
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");

const lerBase64 = (arquivo) => new Promise((resolver, rejeitar) => {
    const leitor = new FileReader();
    leitor.onload = () => resolver(String(leitor.result).replace(/^data:[^,]*,/, ""));
    leitor.onerror = () => rejeitar(leitor.error);
    leitor.readAsDataURL(arquivo);
});

const HTML = `
    <div class="modal fade" id="modal-importar-ibpt" tabindex="-1" role="dialog" aria-labelledby="titulo_importar_ibpt" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <div>
                        <h5 class="modal-title" id="titulo_importar_ibpt">Importar tabela</h5>
                        <div class="grid-subtitulo">Baixe o arquivo da sua UF no site De Olho no Imposto, do IBPT</div>
                    </div>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label for="ibpt_arquivo">Arquivo <span class="text-danger">*</span></label>
                        <div class="custom-file">
                            <input type="file" class="custom-file-input" id="ibpt_arquivo" accept=".csv,.xls,.xlsx">
                            <label class="custom-file-label" for="ibpt_arquivo" data-browse="Escolher">Escolha o arquivo</label>
                        </div>
                        <small class="ajuda">CSV do IBPT, ou a planilha (XLS ou XLSX) com as colunas código, EX, tipo, descrição, nacional, importado, estadual e municipal. Nada é gravado antes da sua confirmação.</small>
                    </div>
                    <div class="row d-none" id="ibpt_complemento">
                        <div class="form-group col-sm-4">
                            <label for="ibpt_uf">UF da tabela <span class="text-danger">*</span></label>
                            <select id="ibpt_uf" class="form-control"><option value="">Escolha</option>${UFS.map((u) => `<option>${u}</option>`).join("")}</select>
                        </div>
                        <div class="form-group col-6 col-sm-4">
                            <label for="ibpt_inicio">Início da vigência</label>
                            <input type="date" id="ibpt_inicio" class="form-control">
                        </div>
                        <div class="form-group col-6 col-sm-4">
                            <label for="ibpt_fim">Fim da vigência <span class="text-danger">*</span></label>
                            <input type="date" id="ibpt_fim" class="form-control">
                        </div>
                    </div>
                    <div id="ibpt_previa" aria-live="polite"></div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                    <button type="button" class="btn btn-primary" id="ibpt_confirmar" disabled><i class="fas fa-check mr-1"></i>Trocar a tabela</button>
                </div>
            </div>
        </div>
    </div>`;

const lista = (itens) => `<ul class="mb-0 pl-3">${itens.map((i) => `<li>${escapar(i)}</li>`).join("")}</ul>`;
const alerta = (cor, titulo, itens) => `<div class="alert alert-${cor}" role="alert"><strong>${escapar(titulo)}</strong>${itens.length ? lista(itens) : ""}</div>`;

function previa(p) {
    const c = p.comparacao;
    const avisos = [...p.avisos, ...p.reducoes];
    return `
        ${p.versao || p.uf ? `<p class="mb-2"><strong>${escapar([p.uf, p.versao && `versão ${p.versao}`].filter(Boolean).join(" · "))}</strong>${p.vigencia_fim ? ` · vigência até ${p.vigencia_fim.split("-").reverse().join("/")}` : ""}</p>` : ""}
        ${avisos.length ? alerta("warning", "Confira antes de trocar", avisos) : ""}
        <table class="table table-sm grid-padrao mb-2">
            <thead><tr><th>Tipo</th><th class="text-right">Tabela atual</th><th class="text-right">Arquivo</th></tr></thead>
            <tbody>${p.tipos.map((t) => `<tr><td>${escapar(t.nome)}</td><td class="text-right grid-numero">${numero(t.atual)}</td><td class="text-right grid-numero">${numero(t.novo)}</td></tr>`).join("")}</tbody>
        </table>
        <p class="mt-3 mb-0">${numero(c.alterados)} com percentual diferente, ${numero(c.incluidos)} novos, ${numero(c.retirados)} que saem e ${numero(c.iguais)} iguais.</p>`;
}

export function abrirImportacao({ aoImportar }) {
    $("#modal-importar-ibpt").remove();
    $("body").append(HTML);
    const $m = $("#modal-importar-ibpt");
    const $confirmar = $("#ibpt_confirmar");
    let corpo = null; // { nome, conteudo } do arquivo conferido
    let conferido = null;
    let pedido = 0; // descarta a prévia de um arquivo trocado durante a leitura
    let gravando = false;

    const enviar = () => ({ ...corpo, uf: $("#ibpt_uf").val(), vigencia_inicio: $("#ibpt_inicio").val(), vigencia_fim: $("#ibpt_fim").val() });

    async function conferir() {
        const arquivo = $("#ibpt_arquivo")[0].files[0];
        pedido += 1;
        const meu = pedido;
        [corpo, conferido] = [null, null];
        $confirmar.prop("disabled", true);
        $("#ibpt_complemento").addClass("d-none").find("input, select").val("");
        $m.find(".custom-file-label").text(arquivo ? arquivo.name : "Escolha o arquivo");
        if (!arquivo) return $("#ibpt_previa").empty();
        if (!/\.(csv|xls|xlsx)$/i.test(arquivo.name)) return $("#ibpt_previa").html(alerta("danger", "Escolha um arquivo CSV, XLS ou XLSX. Se baixou um ZIP, extraia antes.", []));
        if (arquivo.size > MAXIMO_BYTES) return $("#ibpt_previa").html(alerta("danger", "O arquivo passa de 15 MB. Escolha o arquivo de uma só UF.", []));
        $("#ibpt_previa").html('<p class="text-muted mb-0"><i class="fas fa-spinner fa-spin mr-1"></i>Conferindo o arquivo...</p>');
        let conteudo;
        try {
            conteudo = await lerBase64(arquivo);
        } catch (erro) {
            if (meu === pedido) $("#ibpt_previa").html(alerta("danger", "Não foi possível ler o arquivo. Escolha de novo.", []));
            return;
        }
        const r = await api_requisicao("POST", "/ibpt/conferir", { nome: arquivo.name, conteudo }, { silencioso: true });
        if (meu !== pedido) return;
        if (!r.ok) {
            if (r.status !== 422) {
                $("#ibpt_previa").empty();
                return avisarErroApi(r, "Não foi possível conferir o arquivo");
            }
            return $("#ibpt_previa").html(alerta("danger", r.mensagem, (r.dados && r.dados.linhas) || []));
        }
        corpo = { nome: arquivo.name, conteudo };
        conferido = r.dados;
        $("#ibpt_previa").html(previa(conferido));
        // O que o arquivo já informa vale e não pode ser trocado
        $("#ibpt_uf").val(conferido.uf || (conferido.ufs_empresas.length === 1 ? conferido.ufs_empresas[0] : "")).prop("disabled", !!conferido.uf);
        $("#ibpt_inicio").val(conferido.vigencia_inicio || "").prop("disabled", !!conferido.vigencia_inicio);
        $("#ibpt_fim").val(conferido.vigencia_fim || "").prop("disabled", !!conferido.vigencia_fim);
        $("#ibpt_complemento").toggleClass("d-none", !!(conferido.uf && conferido.vigencia_fim));
        $confirmar.prop("disabled", false);
    }

    async function confirmar() {
        if (!conferido || gravando) return;
        const faltam = [["#ibpt_uf", "a UF da tabela"], ["#ibpt_fim", "o fim da vigência"]].filter(([campo]) => !$(campo).val());
        if (faltam.length) {
            await Swal.fire({ icon: "warning", title: "Complete a importação", text: `Informe ${faltam.map(([, nome]) => nome).join(" e ")}.`, confirmButtonColor: "#06afa8" });
            return $(faltam[0][0]).trigger("focus");
        }
        const reducao = conferido.reducoes.length > 0;
        const { isConfirmed } = await Swal.fire({
            icon: reducao ? "warning" : "question",
            title: "Trocar a Tabela IBPT?",
            text: `Os ${numero(conferido.total)} itens do arquivo entram no lugar de toda a tabela atual e valem para todas as empresas.${reducao ? " O arquivo tem bem menos itens que a tabela atual: os que saem ficam sem percentual." : ""}`,
            showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f", reverseButtons: true,
        });
        if (!isConfirmed) return;
        gravando = true;
        $confirmar.prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i>Gravando...');
        const r = await api_requisicao("POST", "/ibpt/importar", { ...enviar(), confirmar_reducao: reducao ? "S" : "N" });
        gravando = false;
        $confirmar.prop("disabled", false).html('<i class="fas fa-check mr-1"></i>Trocar a tabela');
        if (!r.ok) return avisarErroApi(r, "A tabela não foi trocada");
        $m.modal("hide");
        toastr["success"](r.mensagem);
        aoImportar();
    }

    $("#ibpt_arquivo").on("change", conferir);
    $confirmar.on("click", confirmar);
    $m.on("hide.bs.modal", (e) => { if (gravando) e.preventDefault(); }).on("hidden.bs.modal", () => { pedido += 1; $m.remove(); }).modal("show");
}
