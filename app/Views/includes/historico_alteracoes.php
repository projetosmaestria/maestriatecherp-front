<?php
/*
 * Seção recolhível "Histórico de alterações" (auditoria em xlog.log_alteracao).
 * Inclua dentro de .secoes-recolhiveis nas telas de visualização/edição e inicie no JS com
 * iniciarHistorico({ tabela, registroId }) de public/dist/js/helpers/historico.js.
 * Segue a permissão de Parâmetros > Log de usuário (065.01): sem ela, a seção não é exibida
 * (a API também recusa a consulta).
 */
if (! has_permission('065.01')) {
    return;
}
?>
<div class="card">
    <div class="card-header">
        <a data-toggle="collapse" href="#secao_historico" role="button" aria-expanded="false" aria-controls="secao_historico">
            <span>Histórico de alterações <small class="d-none d-md-inline">· quem alterou, quando e o que mudou <span class="historico-total"></span></small></span>
            <i class="fas fa-angle-down"></i>
        </a>
    </div>
    <div id="secao_historico" class="collapse">
        <div class="card-body">
            <p class="historico-status text-muted mb-0">Carregando...</p>
            <ul class="historico-lista"></ul>
            <div class="text-center">
                <button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button>
            </div>
        </div>
    </div>
</div>
