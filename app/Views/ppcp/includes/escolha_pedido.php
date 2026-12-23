<?php
/**
 * Passo "Pedido" do Gerador de OPs e do Importador de estruturas: filtros e grid dos pedidos de venda.
 * A grid e os filtros são ligados por criarEscolhaPedido() de dist/js/ppcp/utils/escolha_pedido.js.
 *   $situacoes = ['AI' => 'Pedido', ...]  situações aceitas pela ferramenta
 */
?>
<div class="card tn-card-filtros">
    <div class="card-body">
        <form id="filtros_pedido" class="tela-filtros" onsubmit="return false" role="search">
            <div class="form-group filtro-largo">
                <label for="pedido_texto">Buscar pedido</label>
                <div class="campo-busca-icone">
                    <i class="fas fa-search" aria-hidden="true"></i>
                    <input type="search" id="pedido_texto" class="form-control" autocomplete="off" placeholder="Nº do pedido, código interno, cliente ou vendedor">
                </div>
            </div>
            <div class="form-group">
                <label for="pedido_situacao">Situação</label>
                <select id="pedido_situacao" class="form-control">
                    <option value="">Todas</option>
                    <?php foreach ($situacoes as $valor => $nome): ?>
                        <option value="<?= esc($valor) ?>"><?= esc($nome) ?></option>
                    <?php endforeach ?>
                </select>
            </div>
            <div class="tela-resumo tn-resumo" id="pedido_resumo" aria-live="polite"></div>
            <div class="form-group filtro-botoes">
                <button type="button" id="btnLimparPedidos" class="btn btn-light border" title="Limpar os filtros"><i class="fas fa-eraser mr-1"></i> Limpar</button>
            </div>
        </form>
    </div>
</div>
<div class="card tn-card-grid">
    <div class="card-body">
        <table id="grid_pedidos" class="table grid-padrao" style="width:100%">
            <thead><tr><th>Pedido</th><th>Cliente</th><th>Marca</th><th>Data</th><th>Situação</th><th>Ordens de produção</th><th></th></tr></thead>
            <tbody></tbody>
        </table>
    </div>
</div>
