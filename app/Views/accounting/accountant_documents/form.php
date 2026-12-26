<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$edicao = $method == 'edit';
$listagem = base_url('accounting/accountant_documents');
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $leitura ? 'Documento' : ($edicao ? 'Alterar documento' : 'Novo documento') ?> <small class="text-muted" id="titulo_documento"></small></h1>
            </div>
            <?php if (!$leitura): ?>
            <div class="tela-acoes"><?= botao_ajuda('saxweb-documentos-com-o-contador', 'os documentos com o contador') ?></div>
            <?php endif ?>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1077.04', 'data-aviso-alterar') ?> <?= bloqueio_permissao('1077.05', 'data-aviso-excluir') ?> <?= bloqueio_permissao('1077.06', 'data-aviso-folha') ?>>
    <div class="container-fluid">
        <form id="form-documento" novalidate onsubmit="return false">
            <input type="hidden" id="id" value="<?= esc($id) ?>">

            <?php if ($leitura): ?>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Documento</h2></div>
                <div class="card-body pb-0" id="dados_documento"></div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Arquivos</h2></div>
                <div class="card-body pt-1" id="lista_arquivos"></div>
            </div>
            <?php else: ?>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Documento</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select id="filial" class="form-control" <?= $edicao ? 'disabled' : '' ?>></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="categoria" class="obrigatorio">Categoria</label>
                                <select id="categoria" class="form-control"><option value="">Escolha</option></select>
                                <div class="ajuda d-none" id="ajuda_folha">Só aparece para quem tem a permissão Documentos de folha.</div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="titulo" class="obrigatorio">Título</label>
                                <input type="text" id="titulo" class="form-control" maxlength="120" autocomplete="off">
                                <div class="ajuda">Exemplo: Certidão negativa de débitos federais.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="mes" id="rotulo_mes">Mês</label>
                                <input type="month" id="mes" class="form-control" min="2000-01" max="2099-12">
                                <div class="ajuda">Para o que é de um mês, como extrato, balancete e folha.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="validade">Validade</label>
                                <input type="date" id="validade" class="form-control" min="2000-01-01" max="2099-12-31">
                                <div class="ajuda">Opcional. O sino avisa 30 dias antes.</div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="observacao">Observação</label>
                                <textarea id="observacao" class="form-control" rows="2" maxlength="500"></textarea>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <?php if ($edicao): ?><div id="lista_arquivos" class="mb-3"></div><?php endif ?>
                                <label for="arquivos" <?= $edicao ? '' : 'class="obrigatorio"' ?>><?= $edicao ? 'Trocar os arquivos' : 'Arquivos' ?></label>
                                <input type="file" id="arquivos" class="form-control h-auto" multiple>
                                <div class="ajuda" id="ajuda_arquivos"></div>
                                <div class="ajuda" id="ajuda_envio"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <?php endif ?>
            <?php if ($id): ?>
            <div class="secoes-recolhiveis">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= $listagem ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup" id="acoes_documento"></div>
                <?php else: ?>
                    <a href="<?= $listagem . ($edicao ? '/view/' . esc($id, 'url') : '') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary" disabled><i class="fas <?= $edicao ? 'fa-save' : 'fa-paper-plane' ?> mr-1"></i> <?= $edicao ? 'Salvar' : 'Enviar documento' ?></button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
