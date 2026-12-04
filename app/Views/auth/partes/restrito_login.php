<?php
/**
 * Conteúdo do cartão do Acesso restrito sem CNPJ: e-mail e senha da MaestriaTech (a empresa é escolhida em seguida). Usado
 * na tela (auth/login) e, sem erro, como modelo (<template id="modeloRestrito">) para o botão "Acesso restrito" da
 * tela do CNPJ trocar o cartão sem esperar o servidor.
 *
 * @var string|null $erro
 */
?>
<!-- Acesso restrito sem CNPJ: e-mail e senha da MaestriaTech; a empresa é escolhida em seguida -->
<h1 id="headForm">Acesso restrito</h1>
<p class="login-subtitulo">Acesso da equipe MaestriaTech: entre com o e-mail e a senha do app.maestriatech.com.br (grupo admin). Em seguida, escolha a empresa.</p>

<?php if (!empty($erro)) : ?>
    <div class="aviso aviso-erro" role="alert"><i class="fas fa-exclamation-circle" aria-hidden="true"></i><div><?= esc($erro) ?></div></div>
<?php endif; ?>

<form action="<?= base_url('auth/restrito') ?>" method="post" id="formRestrito" class="login-form">
    <?= csrf_field() ?>
    <input type="hidden" id="mobile" name="mobile">
    <div class="campo">
        <label for="login">E-mail</label>
        <input type="email" id="login" name="login" value="<?= esc((string) old('login'), 'attr') ?>"
               autocapitalize="off" autocomplete="email" spellcheck="false" required>
    </div>
    <div class="campo">
        <label for="password">Senha</label>
        <div class="campo-senha">
            <input type="password" name="password" id="password" autocomplete="current-password" required>
            <button type="button" class="mostrar-senha" data-mostrar-senha="password" aria-label="Mostrar senha" aria-pressed="false" title="Mostrar senha"><i class="far fa-eye" aria-hidden="true"></i></button>
        </div>
    </div>
    <button type="submit" class="botao botao-principal">Entrar</button>
    <a class="botao botao-secundario" href="<?= base_url('auth/restrito/sair') ?>" data-efeito-restrito="fechar" data-modelo="modeloCnpj">
        <i class="fas fa-arrow-left" aria-hidden="true"></i><span>Voltar</span>
    </a>
</form>
