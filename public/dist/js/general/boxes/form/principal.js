import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_post } from "../../../helpers/api/post.js";
import { api_put } from "../../../helpers/api/put.js";
import { iniciarHistorico, dataHora } from "../../../helpers/historico.js";
import { carregarEmpresas, seloSituacao, SITUACOES } from "../utils/listagem.js";

let alterado = false;
let situacaoAtual = "L";

function urlBase() {
    return window.base_url || "";
}

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// "2026-10-27T17:54:03.000Z" ou "2026-10-27 14:54:03" -> data e hora locais
function dataHoraLocal(valor) {
    if (!valor) return "";
    const d = new Date(String(valor).includes("T") ? valor : String(valor).replace(" ", "T"));
    return isNaN(d) ? dataHora(valor) : d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function preencher(c) {
    $("#empresa_id").val(String(c.empresa_id));
    $("#codigo").val(c.codigo || "");
    $("#nome").val(c.nome || "");
    $("#ativo").prop("checked", c.ativo === "S");

    // Em uso / aguardando conferência: a situação vem da separação e não muda pelo cadastro
    situacaoAtual = c.situacao;
    if (!["L", "M"].includes(c.situacao)) {
        $("#situacao").append(new Option(SITUACOES[c.situacao] ? SITUACOES[c.situacao][0] : c.situacao, c.situacao)).prop("disabled", true);
        $("#ajuda_situacao").text("O caixa está em uso pela separação; a situação muda quando ele for liberado no aplicativo.");
    }
    $("#situacao").val(c.situacao);

    if (c.esta_ocupado || c.usuario_atual || c.pedido) {
        const usuario = c.usuario_atual ? c.usuario_atual.apelido || c.usuario_atual.nome : "—";
        const pedido = c.pedido ? `${c.pedido.id_interna || c.pedido.codigo}` : "—";
        $("#uso_fase").html(seloSituacao(c.situacao) + (c.fase ? ` <span class="grid-subtitulo d-inline">${escapar(c.fase)}</span>` : ""));
        $("#uso_usuario").text(usuario);
        $("#uso_pedido").text(pedido);
        $("#uso_desde").text(dataHoraLocal(c.data_vinculo) || "—");
        $("#card_uso_atual").removeClass("d-none");
    }
}

function coletar() {
    return {
        empresa_id: $("#empresa_id").val(),
        codigo: $("#codigo").val().trim(),
        nome: $("#nome").val().trim(),
        situacao: $("#situacao").val() || situacaoAtual,
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (!d.empresa_id) pendentes.push({ campo: "#empresa_id", texto: "Empresa" });
    if (!d.codigo) pendentes.push({ campo: "#codigo", texto: "Código / QR Code" });
    if (!d.nome) pendentes.push({ campo: "#nome", texto: "Nome" });

    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${p.texto}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

// Mensagem que a API devolve em { message } (422/409), lida pelo proxy em caso de erro
async function mensagemDaApi(metodo, url, corpo) {
    try {
        const r = await fetch(api_url + url, { method: metodo, headers, body: corpo });
        const json = await r.json().catch(() => ({}));
        return { ok: r.ok, status: r.status, json };
    } catch (e) {
        return { ok: false, status: 0, json: {} };
    }
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const restaurarBotao = () => $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    const corpo = JSON.stringify(coletar());

    const r = modo === "edit"
        ? await mensagemDaApi("PUT", `/caixa_carrinho/${$("#id").val()}`, corpo)
        : await mensagemDaApi("POST", "/caixa_carrinho", corpo);

    if (r.status === 403) {
        restaurarBotao();
        Swal.fire({ icon: "error", title: "Sem permissão", text: `Seu usuário não tem a permissão ${modo === "edit" ? "Alterar (1001.03)" : "Novo (1001.02)"} em Caixas / Carrinhos.` });
        return;
    }
    if (r.status === 422 || r.status === 409 || r.status === 404) {
        restaurarBotao();
        Swal.fire({ icon: "warning", title: "Não foi possível salvar", text: r.json.message || "Verifique os dados informados." });
        return;
    }
    if (!r.ok) {
        restaurarBotao();
        Swal.fire({ icon: "error", title: "Não foi possível salvar o caixa/carrinho", text: "Os dados continuam na tela. Verifique a conexão e tente novamente." });
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Caixa/carrinho atualizado." : "Caixa/carrinho cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/boxes"), 600);
}

// Histórico de uso (vínculos feitos pela separação no aplicativo), carregado ao abrir a seção
function iniciarHistoricoUso() {
    let carregado = false;
    $("#secao_uso").on("show.bs.collapse", async () => {
        if (carregado) return;
        carregado = true;
        const lista = await api_get(`/caixa_carrinho/${$("#id").val()}/historico`, {}).catch(() => null);
        if (!Array.isArray(lista)) {
            $("#uso_status").text("Não foi possível carregar o histórico de uso.");
            carregado = false;
            return;
        }
        if (!lista.length) {
            $("#uso_status").text("Este caixa ainda não foi usado na separação.");
            return;
        }
        $("#uso_status").addClass("d-none");
        $("#tabela_uso").removeClass("d-none").find("tbody").html(lista.map((h) => `
            <tr>
                <td><div class="grid-titulo">${escapar(h.usuario_apelido || h.usuario_nome)}</div></td>
                <td><div class="grid-numero">${escapar(h.pedido_id_interna || h.pedido_id || "—")}</div>${h.cliente_nome ? `<div class="grid-subtitulo">${escapar(h.cliente_nome)}</div>` : ""}</td>
                <td class="grid-numero text-nowrap">${escapar(dataHoraLocal(h.data_inicio))}</td>
                <td class="grid-numero text-nowrap">${escapar(dataHoraLocal(h.data_fim) || "—")}</td>
                <td><span class="badge badge-light border">${escapar(h.status)}</span></td>
            </tr>`).join(""));
    });
    if (location.hash === "#secao_uso") $("#secao_uso").collapse("show");
}

async function carregar() {
    const c = await api_get_id("/caixa_carrinho/", $("#id").val());
    if (!c || typeof c !== "object" || !c.codigo) {
        Swal.fire({ icon: "error", title: "Caixa/carrinho não encontrado" }).then(() => (location.href = urlBase() + "/general/boxes"));
        return;
    }
    preencher(c);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const empresas = await carregarEmpresas();
        $("#empresa_id").empty().append(new Option("Selecione", ""));
        empresas.forEach((e) => $("#empresa_id").append(new Option(e.nome, e.codigo)));
        if (modo === "create" && empresas.length === 1) $("#empresa_id").val(empresas[0].codigo);

        if (modo !== "create") {
            await carregar();
            iniciarHistorico({ tabela: "caixa_carrinho", registroId: $("#id").val() });
            // Sem Histórico de uso (1001.06) a seção aparece, mas o cabeçalho só mostra o aviso
            if ($("#secao_uso").length && !$('[aria-controls="secao_uso"]').is("[data-sem-permissao]")) iniciarHistoricoUso();
        }
        if (modo === "view") return;

        $("#form-caixa, #ativo").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-caixa").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#codigo").trigger("focus");
    });
}
