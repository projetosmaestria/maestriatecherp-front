import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { recomecarHistorico } from "../../param/utils_empresa.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { opcoesDe } from "../comum.js";

/* Editora > Parâmetros gerais (SAX desktop: ufrmParametrosEditora.pas): status aplicados aos contratos, por empresa. */

const ROTA = "/editora/parametros";
let campos = [];
let statusAtivos = [];
let gravado = null; // valores da empresa aberta, para saber se há o que salvar
let pedido = 0;

const $status = (chave) => $(`#parametro_${chave}`);
const ler = () => Object.fromEntries(campos.map(({ chave }) => [chave, Number($status(chave).val()) || 0]));
const mudou = () => !!gravado && campos.some(({ chave }) => ler()[chave] !== (Number(gravado[chave]) || 0));
const atualizarBotao = () => $("#btn_salvar").prop("disabled", !mudou());

function montarCampos() {
    $("#campos").html(campos.map(({ chave, rotulo, ajuda }) => `
        <div class="form-group col-lg-6">
            <label for="parametro_${chave}">${escapar(rotulo)}</label>
            <select id="parametro_${chave}" class="form-control" disabled><option value="">Não muda o status</option></select>
            <div class="ajuda">${escapar(ajuda)}</div>
        </div>`).join(""));
    campos.forEach(({ chave }) => $status(chave).append(opcoesDe(statusAtivos)));
}

function mostrar(valores) {
    gravado = valores;
    campos.forEach(({ chave }) => {
        const atual = Number(valores[chave]) || 0;
        // Status gravado que saiu da lista (inativo ou sem "Mostrar em contrato"): continua escolhido até alguém trocar
        if (atual && !$status(chave).find(`option[value="${atual}"]`).length) $status(chave).append(new Option(`Status ${atual} (fora da lista)`, atual));
        $status(chave).val(atual || "").prop("disabled", false);
    });
    $("#situacao_parametros").text(valores.existe ? "" : "Esta empresa ainda não tem parâmetros da Editora: ao salvar, eles são criados.");
    atualizarBotao();
}

async function abrir(empresa) {
    const meu = ++pedido;
    gravado = null;
    atualizarBotao();
    campos.forEach(({ chave }) => $status(chave).prop("disabled", true));
    if (!empresa) return;
    const r = await api_requisicao("GET", `${ROTA}/${empresa}`);
    if (meu !== pedido) return;
    if (!r.ok) return avisarErroApi(r, "Não foi possível abrir os parâmetros");
    mostrar(r.dados);
    recomecarHistorico("editora_parametros", empresa);
}

async function salvar(e) {
    e.preventDefault();
    const empresa = $("#empresa").val();
    if (!mudou()) return;
    $("#btn_salvar").prop("disabled", true);
    const valores = ler();
    const r = await api_requisicao("PUT", `${ROTA}/${empresa}`, valores);
    if (!r.ok) {
        atualizarBotao();
        return avisarErroApi(r, "Não foi possível salvar");
    }
    toastr["success"](r.mensagem || "Parâmetros salvos.", "Sucesso");
    mostrar({ ...valores, empresa: Number(empresa), existe: true });
    recomecarHistorico("editora_parametros", empresa);
}

async function trocarEmpresa() {
    if (mudou()) {
        const r = await Swal.fire({ icon: "question", title: "Trocar de empresa sem salvar?", text: "As mudanças desta empresa serão perdidas.", showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar" });
        if (!r.isConfirmed) return $("#empresa").val(gravado.empresa);
    }
    abrir($("#empresa").val());
}

async function iniciar() {
    const r = await api_requisicao("GET", ROTA);
    if (!r.ok) return avisarErroApi(r, "Não foi possível abrir a tela");
    campos = r.dados.campos;
    statusAtivos = r.dados.status;
    montarCampos();
    $("#empresa").append(r.dados.empresas.map((e) => new Option(`${e.codigo} - ${e.nome}`, e.codigo)));
    const daUrl = new URLSearchParams(location.search).get("filial"); // vinda do Log de usuário
    if (r.dados.empresas.some((e) => String(e.codigo) === daUrl)) $("#empresa").val(daUrl);
    $("#empresa").on("change", trocarEmpresa);
    $("#campos").on("change", "select", atualizarBotao);
    $("#form_parametros").on("submit", salvar);
    $(window).on("beforeunload", (e) => { if (mudou()) e.preventDefault(); });
    abrir($("#empresa").val());
}

iniciar();
