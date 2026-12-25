<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$listagem = base_url('accounting/accountant_requests');
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $leitura ? 'Pendência' : 'Nova pendência' ?> <small class="text-muted" id="titulo_pendencia"></small></h1>
            </div>
            <?php if (!$leitura): ?>
            <div class="tela-acoes"><?= botao_ajuda('saxweb-pendencias-com-o-contador', 'as pendências com o contador') ?></div>
            <?php endif ?>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1077.02', 'data-aviso-responder') ?> <?= bloqueio_permissao('1077.03', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-pendencia" novalidate onsubmit="return false">
            <input type="hidden" id="id" value="<?= esc($id) ?>">

            <?php if ($leitura): ?>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Pendência</h2></div>
                <div class="card-body pb-0" id="dados_pendencia"></div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Conversa</h2></div>
                <div class="card-body">
                    <div class="conversa" id="conversa"></div>
                    <div class="alert alert-light border mb-0 d-none" id="resposta_encerrada" role="status"></div>
                    <div id="resposta" class="border-top pt-3 d-none">
                        <div class="form-group">
                            <label for="texto">Sua mensagem</label>
                            <textarea id="texto" class="form-control" rows="3" maxlength="2000"></textarea>
                        </div>
                        <div class="form-group">
                            <label for="arquivos">Arquivos</label>
                            <input type="file" id="arquivos" class="form-control h-auto" multiple>
                            <div class="ajuda" id="ajuda_arquivos"></div>
                        </div>
                        <button type="button" id="btn_enviar" class="btn btn-outline-primary" disabled <?= bloqueio_permissao('1077.02') ?>><i class="fas fa-paper-plane mr-1"></i> Enviar mensagem</button>
                    </div>
                </div>
            </div>
            <div class="secoes-recolhiveis">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>
            <?php else: ?>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Pendência</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select id="filial" class="form-control"></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="prazo">Prazo</label>
                                <input type="date" id="prazo" class="form-control" min="<?= date('Y-m-d') ?>" max="2099-12-31">
                                <div class="ajuda">Opcional. O sino avisa na véspera se ninguém respondeu.</div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="titulo" class="obrigatorio">Título</label>
                                <input type="text" id="titulo" class="form-control" maxlength="120" autocomplete="off">
                                <div class="ajuda">Exemplo: Extrato bancário de novembro.</div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="texto" class="obrigatorio">Descrição</label>
                                <textarea id="texto" class="form-control" rows="4" maxlength="2000"></textarea>
                                <div class="ajuda" id="ajuda_envio"></div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="arquivos">Arquivos</label>
                                <input type="file" id="arquivos" class="form-control h-auto" multiple>
                                <div class="ajuda" id="ajuda_arquivos"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= $listagem ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup" id="acoes_pendencia"></div>
                <?php else: ?>
                    <a href="<?= $listagem ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary" disabled><i class="fas fa-paper-plane mr-1"></i> Abrir pendência</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
