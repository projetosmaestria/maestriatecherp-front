<?= $this->extend('templates/login_template') ?>
<?= $this->section('content') ?>
<?php
/**
 * Tela de login (Auth::index). Três passos, conforme a situação:
 *   1. várias empresas sem empresa guardada: CNPJ (POST auth/empresa);
 *   2. troca obrigatória da senha (vencida ou primeiro acesso): POST auth/trocar_senha;
 *   3. usuário e senha (POST auth/check), com "Acesso restrito" (modo=admin) e "Trocar empresa".
 * O painel lateral (só no desktop) mostra a divulgação da XKEY (App\Libraries\BannerXkey, o mesmo banner da tela
 * inicial) ou, sem banner, uma apresentação do SAX Web.
 */
$validacao = session()->getFlashdata('validation');
$erro = session()->getFlashdata('error');
$saiu = ($_GET['access'] ?? '') === 'out';
$passoCnpj = !empty($multi_empresa) && empty($empresa);
$troca = $passoCnpj ? null : session()->get('troca_senha');
$banner = \App\Libraries\BannerXkey::atual();
$whatsapp = 'https://api.whatsapp.com/send?phone=554431234653';
?>
<div class="login">

    <aside class="login-lado<?= $banner && !$banner['escuro'] ? ' login-lado-claro' : '' ?>"
           style="--lado-cor: <?= esc($banner['cor'] ?? '#375265', 'attr') ?>" aria-label="Divulgação XKEY">
        <img class="login-lado-logo" src="<?= base_url('imgs/xkey-01.png') ?>" alt="XKEY Soluções em Tecnologia da Informação">
        <div class="login-lado-conteudo">
            <?php if ($banner): ?>
                <?php if ($banner['selo'] !== ''): ?><span class="login-lado-selo"><?= esc($banner['selo']) ?></span><?php endif ?>
                <?php if ($banner['imagem'] !== ''): ?>
                    <img class="login-lado-imagem" src="<?= esc($banner['imagem'], 'attr') ?>" alt="">
                <?php else: ?>
                    <span class="login-lado-icone" aria-hidden="true"><i class="fas <?= esc($banner['icone'], 'attr') ?>"></i></span>
                <?php endif ?>
                <h2><?= esc($banner['titulo']) ?></h2>
                <?php if ($banner['texto'] !== ''): ?><p><?= esc($banner['texto']) ?></p><?php endif ?>
                <?php if ($banner['botao_texto'] !== '' && $banner['botao_link'] !== ''): ?>
                    <a class="login-lado-botao" href="<?= esc($banner['botao_link'], 'attr') ?>" target="_blank" rel="noopener">
                        <?= esc($banner['botao_texto']) ?> <i class="fas fa-arrow-right" aria-hidden="true"></i>
                    </a>
                <?php endif ?>
            <?php else: ?>
                <span class="login-lado-selo">SAX Web</span>
                <h2>A gestão da sua empresa, de onde você estiver</h2>
                <ul class="login-lado-lista">
                    <li><i class="fas fa-chart-line" aria-hidden="true"></i>Vendas, compras, financeiro e produção no navegador</li>
                    <li><i class="fas fa-key" aria-hidden="true"></i>A mesma senha do SAX desktop e do aplicativo</li>
                    <li><i class="fas fa-headset" aria-hidden="true"></i>Suporte da equipe XKEY quando precisar</li>
                </ul>
            <?php endif ?>
        </div>
        <address class="login-lado-contato">
            Av. Carneiro Leão, 294 - Sala 302 - Zona 01 · Maringá/PR · CEP 87014-010<br>
            Tel. (44) 3026-0038 · <a href="https://www.xkeysti.com.br" target="_blank" rel="noopener">www.xkeysti.com.br</a> ·
            <a href="mailto:contato@xkeysti.com.br">contato@xkeysti.com.br</a>
        </address>
    </aside>

    <main class="login-principal">
        <header class="login-topo">
            <img class="login-topo-logo" src="<?= base_url('imgs/xkey-01.png') ?>" alt="XKEY">
            <nav class="login-atalhos" aria-label="Ajuda">
                <a href="https://www.xkeysti.com.br/wiki/" target="_blank" rel="noopener" title="Ajuda / Wiki (abre em outra aba)">
                    <i class="fas fa-question-circle" aria-hidden="true"></i>Ajuda
                </a>
                <a href="<?= $whatsapp ?>" target="_blank" rel="noopener" title="Suporte técnico pelo WhatsApp (abre em outra aba)">
                    <i class="fab fa-whatsapp" aria-hidden="true"></i>Suporte
                </a>
            </nav>
        </header>

        <section class="login-cartao" aria-labelledby="headForm">

            <?php if ($passoCnpj) : ?>
                <!-- Várias empresas na instalação: primeiro o CNPJ, guardado no navegador para o próximo login -->
                <h1 id="headForm">Bem-vindo ao SAX Web</h1>
                <p class="login-subtitulo">Informe o CNPJ da empresa para acessar.</p>

                <?php if (!empty($erro)) : ?>
                    <div class="aviso aviso-erro" role="alert"><i class="fas fa-exclamation-circle" aria-hidden="true"></i><div><?= esc($erro) ?></div></div>
                <?php endif; ?>

                <form action="<?= base_url('auth/empresa') ?>" method="post" id="formEmpresa" class="login-form" novalidate>
                    <?= csrf_field() ?>
                    <div class="campo">
                        <label for="cnpj">CNPJ da empresa</label>
                        <input type="text" id="cnpj" name="cnpj" placeholder="00.000.000/0000-00"
                               value="<?= esc(empresa_formatar_cnpj((string) old('cnpj'))) ?>"
                               autocapitalize="characters" autocomplete="off" inputmode="text" maxlength="18" required
                               aria-describedby="ajudaCnpj avisoCnpj">
                        <small id="ajudaCnpj" class="ajuda">Fica guardado neste navegador para os próximos acessos.</small>
                        <small id="avisoCnpj" class="campo-alerta" hidden>Informe primeiro o CNPJ da empresa; depois escolha o acesso restrito.</small>
                    </div>
                    <button type="submit" class="botao botao-principal">Continuar <i class="fas fa-arrow-right" aria-hidden="true"></i></button>
                    <button type="button" class="botao botao-secundario botao-restrito" id="btnAcessoRestrito">
                        <i class="fas fa-lock" aria-hidden="true"></i>Acesso restrito
                    </button>
                </form>

            <?php elseif ($troca) : ?>
                <!-- Troca obrigatória da senha: vencida ou em branco (primeiro acesso), antes de entrar -->
                <h1 id="headForm"><?= $troca['motivo'] === 'inicial' ? 'Primeiro acesso' : 'Senha vencida' ?></h1>
                <p class="login-subtitulo"><?= $troca['motivo'] === 'inicial' ? 'Crie a sua senha para entrar.' : 'A sua senha expirou. Crie uma senha nova para entrar.' ?></p>

                <?php if (!empty(session()->getFlashdata('erro_troca'))) : ?>
                    <div class="aviso aviso-erro" role="alert"><i class="fas fa-exclamation-circle" aria-hidden="true"></i><div><?= esc(session()->getFlashdata('erro_troca')) ?></div></div>
                <?php elseif (!empty(session()->getFlashdata('aviso_troca'))) : ?>
                    <div class="aviso aviso-info" role="alert"><i class="fas fa-info-circle" aria-hidden="true"></i><div><?= esc(session()->getFlashdata('aviso_troca')) ?></div></div>
                <?php endif; ?>

                <form action="<?= base_url('auth/trocar_senha') ?>" method="post" autocomplete="off" id="formTrocaSenha" class="login-form">
                    <?= csrf_field() ?>
                    <div class="campo">
                        <label for="trocaUsuario">Usuário</label>
                        <input type="text" id="trocaUsuario" value="<?= esc($troca['usuario'], 'attr') ?>" disabled>
                    </div>
                    <?php if ($troca['motivo'] !== 'inicial') : ?>
                        <div class="campo">
                            <label for="senha_atual">Senha atual</label>
                            <div class="campo-senha">
                                <input type="password" name="senha_atual" id="senha_atual" autocomplete="current-password" required>
                                <button type="button" class="mostrar-senha" data-mostrar-senha="senha_atual" aria-label="Mostrar senha" aria-pressed="false" title="Mostrar senha"><i class="far fa-eye" aria-hidden="true"></i></button>
                            </div>
                        </div>
                    <?php endif; ?>
                    <div class="campo">
                        <label for="senha_nova">Senha nova</label>
                        <div class="campo-senha">
                            <input type="password" name="senha_nova" id="senha_nova" autocomplete="new-password" required aria-describedby="regraSenha">
                            <button type="button" class="mostrar-senha" data-mostrar-senha="senha_nova" aria-label="Mostrar senha" aria-pressed="false" title="Mostrar senha"><i class="far fa-eye" aria-hidden="true"></i></button>
                        </div>
                    </div>
                    <div class="campo">
                        <label for="confirmacao">Repita a senha nova</label>
                        <div class="campo-senha">
                            <input type="password" name="confirmacao" id="confirmacao" autocomplete="new-password" required>
                            <button type="button" class="mostrar-senha" data-mostrar-senha="confirmacao" aria-label="Mostrar senha" aria-pressed="false" title="Mostrar senha"><i class="far fa-eye" aria-hidden="true"></i></button>
                        </div>
                    </div>
                    <p class="ajuda" id="regraSenha"><?= !empty($troca['forte']) ? 'Use 8 ou mais caracteres, com pelo menos 1 número e 1 caractere especial (por exemplo ! @ # $ %).' : 'A senha não pode ficar em branco.' ?> A senha nova vale no SAX Web, no aplicativo e no SAX desktop.</p>
                    <button type="submit" class="botao botao-principal">Gravar senha</button>
                    <button type="submit" name="cancelar" value="1" class="botao botao-secundario" formnovalidate>Voltar ao login</button>
                </form>

            <?php else : ?>
                <h1 id="headForm" data-normal="Bem-vindo ao SAX Web" data-restrito="Acesso restrito">Bem-vindo ao SAX Web</h1>
                <p class="login-subtitulo" id="subtituloLogin"
                   data-normal="Informe seus dados de acesso para entrar."
                   data-restrito="Acesso da equipe XKEY: entre com o seu e-mail e senha.">Informe seus dados de acesso para entrar.</p>

                <?php if (!empty($erro)) : ?>
                    <div class="aviso <?= $saiu ? 'aviso-info' : 'aviso-erro' ?>" role="alert">
                        <i class="fas <?= $saiu ? 'fa-info-circle' : 'fa-exclamation-circle' ?>" aria-hidden="true"></i>
                        <div><?= $erro ?></div>
                    </div>
                <?php endif; ?>
                <?php if (!empty(session()->getFlashdata('sucesso'))) : ?>
                    <div class="aviso aviso-ok" role="alert"><i class="fas fa-check-circle" aria-hidden="true"></i><div><?= esc(session()->getFlashdata('sucesso')) ?></div></div>
                <?php endif; ?>

                <?php if (!empty($empresa)) : ?>
                    <div class="empresa-login" role="status">
                        <span class="empresa-login-icone" aria-hidden="true"><i class="fas fa-building"></i></span>
                        <div class="empresa-login-dados">
                            <span class="empresa-login-rotulo">Você está entrando em</span>
                            <strong class="empresa-login-nome"><?= esc($empresa['nome'] ?: empresa_formatar_cnpj($empresa['cnpj'])) ?></strong>
                            <span class="empresa-login-cnpj">CNPJ <?= esc(empresa_formatar_cnpj($empresa['cnpj'])) ?></span>
                        </div>
                        <a class="empresa-login-trocar" href="<?= base_url('auth/trocar_empresa') ?>" title="Entrar em outra empresa">
                            <i class="fas fa-exchange-alt" aria-hidden="true"></i>Trocar empresa
                        </a>
                    </div>
                <?php endif; ?>

                <form action="<?= base_url('auth/check') ?>" method="post" id="formLogin" class="login-form">
                    <?= csrf_field() ?>
                    <input type="hidden" id="modo" name="modo" value="">
                    <input type="hidden" id="mobile" name="mobile">
                    <input type="hidden" value="{{session('uri')}}" name="uri">

                    <div class="campo">
                        <label for="login" id="rotuloLogin" data-normal="Usuário" data-restrito="E-mail">Usuário</label>
                        <input type="text" id="login" name="login" value="<?= esc((string) old('login'), 'attr') ?>"
                               autocapitalize="off" autocomplete="username" spellcheck="false"
                               <?php if (!empty($validacao)) : ?>class="invalido" aria-invalid="true" aria-describedby="erroLogin"<?php endif ?>>
                        <?php if (!empty($validacao)) : ?>
                            <small class="campo-alerta" id="erroLogin" role="alert"><?= display_error($validacao, 'login') ?></small>
                        <?php endif ?>
                    </div>
                    <div class="campo">
                        <label for="password">Senha</label>
                        <div class="campo-senha">
                            <input type="password" name="password" id="password" autocomplete="current-password">
                            <button type="button" class="mostrar-senha" id="togglePassword" data-mostrar-senha="password" aria-label="Mostrar senha" aria-pressed="false" title="Mostrar senha"><i class="far fa-eye" aria-hidden="true"></i></button>
                        </div>
                    </div>
                    <label class="lembrar">
                        <input type="checkbox" id="remember" name="remember" <?php if (old('remember')) : ?>checked<?php endif ?>>
                        Lembrar-me
                    </label>
                    <button type="submit" class="botao botao-principal btn-entrar">Entrar</button>
                    <button type="button" class="botao botao-secundario botao-restrito" id="btnAcessoRestrito" aria-pressed="false"
                            data-normal="Acesso restrito" data-restrito="Voltar ao acesso normal">
                        <i class="fas fa-lock" aria-hidden="true"></i><span>Acesso restrito</span>
                    </button>
                </form>

                <details class="esqueci">
                    <summary>Esqueci minha senha</summary>
                    <p>A senha do SAX Web é a mesma do SAX desktop e do aplicativo. Peça ao supervisor ou ao responsável pelo SAX
                        na sua empresa para redefinir a sua senha: com a senha em branco, no próximo acesso o sistema pede para você
                        criar uma nova. Se precisar, <a href="<?= $whatsapp ?>" target="_blank" rel="noopener">fale com o suporte XKEY</a>.</p>
                </details>
            <?php endif; ?>
        </section>

        <footer class="login-rodape">
            <span>Tel. (44) 3026-0038 · Maringá/PR</span>
            <a href="https://www.xkeysti.com.br" target="_blank" rel="noopener">www.xkeysti.com.br</a>
            <a href="mailto:contato@xkeysti.com.br">contato@xkeysti.com.br</a>
        </footer>
    </main>
</div>
<?= $this->endSection() ?>
