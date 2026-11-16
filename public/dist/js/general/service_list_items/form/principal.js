import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";

/*
 * Item da lista de serviços (Novo, Alterar e Ver), como o Tcad_ItemListaServico do desktop: item da LC 116 (só na
 * inclusão), descrição, código do serviço no município e os códigos de tributação do município (cada um mantém o id
 * gravado: as regras de ISS e os documentos apontam para ele; código em uso não pode ser tirado).
 */

let alterado = false;
let registro = null;
let tela = null;
let tributacoes = []; // [{ id, codigo, descricao, usos }]
const $tela = () => $(".tela").first();
const leitura = () => $tela().data("modo") === "view";
const marcarAlterado = () => { alterado = true; };

/** Item da LC 116 em "NN.NN" (aceita "1.01", "0101"); '' quando inválido. Igual à conferência da API. */
function codigoServico(v) {
    const s = String(v || "").trim();
    let m = s.match(/^(\d{1,2})\.(\d{1,2})$/);
    if (!m && /^\d{3,4}$/.test(s)) m = [null, s.slice(0, s.length - 2), s.slice(-2)];
    if (!m || !Number(m[1])) return "";
    return `${String(Number(m[1])).padStart(2, "0")}.${String(Number(m[2])).padStart(2, "0")}`;
}

function desenharTributacoes() {
    if (!tributacoes.length) {
        $("#lista_tributacoes").html(`<tr><td colspan="4" class="text-muted small">Nenhum código de tributação.${leitura() ? "" : ' Use "Adicionar código" para incluir.'}</td></tr>`);
        return;
    }
    $("#lista_tributacoes").html(tributacoes.map((x, i) => {
        const usado = x.usos && x.usos.length;
        const uso = usado ? `<span class="small">${escapar(x.usos.join(", "))}</span>` : '<span class="text-muted small">Sem uso</span>';
        if (leitura()) return `<tr><td class="grid-numero">${escapar(x.codigo)}</td><td>${escapar(x.descricao)}</td><td>${uso}</td><td></td></tr>`;
        return `<tr data-indice="${i}">
            <td><input type="text" class="form-control form-control-sm trib-codigo" maxlength="${tela.tamanho_tributacao}" value="${escapar(x.codigo)}" aria-label="Código de tributação ${i + 1}"></td>
            <td><input type="text" class="form-control form-control-sm trib-descricao" maxlength="1000" value="${escapar(x.descricao)}" aria-label="Descrição do código ${i + 1}"></td>
            <td>${uso}</td>
            <td class="text-right">${usado ? '<span class="text-muted" title="Em uso: não pode ser tirado"><i class="fas fa-lock"></i></span>'
                : `<button type="button" class="btn btn-sm btn-link text-danger trib-remover" aria-label="Remover o código ${escapar(x.codigo || i + 1)}"><i class="fas fa-times"></i></button>`}</td>
        </tr>`;
    }).join(""));
}

function contarDescricao() {
    const n = $("#descricao").val().length;
    $("#contador_descricao").text(`${n.toLocaleString("pt-BR")} de ${tela.tamanho_descricao.toLocaleString("pt-BR")} caracteres`);
}

function preencher(d) {
    $("#codigo_servico").val(d.codigo_servico);
    $("#descricao").val(d.descricao);
    $("#codigo_servico_municipio").val(d.codigo_servico_municipio);
    tributacoes = d.tributacoes.map((x) => ({ ...x }));
    $("#titulo_codigo").text(d.codigo_servico);
    $("#texto_uso").html(d.usos.length ? `Usado em ${escapar(d.usos.join(", "))}. Item usado não pode ser excluído.` : '<span class="text-muted">Nenhum documento, regra ou cadastro usa este item.</span>');
}

