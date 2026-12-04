/*
 * Tela de login (auth/login): só apresentação — máscara do CNPJ, mostrar/ocultar senha, foco inicial, Enter,
 * "Acesso restrito" (campo modo=admin), a busca na escolha da empresa do Acesso restrito sem CNPJ e o campo
 * "mobile" que o Auth::check guarda na sessão.
 */
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);

    // Máscara 00.000.000/0000-00 (aceita letras nas 12 primeiras posições: CNPJ alfanumérico)
    function mascararCnpj(valor) {
        const c = valor.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14);
        const partes = [c.slice(0, 2), c.slice(2, 5), c.slice(5, 8), c.slice(8, 12), c.slice(12, 14)];
        let texto = partes[0];
        if (partes[1]) texto += '.' + partes[1];
        if (partes[2]) texto += '.' + partes[2];
        if (partes[3]) texto += '/' + partes[3];
        if (partes[4]) texto += '-' + partes[4];
        return texto;
    }

    // Mesmo critério do login antigo: abaixo de 990px o acesso é registrado como "mobile"
    function marcarCelular() {
        const mobile = $('mobile');
        if (mobile) mobile.value = window.innerWidth < 990 ? 'mobile' : '';
    }

    const reduzirMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // O texto antigo sobe e some; o novo entra de baixo (classes .texto-troca em login.css)
    function trocarTextos(restrito) {
        document.querySelectorAll('[data-normal][data-restrito]').forEach((el) => {
            const alvo = el.querySelector('span') || el;
            const texto = restrito ? el.dataset.restrito : el.dataset.normal;
            if (reduzirMovimento()) {
                alvo.textContent = texto;
                return;
            }
            alvo.classList.add('texto-troca', 'saindo');
            setTimeout(() => {
                alvo.textContent = texto;
                alvo.classList.replace('saindo', 'entrando');
                void alvo.offsetWidth; // aplica a posição de entrada antes de animar até o lugar
                alvo.classList.remove('entrando');
            }, 160);
        });
    }

    function acessoRestrito() {
        const modo = $('modo');
        const restrito = modo.value === '';
        modo.value = restrito ? 'admin' : '';
        document.body.classList.toggle('modo-restrito', restrito);
        const botao = $('btnAcessoRestrito');
        botao.setAttribute('aria-pressed', String(restrito));
        const cadeado = botao.querySelector('i');
        cadeado.className = restrito ? 'fas fa-unlock' : 'fas fa-lock';
        void cadeado.offsetWidth; // reinicia a animação a cada clique
        cadeado.classList.add('balancando');
        trocarTextos(restrito);
        const login = $('login');
        login.setAttribute('autocomplete', restrito ? 'email' : 'username');
        login.focus();
    }

    // Links que entram ou saem do Acesso restrito sem CNPJ (tela do CNPJ, login restrito e escolha da empresa):
    // o mesmo efeito do botão do login (cartão vermelho, textos e cadeado). A tela seguinte vem do modelo da página
    // (ou, sem ele, é buscada enquanto a faixa cresce) e, no instante em que a faixa vermelha completa, só o conteúdo
    // do cartão é trocado (sem recarregar a
    // página), numa transição cruzada: o conteúdo atual some por cima enquanto o novo já aparece e o cartão ajusta a
    // altura, sem intervalo entre os dois. Se a busca falhar, abre o link normalmente.
    const ESPERA_EFEITO = 520;  // limite para a faixa vermelha (.login-cartao::before, .45s em login.css)
    const TROCA = 260;          // transição cruzada e altura (.cartao-antigo e .cartao-entrando em login.css)

    const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

    // Fim da animação da faixa vermelha (transitionend do ::before), com um limite caso o evento não venha
    function fimDaFaixa(cartao) {
        if (!cartao || reduzirMovimento()) return Promise.resolve();
        return new Promise((resolve) => {
            const pronto = () => { cartao.removeEventListener('transitionend', aoTerminar); resolve(); };
            const aoTerminar = (e) => { if (e.pseudoElement === '::before' && e.propertyName === 'transform') pronto(); };
            cartao.addEventListener('transitionend', aoTerminar);
            setTimeout(pronto, ESPERA_EFEITO);
        });
    }

    // Tela seguinte já pronta na página (<template> em auth/login): troca na hora, sem esperar o servidor. O link
    // continua sendo chamado em segundo plano, só para a sessão guardar a etapa (o F5 mostra a mesma tela)
    function telaDoModelo(link, abrir) {
        const modelo = link.dataset.modelo && document.getElementById(link.dataset.modelo);
        if (!modelo) return null;
        fetch(link.href, { credentials: 'same-origin', redirect: 'manual' }).catch(() => { /* o POST do formulário refaz a etapa */ });
        const cartao = document.createElement('div');
        cartao.appendChild(modelo.content.cloneNode(true));
        return { cartao, classeTela: abrir ? 'login modo-restrito' : 'login', titulo: null };
    }

    async function buscarTela(url) {
        const resposta = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'text/html' } });
        if (!resposta.ok) throw new Error('HTTP ' + resposta.status);
        const doc = new DOMParser().parseFromString(await resposta.text(), 'text/html');
        const cartao = doc.querySelector('.login-cartao');
        if (!cartao) throw new Error('tela sem o cartão do login');
        return { cartao, classeTela: doc.querySelector('.login')?.className || 'login', titulo: doc.title };
    }

    async function trocarCartao(nova) {
        const cartao = document.querySelector('.login-cartao');
        const tela = document.querySelector('.login');
        const suave = !reduzirMovimento();
        // O título só entra na animação quando muda (ex.: "Acesso restrito" -> "Bem-vindo ao Maestria ERP")
        const tituloAtual = cartao.querySelector('h1')?.textContent.trim();
        const tituloNovo = nova.cartao.querySelector('h1')?.textContent.trim();
        const trocaTitulo = tituloAtual !== tituloNovo;

        // Cópia do conteúdo atual, por cima e no mesmo lugar, para sair enquanto o novo entra (sem ids repetidos;
        // com o mesmo título, a cópia dele fica invisível e o título de verdade não se mexe)
        let antigo = null;
        if (suave) {
            antigo = document.createElement('div');
            antigo.className = 'cartao-antigo';
            antigo.setAttribute('aria-hidden', 'true');
            antigo.innerHTML = cartao.innerHTML;
            antigo.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
            if (!trocaTitulo) antigo.querySelector('h1')?.style.setProperty('visibility', 'hidden');
        }

        const alturaAntes = cartao.offsetHeight;
        cartao.innerHTML = nova.cartao.innerHTML;
        if (tela) tela.className = nova.classeTela;
        if (nova.titulo) document.title = nova.titulo;
        iniciarCartao();
        if (!suave) return;

        const alturaDepois = cartao.offsetHeight;
        cartao.classList.toggle('cartao-troca-titulo', trocaTitulo);
        cartao.style.height = alturaAntes + 'px';
        cartao.classList.add('cartao-ajustando', 'cartao-entrando');
        cartao.appendChild(antigo);
        void cartao.offsetHeight; // aplica a altura antiga antes de animar
        cartao.style.height = alturaDepois + 'px';
        await esperar(TROCA);
        antigo.remove();
        cartao.style.height = '';
        cartao.classList.remove('cartao-ajustando', 'cartao-entrando', 'cartao-troca-titulo');
    }

    function ligarEfeitoRestrito() {
        const tela = document.querySelector('.login');
        document.querySelectorAll('a[data-efeito-restrito]').forEach((link) => {
            const abrir = link.dataset.efeitoRestrito === 'abrir';
            const cadeado = abrir ? link.querySelector('i') : null;

            link.addEventListener('click', async (e) => {
                // Ctrl/Shift/botão do meio abrem em outra aba como um link comum
                if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                if (link.dataset.indo) return;
                link.dataset.indo = '1';

                const pronta = telaDoModelo(link, abrir);
                const busca = pronta ? Promise.resolve(pronta) : buscarTela(link.href);
                const faixa = fimDaFaixa(document.querySelector('.login-cartao'));
                tela?.classList.toggle('modo-restrito', abrir);
                if (cadeado) {
                    link.classList.add('ativo');
                    cadeado.className = 'fas fa-unlock';
                    void cadeado.offsetWidth; // reinicia a animação
                    cadeado.classList.add('balancando');
                    trocarTextos(true);
                }

                try {
                    const [nova] = await Promise.all([busca, faixa]);
                    await trocarCartao(nova);
                } catch (erro) {
                    window.location.href = link.href;
                }
            });
        });
    }

    function ligarMostrarSenha() {
        document.querySelectorAll('[data-mostrar-senha]').forEach((botao) => {
            botao.addEventListener('click', () => {
                const campo = $(botao.dataset.mostrarSenha);
                const mostrar = campo.type === 'password';
                campo.type = mostrar ? 'text' : 'password';
                const texto = mostrar ? 'Ocultar senha' : 'Mostrar senha';
                botao.setAttribute('aria-label', texto);
                botao.title = texto;
                botao.setAttribute('aria-pressed', String(mostrar));
                botao.querySelector('i').className = mostrar ? 'far fa-eye-slash' : 'far fa-eye';
                campo.focus();
            });
        });
    }

    // Botão principal mostra que está enviando (sem bloquear o envio)
    function ligarEnvio(form, texto) {
        if (!form) return;
        const botaoOriginal = form.querySelector('.botao-principal')?.innerHTML;
        // Voltar pelo navegador (cache da página) devolve o botão ao normal
        window.addEventListener('pageshow', (e) => {
            const botao = form.querySelector('.botao-principal');
            if (e.persisted && botao) {
                botao.disabled = false;
                botao.removeAttribute('aria-busy');
                botao.innerHTML = botaoOriginal;
            }
        });
        form.addEventListener('submit', (e) => {
            const botao = form.querySelector('.botao-principal');
            if (!botao || e.submitter && e.submitter !== botao) return;
            setTimeout(() => {
                botao.setAttribute('aria-busy', 'true');
                botao.disabled = true;
                botao.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> ' + texto;
            }, 0);
        });
    }

    // Acesso restrito sem CNPJ: busca da empresa pelo nome (sem diferenciar acentos) ou pelo CNPJ, com ou sem máscara
    function ligarBuscaEmpresas() {
        const busca = $('buscaEmpresa');
        const lista = $('listaEmpresas');
        if (!busca || !lista) return;
        const semAcento = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        const itens = Array.from(lista.querySelectorAll('li')).map((li) => ({ li, texto: semAcento(li.dataset.busca || '') }));
        const qtd = $('qtdEmpresas');
        const vazia = $('listaEmpresasVazia');
        const total = Number(qtd?.dataset.total || itens.length);
        const plural = (n) => n + (n === 1 ? ' empresa' : ' empresas');

        busca.addEventListener('input', () => {
            const termos = semAcento(busca.value.trim()).split(/\s+/).filter(Boolean);
            let visiveis = 0;
            itens.forEach(({ li, texto }) => {
                // Cada palavra precisa aparecer; só números também procura nos dígitos do CNPJ
                const mostra = termos.every((t) => texto.includes(t) || (/^[\d./-]+$/.test(t) && texto.includes(t.replace(/\D/g, ''))));
                li.hidden = !mostra;
                if (mostra) visiveis++;
            });
            if (vazia) vazia.hidden = visiveis > 0;
            if (qtd) qtd.textContent = termos.length ? plural(visiveis) + ' de ' + total : plural(total);
        });

        // Enter na busca com uma única empresa visível entra nela
        busca.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            const unicas = itens.filter(({ li }) => !li.hidden);
            if (unicas.length === 1) unicas[0].li.querySelector('button').click();
        });

        // Empresa escolhida mostra que está entrando (o formulário segue com o cnpj do botão clicado)
        $('formEscolhaEmpresa')?.addEventListener('submit', (e) => {
            const botao = e.submitter;
            if (!botao) return;
            setTimeout(() => {
                lista.querySelectorAll('button').forEach((b) => { b.disabled = true; });
                botao.setAttribute('aria-busy', 'true');
                const seta = botao.querySelector('.empresa-opcao-seta');
                if (seta) seta.className = 'fas fa-spinner fa-spin empresa-opcao-seta';
            }, 0);
        });
        window.addEventListener('pageshow', (e) => {
            if (!e.persisted) return;
            lista.querySelectorAll('button').forEach((b) => { b.disabled = false; b.removeAttribute('aria-busy'); });
            lista.querySelectorAll('.empresa-opcao-seta').forEach((i) => { i.className = 'fas fa-chevron-right empresa-opcao-seta'; });
        });
    }

    // Foco inicial no primeiro campo vazio do formulário da tela
    function focoInicial() {
        const form = document.querySelector('.login-form');
        if (!form) return;
        const campos = Array.from(form.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not(:disabled)'));
        const alvo = campos.find((c) => !c.value) || campos[0];
        alvo?.focus();
    }

    // Liga os campos e botões do cartão; roda ao abrir a página e de novo quando o cartão é trocado
    // (Acesso restrito sem CNPJ, ver trocarCartao)
    function iniciarCartao() {
        marcarCelular();

        const cnpj = $('cnpj');
        if (cnpj) cnpj.addEventListener('input', () => { cnpj.value = mascararCnpj(cnpj.value); });

        $('btnAcessoRestrito')?.addEventListener('click', acessoRestrito);
        ligarEfeitoRestrito();
        ligarMostrarSenha();

        // Enter no usuário com a senha vazia passa para a senha; senão envia
        const login = $('login');
        const senha = $('password');
        if (login && senha) {
            login.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !senha.value) {
                    e.preventDefault();
                    senha.focus();
                }
            });
        }

        ligarEnvio($('formLogin'), 'Entrando...');
        ligarEnvio($('formEmpresa'), 'Conferindo...');
        ligarEnvio($('formRestrito'), 'Conferindo...');
        ligarEnvio($('formXkey'), 'Entrando...');
        ligarBuscaEmpresas();
        focoInicial();
    }

    document.addEventListener('DOMContentLoaded', () => {
        window.addEventListener('resize', marcarCelular);
        iniciarCartao();
    });
})();
