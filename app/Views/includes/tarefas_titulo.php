<?php
/**
 * Seção "Tarefas" do formulário de Recebimentos e Pagamentos, dentro de .secoes-recolhiveis.
 * JS: carregarTarefas(tipo, codigo) de public/dist/js/financial/titulos_tarefas.js.
 * Espera $permissao_tarefa: 102.28 (recebimentos) ou 115.19 (pagamentos).
 */
?>
<div class="card">
    <div class="card-header">
        <a data-toggle="collapse" href="#secao_tarefas" role="button" aria-expanded="false" aria-controls="secao_tarefas">
            <span>Tarefas <span id="resumo_tarefas"></span> <small class="d-none d-md-inline">· o que falta fazer com este título, com responsável e prazo</small></span>
            <i class="fas fa-angle-down"></i>
        </a>
    </div>
    <div id="secao_tarefas" class="collapse">
        <div class="card-body">
            <button type="button" class="btn btn-sm btn-outline-primary mb-3" <?= bloqueio_permissao($permissao_tarefa) ?: 'id="btn_nova_tarefa"' ?>><i class="fas fa-plus mr-1"></i>Adicionar tarefa</button>
            <div id="lista_tarefas"><p class="text-muted mb-0">Carregando...</p></div>
            <div class="ajuda mt-2">As tarefas também aparecem em Minhas tarefas, para o responsável e os participantes. Baixar o título não conclui a tarefa.</div>
        </div>
    </div>
</div>
