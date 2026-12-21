<?php
/*
 * Seções do cadastro de produtos que vieram do menu de contexto da consulta de produtos do SAX desktop (decisão de
 * 28/11/2026: "itens futuros como seções do cadastro"). Cada uma grava na hora pela API, sem depender do Salvar,
 * também na visualização; o JS é public/dist/js/general/products/form/secoes_desktop.js (iniciarSecoesDesktop).
 *   Setores: local e estoque mínimo  (Local do Produto 009.42 + histórico; Estoque mínimo por setor 009.03)
 *   Códigos extras                   (009.03)
 *   Comissão de montagem             (009.03; só as empresas liberadas ao usuário)
 *   Classificação do produto         (009.41 Classificação de Produtos; árvore em Vendas > Classificação de produtos)
 *   Capacidade por tipo de veículo   (009.03; base da previsão de viagem do orçamento; só aparece com a tabela do
 *                                    desktop e o parâmetro "Previsão de viagens"; JS em form/cargas.js)
 * Sem a permissão os campos e botões continuam visíveis e o clique mostra o aviso (data-aviso-* do card); a API
 * confere de novo.
 */
$novo = ($method ?? '') == 'create';
$aviso_novo = '<p class="text-muted mb-0"><i class="fas fa-info-circle mr-1"></i> Salve o produto para preencher esta seção.</p>';
$cabecalho = function (string $id, string $titulo, string $resumo, string $badge) {
    return '<div class="card-header"><a data-toggle="collapse" href="#' . $id . '" role="button" aria-expanded="false" aria-controls="' . $id . '">'
        . '<span>' . $titulo . ' <span class="badge badge-light ml-1 d-none" id="' . $badge . '"></span> <small class="d-none d-md-inline">· ' . $resumo . '</small></span>'
        . '<i class="fas fa-angle-down"></i></a></div>';
};
?>
<div class="card" id="produto_setores" <?= bloqueio_permissao('009.42', 'data-aviso-local') ?> <?= bloqueio_permissao('009.03', 'data-aviso-minimo') ?>>
    <?= $cabecalho('secao_setores', 'Setores: local e estoque mínimo', 'onde o produto fica em cada setor, com o histórico de trocas', 'setores_produto_qtd') ?>
    <div id="secao_setores" class="collapse">
        <div class="card-body">
            <?php if ($novo): ?>
                <?= $aviso_novo ?>
            <?php else: ?>
                <p class="ajuda mt-0 mb-2"><i class="fas fa-bolt mr-1"></i> Grava na hora com o botão "Gravar setores", sem precisar do Salvar. Local exige a permissão 009.42 (Altera Local do Produto); estoque mínimo por setor, a 009.03 (Alterar). Só aparecem os setores ativos das empresas liberadas para você.</p>
                <div id="lista_setores_produto" class="mb-2"><p class="text-muted mb-0">Carregando...</p></div>
                <button type="button" class="btn btn-sm btn-outline-primary d-none" id="btn_gravar_setores"><i class="fas fa-save mr-1"></i> Gravar setores</button>
            <?php endif ?>
        </div>
    </div>
</div>

<div class="card" id="produto_codigos_extras" <?= bloqueio_permissao('009.03', 'data-aviso-codigos') ?>>
    <?= $cabecalho('secao_codigos_extras', 'Códigos extras', 'outros códigos e códigos de barras do produto', 'codigos_extras_qtd') ?>
    <div id="secao_codigos_extras" class="collapse">
        <div class="card-body">
            <?php if ($novo): ?>
                <?= $aviso_novo ?>
            <?php else: ?>
                <p class="ajuda mt-0 mb-2"><i class="fas fa-bolt mr-1"></i> Grava na hora com "Gravar códigos". Exige a permissão Alterar (009.03). Código extra até 20 caracteres e código de barras até 15; o mesmo código não pode se repetir no produto.</p>
                <div id="lista_codigos_extras" class="mb-2"><p class="text-muted mb-0">Carregando...</p></div>
                <div class="d-flex flex-wrap" style="gap:.5rem">
                    <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_incluir_codigo_extra"><i class="fas fa-plus mr-1"></i> Incluir código</button>
                    <button type="button" class="btn btn-sm btn-outline-primary" id="btn_gravar_codigos_extras"><i class="fas fa-save mr-1"></i> Gravar códigos</button>
                </div>
            <?php endif ?>
        </div>
    </div>
