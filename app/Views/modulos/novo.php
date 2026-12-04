<?php
/**
 * Tela inicial do Maestria ERP (GET modulos, Modulos::index).
 * Busca de telas: App\Libraries\MapaTelas (lida do menu lateral). Banner: App\Libraries\BannerXkey
 * (writable/banner_xkey.json). Notificações: rotas notificacoes/*. Comportamento em dist/js/pages/modulos_novo.js.
 */
$nomeCompleto = trim((string) ($usuario['nome'] ?? '')) ?: 'Usuário';
$primeiroNome = current(explode(' ', $nomeCompleto));
$iniciais = mb_strtoupper(mb_substr($primeiroNome, 0, 1) . (str_contains($nomeCompleto, ' ') ? mb_substr(strrchr($nomeCompleto, ' '), 1, 1) : ''));
$hora = (int) date('G');
$saudacao = $hora < 12 ? 'Bom dia' : ($hora < 18 ? 'Boa tarde' : 'Boa noite');
$meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
$dias = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
$hoje = $dias[(int) date('w')] . ', ' . date('j') . ' de ' . $meses[(int) date('n') - 1] . ' de ' . date('Y');
$versaoCss = @filemtime(FCPATH . 'dist/css/modulos_novo.css');
$versaoJs = @filemtime(FCPATH . 'dist/js/pages/modulos_novo.js');
?>
<!doctype html>
<html lang="pt-br"<?= atributos_tamanho_fonte() ?>>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <?= view('includes/tamanho_fonte_head') ?>
    <?= view('includes/tema_escuro') ?>
    <link rel="icon" href="<?= base_url('maestriatech-icone.png') ?>">
    <title>Início · Maestria ERP</title>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Poppins:400,500,600&display=swap">
    <link rel="stylesheet" href="<?= base_url('plugins/fontawesome-free/css/all.min.css') ?>">
    <link rel="stylesheet" href="<?= base_url('plugins/sweetalert2/sweetalert2.min.css') ?>">
    <link rel="stylesheet" href="<?= base_url('dist/css/modulos_novo.css') ?>?<?= $versaoCss ?>">
    <?php if (session()->getFlashdata('entrada_login')) : ?>
        <!-- Vindo do login: sem a transição entre páginas do navegador (View Transitions; Firefox não tem, e o Chrome
             pula quando a página demora a aparecer), a própria página faz a entrada (.entrada-login em modulos_novo.css) -->
        <script>
            (function () {
                var entrar = function () { document.documentElement.classList.add('entrada-login'); };
                if (!('onpagereveal' in window)) return entrar();
                window.addEventListener('pagereveal', function (e) { if (!e.viewTransition) entrar(); }, { once: true });
            })();
        </script>
    <?php endif ?>
    <script>
        (function(h, o, t, j, a, r) {
            h.hj = h.hj || function() { (h.hj.q = h.hj.q || []).push(arguments) };
            h._hjSettings = { hjid: 1070954, hjsv: 6 };
            a = o.getElementsByTagName('head')[0];
            r = o.createElement('script'); r.async = 1;
            r.src = t + h._hjSettings.hjid + j + h._hjSettings.hjsv;
            a.appendChild(r);
        })(window, document, 'https://static.hotjar.com/c/hotjar-', '.js?sv=');
        window.dataLayer = window.dataLayer || [];
        function gtag() { dataLayer.push(arguments); }
        gtag('js', new Date());
        gtag('config', 'UA-37564768-1');
        try { localStorage.setItem("x-access-token", <?= json_encode((string) session()->get('token')) ?>); } catch (e) {}
    </script>
    <script type="application/javascript" src="https://cdn.wts.chat/scripts/widget/v3/h-widget-min.js" data-widget="site-xkey-webchat-6f7394"></script>
</head>
<body>
<a class="pular" href="#busca_telas">Ir para a busca de telas</a>

