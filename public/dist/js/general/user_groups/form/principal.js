import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
// Mesma árvore de Colaboradores > Permissões (markup em app/Views/includes/arvore_permissoes.php)
import { render_permissoes, get_permissoes_selecionadas, atualizar_permissoes_iniciais } from "../../collaborators/utils/permissions.js";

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
    new MutationObserver(() => $("#painel-detalhe").find(".chk_opcoes, .chk_todas").prop("disabled", true)).observe(painel, { childList: true, subtree: true });
}

function preencher(g) {
    $("#descricao").val(g.descricao || "");
    $("#ativo").prop("checked", g.ativo === "S");
    const qtd = Number(g.qtd_colaboradores) || 0;
    $("#qtd_colaboradores").text(qtd ? `${qtd.toLocaleString("pt-BR")} ${qtd === 1 ? "colaborador" : "colaboradores"}` : "Nenhum colaborador");
    $("#qtd_colaboradores_barra").text(`(${qtd.toLocaleString("pt-BR")})`).data("qtd", qtd);
}

function coletar() {
    const dados = {
        descricao: $("#descricao").val().trim(),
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

// "Permissões de Acesso" (407.06): grava só as permissões do grupo e, se marcado (só supervisor), copia para os colaboradores
async function salvarPermissoes() {
    const atualizar = $("#atualizar_colaboradores").is(":checked");
    const qtd = Number($("#qtd_colaboradores_barra").data("qtd")) || 0;
    if (atualizar) {
        const confirma = await Swal.fire({
            icon: "warning",
            title: "Atualizar os colaboradores do grupo?",
            html: `As permissões de acesso ${qtd === 1 ? "do colaborador" : `dos ${qtd.toLocaleString("pt-BR")} colaboradores`} deste grupo serão trocadas pelas permissões do grupo: o que só o colaborador tinha será retirado.`,
            showCancelButton: true,
            confirmButtonText: "Gravar e atualizar",
            cancelButtonText: "Cancelar",
        });
        if (!confirma.isConfirmed) return;
    }

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = await api_requisicao("PUT", `/grupo_usuario/${$("#id").val()}/permissoes`, {
        permissoes: get_permissoes_selecionadas(),
        atualizar_colaboradores: atualizar,
    });
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar permissões');
        avisarErroApi(resultado, "Não foi possível gravar as permissões");
        return;
    }
    alterado = false;
    toastr["success"]((resultado.dados && resultado.dados.message) || "Permissões do grupo gravadas.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/user_groups"), 900);
}

async function salvar(modo) {
    if (modo === "permissions") return salvarPermissoes();
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar();
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/grupo_usuario/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/grupo_usuario/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o grupo");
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

// Duplicar: novo cadastro com a descrição "CÓPIA DE ..." e as permissões do grupo de origem (nada é gravado antes de Salvar)
async function carregarOrigem() {
    const g = await api_get_id("/grupo_usuario/", $("#origem").val());
    if (!g || typeof g !== "object" || !g.descricao) {
        toastr["warning"]("O grupo a duplicar não foi encontrado. Preencha o novo grupo normalmente.");
        return { permissoes: [] };
    }
    $("#descricao").val(`CÓPIA DE ${g.descricao}`.slice(0, 100));
    alterado = true;
    toastr["info"](`Dados e permissões copiados de "${g.descricao}". Ajuste a descrição e salve para criar o novo grupo.`);
    return { permissoes: g.permissoes || [] };
}

// O painel de funções é montado a partir das permissões marcadas: refaz o item aberto, ou volta à mensagem inicial
function atualizarPainel() {
    const $aberto = $("#modulos-content .perm-funcao-toggle.active");
    if ($aberto.length) {
        $aberto.trigger("click");
        return;
    }
    $("#modulos-content .perm-tree-toggle").removeClass("active");
    $("#painel-detalhe").html('<div class="perm-detalhe-vazio"><i class="fas fa-hand-pointer"></i><p class="mb-0">Escolha um item na árvore para ver as permissões</p></div>');
}

async function aplicarPermissoesDe(grupo) {
    if (String(grupo.codigo) === String($("#id").val())) {
        toastr["info"]("Escolha um grupo diferente do que está sendo editado.");
        return;
    }
    const origem = await api_get_id("/grupo_usuario/", grupo.codigo);
    const copiadas = origem && Array.isArray(origem.permissoes) ? origem.permissoes : null;
    if (!copiadas) {
        toastr["error"]("Não foi possível carregar as permissões do grupo escolhido.");
        return;
    }
    if (!copiadas.length) {
        toastr["info"](`O grupo "${grupo.descricao}" não tem permissões para copiar.`);
        return;
    }

    const atuais = get_permissoes_selecionadas();
    let novas = copiadas;
    if (atuais.length) {
        const escolha = await Swal.fire({
            icon: "question",
            title: "Copiar permissões",
            html: `O grupo <b>${$("<div>").text(grupo.descricao).html()}</b> tem ${copiadas.length} permissão(ões) e este grupo tem ${atuais.length}.<br>Como deseja copiar?`,
            showDenyButton: true,
            showCancelButton: true,
            confirmButtonText: "Substituir as atuais",
            denyButtonText: "Somar às atuais",
            cancelButtonText: "Cancelar",
        });
        if (escolha.isDismissed) return;
        if (escolha.isDenied) novas = [...new Set([...atuais, ...copiadas])];
    }

    atualizar_permissoes_iniciais(novas);
    atualizarPainel();
    atualizarResumoPermissoes();
    alterado = true;
    toastr["success"](`Permissões copiadas de "${grupo.descricao}". Salve para gravar.`);
}

function abrirCopiaDePermissoes() {
    abrirBusca({
        titulo: "Copiar permissões de outro grupo",
        endpoint: "/grupo_usuario/",
        placeholder: "Descrição ou código do grupo",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (g) => ({
            codigo: g.codigo,
            titulo: g.descricao,
            subtitulo: `${Number(g.qtd_permissoes) || 0} permissão(ões) · ${Number(g.qtd_colaboradores) || 0} colaborador(es)`,
            selo: g.ativo === "S" ? null : { texto: "Inativo", cor: "secondary" },
        }),
        aoSelecionar: (g) => aplicarPermissoesDe(g),
    });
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
                if (modo === "permissions") return;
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
            $("#btn_copiar_permissoes").on("click", abrirCopiaDePermissoes);
        }

        let grupo;
        if (modo !== "create") grupo = await carregar();
        else grupo = $("#origem").length ? await carregarOrigem() : { permissoes: [] };
        if (!grupo) return;
        // "Copiar de outro grupo" começa desabilitado na view e só é liberado depois que a árvore carrega
        await render_permissoes(grupo.permissoes || []);
        $("#btn_copiar_permissoes").prop("disabled", false);
        atualizarResumoPermissoes();
    });
}
