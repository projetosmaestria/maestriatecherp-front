import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { janela, escapar } from "../../../helpers/acoes_registro.js";
import { ligarBuscas } from "./acoes.js";

/*
 * Regras de texto do extrato ("Textos padrão" do desktop): quando o histórico do banco contém o texto, a conciliação
 * sugere a regra. Tarifa com "gera conta a pagar" lança a conta a pagar já baixada; as demais, um lançamento direto com o
 * plano e o centro de custo da regra. Gravar exige a 122.03 (Contas movimento - Alterar), como o cadastro do desktop.
 */

const campo = (id, rotulo, obrigatorio = false) => `
    <div class="form-group">
        <label for="${id}_texto" class="${obrigatorio ? "obrigatorio" : ""}">${rotulo}</label>
        <div class="input-group">
            <input type="text" id="${id}_texto" class="form-control" readonly placeholder="Clique em buscar">
            <input type="hidden" id="${id}">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-buscar="${id}"><i class="fas fa-search"></i></button></div>
        </div>
    </div>`;

export async function abrirRegras({ nova = null, editar = null, aoMudar = () => {} } = {}) {
    const $m = janela("Regras de texto do extrato", "Textos do histórico do banco que viram tarifa, rendimento ou outro lançamento sem título", "modal-xl");
    const r = await api_requisicao("GET", "/conciliacao_bancaria/regras");
    if (!r.ok) { $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${escapar(r.mensagem || "Não foi possível carregar as regras.")}</div>`); return; }
    const { data: regras, tipos } = r.dados;
    const contas = (window._conciliacao && window._conciliacao.contas) || [];
    const semPermissao = avisoPermissao("regras");

    const lista = () => (regras.length ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Texto do extrato</th><th>Tipo</th><th>Conta</th><th>Plano financeiro</th><th>Lança</th><th></th></tr></thead><tbody>${regras.map((x) => `
        <tr><td><div class="grid-titulo">${escapar(x.descricao)}</div><div class="grid-subtitulo">${escapar(x.historico || "")}</div></td><td>${escapar(x.tipo_nome || "")}</td><td>${escapar(x.conta_nome || "Todas")}${x.banco ? `<div class="grid-subtitulo">banco ${escapar(x.banco)}</div>` : ""}</td>
        <td>${x.plano ? `${x.plano} - ${escapar(x.plano_nome || "")}` : '<span class="text-danger">sem plano</span>'}</td><td>${x.gera_pagar === "S" ? `Conta a pagar baixada${x.fornecedor_nome ? `<div class="grid-subtitulo">${escapar(x.fornecedor_nome)}</div>` : ""}` : "Lançamento direto"}</td>
        <td class="text-right text-nowrap"><button type="button" class="btn btn-sm btn-light border" ${semPermissao ? `data-sem-permissao="${escapar(semPermissao)}"` : `data-regra-editar="${x.codigo}"`}><i class="fas fa-pen"></i></button>
        <button type="button" class="btn btn-sm btn-light border" ${semPermissao ? `data-sem-permissao="${escapar(semPermissao)}"` : `data-regra-excluir="${x.codigo}"`}><i class="fas fa-trash-alt"></i></button></td></tr>`).join("")}</tbody></table></div>`
        : '<p class="text-muted mb-0">Nenhuma regra cadastrada. Crie a primeira (ex.: "TARIFA" como tarifa bancária).</p>');

    const formulario = (x = {}) => `
        <form onsubmit="return false" class="border rounded p-3 mb-3" id="form_regra">
            <h6>${x.codigo ? `Alterar regra ${x.codigo}` : "Nova regra"}</h6>
            <div class="row">
                <div class="col-md-5"><div class="form-group"><label for="regra_descricao" class="obrigatorio">Texto do extrato</label><input type="text" id="regra_descricao" class="form-control" maxlength="50" value="${escapar(x.descricao || "")}"><div class="ajuda">Trecho que aparece no histórico do banco (ex.: TARIFA, IOF, RENDE FACIL). Maiúsculas e minúsculas tanto faz.</div></div></div>
                <div class="col-md-3"><div class="form-group"><label for="regra_tipo" class="obrigatorio">Tipo</label><select id="regra_tipo" class="form-control"><option value="">Escolha</option>${tipos.map((t) => `<option value="${t.codigo}" data-tipo="${t.tipo_texto}">${escapar(t.descricao)}</option>`).join("")}</select></div></div>
                <div class="col-md-4"><div class="form-group"><label for="regra_conta">Conta</label><select id="regra_conta" class="form-control"><option value="">Todas as contas</option>${contas.map((c) => `<option value="${c.codigo}">${escapar(c.nome)}</option>`).join("")}</select></div></div>
                <div class="col-md-6">${campo("regra_plano", "Plano financeiro", true)}</div>
                <div class="col-md-6">${campo("regra_centro", "Centro de custo")}</div>
                <div class="col-12"><div class="form-group"><label for="regra_historico">Histórico do lançamento</label><input type="text" id="regra_historico" class="form-control" value="${escapar(x.historico || "")}"><div class="ajuda">Vazio: usa o histórico do banco. Tarifas saem com "TARIFA-" na frente, como no desktop.</div></div></div>
                <div class="col-12"><div class="custom-control custom-checkbox mb-2"><input type="checkbox" class="custom-control-input" id="regra_gera_pagar" ${x.gera_pagar === "S" ? "checked" : ""}><label class="custom-control-label" for="regra_gera_pagar">Gera conta a pagar já baixada (para saídas)</label></div></div>
                <div class="col-md-6 regra-pagar">${campo("regra_fornecedor", "Fornecedor", true)}</div>
                <div class="col-md-4 regra-pagar">${campo("regra_tipo_recebimento", "Tipo de pagamento", true)}</div>
                <div class="col-md-2 regra-pagar"><div class="form-group"><label for="regra_filial">Empresa</label><input type="number" id="regra_filial" class="form-control" min="0" value="${escapar(x.filial || "")}"><div class="ajuda">Vazio: a da conta.</div></div></div>
            </div>
            <div class="d-flex justify-content-end" style="gap:.5rem"><button type="button" class="btn btn-light border" id="regra_cancelar">Cancelar</button><button type="button" class="btn btn-primary" id="regra_salvar" data-codigo="${x.codigo || ""}">Salvar regra</button></div>
        </form>`;

    const desenhar = (form = "") => {
        $m.find(".modal-body").html(`${form}<div class="d-flex justify-content-between align-items-center mb-2"><span class="text-muted small">${regras.length} regra(s)</span>
            <button type="button" class="btn btn-sm btn-primary" ${semPermissao ? `data-sem-permissao="${escapar(semPermissao)}"` : 'id="regra_nova"'}><i class="fas fa-plus mr-1"></i> Nova regra</button></div><div id="lista_regras">${lista()}</div>`);
        const $f = $m.find("#form_regra");
        $f.find("#regra_gera_pagar").on("change", () => $f.find(".regra-pagar").toggle($f.find("#regra_gera_pagar").is(":checked"))).trigger("change");
    };
    const abrirForm = (x = {}) => {
        desenhar(formulario(x));
        const $f = $m.find("#form_regra");
        $f.find("#regra_tipo").val(String(x.tipo || ""));
        $f.find("#regra_conta").val(String(x.conta || ""));
        const pre = (id, valor, texto) => { if (Number(valor)) { $f.find(`#${id}`).val(valor); $f.find(`#${id}_texto`).val(texto); } };
        pre("regra_plano", x.plano, `${x.plano} - ${x.plano_nome || ""}`);
        pre("regra_centro", x.centro, `${x.centro} - ${x.centro_nome || ""}`);
        pre("regra_fornecedor", x.fornecedor, `${x.fornecedor} - ${x.fornecedor_nome || ""}`);
        pre("regra_tipo_recebimento", x.tipo_recebimento, `${x.tipo_recebimento} - ${x.tipo_recebimento_nome || ""}`);
        $f.find("#regra_descricao").trigger("focus");
    };

    ligarBuscas($m);
    $m.on("click", "#regra_nova", () => abrirForm({}));
    $m.on("click", "#regra_cancelar", () => desenhar());
    $m.on("click", "[data-regra-editar]", function () { abrirForm(regras.find((x) => Number(x.codigo) === Number($(this).data("regra-editar")))); });
    $m.on("click", "[data-regra-excluir]", async function () {
        const x = regras.find((y) => Number(y.codigo) === Number($(this).data("regra-excluir")));
        const ok = await Swal.fire({ icon: "warning", title: `Excluir a regra "${x.descricao}"?`, text: "As linhas pendentes que sugeriam esta regra voltam a ficar sem par. O que já foi conciliado não muda.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#d33" });
        if (!ok.isConfirmed) return;
        const g = await api_requisicao("DELETE", `/conciliacao_bancaria/regras/${x.codigo}`);
        if (!g.ok) return avisarErroApi(g, "Não foi possível excluir a regra");
        regras.splice(regras.indexOf(x), 1);
        desenhar();
        aoMudar();
    });
    $m.on("click", "#regra_salvar", async function () {
        const $f = $m.find("#form_regra");
        const codigo = Number($(this).data("codigo")) || 0;
        const gera = $f.find("#regra_gera_pagar").is(":checked");
        const faltam = [["regra_descricao", "texto do extrato"], ["regra_tipo", "tipo"], ["regra_plano", "plano financeiro"], ...(gera ? [["regra_fornecedor", "fornecedor"], ["regra_tipo_recebimento", "tipo de pagamento"]] : [])]
            .filter(([id]) => !String($f.find(`#${id}`).val() || "").trim()).map(([, n]) => n);
        if (faltam.length) { Swal.fire({ icon: "warning", title: "Preencha os campos", text: `Falta: ${faltam.join(", ")}.` }); $f.find(`#regra_descricao`).trigger("focus"); return; }
        const corpo = {
            descricao: $f.find("#regra_descricao").val(), tipo: $f.find("#regra_tipo").val(), conta: $f.find("#regra_conta").val(), plano: $f.find("#regra_plano").val(), centro: $f.find("#regra_centro").val(),
            historico: $f.find("#regra_historico").val(), gera_pagar: gera ? "S" : "N", fornecedor: $f.find("#regra_fornecedor").val(), tipo_recebimento: $f.find("#regra_tipo_recebimento").val(), filial: $f.find("#regra_filial").val(),
        };
        const g = await api_requisicao(codigo ? "PUT" : "POST", codigo ? `/conciliacao_bancaria/regras/${codigo}` : "/conciliacao_bancaria/regras", corpo);
        if (!g.ok) return avisarErroApi(g, "Não foi possível salvar a regra");
        const nova = g.dados.regra;
        const i = regras.findIndex((x) => Number(x.codigo) === Number(nova.codigo));
        if (i >= 0) regras[i] = nova; else regras.push(nova);
        toastr.success("Regra salva. As sugestões das linhas pendentes são atualizadas ao recarregar.", "Regras de texto");
        desenhar();
        aoMudar();
    });

    if (editar) {
        const x = regras.find((y) => Number(y.codigo) === Number(editar));
        if (x && !semPermissao) return abrirForm(x);
    }
    if (nova && !semPermissao) {
        const tipoTarifa = tipos.find((t) => t.tipo_texto === (nova.tipoLinha === "D" ? "T" : "B"));
        return abrirForm({ descricao: nova.descricao, tipo: tipoTarifa ? tipoTarifa.codigo : "", conta: nova.conta, gera_pagar: nova.tipoLinha === "D" ? "S" : "N" });
    }
    desenhar();
}
