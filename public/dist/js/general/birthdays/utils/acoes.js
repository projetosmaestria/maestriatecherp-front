import { escapar, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Ações da linha em Clientes > Aniversariantes: prévia do cliente e o menu "Mais ações" com WhatsApp (wa.me, com a
 * mensagem de parabéns pronta para editar), ligar, e-mail, abrir o cliente e ver a prévia. Os contatos usam o
 * celular, o telefone e o e-mail da própria pessoa (cliente, contato ou sócio). Sem a permissão de consultar
 * clientes (001.01), "Abrir cliente" continua no menu e o clique mostra o aviso.
 */

const digitos = (t) => String(t || "").replace(/\D/g, "");

// Valores de preenchimento do desktop ("(  )     -    ", "(00)0000-0000") e nomes só com símbolos ficam vazios
function telefoneValido(t) {
    const d = digitos(t);
    return d.length >= 10 && /[1-9]/.test(d.slice(2)) ? String(t).trim() : "";
}

function textoValido(t) {
    return /[\p{L}\p{N}]/u.test(String(t || "")) ? String(t).trim() : "";
}

const clienteDe = (chave) => String(chave || "").split("-")[0];
const urlCliente = (r) => `${base()}/general/clients/view/${encodeURIComponent(r.cliente_codigo)}`;

/** Celular com 11 dígitos (DDD + 9 dígitos) para o WhatsApp; vazio se não houver. */
function celularWhatsapp(r) {
    return [r.celular, r.telefone, r.telefone2].map((t) => digitos(telefoneValido(t))).find((d) => d.length === 11) || "";
}

function mensagemParabens(r) {
    if (r.fundacao === "S") return `Olá! A equipe deseja parabéns pelo aniversário de fundação da ${textoValido(r.cliente_apelido) || r.nome}!`;
    const primeiro = String(r.nome || "").trim().split(/\s+/)[0] || "";
    return `Olá, ${primeiro}! Feliz aniversário! Desejamos muitas felicidades.`;
}

function item(icone, texto, atributos, ativo = true, dica = "") {
    const classeIcone = icone.startsWith("fab ") ? icone : `fas ${icone}`;
    return `<a class="dropdown-item${ativo ? "" : " disabled"}" ${ativo ? atributos : 'href="#" tabindex="-1" aria-disabled="true"'}${dica ? ` title="${escapar(dica)}"` : ""}>`
        + `<i class="${classeIcone} fa-fw mr-2 text-muted"></i>${texto}${!ativo && dica ? ` <small class="text-muted">(${escapar(dica)})</small>` : ""}</a>`;
}

/** Itens do menu "Mais ações" de um aniversariante. */
function itensMenu(r) {
    const zap = celularWhatsapp(r);
    const fone = digitos(telefoneValido(r.celular) || telefoneValido(r.telefone) || telefoneValido(r.telefone2));
    const email = textoValido(r.email) && /\S+@\S+/.test(r.email) ? r.email.split(/[;,\s]/).find((e) => e.includes("@")) : "";
    const avisoAbrir = avisoPermissao("abrir-cliente");
    return `
        <h6 class="dropdown-header">Parabenizar</h6>
        ${item("fab fa-whatsapp", "Conversar no WhatsApp", `href="https://wa.me/55${zap}?text=${encodeURIComponent(mensagemParabens(r))}" target="_blank" rel="noopener"`, !!zap, "sem celular")}
        ${item("fa-phone", "Ligar", `href="tel:+55${fone}"`, !!fone, "sem telefone")}
        ${item("fa-envelope", "Enviar e-mail", `href="mailto:${escapar(email)}?subject=${encodeURIComponent("Feliz aniversário!")}"`, !!email, "sem e-mail")}
        <div class="dropdown-divider"></div>
        <h6 class="dropdown-header">Cliente</h6>
        ${item("fa-external-link-alt", "Abrir cliente", avisoAbrir ? `href="#" data-sem-permissao="${escapar(avisoAbrir)}"` : `href="${urlCliente(r)}"`)}
        ${item("fa-eye", "Ver prévia do cliente", `href="#" data-previa-aniversariante="${escapar(r.id)}"`)}`;
}

/** Coluna de ações da linha: "Prévia" e o botão ▾ com o menu. */
function botaoAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border" data-previa-aniversariante="${escapar(r.id)}" title="Prévia do cliente"><i class="fas fa-eye"></i><span class="d-none d-xl-inline ml-1">Prévia</span></button>
            <button type="button" class="btn btn-sm btn-light border dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" data-boundary="window" aria-expanded="false" title="Mais ações">
                <span class="sr-only">Mais ações</span>
            </button>
            <div class="dropdown-menu dropdown-menu-right menu-acoes-registro">${itensMenu(r)}</div>
        </div>`;
}

/** Liga o "Ver prévia" (botão e item do menu); `abrirPrevia(chave)` abre o painel lateral. */
function ligarAcoesAniversariante({ abrirPrevia }) {
    $(document).on("click", "[data-previa-aniversariante]", function (e) {
        e.preventDefault();
        e.stopPropagation();
        $(this).closest(".dropdown-menu").removeClass("show");
        abrirPrevia(String($(this).data("previa-aniversariante")));
    });
    $(document).on("click", ".menu-acoes-registro .dropdown-item.disabled", (e) => e.preventDefault());
}

export { botaoAcoes, itensMenu, ligarAcoesAniversariante, telefoneValido, textoValido, clienteDe, urlCliente, mensagemParabens };
