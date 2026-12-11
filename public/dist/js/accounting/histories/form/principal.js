import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { itensMenu, ligarAcoes, abrirLancamentos } from "../utils/acoes.js";
import { linkPermitido } from "../../../helpers/permissao.js";

/*
 * Cadastro de histórico contábil (criar, editar e visualizar), como u_cadastroHistoricoContabil.pas do desktop, com as
 * correções do commit f27c902b3 do desktop:
 *   - descrição obrigatória, gravada sem espaços nas pontas e sem repetir (nem com outras maiúsculas e minúsculas);
 *   - código relacional opcional, até 20 caracteres; repetido em outro histórico só gera aviso;
 *   - "Imprimir a descrição antes do complemento".
 * A visualização mostra onde o histórico é usado (lançamentos, lotes, contas movimento, parâmetros da integração
 * contábil e históricos por serviço da imobiliária). A API confere tudo de novo (422 com a lista dos problemas).
 */

let alterado = false;
let registro = null;

const urlBase = () => window.base_url || "";
const LISTAGEM = () => urlBase() + "/accounting/histories";
const dataBr = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join("/") : "");
const contagem = (n, vazio = "Nenhum") => ((Number(n) || 0) ? Number(n).toLocaleString("pt-BR") : vazio);

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function lerDados() {
    return {
        descricao: $("#descricao").val().replace(/\s+/g, " ").trim(),
        cod_relacional: $("#cod_relacional").val().trim(),
        imprimir_descricao: $("#imprimir_descricao").is(":checked") ? "S" : "N",
    };
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const d = lerDados();
    if (!d.descricao) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    if (d.cod_relacional.length > 20) pendentes.push({ campo: "#cod_relacional", texto: "Código relacional com até 20 caracteres" });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = lerDados();
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/contabil_historico/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/contabil_historico/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o histórico");
        return;
    }

    alterado = false;
    const salvo = resultado.dados || {};
    const mensagem = modo === "edit" ? "Histórico atualizado." : `Histórico "${salvo.descricao}" cadastrado.`;
    // Código relacional repetido não impede a gravação, mas o usuário precisa saber antes de sair da tela
    if (salvo.aviso) {
        await Swal.fire({ icon: "info", title: mensagem, text: salvo.aviso });
        location.href = LISTAGEM();
        return;
    }
    toastr["success"](mensagem, "Sucesso");
    setTimeout(() => (location.href = LISTAGEM()), 600);
}

// Sem a permissão da tela de destino o link aparece e o clique mostra o aviso (data-aviso-<ação> na .tela)
const link = (href, acao, html, extra = "") => `<a ${linkPermitido(href, acao)} ${extra}>${html}</a>`;

function mostrarUso(uso) {
    const u = uso || {};
    const lancamentos = Number(u.lancamentos) || 0;
    // Atalho para os lançamentos (aviso de permissão quando falta a 164.01 da tela de lançamentos)
    $("#uso_lancamentos").html(lancamentos
        ? `${contagem(lancamentos)} ${link("#", "lancamentos", '<i class="fas fa-search-dollar mr-1"></i>Ver lançamentos', 'id="ver_lancamentos" class="ml-2 small"')}`
        : "Nenhum");
    $("#uso_lotes").text(contagem(u.lotes));
    $("#uso_imobiliaria").html(Number(u.imobiliaria)
        ? `${contagem(u.imobiliaria)} ${link(`${urlBase()}/realty/general_parameters`, "imobiliaria", "Parâmetros gerais da imobiliária", 'class="ml-2 small"')}`
        : "Nenhum");

    const contas = Array.isArray(u.contas_movimento) ? u.contas_movimento : [];
    if (contas.length) {
        const itens = contas.map((c) => `<li>${link(`${urlBase()}/financial/movement_accounts/view/${encodeURIComponent(c.codigo)}`, "contas", escapar(c.nome || `Conta ${c.numero}`))}
            <span class="text-muted small">(${escapar(c.uso)}${c.ativa ? "" : ", inativa"})</span></li>`).join("");
        const mais = (Number(u.total_contas) || 0) > contas.length ? `<li class="text-muted small">e mais ${Number(u.total_contas) - contas.length}</li>` : "";
        $("#uso_contas").html(`<ul class="mb-0 pl-3">${itens}${mais}</ul>`);
    } else {
        $("#uso_contas").text("Nenhuma");
    }

    const parametros = Array.isArray(u.parametros) ? u.parametros : [];
    $("#uso_parametros").html(parametros.length
        ? `<ul class="mb-0 pl-3">${parametros.map((p) => `<li>Empresa ${escapar(p.filial)}${p.empresa ? " - " + escapar(p.empresa) : ""}: ${escapar(p.campos.join(", "))}</li>`).join("")}</ul>
            <div class="ajuda">Configurados no SAX desktop (Contábil &gt; Parâmetros).</div>`
        : "Nenhum");

    const outras = Number(u.outras_empresas) || 0;
    $("#uso_aviso").text(outras
        ? `Também usado em ${contagem(outras)} registro(s) de empresas não liberadas para você. Histórico em uso não pode ser excluído.`
        : (u.em_uso
            ? "Histórico em uso não pode ser excluído. Lançamentos, lotes e parâmetros contam só as empresas liberadas para você."
            : "Este histórico não está em uso: pode ser excluído na listagem."));
}

function mostrar(r, modo) {
    registro = r;
    $("#descricao").val(r.descricao || "");
    $("#cod_relacional").val(r.cod_relacional || "");
    $("#imprimir_descricao").prop("checked", r.imprimir_descricao === "S");
    $("#titulo_codigo").text(`Código ${r.numero}`);
    const cadastro = dataBr(r.data_cadastro);
    const alteracao = dataBr(r.data_alteracao);
    $("#datas").html(`${cadastro || "—"}${alteracao ? `<div class="small text-muted">alterado em ${alteracao}</div>` : ""}`);
    if (r.aviso) $("#alerta_relacional").removeClass("d-none").text(r.aviso);
    mostrarUso(r.uso);

    if (modo === "view") $("#menu_mais_acoes").html(itensMenu(r));
}

async function carregar(modo) {
    const r = await api_get_id("/contabil_historico/", $("#id").val());
    if (!r || typeof r !== "object" || r.descricao === undefined) {
        Swal.fire({ icon: "error", title: "Histórico não encontrado", text: "Ele pode ter sido excluído." })
            .then(() => (location.href = LISTAGEM()));
        return false;
    }
    mostrar(r, modo);
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            iniciarHistorico({ tabela: "contabil_historico", registroId: $("#id").val() });
            if (!(await carregar(modo))) return;
            $("#uso_lancamentos").on("click", "#ver_lancamentos", function (e) {
                e.preventDefault();
                // Sem a 164.01 o aviso é mostrado pelo template (data-sem-permissao)
                if (registro && !this.hasAttribute("data-sem-permissao")) abrirLancamentos(registro);
            });
        }
        if (modo === "view") {
            ligarAcoes("#menu_mais_acoes", { registro: () => registro });
            return;
        }

        $("#descricao, #cod_relacional").on("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-historico").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $("#descricao").trigger("focus");
    });
}
