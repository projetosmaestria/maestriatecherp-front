/*
 * Painel de prévia do registro nas listagens: abre ao lado da grid (por cima em telas médias e em tela cheia no
 * celular) com os dados mais usados, sem sair da listagem. A tela informa como carregar e desenhar o conteúdo;
 * o painel cuida de abrir/fechar, do esqueleto enquanto carrega, de descartar respostas antigas quando o usuário
 * navega rápido e de lembrar (por aba) se estava aberto e em qual registro.
 *
 * const painel = criarPainelDetalhe({
 *   chave: "clientes",                          // sessionStorage: painel aberto e registro
 *   carregar: (id) => Promise<dados>,            // rejeita com { status, mensagem } para mostrar o aviso
 *   desenhar: (dados) => ({ titulo, subtitulo, corpo, rodape }),   // HTML (já escapado pela tela)
 *   aoFechar: () => {},                          // ex.: tirar o destaque da linha
 * });
 * painel.abrir(id) / painel.fechar() / painel.aberto() / painel.atual() / painel.salvo()
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function criarPainelDetalhe({ chave, carregar, desenhar, aoFechar }) {
    const $painel = $(`
        <aside class="painel-detalhe" role="complementary" aria-label="Prévia do registro" aria-hidden="true" tabindex="-1">
            <div class="painel-detalhe-topo">
                <div style="min-width:0"><div class="grid-titulo pd-titulo"></div><div class="grid-subtitulo pd-subtitulo"></div></div>
                <button type="button" class="btn btn-sm btn-light border btn-fechar-detalhe" title="Fechar a prévia (Esc)" aria-label="Fechar a prévia"><i class="fas fa-times"></i></button>
            </div>
            <div class="painel-detalhe-corpo" aria-live="polite"></div>
            <div class="painel-detalhe-rodape"></div>
        </aside>`).appendTo("body");
    let idAtual = null;
    let pedido = 0;

    // O topo acompanha a altura real da barra superior
    const ajustarTopo = () => document.documentElement.style.setProperty("--painel-detalhe-topo", `${$(".main-header").outerHeight() || 57}px`);
    ajustarTopo();
    $(window).on("resize", ajustarTopo);

    // A área da grid muda de largura ao abrir/fechar (a partir de 1200px), sem a janela mudar: as grids visíveis
    // (DataTables responsivo) são reorganizadas depois da transição
    let temporizadorLayout = null;
    const avisarLayout = () => {
        clearTimeout(temporizadorLayout);
        temporizadorLayout = setTimeout(() => {
            if (!$.fn.dataTable) return;
            const grids = $.fn.dataTable.tables({ visible: true, api: true });
            grids.columns.adjust();
            if (grids.responsive) grids.responsive.recalc();
        }, 220);
    };

    const guardar = () => {
        try { sessionStorage.setItem(`painel_detalhe_${chave}`, JSON.stringify(idAtual === null ? null : { id: idAtual })); } catch (e) { /* armazenamento indisponível */ }
    };

    function esqueleto() {
        $painel.find(".pd-titulo").html('<div class="pd-esqueleto" style="width:70%"></div>');
        $painel.find(".pd-subtitulo").html('<div class="pd-esqueleto" style="width:45%"></div>');
        $painel.find(".painel-detalhe-corpo").html(Array.from({ length: 8 }, (_, i) => `<div class="pd-esqueleto" style="width:${[90, 60, 80, 50, 85, 70, 40, 75][i]}%"></div>`).join(""));
        $painel.find(".painel-detalhe-rodape").html("");
    }

    async function abrir(id) {
        idAtual = String(id);
        guardar();
        const meu = ++pedido;
        esqueleto();
        if (!$("body").hasClass("com-painel-detalhe")) avisarLayout();
        $painel.addClass("aberto").attr("aria-hidden", "false");
        $("body").addClass("com-painel-detalhe");
        try {
            const dados = await carregar(idAtual);
            if (meu !== pedido) return;
            const html = desenhar(dados);
            $painel.find(".pd-titulo").html(html.titulo || "");
            $painel.find(".pd-subtitulo").html(html.subtitulo || "");
            $painel.find(".painel-detalhe-corpo").html(html.corpo || "");
            $painel.find(".painel-detalhe-rodape").html(html.rodape || "");
        } catch (erro) {
            if (meu !== pedido) return;
            $painel.find(".pd-titulo").text("Não foi possível abrir a prévia");
            $painel.find(".pd-subtitulo").text("");
            // 403 traz o caminho da permissão em HTML da própria API
            const mensagem = erro && erro.mensagem ? (erro.status === 403 ? erro.mensagem : escapar(erro.mensagem)) : "Tente novamente em instantes.";
            $painel.find(".painel-detalhe-corpo").html(`<div class="alert alert-warning mt-3 mb-0">${mensagem}</div>`);
        }
    }

    function fechar() {
        pedido++;
        idAtual = null;
        guardar();
        $painel.removeClass("aberto").attr("aria-hidden", "true");
        $("body").removeClass("com-painel-detalhe");
        avisarLayout();
        $painel.trigger("painel:fechado");
        if (aoFechar) aoFechar();
    }

    $painel.on("click", ".btn-fechar-detalhe", fechar);

    function salvo() {
        try { return (JSON.parse(sessionStorage.getItem(`painel_detalhe_${chave}`) || "null") || {}).id || null; } catch (e) { return null; }
    }

    return { abrir, fechar, aberto: () => idAtual !== null, atual: () => idAtual, salvo, elemento: $painel };
}

