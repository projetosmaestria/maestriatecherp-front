import { consultarApi } from "../../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { blocoHistorico } from "../../../helpers/historico.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Cadastro do modelo de e-mail (janela da Configuração de Email, como o TFRM_CadastroConfiguracaoModeloEmail do desktop):
 * descrição, empresa, destinatário, formato e o texto com as tags; a prévia troca as tags por dados de exemplo.
 *
 *   const cadastro = criarCadastro({ api, tela, aoGravar: (modelo) => {...} });
 *   cadastro.abrir()            novo
 *   cadastro.abrir(id)          alterar
 *   cadastro.duplicar(id)       novo com os dados do modelo, para revisar antes de gravar
 */

const GRUPOS_TAGS = { empresa: "Dados da empresa", cliente: "Dados do cliente/fornecedor", outros: "Outros" };
const tag = (codigo, largura) => `»${codigo}[${String(Math.max(0, Math.min(999, Number(largura) || 0))).padStart(3, "0")}]`;
const radios = (nome, opcoes) => Object.entries(opcoes).map(([v, t]) => `<div class="custom-control custom-radio custom-control-inline">
    <input type="radio" class="custom-control-input" name="${nome}" id="${nome}_${v}" value="${v}"><label class="custom-control-label" for="${nome}_${v}">${escapar(t)}</label></div>`).join("");
const opcaoEmpresa = (codigo, texto) => `<option value="${codigo}">${escapar(texto)}</option>`;

