<?php /* Janela "Nova comissão" (dist/js/editora/copyright_commissions/nova.js). */ ?>
<div class="modal fade" id="modal_comissao" tabindex="-1" role="dialog" aria-labelledby="titulo_comissao" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_comissao">Nova comissão</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <h6>1. O que calcular</h6>
                <div class="form-row">
                    <div class="form-group col-md-4">
                        <label for="filtro_co_empresa" class="obrigatorio">Empresa</label>
                        <select id="filtro_co_empresa" class="form-control"></select>
                    </div>
                    <div class="form-group col-6 col-md-2">
                        <label for="filtro_co_inicio">Vencimento de</label>
                        <input type="date" id="filtro_co_inicio" class="form-control">
                    </div>
                    <div class="form-group col-6 col-md-2">
                        <label for="filtro_co_fim" class="obrigatorio">até</label>
                        <input type="date" id="filtro_co_fim" class="form-control">
                    </div>
                    <div class="form-group col-md-4">
                        <?= parcial('editora/seletor', ['nome' => 'co_recebidos', 'rotulo' => 'Parcelas', 'opcoes' => ['S' => 'Só as recebidas', 'N' => 'Todas'], 'segmentos' => true]) ?>
                    </div>
                    <div class="form-group col-md-3"><?= parcial('param/mailing/campo_busca', ['nome' => 'co_autor', 'rotulo' => 'Autor', 'vazio' => 'Todos']) ?></div>
                    <div class="form-group col-md-3"><?= parcial('param/mailing/campo_busca', ['nome' => 'co_produto', 'rotulo' => 'Produto', 'vazio' => 'Todos']) ?></div>
                    <div class="form-group col-md-3"><?= parcial('param/mailing/campo_busca', ['nome' => 'co_projeto', 'rotulo' => 'Projeto', 'vazio' => 'Todos']) ?></div>
                    <div class="form-group col-md-3"><?= parcial('param/mailing/campo_busca', ['nome' => 'co_atividade', 'rotulo' => 'Atividade do projeto', 'vazio' => 'Todas']) ?></div>
                </div>
                <button type="button" class="btn btn-outline-primary" id="co_calcular"><i class="fas fa-calculator mr-1"></i> Calcular</button>
                <span class="ajuda ml-2">Mostra as comissões, sem gravar.</span>
                <div id="co_resultado" class="mt-3" aria-live="polite"></div>
                <div id="co_pagamento" class="d-none">
                    <h6>2. Pagamento</h6>
                    <?= parcial('editora/copyright_commissions/pagamento', ['prefixo' => 'co']) ?>
                    <div class="ajuda">Os títulos a pagar só são gerados quando o lote é finalizado. Esses dados podem ser trocados lá.</div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="co_gravar" disabled><i class="fas fa-save mr-1"></i> Gravar lote</button>
            </div>
        </div>
    </div>
</div>
