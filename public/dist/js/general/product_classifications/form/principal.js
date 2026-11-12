import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloSituacao } from "../utils/listagem.js";

/*
 * Classificação de produto (Nova, Alterar e Ver), como o TfrmClassificacaoProdutos do desktop. Na nova, escolhe-se a
 * classificação pai e o código vem sugerido (o próximo livre do nível); ao alterar, só o nome e a situação mudam.
 * Ver mostra o caminho, as classificações logo abaixo, os produtos e o histórico.
 */

let alterado = false;
let registro = null;
const tela = () => $(".tela").first();
const url = (caminho) => `${base()}/general/product_classifications/${caminho}`;
const DIGITOS = [2, 2, 3, 3, 4, 4, 4, 4];
const codigoValido = (c) => { const p = String(c).split("."); return p.length <= DIGITOS.length && p.every((x, i) => /^\d+$/.test(x) && x.length === DIGITOS[i]); };

async function sugerir(pai) {
    const r = await api_requisicao("GET", `/classificacao_produto/sugerir?pai=${pai || 0}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível sugerir o código"); return; }
    $("#pai").val(r.dados.pai ? r.dados.pai.id : "");
    $("#pai_texto").val(r.dados.pai ? `${r.dados.pai.classificacao} - ${r.dados.pai.nome}` : "");
    $("#codigo").val(r.dados.codigo).data("prefixo", r.dados.pai ? `${r.dados.pai.classificacao}.` : "");
}

function buscarPai() {
    abrirBusca({
        titulo: "Classificação pai", endpoint: "/classificacao_produto/", placeholder: "Nome, código ou nº", ordem: { campo: "classificacao", ordem: "asc" },
        item: (c) => ({ codigo: c.id, titulo: `${c.classificacao} - ${c.nome}`, subtitulo: c.caminho.join(" › ") }),
        aoSelecionar: async (c) => { await sugerir(c.id); alterado = true; $("#nome").trigger("focus"); },
        aoLimpar: async () => { await sugerir(0); alterado = true; }, temValor: () => !!Number($("#pai").val()),
    });
}

function preencher(d) {
    $("#codigo").val(d.classificacao);
    $("#nome").val(d.nome);
    $("#ativo").val(d.ativo === "N" ? "N" : "S");
    $("#titulo_codigo").text(`${d.classificacao} · nº ${d.id}`);
    $("#selos_classificacao").html(`${seloSituacao(d.ativo)} <span class="badge badge-light border">${d.nivel}º nível</span>${d.fora_padrao ? ' <span class="badge badge-warning">Código fora do padrão</span>' : ""}`);
    $("#caminho").html(d.caminho.length
        ? d.caminho.map((a) => `<a href="${url(`view/${a.id}`)}"><span class="cc-codigo">${escapar(a.classificacao)}</span> ${escapar(a.nome)}</a>`).join('<i class="fas fa-angle-right text-muted"></i>')
            + `<i class="fas fa-angle-right text-muted"></i><b>${escapar(d.nome)}</b>`
        : '<span class="text-muted">1º nível (sem classificação pai)</span>');
    $("#qtd_filhas").text(`· ${d.uso.abaixo} no total`);
    $("#filhas").html(d.filhas.length
        ? `<ul class="list-unstyled mb-0">${d.filhas.map((f) => `<li><a href="${url(`view/${f.id}`)}"><code>${escapar(f.classificacao)}</code> ${escapar(f.nome)}</a>${f.ativo === "N" ? ' <span class="badge badge-warning">Inativa</span>' : ""}</li>`).join("")}</ul>`
        : '<p class="text-muted mb-0">Nenhuma: é o último nível.</p>');
    if (d.ativo !== "N" && d.nivel < DIGITOS.length) $("#btn_nova_abaixo").removeClass("d-none").attr("href", url(`create?pai=${d.id}`));
    $("#qtd_produtos").text(`· ${d.uso.produtos} nesta, ${d.uso.produtos_abaixo} nas de baixo`);
    $("#produtos").html(d.produtos.length
        ? `<ul class="list-unstyled mb-0 small">${d.produtos.map((p) => `<li class="pd-produto">${escapar(`${p.codigo} - ${p.descricao}`)}</li>`).join("")}</ul>${d.uso.produtos > d.produtos.length ? `<p class="small text-muted mb-0 mt-1">Mostrando ${d.produtos.length} de ${d.uso.produtos}.</p>` : ""}`
        : '<p class="text-muted mb-0">Nenhum produto nesta classificação.</p>');
}

function validar(modo, d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (modo === "create") {
        if (!d.codigo) p.push(["#codigo", "Informe o código da classificação."]);
        else if (!codigoValido(d.codigo)) p.push(["#codigo", "O código deve seguir o padrão 00.00.000.000.0000.0000.0000.0000."]);
        else if ($("#codigo").data("prefixo") && !d.codigo.startsWith($("#codigo").data("prefixo"))) p.push(["#codigo", `O código deve começar por ${$("#codigo").data("prefixo")} (o da classificação pai).`]);
    }
    if (!d.nome) p.push(["#nome", "Informe o nome."]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    const d = { codigo: String($("#codigo").val() || "").trim(), nome: String($("#nome").val() || "").trim().toUpperCase(), ativo: $("#ativo").val() || "S" };
    if (!validar(modo, d)) return;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/classificacao_produto/${tela().data("id")}`, d) : await api_requisicao("POST", "/classificacao_produto/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 409 && /nome/i.test(r.mensagem)) $("#nome").addClass("is-invalid");
        if (r.status === 409 && /código/i.test(r.mensagem)) $("#codigo").addClass("is-invalid");
        return avisarErroApi(r, "Não foi possível gravar a classificação");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = url(`view/${r.dados.id}`)), 700);
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo === "create") {
            await sugerir(Number(tela().data("pai")) || 0);
            $("#form-cadastro").on("click", "[data-busca=pai]", buscarPai);
        } else {
            const r = await api_requisicao("GET", `/classificacao_produto/${tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Classificação não encontrada." }, "Classificação não disponível");
                location.href = url("");
                return;
            }
            registro = r.dados;
            preencher(registro);
            iniciarHistorico({ tabela: "classificacao_produto", registroId: registro.historico_id });
        }
        if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));

        if (modo === "view") {
            $("#menu_classificacao").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => location.reload() });
            return;
        }
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => { if (e.key === "Enter") { e.preventDefault(); salvar(modo); } });
        $("#form-cadastro").on("input change", "input, select", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = false;
        $("#nome").trigger("focus");
    });
}

