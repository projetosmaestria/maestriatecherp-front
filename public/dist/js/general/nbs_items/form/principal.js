import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloNivel } from "../utils/listagem.js";

/*
 * Item da NBS (Novo, Alterar e Ver), como o Tcad_ItemListaServicoNBS do desktop: código NBS (só na inclusão) e
 * descrição. Na leitura mostra os níveis acima do código, quantos códigos estão abaixo dele e onde ele é usado.
 */

let alterado = false;
let registro = null;
let tela = null;
const $tela = () => $(".tela").first();

/** Código NBS no formato oficial a partir dos dígitos (igual à conferência da API); '' quando a quantidade não é de um nível. */
export function codigoNbs(v) {
    const s = String(v || "").trim();
    if (!/^[\d.]+$/.test(s)) return "";
    const d = s.replace(/\./g, "");
    if (!tela.niveis.some((n) => n.digitos === d.length)) return "";
    let r = d[0];
    if (d.length >= 3) r += `.${d.slice(1, 3)}`;
    if (d.length >= 5) r += d.slice(3, 5);
    if (d.length >= 6) r += `.${d.slice(5, 7)}`;
    if (d.length >= 8) r += `.${d.slice(7, 9)}`;
    return r;
}

/** Nível do código digitado, como a API devolve: { digitos, nome, item }. */
function nivelDo(codigo) {
    const d = String(codigo || "").replace(/\D/g, "");
    const n = tela.niveis.find((x) => x.digitos === d.length);
    return n ? { ...n, item: n.digitos === tela.digitos_item } : null;
}

function mostrarNivel(nivel) {
    if (!nivel) { $("#texto_nivel").html('<span class="text-muted">O nível aparece aqui conforme a quantidade de dígitos: 1, 3, 5, 6, 7, 8 ou 9.</span>'); return; }
    $("#texto_nivel").html(`${seloNivel(nivel)} ${nivel.item ? "Código completo: é o que as notas de serviço e as regras de IBS e CBS usam." : "Título da tabela: agrupa os códigos abaixo dele. As notas só usam o código completo (9 dígitos)."}`);
}

function contarDescricao() {
    const n = $("#descricao").val().length;
    $("#contador_descricao").text(`${n.toLocaleString("pt-BR")} de ${tela.tamanho_descricao.toLocaleString("pt-BR")} caracteres`);
}

function preencher(d) {
    $("#codigo_servico_nbs").val(d.codigo_servico_nbs);
    $("#descricao").val(d.descricao);
    $("#titulo_codigo").text(d.codigo_servico_nbs);
    mostrarNivel(d.nivel.digitos ? d.nivel : null);
    if (!d.nivel.digitos) $("#texto_nivel").html('<span class="text-warning">Código fora do formato da NBS (gravado assim no desktop).</span>');
    const caminho = d.caminho.map((x) => `<li><span class="codigo">${escapar(x.codigo)}</span> <a href="${base()}/general/nbs_items/view/${x.id}">${escapar(x.descricao)}</a></li>`).join("");
    const abaixo = d.abaixo ? `<p class="small text-muted mb-0 mt-2">${d.abaixo.toLocaleString("pt-BR")} código(s) abaixo deste. <a href="#" id="ver_abaixo">Ver na lista</a></p>` : "";
    $("#hierarquia").html(caminho || abaixo
        ? `${caminho ? `<ul class="caminho-nbs">${caminho}<li><span class="codigo">${escapar(d.codigo_servico_nbs)}</span> <b>${escapar(d.descricao)}</b></li></ul>` : ""}${abaixo}`
        : '<span class="text-muted">Nenhum título acima nem código abaixo deste cadastrado.</span>');
    $("#texto_uso").html(d.usos.length ? `Usado em ${escapar(d.usos.join(", "))}. Item usado não pode ser excluído.` : '<span class="text-muted">Nenhuma nota, orçamento, ordem, contrato ou regra usa este item.</span>');
    $("#ver_abaixo").on("click", (e) => {
        e.preventDefault();
        try { sessionStorage.setItem("itens_servico_nbs_filtros", JSON.stringify({ texto: String(d.codigo_servico_nbs).replace(/\D/g, "") })); } catch (erro) { /* sem armazenamento */ }
        location.href = `${base()}/general/nbs_items`;
    });
}

const coletar = () => ({ codigo_servico_nbs: $("#codigo_servico_nbs").val().trim(), descricao: $("#descricao").val().trim() });

function validar(d, modo) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (modo === "create" && !codigoNbs(d.codigo_servico_nbs)) p.push(["#codigo_servico_nbs", "Informe o código NBS com 1, 3, 5, 6, 7, 8 ou 9 dígitos (ex.: 1.0101.11.00)."]);
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    if (d.descricao.length > tela.tamanho_descricao) p.push(["#descricao", `A descrição vai até ${tela.tamanho_descricao.toLocaleString("pt-BR")} caracteres.`]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).first().addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise o item", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` })
        .then(() => $(p[0][0]).first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d, modo)) return;
    if (modo === "create") d.codigo_servico_nbs = codigoNbs(d.codigo_servico_nbs);
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/item_servico_nbs/${$tela().data("id")}`, d) : await api_requisicao("POST", "/item_servico_nbs/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 409 && r.dados && r.dados.conflito) {
            const ok = await Swal.fire({
                icon: "warning", title: "Código já cadastrado", text: r.mensagem || (r.dados && r.dados.message),
                showCancelButton: true, confirmButtonText: "Ver o item", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/nbs_items/view/${r.dados.conflito}`, "_blank");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar o item");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/nbs_items/view/${r.dados.codigo}`), 700);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/item_servico_nbs/filtros").catch(() => null);
        if (!meta || !meta.tela) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir o item", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/nbs_items`;
            return;
        }
        tela = meta.tela;
        $("#descricao").attr("maxlength", tela.tamanho_descricao);
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/item_servico_nbs/${$tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Item da NBS não encontrado." }, "Item não disponível");
                location.href = `${base()}/general/nbs_items`;
                return;
            }
            registro = r.dados;
            preencher(registro);
            iniciarHistorico({ tabela: "lista_servicos_nbs", registroId: registro.historico_id });
        } else {
            mostrarNivel(null);
        }
        contarDescricao();

        if (modo === "view") {
            $("#menu_item").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/general/nbs_items`; } });
            return;
        }
        $("#codigo_servico_nbs").on("input", function () { mostrarNivel(nivelDo($(this).val())); })
            .on("blur", function () { const v = codigoNbs($(this).val()); if (v) $(this).val(v); });
        $("#descricao").on("input", contarDescricao);
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, textarea", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        $(modo === "create" ? "#codigo_servico_nbs" : "#descricao").trigger("focus");
    });
}
