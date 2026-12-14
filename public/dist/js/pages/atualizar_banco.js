/*
 * Atualizar banco de dados, na escolha da empresa do Acesso restrito (app/Views/auth/login.php): o botão troca a lista de
 * empresas pelo painel de atualização, no mesmo cartão (duas colunas quando cabem). À direita ficam as empresas da lista
 * do Acesso restrito para marcar (busca, "Marcar todas" e filtros); "Atualizar banco de dados" manda só as marcadas.
 *
 * Verificação: sempre que a lista é carregada (ao abrir o painel), a API confere em segundo plano quantas
 * versões faltam no banco de cada empresa; a empresa com o banco em dia aparece como "Banco atualizado" e não pode ser
 * marcada (nem a sem histórico de versões, que só o desktop atualiza). A empresa com erro (na verificação ou na última
 * atualização, ex.: timeout da API do cliente) pode ser marcada de novo para tentar outra vez. A atualização interrompe a
 * verificação, e cada empresa atualizada tem o resultado refeito.
 *
 * Parar: pede para parar depois do banco atual; depois disso (ou se a API avisa que a atualização está sem andamento) o
 * botão vira "Forçar parada", que encerra na hora a atualização presa e libera iniciar outra.
 *
 * A API central atualiza um banco de cada vez; durante a atualização a lista mostra o andamento das marcadas. O painel
 * consulta a situação a cada 2 segundos enquanto há verificação ou atualização em andamento (pelo front:
 * auth/restrito/atualizar_banco/*) e já abre ao carregar a tela quando há uma atualização em andamento.
 */
