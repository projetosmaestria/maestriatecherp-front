/*
 * Nova tela inicial (modulos/novo): busca de telas, favoritos e recentes, banner MaestriaTech, notificações e WebChat.
 * As telas vêm de window.INICIO.telas (App\Libraries\MapaTelas, lidas do menu lateral). Abrir uma tela passa por
 * modulos/ir/<módulo>?tela=<rota>, que grava o módulo na sessão antes de abrir.
 * Favoritos, recentes e o banner fechado ficam no localStorage, por empresa e usuário (sem eles a tela funciona igual).
 */
(function () {
    "use strict";

    const BASE = window.base_url || "";
    const INICIO = window.INICIO || { telas: [] };
    const TELAS = (INICIO.telas || []).map((t) => ({ ...t, chave: `${t.m}|${t.rota}`, busca: radicais(`${t.titulo} ${t.grupo} ${t.modulo}`) }));
    const POR_CHAVE = new Map(TELAS.map((t) => [t.chave, t]));
    const PREFIXO = `saxweb_inicio_${INICIO.empresa || "unica"}_${INICIO.usuario || "anon"}`;
    const MAX_RECENTES = 8;

    const $ = (s, el = document) => el.querySelector(s);
    const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    function normalizar(t) {
        return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    }
    // Singular aproximado, para "ordem" achar "Ordens" e "permissoes" achar "permissão"
    function radical(p) { return p.replace(/(oes|aes)$/, "ao").replace(/ns$/, "m").replace(/(?<=..)s$/, ""); }
    function radicais(t) { return normalizar(t).split(/[^a-z0-9]+/).filter(Boolean).map(radical).join(" "); }

    // ---------- Armazenamento local (pode falhar em janela anônima ou com dados bloqueados) ----------
    function ler(chave, padrao) {
        try {
            const v = JSON.parse(localStorage.getItem(`${PREFIXO}_${chave}`));
            return v ?? padrao;
        } catch (e) { return padrao; }
    }
    function gravar(chave, valor) {
        try { localStorage.setItem(`${PREFIXO}_${chave}`, JSON.stringify(valor)); } catch (e) { /* sem armazenamento */ }
    }

    // O CRM e o BI eram um módulo só (6): os favoritos e recentes dos painéis passam para o módulo BI (14)
    ["favoritos", "recentes"].forEach((lista) => {
        const chaves = ler(lista, []);
        if (!Array.isArray(chaves)) return;
        const novas = chaves.map((c) => {
            const noBi = typeof c === "string" && c.startsWith("6|") ? `14|${c.slice(2)}` : "";
            return noBi && !POR_CHAVE.has(c) && POR_CHAVE.has(noBi) ? noBi : c;
        });
        if (novas.some((c, i) => c !== chaves[i])) gravar(lista, [...new Set(novas)]);
    });

    const urlTela = (t) => `${BASE}/modulos/ir/${t.m}?tela=${encodeURIComponent(t.rota)}`;
    const caminho = (t) => [t.modulo, t.grupo].filter(Boolean).join(" › ");

    function avisoPermissao(t) {
        if (window.Swal) {
            Swal.fire({ icon: "error", title: "Acesso Negado", html: t.bloqueio, confirmButtonText: "Entendi" });
        } else {
            alert(t.bloqueio.replace(/<[^>]+>/g, " "));
        }
    }

    function abrirTela(t) {
        if (!t) return;
        if (t.bloqueio) { avisoPermissao(t); return; }
        const recentes = ler("recentes", []).filter((c) => c !== t.chave);
        recentes.unshift(t.chave);
        gravar("recentes", recentes.slice(0, MAX_RECENTES));
        location.href = urlTela(t);
    }

    // ---------- Favoritos ----------
    const favoritos = () => ler("favoritos", []).filter((c) => POR_CHAVE.has(c));
    const ehFavorito = (chave) => favoritos().includes(chave);
    function alternarFavorito(chave) {
        const lista = favoritos();
        const i = lista.indexOf(chave);
        if (i >= 0) lista.splice(i, 1); else lista.push(chave);
        gravar("favoritos", lista);
        desenharAtalhos();
    }
    const botaoEstrela = (t) => {
        const ativa = ehFavorito(t.chave);
        return `<button type="button" class="estrela${ativa ? " ativa" : ""}" data-favorito="${escapar(t.chave)}" aria-pressed="${ativa}"
            title="${ativa ? "Tirar dos favoritos" : "Adicionar aos favoritos"}" aria-label="${ativa ? "Tirar dos favoritos" : "Adicionar aos favoritos"}: ${escapar(t.titulo)}">
            <i class="${ativa ? "fas" : "far"} fa-star" aria-hidden="true"></i></button>`;
    };

    // ---------- Busca de telas ----------
    const campo = $("#busca_telas");
    const lista = $("#busca_resultados");
    let resultados = [];
    let selecionado = -1;

    function pontuar(t, termos, frase) {
        let pontos = 0;
        for (const termo of termos) {
            if (!t.busca.includes(termo)) return -1;
        }
        const titulo = normalizar(t.titulo);
        if (titulo === frase) pontos += 100;
        if (titulo.startsWith(frase)) pontos += 50;
        if (titulo.includes(frase)) pontos += 20;
        if (ehFavorito(t.chave)) pontos += 5;
        if (t.bloqueio) pontos -= 3;
        return pontos;
    }

    function destacar(texto, termos) {
        let html = escapar(texto);
        const norm = normalizar(texto);
        // Marca o primeiro trecho de cada termo, respeitando acentos do texto original
        const marcas = [];
        termos.forEach((termo) => {
            const i = norm.indexOf(termo);
            if (i >= 0) marcas.push([i, i + termo.length]);
        });
        if (!marcas.length) return html;
        marcas.sort((a, b) => a[0] - b[0]);
        let saida = "";
        let pos = 0;
        marcas.forEach(([ini, fim]) => {
            if (ini < pos) return;
            saida += escapar(texto.slice(pos, ini)) + "<mark>" + escapar(texto.slice(ini, fim)) + "</mark>";
            pos = fim;
        });
        return saida + escapar(texto.slice(pos));
    }

    function buscar() {
        const frase = normalizar(campo.value.trim());
        if (!frase) { fecharResultados(); return; }
        const termos = frase.split(/\s+/).filter(Boolean);
        const raizes = termos.map(radical);
        resultados = TELAS.map((t) => [t, pontuar(t, raizes, frase)])
            .filter(([, p]) => p >= 0)
            .sort((a, b) => b[1] - a[1] || a[0].titulo.localeCompare(b[0].titulo, "pt-BR"))
            .slice(0, 12)
            .map(([t]) => t);
        selecionado = resultados.length ? 0 : -1;
        if (!resultados.length) {
            lista.innerHTML = `<li class="busca-vazio" role="option" aria-disabled="true">Nenhuma tela encontrada para “${escapar(campo.value.trim())}”. Tente outra palavra ou entre no módulo.</li>`;
        } else {
            lista.innerHTML = resultados.map((t, i) => `
                <li class="resultado" role="option" id="resultado_${i}" data-indice="${i}" aria-selected="${i === selecionado}">
                    <span class="resultado-icone" aria-hidden="true"><i class="fas ${escapar(t.icone)}"></i></span>
                    <span class="resultado-texto">
                        <span class="resultado-titulo">${destacar(t.titulo, termos)} ${t.bloqueio ? '<i class="fas fa-lock" title="Sem permissão: o clique mostra o que liberar"></i>' : ""}</span>
                        <span class="resultado-caminho">${escapar(caminho(t))}</span>
                    </span>
                    ${botaoEstrela(t)}
                </li>`).join("");
        }
        lista.hidden = false;
        campo.setAttribute("aria-expanded", "true");
        atualizarSelecao();
    }

    function atualizarSelecao() {
        lista.querySelectorAll(".resultado").forEach((li) => li.setAttribute("aria-selected", String(+li.dataset.indice === selecionado)));
        if (selecionado >= 0) {
            campo.setAttribute("aria-activedescendant", `resultado_${selecionado}`);
            const li = $(`#resultado_${selecionado}`);
            if (li) li.scrollIntoView({ block: "nearest" });
        } else {
            campo.removeAttribute("aria-activedescendant");
        }
    }

    function fecharResultados() {
        lista.hidden = true;
        lista.innerHTML = "";
        resultados = [];
        selecionado = -1;
        campo.setAttribute("aria-expanded", "false");
        campo.removeAttribute("aria-activedescendant");
    }

    if (campo) {
        campo.addEventListener("input", buscar);
        campo.addEventListener("focus", () => { if (campo.value.trim()) buscar(); });
        campo.addEventListener("keydown", (e) => {
            if (e.key === "ArrowDown" && resultados.length) { e.preventDefault(); selecionado = (selecionado + 1) % resultados.length; atualizarSelecao(); }
            else if (e.key === "ArrowUp" && resultados.length) { e.preventDefault(); selecionado = (selecionado - 1 + resultados.length) % resultados.length; atualizarSelecao(); }
            else if (e.key === "Enter" && selecionado >= 0) { e.preventDefault(); abrirTela(resultados[selecionado]); }
            else if (e.key === "Escape") { if (campo.value) { campo.value = ""; } fecharResultados(); }
        });
        lista.addEventListener("mousedown", (e) => e.preventDefault()); // mantém o foco no campo
        lista.addEventListener("click", (e) => {
            const estrela = e.target.closest("[data-favorito]");
            if (estrela) { e.stopPropagation(); alternarFavorito(estrela.dataset.favorito); buscar(); return; }
            const li = e.target.closest(".resultado");
            if (li) abrirTela(resultados[+li.dataset.indice]);
        });
        document.addEventListener("click", (e) => { if (!e.target.closest(".busca")) fecharResultados(); });
        // "/" ou Ctrl+K levam à busca
        document.addEventListener("keydown", (e) => {
            const digitando = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
            if ((e.key === "/" && !digitando) || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey))) {
                e.preventDefault();
                campo.focus();
                campo.select();
            }
        });
    }

    // ---------- Favoritos e recentes ----------
    let abaAtalhos = favoritos().length || !ler("recentes", []).length ? "favoritos" : "recentes";

    function desenharAtalhos() {
        const alvo = $("#lista_atalhos");
        if (!alvo) return;
        $("#aba_favoritos").setAttribute("aria-selected", String(abaAtalhos === "favoritos"));
        $("#aba_recentes").setAttribute("aria-selected", String(abaAtalhos === "recentes"));
        const chaves = abaAtalhos === "favoritos" ? favoritos() : ler("recentes", []).filter((c) => POR_CHAVE.has(c));
        if (!chaves.length) {
            alvo.innerHTML = abaAtalhos === "favoritos"
                ? '<p class="vazio">Busque uma tela acima e toque na <i class="far fa-star"></i> para fixá-la aqui.</p>'
                : '<p class="vazio">As telas que você abrir por aqui aparecem nesta lista.</p>';
            return;
        }
        alvo.innerHTML = chaves.map((c) => {
            const t = POR_CHAVE.get(c);
            return `<div class="atalho">
                <a class="atalho-abrir" href="${escapar(urlTela(t))}" data-chave="${escapar(c)}">
                    <i class="fas ${escapar(t.icone)}" aria-hidden="true"></i>
                    <span class="atalho-texto"><strong>${escapar(t.titulo)} ${t.bloqueio ? '<i class="fas fa-lock" aria-label="sem permissão"></i>' : ""}</strong><small>${escapar(caminho(t))}</small></span>
                </a>${botaoEstrela(t)}</div>`;
        }).join("");
    }

    const atalhos = $("#bloco_atalhos");
    if (atalhos) {
        $("#aba_favoritos").addEventListener("click", () => { abaAtalhos = "favoritos"; desenharAtalhos(); });
        $("#aba_recentes").addEventListener("click", () => { abaAtalhos = "recentes"; desenharAtalhos(); });
        atalhos.addEventListener("click", (e) => {
            const estrela = e.target.closest("[data-favorito]");
            if (estrela) { alternarFavorito(estrela.dataset.favorito); return; }
            const link = e.target.closest(".atalho-abrir");
            if (link) { e.preventDefault(); abrirTela(POR_CHAVE.get(link.dataset.chave)); }
        });
        desenharAtalhos();
    }

    // ---------- Banner MaestriaTech (fechar por alguns dias) ----------
    const banner = $("#banner_xkey");
    if (banner) {
        const chave = `banner_${banner.dataset.id}`;
        const ate = ler(chave, 0);
        if (!ate || Date.now() > ate) banner.hidden = false;
        $("#banner_fechar").addEventListener("click", () => {
            gravar(chave, Date.now() + (+banner.dataset.dias || 7) * 86400000);
            banner.hidden = true;
            campo?.focus();
        });
    }

    // ---------- Notificações (GET notificacoes, POST notificacoes/lida/:id e notificacoes/lidas) ----------
    const ICONES = { RELATORIO: "fa-file-alt", AVISO: "fa-info-circle" };
    const SITUACAO = { P: "Gerando…", E: "Não gerado" };
    let notificacoes = [];
    let abaNotificacoes = "nao_lidas";
    let temporizador = null;

    function quando(data) {
        const d = new Date(String(data).replace(" ", "T"));
        if (Number.isNaN(d.getTime())) return "";
        const minutos = Math.round((Date.now() - d.getTime()) / 60000);
        if (minutos < 1) return "agora";
        if (minutos < 60) return `há ${minutos} min`;
        if (minutos < 60 * 24) return `há ${Math.round(minutos / 60)} h`;
        return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    }

    function iconeNotificacao(n) {
        if (n.situacao === "P") return '<i class="fas fa-spinner fa-spin"></i>';
        if (n.situacao === "E") return '<i class="fas fa-exclamation-triangle" style="color:var(--erro)"></i>';
        if (!n.tipo) return '<i class="fas fa-desktop" title="Aviso do SAX desktop"></i>';
        return `<i class="fas ${ICONES[n.tipo] || "fa-bell"}"${n.tem_arquivo ? ' style="color:var(--ok)"' : ""}></i>`;
    }

    // Link da notificação: com o módulo certo quando a tela está no menu (sem módulo na sessão a tela não abre)
    function linkNotificacao(link) {
        if (!link) return "";
        const rota = String(link).replace(/^\/+|\/+$/g, "");
        const tela = TELAS.find((t) => t.rota === rota) || TELAS.find((t) => rota.startsWith(t.rota + "/"));
        return tela ? urlTela({ m: tela.m, rota }) : `${BASE}/${rota}`;
    }

    function desenharNotificacoes() {
        const alvo = $("#notificacoes_lista");
        const naoLidas = notificacoes.filter((n) => !n.lida);
        const qtd = naoLidas.length;
        $("#qtd_nao_lidas").textContent = qtd > 99 ? "99+" : qtd;
        ["#topo_qtd_notificacoes"].forEach((s) => { const el = $(s); el.textContent = qtd > 99 ? "99+" : qtd; el.hidden = !qtd; });
        $("#btn_ir_notificacoes").title = qtd ? `${qtd} notificaç${qtd === 1 ? "ão" : "ões"} não lida${qtd === 1 ? "" : "s"}` : "Notificações";
        $("#notificacoes_todas_lidas").hidden = !qtd;
        $("#aba_nao_lidas").setAttribute("aria-selected", String(abaNotificacoes === "nao_lidas"));
        $("#aba_todas").setAttribute("aria-selected", String(abaNotificacoes === "todas"));

        const exibir = abaNotificacoes === "nao_lidas" ? naoLidas : notificacoes;
        if (!exibir.length) {
            alvo.innerHTML = abaNotificacoes === "nao_lidas" && notificacoes.length
                ? '<p class="vazio"><i class="fas fa-check-circle"></i> Tudo lido por aqui.</p>'
                : '<p class="vazio"><i class="far fa-bell-slash"></i> Nenhuma notificação nos últimos 30 dias.</p>';
            return;
        }
        alvo.innerHTML = exibir.map((n) => {
            let acao = "";
            if (n.situacao === "C" && n.tem_arquivo) {
                acao = n.expirado
                    ? "<span>Arquivo apagado (fica disponível por 2 dias)</span>"
                    : `<a class="notificacao-baixar" href="${BASE}/notificacoes/baixar/${n.id}" data-baixar="${n.id}"><i class="fas fa-download" aria-hidden="true"></i>Baixar</a>`;
            }
            const link = linkNotificacao(n.link);
            return `<div class="notificacao${n.lida ? "" : " nao-lida"}${link ? " com-link" : ""}" data-id="${n.id}" data-link="${escapar(link)}">
                <div class="notificacao-icone" aria-hidden="true">${iconeNotificacao(n)}</div>
                <div class="notificacao-texto">
                    <div class="notificacao-titulo">${n.lida ? "" : '<span class="sr-only" style="position:absolute;left:-999px">Não lida: </span>'}${escapar(n.titulo)}</div>
                    ${n.mensagem && n.mensagem !== n.titulo ? `<div class="notificacao-mensagem">${escapar(n.mensagem)}</div>` : ""}
                    <div class="notificacao-rodape"><span>${quando(n.data)}</span>${SITUACAO[n.situacao] ? `<span class="notificacao-situacao situacao-${n.situacao}">${SITUACAO[n.situacao]}</span>` : ""}${n.lida ? "<span>Lida</span>" : ""}${acao}</div>
                </div>
                ${n.lida ? "" : `<button type="button" class="notificacao-marcar" data-marcar="${n.id}" title="Marcar como lida" aria-label="Marcar como lida: ${escapar(n.titulo)}"><i class="fas fa-check" aria-hidden="true"></i></button>`}
            </div>`;
        }).join("");
    }

    async function atualizarNotificacoes() {
        clearTimeout(temporizador);
        let gerando = false;
        try {
            const r = await fetch(`${BASE}/notificacoes`, { headers: { "X-Requested-With": "XMLHttpRequest", Accept: "application/json" } });
            if (r.ok) {
                const dados = await r.json();
                notificacoes = dados.data || [];
                gerando = notificacoes.some((n) => n.situacao === "P");
                desenharNotificacoes();
            } else if (!notificacoes.length) {
                $("#notificacoes_lista").innerHTML = '<p class="vazio">Não foi possível consultar as notificações agora.</p>';
            }
        } catch (e) {
            if (!notificacoes.length) $("#notificacoes_lista").innerHTML = '<p class="vazio">Sem conexão. Tentaremos de novo em instantes.</p>';
        }
        temporizador = setTimeout(() => {
            if (document.visibilityState === "visible") atualizarNotificacoes();
        }, gerando ? 10000 : 60000);
    }

    const postar = (url) => fetch(url, { method: "POST", headers: { "X-Requested-With": "XMLHttpRequest" } }).catch(() => null);

    async function marcarLida(id) {
        const n = notificacoes.find((x) => String(x.id) === String(id));
        if (n) n.lida = true; // resposta imediata na tela; a lista oficial vem em seguida
        desenharNotificacoes();
        await postar(`${BASE}/notificacoes/lida/${id}`);
    }

    const blocoNotificacoes = $("#bloco_notificacoes");
    if (blocoNotificacoes) {
        $("#aba_nao_lidas").addEventListener("click", () => { abaNotificacoes = "nao_lidas"; desenharNotificacoes(); });
        $("#aba_todas").addEventListener("click", () => { abaNotificacoes = "todas"; desenharNotificacoes(); });
        $("#notificacoes_todas_lidas").addEventListener("click", async () => {
            notificacoes.forEach((n) => { n.lida = true; });
            desenharNotificacoes();
            await postar(`${BASE}/notificacoes/lidas`);
            atualizarNotificacoes();
        });
        $("#notificacoes_lista").addEventListener("click", async (e) => {
            const marcar = e.target.closest("[data-marcar]");
            if (marcar) { e.stopPropagation(); await marcarLida(marcar.dataset.marcar); atualizarNotificacoes(); return; }
            if (e.target.closest("[data-baixar]")) { setTimeout(atualizarNotificacoes, 1500); return; } // o download marca como lida
            const item = e.target.closest(".notificacao");
            if (!item || e.target.closest("a")) return;
            const n = notificacoes.find((x) => String(x.id) === item.dataset.id);
            if (n && !n.lida) await marcarLida(n.id);
            if (item.dataset.link) location.href = item.dataset.link;
        });
        $("#btn_ir_notificacoes").addEventListener("click", () => {
            blocoNotificacoes.scrollIntoView({ behavior: "smooth", block: "start" });
            blocoNotificacoes.focus({ preventScroll: true });
        });
        document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") atualizarNotificacoes(); });
        atualizarNotificacoes();
    }

    // ---------- Menu do usuário ----------
    const menuUsuario = $(".menu-usuario");
    if (menuUsuario) {
        document.addEventListener("click", (e) => { if (!e.target.closest(".menu-usuario")) menuUsuario.open = false; });
        menuUsuario.addEventListener("keydown", (e) => { if (e.key === "Escape") { menuUsuario.open = false; menuUsuario.querySelector("summary").focus(); } });
    }
    $("#link_sair")?.addEventListener("click", () => { try { localStorage.removeItem("x-access-token"); } catch (e) { /* */ } });

    // ---------- WebChat (mesmo comportamento da tela atual) ----------
    const tituloOriginal = document.title;
    const janela = $("#webchatFloatingWrapper");
    const minimizado = $("#webchatMinimizedBar");
    const toast = $("#webchatNotificationToast");
    const contadores = ["#webchatMinimizedBadge", "#suporte_flutuante_qtd", "#suporte_qtd"].map((s) => $(s)).filter(Boolean);
    const flutuante = $("#btn_suporte_flutuante");

    function modoTesteForaDaXkey() {
        if (location.hostname !== "xkeysti.com.br" && !location.hostname.endsWith(".xkeysti.com.br")) {
            const iframe = $("#h-widget-iframe");
            if (iframe && iframe.src && !iframe.src.includes("testMode=")) {
                iframe.src = iframe.src + (iframe.src.includes("?") ? "&" : "?") + "testMode=1";
            }
        }
    }
    function limparNaoLidas() {
        contadores.forEach((el) => { el.hidden = true; });
        toast.hidden = true;
        document.title = tituloOriginal;
    }
    function abrirWebchat() {
        minimizado.hidden = true;
        toast.hidden = true;
        const corpo = $("#webchatFloatingBody");
        const iframe = $("#h-widget-iframe");
        if (corpo && iframe && iframe.parentElement !== corpo) { corpo.appendChild(iframe); iframe.style.display = "block"; }
        modoTesteForaDaXkey();
        janela.hidden = false;
        flutuante.hidden = true;
        limparNaoLidas();
        $("#btnMinimizeWebchat").focus();
    }
    function minimizarWebchat() { janela.hidden = true; minimizado.hidden = false; flutuante.hidden = true; }
    function fecharWebchat() { janela.hidden = true; minimizado.hidden = true; toast.hidden = true; flutuante.hidden = false; }
    function naoLidasWebchat(qtd) {
        const aberto = !janela.hidden;
        if (qtd > 0 && !aberto) {
            const texto = qtd > 9 ? "9+" : String(qtd);
            contadores.forEach((el) => { el.textContent = texto; el.hidden = false; });
            $("#webchatToastText").textContent = qtd === 1 ? "Você tem 1 nova mensagem do suporte!" : `Você tem ${qtd} novas mensagens do suporte!`;
            toast.hidden = false;
            document.title = `(${qtd}) Nova mensagem - ${tituloOriginal}`;
        } else if (aberto) {
            limparNaoLidas();
        }
    }
    window.addEventListener("message", (e) => {
        if (!e.data || e.data.source !== "h-webchat") return;
        if (e.data.type === "WEBCHAT_UNREAD_COUNT_CHANGED") naoLidasWebchat(e.data.payload?.count ?? 0);
        else if (e.data.type === "WEBCHAT_TITLE_NOTIFICATION" && e.data.payload?.text) document.title = e.data.payload.text;
        else if (e.data.type === "WEBCHAT_CLOSE") minimizarWebchat();
    });
    $("#btn_webchat")?.addEventListener("click", abrirWebchat);
    flutuante?.addEventListener("click", abrirWebchat);
    $("#btnMinimizeWebchat")?.addEventListener("click", minimizarWebchat);
    $("#btnCloseWebchat")?.addEventListener("click", fecharWebchat);
    minimizado?.addEventListener("click", (e) => {
        if (e.target.closest("#btnCloseMinimizedBar")) { e.stopPropagation(); fecharWebchat(); return; }
        abrirWebchat();
    });
    toast?.addEventListener("click", (e) => {
        if (e.target.closest("#btnCloseWebchatToast")) { e.stopPropagation(); toast.hidden = true; return; }
        abrirWebchat();
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !janela.hidden) minimizarWebchat(); });
    new MutationObserver(modoTesteForaDaXkey).observe(document.body, { childList: true, subtree: true });
})();