<header class="topo">
    <div class="topo-interno">
        <a class="topo-logo" href="<?= base_url('modulos') ?>" aria-label="Maestria ERP, tela inicial">
            <img src="<?= base_url('imgs/maestriatech-logo.png') ?>" alt="MaestriaTech">
        </a>
        <?php if ($empresa_nome !== ''): ?>
            <span class="topo-empresa" title="Empresa do login"><i class="fas fa-building" aria-hidden="true"></i><?= esc($empresa_nome) ?></span>
        <?php endif ?>
        <nav class="topo-acoes" aria-label="Atalhos">
            <a class="topo-botao" href="https://maestriatech.com.br/" target="_blank" rel="noopener" title="Ajuda (abre em outra aba)">
                <i class="fas fa-question-circle" aria-hidden="true"></i><span class="rotulo-largo">Ajuda</span>
            </a>
            <button type="button" class="topo-botao" data-acao="alternar-tema" title="Tema claro ativo: clique para usar o tema escuro" aria-label="Tema claro ativo: clique para usar o tema escuro">
                <i class="fas fa-sun" aria-hidden="true"></i>
            </button>
            <button type="button" class="topo-botao" id="btn_ir_notificacoes" title="Notificações">
                <i class="far fa-bell" aria-hidden="true"></i><span class="rotulo-largo">Notificações</span>
                <span class="contador" id="topo_qtd_notificacoes" hidden></span>
            </button>
            <details class="menu-usuario">
                <summary class="topo-botao" aria-label="Menu do usuário">
                    <span class="avatar" aria-hidden="true"><?= esc($iniciais) ?></span>
                    <span class="rotulo-largo"><?= esc($primeiroNome) ?></span>
                    <i class="fas fa-chevron-down seta" aria-hidden="true"></i>
                </summary>
                <div class="menu-usuario-lista">
                    <div class="menu-usuario-nome">
                        <strong><?= esc($nomeCompleto) ?></strong>
                        <?php if ($empresa_nome !== ''): ?><small><?= esc($empresa_nome) ?></small><?php endif ?>
                    </div>
                    <?php if ($multi): ?>
                        <a href="<?= base_url('modulos/trocar_empresa') ?>"><i class="fas fa-exchange-alt" aria-hidden="true"></i>Trocar empresa</a>
                    <?php endif ?>
                    <button type="button" data-acao="tamanho-fonte"><i class="fas fa-text-height" aria-hidden="true"></i>Tamanho das letras</button>
                    <a href="<?= base_url('auth/logout') ?>" id="link_sair"><i class="fas fa-sign-out-alt" aria-hidden="true"></i>Sair</a>
                </div>
            </details>
        </nav>
    </div>
</header>

<?php $acessadoPor = session()->get('user_data')['acessado_por'] ?? null; ?>
<?php if (!empty($acessadoPor) && is_array($acessadoPor)): ?>
<div role="status" style="background:#fff3cd;color:#664d03;border-bottom:1px solid #ffecb5;font-size:.875rem">
    <div style="max-width:1280px;margin:0 auto;padding:10px 24px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px">
        <span>
            <i class="fas fa-user-secret" aria-hidden="true" style="margin-right:.35rem"></i>
            Acessando como <strong><?= esc($nomeCompleto) ?></strong>
            (sessão iniciada por <strong><?= esc((string) ($acessadoPor['nome'] ?? $acessadoPor['apelido'] ?? 'Supervisor')) ?></strong>).
            Alterações serão registradas no log em seu nome utilizando esta conta.
        </span>
        <a href="<?= base_url('auth/logout') ?>" style="color:#664d03;font-weight:600;text-decoration:underline;white-space:nowrap">
            <i class="fas fa-sign-out-alt" aria-hidden="true" style="margin-right:.25rem"></i>Sair desta conta
        </a>
    </div>
</div>
<?php endif ?>

