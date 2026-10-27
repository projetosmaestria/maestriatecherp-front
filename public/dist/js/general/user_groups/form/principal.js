import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_post } from "../../../helpers/api/post.js";
import { api_put } from "../../../helpers/api/put.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
// Mesma árvore de Colaboradores > Permissões (markup em app/Views/includes/arvore_permissoes.php)
import { render_permissoes, get_permissoes_selecionadas } from "../../collaborators/utils/permissions.js";

let alterado = false;

function urlBase() {
    return window.base_url || "";
}

function editaPermissoes() {
    return $("#form-grupo").data("edita-permissoes") === 1;
}

function atualizarResumoPermissoes() {
    const qtd = get_permissoes_selecionadas().length;
    $("#resumo_permissoes").text(qtd ? `· ${qtd.toLocaleString("pt-BR")} ${qtd === 1 ? "concedida" : "concedidas"}` : "· nenhuma concedida");
}

// Sem edição, as caixas do painel (recriadas a cada item escolhido na árvore) ficam desabilitadas
function bloquearPermissoes() {
    $("#arvore_permissoes").addClass("somente-leitura");
    const painel = document.getElementById("painel-detalhe");
    new MutationObserver(() => $("#painel-detalhe .chk_opcoes").prop("disabled", true)).observe(painel, { childList: true, subtree: true });
}

function preencher(g) {
    $("#descricao").val(g.descricao || "");
    $("#ativo").prop("checked", g.ativo === "S");
    const qtd = Number(g.qtd_colaboradores) || 0;
    $("#qtd_colaboradores").text(qtd ? `${qtd.toLocaleString("pt-BR")} ${qtd === 1 ? "colaborador" : "colaboradores"}` : "Nenhum colaborador");
}

function coletar() {
    const dados = {
        descricao: $("#descricao").val().trim().toUpperCase(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
    // Só envia as permissões quando o usuário pode alterá-las (407.06)
    if (editaPermissoes()) dados.permissoes = get_permissoes_selecionadas();
    return dados;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    if ($("#descricao").val().trim()) return true;

    $("#descricao").addClass("is-invalid");
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: '<ul class="text-left mb-0"><li>Descrição</li></ul>',
    }).then(() => $("#descricao").trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar();
    let resposta = null;

    try {
        resposta = modo === "edit"
            ? await api_put("/grupo_usuario/", $("#id").val(), JSON.stringify(dados))
            : await api_post("/grupo_usuario/", JSON.stringify(dados));
    } catch (e) {
        resposta = e && e.status === 422 ? e : null;
    }

    const restaurarBotao = () => $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (resposta === "HTTP error: 403") {
        restaurarBotao();
        Swal.fire({ icon: "error", title: "Sem permissão", text: `Seu usuário não tem a permissão ${modo === "edit" ? "Alterar (407.03)" : "Novo (407.02)"} ou "Permissões de Acesso" (407.06) em Grupos de Usuários.` });
        return;
    }

    // 422: descrição repetida ou permissão inválida (a mensagem vem da API no cadastro)
    if (resposta === "HTTP error: 422" || resposta instanceof Error) {
        restaurarBotao();
        Swal.fire({
            icon: "warning",
            title: "Não foi possível salvar",
            text: resposta instanceof Error ? resposta.message : "Já existe um grupo de usuários com esta descrição, ou há dados inválidos.",
        });
        return;
    }

    if (!resposta || typeof resposta !== "object") {
        restaurarBotao();
        Swal.fire({
            icon: "error",
            title: "Não foi possível salvar o grupo",
            text: "Os dados continuam na tela. Verifique a conexão e tente novamente.",
        });
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Grupo de usuários atualizado." : "Grupo de usuários cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/user_groups"), 600);
}

async function carregar() {
    const g = await api_get_id("/grupo_usuario/", $("#id").val());
    if (!g || typeof g !== "object" || !g.descricao) {
        Swal.fire({ icon: "error", title: "Grupo de usuários não encontrado" }).then(() => (location.href = urlBase() + "/general/user_groups"));
        return null;
    }
    preencher(g);
    return g;
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (!editaPermissoes()) bloquearPermissoes();
        $("#painel-detalhe").on("change", ".chk_opcoes", () => {
            alterado = true;
            atualizarResumoPermissoes();
        });

        if (modo !== "create") iniciarHistorico({ tabela: "grupo_usuario", registroId: $("#id").val() });

        if (modo !== "view") {
            $("#form-grupo, #ativo").on("input change", () => (alterado = true));
            $("#btn_salvar").on("click", () => salvar(modo));
            $("#form-grupo").on("keydown", "#descricao", (e) => {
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
            if (modo === "create") $("#descricao").trigger("focus");
        }

        const grupo = modo === "create" ? { permissoes: [] } : await carregar();
        if (!grupo) return;
        await render_permissoes(grupo.permissoes || []);
        atualizarResumoPermissoes();
    });
}
