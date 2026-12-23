<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Integrações > MaestriaTech Pagamentos (link de pagamento): configuração por empresa (tabela integracao_increazy do SAX desktop,
 * antes no menu "Recebimentos > MaestriaTech Pagamentos" da tela Empresas). Permissões: 1014 (.01 consultar, .03 alterar,
 * .06 testar) ou, na transição, 315.
 */
$busca = function (string $campo, string $rotulo, string $ajuda = '') use ($bloqueio_alterar) {
    return '<div class="form-group"><label for="xp_' . $campo . '_texto">' . $rotulo . '</label><div class="input-group">'
        . '<input type="hidden" id="xp_' . $campo . '" class="campo-xp">'
        . '<input type="text" class="form-control" id="xp_' . $campo . '_texto" readonly placeholder="Nenhum">'
        . '<div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-buscar="' . $campo . '" title="Buscar ' . esc(mb_strtolower($rotulo), 'attr') . '" ' . $bloqueio_alterar . '><i class="fas fa-search"></i></button></div>'
        . '</div>' . ($ajuda !== '' ? '<p class="ajuda mb-0">' . $ajuda . '</p>' : '') . '</div>';
};
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>MaestriaTech Pagamentos</h1>
                <small class="text-muted">Link de pagamento com PIX, boleto e cartão para títulos a receber, orçamentos e pedidos.</small>
            </div>
            <div class="tela-acoes align-items-center">
                <?= botao_ajuda('saxweb-integracao-xkey-pagamentos', 'a integração com o MaestriaTech Pagamentos') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <input type="hidden" id="empresa_inicial" value="<?= esc((string) ($empresa ?? '')) ?>">

        <div id="xp_sem_empresa" class="card d-none">
            <div class="card-body text-center py-5">
                <i class="fas fa-store fa-2x mb-3 text-muted" style="opacity:.5"></i>
                <h5 class="font-weight-bold" id="sem_empresa_titulo">O MaestriaTech Pagamentos não está ativado</h5>
                <p class="text-muted mb-3" id="sem_empresa_texto"></p>
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-primary" id="sem_empresa_loja"><i class="fas fa-store mr-1"></i> Abrir a loja de integrações</a>
            </div>
        </div>

        <form id="form_xp" class="d-none" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                    <h3 class="card-title mb-0">Empresa e situação</h3>
                    <span id="xp_estado" class="ml-auto"></span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group">
                            <label for="xp_empresa">Empresa</label>
                            <select id="xp_empresa" class="form-control"></select>
                            <p class="ajuda mb-0">Cada empresa tem a própria configuração. Só aparecem as empresas liberadas para você que têm o MaestriaTech Pagamentos ativado na <a href="<?= base_url('param/integracoes/loja') ?>" id="link_loja">Loja de integrações</a>.</p>
                        </div>
                        <div class="col-lg-6 col-12 form-group">
                            <label class="d-block" for="xp_ativo">Integração ligada</label>
                            <div class="d-flex align-items-start" style="gap:.75rem">
                                <div class="custom-control custom-switch custom-switch-lg mt-1">
                                    <input type="checkbox" class="custom-control-input campo-xp" id="xp_ativo">
                                    <label class="custom-control-label" for="xp_ativo"><span class="sr-only">Integração ligada</span></label>
                                </div>
                                <p class="ajuda mb-0">Ligada, Recebimentos, Orçamentos e Pedidos mostram "Link de pagamento" em Mais ações, e o Tipo de Pag./Receb. mostra o cartão "Link de pagamento". Desligada, os dados gravados são mantidos.</p>
                            </div>
                        </div>
                    </div>
                    <div class="alert alert-warning small py-2 mb-0 d-none" id="xp_sem_tipo"><i class="fas fa-exclamation-triangle mr-1"></i>Nenhum tipo de recebimento desta empresa está marcado para o link. Marque em <a href="<?= base_url('financial/receipt_type') ?>">Financeiro &gt; Tipo de Pag./Receb.</a>, no cartão "Link de pagamento".</div>
                    <p class="ajuda mb-0 d-none" id="xp_tipos"></p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Conexão</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-12 form-group">
                            <label for="xp_url">URL</label>
                            <input type="url" class="form-control campo-xp" id="xp_url" maxlength="500" autocomplete="off" placeholder="https://">
                            <p class="ajuda mb-0">Endereço do serviço, fornecido pela MaestriaTech.</p>
                        </div>
                        <div class="col-lg-6 col-12 form-group">
                            <label for="xp_token">Token</label>
                            <input type="password" class="form-control campo-xp" id="xp_token" maxlength="2000" autocomplete="new-password">
                            <p class="ajuda mb-0" id="xp_token_ajuda"></p>
                        </div>
                        <div class="col-lg-6 col-12 form-group">
                            <label for="xp_hash">Hash de consulta</label>
                            <input type="password" class="form-control campo-xp" id="xp_hash" maxlength="2000" autocomplete="new-password">
                            <p class="ajuda mb-0" id="xp_hash_ajuda"></p>
                        </div>
                    </div>
                    <div class="alert small py-2 mb-0 d-none" id="xp_resultado" role="status" aria-live="polite"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Envio pelo WhatsApp</h3></div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-lg-6 col-12 form-group mb-0">
                            <label for="xp_carta">Carta de cobrança</label>
                            <select id="xp_carta" class="form-control campo-xp"></select>
                            <p class="ajuda mb-0" id="xp_carta_ajuda"></p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title mb-0">Crédito de orçamentos e pedidos</h3></div>
                <div class="card-body pb-1">
                    <p class="ajuda mt-0">Quando o cliente paga o link de um orçamento ou pedido, o Maestria ERP cria um crédito para ele com estes dados. Sem o tipo de recebimento, o link não aparece em Vendas.</p>
                    <div class="row">
                        <div class="col-lg-4 col-sm-6 col-12"><?= $busca('tipo', 'Tipo de recebimento', 'Precisa ter "Usa pagamento/recebimento antecipado" marcado. As formas e a validade do link vêm dele.') ?></div>
                        <div class="col-lg-4 col-sm-6 col-12"><?= $busca('plano', 'Plano financeiro') ?></div>
                        <div class="col-lg-4 col-sm-6 col-12"><?= $busca('centro', 'Centro de custo') ?></div>
                        <div class="col-lg-4 col-sm-6 col-12"><?= $busca('projeto', 'Projeto') ?></div>
                        <div class="col-lg-4 col-sm-6 col-12"><?= $busca('atividade', 'Atividade') ?></div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('param/integracoes/loja') ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-primary" id="btn_xp_testar" <?= $bloqueio_testar ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                <button type="button" class="btn btn-primary" id="btn_xp_salvar" <?= $bloqueio_alterar ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
