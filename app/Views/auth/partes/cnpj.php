<?php
/**
 * Conteúdo do cartão do login: CNPJ da empresa (várias empresas na instalação). Usado na tela (auth/login) e, sem
 * erro, como modelo (<template id="modeloCnpj">) para a volta do Acesso restrito trocar o cartão sem esperar o servidor.
 *
 * @var string|null $erro
 */
?>
<!-- Várias empresas na instalação: primeiro o CNPJ, guardado no navegador para o próximo login -->
<h1 id="headForm" data-normal="Bem-vindo ao Maestria ERP" data-restrito="Acesso restrito">Bem-vindo ao Maestria ERP</h1>
<p class="login-subtitulo" data-normal="Informe o CNPJ da empresa para acessar."
   data-restrito="Acesso da equipe MaestriaTech com e-mail e senha.">Informe o CNPJ da empresa para acessar.</p>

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
               aria-describedby="ajudaCnpj">
        <small id="ajudaCnpj" class="ajuda">Fica guardado neste navegador para os próximos acessos.</small>
    </div>
    <button type="submit" class="botao botao-principal">Continuar <i class="fas fa-arrow-right" aria-hidden="true"></i></button>
    <a class="botao botao-secundario botao-restrito" href="<?= base_url('auth/restrito') ?>" data-efeito-restrito="abrir" data-modelo="modeloRestrito"
       data-normal="Acesso restrito" data-restrito="Abrindo o acesso restrito"
       title="Acesso da equipe MaestriaTech: entra com e-mail e senha e escolhe a empresa">
        <i class="fas fa-lock" aria-hidden="true"></i><span>Acesso restrito</span>
    </a>
    <a class="botao botao-secundario" href="<?= base_url('auth/conta_xkey') ?>" title="Entrar com o e-mail e a senha da sua conta MaestriaTech">
        <i class="fas fa-envelope" aria-hidden="true"></i><span>Entrar com a conta MaestriaTech</span>
    </a>
</form>
