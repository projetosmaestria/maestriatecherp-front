<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Agenda (TfrmAgenda do desktop): à esquerda as agendas (colaboradores ou departamentos, com a 578.05), à direita o
 * calendário (FullCalendar) e o modal do compromisso. Montado por index.js.
 */
?>

<style>
    .agenda-lista { max-height: 60vh; overflow-y: auto; }
    .agenda-lista .custom-control { padding-top: .15rem; padding-bottom: .15rem; }
    #calendario { min-height: 640px; }
    #calendario .fc-event { cursor: pointer; }
    #calendario .fc-toolbar-title { font-size: 1.15rem; }
    .envolvido { display: inline-flex; align-items: center; gap: .35rem; background: #eef2f7; border-radius: 1rem; padding: .15rem .6rem; margin: 0 .35rem .35rem 0; font-size: .85rem; }
    .envolvido button { border: 0; background: transparent; color: #6b7280; padding: 0; line-height: 1; }
    .campo-escolha { display: flex; gap: .35rem; }
    .campo-escolha .form-control[readonly] { background: #fff; }
    @media (max-width: 767.98px) {
        #calendario { min-height: 520px; }
        .agenda-lista { max-height: 35vh; }
        #calendario .fc-toolbar { flex-wrap: wrap; gap: .4rem; }
        #calendario .fc-toolbar-title { font-size: 1rem; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Agenda</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-agenda', 'a agenda') ?>
                <button type="button" id="btnNovo" class="btn btn-primary" <?= bloqueio_permissao('578.02') ?>><i class="fas fa-plus mr-1"></i> Novo compromisso</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('578.02', 'data-aviso-novo') ?> <?= bloqueio_permissao('578.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('578.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <div class="row">
            <div class="col-lg-3 order-2 order-lg-1">
                <div class="card">
                    <div class="card-body" id="painel_agendas">
                        <div class="text-muted small">Carregando…</div>
                    </div>
                </div>
            </div>
            <div class="col-lg-9 order-1 order-lg-2">
                <div class="card">
                    <div class="card-body">
                        <div id="calendario"></div>
                        <p class="ajuda mb-0 mt-2">Clique num horário livre (ou arraste) para marcar um compromisso, e num compromisso para ver ou alterar.
                            Com envolvidos, o compromisso aparece também na agenda de cada um.</p>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal-compromisso" tabindex="-1" role="dialog" aria-labelledby="titulo-compromisso" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo-compromisso">Compromisso</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <form id="form-compromisso" onsubmit="return false" novalidate>
                    <div class="form-row">
                        <div class="form-group col-md-8">
                            <label for="c_assunto">Assunto <span class="text-danger">*</span></label>
                            <input type="text" id="c_assunto" class="form-control" maxlength="100" required>
                        </div>
                        <div class="form-group col-md-4">
                            <label for="c_cor">Cor</label>
                            <input type="color" id="c_cor" class="form-control" value="#ffffff">
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group col-md-6">
                            <label for="c_inicio">Início <span class="text-danger">*</span></label>
                            <input type="datetime-local" id="c_inicio" class="form-control" required>
                        </div>
                        <div class="form-group col-md-6">
                            <label for="c_fim">Término <span class="text-danger">*</span></label>
                            <input type="datetime-local" id="c_fim" class="form-control" required>
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group col-md-6">
                            <label for="c_responsavel_nome">Responsável <span class="text-danger">*</span></label>
                            <div class="campo-escolha">
                                <input type="hidden" id="c_responsavel">
                                <input type="text" id="c_responsavel_nome" class="form-control" readonly>
                                <button type="button" class="btn btn-light border" id="btnResponsavel" title="Escolher o responsável"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                        <div class="form-group col-md-6">
                            <label for="c_local">Local</label>
                            <input type="text" id="c_local" class="form-control" maxlength="100">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Envolvidos</label>
                        <div id="c_envolvidos"></div>
                        <button type="button" class="btn btn-sm btn-light border" id="btnEnvolvido"><i class="fas fa-user-plus mr-1"></i> Incluir envolvido</button>
                    </div>
                    <div class="form-row">
                        <div class="form-group col-md-6" id="grupo_lead">
                            <label for="c_lead_nome">Lead</label>
                            <div class="campo-escolha">
                                <input type="hidden" id="c_lead">
                                <input type="text" id="c_lead_nome" class="form-control" readonly placeholder="Nenhum">
                                <button type="button" class="btn btn-light border" id="btnLead" title="Escolher o lead"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-light border" id="btnLimparLead" title="Remover o lead"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                        <div class="form-group col-md-6">
                            <label for="c_relativo">Relativo a</label>
                            <div class="campo-escolha">
                                <select id="c_relativo" class="custom-select" style="max-width: 10rem"><option value="">Nada</option></select>
                                <input type="hidden" id="c_relativo_id">
                                <input type="text" id="c_relativo_nome" class="form-control" readonly>
                                <button type="button" class="btn btn-light border" id="btnRelativo" title="Escolher"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="c_descricao">Descrição</label>
                        <textarea id="c_descricao" class="form-control" rows="4"></textarea>
                    </div>
                    <div class="custom-control custom-switch mb-2">
                        <input type="checkbox" class="custom-control-input" id="c_lembrete">
                        <label class="custom-control-label" for="c_lembrete">Lembrete</label>
                    </div>
                    <div class="form-row" id="grupo_lembrete" hidden>
                        <div class="form-group col-md-4">
                            <label for="c_minutos">Avisar</label>
                            <select id="c_minutos" class="custom-select"></select>
                        </div>
                        <div class="form-group col-md-8">
                            <label for="c_texto_lembrete">Texto do lembrete</label>
                            <input type="text" id="c_texto_lembrete" class="form-control" maxlength="2000">
                        </div>
                    </div>
                    <div class="small text-muted" id="c_rodape_info"></div>
                </form>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-danger mr-auto" id="btnExcluir"><i class="fas fa-trash-alt mr-1"></i> Excluir</button>
                <button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>
                <button type="button" class="btn btn-primary" id="btnGravar"><i class="fas fa-save mr-1"></i> Gravar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
