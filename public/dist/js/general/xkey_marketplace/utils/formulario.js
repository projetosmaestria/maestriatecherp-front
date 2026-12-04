import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Formulário dos cadastros do MaestriaTech Marketplace no modal #modal_xkm, montado pelos campos que a API descreve
 * (GET /xkey_marketplace/:cadastro/filtros → tela.formulario): texto, inteiro, data, sn (Sim/Não), opcao (lista) e
 * referencia (busca em /xkey_marketplace/:cadastro/referencias/:campo). Na alteração aparece o histórico.
 *   const form = criarFormulario({ cadastro, tela, aoGravar });  form.abrir(registro?)
 */

const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const id = (chave) => `xkm_${chave}`;

function campoHtml(c) {
    const obrig = c.obrigatorio ? ' <span class="text-danger">*</span>' : "";
    const ajuda = c.ajuda ? `<small class="form-text text-muted">${escapar(c.ajuda)}</small>` : "";
    const rotulo = `<label for="${id(c.chave)}">${escapar(c.rotulo)}${obrig}</label>`;
    switch (c.tipo) {
        case "sn":
            return `<div class="form-group col-md-4">${rotulo}<select id="${id(c.chave)}" class="custom-select"><option value="S">Sim</option><option value="N">Não</option></select>${ajuda}</div>`;
        case "opcao":
            return `<div class="form-group col-md-4">${rotulo}<select id="${id(c.chave)}" class="custom-select">${Object.entries(c.opcoes).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join("")}</select>${ajuda}</div>`;
        case "data":
            return `<div class="form-group col-md-4">${rotulo}<input type="date" id="${id(c.chave)}" class="form-control">${ajuda}</div>`;
        case "inteiro":
            return `<div class="form-group col-md-4">${rotulo}<input type="number" min="0" step="1" id="${id(c.chave)}" class="form-control">${ajuda}</div>`;
        case "referencia":
            return `<div class="form-group col-md-8">${rotulo}<div class="input-group">
                <input type="text" id="${id(c.chave)}_texto" class="form-control" readonly placeholder="${c.obrigatorio ? "" : "Nenhuma"}"><input type="hidden" id="${id(c.chave)}">
                <div class="input-group-append">
                    <button type="button" class="btn btn-outline-secondary btn-ref-buscar" data-campo="${escapar(c.chave)}" title="Escolher"><i class="fas fa-search"></i></button>
                    ${c.obrigatorio ? "" : `<button type="button" class="btn btn-outline-secondary btn-ref-limpar" data-campo="${escapar(c.chave)}" title="Limpar"><i class="fas fa-times"></i></button>`}
                </div></div>${ajuda}</div>`;
        default:
            return `<div class="form-group ${c.max && c.max <= 50 ? "col-md-8" : "col-12"}">${rotulo}<input type="text" id="${id(c.chave)}" class="form-control" ${c.max ? `maxlength="${c.max}"` : ""}>${ajuda}</div>`;
    }
}

export function criarFormulario({ cadastro, tela, aoGravar }) {
    const $m = $("#modal_xkm");
    const campos = tela.formulario;
    let codigoAtual = 0;
    let gravando = false;
    $("#campos_xkm").html(campos.map(campoHtml).join(""));

    $m.on("click", ".btn-ref-buscar", function () {
        const chave = $(this).data("campo");
        const c = campos.find((x) => x.chave === chave);
        abrirBusca({
            titulo: `Selecionar ${c.rotulo.toLowerCase()}`, endpoint: `/xkey_marketplace/${cadastro}/referencias/${chave}`, params: {}, placeholder: "Nome ou código",
            item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: `Código ${r.codigo}`, detalhes: [] }),
            aoSelecionar: (r) => { $(`#${id(chave)}`).val(r.codigo); $(`#${id(chave)}_texto`).val(`${r.codigo} - ${r.nome}`); },
        });
    });
    $m.on("click", ".btn-ref-limpar", function () { const chave = $(this).data("campo"); $(`#${id(chave)}`).val(""); $(`#${id(chave)}_texto`).val(""); });

    function preencher(registro) {
        for (const c of campos) {
            const v = registro ? registro[c.chave] : null;
            if (c.tipo === "referencia") {
                const nome = c.chave === "categoria" ? (registro || {}).categoria_nome : (registro || {}).tabela_preco_nome;
                $(`#${id(c.chave)}`).val(v || "");
                $(`#${id(c.chave)}_texto`).val(v ? `${v} - ${nome || ""}` : "");
            } else if (c.tipo === "data") {
                $(`#${id(c.chave)}`).val(v || (c.padrao === "hoje" ? hojeIso() : ""));
            } else {
                $(`#${id(c.chave)}`).val(v !== null && v !== undefined && v !== "" ? v : (c.padrao && c.padrao !== "hoje" ? c.padrao : ""));
            }
        }
    }

    function historico(registro) {
        const $bloco = $m.find(".historico-bloco").empty();
        if (!registro || !registro.historico_id) return;
        const tpl = document.getElementById("tpl_historico");
        if (!tpl || !tpl.innerHTML.trim()) return;
        $bloco.html(tpl.innerHTML);
        iniciarHistorico({ tabela: tela.tabela_log, registroId: registro.historico_id });
    }

    function abrir(registro = null) {
        codigoAtual = registro ? registro.codigo : 0;
        $("#titulo_xkm").text(registro ? `Alterar ${tela.singular} ${registro.codigo}` : tela.novo);
        $("#subtitulo_xkm").text(registro ? registro.descricao : tela.titulo);
        preencher(registro);
        historico(registro);
        $m.find(".is-invalid").removeClass("is-invalid");
        $("#btnGravarXkm").prop("disabled", !(registro ? tela.pode.alterar : tela.pode.novo));
        $m.modal("show");
    }
    $m.on("shown.bs.modal", () => $m.find("input:not([readonly]):not([type=hidden]), select").first().trigger("focus"));

    $("#form_xkm").on("submit", async (e) => {
        e.preventDefault();
        if (gravando) return;
        const faltando = campos.filter((c) => c.obrigatorio && !String($(`#${id(c.chave)}`).val() || "").trim());
        $m.find(".is-invalid").removeClass("is-invalid");
        faltando.forEach((c) => $(`#${id(c.chave)}${c.tipo === "referencia" ? "_texto" : ""}`).addClass("is-invalid"));
        if (faltando.length) { toastr["warning"](`Informe ${faltando.map((c) => c.rotulo.toLowerCase()).join(", ")}.`); return; }
        const corpo = Object.fromEntries(campos.map((c) => [c.chave, $(`#${id(c.chave)}`).val()]));
        gravando = true;
        const r = await api_requisicao(codigoAtual ? "PUT" : "POST", `/xkey_marketplace/${cadastro}${codigoAtual ? `/${codigoAtual}` : ""}`, corpo);
        gravando = false;
        if (!r.ok) { avisarErroApi(r, "Gravar"); return; }
        $m.modal("hide");
        toastr["success"](r.mensagem || "Gravado.");
        aoGravar(r.dados && r.dados.codigo);
    });

    return { abrir };
}
