/*
 * Empresa conectada no cabeçalho (app/Views/includes/empresa_troca.php; dados em window.SAX_EMPRESA).
 *
 * - Seletor: busca por nome ou CNPJ (GET auth/empresas) e troca de empresa sem voltar ao login (POST auth/mudar_empresa).
 *   O sistema abre de novo já na empresa escolhida. Os filtros guardados na aba (sessionStorage) são da empresa de
 *   antes e saem. Tela com alterações não salvas (as que avisam ao fechar) pergunta antes.
 * - A sessão é a mesma em todas as abas: a que ficou aberta na empresa anterior é coberta, para não gravar na errada.
 */
(function () {
    "use strict";
    var cfg = window.SAX_EMPRESA;
    if (!cfg || !cfg.cnpj || window.SaxEmpresa) return;
    var CHAVE = "saxweb_empresa_atual:" + cfg.base;
    var trocando = false;
    var cobertura = null;

    function formatarCnpj(c) {
        return c.length === 14 ? c.slice(0, 2) + "." + c.slice(2, 5) + "." + c.slice(5, 8) + "/" + c.slice(8, 12) + "-" + c.slice(12) : c;
    }
    function normalizar(texto) {
        return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    }

    /* ---------- Tela coberta ---------- */

    function cobrir(titulo, texto, botoes) {
        if (!cobertura) {
            cobertura = document.createElement("dialog");
            cobertura.id = "empresaTrocaCobertura";
            cobertura.tabIndex = -1;
            cobertura.setAttribute("aria-labelledby", "empresaTrocaTitulo");
            cobertura.addEventListener("cancel", function (e) { e.preventDefault(); }); // Esc não fecha
            document.body.appendChild(cobertura);
        }
        cobertura.textContent = "";
        if (!botoes) {
            var girando = document.createElement("div");
            girando.className = "girando";
            girando.setAttribute("aria-hidden", "true");
            cobertura.append(girando);
        }
        var h = document.createElement("h2");
        h.id = "empresaTrocaTitulo";
        h.textContent = titulo;
        var p = document.createElement("p");
        p.textContent = texto;
        cobertura.append(h, p);
        if (botoes) {
            var acoes = document.createElement("div");
            acoes.className = "acoes";
            botoes.forEach(function (b) {
                var botao = document.createElement("button");
                botao.type = "button";
                botao.textContent = b.texto;
                if (b.principal) botao.className = "principal";
                botao.addEventListener("click", b.acao);
                acoes.append(botao);
            });
            cobertura.append(acoes);
        }
        if (!cobertura.open) cobertura.showModal();
        (cobertura.querySelector("button.principal") || cobertura).focus();
    }
    function descobrir() { if (cobertura && cobertura.open) cobertura.close(); }

    /** Sai da página sem o aviso de alterações não salvas (já perguntado) e sem os filtros da empresa anterior; `filtros` já são da nova */
    function abrir(destino, filtros) {
        try {
            sessionStorage.clear();
            Object.keys(filtros || {}).forEach(function (chave) { sessionStorage.setItem(chave, JSON.stringify(filtros[chave])); });
        } catch (e) { /* armazenamento indisponível */ }
        cfg.saindo = true; // o aviso está no includes/empresa_troca.php, registrado antes dos das telas
        location.href = destino;
    }

    /* ---------- Abas que ficaram na empresa anterior ---------- */

    function lerAtual() {
        try { return JSON.parse(localStorage.getItem(CHAVE) || "null"); } catch (e) { return null; }
    }
    function conferirAba() {
        if (trocando) return;
        var atual = lerAtual();
        if (!atual || atual.cnpj === cfg.cnpj || !(atual.em > cfg.em)) {
            // Voltou para a empresa desta aba: ela continua valendo
            if (cobertura && cobertura.dataset.motivo === "aba") { delete cobertura.dataset.motivo; descobrir(); }
            return;
        }
        if (cobertura && cobertura.open && cobertura.dataset.motivo === "aba") return;
        cobrir("Você mudou para " + atual.nome,
            "Esta aba ainda mostra " + cfg.nome + ". Para não misturar os dados das duas empresas, ela não pode mais ser usada.",
            [{ texto: "Abrir " + atual.nome, principal: true, acao: function () { abrir(cfg.base + "/modulos"); } }]);
        cobertura.dataset.motivo = "aba";
    }

    var guardada = lerAtual();
    if (!guardada || !(guardada.em > cfg.em)) {
        try { localStorage.setItem(CHAVE, JSON.stringify({ cnpj: cfg.cnpj, nome: cfg.nome, em: cfg.em })); } catch (e) { /* vale só esta aba */ }
    }
    if (window.parent === window) {
        conferirAba();
        window.addEventListener("storage", function (e) { if (e.key === CHAVE) conferirAba(); });
        window.addEventListener("pageshow", function (e) { if (e.persisted) { trocando = cfg.saindo = false; conferirAba(); } });
        window.addEventListener("focus", conferirAba);
        document.addEventListener("visibilitychange", function () { if (!document.hidden) conferirAba(); });
    }

    /* ---------- Seletor ---------- */

    var raiz = document.getElementById("empresa_troca");
    var botao = raiz && raiz.querySelector(".empresa-troca-botao");
    window.SaxEmpresa = { cnpj: cfg.cnpj };
    if (!botao) return;
    var painel = document.getElementById("empresa_troca_painel");
    var busca = document.getElementById("empresa_troca_busca");
    var lista = document.getElementById("empresa_troca_lista");
    var aviso = document.getElementById("empresa_troca_aviso");
    var empresas = null;
    var visiveis = [];
    var ativa = -1;

    function avisar(texto, erro) {
        aviso.textContent = texto;
        aviso.classList.toggle("erro", !!erro);
    }
    /** JSON da resposta; a sessão que acabou devolve a tela de login no lugar */
    function chamar(caminho, corpo) {
        return fetch(cfg.base + "/auth/" + caminho, {
            method: corpo ? "POST" : "GET",
            credentials: "same-origin",
            headers: { "X-Requested-With": "XMLHttpRequest", Accept: "application/json", "Content-Type": "application/json" },
            body: corpo ? JSON.stringify(corpo) : undefined,
        }).then(function (r) {
            if (r.redirected) { abrir(cfg.base + "/auth"); return new Promise(function () {}); }
            return r.json();
        }).catch(function () { return { ok: false, mensagem: "Não foi possível falar com o servidor agora. Tente novamente." }; });
    }

    function marcar(indice, rolar) {
        if (lista.children[ativa]) lista.children[ativa].classList.remove("ativa");
        ativa = indice;
        var item = lista.children[ativa];
        if (!item) { busca.removeAttribute("aria-activedescendant"); return; }
        item.classList.add("ativa");
        busca.setAttribute("aria-activedescendant", item.id);
        if (rolar) item.scrollIntoView({ block: "nearest" });
    }

    function desenhar() {
        var termo = normalizar(busca.value);
        var documento = termo.replace(/[^a-z0-9]/g, "");
        var palavras = termo.split(/\s+/).filter(Boolean);
        visiveis = empresas.filter(function (e) {
            if (!termo) return true;
            return palavras.every(function (p) { return e.texto.indexOf(p) >= 0; }) || (/\d/.test(documento) && e.cnpj.toLowerCase().indexOf(documento) >= 0);
        });
        lista.textContent = "";
        visiveis.forEach(function (e, i) {
            var li = document.createElement("li");
            li.id = "empresa_troca_" + i;
            li.setAttribute("role", "option");
            li.setAttribute("aria-selected", e.cnpj === cfg.cnpj ? "true" : "false");
            var dados = document.createElement("span");
            var nome = document.createElement("strong");
            nome.textContent = e.nome;
            var cnpj = document.createElement("small");
            cnpj.textContent = formatarCnpj(e.cnpj) + (e.cnpj === cfg.cnpj ? " · empresa atual" : "");
            dados.append(nome, cnpj);
            li.append(dados);
            if (e.cnpj === cfg.cnpj) {
                var icone = document.createElement("i");
                icone.className = "fas fa-check";
                icone.setAttribute("aria-hidden", "true");
                li.append(icone);
            }
            lista.append(li);
        });
        avisar(visiveis.length ? visiveis.length + (visiveis.length === 1 ? " empresa" : " empresas") : "Nenhuma empresa encontrada com essa busca.");
        ativa = -1;
        var atual = visiveis.findIndex(function (e) { return e.cnpj === cfg.cnpj; });
        marcar(!termo && atual >= 0 ? atual : (visiveis.length ? 0 : -1), true);
        if (termo) lista.scrollTop = 0;
    }

    function carregar() {
        avisar("Carregando as empresas…");
        chamar("empresas").then(function (r) {
            if (!r || !r.ok) { avisar((r && r.mensagem) || "Não foi possível listar as empresas.", true); return; }
            empresas = r.empresas.map(function (e) { return { cnpj: e.cnpj, nome: e.nome, texto: normalizar(e.nome) }; });
            empresas.sort(function (a, b) { return a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }); });
            desenhar();
        });
    }

    function abrirPainel() {
        painel.hidden = false;
        botao.setAttribute("aria-expanded", "true");
        busca.value = "";
        busca.focus();
        if (empresas) desenhar(); else carregar();
    }
    function fecharPainel(devolverFoco) {
        if (painel.hidden) return;
        painel.hidden = true;
        botao.setAttribute("aria-expanded", "false");
        if (devolverFoco) botao.focus();
    }

    /** A tela avisaria ao fechar? Pergunta às próprias telas, pelo mesmo evento que o navegador usa */
    function temAlteracoes() {
        var evento = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(evento);
        return evento.defaultPrevented;
    }

    function escolher(empresa) {
        if (!empresa) return;
        fecharPainel(true);
        if (empresa.cnpj === cfg.cnpj) return;
        if (!temAlteracoes()) { trocar(empresa); return; }
        cobrir("Trocar para " + empresa.nome + "?", "Esta tela tem alterações que não foram salvas. Se você trocar de empresa agora, elas se perdem.", [
            { texto: "Continuar nesta tela", acao: function () { descobrir(); botao.focus(); } },
            { texto: "Trocar sem salvar", principal: true, acao: function () { trocar(empresa); } },
        ]);
    }

    /** opcoes (Painel do escritório): destino = tela a abrir na empresa (nome aceito por Auth::mudarEmpresa); filtros = { chave: valor } dela */
    function trocar(empresa, opcoes) {
        opcoes = opcoes || {};
        trocando = true;
        cobrir("Entrando em " + empresa.nome, "Carregando os dados da empresa…");
        chamar("mudar_empresa", { cnpj: empresa.cnpj, destino: opcoes.destino }).then(function (r) {
            if (r && r.ok) { abrir(r.destino, opcoes.filtros); return; }
            trocando = false;
            cobrir("Não foi possível entrar em " + empresa.nome, ((r && r.mensagem) || "Tente novamente em instantes.") + " Você continua em " + cfg.nome + ".",
                [{ texto: "Fechar", principal: true, acao: function () { descobrir(); botao.focus(); conferirAba(); } }]);
        });
    }

    window.SaxEmpresa.trocar = trocar;

    botao.addEventListener("click", function () { if (painel.hidden) abrirPainel(); else fecharPainel(true); });
    busca.addEventListener("input", function () { if (empresas) desenhar(); });
    busca.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (visiveis.length) marcar((ativa + (e.key === "ArrowDown" ? 1 : -1) + visiveis.length) % visiveis.length, true);
        } else if (e.key === "Enter") {
            e.preventDefault();
            escolher(visiveis[ativa]);
        } else if (e.key === "Escape") {
            e.preventDefault();
            fecharPainel(true);
        } else if (e.key === "Tab") {
            fecharPainel(false);
        }
        e.stopPropagation(); // atalhos de teclado da tela não valem aqui
    });
    lista.addEventListener("mousemove", function (e) {
        var li = e.target.closest("li");
        if (li) { var i = Array.prototype.indexOf.call(lista.children, li); if (i !== ativa) marcar(i, false); }
    });
    lista.addEventListener("mousedown", function (e) { e.preventDefault(); }); // o foco continua na busca
    lista.addEventListener("click", function (e) {
        var li = e.target.closest("li");
        if (li) escolher(visiveis[Array.prototype.indexOf.call(lista.children, li)]);
    });
    document.addEventListener("mousedown", function (e) { if (!raiz.contains(e.target)) fecharPainel(false); });
    document.addEventListener("focusin", function (e) { if (!raiz.contains(e.target)) fecharPainel(false); });
})();
