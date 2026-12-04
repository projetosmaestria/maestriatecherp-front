import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, base } from "../../helpers/acoes_registro.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { desenharPermissoes, aplicarPredefinido, lerPermissoes, contarPermissoes } from "./utils/permissoes.js";
import { criarLista } from "./utils/listas.js";
import { criarFaturamento } from "./utils/faturamento.js";

/*
 * Parâmetros > Parâmetros da API: formulário (novo, editar e ver) com as abas do desktop reorganizadas — Acesso (token e
 * Basic Auth), Permissões (matriz recurso × método), Liberações, Pedidos e produtos, Fila de integração e Faturamento
 * de pedido de compra. Grava tudo de uma vez em /parametros_api (a API valida e regrava as listas numa transação).
 */

const $tela = $(".tela");
const MODO = $tela.data("modo");
const ID = Number($tela.data("id")) || 0;
const LEITURA = MODO === "view";
const LISTAS_LIBERACAO = ["empresas", "marcas", "fornecedores", "setores", "centros_custo"];
const LISTAS_FILA = ["setores_fila", "tabelas_preco"];
const PERMITIR = { empresas: "empresas", marcas: "marcas", fornecedores: "fornecedores", setores: "setores", centros_custo: "centros_custo" };

const opcoesSelect = (lista, atual) => lista.map((o) => `<option value="${o.codigo}" ${o.codigo === atual ? "selected" : ""}>${escapar(o.nome)}</option>`).join("");
const contador = (aba, n) => $(`[data-contador="${aba}"]`).text(n).toggleClass("d-none", !n);

function situacoes($alvo, prefixo, lista, marcadas) {
    $alvo.html(lista.map((s) => `<div class="custom-control custom-checkbox custom-control-inline mb-1" style="min-width:10rem">
        <input type="checkbox" class="custom-control-input" id="${prefixo}_${s.codigo}" value="${s.codigo}" ${marcadas.includes(s.codigo) ? "checked" : ""}>
        <label class="custom-control-label" for="${prefixo}_${s.codigo}">${escapar(s.nome)}</label></div>`).join(""));
}
const lerSituacoes = ($alvo) => $alvo.find("input:checked").map((_, el) => el.value).get();

function mostrarErros(r) {
    const erros = (r.dados && r.dados.erros) || [];
    if (!erros.length) { $("#erros_formulario").addClass("d-none"); return avisarErroApi(r, "Não foi possível salvar"); }
    $("#erros_formulario").html(`<b>Corrija antes de salvar:</b><ul class="mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>`).removeClass("d-none");
    $("html, body").animate({ scrollTop: $("#erros_formulario").offset().top - 80 }, 200);
    return null;
}

async function copiarToken() {
    const token = $("#token").val();
    if (!token) return;
    try {
        await navigator.clipboard.writeText(token);
        toastr["success"]("Token copiado.");
    } catch (e) {
        $("#token").attr("type", "text").trigger("select");
        toastr["info"]("Selecione e copie o token (Ctrl+C).");
    }
}

async function gerarToken(confirmar) {
    if (confirmar) {
        const ok = await Swal.fire({
            icon: "warning", title: "Gerar um novo token?",
            text: "Depois de salvar, as integrações que usam o token atual deixam de acessar a API até receberem o novo.",
            showCancelButton: true, confirmButtonText: "Gerar novo", cancelButtonText: "Voltar",
        });
        if (!ok.isConfirmed) return;
    }
    const r = await api_requisicao("GET", "/parametros_api/token");
    if (!r.ok) return avisarErroApi(r, "Não foi possível gerar o token");
    $("#token").val(r.dados.token).attr("type", "text");
    $("#btn_mostrar_token i").attr("class", "fas fa-eye-slash");
    if (confirmar) toastr["info"]("Novo token gerado. Salve para valer.");
}

