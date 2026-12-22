import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * Usuário MaestriaTech do colaborador (login pelo e-mail e senha da conta MaestriaTech) no cadastro: criar, editar e visualizar.
 * - Lista: usuários da MaestriaTech ligados ao CNPJ da empresa (inclusão: GET /colaborador/xkey_usuarios; editar/visualizar:
 *   GET /colaborador/:id/xkey_usuario, que traz também o vínculo atual). Select com busca (select2) por nome ou e-mail.
 * - Sincronizar: consulta a MaestriaTech de novo sem recarregar a tela e mantém o usuário escolhido.
 * - O usuário já vinculado a outro colaborador fica desabilitado; a API recusa de novo ao gravar (409, índice único).
 * - Inclusão: vai no POST /colaborador (xkey_usuario_id), obrigatório com "Acesso ao sistema". Edição: gravado depois do
 *   cadastro por PUT /colaborador/:id/xkey_usuario, só se mudou (o mesmo de Mais ações > Usuário MaestriaTech) e só
 *   por supervisor ou acesso restrito: para os demais o campo aparece travado.
 * Sem a coluna na base, sem o CNPJ no login ou sem permissão de consulta (003.02) o campo não aparece.
 */

const $campo = () => $("#xkey_usuario_id");
let modo = "create";
let disponivel = false; // lista carregada: só então o valor vale (falha na MaestriaTech não pode tirar o vínculo ao salvar)
let atual = 0; // vínculo gravado (edição)
let aoAlterarLista = () => {};

// Cadastro que já existe: só supervisor ou acesso restrito altera o vínculo (a API confere de novo)
const podeAlterar = () => modo === "create" || (modo === "edit" && Number($(".tela").data("supervisor")) === 1);

const id = () => encodeURIComponent($("#id").val());
const rotulo = (u) => `${u.nome || "(sem nome)"}${u.email ? ` <${u.email}>` : ""}`;

async function consultar() {
    const url = modo === "create" ? "/colaborador/xkey_usuarios" : `/colaborador/${id()}/xkey_usuario`;
    return api_requisicao("GET", url).catch(() => null);
}

function montar(d, escolhido) {
    const $s = $campo().empty().append(new Option("Sem vínculo", ""));
    const codigo = Number($("#id").val()) || 0;
    const usuarios = d.usuarios || [];
    if (d.vinculo && d.vinculo.fora_do_cnpj) {
        $s.append(new Option(`Usuário id ${d.vinculo.id} (não está mais ligado a esta empresa na MaestriaTech)`, d.vinculo.id));
    }
    usuarios.forEach((u) => {
        const outro = u.colaborador && Number(u.colaborador.codigo) !== codigo;
        const opcao = new Option(outro ? `${rotulo(u)} (já é do colaborador ${u.colaborador.apelido})` : rotulo(u), u.id);
        opcao.disabled = !!outro;
        $s.append(opcao);
    });
    // Mantém a escolha se ela continua válida (existe e não passou a ser de outro colaborador)
    const valido = escolhido && $s.find(`option[value="${escolhido}"]`).filter((_, o) => !o.disabled).length;
    $s.val(valido ? String(escolhido) : "").trigger("change.select2");
    $("#aviso_xkey_usuario").toggleClass("d-none", usuarios.length > 0)
        .text(usuarios.length ? "" : "Nenhum usuário da MaestriaTech está ligado a esta empresa.");
}

function iniciarBusca() {
    if (!$.fn.select2 || $campo().hasClass("select2-hidden-accessible")) return;
    $campo().select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", placeholder: "Digite o nome ou o e-mail" });
}

/** Carrega a lista (e o vínculo atual na edição): { ok, total } ou { ok: false, r, d } (resposta da API). */
async function carregar(escolhido) {
    const r = await consultar();
    const d = r && r.ok ? r.dados || {} : null;
    if (!d || !d.disponivel) return { ok: false, r, d };
    if (modo !== "create" && !disponivel) atual = d.vinculo ? Number(d.vinculo.id) || 0 : 0;
    montar(d, escolhido === undefined ? atual : escolhido);
    disponivel = true;
    return { ok: true, total: (d.usuarios || []).length };
}

async function sincronizar() {
    const $b = $("#btn_sincronizar_xkey").prop("disabled", true);
    $b.find("i").addClass("fa-spin");
    const res = await carregar(Number($campo().val()) || 0);
    $b.prop("disabled", false).find("i").removeClass("fa-spin");
    if (res.ok) {
        toastr["success"](`Lista da MaestriaTech atualizada: ${res.total} usuário(s).`);
        aoAlterarLista();
    } else if (res.r && !res.r.ok) {
        avisarErroApi(res.r, "Não foi possível consultar os usuários da MaestriaTech");
    } else {
        toastr["warning"]((res.d && res.d.message) || "O vínculo com a MaestriaTech não está disponível.");
    }
}

/** Mostra o campo quando a lista carrega. `aoAlterar` é chamado depois de carregar e de sincronizar. */
export async function iniciarUsuarioXkey(modoTela, aoAlterar) {
    modo = modoTela;
    if (aoAlterar) aoAlterarLista = aoAlterar;
    const res = await carregar();
    if (!res.ok) return false;
    $("#linha_xkey_usuario").removeClass("d-none");
    if (!podeAlterar()) {
        $campo().prop("disabled", true);
        $("#btn_sincronizar_xkey").addClass("d-none");
        if (modo === "edit") $("#ajuda_xkey_usuario").text("Somente um supervisor altera o usuário MaestriaTech de um colaborador já cadastrado.");
    } else {
        $("#btn_sincronizar_xkey").on("click", sincronizar);
    }
    iniciarBusca();
    aoAlterarLista();
    return true;
}

export const usuarioXkeyDisponivel = () => disponivel;
export const valorUsuarioXkey = () => Number($campo().val()) || 0;

/** Edição: grava o vínculo se mudou (PUT /colaborador/:id/xkey_usuario). Devolve false quando a API recusou. */
export async function salvarUsuarioXkey() {
    if (modo !== "edit" || !disponivel || !podeAlterar()) return true;
    const novo = valorUsuarioXkey();
    if (novo === atual) return true;
    const r = await api_requisicao("PUT", `/colaborador/${id()}/xkey_usuario`, { xkey_usuario_id: novo || null });
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível gravar o usuário MaestriaTech");
        return false;
    }
    atual = novo;
    return true;
}
