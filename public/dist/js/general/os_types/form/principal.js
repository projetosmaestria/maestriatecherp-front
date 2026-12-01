import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { selosExigencias } from "../utils/listagem.js";
import { htmlUso, corStatus } from "../utils/detalhe.js";

/*
 * Tipo de OS (Novo, Alterar e Ver), como o TCad_TipoOS do desktop: descrição, exigir laudo, exigir status e a lista de
 * status (na ordem, com a marca de obrigatório). Os status entram no fim; quem continua mantém a ordem (a API cuida).
 */

let alterado = false;
let registro = null;
let leitura = false;
let lista = [];
const tela = () => $(".tela").first();
const url = (caminho) => `${base()}/general/os_types/${caminho}`;
const marcar = () => { alterado = true; };

function desenharLista() {
    $("#qtd_status").text(lista.length ? `· ${lista.length}` : "");
    $("#lista_status").html(lista.length ? lista.map((s, i) => `
        <tr>
            <td class="grid-numero">${String(i + 1).padStart(3, "0")}</td>
            <td>${corStatus(s)}${escapar(s.descricao)}${s.ativo === false ? ' <span class="badge badge-warning">Inativo</span>' : ""}</td>
            <td class="text-center">
                <div class="custom-control custom-checkbox d-inline-block">
                    <input type="checkbox" class="custom-control-input st-obrigatorio" id="st_obr_${s.status}" data-indice="${i}" ${s.obrigatorio === "S" ? "checked" : ""} ${leitura ? "disabled" : ""}>
                    <label class="custom-control-label" for="st_obr_${s.status}"><span class="sr-only">Obrigatório</span></label>
                </div>
            </td>
            <td class="text-right">${leitura ? "" : `<button type="button" class="btn btn-sm btn-link text-danger st-remover" data-indice="${i}" aria-label="Remover ${escapar(s.descricao)}"><i class="fas fa-times"></i></button>`}</td>
        </tr>`).join("")
        : `<tr><td colspan="4" class="text-muted small">Nenhum status na lista.${leitura ? "" : ' Use "Adicionar status".'}</td></tr>`);
    $("#obrigatorio_todos").prop("checked", lista.length > 0 && lista.every((s) => s.obrigatorio === "S"));
}

const mostrarCartao = () => $("#cartao_status").toggle($("#exigir_status").is(":checked"));

function adicionarStatus() {
    abrirBusca({
        titulo: "Adicionar status", endpoint: "/tipo_os_cadastro/status", placeholder: "Descrição ou código",
        filtros: [{ nome: "todos", rotulo: "Situação", padrao: "", opcoes: [{ valor: "", texto: "Ativos" }, { valor: "1", texto: "Todos" }] }],
        item: (s) => ({ codigo: s.codigo, titulo: s.descricao, selo: lista.some((x) => x.status === s.codigo) ? { texto: "Já na lista", cor: "secondary" } : (s.ativo ? null : { texto: "Inativo", cor: "warning" }) }),
        aoSelecionar: (s) => {
            if (lista.some((x) => x.status === s.codigo)) { toastr["info"](`${s.descricao} já está na lista.`); return; }
            lista.push({ status: s.codigo, descricao: s.descricao, cor: s.cor, ativo: s.ativo, obrigatorio: "N" });
            desenharLista();
            marcar();
        },
    });
}

function preencher(d) {
    $("#descricao").val(d.descricao);
    $("#exigir_laudo").prop("checked", d.exigir_laudo === "S");
    $("#exigir_status").prop("checked", d.exigir_status === "S");
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_tipo").html(selosExigencias(d));
    $("#uso_tipo").html(htmlUso(d));
    lista = d.status.map((s) => ({ ...s }));
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    if (d.exigir_status === "S" && !d.status.length) p.push(["#btn_adicionar_status", 'Com "Exigir status" ligado, inclua ao menos um status na lista.']);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    const d = {
        descricao: String($("#descricao").val() || "").trim().toUpperCase(), exigir_laudo: $("#exigir_laudo").is(":checked") ? "S" : "N",
        exigir_status: $("#exigir_status").is(":checked") ? "S" : "N", status: lista.map((s) => ({ status: s.status, obrigatorio: s.obrigatorio })),
    };
    if (!validar(d)) return;
    if (modo === "edit" && registro.exigir_status === "S" && d.exigir_status === "N" && registro.status.length) {
        const ok = await Swal.fire({ icon: "question", title: "Desligar exigir status", text: "A lista de status deste tipo será apagada. As OS já abertas mantêm os status que receberam. Continuar?", showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
        if (!ok.isConfirmed) return;
    }
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/tipo_os_cadastro/${tela().data("id")}`, d) : await api_requisicao("POST", "/tipo_os_cadastro/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 409) $("#descricao").addClass("is-invalid");
        return avisarErroApi(r, "Não foi possível gravar o tipo de OS");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = url(`view/${r.dados.codigo}`)), 700);
}

export function iniciarFormulario(modo) {
    leitura = modo === "view";
    $(async function () {
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/tipo_os_cadastro/${tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Tipo de OS não encontrado." }, "Tipo de OS não disponível");
                location.href = url("");
                return;
            }
            registro = r.dados;
            preencher(registro);
            iniciarHistorico({ tabela: "tipos_os", registroId: registro.historico_id });
        }
        desenharLista();
        mostrarCartao();
        if (leitura) {
            $("#menu_tipo").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = url(""); } });
            return;
        }
        $("#exigir_status").on("change", mostrarCartao);
        $("#btn_adicionar_status").on("click", adicionarStatus);
        $("#lista_status")
            .on("change", ".st-obrigatorio", function () { lista[Number($(this).data("indice"))].obrigatorio = $(this).is(":checked") ? "S" : "N"; desenharLista(); marcar(); })
            .on("click", ".st-remover", function () { lista.splice(Number($(this).data("indice")), 1); desenharLista(); marcar(); });
        $("#obrigatorio_todos").on("change", function () { lista.forEach((s) => { s.obrigatorio = $(this).is(":checked") ? "S" : "N"; }); desenharLista(); marcar(); });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#descricao").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); salvar(modo); } });
        $("#form-cadastro").on("input change", "input", marcar);
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = false;
        $("#descricao").trigger("focus");
    });
}
