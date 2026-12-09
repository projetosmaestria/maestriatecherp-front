<style>
    .situacao-ordem { display: inline-block; padding: .15rem .55rem; border-radius: 1rem; font-size: .78rem; font-weight: 600; white-space: nowrap; }
    .situacao-A { background: #e8f1fb; color: #1d5fa8; }
    .situacao-F { background: #e6f4ea; color: #1e7b34; }
    .situacao-C { background: #fdecea; color: #a8321d; }
    .filtro-situacoes .custom-control { margin-right: 1rem; }
    #datatable-ordens tbody tr { cursor: pointer; }
    .tela .obrigatorio::after { content: " *"; color: #d33; }
    .campo-busca { background: #fff !important; cursor: pointer; }
    .tabela-pedidos td { vertical-align: middle; }
    /* Cores da grade do desktop: faturado parcialmente, baixado manualmente e pedido com garantia/cortesia/contrato */
    .tabela-pedidos.grid-padrao tr.ped-FP > td { background: #fff3cd; }
    .tabela-pedidos.grid-padrao tr.ped-BM > td { background: #f3e5f5; }
    .tabela-pedidos tr.ped-garantia td:nth-child(2) { box-shadow: inset 3px 0 0 #e67e22; }
    .tabela-pedidos .desconto-ordem { width: 6.5rem; text-align: right; margin-left: auto; }
    .totais-ordem { display: flex; flex-wrap: wrap; gap: .5rem 1.5rem; font-size: .9rem; }
    .totais-ordem b { font-variant-numeric: tabular-nums; }
    .numeros-ordem { display: flex; flex-wrap: wrap; gap: 1rem 2rem; }
    .numeros-ordem > div { display: flex; flex-direction: column; }
    .numeros-ordem b { font-size: 1.15rem; font-variant-numeric: tabular-nums; }
</style>
