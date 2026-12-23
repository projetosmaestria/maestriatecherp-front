/*
 * Busca do menu lateral (templates/admin_sidebar.php).
 * Filtra o menu ao digitar: um menu que casa com a busca aparece com todos os submenus;
 * um submenu que casa aparece junto com o menu pai (ex.: "fornec" -> Cadastros > Fornecedores).
 * Vários termos podem ser combinados (ex.: "cad forn").
 * Teclado: Enter abre o primeiro resultado, setas percorrem os resultados e Esc limpa a busca.
 */
(function () {
    const campo = document.getElementById("menu_busca");
    const menu = document.querySelector(".nav-sidebar");
    if (!campo || !menu) return;

    const caixa = campo.closest(".menu-busca");
    const botaoLimpar = caixa.querySelector(".menu-busca-limpar");
    const avisoVazio = caixa.querySelector(".menu-busca-vazio");

    const normalizar = (texto) =>
        (texto || "")
            .normalize("NFD")
            .replace(/[̀-ͯ]/g, "")
            .toLowerCase()
            .replace(/\s+/g, " ")
            .trim();

    const rotulo = (li) => {
        const p = li.querySelector(":scope > .nav-link > p");
        return normalizar(p ? p.textContent : li.textContent);
    };

    // Índice montado uma vez: menus de primeiro nível e seus submenus
    const itens = Array.from(menu.querySelectorAll(":scope > .nav-item")).map((li) => {
        const nome = rotulo(li);
        const filhos = Array.from(li.querySelectorAll(":scope > .nav-treeview > .nav-item")).map((filho) => ({
            li: filho,
            texto: nome + " " + rotulo(filho),
        }));
        return { li, nome, filhos };
    });

    // Títulos de seção (ex.: "Cadastros" no menu de Vendas) e os menus de cada uma: a seção sem resultado some na busca
    const secoes = Array.from(menu.querySelectorAll(":scope > .nav-header")).map((titulo) => {
        const menus = [];
        for (let li = titulo.nextElementSibling; li && !li.classList.contains("nav-header"); li = li.nextElementSibling) {
            if (li.classList.contains("nav-item")) menus.push(li); // o menu também tem <script> entre os itens
        }
        return { titulo, menus };
    });

    const casa = (texto, termos) => termos.every((termo) => texto.includes(termo));

    function filtrar() {
        const termos = normalizar(campo.value).split(" ").filter(Boolean);
        const buscando = termos.length > 0;
        let encontrados = 0;

        menu.classList.toggle("menu-buscando", buscando);
        botaoLimpar.hidden = !buscando;

        itens.forEach(({ li, nome, filhos }) => {
            if (!buscando) {
                li.classList.remove("menu-busca-oculto", "menu-busca-aberto");
                filhos.forEach((f) => f.li.classList.remove("menu-busca-oculto"));
                return;
            }

            const paiCasa = casa(nome, termos);
            let filhosVisiveis = 0;
            filhos.forEach((f) => {
                const mostrar = paiCasa || casa(f.texto, termos);
                f.li.classList.toggle("menu-busca-oculto", !mostrar);
                if (mostrar) filhosVisiveis++;
            });

            const mostrarPai = paiCasa || filhosVisiveis > 0;
            li.classList.toggle("menu-busca-oculto", !mostrarPai);
            li.classList.toggle("menu-busca-aberto", filhos.length > 0 && filhosVisiveis > 0);
            if (mostrarPai) encontrados++;
        });

        secoes.forEach(({ titulo, menus }) => {
            titulo.classList.toggle("menu-busca-oculto", menus.every((li) => li.classList.contains("menu-busca-oculto")));
        });

        avisoVazio.hidden = !buscando || encontrados > 0;
    }

    // Links que levam a uma tela (os que só abrem/fecham um grupo ficam de fora)
    function resultados() {
        return Array.from(menu.querySelectorAll(".nav-link")).filter((link) => {
            if (link.closest(".menu-busca-oculto")) return false;
            const li = link.parentElement;
            return !li.querySelector(":scope > .nav-treeview");
        });
    }

    function limpar() {
        campo.value = "";
        filtrar();
        campo.focus();
    }

    campo.addEventListener("input", filtrar);

    campo.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            const primeiro = resultados()[0];
            if (campo.value.trim() && primeiro) primeiro.click();
        } else if (e.key === "ArrowDown") {
            const primeiro = resultados()[0];
            if (primeiro) {
                e.preventDefault();
                primeiro.focus();
            }
        } else if (e.key === "Escape" && campo.value) {
            e.preventDefault();
            limpar();
        }
    });

    menu.addEventListener("keydown", (e) => {
        if (!menu.classList.contains("menu-buscando")) return;
        if (!["ArrowDown", "ArrowUp", "Escape"].includes(e.key)) return;

        const links = resultados();
        const atual = links.indexOf(document.activeElement);
        if (atual === -1) return;
        e.preventDefault();

        if (e.key === "Escape") return limpar();
        if (e.key === "ArrowUp" && atual === 0) return campo.focus();

        const proximo = links[atual + (e.key === "ArrowDown" ? 1 : -1)];
        if (proximo) proximo.focus();
    });

    botaoLimpar.addEventListener("click", limpar);
})();