export function criarCadastro({ api, tela, aoGravar }) {
    const $modal = $("#modal-modelo");
    const maximo = Number($("#descricao").attr("maxlength")) || 100;
    let editando = null;
    let original = "";
    let liberado = false; // fechar sem perguntar (gravou ou a pessoa confirmou)

    const lerCampos = () => ({
        descricao: $("#descricao").val().trim(), empresa: Number($("#empresa").val()), destinatario: $("input[name=destinatario]:checked").val(),
        formato: $("input[name=formato]:checked").val(), configuracao: $("#configuracao").val(),
    });
    const alterado = () => $modal.hasClass("show") && JSON.stringify(lerCampos()) !== original;

    function inserirTag(codigo) {
        const t = tag(codigo, $("#largura_tag").val());
        const el = document.getElementById("configuracao");
        const [ini, fim] = [el.selectionStart ?? el.value.length, el.selectionEnd ?? el.value.length];
        el.value = el.value.slice(0, ini) + t + el.value.slice(fim);
        el.focus();
        el.setSelectionRange(ini + t.length, ini + t.length);
    }

    function mostrar(m, titulo) {
        $("#titulo_modelo").text(titulo);
        $("#empresa").html(tela.empresas.map((e) => opcaoEmpresa(e.codigo, e.texto)).join(""));
        if (m.empresa && !tela.empresas.some((e) => e.codigo === m.empresa)) $("#empresa").append(opcaoEmpresa(m.empresa, `${m.empresa} - ${m.empresa_nome}`));
        $("#descricao").val(m.descricao);
        $("#empresa").val(m.empresa);
        $(`#destinatario_${m.destinatario}`).prop("checked", true);
        $(`#formato_${m.formato}`).prop("checked", true);
        $("#configuracao").val(m.configuracao);
        $("#largura_tag").val(0);
        $("#historico_modelo").html(editando ? blocoHistorico({ endpoint: "/log_alteracao/", parametros: { tabela: "configuracao_modelo_email", registro_id: editando.id } }) : "");
        $('a[href="#aba-texto"]').tab("show");
        liberado = false;
        original = JSON.stringify(lerCampos());
        $modal.modal("show");
    }

    async function carregar(id) {
        const r = await consultarApi(`${api}/${id}`);
        if (!r.ok) { avisarErroApi(r, "Modelo de e-mail"); return null; }
        return r.dados;
    }

    async function abrir(id = null) {
        const m = id ? await carregar(id) : { descricao: "", empresa: (tela.empresas[0] || {}).codigo, destinatario: "C", formato: "M", configuracao: "" };
        if (!m) return;
        editando = id ? m : null;
        mostrar(m, editando ? `Modelo ${m.id}` : "Novo modelo de e-mail");
    }

    async function duplicar(id) {
        const m = await carregar(id);
        if (!m) return;
        editando = null;
        const sufixo = " (cópia)";
        mostrar({ ...m, descricao: m.descricao.slice(0, maximo - sufixo.length) + sufixo }, `Cópia do modelo ${m.id}`);
        original = ""; // a cópia ainda não existe: sair sem gravar sempre avisa
    }

    async function mostrarPrevia() {
        const r = await api_requisicao("POST", `${api}/previa`, { configuracao: $("#configuracao").val() });
        if (!r.ok) { avisarErroApi(r, "Prévia"); return; }
        const html = $("input[name=formato]:checked").val() === "H";
        $("#previa_texto").toggleClass("d-none", html).text(r.dados.texto);
        // HTML numa moldura isolada (sandbox sem scripts)
        $("#previa_html").toggleClass("d-none", !html).attr("srcdoc", html ? r.dados.texto : "");
    }

    async function gravar() {
        const corpo = lerCampos();
        const pendentes = [
            [!corpo.descricao, "Descrição", "#descricao"], [!corpo.empresa, "Empresa", "#empresa"], [!corpo.configuracao.trim(), "Texto do modelo", "#configuracao"],
        ].filter(([falta]) => falta);
        if (pendentes.length) {
            await Swal.fire({ icon: "info", title: "Preencha os campos obrigatórios", text: pendentes.map(([, nome]) => nome).join(", ") });
            if (pendentes[0][2] === "#configuracao") $('a[href="#aba-texto"]').tab("show");
            $(pendentes[0][2]).trigger("focus");
            return;
        }
        const $b = $("#btnGravar").prop("disabled", true);
        const r = editando ? await api_requisicao("PUT", `${api}/${editando.id}`, corpo) : await api_requisicao("POST", api, corpo);
        $b.prop("disabled", false);
        if (!r.ok) { avisarErroApi(r, "Gravar o modelo"); return; }
        liberado = true;
        $modal.modal("hide");
        toastr["success"](r.dados.message);
        aoGravar(r.dados);
    }

    $("#destinatarios").html(radios("destinatario", tela.destinatarios));
    $("#formatos").html(radios("formato", tela.formatos));
    $("#tags").html(Object.entries(GRUPOS_TAGS).map(([g, titulo]) => `<div class="small font-weight-bold mt-2 mb-1">${titulo}</div>
        <div class="list-group">${Object.entries(tela.tags[g] || {}).map(([c, t]) => `<button type="button" class="list-group-item list-group-item-action btn-tag" data-tag="${c}" title="Inserir a tag ${c}">
            <code>${c}</code> ${escapar(t)}</button>`).join("")}</div>`).join(""));

    $("#tags").on("click", ".btn-tag", function () { inserirTag(this.dataset.tag); });
    $("#link-previa").on("shown.bs.tab", mostrarPrevia);
    $("#btnGravar").on("click", gravar);
    $modal.on("hide.bs.modal", async (e) => {
        if (e.target !== $modal[0] || liberado || !alterado()) return;
        e.preventDefault();
        const r = await Swal.fire({
            icon: "warning", title: "Sair sem gravar?", text: "As alterações deste modelo serão perdidas.",
            showCancelButton: true, confirmButtonText: "Sair sem gravar", cancelButtonText: "Continuar editando", confirmButtonColor: "#d33",
        });
        if (!r.isConfirmed) return;
        liberado = true;
        $modal.modal("hide");
    });
    window.addEventListener("beforeunload", (e) => { if (!liberado && alterado()) { e.preventDefault(); e.returnValue = ""; } });

    return { abrir, duplicar };
}
