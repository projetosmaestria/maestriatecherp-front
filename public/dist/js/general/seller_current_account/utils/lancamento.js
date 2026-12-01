import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda } from "../../../helpers/acoes_registro.js";

/*
 * Lançamento direto (u_FrmCadastroContaCorrenteVendedor do desktop) e as ações dos menus da consulta:
 *   abrirFormulario({ registro?, ... })  inclui (POST) ou altera (PUT) no modal #modal_lancamento
 *   excluir(registro)                    DELETE, com confirmação
 *   aplicarAcao(acao, ids)               aceitar | estornar_aceite | verificar | estornar_verificacao (POST /acoes/:acao)
 * Cada um chama aoGravar() depois de gravar, para a tela recarregar a grid e o saldo do vendedor.
 */

const ACOES = {
    aceitar: { titulo: "Aceitar lançamentos", pergunta: "Aceitar os lançamentos selecionados? Eles passam a contar no saldo do vendedor.", botao: "Aceitar" },
    estornar_aceite: { titulo: "Estornar o aceite", pergunta: "Estornar o aceite dos lançamentos selecionados? O valor sai do saldo do vendedor.", botao: "Estornar aceite" },
    verificar: { titulo: "Verificação financeira", pergunta: "Fazer a verificação financeira dos lançamentos selecionados?", botao: "Confirmar verificação" },
    estornar_verificacao: { titulo: "Estornar a verificação financeira", pergunta: "Estornar a verificação financeira dos lançamentos selecionados?", botao: "Estornar verificação" },
};
const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const valorBr = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Liga o modal do lançamento. opcoes() devolve a tela ({ empresas, movimentos, usuario }); escolherVendedor(aoEscolher)
 * abre a busca de vendedor; aoGravar() recarrega a tela.
 */
export function criarLancamento({ opcoes, escolherVendedor, aoGravar }) {
    const $m = $("#modal_lancamento");
    let gravando = false;

    $("#btnLancVendedor").on("click", () => escolherVendedor((v) => { $("#lanc_vendedor").val(v.codigo); $("#lanc_vendedor_texto").val(v.texto); }));

    function abrirFormulario(registro = null) {
        const tela = opcoes();
        $("#lanc_empresa").html(tela.empresas.map((e) => `<option value="${escapar(e.codigo)}">${escapar(e.texto)}</option>`).join(""));
        $("#lanc_movimento").html(Object.entries(tela.movimentos).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join(""));
        $("#lanc_id").val(registro ? registro.id : "");
        $("#titulo_lancamento").text(registro ? `Alterar lançamento direto ${registro.id}` : "Lançamento direto");
        $("#lanc_empresa").val(registro ? registro.empresa : (tela.empresas[0] || {}).codigo);
        $("#lanc_vendedor").val(registro ? registro.vendedor : tela.usuario.codigo);
        $("#lanc_vendedor_texto").val(registro ? `${registro.vendedor} - ${registro.vendedor_nome || ""}` : `${tela.usuario.codigo} - ${tela.usuario.apelido || ""}`);
        $("#lanc_movimento").val(registro ? registro.movimento : "CREDITO");
        $("#lanc_valor").val(registro ? valorBr(registro.valor) : "");
        $("#lanc_data").val(registro ? String(registro.data_lancamento || "").slice(0, 10) : hojeIso());
        $("#lanc_descricao").val(registro ? registro.descricao || "" : "");
        $("#lanc_observacao").val(registro ? registro.observacao || "" : "");
        $m.find(".is-invalid").removeClass("is-invalid");
        $m.modal("show");
    }
    $m.on("shown.bs.modal", () => $("#lanc_descricao").trigger("focus"));

    $("#form_lancamento").on("submit", async (e) => {
        e.preventDefault();
        if (gravando) return;
        const obrigatorios = ["#lanc_empresa", "#lanc_vendedor_texto", "#lanc_movimento", "#lanc_valor", "#lanc_data", "#lanc_descricao"];
        const faltando = obrigatorios.filter((s) => !String($(s).val() || "").trim());
        $m.find(".is-invalid").removeClass("is-invalid");
        faltando.forEach((s) => $(s).addClass("is-invalid"));
        if (faltando.length) { toastr["warning"]("Preencha os campos obrigatórios."); $(faltando[0]).trigger("focus"); return; }
        const id = $("#lanc_id").val();
        const corpo = {
            empresa: $("#lanc_empresa").val(), vendedor: $("#lanc_vendedor").val(), movimento: $("#lanc_movimento").val(), valor: $("#lanc_valor").val(),
            data: $("#lanc_data").val(), descricao: $("#lanc_descricao").val(), observacao: $("#lanc_observacao").val(),
        };
        gravando = true;
        const r = await api_requisicao(id ? "PUT" : "POST", `/conta_corrente_vendedor/${id || ""}`, corpo);
        gravando = false;
        if (!r.ok) { avisarErroApi(r, "Lançamento direto"); return; }
        $m.modal("hide");
        toastr["success"](r.mensagem || "Lançamento gravado.");
        aoGravar();
    });

    async function excluir(registro) {
        const c = await Swal.fire({
            icon: "warning", title: "Excluir o lançamento direto?", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#c0392b",
            html: `<b>${escapar(registro.descricao || "")}</b><br>${escapar(registro.movimento_nome)} de ${moeda(registro.valor)} para ${escapar(registro.vendedor_nome || registro.vendedor)}`,
        });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/conta_corrente_vendedor/${registro.id}`);
        if (!r.ok) { avisarErroApi(r, "Excluir lançamento"); return; }
        toastr["success"](r.mensagem || "Lançamento excluído.");
        aoGravar();
    }

    async function aplicarAcao(acao, ids) {
        const def = ACOES[acao];
        if (!def || !ids.length) return;
        const c = await Swal.fire({
            icon: "question", title: def.titulo, text: `${def.pergunta} (${ids.length} lançamento${ids.length === 1 ? "" : "s"})`,
            showCancelButton: true, confirmButtonText: def.botao, cancelButtonText: "Cancelar", confirmButtonColor: "#3c6382",
        });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("POST", `/conta_corrente_vendedor/acoes/${acao}`, { ids });
        if (!r.ok) { avisarErroApi(r, def.titulo); return; }
        const ignorados = (r.dados && r.dados.ignorados) || [];
        if (ignorados.length) {
            const lista = ignorados.slice(0, 12).map((x) => `<li><b>${escapar(x.id)}</b>: ${escapar(x.motivo)}</li>`).join("");
            await Swal.fire({
                icon: (r.dados.feitos || []).length ? "info" : "warning", title: def.titulo,
                html: `${escapar(r.mensagem)}<br><br>Ficaram de fora:<ul class="text-left small mb-0">${lista}</ul>${ignorados.length > 12 ? `<small>e mais ${ignorados.length - 12}</small>` : ""}`,
            });
        } else {
            toastr["success"](r.mensagem);
        }
        aoGravar();
    }

    return { abrirFormulario, excluir, aplicarAcao };
}
