import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { TIPOS, escapar, alertaConflito } from "../utils/evento.js";

/*
 * Cadastro de vencimento/desconto (criar, editar e visualizar), como o SAX desktop (FINANCEIRO/CadVencDesc.pas):
 * descrição, referência, tipo e os códigos do evento em cada sistema de folha ("Relacionar itens da planilha").
 * Textos em maiúsculas, como os campos do desktop. A API confere tudo de novo (422 com a lista), inclusive o código
 * que já está ligado a outro evento no mesmo sistema.
 */

let alterado = false;
let referencias = [];
let original = { tipo: null, holerites: 0 };
const sistemas = new Map();

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/financial/payroll_items");
const maiusculo = (seletor) => $(seletor).val().trim().replace(/\s+/g, " ").toUpperCase();
const chave = (r) => `${r.sistema}|${r.codigo}`;

function avisar(texto, foco) {
    Swal.fire({ icon: "warning", title: "Revise os campos", text: texto }).then(() => foco && $(foco).trigger("focus"));
}

function desenharReferencias(modo) {
    $("#qtd_referencias").text(referencias.length);
    if (!referencias.length) {
        $("#tabela_referencias tbody").html(`<tr><td colspan="4" class="text-muted">Nenhum código ligado. Sem códigos, este evento não é achado na importação da planilha de holerites.</td></tr>`);
        return;
    }
    $("#tabela_referencias tbody").html(referencias.map((r, i) => `
        <tr>
            <td><span class="badge badge-light border">${escapar(r.sistema_nome || sistemas.get(String(r.sistema)) || "Sistema " + r.sistema)}</span></td>
            <td class="text-nowrap"><span class="grid-numero">${escapar(r.codigo)}</span>${alertaConflito(r.outros)}</td>
            <td>${escapar(r.descricao)}</td>
            ${modo === "view" ? "" : `<td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-remover-ref" data-indice="${i}" title="Tirar o código ${escapar(r.codigo)}" aria-label="Tirar o código ${escapar(r.codigo)}"><i class="fas fa-times"></i></button></td>`}
        </tr>`).join(""));
}

/** Aviso ao trocar o tipo de um evento que já está em holerites. */
function mostrarAvisoTipo() {
    const tipo = $("#tipo").val();
    const mostrar = original.holerites > 0 && original.tipo && tipo !== original.tipo;
    $("#aviso_tipo").toggleClass("d-none", !mostrar).html(mostrar
        ? `<i class="fas fa-exclamation-triangle mr-1" aria-hidden="true"></i>${original.holerites.toLocaleString("pt-BR")} holerite(s) já usam este evento como <b>${TIPOS[original.tipo].toLowerCase()}</b>. Os valores já lançados não mudam; os próximos entram como <b>${TIPOS[tipo].toLowerCase()}</b>.`
        : "");
}

function mostrarUso(qtd) {
    const n = Number(qtd) || 0;
    $("#uso_evento").text(n
        ? `Usado em ${n.toLocaleString("pt-BR")} ${n === 1 ? "holerite" : "holerites"}. Um evento usado em holerites não pode ser excluído.`
        : "Ainda não foi usado em holerites.");
}

async function carregarSistemas() {
    const resposta = await api_get("/sistema_folha/", { limit: -1 });
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    lista.forEach((s) => sistemas.set(String(s.codigo), s.descricao));
    $("#ref_sistema").html(lista.length
        ? `<option value="">Escolha...</option>${lista.map((s) => `<option value="${escapar(s.codigo)}">${escapar(s.descricao)}</option>`).join("")}`
        : '<option value="">Nenhum sistema de folha cadastrado</option>');
}

/** Botão "Adicionar": os três campos são obrigatórios e o código não repete no mesmo sistema (como o desktop). */
function adicionarReferencia(modo) {
    const nova = { codigo: maiusculo("#ref_codigo"), descricao: maiusculo("#ref_descricao"), sistema: $("#ref_sistema").val(), outros: [] };
    if (!nova.codigo) return avisar("Informe o código do evento no sistema de folha.", "#ref_codigo");
    if (!nova.descricao) return avisar("Informe a descrição do evento no sistema de folha.", "#ref_descricao");
    if (!nova.sistema) return avisar("Escolha o sistema de folha.", "#ref_sistema");
    nova.sistema_nome = sistemas.get(String(nova.sistema)) || "";
    if (referencias.some((r) => chave(r) === chave(nova))) {
        return avisar(`O código ${nova.codigo} já está na lista para o sistema ${nova.sistema_nome}.`, "#ref_codigo");
    }
    referencias.push(nova);
    alterado = true;
    $("#ref_codigo, #ref_descricao").val("");
    desenharReferencias(modo);
    $("#ref_codigo").trigger("focus");
}

function validar() {
    $("#descricao").removeClass("is-invalid");
    if (!$("#descricao").val().trim()) {
        $("#descricao").addClass("is-invalid");
        avisar("Informe a descrição do vencimento/desconto.", "#descricao");
        return false;
    }
    if ($("#ref_codigo").val().trim() || $("#ref_descricao").val().trim()) {
        avisar("Há um código de sistema de folha digitado e não adicionado. Clique em Adicionar ou apague os campos.", "#btn_adicionar_ref");
        return false;
    }
    return true;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        descricao: maiusculo("#descricao"),
        referencia: maiusculo("#referencia"),
        tipo: $("#tipo").val(),
        referencias: referencias.map(({ codigo, descricao, sistema }) => ({ codigo, descricao, sistema })),
    };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/vencimento_desconto/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/vencimento_desconto/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o vencimento/desconto");
        return;
    }

    alterado = false;
    (resultado.dados.avisos || []).forEach((aviso) => toastr["warning"](aviso, "Atenção"));
    toastr["success"](modo === "edit" ? "Vencimento/desconto atualizado." : "Vencimento/desconto cadastrado.", "Sucesso");
    setTimeout(voltar, (resultado.dados.avisos || []).length ? 2500 : 600);
}

async function carregar(modo) {
    const e = await api_get_id("/vencimento_desconto/", $("#id").val());
    if (!e || typeof e !== "object" || e.descricao === undefined) {
        Swal.fire({ icon: "error", title: "Vencimento/desconto não encontrado" }).then(voltar);
        return;
    }
    original = { tipo: e.tipo, holerites: Number(e.holerites) || 0 };
    $("#descricao").val(e.descricao || "");
    $("#referencia").val(e.referencia || "");
    $("#tipo").val(e.tipo === "D" ? "D" : "V");
    referencias = (e.referencias || []).map((r) => ({ ...r, sistema: String(r.sistema) }));
    mostrarUso(original.holerites);
    desenharReferencias(modo);
}

export function iniciarFormulario(modo) {
    $(async function () {
        desenharReferencias(modo);
        if (modo !== "view") await carregarSistemas();
        if (modo !== "create") {
            await carregar(modo);
            iniciarHistorico({ tabela: "cad_venc_desc", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#tipo").on("change", mostrarAvisoTipo);
        $("#descricao").on("input", () => $("#descricao").removeClass("is-invalid"));
        $("#form-vencimento").on("input change", () => (alterado = true));
        $("#btn_adicionar_ref").on("click", () => adicionarReferencia(modo));
        $("#tabela_referencias").on("click", ".btn-remover-ref", function () {
            referencias.splice(Number($(this).data("indice")), 1);
            alterado = true;
            desenharReferencias(modo);
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        // Enter nos campos do código adiciona o código; nos demais, salva
        $("#form-vencimento").on("keydown", "input", function (e) {
            if (e.key !== "Enter") return;
            e.preventDefault();
            if ($(this).closest("#nova_referencia").length) adicionarReferencia(modo);
            else salvar(modo);
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#descricao").trigger("focus");
    });
}
