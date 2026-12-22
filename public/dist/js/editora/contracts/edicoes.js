import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, dataBr, janela, falhou } from "../../helpers/acoes_registro.js";
import { contar, selo } from "../comum.js";

/*
 * Janela "Inserir ou trocar edições" (SAX desktop: ufrmTrocaEdicao.pas): marca, entre as edições do periódico, as que o
 * assinante recebe. A quantidade contratada não muda e a edição já enviada não sai.
 */

function linhaEdicao(e) {
    const detalhes = [e.numero ? `nº ${e.numero}` : "", e.volume ? `volume ${e.volume}` : "", dataBr(e.lancamento)].filter(Boolean).join(" · ");
    return `<div class="custom-control custom-checkbox py-1" data-busca="${escapar(`${e.nome} ${detalhes}`.toLowerCase())}">
        <input type="checkbox" class="custom-control-input te-edicao" id="te_${e.produto}" value="${e.produto}" ${e.escolhida ? "checked" : ""} ${e.enviada ? "disabled" : ""}>
        <label class="custom-control-label" for="te_${e.produto}">${escapar(e.nome)} ${e.enviada ? selo("Enviada", "success") : ""}<span class="grid-subtitulo d-block">${escapar(detalhes)}</span></label>
    </div>`;
}

/** Edições do contrato e as disponíveis, da mais nova para a mais antiga. */
function juntar({ atuais, disponiveis }) {
    const lista = new Map(disponiveis.map((e) => [e.produto, e]));
    atuais.forEach((e) => lista.set(e.produto, { ...lista.get(e.produto), ...e, escolhida: true, enviada: e.envio === "ENVIADA" }));
    return [...lista.values()].sort((a, b) => String(b.lancamento || "").localeCompare(String(a.lancamento || "")));
}

async function escolherPeriodico(assinaturas) {
    if (assinaturas.length === 1) return assinaturas[0].periodico;
    const r = await Swal.fire({
        title: "Qual assinatura?", input: "select", inputOptions: Object.fromEntries(assinaturas.map((a) => [a.periodico, a.periodico_nome])), inputPlaceholder: "Escolha o periódico",
        inputValidator: (v) => (v ? undefined : "Escolha o periódico."), showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Voltar",
    });
    return r.isConfirmed ? r.value : null;
}

export async function trocarEdicoes(contrato, aoConcluir) {
    const assinaturas = contrato.assinaturas.filter((a) => Number(a.edicoes) > 0);
    if (!assinaturas.length) return Swal.fire({ icon: "info", title: "Sem edições", text: "Este contrato não tem edições de periódico para trocar." });
    const periodico = await escolherPeriodico(assinaturas);
    if (!periodico) return;
    const rota = `/editora/contratos/${contrato.codigo}/edicoes/${periodico}`;
    const $m = janela(`Edições do contrato ${escapar(contrato.codigo)}`, escapar(contrato.cliente_nome), "modal-lg");
    const r = await api_requisicao("GET", rota);
    if (!r.ok) return falhou($m, r);
    const d = r.dados;
    $m.find(".modal-body").html(`
        <p>Marque ${d.quantidade === 1 ? "a edição" : `as <b>${d.quantidade}</b> edições`} de <b>${escapar(d.periodico_nome)}</b> que o assinante recebe. A edição que já foi enviada não pode sair.</p>
        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
            <input type="search" class="form-control flex-fill" style="max-width:20rem" id="te_busca" placeholder="Buscar edição" aria-label="Buscar edição">
            <span id="te_marcadas" aria-live="polite"></span>
        </div>
        <div>${juntar(d).map(linhaEdicao).join("")}</div>`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="te_gravar"><i class="fas fa-save mr-1"></i> Gravar</button>');

    const marcadas = () => $m.find(".te-edicao:checked").toArray().map((c) => Number(c.value));
    const contarMarcadas = () => {
        const n = marcadas().length;
        $m.find("#te_marcadas").html(selo(`${contar(n, "marcada", "marcadas")} de ${d.quantidade}`, n === d.quantidade ? "success" : "warning"));
        $m.find("#te_gravar").prop("disabled", n !== d.quantidade);
    };
    contarMarcadas();
    $m.on("change", ".te-edicao", contarMarcadas);
    $m.on("input", "#te_busca", function () {
        const termo = this.value.trim().toLowerCase();
        $m.find("[data-busca]").each((_, e) => $(e).toggleClass("d-none", !e.dataset.busca.includes(termo)));
    });
    $m.on("click", "#te_gravar", async function () {
        $(this).prop("disabled", true);
        const g = await api_requisicao("PUT", rota, { edicoes: marcadas() });
        if (!g.ok) {
            contarMarcadas();
            return avisarErroApi(g, "Não foi possível gravar as edições");
        }
        toastr["success"](g.mensagem || "Edições gravadas.", "Sucesso");
        $m.modal("hide");
        aoConcluir();
    });
}