(function () {
    "use strict";

    const $ = (id) => document.getElementById(id);
    const painel = $("painelAtualizacao");
    const escolha = $("painelEscolha");
    const abrir = $("btnAtualizarBanco");
    if (!painel || !escolha || !abrir) return;

    const URL = {
        situacao: painel.dataset.urlSituacao, iniciar: painel.dataset.urlIniciar, parar: painel.dataset.urlParar, verificar: painel.dataset.urlVerificar,
    };
    let EMPRESAS = [];
    try { EMPRESAS = JSON.parse(painel.dataset.empresas || "[]"); } catch (e) { EMPRESAS = []; }
    const titulo = $("headForm");
    const subtitulo = $("subtituloEscolha");
    const textos = { titulo: titulo ? titulo.textContent : "", subtitulo: subtitulo ? subtitulo.innerHTML : "" };
    const raiz = document.querySelector(".login");
    const AVISO = "Ao atualizar o banco de dados, todas as empresas cadastradas no Maestria ERP serão atualizadas, antes de realizar este "
        + "procedimento consulte os desenvolvedores para confirmar que a api interna está atualizada e as externas também.";
    const INTERVALO_MS = 2000;
    // Andamento da atualização (empresas da atualização em curso)
    const SITUACOES = {
        aguardando: ["Aguardando", "neutro"],
        atualizando: ["Atualizando", "andamento"],
        atualizado: ["Atualizado", "ok"],
        ja_atualizado: ["Já em dia", "ok"],
        mesmo_banco: ["Mesmo banco", "neutro"],
        sem_historico: ["Sem histórico", "aviso"],
        erro: ["Erro", "erro"],
        parado: ["Parado", "neutro"],
    };
    const GRUPOS_ANDAMENTO = {
        feitas: ["atualizado", "ja_atualizado", "mesmo_banco"],
        erro: ["erro", "sem_historico"],
        faltam: ["aguardando", "atualizando", "parado"],
    };

    let estado = null;
    let filtro = "";
    let busca = "";
    let temporizador = null;
    let aberto = false;
    // Do clique em "Atualizar banco de dados" até a API responder (confirmação e conferência do acesso): botão travado
    let iniciando = false;
    let pedindoVerificacao = false;
    const marcadas = new Set();

    const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const semAcento = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const dataHora = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR") : "");
    const selo = (texto, tipo) => `<span class="atb-selo atb-selo-${tipo}">${esc(texto)}</span>`;
    const executando = () => !!estado && estado.situacao === "executando";
    const verificacao = () => (estado && estado.verificacao) || { situacao: "nenhuma", bancos: {} };
    const verificando = () => verificacao().situacao === "executando";
    const resultadoDe = (cnpj) => (verificacao().bancos || {})[cnpj] || null;
    // Banco em dia ou sem histórico de versões (só o desktop atualiza): não dá para marcar. A com erro (sem conexão,
    // timeout da API do cliente, versão que falhou...) pode ser marcada de novo para tentar outra vez
    const BLOQUEADAS = {
        em_dia: "Banco atualizado: não há versão pendente",
        sem_historico: "Sem histórico de versões: atualize pelo desktop",
    };
    // Depois de pedir para parar, ou com a atualização sem andamento, "Parar" vira "Forçar parada"
    const forcarParada = () => !!estado && executando() && !!(estado.parar || estado.travada);
    const podeMarcar = (cnpj) => {
        const v = resultadoDe(cnpj);
        return !(v && BLOQUEADAS[v.situacao]);
    };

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
        if (titulo) titulo.textContent = sim ? "Atualizar banco de dados" : textos.titulo;
        if (subtitulo) {
            if (sim) subtitulo.textContent = AVISO;
            else subtitulo.innerHTML = textos.subtitulo;
        }
        if (!sim) {
            clearTimeout(temporizador);
            $("atbConfirmar").hidden = true;
        }
    }

    /** Confirmação dentro do painel (a tela de login não carrega o SweetAlert). */
    function confirmar(texto, botao) {
        return new Promise((ok) => {
            $("atbConfirmarTexto").textContent = texto;
            $("atbConfirmarSim").textContent = botao;
            $("atbConfirmar").hidden = false;
            $("atbIniciar").hidden = true;
            $("atbParar").hidden = true;
            $("atbConfirmarSim").focus();
            const fechar = (resposta) => {
                $("atbConfirmar").hidden = true;
                $("atbConfirmarSim").onclick = null;
                $("atbConfirmarNao").onclick = null;
                desenharResumo();
                ok(resposta);
            };
            $("atbConfirmarSim").onclick = () => fechar(true);
            $("atbConfirmarNao").onclick = () => fechar(false);
        });
    }

    function avisar(mensagem) {
        $("atbResumo").innerHTML = `<span class="atb-erro">${esc(mensagem)}</span>`;
    }

    /** Linha da verificação no resumo: em andamento ou o resultado da última. */
    function textoVerificacao() {
        const v = verificacao();
        if (v.situacao === "executando") {
            return `<div class="atb-agora"><i class="fas fa-search" aria-hidden="true"></i> Verificando os bancos: ${v.feitas} de ${v.total}`
                + `${v.atual ? ` — <strong>${esc(v.atual.nome)}</strong>` : ""}. Já dá para marcar as empresas com versões pendentes.</div>`;
        }
        if (v.situacao === "nenhuma") return pedindoVerificacao ? '<div class="atb-item-detalhe">Iniciando a verificação dos bancos…</div>' : "";
        const conta = { em_dia: 0, pendente: 0, sem_historico: 0, erro: 0 };
        EMPRESAS.forEach((e) => { const r = resultadoDe(e.cnpj); if (r && conta[r.situacao] !== undefined) conta[r.situacao] += 1; });
        return `<div class="atb-item-detalhe">Bancos verificados${v.fim ? ` em ${esc(dataHora(v.fim))}` : ""}${v.ultima_versao ? ` (até a versão ${esc(v.ultima_versao)})` : ""}`
            + `${v.situacao === "parado" ? ", verificação interrompida pela atualização" : ""}:</div><div class="atb-selos">`
            + selo(`${conta.em_dia} banco(s) atualizado(s)`, "ok")
            + selo(`${conta.pendente} com versões pendentes`, "aviso")
            + selo(`${conta.sem_historico} sem histórico`, "aviso")
            + selo(`${conta.erro} com erro`, "erro")
            + "</div>";
    }

    function desenharResumo() {
        const s = estado;
        const emAndamento = executando();
        const confirmando = !$("atbConfirmar").hidden;
        const iniciar = $("atbIniciar");
        iniciar.hidden = emAndamento || confirmando;
        iniciar.disabled = iniciando || emAndamento || !marcadas.size;
        iniciar.querySelector("i").className = iniciando ? "fas fa-spinner fa-spin" : "fas fa-play";
        iniciar.querySelector("span").textContent = iniciando ? "Conferindo o acesso…" : "Atualizar banco de dados";
        $("atbParar").hidden = !emAndamento || confirmando;
        $("atbParar").disabled = false;
        $("atbParar").querySelector("span").textContent = forcarParada() ? "Forçar parada" : "Parar depois do banco atual";
        abrir.querySelector("span").textContent = emAndamento ? "Atualização do banco de dados em andamento" : "Atualizar banco de dados";

        if (!s || s.situacao === "nenhuma") {
            $("atbResumo").innerHTML = "Marque ao lado as empresas que vão ter o banco de dados atualizado (ou <strong>Marcar todas</strong>) "
                + "e clique em <strong>Atualizar banco de dados</strong>. As empresas com o banco atualizado ou sem histórico não podem ser marcadas; as com erro podem ser marcadas para tentar de novo."
                + textoVerificacao();
            $("atbBarra").hidden = true;
            $("atbAgora").hidden = true;
            return;
        }
        const c = s.contadores;
        const faltam = c.aguardando + (emAndamento && s.atual ? 1 : 0);
        const perc = c.empresas ? Math.round(((c.empresas - faltam) / c.empresas) * 100) : 0;
        const nomes = { executando: "Atualização em andamento", concluido: "Última atualização concluída", parado: "Última atualização parada", erro: "Última atualização interrompida por erro" };
        $("atbResumo").innerHTML = `<strong>${esc(nomes[s.situacao] || s.situacao)}</strong> — ${esc(s.usuario)}, ${esc(dataHora(s.inicio))}`
            + `${s.fim ? ` a ${esc(dataHora(s.fim))}` : ""}. ${c.empresas} empresa(s), até a versão <strong>${esc(s.ultima_versao)}</strong>.`
            + `${s.parar && emAndamento ? ' <span class="atb-erro">Vai parar depois do banco atual. Se não parar, use <strong>Forçar parada</strong>.</span>' : ""}`
            + `${s.travada && emAndamento ? ` <span class="atb-erro">Sem andamento desde ${esc(dataHora(s.ultimo_andamento))}: use <strong>Forçar parada</strong> para encerrar e atualizar de novo.</span>` : ""}`
            + '<div class="atb-selos">'
            + selo(`${c.atualizados} atualizada(s)`, "ok")
            + selo(`${c.ja_atualizados} já em dia`, "ok")
            + selo(`${c.mesmo_banco} mesmo banco`, "neutro")
            + selo(`${c.sem_historico} sem histórico`, "aviso")
            + selo(`${c.erros} com erro`, "erro")
            + selo(`${c.aguardando + c.parados} faltam`, "neutro")
            + "</div>"
            + `${s.erro ? `<div class="atb-erro">${esc(s.erro)}</div>` : ""}`
            + `${emAndamento ? "" : textoVerificacao()}`;
        $("atbBarra").hidden = !emAndamento;
        const barra = $("atbBarra").firstElementChild;
        barra.style.width = `${perc}%`;
        barra.textContent = `${perc}% de ${c.empresas}`;
        if (emAndamento && s.atual) {
            $("atbAgora").hidden = false;
            $("atbAgora").innerHTML = `<i class="fas fa-sync fa-spin" aria-hidden="true"></i> <strong>${esc(s.atual.nome)}</strong> — ${esc(s.atual.etapa)}`;
        } else {
            $("atbAgora").hidden = true;
        }
    }

    /** Detalhe da empresa no andamento da atualização. */
    function detalheAndamento(e) {
        if (e.situacao === "atualizando") return e.versao_atual ? `Aplicando a versão ${esc(e.versao_atual)}` : "";
        if (e.situacao === "mesmo_banco") return `Atualizado com ${esc(e.mesmo_banco_de)}`;
        if (e.erro) return `<span class="atb-erro">${esc(e.erro)}</span>`;
        if (e.situacao === "atualizado") return `${e.versoes_aplicadas} versão(ões), até a ${esc(e.ultima_aplicada)}${e.falhas_ignoradas ? ` · ${e.falhas_ignoradas} falha(s) ignorada(s), como no desktop` : ""}`;
        return "";
    }

    /** Selo e detalhe da empresa para marcar, pelo último resultado da verificação. */
    function situacaoParaMarcar(cnpj) {
        const v = resultadoDe(cnpj);
        if (!v) return { selo: selo(verificando() ? "Verificando…" : "Não verificado", "neutro"), grupo: "faltam", detalhe: "" };
        const faltam = v.pendentes === 1 ? `Falta a versão ${esc(v.primeira_pendente)}` : (v.pendentes > 1 ? `Faltam ${v.pendentes} versões, da ${esc(v.primeira_pendente)} à ${esc(v.ultima_pendente)}` : "");
        if (v.situacao === "em_dia") return { selo: selo("Banco atualizado", "ok"), grupo: "feitas", detalhe: "" };
        if (v.situacao === "pendente") return { selo: selo(`${v.pendentes} versão(ões) pendente(s)`, "aviso"), grupo: "faltam", detalhe: faltam };
        if (v.situacao === "sem_historico") return { selo: selo("Sem histórico", "aviso"), grupo: "erro", detalhe: esc(v.erro || "Atualize pelo desktop.") };
        return { selo: selo("Erro", "erro"), grupo: "erro", detalhe: `<span class="atb-erro">${esc(v.erro || "")}</span>${faltam ? ` · ${faltam}` : ""}` };
    }

    /** Empresas da coluna: durante a atualização, as que estão nela; fora dela, todas da lista para marcar. */
    function empresasDaLista() {
        if (executando()) {
            return estado.empresas.map((e) => ({
                ...e, marcavel: false,
                grupo: Object.keys(GRUPOS_ANDAMENTO).find((g) => GRUPOS_ANDAMENTO[g].includes(e.situacao)) || "",
            }));
        }
        return EMPRESAS.map((e) => {
            const v = resultadoDe(e.cnpj) || {};
            return { ...e, prefixo: v.prefixo, servidor: v.servidor, marcavel: true, habilitada: podeMarcar(e.cnpj), ...situacaoParaMarcar(e.cnpj) };
        });
    }

    function visiveis() {
        const termos = semAcento(busca).split(/\s+/).filter(Boolean);
        return empresasDaLista().filter((e) => {
            if (filtro && e.grupo !== filtro) return false;
            const texto = semAcento(`${e.nome} ${e.cnpj}`);
            return termos.every((t) => texto.includes(t) || (/^[\d./-]+$/.test(t) && texto.includes(t.replace(/\D/g, ""))));
        });
    }

    function atualizarMarcarTodas(lista) {
        const marcaveis = lista.filter((e) => e.marcavel && e.habilitada);
        const marcadasVisiveis = marcaveis.filter((e) => marcadas.has(e.cnpj)).length;
        $("atbMarcarTodas").disabled = !marcaveis.length;
        $("atbMarcarTodas").checked = marcaveis.length > 0 && marcadasVisiveis === marcaveis.length;
        $("atbMarcarTodas").indeterminate = marcadasVisiveis > 0 && marcadasVisiveis < marcaveis.length;
        $("atbQtdMarcadas").textContent = `${marcadas.size} de ${EMPRESAS.length} marcada(s)`;
    }

    function desenharEmpresas() {
        // Empresa que ficou em dia, com erro ou sem histórico deixa de estar marcada
        [...marcadas].forEach((c) => { if (!podeMarcar(c)) marcadas.delete(c); });
        const lista = visiveis();
        const modoMarcar = !executando();
        $("atbMarcar").hidden = !modoMarcar;
        if (modoMarcar) atualizarMarcarTodas(lista);
        $("atbEmpresas").innerHTML = lista.map((e) => {
            const info = [e.cnpj, e.externo ? "servidor próprio" : "servidor MaestriaTech", e.prefixo ? `banco ${e.prefixo}` : "", e.servidor || ""].filter(Boolean).map(esc).join(" · ");
            if (!e.marcavel) {
                const [nome, tipo] = SITUACOES[e.situacao] || [e.situacao, "neutro"];
                const detalhe = detalheAndamento(e);
                return `<li class="${e.situacao === "atualizando" ? "atb-atual" : ""}">
                    <div class="atb-item-topo"><strong>${esc(e.nome)}</strong>${selo(nome, tipo)}</div>
                    <div class="atb-item-info">${info}</div>${detalhe ? `<div class="atb-item-detalhe">${detalhe}</div>` : ""}</li>`;
            }
            const titulo = e.habilitada ? "" : ` title="${esc(BLOQUEADAS[(resultadoDe(e.cnpj) || {}).situacao] || "")}"`;
            return `<li class="atb-marcavel${e.habilitada ? "" : " atb-desabilitada"}"${titulo}><label>
                <input type="checkbox" data-cnpj="${esc(e.cnpj)}" ${marcadas.has(e.cnpj) ? "checked" : ""} ${e.habilitada ? "" : "disabled"}>
                <div class="atb-item-dados"><div class="atb-item-topo"><strong>${esc(e.nome)}</strong>${e.selo}</div>
                <div class="atb-item-info">${info}</div>${e.detalhe ? `<div class="atb-item-detalhe">${e.detalhe}</div>` : ""}</div></label></li>`;
        }).join("") || '<li class="atb-lista-vazia">Nenhuma empresa encontrada.</li>';
        const ul = $("atbEmpresas");
        ajustarAltura(ul);
        // Acompanha a empresa em andamento rolando só a lista (não a página)
        const atual = ul.querySelector(".atb-atual");
        if (atual && !filtro && !busca) {
            const topo = atual.offsetTop - ul.offsetTop;
            if (topo < ul.scrollTop || topo + atual.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = Math.max(0, topo - 8);
        }
    }

    /** Altura da lista para mostrar 5 empresas por vez (os itens têm alturas diferentes: mede os 5 primeiros). */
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
        desenharEmpresas();
    }

    async function atualizarTela() {
        clearTimeout(temporizador);
        const r = await chamar(URL.situacao);
        if (!r.ok) {
            avisar(r.dados.message || "Não foi possível consultar a atualização. Tentando de novo…");
            if (aberto) temporizador = setTimeout(atualizarTela, INTERVALO_MS * 3);
            return false;
        }
        estado = r.dados;
        desenhar();
        if (aberto && (executando() || verificando())) temporizador = setTimeout(atualizarTela, INTERVALO_MS);
        return true;
    }

    /** Pede a verificação dos bancos (em segundo plano na API). */
    async function verificarBancos() {
        if (pedindoVerificacao || executando() || verificando()) return;
        pedindoVerificacao = true;
        desenharResumo();
        const r = await chamar(URL.verificar, "POST");
        pedindoVerificacao = false;
        if (!r.ok) {
            desenharResumo();
            avisar(r.dados.message || "Não foi possível verificar os bancos.");
            return;
        }
        estado = r.dados;
        desenhar();
        atualizarTela();
    }


    abrir.addEventListener("click", async () => {
        mostrarPainel(true);
        desenhar();
        // A lista carregada sempre confere os bancos (sem atualização nem verificação em andamento)
        if (await atualizarTela()) verificarBancos();
    });
    $("atbVoltar").addEventListener("click", () => mostrarPainel(false));

    $("atbIniciar").addEventListener("click", async () => {
        if (iniciando || executando() || !marcadas.size) return;
        iniciando = true;
        const n = marcadas.size;
        const sim = await confirmar(`Será realizada a atualização do banco de dados com as versões que estão faltando no banco ${n === EMPRESAS.length ? `de todas as ${n} empresas` : `da(s) ${n} empresa(s) marcada(s)`}, `
            + "uma de cada vez. A atualização continua mesmo se você sair da tela.", "Atualizar banco de dados");
        if (!sim) {
            iniciando = false;
            desenharResumo();
            return;
        }
        desenharResumo();
        $("atbResumo").textContent = "Conferindo o acesso e buscando os scripts…";
        const r = await chamar(URL.iniciar, "POST", { cnpjs: [...marcadas] });
        iniciando = false;
        if (!r.ok) {
            desenharResumo();
            avisar(r.dados.message || "Não foi possível iniciar a atualização.");
            return;
        }
        filtro = "";
        busca = "";
        $("atbBusca").value = "";
        document.querySelectorAll("#atbFiltros button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filtro === "")));
        estado = r.dados;
        atualizarTela();
    });

    $("atbParar").addEventListener("click", async () => {
        const forcar = forcarParada();
        const sim = forcar
            ? await confirmar("A atualização é encerrada agora e as empresas que não terminaram ficam como paradas; o comando que estiver rodando no banco não é desfeito e a versão dele entra na próxima atualização. Depois já dá para atualizar de novo.", "Forçar parada")
            : await confirmar("O banco que está sendo atualizado termina; as empresas seguintes ficam como paradas.", "Parar");
        if (!sim) return;
        const r = await chamar(URL.parar, "POST", forcar ? { forcar: true } : null);
        if (!r.ok) avisar(r.dados.message || "Não foi possível parar.");
        atualizarTela();
    });

    // Marcar uma empresa
    $("atbEmpresas").addEventListener("change", (ev) => {
        const caixa = ev.target.closest('input[type="checkbox"][data-cnpj]');
        if (!caixa) return;
        if (caixa.checked && podeMarcar(caixa.dataset.cnpj)) marcadas.add(caixa.dataset.cnpj);
        else marcadas.delete(caixa.dataset.cnpj);
        desenharResumo();
        atualizarMarcarTodas(visiveis());
    });

    // Marcar todas: as que estão na lista (com a busca e o filtro aplicados) e que podem ser atualizadas
    $("atbMarcarTodas").addEventListener("change", (ev) => {
        visiveis().filter((e) => e.marcavel && e.habilitada).forEach((e) => (ev.target.checked ? marcadas.add(e.cnpj) : marcadas.delete(e.cnpj)));
        desenhar();
    });

    $("atbBusca").addEventListener("input", (ev) => {
        busca = ev.target.value.trim();
        desenharEmpresas();
    });

    $("atbFiltros").addEventListener("click", (ev) => {
        const botao = ev.target.closest("button");
        if (!botao) return;
        filtro = botao.dataset.filtro || "";
        document.querySelectorAll("#atbFiltros button").forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
        desenharEmpresas();
    });

    document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape" && !$("atbConfirmar").hidden) $("atbConfirmarNao").click();
    });

    // Outra largura muda a quebra dos nomes: mede de novo as 5 empresas
    let medida = null;
    window.addEventListener("resize", () => {
        clearTimeout(medida);
        medida = setTimeout(() => { if (aberto) ajustarAltura($("atbEmpresas")); }, 150);
    });

    // Atualização já em andamento (iniciada antes, nesta sessão): abre o painel direto
    chamar(URL.situacao).then((r) => {
        if (r.ok && r.dados && r.dados.situacao === "executando") {
            mostrarPainel(true);
            estado = r.dados;
            desenhar();
            temporizador = setTimeout(atualizarTela, INTERVALO_MS);
        }
    });
}());