<main class="pagina">
    <section class="abertura" aria-labelledby="titulo_saudacao">
        <p class="abertura-data"><?= esc($hoje) ?></p>
        <h1 id="titulo_saudacao"><?= $saudacao ?>, <?= esc($primeiroNome) ?></h1>
        <div class="busca" role="search">
            <label for="busca_telas" class="busca-rotulo">O que você quer fazer?</label>
            <div class="busca-campo">
                <i class="fas fa-search" aria-hidden="true"></i>
                <input type="search" id="busca_telas" autocomplete="off" spellcheck="false"
                       placeholder="Ex.: clientes, contas a receber"
                       role="combobox" aria-expanded="false" aria-controls="busca_resultados" aria-autocomplete="list">
                <kbd class="busca-atalho" aria-hidden="true">/</kbd>
            </div>
            <ul class="busca-resultados" id="busca_resultados" role="listbox" aria-label="Telas encontradas" hidden></ul>
        </div>
    </section>

    <div class="colunas">
        <div class="coluna-principal">
            <?php if ($banner): ?>
                <section class="banner<?= $banner['escuro'] ? ' banner-escuro' : '' ?>" id="banner_xkey" data-id="<?= esc($banner['id'], 'attr') ?>" data-dias="<?= (int) $banner['ocultar_dias'] ?>"
                         style="--banner-cor: <?= esc($banner['cor'], 'attr') ?>" aria-label="Divulgação MaestriaTech" hidden>
                    <div class="banner-midia" aria-hidden="true">
                        <?php if ($banner['imagem'] !== ''): ?>
                            <img src="<?= esc($banner['imagem'], 'attr') ?>" alt="">
                        <?php else: ?>
                            <i class="fas <?= esc($banner['icone'], 'attr') ?>"></i>
                        <?php endif ?>
                    </div>
                    <div class="banner-texto">
                        <?php if ($banner['selo'] !== ''): ?><span class="banner-selo"><?= esc($banner['selo']) ?></span><?php endif ?>
                        <h2><?= esc($banner['titulo']) ?></h2>
                        <?php if ($banner['texto'] !== ''): ?><p><?= esc($banner['texto']) ?></p><?php endif ?>
                        <?php if ($banner['botao_texto'] !== '' && $banner['botao_link'] !== ''): ?>
                            <a class="banner-botao" href="<?= esc($banner['botao_link'], 'attr') ?>"<?= $banner['externo'] ? ' target="_blank" rel="noopener"' : '' ?>>
                                <?= esc($banner['botao_texto']) ?> <i class="fas fa-arrow-right" aria-hidden="true"></i>
                            </a>
                        <?php endif ?>
                    </div>
                    <button type="button" class="banner-fechar" id="banner_fechar" title="Ocultar por <?= (int) $banner['ocultar_dias'] ?> dias" aria-label="Ocultar a divulgação por <?= (int) $banner['ocultar_dias'] ?> dias">
                        <i class="fas fa-times" aria-hidden="true"></i>
                    </button>
                </section>
            <?php endif ?>

            <section class="bloco" aria-labelledby="titulo_modulos">
                <div class="bloco-cabecalho">
                    <h2 id="titulo_modulos">Módulos</h2>
                </div>
                <div class="modulos">
                    <?php foreach ($modulos as $id => [$nome, $icone, $descricao]): ?>
                        <a class="modulo" href="<?= base_url('modulos/' . $id) ?>" data-modulo="<?= $id ?>">
                            <span class="modulo-icone" aria-hidden="true"><i class="fas <?= $icone ?>"></i></span>
                            <span class="modulo-nome"><?= esc($nome) ?></span>
                            <span class="modulo-descricao"><?= esc($descricao) ?></span>
                            <?php if (!empty($qtd_telas[$id])): ?>
                                <span class="modulo-qtd"><?= $qtd_telas[$id] ?> tela<?= $qtd_telas[$id] > 1 ? 's' : '' ?></span>
                            <?php endif ?>
                        </a>
                    <?php endforeach ?>
                </div>
                <div class="so-desktop">
                    <span class="so-desktop-titulo">Só no SAX desktop por enquanto:</span>
                    <?php foreach ($so_desktop as [$nome, $icone]): ?>
                        <span class="so-desktop-item"><i class="fas <?= $icone ?>" aria-hidden="true"></i><?= esc($nome) ?></span>
                    <?php endforeach ?>
                </div>
                <?php if (!empty($nao_contratados)): ?>
                    <div class="so-desktop">
                        <span class="so-desktop-titulo">Módulo não contratado (fale com a MaestriaTech):</span>
                        <?php foreach ($nao_contratados as [$nome, $icone]): ?>
                            <span class="so-desktop-item"><i class="fas <?= esc($icone, 'attr') ?>" aria-hidden="true"></i><?= esc($nome) ?></span>
                        <?php endforeach ?>
                    </div>
                <?php endif ?>
            </section>
            <section class="bloco" id="bloco_atalhos" aria-labelledby="titulo_atalhos">
                <div class="bloco-cabecalho">
                    <h2 id="titulo_atalhos">Seus atalhos</h2>
                    <div class="abas" role="tablist" aria-label="Atalhos">
                        <button type="button" role="tab" class="aba" id="aba_favoritos" aria-selected="true" aria-controls="lista_atalhos">Favoritos</button>
                        <button type="button" role="tab" class="aba" id="aba_recentes" aria-selected="false" aria-controls="lista_atalhos">Recentes</button>
                    </div>
                </div>
                <div id="lista_atalhos" role="tabpanel" class="atalhos"></div>
            </section>

        </div>

        <aside class="coluna-lateral">
            <section class="bloco" id="bloco_notificacoes" aria-labelledby="titulo_notificacoes" tabindex="-1">
                <div class="bloco-cabecalho">
                    <h2 id="titulo_notificacoes">Notificações</h2>
                    <button type="button" class="link-acao" id="notificacoes_todas_lidas" hidden>Marcar todas como lidas</button>
                </div>
                <div class="abas abas-cheias" role="tablist" aria-label="Filtro das notificações">
                    <button type="button" role="tab" class="aba" id="aba_nao_lidas" aria-selected="true" aria-controls="notificacoes_lista">Não lidas <span class="aba-qtd" id="qtd_nao_lidas">0</span></button>
                    <button type="button" role="tab" class="aba" id="aba_todas" aria-selected="false" aria-controls="notificacoes_lista">Todas</button>
                </div>
                <div class="notificacoes" id="notificacoes_lista" role="tabpanel" aria-live="polite">
                    <p class="vazio">Carregando…</p>
                </div>
            </section>

            <section class="bloco" aria-labelledby="titulo_suporte">
                <div class="bloco-cabecalho">
                    <h2 id="titulo_suporte">Precisa de ajuda?</h2>
                </div>
                <div class="suporte">
                    <button type="button" class="suporte-item" id="btn_webchat">
                        <i class="fas fa-comments" aria-hidden="true"></i>
                        <span><strong>WebChat</strong><small>Fale com o suporte MaestriaTech</small></span>
                        <span class="contador" id="suporte_qtd" hidden></span>
                    </button>
                    <a class="suporte-item" href="https://maestriatech.com.br/" target="_blank" rel="noopener">
                        <i class="fas fa-book-open" aria-hidden="true"></i>
                        <span><strong>Ajuda / Wiki</strong><small>Passo a passo das telas</small></span>
                    </a>
                    <a class="suporte-item" href="https://github.com/rustdesk/rustdesk/releases/download/1.5.3/rustdesk-1.5.3-x86_64.exe">
                        <img src="<?= base_url('imgs/rustdesk-logo.png') ?>" alt="" aria-hidden="true">
                        <span><strong>RustDesk</strong><small>Acesso remoto do suporte</small></span>
                    </a>
                    <a class="suporte-item" href="https://anydesk.com/pt/downloads/thank-you?dv=win_exe">
                        <img src="<?= base_url('imgs/any-logo.png') ?>" alt="" aria-hidden="true">
                        <span><strong>AnyDesk</strong><small>Acesso remoto alternativo</small></span>
                    </a>
                </div>
            </section>

            <section class="bloco" aria-labelledby="titulo_produtos">
                <div class="bloco-cabecalho">
                    <h2 id="titulo_produtos">Produtos MaestriaTech</h2>
                </div>
                <div class="produtos">
                    <a href="https://bi.xkeysti.com.br" target="_blank" rel="noopener"><i class="fas fa-chart-line" aria-hidden="true"></i>BI MaestriaTech</a>
                    <a href="https://recebimentos.xkeysti.com.br" target="_blank" rel="noopener"><i class="fas fa-money-bill-wave" aria-hidden="true"></i>Recebimentos</a>
                    <a href="https://xkeychat.xkeysti.com.br" target="_blank" rel="noopener"><i class="fas fa-comment-dots" aria-hidden="true"></i>MaestriaTech Chat</a>
                    <a href="https://seller.xkeysti.com.br" target="_blank" rel="noopener"><i class="fas fa-store" aria-hidden="true"></i>MaestriaTech Marketplace</a>
                    <span class="produto-breve" title="Em breve"><i class="fas fa-file-signature" aria-hidden="true"></i>Assinaturas <small>em breve</small></span>
                </div>
            </section>
        </aside>
    </div>