</div>

<div class="card" id="produto_comissao_montagem" <?= bloqueio_permissao('009.03', 'data-aviso-comissao') ?>>
    <?= $cabecalho('secao_comissao_montagem', 'Comissão de montagem', 'valor pago por montagem em cada empresa e setor', 'comissao_montagem_qtd') ?>
    <div id="secao_comissao_montagem" class="collapse">
        <div class="card-body">
            <?php if ($novo): ?>
                <?= $aviso_novo ?>
            <?php else: ?>
                <p class="ajuda mt-0 mb-2"><i class="fas fa-bolt mr-1"></i> Grava na hora com "Gravar comissão". Exige a permissão Alterar (009.03). Empresa, setor e valor são obrigatórios, uma linha por empresa e setor; só aparecem as empresas liberadas para você.</p>
                <div id="lista_comissao_montagem" class="mb-2"><p class="text-muted mb-0">Carregando...</p></div>
                <div class="d-flex flex-wrap" style="gap:.5rem">
                    <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_incluir_comissao"><i class="fas fa-plus mr-1"></i> Incluir comissão</button>
                    <button type="button" class="btn btn-sm btn-outline-primary" id="btn_gravar_comissao"><i class="fas fa-save mr-1"></i> Gravar comissão</button>
                </div>
            <?php endif ?>
        </div>
    </div>
</div>

<div class="card" id="produto_classificacao" <?= bloqueio_permissao('009.41', 'data-aviso-classificacao') ?>>
    <?= $cabecalho('secao_classificacao', 'Classificação do produto', 'posição do produto na árvore de classificações', 'classificacao_produto_qtd') ?>
    <div id="secao_classificacao" class="collapse">
        <div class="card-body">
            <?php if ($novo): ?>
                <?= $aviso_novo ?>
            <?php else: ?>
                <p class="ajuda mt-0 mb-2"><i class="fas fa-bolt mr-1"></i> Grava na hora ao escolher. Exige a permissão 009.41 (Classificação de Produtos). As classificações são cadastradas em Cadastros &gt; Produtos &gt; Classificação de produtos.</p>
                <div id="classificacao_atual" class="mb-2"><p class="text-muted mb-0">Carregando...</p></div>
                <div class="d-flex flex-wrap" style="gap:.5rem">
                    <button type="button" class="btn btn-sm btn-outline-primary" id="btn_escolher_classificacao"><i class="fas fa-sitemap mr-1"></i> Escolher classificação</button>
                    <button type="button" class="btn btn-sm btn-outline-secondary d-none" id="btn_remover_classificacao"><i class="fas fa-times mr-1"></i> Tirar a classificação</button>
                </div>
            <?php endif ?>
        </div>
    </div>
</div>

<div class="card d-none" id="produto_cargas" <?= bloqueio_permissao('009.03', 'data-aviso-cargas') ?>>
    <?= $cabecalho('secao_cargas', 'Capacidade por tipo de veículo', 'quantas unidades cabem numa viagem de cada veículo', 'cargas_produto_qtd') ?>
    <div id="secao_cargas" class="collapse">
        <div class="card-body">
            <?php if ($novo): ?>
                <?= $aviso_novo ?>
            <?php else: ?>
                <p class="ajuda mt-0 mb-2"><i class="fas fa-bolt mr-1"></i> Grava na hora com "Gravar capacidade". Exige a permissão Alterar (009.03). Informe quantas unidades do produto cabem numa viagem de cada tipo de veículo (ex.: Carreta 140, Truck 76): a previsão de viagem do orçamento usa esses números para sugerir os veículos e a quantidade de viagens. Só os tipos de veículo ativos podem ser incluídos.</p>
                <div id="lista_cargas_produto" class="mb-2"><p class="text-muted mb-0">Carregando...</p></div>
                <div class="d-flex flex-wrap" style="gap:.5rem">
                    <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_incluir_carga"><i class="fas fa-plus mr-1"></i> Incluir tipo de veículo</button>
                    <button type="button" class="btn btn-sm btn-outline-primary" id="btn_gravar_cargas"><i class="fas fa-save mr-1"></i> Gravar capacidade</button>
                </div>
            <?php endif ?>
        </div>
    </div>
</div>
