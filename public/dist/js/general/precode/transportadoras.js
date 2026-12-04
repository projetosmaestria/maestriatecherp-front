import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { montarEmpresas, linhaVazia } from "./comum.js";

/*
 * Transportadoras Precode (GET/PUT /precode/transportadoras), como o uFrmTransportadoraPrecode do desktop: escolher o
 * fornecedor do Maestria ERP de cada transportadora da Precode e gravar tudo de uma vez.
 */

let linhas = [];
let alterado = false;

function desenhar() {
    $("#grid tbody").html(linhas.map((l, i) => `<tr>
        <td class="text-right grid-numero">${escapar(l.precode)}</td>
        <td>${escapar(l.nome || "")}${l.fora_da_precode ? ' <span class="badge badge-warning">não veio mais da Precode</span>' : ""}</td>
        <td><div class="d-flex" style="gap:.35rem">
            <input type="text" class="form-control form-control-sm bg-white" readonly value="${escapar(l.fornecedor ? `${l.fornecedor} - ${l.fornecedor_nome}` : "")}" placeholder="Sem vínculo">
            <button type="button" class="btn btn-sm btn-light border btn-escolher" data-i="${i}" title="Escolher o fornecedor"><i class="fas fa-search"></i></button>
        </div></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-link text-danger btn-remover" data-i="${i}" title="Desvincular" ${l.fornecedor ? "" : "disabled"}><i class="fas fa-unlink"></i></button></td>
    </tr>`).join("") || linhaVazia(4, $("#empresa").val() ? "A Precode não devolveu transportadoras para esta empresa." : "Sem empresa com a Integração Precode ativa."));
    const ligadas = linhas.filter((l) => l.fornecedor).length;
    $("#resumo").text(linhas.length ? `${ligadas} de ${linhas.length} transportadora(s) ligada(s)${alterado ? " · alterações não gravadas" : ""}` : "");
    $("#btnGravar").prop("disabled", !alterado);
}

async function carregar(empresa = "") {
    $("#grid tbody").html(linhaVazia(4, "Consultando a Precode…"));
    const r = await consultarApi("/precode/transportadoras", { empresa });
    if (!r.ok) { $("#grid tbody").html(linhaVazia(4, r.mensagem || "Não foi possível consultar a Precode.")); avisarErroApi(r, "Transportadoras Precode"); return; }
    montarEmpresas(r.dados);
    linhas = r.dados.linhas || [];
    alterado = false;
    desenhar();
}

async function gravar() {
    const r = await api_requisicao("PUT", "/precode/transportadoras", { empresa: Number($("#empresa").val()), vinculos: linhas.map((l) => ({ precode: l.precode, fornecedor: l.fornecedor || 0 })) });
    if (!r.ok) { avisarErroApi(r, "Gravar os vínculos"); return; }
    toastr["success"](r.dados.message);
    await carregar($("#empresa").val());
}

$(function () {
    carregar();
    $("#empresa").on("focus", function () { $(this).data("atual", this.value); }).on("change", async function () {
        if (alterado) {
            const ok = await Swal.fire({ icon: "question", title: "Alterações não gravadas", text: "Trocar de empresa descarta os vínculos não gravados. Continuar?", showCancelButton: true, confirmButtonText: "Descartar e trocar", cancelButtonText: "Voltar" });
            if (!ok.isConfirmed) { $(this).val($(this).data("atual")); return; }
        }
        carregar(this.value);
    });
    $("#grid").on("click", ".btn-escolher", function () {
        const i = Number(this.dataset.i);
        buscarFornecedor({
            titulo: `Fornecedor da transportadora ${linhas[i].precode}`,
            aoSelecionar: (f) => {
                const outra = linhas.findIndex((l, j) => j !== i && l.fornecedor === Number(f.codigo));
                if (outra >= 0) { Swal.fire({ icon: "warning", title: "Fornecedor já usado", text: `O fornecedor ${textoFornecedor(f)} já está ligado à transportadora ${linhas[outra].precode} - ${linhas[outra].nome}.` }); return; }
                Object.assign(linhas[i], { fornecedor: Number(f.codigo), fornecedor_nome: textoFornecedor(f).replace(/^\d+ - /, "") });
                alterado = true; desenhar();
            },
        });
    });
    $("#grid").on("click", ".btn-remover", function () {
        Object.assign(linhas[Number(this.dataset.i)], { fornecedor: 0, fornecedor_nome: "" });
        alterado = true; desenhar();
    });
    $("#btnGravar").on("click", gravar);
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });
});
