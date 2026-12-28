<?php
/**
 * Autorização do assistente de IA (App\Controllers\Assistente), com o visual da tela de login. Situações: $erro (o pedido
 * não serve), $impedimento (o usuário não pode autorizar: só dá para recusar) ou o pedido, com Autorizar e Recusar.
 */
$nome = esc($assistente['nome'] ?? 'O assistente');
$provedor = esc($assistente['empresa'] ?? '');
?>
<?= $this->extend('templates/login_template') ?>
<?= $this->section('content') ?>
<div class="login login-so-cartao">
    <main class="login-principal">
        <header class="login-topo">
            <img class="login-topo-logo" src="<?= base_url('imgs/maestriatech-logo.png') ?>" alt="MaestriaTech">
        </header>
        <section class="login-cartao" aria-labelledby="headForm">
            <?php if ($erro !== '') : ?>
                <h1 id="headForm">Não foi possível conectar</h1>
                <div class="aviso aviso-erro" role="alert"><i class="fas fa-exclamation-circle" aria-hidden="true"></i><div><?= esc($erro) ?></div></div>
                <a class="botao botao-secundario" href="<?= base_url('modulos') ?>">Ir para o Maestria ERP</a>
            <?php else : ?>
                <h1 id="headForm">Conectar o <?= $nome ?> ao Maestria ERP</h1>
                <div class="empresa-login">
                    <span class="empresa-login-icone" aria-hidden="true"><i class="fas fa-user"></i></span>
                    <div class="empresa-login-dados">
                        <span class="empresa-login-rotulo">Você está conectando como</span>
                        <strong><?= esc($usuario) ?></strong>
                        <?php if ($empresa !== '') : ?><span><?= esc($empresa) ?></span><?php endif ?>
                    </div>
                </div>

                <?php if ($impedimento) : ?>
                    <div class="aviso aviso-erro" role="alert"><i class="fas fa-exclamation-circle" aria-hidden="true"></i><div><?= esc($impedimento) ?></div></div>
                <?php else : ?>
                    <div class="autorizar-texto">
                        <p><strong>O <?= $nome ?> poderá consultar</strong>, com o mesmo acesso que você tem nas telas:</p>
                        <ul>
                            <li>clientes, fornecedores, produtos e estoque;</li>
                            <li>orçamentos, pedidos, notas e resultados de vendas;</li>
                            <li>contas a receber e a pagar.</li>
                        </ul>
                        <p><strong>Ele não poderá</strong> gravar, alterar ou excluir nada. Dados bancários, senhas e dados de colaboradores não são enviados, e o CPF vai mascarado.</p>
                    </div>
                    <div class="aviso aviso-info" role="note"><i class="fas fa-info-circle" aria-hidden="true"></i>
                        <div><strong>Os dados consultados saem do Maestria ERP.</strong> O resultado de cada consulta, que pode ter dados pessoais de clientes e fornecedores, é enviado à <?= $provedor ?>
                            e segue as regras da sua conta no <?= $nome ?>. Use só para o trabalho e com uma conta aprovada pela empresa.</div>
                    </div>
                <?php endif ?>

                <form action="<?= base_url('assistente/responder') ?>" method="post" class="login-form">
                    <?= csrf_field() ?>
                    <input type="hidden" name="chave" value="<?= esc($chave, 'attr') ?>">
                    <?php if (!$impedimento) : ?>
                        <button type="submit" name="autorizar" value="S" class="botao botao-principal">Autorizar</button>
                    <?php endif ?>
                    <button type="submit" name="autorizar" value="N" class="botao botao-secundario"><?= $impedimento ? 'Voltar ao assistente' : 'Recusar' ?></button>
                </form>
                <?php if (!$impedimento) : ?>
                    <p class="ajuda">A conexão vence depois de <?= (int) $dias_sem_uso ?> dias sem uso ou em <?= (int) $dias_total ?> dias. Você pode cancelar antes em Parâmetros e Configurações &gt; Assistentes conectados.</p>
                <?php endif ?>
            <?php endif ?>
        </section>
    </main>
</div>
<?= $this->endSection() ?>
