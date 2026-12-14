<?php /* Quadro do funil (colunas por fase e cartões arrastáveis): funil de vendas das oportunidades e funil de leads. */ ?>
<style>
    /* Funil: colunas lado a lado (rolagem dentro do quadro); no celular, uma fase abaixo da outra */
    .funil-quadro { display: flex; gap: .75rem; overflow-x: auto; padding-bottom: .75rem; align-items: flex-start; }
    .funil-coluna { flex: 0 0 280px; background: #f4f6f8; border-radius: 12px; display: flex; flex-direction: column; max-height: calc(100vh - 220px); border: 2px solid transparent; }
    .funil-coluna.funil-alvo { border-color: #1e1d3f; background: #eaf0f4; }
    .funil-cabecalho { padding: .65rem .75rem .5rem; border-top: 4px solid var(--funil-cor, #9aa5b1); border-radius: 12px 12px 0 0; }
    .funil-cabecalho h2 { font-size: .95rem; font-weight: 600; margin: 0; display: flex; justify-content: space-between; gap: .5rem; }
    .funil-cabecalho .funil-valor { font-size: .85rem; color: #1e1d3f; font-weight: 600; }
    .funil-barra { height: 4px; background: #dde3e8; border-radius: 2px; margin-top: .4rem; overflow: hidden; }
    .funil-barra span { display: block; height: 100%; background: #1e1d3f; }
    .funil-lista { padding: .25rem .5rem .5rem; overflow-y: auto; flex: 1 1 auto; min-height: 60px; }
    .funil-cartao { background: #fff; border-radius: 10px; padding: .55rem .65rem; margin-bottom: .5rem; box-shadow: 0 1px 2px rgba(0, 0, 0, .08); cursor: pointer; border-left: 3px solid transparent; }
    .funil-cartao:hover, .funil-cartao:focus { box-shadow: 0 2px 6px rgba(0, 0, 0, .15); outline: none; }
    .funil-cartao.funil-ativo { border-left-color: #1e1d3f; }
    .funil-cartao[draggable="true"] { cursor: grab; }
    .funil-cartao .grid-titulo { font-size: .88rem; }
    .funil-cartao .funil-rodape { display: flex; justify-content: space-between; align-items: center; gap: .5rem; font-size: .8rem; margin-top: .35rem; flex-wrap: wrap; }
    .funil-mais { font-size: .8rem; text-align: center; color: #6c757d; padding: .25rem; }
    @media (max-width: 767.98px) {
        .funil-quadro { flex-direction: column; overflow-x: visible; }
        .funil-coluna { flex: 1 1 auto; width: 100%; max-height: none; }
        .funil-coluna.funil-recolhida .funil-lista { display: none; }
        .funil-cabecalho { cursor: pointer; }
    }
</style>