$(async function () {
    const [ro, rp] = await Promise.all([
        api_requisicao("GET", "/parametros_api/opcoes"),
        ID ? api_requisicao("GET", `/parametros_api/${ID}`) : Promise.resolve({ ok: true, dados: null }),
    ]);
    if (!ro.ok) return avisarErroApi(ro, "Não foi possível abrir a tela");
    if (!rp.ok) {
        await avisarErroApi(rp, "Não foi possível carregar o parâmetro");
        location.href = `${base()}/param/api_parameters`;
        return;
    }
    const op = ro.dados;
    const p = rp.dados || {
        descricao: "", token: "", usuario: "", tem_senha: false, ativo: "S", fila_ativa: "N", pedido_fila: "TODOS", produto_fila: "DESTACADO",
        atualizar_cliente: "S", identificacao: "CODIGO", situacoes_compra: ["AI"], situacoes_venda: ["AI"], permissoes: {},
        permitir: { empresas: "S", sem_empresas: "S", marcas: "S", fornecedores: "S", setores: "S", centros_custo: "S" }, itens: {}, faturamento: [],
    };

    // Acesso
    $("#descricao").val(p.descricao);
    $("#ativo").prop("checked", p.ativo === "S");
    $("#token").val(p.token);
    $("#usuario").val(p.usuario);
    $("#grupo_limpar_senha").toggleClass("d-none", !p.tem_senha);
    $("#ajuda_senha").text(p.tem_senha ? "Há uma senha gravada (não é exibida). Deixe em branco para manter." : "Nenhuma senha gravada.");
    $("#aviso_fila").toggleClass("d-none", !p.fila_integracao);
    if (!ID) await gerarToken(false);

    // Permissões
    desenharPermissoes($("#matriz_permissoes"), op, p.permissoes);
    const contarPerm = () => contador("permissoes", contarPermissoes($("#matriz_permissoes")));
    $("#matriz_permissoes").on("change", ".perm", contarPerm);
    contarPerm();
    $("[data-predefinido]").on("click", function () { aplicarPredefinido($("#matriz_permissoes"), $(this).data("predefinido")); });

    // Liberações e fila
    const listas = {};
    for (const nome of [...LISTAS_LIBERACAO, ...LISTAS_FILA]) {
        listas[nome] = criarLista($(LISTAS_FILA.includes(nome) ? "#listas_fila" : "#listas_liberacao"), nome, op.listas[nome], {
            itens: (p.itens || {})[nome] || [], permitirTodos: PERMITIR[nome] ? p.permitir[PERMITIR[nome]] : "S", semEmpresas: p.permitir.sem_empresas,
        });
    }
    const contarListas = () => contador("liberacoes", LISTAS_LIBERACAO.filter((n) => listas[n].todos() === "N").length);
    $("#listas_liberacao").on("lista:mudou", contarListas);
    contarListas();

    // Pedidos e produtos
    situacoes($("#situacoes_venda"), "sv", op.situacoes, p.situacoes_venda);
    situacoes($("#situacoes_compra"), "sc", op.situacoes, p.situacoes_compra);
    $("#identificacao").html(opcoesSelect(op.identificacoes, p.identificacao));
    $("#atualizar_cliente").prop("checked", p.atualizar_cliente === "S");

    // Fila
    $("#fila_ativa").prop("checked", p.fila_ativa === "S");
    $("#produto_fila").html(opcoesSelect(op.produto_fila, p.produto_fila));
    $("#pedido_fila").html(opcoesSelect(op.pedido_fila, p.pedido_fila));

    // Faturamento
    const faturamento = criarFaturamento($("#tabela_faturamento"), {
        empresas: op.empresas, linhas: p.faturamento, editavel: !LEITURA, aoMudar: (n) => contador("faturamento", n),
    });
    $("#btn_novo_faturamento").on("click", () => faturamento.adicionar());

    // Token
    $("#btn_mostrar_token").on("click", function () {
        const mostrar = $("#token").attr("type") === "password";
        $("#token").attr("type", mostrar ? "text" : "password");
        $(this).find("i").attr("class", mostrar ? "fas fa-eye-slash" : "fas fa-eye");
    });
    $("#btn_copiar_token").on("click", copiarToken);
    $("#btn_gerar_token").on("click", () => gerarToken(true));

    if (LEITURA) {
        $("#form-parametro-api").find("input, select, textarea").not("#token").prop("disabled", true);
        $(".acao-edicao").addClass("d-none");
        $(".acao-edicao-link").prop("disabled", true).addClass("text-muted");
        $("#senha").closest(".form-group").addClass("d-none");
    }
    if (ID) iniciarHistorico({ tabela: "parametro_api_sax", registroId: ID });

    $("#btn_salvar").on("click", async function () {
        $("#erros_formulario").addClass("d-none");
        const descricao = $("#descricao").val().trim();
        $("#descricao").toggleClass("is-invalid", !descricao);
        if (!descricao) {
            $("#aba-acesso-tab").tab("show");
            toastr["warning"]("Informe a descrição.");
            return;
        }
        const dados = {
            descricao, ativo: $("#ativo").prop("checked") ? "S" : "N", token: $("#token").val(),
            usuario: $("#usuario").val().trim(), senha: $("#senha").val(), limpar_senha: $("#limpar_senha").prop("checked") ? "S" : "N",
            fila_ativa: $("#fila_ativa").prop("checked") ? "S" : "N", pedido_fila: $("#pedido_fila").val(), produto_fila: $("#produto_fila").val(),
            atualizar_cliente: $("#atualizar_cliente").prop("checked") ? "S" : "N", identificacao: $("#identificacao").val(),
            situacoes_compra: lerSituacoes($("#situacoes_compra")), situacoes_venda: lerSituacoes($("#situacoes_venda")),
            permissoes: lerPermissoes($("#matriz_permissoes")),
            permitir: {
                empresas: listas.empresas.todos(), sem_empresas: listas.empresas.semEmpresas(), marcas: listas.marcas.todos(),
                fornecedores: listas.fornecedores.todos(), setores: listas.setores.todos(), centros_custo: listas.centros_custo.todos(),
            },
            listas: Object.fromEntries(Object.entries(listas).map(([n, l]) => [n, l.codigos()])),
            faturamento: faturamento.ler(),
        };
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao(ID ? "PUT" : "POST", ID ? `/parametros_api/${ID}` : "/parametros_api/", dados);
        $b.prop("disabled", false);
        if (!r.ok) return mostrarErros(r);
        toastr["success"](escapar(r.dados.message), "Sucesso");
        setTimeout(() => { location.href = `${base()}/param/api_parameters/view/${r.dados.id}`; }, 600);
    });
});
