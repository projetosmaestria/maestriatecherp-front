import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { carregarEmpresas, recomecarHistorico } from "../utils_empresa.js";

/*
 * Parâmetros > Ativar ou atualizar empresa (desktop: TCAD.ConsultaDadosEmpresa): compara o cadastro da empresa com o da
 * MaestriaTech (GET /empresa_xkey/:filial) e grava os campos marcados (PUT). Os valores são lidos de novo pela API ao gravar.
 */

let filial = "";
let campos = [];

const marcados = () => $("#tabela_campos .marcar:checked").map((_, el) => el.value).get();
const vazio = '<span class="text-muted">(vazio)</span>';

function atualizarBotao() {
    const total = marcados().length;
    $("#btn_salvar").prop("disabled", !total).html(`<i class="fas fa-save mr-1"></i> Atualizar empresa${total ? ` (${total})` : ""}`);
    const diferentes = campos.filter((c) => c.diferente).length;
    $("#marcar_todos").prop({ checked: total > 0 && total === diferentes, indeterminate: total > 0 && total < diferentes, disabled: !diferentes });
}

function desenhar() {
    const diferentes = campos.filter((c) => c.diferente).length;
    $("#resumo_campos").text(diferentes ? `· ${diferentes} ${diferentes === 1 ? "campo diferente" : "campos diferentes"}` : "· tudo igual");
    $("#tabela_campos tbody").html(campos.map((c) => `
        <tr>
            <td>${c.diferente ? `<input type="checkbox" class="marcar" value="${escapar(c.campo)}" id="campo_${escapar(c.campo)}" checked aria-label="Atualizar ${escapar(c.rotulo)}">` : '<i class="fas fa-check text-success" title="Igual"></i>'}</td>
            <td><label class="mb-0 font-weight-normal" for="campo_${escapar(c.campo)}">${escapar(c.rotulo)}</label></td>
            <td>${c.atual ? escapar(c.atual) : vazio}</td>
            <td>${c.xkey ? `<span class="${c.diferente ? "font-weight-bold" : ""}">${escapar(c.xkey)}</span>` : vazio}${c.cortado ? '<div class="grid-subtitulo">Cortado no tamanho do campo</div>' : ""}</td>
        </tr>`).join(""));
    $("#conteudo_empresa").removeClass("d-none");
    atualizarBotao();
}

async function consultar() {
    if (!filial) return;
    const pedida = filial;
    const r = await api_requisicao("GET", `/empresa_xkey/${encodeURIComponent(filial)}`);
    if (pedida !== filial) return; // trocou de empresa enquanto consultava
    if (!r.ok) {
        limpar();
        avisarErroApi(r, "Não foi possível consultar a empresa");
        return;
    }
    campos = r.dados.campos;
    desenhar();
    recomecarHistorico("empresas", filial);
}

function limpar() {
    campos = [];
    $("#conteudo_empresa").addClass("d-none");
    atualizarBotao();
}

function escolher(codigo) {
    filial = codigo;
    limpar();
    $("#btnConsultar").prop("disabled", !filial);
}

async function salvar() {
    const aviso = avisoPermissao("alterar");
    if (aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        return;
    }
    const escolhidos = marcados();
    const nomes = campos.filter((c) => escolhidos.includes(c.campo)).map((c) => escapar(c.rotulo)).join(", ");
    const confirmacao = await Swal.fire({
        icon: "question", title: "Atualizar a empresa?", html: `Os dados do Maestria ERP serão trocados pelos da MaestriaTech em: <b>${nomes}</b>.`,
        showCancelButton: true, confirmButtonText: "Atualizar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
    });
    if (!confirmacao.isConfirmed) return;
    const r = await api_requisicao("PUT", `/empresa_xkey/${encodeURIComponent(filial)}`, { campos: escolhidos });
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível atualizar a empresa");
        return;
    }
    toastr["success"](r.dados.message, "Sucesso");
    await consultar();
}

$(async function () {
    escolher(await carregarEmpresas("#filial"));
    $("#filial").on("change", function () { escolher($(this).val() || ""); });
    $("#btnConsultar").on("click", consultar);
    $("#tabela_campos").on("change", ".marcar", atualizarBotao);
    $("#marcar_todos").on("change", function () {
        $("#tabela_campos .marcar").prop("checked", this.checked);
        atualizarBotao();
    });
    $("#btn_salvar").on("click", salvar);
});