</main>

<footer class="rodape">
    <span>Maestria ERP · MaestriaTech</span>
    <a href="<?= base_url('modulos') ?>">Tela inicial atual</a>
</footer>

<!-- WebChat do suporte (mesmo widget da tela atual) -->
<button type="button" class="suporte-flutuante" id="btn_suporte_flutuante" title="Suporte técnico (WebChat)" aria-label="Abrir o WebChat do suporte">
    <i class="fas fa-headset" aria-hidden="true"></i>
    <span class="contador" id="suporte_flutuante_qtd" hidden></span>
</button>
<div id="webchatNotificationToast" class="webchat-toast" hidden title="Clique para abrir">
    <i class="fas fa-comment-dots" aria-hidden="true"></i>
    <div><strong>Suporte técnico</strong><span id="webchatToastText">Você tem uma nova mensagem!</span></div>
    <button type="button" id="btnCloseWebchatToast" aria-label="Fechar">&times;</button>
</div>
<div id="webchatMinimizedBar" class="webchat-minimizado" hidden title="Clique para abrir o WebChat">
    <span class="webchat-ponto"></span><i class="fas fa-comments" aria-hidden="true"></i>
    <span>Suporte WebChat</span>
    <span id="webchatMinimizedBadge" class="contador" hidden></span>
    <button type="button" id="btnCloseMinimizedBar" aria-label="Fechar o WebChat"><i class="fas fa-times" aria-hidden="true"></i></button>
