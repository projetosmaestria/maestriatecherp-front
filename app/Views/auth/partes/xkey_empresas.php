<?php
/**
 * Escolha da empresa no login pela conta MaestriaTech, quando o usuário está vinculado a colaboradores de mais de uma empresa
 * (POST auth/xkey/empresa). Usa os mesmos ids da escolha do Acesso restrito, para a busca do login.js valer aqui.
 *
 * @var array       $xkey ['usuario', 'empresas' => [['cnpj', 'nome', 'colaborador']]]
 * @var string|null $erro
 */
$qtd = count($xkey['empresas']);
?>
<h1 id="headForm">Escolha a empresa</h1>
<p class="login-subtitulo">Olá, <strong><?= esc($xkey['usuario']) ?></strong>. Em qual empresa você quer entrar?</p>

<?php if (!empty($erro)) : ?>
    <div class="aviso aviso-erro" role="alert"><i class="fas fa-exclamation-circle" aria-hidden="true"></i><div><?= esc($erro) ?></div></div>
<?php endif; ?>

<div class="login-form" id="painelEscolha">
    <div class="campo">
        <label for="buscaEmpresa">Buscar empresa</label>
        <div class="campo-busca">
            <i class="fas fa-search" aria-hidden="true"></i>
            <input type="search" id="buscaEmpresa" placeholder="Nome ou CNPJ" autocomplete="off" spellcheck="false"
                   aria-controls="listaEmpresas" aria-describedby="qtdEmpresas">
        </div>
        <small class="ajuda" id="qtdEmpresas" aria-live="polite" data-total="<?= $qtd ?>"><?= $qtd ?> empresas</small>
    </div>

    <form action="<?= base_url('auth/xkey/empresa') ?>" method="post" id="formEscolhaEmpresa">
        <?= csrf_field() ?>
        <ul class="lista-empresas" id="listaEmpresas" aria-label="Empresas">
            <?php foreach ($xkey['empresas'] as $item) : ?>
                <li data-busca="<?= esc(mb_strtolower($item['nome'] . ' ' . $item['cnpj'] . ' ' . empresa_formatar_cnpj($item['cnpj'])), 'attr') ?>">
                    <button type="submit" name="cnpj" value="<?= esc($item['cnpj'], 'attr') ?>" class="empresa-opcao">
                        <span class="empresa-opcao-icone" aria-hidden="true"><i class="fas fa-building"></i></span>
                        <span class="empresa-opcao-dados">
                            <strong><?= esc($item['nome']) ?></strong>
                            <span>CNPJ <?= esc(empresa_formatar_cnpj($item['cnpj'])) ?><?= $item['colaborador'] !== '' ? ' · usuário ' . esc($item['colaborador']) : '' ?></span>
                        </span>
                        <i class="fas fa-chevron-right empresa-opcao-seta" aria-hidden="true"></i>
                    </button>
                </li>
            <?php endforeach ?>
        </ul>
        <p class="lista-empresas-vazia" id="listaEmpresasVazia" hidden>Nenhuma empresa encontrada com essa busca.</p>
    </form>

    <a class="botao botao-secundario" href="<?= base_url('auth/conta_xkey') ?>">
        <i class="fas fa-arrow-left" aria-hidden="true"></i><span>Entrar com outra conta</span>
    </a>
</div>
