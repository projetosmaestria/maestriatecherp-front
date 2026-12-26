<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$listagem = base_url('accounting/tax_guides');
$travado = $leitura ? 'disabled' : '';
$obrigatorio = $leitura ? '' : 'class="obrigatorio"';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><span id="titulo_acao"><?= $leitura ? 'Guia' : ($substitui !== '' ? 'Enviar guia corrigida' : 'Enviar guia') ?></span> <small class="text-muted" id="titulo_guia"></small></h1>
            </div>
            <?php if (!$leitura): ?>
            <div class="tela-acoes"><?= botao_ajuda('saxweb-guias-e-impostos', 'as guias e os impostos') ?></div>
            <?php endif ?>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1076.02', 'data-aviso-substituir') ?> <?= bloqueio_permissao('1076.03', 'data-aviso-excluir') ?> <?= bloqueio_permissao('1076.04', 'data-aviso-conta') ?>>
    <div class="container-fluid">
        <form id="form-guia" novalidate onsubmit="return false">
            <input type="hidden" id="id" value="<?= esc($id) ?>">
            <input type="hidden" id="substitui" value="<?= esc($substitui) ?>">

            <div id="aviso_guia" class="alert alert-light border d-none" role="status"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Guia</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="filial" <?= $obrigatorio ?>>Empresa</label>
                                <select id="filial" class="form-control" <?= $travado ?>></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="tipo" <?= $obrigatorio ?>>Tipo da guia</label>
                                <select id="tipo" class="form-control" <?= $travado ?>><option value="">Escolha</option></select>
                            </div>
                        </div>
                        <div class="col-12 d-none" id="grupo_descricao">
                            <div class="form-group">
                                <label for="descricao" <?= $obrigatorio ?>>Nome da guia</label>
                                <input type="text" id="descricao" class="form-control" maxlength="100" autocomplete="off" <?= $travado ?>>
                                <?php if (!$leitura): ?><div class="ajuda">Exemplo: Taxa de licença da prefeitura.</div><?php endif ?>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="competencia" <?= $obrigatorio ?>>Mês</label>
                                <input type="month" id="competencia" class="form-control" min="2000-01" max="2099-12" <?= $travado ?>>
                                <?php if (!$leitura): ?><div class="ajuda">O mês do imposto, não o do pagamento.</div><?php endif ?>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="vencimento" <?= $obrigatorio ?>>Vencimento</label>
                                <input type="date" id="vencimento" class="form-control" min="2000-01-01" max="2099-12-31" <?= $travado ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="valor" <?= $obrigatorio ?>>Valor</label>
                                <input type="text" id="valor" class="form-control text-right" inputmode="decimal" autocomplete="off" <?= $travado ?>>
                                <?php if (!$leitura): ?><div class="ajuda">O total da guia, com multa e juros, se houver.</div><?php endif ?>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="codigo_barras">Código de barras</label>
                                <div class="input-group">
                                    <input type="text" id="codigo_barras" class="form-control" inputmode="numeric" maxlength="80" autocomplete="off" <?= $travado ?>>
                                    <?php if ($leitura): ?>
                                    <div class="input-group-append"><button type="button" id="btn_copiar" class="btn btn-outline-secondary" disabled><i class="far fa-copy mr-1"></i> Copiar</button></div>
                                    <?php endif ?>
                                </div>
                                <?php if (!$leitura): ?><div class="ajuda">Opcional. Digite ou cole a linha digitável: o Maestria ERP confere os algarismos e o valor.</div><?php endif ?>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="observacao">Observação</label>
                                <textarea id="observacao" class="form-control" rows="2" maxlength="500" <?= $travado ?>></textarea>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Arquivo</h2></div>
                <div class="card-body">
                    <?php if ($leitura): ?>
                    <div class="d-flex flex-wrap align-items-center" style="gap:.5rem" id="arquivo_guia"></div>
                    <?php else: ?>
                    <label for="arquivo" class="obrigatorio">PDF da guia</label>
                    <input type="file" id="arquivo" class="form-control h-auto" accept=".pdf,application/pdf">
                    <div class="ajuda" id="ajuda_arquivo">Só PDF, até 10 MB.</div>
                    <?php endif ?>
                </div>
            </div>

            <?php if ($leitura): ?>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Andamento</h2></div>
                <div class="card-body" id="andamento_guia"></div>
            </div>
            <div class="secoes-recolhiveis">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= $listagem ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup" id="acoes_guia"></div>
                <?php else: ?>
                    <a href="<?= $listagem ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary" disabled><i class="fas fa-upload mr-1"></i> Enviar guia</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
