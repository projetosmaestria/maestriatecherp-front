import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarGrupoProduto } from "../../helpers/buscas/grupo.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { carregarEmpresas, recomecarHistorico } from "../utils_empresa.js";

/*
 * Parâmetros > Grupos de produtos por empresa (desktop: u_cadastroParametrosGruposProdutos.pas): a lista de grupos da
 * empresa, gravada inteira (GET e PUT /empresas_grupos/:filial).
 */

let filial = "";
let grupos = [];    // [{ codigo, nome, inexistente }]
let gravados = "";  // códigos gravados, para saber se algo mudou

const codigos = (lista) => lista.map((g) => Number(g.codigo)).sort((a, b) => a - b).join(",");
const alterado = () => !!filial && codigos(grupos) !== gravados;

function desenhar() {
    $("#tabela_grupos tbody").html(grupos.length ? grupos.map((g) => `
        <tr>
            <td class="text-nowrap">${escapar(g.codigo)}</td>
            <td>${g.inexistente ? '<span class="text-danger">Grupo não encontrado no cadastro: remova para gravar</span>' : escapar(g.nome)}</td>
            <td class="text-right"><button type="button" class="btn btn-sm btn-light border" data-remover="${escapar(g.codigo)}" title="Remover" aria-label="Remover ${escapar(g.nome)}"><i class="fas fa-trash-alt"></i></button></td>
        </tr>`).join("") : '<tr><td colspan="3" class="text-muted">Nenhum grupo. Sem grupos, o relatório abre com todos.</td></tr>');
    $("#resumo_grupos").text(`· ${grupos.length} ${grupos.length === 1 ? "grupo" : "grupos"}`);
    $("#btn_salvar, #btn_cancelar").prop("disabled", !alterado());
}

function receber(dados) {
    grupos = dados.grupos;
    gravados = codigos(grupos);
    desenhar();
}

async function carregar(codigo) {
    filial = codigo;
    $("#conteudo_grupos").addClass("d-none");
    $("#btn_salvar, #btn_cancelar").prop("disabled", true);
    if (!filial) return;
    const r = await api_requisicao("GET", `/empresas_grupos/${encodeURIComponent(filial)}`);
    if (!r.ok) {
        filial = "";
        avisarErroApi(r, "Não foi possível carregar os grupos");
        return;
    }
    receber(r.dados);
    $("#conteudo_grupos").removeClass("d-none");
    recomecarHistorico("empresas_grupos", filial);
}

function adicionar(grupo) {
    if (grupos.some((g) => Number(g.codigo) === Number(grupo.codigo))) {
        toastr["info"](`${escapar(grupo.nome)} já está na lista.`);
        return;
    }
    grupos.push({ codigo: grupo.codigo, nome: String(grupo.nome || "").trim() });
    grupos.sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
    desenhar();
}

async function salvar() {
    const r = await api_requisicao("PUT", `/empresas_grupos/${encodeURIComponent(filial)}`, { grupos: grupos.map((g) => g.codigo) });
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível gravar os grupos");
        return;
    }
    receber(r.dados);
    recomecarHistorico("empresas_grupos", filial);
    toastr["success"](r.dados.message, "Sucesso");
}

async function confirmarDescarte() {
    if (!alterado()) return true;
    const r = await Swal.fire({
        icon: "warning", title: "Alterações não salvas", text: "As mudanças nos grupos desta empresa serão perdidas. Continuar?",
        showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
    });
    return r.isConfirmed;
}

$(async function () {
    // Com "Exigir a empresa nos cadastros", a do login já vem escolhida; sem a resposta, o usuário escolhe
    const opcoes = await api_requisicao("GET", "/empresas_grupos/opcoes", null, { silencioso: true });
    await carregar(await carregarEmpresas("#filial", opcoes.ok ? opcoes.dados.filial_inicial : ""));
    $("#filial").on("change", async function () {
        const nova = $(this).val() || "";
        if (await confirmarDescarte()) await carregar(nova);
        else $(this).val(filial);
    });
    $("#btnAdicionar").on("click", () => buscarGrupoProduto({ titulo: "Adicionar grupo", aoSelecionar: adicionar }));
    $("#tabela_grupos").on("click", "[data-remover]", function () {
        const codigo = Number($(this).data("remover"));
        grupos = grupos.filter((g) => Number(g.codigo) !== codigo);
        desenhar();
    });
    $("#btn_salvar").on("click", salvar);
    $("#btn_cancelar").on("click", async () => { if (await confirmarDescarte()) carregar(filial); });
    window.addEventListener("beforeunload", (e) => {
        if (!alterado()) return;
        e.preventDefault();
        e.returnValue = "";
    });
});
