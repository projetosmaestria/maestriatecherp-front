/*
 * Tela de login (auth/login): só apresentação — máscara do CNPJ, mostrar/ocultar senha, foco inicial, Enter,
 * "Acesso restrito" (campo modo=admin) e o campo "mobile" que o Auth::check guarda na sessão.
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

    // Foco inicial no primeiro campo vazio do formulário da tela
    function focoInicial() {
        const form = document.querySelector('.login-form');
        if (!form) return;
        const campos = Array.from(form.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not(:disabled)'));
        const alvo = campos.find((c) => !c.value) || campos[0];
        alvo?.focus();
    }

    document.addEventListener('DOMContentLoaded', () => {
        marcarCelular();
        window.addEventListener('resize', marcarCelular);

        const cnpj = $('cnpj');
        if (cnpj) cnpj.addEventListener('input', () => { cnpj.value = mascararCnpj(cnpj.value); });

        $('btnAcessoRestrito')?.addEventListener('click', acessoRestrito);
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
        focoInicial();
    });
})();
