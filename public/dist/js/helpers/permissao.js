/*
 * Permissões em botões montados no JS (grids). Regra das telas: sem a permissão o botão continua
 * visível e o clique mostra o aviso "Acesso Negado" (tratado em templates/admin_template.php).
 * A view grava o aviso no container da tela só quando falta a permissão, com
 * bloqueio_permissao('407.03', 'data-aviso-alterar') (app/Helpers/Permission_helper.php).
 */

function escaparAtributo(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Aviso da ação (ex.: "alterar" -> data-aviso-alterar da .tela); vazio quando o usuário tem a permissão. */
function avisoPermissao(acao) {
    return document.querySelector(".tela")?.getAttribute(`data-aviso-${acao}`) || "";
}

/** Atributos do link: o destino normal ou, sem a permissão, o aviso exibido no clique. */
function linkPermitido(href, acao) {
    const aviso = avisoPermissao(acao);
    return aviso ? `href="#" data-sem-permissao="${escaparAtributo(aviso)}"` : `href="${href}"`;
}

export { avisoPermissao, linkPermitido };
