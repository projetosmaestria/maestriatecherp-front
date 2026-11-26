import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { montarEmpresas, linhaVazia } from "./comum.js";

/*
 * Meios de Pagamento/Recebimento Precode (GET/PUT /precode/meios_pagamento), como o uFrmMeioPagamentoPrecode do
 * desktop: a lista fixa de meios da Precode e o tipo de recebimento da empresa para cada um.
 */

let linhas = [];
let tipos = [];
let alterado = false;

function desenhar() {
    const opcoes = (atual) => `<option value="0">Sem vínculo</option>${tipos.map((t) => `<option value="${t.codigo}" ${Number(t.codigo) === atual ? "selected" : ""}>${t.codigo} - ${escapar(t.nome)}</option>`).join("")}`;
    $("#grid tbody").html(linhas.map((l, i) => `<tr>
        <td class="grid-numero">${escapar(l.meio)}</td><td>${escapar(l.nome)}</td>
        <td><select class="custom-select custom-select-sm sel-tipo" data-i="${i}" aria-label="Tipo de recebimento de ${escapar(l.nome)}">${opcoes(l.tipo)}</select></td></tr>`).join("") || linhaVazia(3, "Nenhum meio de pagamento."));
    $("#resumo").text(linhas.length ? `${linhas.filter((l) => l.tipo).length} de ${linhas.length} meio(s) ligado(s)${alterado ? " · alterações não gravadas" : ""}` : "");
    $("#btnGravar").prop("disabled", !alterado);
}

async function carregar(empresa = "") {
    const r = await consultarApi("/precode/meios_pagamento", { empresa });
    if (!r.ok) { avisarErroApi(r, "Meios de pagamento Precode"); return; }
    const e = montarEmpresas(r.dados);
    linhas = r.dados.linhas || [];
    const t = e ? await consultarApi("/precode/meios_pagamento/tipos_recebimento", { empresa: e.codigo }) : { ok: true, dados: { data: [] } };
    tipos = t.ok ? t.dados.data : [];
    alterado = false;
    desenhar();
}

async function gravar() {
    const r = await api_requisicao("PUT", "/precode/meios_pagamento", { empresa: Number($("#empresa").val()), vinculos: linhas.map((l) => ({ meio: l.meio, tipo: l.tipo || 0 })) });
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
    $("#grid").on("change", ".sel-tipo", function () { linhas[Number(this.dataset.i)].tipo = Number(this.value) || 0; alterado = true; desenhar(); });
    $("#btnGravar").on("click", gravar);
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });
});
