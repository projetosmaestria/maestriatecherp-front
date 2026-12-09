/*
 * Backup de banco de dados, na escolha da empresa do Acesso restrito (app/Views/auth/login.php), abaixo do "Atualizar
 * banco de dados": o botão troca a lista de empresas pelo painel de backup, no mesmo cartão. À direita ficam as empresas
 * da lista do Acesso restrito (com busca) para escolher uma; depois da confirmação, a API gera o .zip numa pasta do
 * servidor dela (mysqldump de cada banco do Utilitário que existir; o _xlog só com "Incluir o banco _xlog" marcado).
 * Quando fica pronto, o download começa sozinho (iframe oculto apontando para a API; o botão "Baixar o arquivo" tenta de
 * novo) e, ao terminar, a API apaga o arquivo do servidor. Não baixado em 30 minutos, o arquivo também é apagado.
 *
 * Um backup por banco: a situação (consultada a cada 2 segundos com o painel aberto) traz os backups em andamento dos
 * outros usuários; a empresa ocupada aparece na lista com quem está fazendo e, escolhida, mostra o aviso em vez de
 * começar (a API também recusa com 409 e a mesma mensagem). Erro antes do envio volta pela página do iframe
 * (postMessage).
 */
(function () {
    "use strict";

    const $ = (id) => document.getElementById(id);
    const painel = $("painelBackup");
    const escolha = $("painelEscolha");
    const abrir = $("btnBackupBanco");
    if (!painel || !escolha || !abrir) return;

    const URL_ = { situacao: painel.dataset.urlSituacao, iniciar: painel.dataset.urlIniciar, cancelar: painel.dataset.urlCancelar };
    let EMPRESAS = [];
    try { EMPRESAS = JSON.parse(painel.dataset.empresas || "[]"); } catch (e) { EMPRESAS = []; }
    const titulo = $("headForm");
    const subtitulo = $("subtituloEscolha");
    const textos = { titulo: titulo ? titulo.textContent : "", subtitulo: subtitulo ? subtitulo.innerHTML : "" };
    const raiz = document.querySelector(".login");
    const AVISO = "Escolha uma empresa: os bancos dela (_financeiro, _pedagogico, _principal, _producao, _publico, _sped_efd e _shopping, "
        + "os que existirem, e o _xlog se marcar) são exportados com o mysqldump num .zip no servidor; quando fica pronto, o download "
        + "começa e, ao terminar, o arquivo é apagado do servidor. Um backup por banco de cada vez.";
    const INTERVALO_MS = 2000;
    const INTERVALO_PARADO_MS = 5000;
    const SITUACOES_BANCO = {
        aguardando: ["Aguardando", "neutro"],
        exportando: ["Exportando", "andamento"],
        exportado: ["Exportado", "ok"],
        aviso: ["Exportado com aviso", "aviso"],
        inexistente: ["Não existe", "neutro"],
        ignorado: ["Não incluído", "neutro"],
        erro: ["Erro", "erro"],
        cancelado: ["Cancelado", "neutro"],
    };

    let estado = null;
    let busca = "";
    let temporizador = null;
    let aberto = false;
    let iniciando = false;
    let origemDownload = "";

    const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const semAcento = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const dataHora = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR") : "");
    const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "");
    const selo = (texto, tipo) => `<span class="atb-selo atb-selo-${tipo}">${esc(texto)}</span>`;
    /** Backup de quem está na tela ocupando a vez: gerando, pronto esperando o download ou baixando. */
    const ativo = () => !!estado && ["gerando", "pronto", "baixando"].includes(estado.situacao);
    /** Backups em andamento dos outros usuários, por CNPJ. */
    const ocupados = () => new Map(((estado && estado.outros) || []).map((o) => [o.cnpj, o]));
    const somaBancos = (s) => (s.bancos || []).reduce((t, b) => t + (Number(b.bytes) || 0), 0);
    const confirmando = () => !$("bkpConfirmar").hidden;

    function tamanho(bytes) {
        const n = Number(bytes) || 0;
        if (n < 1024) return `${n} B`;
        const unidades = ["KB", "MB", "GB", "TB"];
        let v = n / 1024;
        let i = 0;
        while (v >= 1024 && i < unidades.length - 1) { v /= 1024; i += 1; }
        return `${v.toLocaleString("pt-BR", { maximumFractionDigits: v < 10 ? 1 : 0 })} ${unidades[i]}`;
    }

    async function chamar(url, metodo = "GET", corpo = null) {
        try {
            const headers = { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" };
            if (corpo) headers["Content-Type"] = "application/json";
            const resposta = await fetch(url, { method: metodo, headers, credentials: "same-origin", body: corpo ? JSON.stringify(corpo) : undefined });
            const dados = await resposta.json().catch(() => null);
            return { ok: resposta.ok, status: resposta.status, dados: dados || {} };
        } catch (e) {
            return { ok: false, status: 0, dados: {} };
        }
    }

    function mostrarPainel(sim) {
        aberto = sim;
        escolha.hidden = sim;
        painel.hidden = !sim;
        if (raiz) raiz.classList.toggle("atb-aberto", sim);
        if (titulo) titulo.textContent = sim ? "Backup de banco de dados" : textos.titulo;
        if (subtitulo) {
            if (sim) subtitulo.textContent = AVISO;
            else subtitulo.innerHTML = textos.subtitulo;
        }
        if (!sim) {
            clearTimeout(temporizador);
            $("bkpConfirmar").hidden = true;
        }
    }

    /** Confirmação dentro do painel (a tela de login não carrega o SweetAlert). */
    function confirmar(texto, botao) {
        return new Promise((ok) => {
            $("bkpConfirmarTexto").textContent = texto;
            $("bkpConfirmarSim").textContent = botao;
            $("bkpConfirmar").hidden = false;
            desenharBotoes();
            $("bkpConfirmarSim").focus();
            const fechar = (resposta) => {
                $("bkpConfirmar").hidden = true;
                $("bkpConfirmarSim").onclick = null;
                $("bkpConfirmarNao").onclick = null;
                desenhar();
                ok(resposta);
            };
            $("bkpConfirmarSim").onclick = () => fechar(true);
            $("bkpConfirmarNao").onclick = () => fechar(false);
        });
    }

    function avisar(mensagem) {
        $("bkpResumo").innerHTML = `<span class="atb-erro">${esc(mensagem)}</span>`;
    }

    function desenharBotoes() {
        const s = estado || {};
        $("bkpCancelar").hidden = !ativo() || confirmando();
        $("bkpBaixar").hidden = !(s.situacao === "pronto" && s.download) || confirmando();
        $("bkpCancelar").disabled = !!s.cancelar;
        abrir.querySelector("span").textContent = ativo() ? "Backup de banco de dados em andamento" : "Backup de banco de dados";
        $("bkpXlog").disabled = ativo() || iniciando || confirmando();
    }

    function desenharResumo() {
        const s = estado;
        desenharBotoes();
        const empresa = s && s.nome ? `<strong>${esc(s.nome)}</strong> (banco ${esc(s.prefixo)}${s.externo ? ", pela API do cliente" : ""})` : "";
        if (iniciando) {
            $("bkpResumo").textContent = "Conferindo o acesso e localizando o banco da empresa…";
        } else if (!s || s.situacao === "nenhuma") {
            $("bkpResumo").innerHTML = "Escolha ao lado a empresa do backup. Depois da confirmação, o download do <strong>.zip</strong> começa na "
                + "hora e os bancos vão sendo exportados direto nele, um de cada vez.";
        } else if (s.situacao === "gerando") {
            $("bkpResumo").innerHTML = `<strong>Gerando o backup</strong> — ${empresa}, pedido às ${esc(hora(s.criado))}.`
                + `<div class="atb-item-detalhe">${esc(tamanho(somaBancos(s)))} exportados. Os bancos vão para um .zip no servidor, um de cada vez; `
                + "quando ficar pronto, o download começa sozinho.</div>"
                + `${s.cancelar ? ' <span class="atb-erro">Cancelando…</span>' : ""}`;
        } else if (s.situacao === "pronto") {
            $("bkpResumo").innerHTML = `<strong>Backup pronto</strong> — ${empresa}.`
                + `<div class="atb-item-detalhe">${esc(s.arquivo)} · ${esc(tamanho(s.tamanho))}. O download começa sozinho; se não começar, clique em `
                + `"Baixar o arquivo". Disponível até as ${esc(hora(s.expira))}: depois de baixado, ou nesse horário, o arquivo é apagado do servidor.</div>`;
        } else if (s.situacao === "baixando") {
            $("bkpResumo").innerHTML = `<strong>Baixando o backup</strong> — ${empresa}.`
                + `<div class="atb-item-detalhe">${esc(s.arquivo)} · ${esc(tamanho(s.enviado))} de ${esc(tamanho(s.tamanho))}. Acompanhe nos downloads `
                + "do navegador; ao terminar, o arquivo é apagado do servidor.</div>"
                + `${s.cancelar ? ' <span class="atb-erro">Cancelando…</span>' : ""}`;
        } else if (s.situacao === "concluido") {
            $("bkpResumo").innerHTML = `<strong>Backup baixado</strong> — ${empresa}, ${esc(dataHora(s.baixado || s.fim))}.`
                + `<div class="atb-item-detalhe">${esc(s.arquivo)} · ${esc(tamanho(s.tamanho))}, na pasta de downloads do navegador. `
                + "O arquivo foi apagado do servidor. Para outra empresa, escolha ao lado.</div>";
        } else if (s.situacao === "erro") {
            $("bkpResumo").innerHTML = `<strong>Backup não concluído</strong> — ${empresa}.<div class="atb-erro">${esc(s.erro)}</div>`
                + '<div class="atb-item-detalhe">Nada ficou no servidor. Escolha a empresa de novo para tentar outra vez.</div>';
        } else if (s.situacao === "cancelado") {
            $("bkpResumo").innerHTML = `<strong>Backup cancelado</strong> — ${empresa}. O arquivo foi apagado do servidor; se algum download ficou `
                + "pela metade, apague-o. Escolha ao lado para fazer outro.";
        } else if (s.situacao === "expirado") {
            $("bkpResumo").innerHTML = `O backup de ${empresa} não foi baixado em 30 minutos e o arquivo foi apagado do servidor. `
                + "Escolha ao lado para fazer de novo.";
        }
        const outros = (s && s.outros) || [];
        if (outros.length && !iniciando) {
            $("bkpResumo").innerHTML += `<div class="atb-item-detalhe">Outros backups em andamento: ${outros.map((o) => `${esc(o.nome)} por `
                + `<strong>${esc(o.usuario)}</strong>`).join("; ")}.</div>`;
        }
        const agora = $("bkpAgora");
        agora.hidden = !(s && s.situacao === "gerando" && s.atual);
        if (!agora.hidden) agora.innerHTML = `<i class="fas fa-sync fa-spin" aria-hidden="true"></i> ${esc(s.atual.etapa)}`;
    }

    /** Bancos do backup (os que não existem ficam numa linha só). */
    function desenharBancos() {
        const ul = $("bkpBancos");
        const s = estado;
        if (!s || s.situacao === "nenhuma" || s.situacao === "expirado" || !Array.isArray(s.bancos) || !s.bancos.length) {
            ul.hidden = true;
            return;
        }
        const existentes = s.bancos.filter((b) => b.situacao !== "inexistente");
        const inexistentes = s.bancos.filter((b) => b.situacao === "inexistente").map((b) => b.banco);
        ul.hidden = false;
        ul.innerHTML = existentes.map((b) => {
            const [nome, tipo] = SITUACOES_BANCO[b.situacao] || [b.situacao, "neutro"];
            const detalhe = b.erro ? `<span class="atb-erro">${esc(b.erro)}</span>` : (b.aviso ? esc(b.aviso) : "");
            return `<li class="${b.situacao === "exportando" ? "atb-atual" : ""}">
                <div class="atb-item-topo"><strong>${esc(s.prefixo)}_${esc(b.banco)}</strong>${selo(nome, tipo)}</div>
                <div class="atb-item-info">${b.bytes ? esc(tamanho(b.bytes)) : ""}</div>${detalhe ? `<div class="atb-item-detalhe">${detalhe}</div>` : ""}</li>`;
        }).join("") + (inexistentes.length
            ? `<li><div class="atb-item-info">Não existem para este prefixo (ficam de fora): ${inexistentes.map((b) => esc(b)).join(", ")}</div></li>` : "");
    }

    function visiveis() {
        const termos = semAcento(busca).split(/\s+/).filter(Boolean);
        return EMPRESAS.filter((e) => {
            const texto = semAcento(`${e.nome} ${e.cnpj}`);
            return termos.every((t) => texto.includes(t) || (/^[\d./-]+$/.test(t) && texto.includes(t.replace(/\D/g, ""))));
        });
    }

    function desenharEmpresas() {
        const travada = ativo() || iniciando || confirmando();
        const atual = estado && estado.cnpj;
        const deOutros = ocupados();
        const ul = $("bkpEmpresas");
        ul.innerHTML = visiveis().map((e) => {
            const outro = deOutros.get(e.cnpj);
            const info = [e.cnpj, e.externo ? "servidor próprio" : "servidor MaestriaTech"].map(esc).join(" · ")
                + (outro ? `<div class="atb-erro">Backup sendo feito por ${esc(outro.usuario)} desde as ${esc(hora(outro.criado))}</div>` : "");
            const destaque = atual === e.cnpj && estado.situacao !== "nenhuma";
            const seloAtual = outro ? selo(`Em uso por ${outro.usuario}`, "aviso")
                : (destaque ? selo(ativo() ? "Backup em andamento" : (estado.situacao === "concluido" ? "Último backup" : "Último pedido"), ativo() ? "andamento" : "neutro") : "");
            return `<li class="atb-marcavel${travada ? " atb-desabilitada" : ""}${destaque && ativo() ? " atb-atual" : ""}"><label>
                <input type="radio" name="bkpEmpresa" value="${esc(e.cnpj)}" ${destaque && ativo() ? "checked" : ""} ${travada ? "disabled" : ""}>
                <div class="atb-item-dados"><div class="atb-item-topo"><strong>${esc(e.nome)}</strong>${seloAtual}</div>
                <div class="atb-item-info">${info}</div></div></label></li>`;
        }).join("") || '<li class="atb-lista-vazia">Nenhuma empresa encontrada.</li>';
        ajustarAltura(ul);
    }

    /** Altura da lista para mostrar 5 empresas por vez. */
    const POR_VEZ = 5;
    function ajustarAltura(ul) {
        const itens = ul.children;
        if (!itens.length || ul.offsetParent === null) return;
        const css = getComputedStyle(ul);
        const extra = ["paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"].reduce((s, p) => s + (parseFloat(css[p]) || 0), 0);
        const primeiro = itens[0].getBoundingClientRect();
        const ultimo = itens[Math.min(POR_VEZ, itens.length) - 1].getBoundingClientRect();
        ul.style.maxHeight = `${Math.ceil(ultimo.bottom - primeiro.top + extra)}px`;
    }

    function desenhar() {
        desenharResumo();
        desenharBancos();
        desenharEmpresas();
    }

    /** Abre o download direto da API no iframe oculto (o navegador salva o .zip como qualquer download). */
    function baixar(endereco) {
        try { origemDownload = new URL(endereco, window.location.href).origin; } catch (e) { origemDownload = ""; }
        $("bkpDownload").src = "about:blank";
        $("bkpDownload").src = endereco;
    }

    /** Arquivo pronto: o download começa sozinho uma vez por backup (depois, pelo botão "Baixar o arquivo"). */
    function baixarQuandoPronto() {
        if (!estado || estado.situacao !== "pronto" || !estado.download) return;
        const marca = `backup_banco_baixou_${estado.id}`;
        try {
            if (window.sessionStorage.getItem(marca)) return;
            window.sessionStorage.setItem(marca, "S");
        } catch (e) { /* sem armazenamento: baixa assim mesmo */ }
        baixar(estado.download);
    }

    async function atualizarTela() {
        clearTimeout(temporizador);
        const r = await chamar(URL_.situacao);
        if (!r.ok) {
            avisar(r.dados.message || "Não foi possível consultar o backup. Tentando de novo…");
            if (aberto) temporizador = setTimeout(atualizarTela, INTERVALO_MS * 3);
            return false;
        }
        estado = r.dados;
        desenhar();
        baixarQuandoPronto();
        if (aberto) temporizador = setTimeout(atualizarTela, ativo() ? INTERVALO_MS : INTERVALO_PARADO_MS);
        return true;
    }

    async function iniciarBackup(empresa) {
        if (iniciando || ativo()) return;
        const outro = ocupados().get(empresa.cnpj);
        if (outro) {
            desenharEmpresas();
            avisar(`O backup de ${empresa.nome} está sendo feito por ${outro.usuario} desde as ${hora(outro.criado)}. Aguarde terminar para fazer outro.`);
            return;
        }
        const xlog = $("bkpXlog").checked;
        const sim = await confirmar(`Fazer o backup dos bancos de ${empresa.nome} (CNPJ ${empresa.cnpj}), ${xlog ? "com" : "sem"} o _xlog? Os bancos são `
            + "exportados para um .zip no servidor, um de cada vez; quando ficar pronto, o download começa e, ao terminar, o arquivo é apagado "
            + "do servidor. Em bancos grandes pode levar alguns minutos.", "Fazer backup");
        if (!sim) {
            desenharEmpresas();
            return;
        }
        iniciando = true;
        desenhar();
        const r = await chamar(URL_.iniciar, "POST", { cnpj: empresa.cnpj, xlog });
        iniciando = false;
        if (!r.ok) {
            // 409: o banco está com o backup de outro usuário (a mensagem diz quem) ou quem pede já tem um
            if (r.status === 409) await atualizarTela();
            else desenhar();
            avisar(r.dados.message || "Não foi possível iniciar o backup.");
            return;
        }
        estado = { ...r.dados, outros: (estado && estado.outros) || [] };
        desenhar();
        clearTimeout(temporizador);
        temporizador = setTimeout(atualizarTela, INTERVALO_MS);
    }

    abrir.addEventListener("click", () => {
        mostrarPainel(true);
        desenhar();
        atualizarTela();
    });
    $("bkpVoltar").addEventListener("click", () => mostrarPainel(false));
    $("bkpBaixar").addEventListener("click", () => {
        if (estado && estado.download) baixar(estado.download);
        setTimeout(atualizarTela, 1000);
    });

    $("bkpCancelar").addEventListener("click", async () => {
        const texto = {
            gerando: "A exportação é interrompida e o arquivo é apagado do servidor.",
            pronto: "O arquivo pronto é apagado do servidor sem ser baixado.",
            baixando: "O download é interrompido (o arquivo baixado fica incompleto) e o arquivo é apagado do servidor.",
        }[estado && estado.situacao] || "O backup é cancelado.";
        const sim = await confirmar(texto, "Cancelar backup");
        if (!sim) return;
        const r = await chamar(URL_.cancelar, "POST");
        if (!r.ok) avisar(r.dados.message || "Não foi possível cancelar.");
        atualizarTela();
    });

    // Escolher a empresa pede a confirmação e começa o backup
    $("bkpEmpresas").addEventListener("change", (ev) => {
        const opcao = ev.target.closest('input[type="radio"][name="bkpEmpresa"]');
        if (!opcao || !opcao.checked) return;
        const empresa = EMPRESAS.find((e) => e.cnpj === opcao.value);
        if (empresa) iniciarBackup(empresa);
    });

    // Escolha do _xlog lembrada neste navegador (só conveniência: sem ela, fica desmarcada)
    try { $("bkpXlog").checked = window.localStorage.getItem("backup_banco_xlog") === "S"; } catch (e) { /* sem armazenamento */ }
    $("bkpXlog").addEventListener("change", (ev) => {
        try { window.localStorage.setItem("backup_banco_xlog", ev.target.checked ? "S" : "N"); } catch (e) { /* sem armazenamento */ }
    });

    $("bkpBusca").addEventListener("input", (ev) => {
        busca = ev.target.value.trim();
        desenharEmpresas();
    });

    // Erro antes do envio (link vencido, mysqldump, banco...): a página do iframe, na API, manda a mensagem
    window.addEventListener("message", (ev) => {
        if (!origemDownload || ev.origin !== origemDownload || ev.source !== $("bkpDownload").contentWindow) return;
        if (!ev.data || typeof ev.data.backupErro !== "string") return;
        atualizarTela().then(() => avisar(ev.data.backupErro));
    });

    document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape" && !$("bkpConfirmar").hidden) $("bkpConfirmarNao").click();
    });

    let medida = null;
    window.addEventListener("resize", () => {
        clearTimeout(medida);
        medida = setTimeout(() => { if (aberto) ajustarAltura($("bkpEmpresas")); }, 150);
    });

    // Backup em andamento (pedido antes, nesta sessão): abre o painel direto para acompanhar e baixar
    chamar(URL_.situacao).then((r) => {
        if (r.ok && r.dados && ["gerando", "pronto", "baixando"].includes(r.dados.situacao) && !aberto && !escolha.hidden) {
            mostrarPainel(true);
            estado = r.dados;
            desenhar();
            baixarQuandoPronto();
            temporizador = setTimeout(atualizarTela, INTERVALO_MS);
        }
    });
}());