</div>
<div id="webchatFloatingWrapper" class="webchat-janela" hidden>
    <div class="webchat-cabecalho">
        <span><span class="webchat-ponto"></span><i class="fas fa-headset" aria-hidden="true"></i> Suporte online</span>
        <span>
            <button type="button" id="btnMinimizeWebchat" title="Minimizar" aria-label="Minimizar"><i class="fas fa-minus" aria-hidden="true"></i></button>
            <button type="button" id="btnCloseWebchat" title="Fechar" aria-label="Fechar"><i class="fas fa-times" aria-hidden="true"></i></button>
        </span>
    </div>
    <div class="webchat-corpo" id="webchatFloatingBody">
        <iframe id="h-widget-iframe" title="WebChat do suporte" src="https://webchat.flw.chat/wc/w/site-xkey-webchat-6f7394" allow="microphone; camera; clipboard-write"></iframe>
    </div>
</div>

<script>
    // URL da API com a empresa logada e token-api-sax (lidos por dist/js/api_config.js; ver Empresa_helper.php)
    window.SAX_API = <?= json_encode(['url' => api_url_empresa(true), 'token' => api_token(), 'empresa' => empresa_cnpj()]) ?>;
    window.base_url = <?= json_encode(rtrim(base_url(), '/')) ?>;
    window.INICIO = <?= json_encode([
        'telas'   => $telas,
        'usuario' => (string) ($usuario['id'] ?? ''),
        'empresa' => empresa_cnpj(),
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) ?>;
</script>
<script src="<?= base_url('dist/js/api_config.js') ?>"></script>
<script src="<?= base_url('plugins/sweetalert2/sweetalert2.all.min.js') ?>"></script>
<script src="<?= base_url('dist/js/pages/modulos_novo.js') ?>?<?= $versaoJs ?>"></script>
<script src="<?= base_url('dist/js/helpers/tamanho_fonte.js') ?>?<?= @filemtime(FCPATH . 'dist/js/helpers/tamanho_fonte.js') ?>"></script>
<?php $erroPermissao = session()->getFlashdata('error_permissao'); ?>
<?php if (!empty($erroPermissao)): ?>
<script>
    document.addEventListener("DOMContentLoaded", function () {
        Swal.fire({ icon: 'error', title: 'Acesso Negado', html: <?= json_encode($erroPermissao) ?>, confirmButtonColor: '#1e1d3f', confirmButtonText: 'Entendi' });
    });
</script>
<?php endif ?>
</body>
</html>
