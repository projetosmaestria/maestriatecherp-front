import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { recomecarHistorico } from "../utils_empresa.js";
import { criarEditorTags } from "../editor_tags.js";

/*
 * Parâmetros > Notificação de tarefas (desktop: u_consultaConfiguracaoNotificacaoTarefa.pas): lista e cadastro dos
 * modelos do e-mail dos lotes de tarefas (API /notificacao_tarefa).
 */

const API = "/notificacao_tarefa";
const FORMAS = { H: "HTML", M: "Texto (matricial)" };
const editor = criarEditorTags({ endpoint: API });
let editando = null; // código do modelo aberto (null = novo)
let aberto = "";     // o que estava na tela ao abrir, para saber se algo mudou
let pedido = 0;

const naTela = () => ({ descricao: $("#descricao").val().trim(), ...editor.valores() });
const alterado = () => JSON.stringify(naTela()) !== aberto;

async function listar() {
    const meu = ++pedido;
    const texto = $("#filtro_texto").val().trim();
    const r = await api_requisicao("GET", `${API}?texto=${encodeURIComponent(texto)}`, null, { silencioso: true });
    if (meu !== pedido) return; // já há uma busca mais nova
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível listar os modelos");
        return;
    }
    const lista = r.dados.data;
    $("#resumo_filtros").text(`${lista.length} ${lista.length === 1 ? "modelo" : "modelos"}`);
    $("#tabela_modelos tbody").html(lista.length ? lista.map((m) => `
        <tr data-id="${m.id}">
            <td>${m.id}</td>
            <td>${escapar(m.descricao)}</td>
            <td class="text-nowrap d-none d-sm-table-cell">${FORMAS[m.forma]}</td>
            <td class="text-right text-nowrap">
                <button type="button" class="btn btn-sm btn-light border" data-acao="alterar" aria-label="Alterar ${escapar(m.descricao)}">Alterar</button>
                <button type="button" class="btn btn-sm btn-light border text-danger" data-acao="excluir" title="Excluir" aria-label="Excluir ${escapar(m.descricao)}"><i class="fas fa-trash-alt"></i></button>
            </td>
        </tr>`).join("") : `<tr><td colspan="4" class="text-muted">${texto ? "Nenhum modelo encontrado." : "Nenhum modelo cadastrado. Use Novo modelo para criar o primeiro."}</td></tr>`);
}

async function abrir(id = null) {
    let modelo = { descricao: "", forma: "H", texto: "" };
    if (id) {
        const r = await api_requisicao("GET", `${API}/${encodeURIComponent(id)}`);
        if (!r.ok) {
            avisarErroApi(r, "Não foi possível abrir o modelo");
            return;
        }
        modelo = r.dados;
    }
    editando = id ? modelo.id : null;
    $("#titulo_modelo").text(editando ? `Modelo de notificação ${editando}` : "Novo modelo de notificação");
    $("#descricao").val(modelo.descricao).removeClass("is-invalid");
    editor.preencher(modelo);
    aberto = JSON.stringify(naTela());
    $("#historico_modelo").toggleClass("d-none", !editando);
    if (editando) recomecarHistorico("configuracao_notificacao_tarefa", editando);
    $("#modal_modelo").modal("show");
}

async function salvar() {
    const dados = naTela();
    if (!dados.descricao) {
        $("#descricao").addClass("is-invalid").trigger("focus");
        toastr["warning"]("Informe a descrição.");
        return;
    }
    const r = await api_requisicao(editando ? "PUT" : "POST", editando ? `${API}/${editando}` : API, dados);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível gravar o modelo");
        return;
    }
    aberto = JSON.stringify(naTela());
    $("#modal_modelo").modal("hide");
    toastr["success"](r.dados.message, "Sucesso");
    listar();
}

async function excluir(id, descricao) {
    const r = await Swal.fire({
        icon: "warning", title: "Excluir o modelo?", text: `${id} - ${descricao}`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!r.isConfirmed) return;
    const exclusao = await api_requisicao("DELETE", `${API}/${id}`);
    if (!exclusao.ok) {
        avisarErroApi(exclusao, "Não foi possível excluir o modelo");
        return;
    }
    toastr["success"](exclusao.dados.message, "Sucesso");
    listar();
}

/** Fechar com alterações não salvas pede confirmação. */
async function conferirFechamento(e) {
    if (e.target.id !== "modal_modelo" || !alterado()) return;
    e.preventDefault();
    const r = await Swal.fire({ icon: "question", title: "Descartar as alterações?", showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Continuar editando", confirmButtonColor: "#1e1d3f" });
    if (!r.isConfirmed) return;
    aberto = JSON.stringify(naTela());
    $("#modal_modelo").modal("hide");
}

$(async function () {
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(listar, 350); });
    $("#btnLimparFiltros").on("click", () => { $("#filtro_texto").val("").trigger("focus"); listar(); });
    $("#btnNovo").on("click", () => abrir());
    $("#tabela_modelos").on("click", "[data-acao]", function () {
        const $linha = $(this).closest("tr");
        if (this.dataset.acao === "alterar") abrir($linha.data("id"));
        else excluir($linha.data("id"), $linha.find("td").eq(1).text());
    });
    $("#descricao").on("input", function () { $(this).removeClass("is-invalid"); });
    $("#btn_salvar").on("click", salvar);
    $("#modal_modelo").on("hide.bs.modal", conferirFechamento);
    if (!(await editor.abrir())) return;
    await listar();
    const daUrl = new URLSearchParams(location.search).get("abrir"); // vindo do Log de usuário
    if (/^\d+$/.test(daUrl || "")) abrir(Number(daUrl));
});
