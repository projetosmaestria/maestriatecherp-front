/*
 * Sino de notificações da barra superior (templates/admin_template.php), com os dados de GET notificacoes
 * (App\Controllers\Notificacoes -> API GET /notificacao). Atualiza a cada minuto com a aba visível — a cada
 * 10 s enquanto houver relatório sendo gerado — e avisa (toastr) quando um relatório termina.
 * Outras telas pedem uma atualização imediata com window.atualizarNotificacoes().
 */

const base = () => window.base_url || "";
const INTERVALO = 60000;
const INTERVALO_GERANDO = 10000;
const CHAVE_AVISADAS = "notificacoes_avisadas";
const ICONES = { RELATORIO: "fa-file-alt", AVISO: "fa-info-circle", COMPRA: "fa-shopping-cart", COTACAO: "fa-balance-scale", PACOTE_XML: "fa-file-archive" };

let temporizador = null;
let ultimas = new Map();

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function quando(data) {
    const d = new Date(String(data).replace(" ", "T"));
    if (Number.isNaN(d.getTime())) return "";
    const minutos = Math.round((Date.now() - d.getTime()) / 60000);
    if (minutos < 1) return "agora";
    if (minutos < 60) return `há ${minutos} min`;
    if (minutos < 60 * 24) return `há ${Math.round(minutos / 60)} h`;
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function icone(n) {
    if (n.situacao === "P") return '<i class="fas fa-spinner fa-spin text-primary"></i>';
    if (n.situacao === "E") return '<i class="fas fa-exclamation-triangle text-danger"></i>';
    if (!n.tipo) return '<i class="fas fa-desktop text-secondary" title="Aviso do SAX desktop"></i>';
    return `<i class="fas ${ICONES[n.tipo] || "fa-bell"} text-${n.tem_arquivo ? "success" : "primary"}"></i>`;
}

function acoes(n) {
    if (n.situacao !== "C" || !n.tem_arquivo) return "";
    if (n.expirado) return '<span class="notificacao-expirado">Arquivo apagado (fica disponível por 2 dias)</span>';
    return `<a class="btn btn-sm btn-success notificacao-baixar" href="${base()}/notificacoes/baixar/${n.id}" data-id="${n.id}"><i class="fas fa-download mr-1"></i>Baixar</a>`;
}

function desenhar(dados) {
    const qtd = dados.nao_lidas || 0;
    $("#notificacoes_qtd").text(qtd > 99 ? "99+" : qtd).toggleClass("d-none", !qtd);
    $("#notificacoes > a").attr("title", qtd ? `${qtd} notificaç${qtd === 1 ? "ão" : "ões"} não lida${qtd === 1 ? "" : "s"}` : "Notificações");
    const lista = dados.data || [];
    if (!lista.length) {
        $("#notificacoes_lista").html('<p class="notificacoes-vazio"><i class="far fa-bell-slash d-block mb-1"></i>Nenhuma notificação nos últimos 30 dias.</p>');
        return;
    }
    $("#notificacoes_lista").html(lista.map((n) => `
        <div class="notificacao${n.lida ? "" : " nao-lida"}${n.link ? " com-link" : ""}" data-id="${n.id}" data-link="${escapar(n.link)}" data-lida="${n.lida ? 1 : 0}">
            <div class="notificacao-icone">${icone(n)}</div>
            <div class="notificacao-texto">
                <div class="notificacao-titulo">${escapar(n.titulo)}</div>
                ${n.mensagem && n.mensagem !== n.titulo ? `<div class="notificacao-mensagem">${escapar(n.mensagem)}</div>` : ""}
                <div class="notificacao-rodape"><span>${quando(n.data)}</span>${acoes(n)}</div>
            </div>
        </div>`).join(""));
}

/** Toastr quando um relatório termina (uma vez por notificação, mesmo trocando de página). */
function avisarConcluidas(lista) {
    let avisadas = [];
    try { avisadas = JSON.parse(sessionStorage.getItem(CHAVE_AVISADAS) || "[]"); } catch (e) { avisadas = []; }
    lista.forEach((n) => {
        const antes = ultimas.get(n.id);
        if (antes !== "P" || n.situacao === "P" || avisadas.includes(n.id)) return;
        avisadas.push(n.id);
        if (n.situacao === "C" && n.tem_arquivo && window.toastr) {
            toastr.success(`<a href="${base()}/notificacoes/baixar/${n.id}" class="text-white font-weight-bold"><i class="fas fa-download mr-1"></i>Baixar agora</a>`, escapar(n.titulo), { timeOut: 15000, escapeHtml: false });
        } else if (n.situacao === "E" && window.toastr) {
            toastr.error(escapar(n.mensagem), escapar(n.titulo), { timeOut: 15000 });
        }
    });
    try { sessionStorage.setItem(CHAVE_AVISADAS, JSON.stringify(avisadas.slice(-50))); } catch (e) { /* armazenamento indisponível */ }
    ultimas = new Map(lista.map((n) => [n.id, n.situacao]));
}

async function atualizar() {
    clearTimeout(temporizador);
    let gerando = false;
    try {
        const resposta = await fetch(`${base()}/notificacoes`, { headers: { "X-Requested-With": "XMLHttpRequest", Accept: "application/json" } });
        if (resposta.ok) {
            const dados = await resposta.json();
            // Na primeira consulta da página, os relatórios em andamento entram em "ultimas" para o aviso de conclusão
            if (!ultimas.size) {
                let avisadas = [];
                try { avisadas = JSON.parse(sessionStorage.getItem(CHAVE_AVISADAS) || "[]"); } catch (e) { avisadas = []; }
                // Relatório que terminou enquanto o usuário trocava de página: avisa uma vez, se for dos últimos 30 minutos
                const recente = (n) => Date.now() - new Date(String(n.data).replace(" ", "T")).getTime() < 30 * 60000;
                (dados.data || []).forEach((n) => {
                    if (n.situacao === "P") ultimas.set(n.id, "P");
                    else if (!avisadas.includes(n.id) && !n.lida && n.tipo === "RELATORIO" && recente(n)) ultimas.set(n.id, "P");
                });
            }
            avisarConcluidas(dados.data || []);
            desenhar(dados);
            gerando = (dados.data || []).some((n) => n.situacao === "P");
        }
    } catch (e) { /* sem conexão: tenta de novo no próximo ciclo */ }
    temporizador = setTimeout(() => {
        if (document.visibilityState === "visible") atualizar();
        else temporizador = setTimeout(atualizar, INTERVALO);
    }, gerando ? INTERVALO_GERANDO : INTERVALO);
}

function marcarLida(id) {
    return fetch(`${base()}/notificacoes/lida/${id}`, { method: "POST", headers: { "X-Requested-With": "XMLHttpRequest" } }).catch(() => null);
}

$(function () {
    if (!document.getElementById("notificacoes")) return;
    window.atualizarNotificacoes = atualizar;
    atualizar();

    // Abrir o sino atualiza a lista
    $("#notificacoes").on("show.bs.dropdown", atualizar);
    // Cliques dentro da lista não fecham o menu
    $("#notificacoes_lista").on("click", function (e) { e.stopPropagation(); });

    $("#notificacoes_lista").on("click", ".notificacao-baixar", function () {
        // O download marca como lida no servidor; a lista se atualiza logo depois
        setTimeout(atualizar, 1500);
    });

    $("#notificacoes_lista").on("click", ".notificacao", async function (e) {
        if ($(e.target).closest("a").length) return;
        const $n = $(this);
        if ($n.data("lida") !== 1) {
            await marcarLida($n.data("id"));
            atualizar();
        }
        const link = $n.data("link");
        if (link) location.href = `${base()}/${link}`;
    });

    $("#notificacoes_lidas").on("click", async function (e) {
        e.stopPropagation();
        await fetch(`${base()}/notificacoes/lidas`, { method: "POST", headers: { "X-Requested-With": "XMLHttpRequest" } }).catch(() => null);
        atualizar();
    });

    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") atualizar(); });
});
