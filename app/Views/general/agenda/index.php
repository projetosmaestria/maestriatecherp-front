<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Agenda (TfrmAgenda do desktop): à esquerda as agendas (colaboradores ou departamentos, com a 578.05), à direita o
 * calendário (FullCalendar) e o modal do compromisso. Montado por index.js; o link de agendamento e os pedidos de
 * reunião (578.06) por link.js; o quadro Google Agenda (só com a integração ativada) por google.js.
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
    #calendario .evento-pedido { background: repeating-linear-gradient(45deg, #fff8e1, #fff8e1 6px, #fff1c2 6px, #fff1c2 12px); border: 1px dashed #d39e00; color: #5c4400; }
    #calendario .evento-pedido .fc-event-main { color: #5c4400; }
    #calendario .evento-google { background: #eceff3; border: 1px solid #c7ced6; }
    #calendario .evento-google .fc-event-main, #calendario .evento-google .fc-event-title, #calendario .evento-google .fc-event-time { color: #4b5563; }
    #calendario .fc-list .evento-google .fc-list-event-dot { border-color: #9ca3af; }
    .pedido-item { display: block; width: 100%; text-align: left; border: 1px solid #e5e7eb; border-left: 3px solid #d39e00; border-radius: 8px; background: #fff; padding: .45rem .6rem; margin-bottom: .4rem; }
    .pedido-item:hover, .pedido-item:focus { background: #fffbeb; }
    .pedido-item span { display: block; }
    .pedido-nome { font-weight: 600; }
    .pedido-quando, .pedido-tipo { font-size: .8rem; color: #6b7280; }
    .link-dia { display: grid; grid-template-columns: 11rem 1fr auto; align-items: start; gap: .5rem; padding: .45rem 0; border-bottom: 1px solid #f0f2f5; }
    .link-dia-nome { padding-top: .3rem; }
    .link-faixa { display: flex; align-items: center; gap: .4rem; margin-bottom: .3rem; }
    .link-faixa .form-control { max-width: 7.5rem; }
    .link-faixas .indisponivel { display: inline-block; padding-top: .35rem; }
    @media (max-width: 767.98px) {
        #calendario { min-height: 520px; }
        .agenda-lista { max-height: 35vh; }
        #calendario .fc-toolbar { flex-wrap: wrap; gap: .4rem; }
        #calendario .fc-toolbar-title { font-size: 1rem; }
        .link-dia { grid-template-columns: 1fr auto; }
        .link-faixas { grid-column: 1 / -1; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Agenda</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-agenda', 'a agenda') ?>
                <button type="button" id="btnLink" class="btn btn-outline-secondary" <?= bloqueio_permissao('578.06') ?>><i class="fas fa-link mr-1"></i> Link de agendamento</button>
                <button type="button" id="btnNovo" class="btn btn-primary" <?= bloqueio_permissao('578.02') ?>><i class="fas fa-plus mr-1"></i> Novo compromisso</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('578.06', 'data-aviso-link') ?> <?= bloqueio_permissao('578.02', 'data-aviso-novo') ?> <?= bloqueio_permissao('578.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('578.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <div class="row">
            <div class="col-lg-3 order-2 order-lg-1">
                <div class="card">
                    <div class="card-body" id="painel_agendas">
                        <div class="text-muted small">Carregando…</div>
                    </div>
                </div>
                <div class="card" id="card_google" hidden>
                    <div class="card-body">
                        <h2 class="h6 mb-2"><i class="fab fa-google mr-1" aria-hidden="true"></i> Google Agenda</h2>
                        <div id="painel_google"><div class="text-muted small">Carregando…</div></div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-body">
                        <div class="d-flex align-items-center mb-2">
                            <h2 class="h6 mb-0">Pedidos de reunião</h2>
                            <span class="badge badge-warning ml-2" id="qtd_pedidos" hidden></span>
                        </div>
                        <div id="lista_pedidos"><div class="text-muted small">Carregando…</div></div>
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
                                <a class="btn btn-light border d-none" id="btnDetalhesLead" href="#" target="_blank" rel="noopener" title="Detalhes do lead" aria-label="Detalhes do lead" <?= bloqueio_permissao('191.01') ?>><i class="fas fa-external-link-alt"></i></a>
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

<div class="modal fade" id="modal-link" tabindex="-1" role="dialog" aria-labelledby="titulo-link" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo-link">Link de agendamento</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <p class="ajuda mt-0">Compartilhe o endereço com clientes e parceiros: eles escolhem um horário livre da sua agenda e pedem a reunião.
                    O horário fica reservado até você aceitar ou recusar; ao aceitar, a reunião entra na sua agenda e quem pediu recebe a confirmação por e-mail.</p>
                <div id="l_situacao"></div>
                <div id="bloco_endereco" class="form-group" hidden>
                    <label for="l_endereco">Endereço para compartilhar</label>
                    <div class="input-group">
                        <input type="text" id="l_endereco" class="form-control" readonly>
                        <div class="input-group-append">
                            <button type="button" class="btn btn-outline-secondary" id="btnCopiarLink" title="Copiar o endereço"><i class="fas fa-copy mr-1"></i>Copiar</button>
                            <button type="button" class="btn btn-outline-secondary" id="btnAbrirLink" title="Abrir a página em outra aba"><i class="fas fa-external-link-alt"></i></button>
                        </div>
                    </div>
                    <div class="d-flex flex-wrap justify-content-between mt-1">
                        <small class="campo-alerta" id="l_endereco_aviso" hidden></small>
                        <button type="button" class="btn btn-link btn-sm p-0 ml-auto" id="btnNovoCodigo"><i class="fas fa-sync-alt mr-1"></i>Gerar um endereço novo</button>
                    </div>
                </div>
                <form id="form-link" onsubmit="return false" novalidate>
                    <div class="custom-control custom-switch mb-3">
                        <input type="checkbox" class="custom-control-input" id="l_ativo">
                        <label class="custom-control-label" for="l_ativo">Link ativo (recebendo pedidos)</label>
                    </div>
                    <div class="form-group">
                        <label for="l_titulo" class="obrigatorio">Título da página</label>
                        <input type="text" id="l_titulo" class="form-control" maxlength="100">
                    </div>
                    <div class="form-group">
                        <label for="l_apresentacao">Apresentação</label>
                        <textarea id="l_apresentacao" class="form-control" rows="2" maxlength="2000" placeholder="Um recado curto para quem vai agendar (opcional)"></textarea>
                    </div>
                    <div class="form-row">
                        <div class="form-group col-6 col-md-3">
                            <label for="l_antecedencia">Antecedência mínima</label>
                            <select id="l_antecedencia" class="custom-select"></select>
                        </div>
                        <div class="form-group col-6 col-md-3">
                            <label for="l_janela" class="obrigatorio">Dias à frente</label>
                            <input type="number" id="l_janela" class="form-control" min="1" max="365">
                        </div>
                        <div class="form-group col-6 col-md-3">
                            <label for="l_intervalo">Intervalo entre reuniões</label>
                            <select id="l_intervalo" class="custom-select"></select>
                        </div>
                        <div class="form-group col-6 col-md-3">
                            <label for="l_limite">Limite por dia</label>
                            <input type="number" id="l_limite" class="form-control" min="0" max="50" placeholder="Sem limite">
                        </div>
                    </div>
                    <h6 class="mt-2">Horários livres</h6>
                    <p class="ajuda mt-0">A página só oferece horários dentro destas faixas que não cruzem com compromissos da sua agenda nem com outros pedidos pendentes. Horário de Brasília.</p>
                    <div id="l_horarios" class="mb-3"></div>
                    <h6>Tipos de reunião</h6>
                    <p class="ajuda mt-0">Quem agenda escolhe um deles. "Confirmar sem minha aprovação" já inclui a reunião na sua agenda, sem esperar a sua resposta.</p>
                    <div id="l_tipos"></div>
                    <button type="button" class="btn btn-sm btn-light border" id="btnIncluirTipo"><i class="fas fa-plus mr-1"></i> Incluir tipo de reunião</button>
                </form>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>
                <button type="button" class="btn btn-primary" id="btnGravarLink"><i class="fas fa-save mr-1"></i> Gravar</button>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal-pedido" tabindex="-1" role="dialog" aria-labelledby="titulo-pedido" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo-pedido">Pedido de reunião</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body" id="corpo-pedido"></div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-danger mr-auto" id="btnRecusarPedido"><i class="fas fa-times mr-1"></i> Recusar</button>
                <button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>
                <button type="button" class="btn btn-primary" id="btnAceitarPedido"><i class="fas fa-check mr-1"></i> Aceitar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
