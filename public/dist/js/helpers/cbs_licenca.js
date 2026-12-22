import { api_requisicao } from "./api/requisicao.js";

/*
 * Aviso de contrato da Apuração assistida da CBS (decisão A3 da fase 3). As telas da CBS (Créditos, Débitos,
 * Pagamentos, Painel e Credencial) chamam avisarContratoCbs() ao abrir: GET /painel_cbs/licenca devolve
 * { contratada, raizes: [{ raiz, contratada }] }.
 * - Nenhuma raiz contratada: card no topo da tela com o que o recurso faz e o botão "Falar com a MaestriaTech".
 * - Raízes mistas: aviso menor com os CNPJs (raiz 00.000.000) sem contrato.
 * Os botões de busca continuam visíveis e habilitados (a falta de contrato nunca oculta nada): o clique mostra o 403
 * da API ({ message, licenca: false }) por avisarErroApi(). Sem resposta da API (versão antiga, falha), não mostra nada.
 */

/** Mesmo destino do "Suporte" da tela de login (app/Views/auth/login.php): WhatsApp da MaestriaTech. */
const WHATSAPP_XKEY = "https://api.whatsapp.com/send?phone=5543996696667";

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const raizFormatada = (r) => {
    const d = String(r || "").replace(/\D/g, "").slice(0, 8).padStart(8, "0");
    return d.replace(/^(\d{2})(\d{3})(\d{3})$/, "$1.$2.$3");
};
const listar = (itens) => (itens.length > 1 ? `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}` : itens[0] || "");

/** Link do WhatsApp com a mensagem já escrita (só as raízes de CNPJ, nada pessoal). */
function linkContato(raizes) {
    const texto = `Olá! Quero contratar a Apuração assistida da CBS no Maestria ERP${raizes.length ? ` (CNPJ ${listar(raizes)})` : ""}.`;
    return `${WHATSAPP_XKEY}&text=${encodeURIComponent(texto)}`;
}

/**
 * Consulta a licença e mostra o aviso dentro de `container` (elemento ou seletor), no topo.
 * Padrão: o .container-fluid da .tela. Devolve a resposta da API (ou null).
 */
export async function avisarContratoCbs(container = ".content.tela > .container-fluid") {
    const alvo = typeof container === "string" ? document.querySelector(container) : container;
    if (!alvo) return null;
    const r = await api_requisicao("GET", "/painel_cbs/licenca", null, { silencioso: true });
    // A API devolve { data: { contratada, raizes, mensagem } }
    const licenca = r.ok && r.dados ? (r.dados.data || r.dados) : null;
    if (!licenca || typeof licenca.contratada !== "boolean") return null;
    const semContrato = (Array.isArray(licenca.raizes) ? licenca.raizes : [])
        .filter((x) => x && x.contratada === false)
        .map((x) => raizFormatada(x.raiz));

    let caixa = alvo.querySelector(":scope > .cbs-contrato");
    let html = "";
    if (licenca.contratada === false) {
        html = `<div class="alert alert-warning mb-3" role="status">
            <h2 class="alert-heading h6 font-weight-bold mb-1"><i class="fas fa-lock mr-1" aria-hidden="true"></i>Apuração assistida da CBS não contratada</h2>
            <p class="mb-2">A Apuração assistida busca na Receita os créditos, os débitos e os pagamentos da CBS e confere com as notas do Maestria ERP, avisando as divergências e os prazos. Até a contratação, as buscas na Receita ficam bloqueadas; os dados já importados continuam disponíveis para consulta.</p>
            <a class="btn btn-primary btn-sm text-decoration-none" href="${escapar(linkContato(semContrato))}" target="_blank" rel="noopener" title="Abre o WhatsApp da MaestriaTech em outra aba"><i class="fab fa-whatsapp mr-1" aria-hidden="true"></i>Falar com a MaestriaTech</a>
        </div>`;
    } else if (semContrato.length) {
        const plural = semContrato.length > 1;
        html = `<div class="alert alert-light border mb-2 small" role="status">
            <i class="fas fa-lock mr-1" aria-hidden="true"></i>Apuração assistida da CBS não contratada para ${plural ? "os CNPJs" : "o CNPJ"} ${escapar(listar(semContrato))}: as buscas na Receita ${plural ? "desses CNPJs" : "desse CNPJ"} ficam bloqueadas.
            <a href="${escapar(linkContato(semContrato))}" target="_blank" rel="noopener" class="text-primary font-weight-bold">Falar com a MaestriaTech</a>
        </div>`;
    }
    if (!html) { if (caixa) caixa.remove(); return licenca; }
    if (!caixa) {
        caixa = document.createElement("div");
        caixa.className = "cbs-contrato";
        alvo.prepend(caixa);
    }
    caixa.innerHTML = html;
    return licenca;
}