function coletar() {
    return {
        codigo_servico: $("#codigo_servico").val().trim(), descricao: $("#descricao").val().trim(), codigo_servico_municipio: $("#codigo_servico_municipio").val().trim(),
        tributacoes: tributacoes.map((x) => ({ id: x.id || 0, codigo: String(x.codigo || "").trim(), descricao: String(x.descricao || "").trim() })),
    };
}

function validar(d, modo) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (modo === "create" && !codigoServico(d.codigo_servico)) p.push(["#codigo_servico", "Informe o item no formato da LC 116 (ex.: 01.01)."]);
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    const vistos = new Set();
    d.tributacoes.forEach((x, i) => {
        if (!x.codigo && !x.descricao) return;
        if (!x.codigo) p.push([`#lista_tributacoes tr[data-indice="${i}"] .trib-codigo`, `Código de tributação ${i + 1}: informe o código.`]);
        else if (vistos.has(x.codigo.toUpperCase())) p.push([`#lista_tributacoes tr[data-indice="${i}"] .trib-codigo`, `O código de tributação ${x.codigo} está repetido.`]);
        vistos.add(x.codigo.toUpperCase());
    });
    if (!p.length) return true;
    p.forEach(([c]) => $(c).first().addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise o item", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => {
        const el = $(p[0][0]).first();
        if (el.length) { el[0].scrollIntoView({ behavior: "smooth", block: "center" }); el.trigger("focus"); }
    });
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d, modo)) return;
    if (modo === "create") d.codigo_servico = codigoServico(d.codigo_servico);
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/item_lista_servico/${$tela().data("id")}`, d) : await api_requisicao("POST", "/item_lista_servico/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 409 && r.dados && r.dados.conflito) {
            const ok = await Swal.fire({
                icon: "warning", title: "Item já cadastrado", text: r.mensagem || (r.dados && r.dados.message),
                showCancelButton: true, confirmButtonText: "Ver o item", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/service_list_items/view/${r.dados.conflito}`, "_blank");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar o item");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/service_list_items/view/${r.dados.codigo}`), 700);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/item_lista_servico/filtros").catch(() => null);
        if (!meta || !meta.tela) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir o item", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/service_list_items`;
            return;
        }
        tela = meta.tela;
        // Banco antigo: sem código no município ou sem a tabela de tributação
        if (!tela.municipio) $("#grupo_municipio").addClass("d-none");
        if (!tela.tributacao) $("#card_tributacoes").addClass("d-none");
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/item_lista_servico/${$tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Item da lista de serviços não encontrado." }, "Item não disponível");
                location.href = `${base()}/general/service_list_items`;
                return;
            }
            registro = r.dados;
            preencher(registro);
            iniciarHistorico({ tabela: "lista_servicos", registroId: registro.historico_id });
        }
        desenharTributacoes();
        contarDescricao();

        if (modo === "view") {
            $("#menu_item").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/general/service_list_items`; } });
            return;
        }
        $("#codigo_servico").on("blur", function () { const v = codigoServico($(this).val()); if (v) $(this).val(v); });
        $("#descricao").on("input", contarDescricao);
        $("#btn_adicionar_tributacao").on("click", () => {
            tributacoes.push({ id: 0, codigo: "", descricao: "", usos: [] });
            desenharTributacoes();
            marcarAlterado();
            $("#lista_tributacoes tr").last().find(".trib-codigo").trigger("focus");
        });
        $("#lista_tributacoes")
            .on("input", ".trib-codigo, .trib-descricao", function () {
                const x = tributacoes[Number($(this).closest("tr").data("indice"))];
                if (x) x[$(this).hasClass("trib-codigo") ? "codigo" : "descricao"] = $(this).val();
                $(this).removeClass("is-invalid");
            })
            .on("click", ".trib-remover", function () {
                tributacoes.splice(Number($(this).closest("tr").data("indice")), 1);
                desenharTributacoes();
                marcarAlterado();
            });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        $(modo === "create" ? "#codigo_servico" : "#descricao").trigger("focus");
    });
}
