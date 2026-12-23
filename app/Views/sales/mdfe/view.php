<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1 id="titulo_mdfe">MDF-e <small class="text-muted">nº <?= esc($id) ?></small></h1>
                <div id="situacao_mdfe" class="mt-1"></div>
            </div>
            <div class="tela-acoes">
                <button <?= bloqueio_permissao('033.20') ?> type="button" class="btn btn-primary d-none" id="btn_transmitir"><i class="fas fa-paper-plane mr-1"></i> Transmitir</button>
                <button <?= bloqueio_permissao('033.20') ?> type="button" class="btn btn-outline-secondary d-none" id="btn_consultar"><i class="fas fa-sync-alt mr-1"></i> Consultar na SEFAZ</button>
                <button <?= bloqueio_permissao('033.02') ?> type="button" class="btn btn-outline-secondary d-none" id="btn_damdfe"><i class="fas fa-file-pdf mr-1"></i> Imprimir DAMDFE</button>
                <div class="btn-group d-none" id="grupo_xml">
                    <button <?= bloqueio_permissao('033.20') ?> type="button" class="btn btn-outline-secondary" id="btn_xml"><i class="fas fa-file-code mr-1"></i> Baixar XML</button>
                    <button <?= bloqueio_permissao('033.20') ?> type="button" class="btn btn-outline-secondary d-none" id="btn_xml_cancelamento"><i class="fas fa-file-excel mr-1"></i> XML do cancelamento</button>
                </div>
                <a <?= bloqueio_permissao('033.01') ?> href="<?= base_url('sales/mdfe/edit/' . $id) ?>" class="btn btn-outline-primary d-none" id="btn_alterar"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                    <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                </div>
                <?php if ($pode_excluir): ?>
                    <button type="button" class="btn btn-outline-danger d-none" id="btn_excluir"><i class="fas fa-trash-alt mr-1"></i> Excluir</button>
                <?php endif ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('033.20', 'data-aviso-transmitir') ?> <?= bloqueio_permissao('033.03', 'data-aviso-cancelar') ?> <?= bloqueio_permissao('033.02', 'data-aviso-damdfe') ?>>
    <div class="container-fluid">
        <input type="hidden" id="id" value="<?= esc($id) ?>">
        <div class="alert alert-warning d-none" id="aviso_erro_gravacao" role="alert">
            <i class="fas fa-exclamation-triangle mr-1"></i> Houve erro na gravação deste MDF-e. Exclua e refaça o MDF-e.
        </div>
        <div class="alert alert-warning d-none" id="aviso_transmissao" role="status"></div>
        <div class="alert alert-light border small" role="note">
            <i class="fas fa-info-circle text-info mr-1"></i>
            Encerrar e cancelar ficam em "Mais ações". Recuperar o XML continua no SAX desktop (Gerenciador de Documentos Fiscais - MDF-e). Só dá para alterar o MDF-e não transmitido ou rejeitado.
        </div>

        <div class="row">
            <div class="col-12 col-xl-6">
                <div class="card"><div class="card-header"><h2 class="card-title">Transmissão</h2></div><div class="card-body" id="secao_transmissao"></div></div>
                <div class="card"><div class="card-header"><h2 class="card-title">Percurso</h2></div><div class="card-body" id="secao_percurso"></div></div>
                <div class="card"><div class="card-header"><h2 class="card-title">Carga</h2></div><div class="card-body" id="secao_carga"></div></div>
            </div>
            <div class="col-12 col-xl-6">
                <div class="card"><div class="card-header"><h2 class="card-title">Transporte</h2></div><div class="card-body" id="secao_transporte"></div></div>
                <div class="card"><div class="card-header"><h2 class="card-title">Veículo e reboque</h2></div><div class="card-body" id="secao_veiculo"></div></div>
                <div class="card"><div class="card-header"><h2 class="card-title">Condutores</h2></div><div class="card-body p-0" id="secao_condutores"></div></div>
            </div>
        </div>

        <div class="card"><div class="card-header"><h2 class="card-title">Notas referenciadas</h2></div><div class="card-body p-0" id="secao_notas"></div></div>
        <div class="row">
            <div class="col-12 col-xl-6">
                <div class="card"><div class="card-header"><h2 class="card-title">CIOT</h2></div><div class="card-body p-0" id="secao_ciot"></div></div>
            </div>
            <div class="col-12 col-xl-6">
                <div class="card"><div class="card-header"><h2 class="card-title">Seguros</h2></div><div class="card-body p-0" id="secao_seguros"></div></div>
            </div>
        </div>
        <div class="card d-none" id="cartao_pagamento"><div class="card-header"><h2 class="card-title">Pagamento do frete</h2></div><div class="card-body" id="secao_pagamento"></div></div>
        <div class="card"><div class="card-header"><h2 class="card-title">Observações</h2></div><div class="card-body" id="secao_observacoes"></div></div>

        <div class="barra-acoes">
            <a href="<?= base_url('sales/mdfe') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
