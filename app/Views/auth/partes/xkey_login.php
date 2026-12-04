<?php
/**
 * Conteúdo do cartão do login pela conta MaestriaTech (primeiro passo do login com várias empresas): e-mail e senha da MaestriaTech
 * (POST auth/xkey). A API central acha o colaborador vinculado ao usuário da MaestriaTech (Cadastro de colaboradores >
 * Usuário MaestriaTech). Sem vínculo, o aviso destaca o "Acesso por usuário e senha" (CNPJ, usuário e senha, como antes).
 * Usado na tela (auth/login) e, sem erro, como modelo (<template id="modeloInicio">) para a volta do Acesso restrito.
 *
 * @var string|null $erro
 * @var bool        $semVinculo
 */
$semVinculo = !empty($semVinculo);
?>
<h1 id="headForm" data-normal="Bem-vindo ao Maestria ERP" data-restrito="Acesso restrito">Bem-vindo ao Maestria ERP</h1>
<p class="login-subtitulo" data-normal="Entre com o e-mail e a senha da sua conta MaestriaTech."
   data-restrito="Acesso da equipe MaestriaTech com e-mail e senha.">Entre com o e-mail e a senha da sua conta MaestriaTech.</p>

<?php if (!empty($erro)) : ?>
    <div class="aviso <?= $semVinculo ? 'aviso-info' : 'aviso-erro' ?>" role="alert">
        <i class="fas <?= $semVinculo ? 'fa-info-circle' : 'fa-exclamation-circle' ?>" aria-hidden="true"></i><div><?= esc($erro) ?></div>
    </div>
<?php endif; ?>

<form action="<?= base_url('auth/xkey') ?>" method="post" id="formXkey" class="login-form">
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
    <a class="botao <?= $semVinculo ? 'botao-principal' : 'botao-secundario' ?>" href="<?= base_url('auth/usuario_senha') ?>"
       title="Entrar com o CNPJ da empresa, o usuário e a senha do Maestria ERP">
        <i class="fas fa-user" aria-hidden="true"></i><span>Acesso por usuário e senha</span>
    </a>
    <a class="botao botao-secundario botao-restrito" href="<?= base_url('auth/restrito') ?>" data-efeito-restrito="abrir" data-modelo="modeloRestrito"
       data-normal="Acesso restrito" data-restrito="Abrindo o acesso restrito"
       title="Acesso da equipe MaestriaTech: entra com e-mail e senha e escolhe a empresa">
        <i class="fas fa-lock" aria-hidden="true"></i><span>Acesso restrito</span>
    </a>
</form>

<details class="esqueci">
    <summary>Esqueci minha senha</summary>
    <p>Esta é a senha da sua conta MaestriaTech (a mesma do portal de chamados).
        <a href="<?= esc(login_xkey_recuperar_url(), 'attr') ?>" target="_blank" rel="noopener">Recupere a senha pelo seu e-mail</a>.
        Se você entra com o usuário do Maestria ERP, use "Acesso por usuário e senha".</p>
</details>