/**
 * Liga a prévia à grid da listagem (padrão das telas com prévia): clique na linha abre a prévia, duplo clique ou
 * Enter abre o registro, ↑/↓ percorre os registros (troca de página nas pontas), Esc fecha, a linha da prévia fica
 * em destaque e, ao voltar para a tela, a prévia reabre no último registro visto.
 *
 * ligarPreviaGrid({ painel, container: "#datatable-list-x", grid: "#datatable-x", tabela: () => tabela, abrir: (codigo) => {...} })
 * chaveLinha (opcional): código do registro a partir dos dados da linha (padrão: a coluna 0); vazio = a linha não
 * tem prévia e o clique segue para a tela (ex.: visões agrupadas da Lucratividade de pedidos).
 */
export function ligarPreviaGrid({ painel, container, grid, tabela, abrir, chaveLinha = (d) => d[0] }) {
    const chaveDe = (d) => (d ? chaveLinha(d) : null);
    const temChave = (c) => c !== null && c !== undefined && c !== "";
    const codigosDaPagina = () => tabela().rows({ page: "current" }).data().toArray().map(chaveDe).filter(temChave).map(String);
    const destacar = (codigo) => {
        $(`${grid} tbody tr`).removeClass("linha-ativa");
        if (codigo === null || !tabela()) return;
        tabela().rows({ page: "current" }).every(function () {
            if (String(chaveDe(this.data())) === String(codigo)) $(this.node()).addClass("linha-ativa");
        });
    };
    const mostrar = (codigo) => { destacar(codigo); painel.abrir(codigo); };
    painel.elemento.on("painel:fechado", () => destacar(null));
    // célula da caixa de seleção (coluna 0) e o ícone "+" do responsivo não abrem a prévia
    const ehCaixa = (td) => !!td && (td.classList.contains("dt-checkboxes-cell") || !!td.querySelector('input[type="checkbox"]'));
    const noIconeMais = (e, td) => {
        if (!td || !td.classList.contains("dtr-control")) return false;
        return e.clientX - td.getBoundingClientRect().left <= (parseFloat(getComputedStyle(td).paddingLeft) || 0);
    };
    const linhaDoEvento = (e, el) => {
        const td = $(e.target).closest("td")[0];
        if (ehCaixa(td) || noIconeMais(e, td) || $(e.target).closest("a, button, input, .dropdown-menu").length) return null;
        return tabela().row(el).data();
    };

    // O primeiro clique abre a prévia e a grid muda de lugar: o segundo clique do duplo clique pode cair em outra linha,
    // fora da grid ou na própria prévia. Vale a linha do primeiro
    let clicada = null;
    const clicar = (codigo) => {
        clicada = codigo;
        mostrar(codigo);
        painel.elemento[0].focus({ preventScroll: true });
    };
    const segundoClique = (e) => {
        if (clicada === null) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dblclick") { const codigo = clicada; clicada = null; abrir(codigo); }
    };
    document.addEventListener("click", (e) => { if (e.detail === 2) segundoClique(e); else clicada = null; }, true);
    document.addEventListener("dblclick", segundoClique, true);

    // No celular o "+" do responsivo fica na primeira coluna visível, que em várias telas é a do nome: só o ícone
    // mostra as colunas escondidas; tocar no resto da célula abre a prévia (sem deixar o responsivo expandir a linha)
    $(container)[0]?.addEventListener("click", (e) => {
        const td = e.target.closest?.("td.dtr-control");
        if (!td || ehCaixa(td) || !td.closest(grid) || noIconeMais(e, td)) return;
        const dados = linhaDoEvento(e, td.parentNode);
        if (!dados || !temChave(chaveDe(dados))) return;
        e.stopPropagation();
        clicar(chaveDe(dados));
    }, true);

    $(container).on("click", `${grid} tbody tr`, function (e) {
        const dados = linhaDoEvento(e, this);
        if (!dados || !temChave(chaveDe(dados))) return;
        clicar(chaveDe(dados));
    });

    let irPara = null;
    $(container).on("draw.dt", grid, () => {
        destacar(painel.atual());
        if (!irPara) return;
        const codigos = codigosDaPagina();
        if (codigos.length) mostrar(irPara === "primeiro" ? codigos[0] : codigos[codigos.length - 1]);
        irPara = null;
    });
    $(document).on("keydown", (e) => {
        if (!painel.aberto() || $(e.target).closest(".modal, .swal2-container, .select2-container").length) return;
        if (e.key === "Escape") return painel.fechar();
        if ($(e.target).closest("input, textarea, select").length) return;
        if (e.key === "Enter") return abrir(painel.atual());
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        const t = tabela();
        const codigos = codigosDaPagina();
        const i = codigos.indexOf(String(painel.atual()));
        const proximo = e.key === "ArrowDown" ? i + 1 : i - 1;
        if (proximo >= 0 && proximo < codigos.length) return mostrar(codigos[proximo]);
        const info = t.page.info();
        if (e.key === "ArrowDown" && info.page < info.pages - 1) { irPara = "primeiro"; t.page("next").draw("page"); }
        if (e.key === "ArrowUp" && info.page > 0) { irPara = "ultimo"; t.page("previous").draw("page"); }
    });
    if (painel.salvo()) mostrar(painel.salvo());
    return { mostrar, destacar };
}
