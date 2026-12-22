<?php /* Janela "Finalizar lote" (dist/js/editora/copyright_commissions/lote.js). */ ?>
<div class="modal fade" id="modal_finalizar" tabindex="-1" role="dialog" aria-labelledby="titulo_finalizar" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_finalizar">Finalizar lote</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <p id="fl_resumo" class="mb-3"></p>
                <?= parcial('editora/copyright_commissions/pagamento', ['prefixo' => 'fl']) ?>
                <div class="ajuda">Cada comissão gera um título a pagar do autor. O estorno do lote exclui os títulos que ainda não foram pagos.</div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="fl_finalizar"><i class="fas fa-check mr-1"></i> Finalizar e gerar títulos</button>
            </div>
        </div>
    </div>
</div>
