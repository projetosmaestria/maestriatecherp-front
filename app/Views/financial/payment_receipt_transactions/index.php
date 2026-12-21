<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Campo de seleção por busca (código oculto + texto + lupa), no padrão de Fornecedores
$busca = function (string $id, string $rotulo, bool $obrigatorio = false, string $vazio = '') {
    return '<div class="form-group" data-campo="' . $id . '">'
        . '<label for="' . $id . '-texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
        . '<div class="input-group"><input type="hidden" id="' . $id . '_id">'
        . '<span id="' . $id . '-texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="' . $rotulo . '" data-vazio="' . esc($vazio, 'attr') . '">' . esc($vazio) . '</span>'
        . '<div class="input-group-append"><button type="button" id="' . $id . '-buscar" class="btn btn-default" title="Buscar"><i class="fa fa-search"></i></button>'
        . '<button type="button" id="' . $id . '-limpar" class="btn btn-default d-none" title="Remover seleção"><i class="fa fa-times"></i></button></div></div></div>';
};
// Lado do cadastro: títulos a receber do cliente (R) ou a pagar ao fornecedor (P), com marcação e total
$lado = function (string $tipo, string $titulo, string $pessoa) {
    return '<section class="col-12 col-lg-6 mb-3" aria-label="' . $titulo . '"><div class="tr-lado tr-lado-' . strtolower($tipo) . '" data-lado="' . $tipo . '">'
        . '<header class="tr-lado-topo"><h3>' . $titulo . '</h3><div class="btn-group btn-group-sm" role="group" aria-label="Marcação">'
        . '<button type="button" class="btn btn-light border" data-marcar="todos" title="Marcar todos">Todos</button>'
        . '<button type="button" class="btn btn-light border" data-marcar="nenhum" title="Desmarcar todos">Nenhum</button>'
        . '<button type="button" class="btn btn-light border" data-marcar="inverter" title="Inverter a marcação">Inverter</button></div></header>'
        . '<div class="tr-lado-lista"><table class="table table-sm table-hover mb-0"><thead><tr><th class="tr-check"><span class="sr-only">Marcar</span></th>'
        . '<th>Documento</th><th class="d-none d-sm-table-cell">Empresa</th><th>Vencimento</th><th class="text-right">Valor</th></tr></thead>'
        . '<tbody><tr><td colspan="5" class="text-center text-muted py-4">Escolha o ' . $pessoa . ' para ver os títulos em aberto.</td></tr></tbody></table></div>'
        . '<footer class="tr-lado-rodape"><span class="tr-qtd">Nenhum marcado</span><strong class="tr-total">R$ 0,00</strong></footer></div></section>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Transação com recebimentos</h1>
                <p>Encontro de contas: títulos a receber de um cliente baixam títulos a pagar de um fornecedor</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-transacao-com-recebimentos', 'a transação com recebimentos') ?>
                <button type="button" id="btnNova" class="btn btn-primary"><i class="fas fa-plus mr-1"></i> Nova transação</button>
            </div>
        </header>
    </div>
</div>

<div class="content tela" id="tela_transacoes">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-transacoes" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <option value="TODAS">Todas</option>
                            <option value="PENDENTES">Pendentes</option>
                            <option value="EFETUADAS">Efetuadas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo_data">Período por</label>
                        <select id="filtro_tipo_data" class="form-control">
                            <option value="CADASTRO">Data de cadastro</option>
                            <option value="BAIXA">Data da baixa</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_data_inicial">De / até</label>
                        <div class="tr-datas">
                            <input type="date" id="filtro_data_inicial" class="form-control" aria-label="Data inicial">
                            <span class="text-muted">a</span>
                            <input type="date" id="filtro_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="filtro-largo"><?= $busca('filtro_cliente', 'Cliente', false, 'Todos') ?></div>
                    <div class="filtro-largo"><?= $busca('filtro_fornecedor', 'Fornecedor', false, 'Todos') ?></div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <input type="search" id="filtro_texto" class="form-control" maxlength="100" placeholder="Código ou descrição">
                    </div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar os filtros ao padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Transações">
            <div class="card-body">
                <div id="datatable-list-transacoes">
                    <table id="datatable-transacoes" class="table grid-padrao w-100">
                        <thead><tr>
                            <th>Código</th><th>Descrição</th><th>Cliente</th><th>Fornecedor</th><th>Baixa</th>
                            <th class="text-right">A receber</th><th class="text-right">A pagar</th><th class="text-right" title="A receber − a pagar">Diferença</th>
                            <th>Situação</th><th class="text-right">Ações</th>
                        </tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
                <p class="tr-notas">Ao efetuar, os títulos de cada lado são baixados em ordem crescente de valor até o menor dos dois totais. O que passar fica
                    em aberto num título novo (baixa parcial) e os títulos que não forem usados saem da transação.</p>
            </div>
        </section>
    </div>
</div>

<!-- Cadastro (nova / alterar) -->
<div class="modal fade" id="modal-transacao" tabindex="-1" role="dialog" aria-labelledby="titulo_transacao" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <div><h5 class="modal-title" id="titulo_transacao">Nova transação</h5><div class="grid-subtitulo" id="subtitulo_transacao">Escolha o cliente e o fornecedor e marque os títulos de cada lado</div></div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <form id="form-transacao" onsubmit="return false" novalidate>
                    <div class="row">
                        <div class="col-12 col-md-8 form-group">
                            <label for="tr_descricao" class="obrigatorio">Descrição</label>
                            <input type="text" id="tr_descricao" class="form-control" maxlength="200" placeholder="Ex.: acerto de contas de dezembro">
                        </div>
                        <div class="col-12 col-md-4 form-group">
                            <label for="tr_data_baixa" class="obrigatorio">Data da baixa</label>
                            <input type="date" id="tr_data_baixa" class="form-control">
                        </div>
                        <div class="col-12 col-md-6"><?= $busca('tr_cliente', 'Cliente', true) ?></div>
                        <div class="col-12 col-md-6"><?= $busca('tr_fornecedor', 'Fornecedor', true) ?></div>
                    </div>
                    <div class="row">
                        <?= $lado('R', 'Recebimentos do cliente', 'cliente') ?>
                        <?= $lado('P', 'Pagamentos ao fornecedor', 'fornecedor') ?>
                    </div>
                    <div class="tr-resumo" id="tr_resumo" aria-live="polite"></div>
                </form>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="button" id="btnGravar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Gravar</button>
            </div>
        </div>
    </div>
</div>

<style>
    /* Só desta tela: período, lados do cadastro (receber/pagar), resumo e prévia da efetivação */
    .tr-datas { display: flex; align-items: center; gap: .35rem; }
    .tr-datas input { flex: 1 1 0; min-width: 0; }
    .tr-notas { margin: .75rem 0 0; padding: 0 1rem .75rem; font-size: .78rem; color: #64748b; }
    .tr-lado { border: 1px solid #e5e9f0; border-radius: 12px; overflow: hidden; height: 100%; display: flex; flex-direction: column; }
    .tr-lado-r { border-top: 4px solid #16a34a; }
    .tr-lado-p { border-top: 4px solid #dc2626; }
    .tr-lado-topo { display: flex; justify-content: space-between; align-items: center; gap: .5rem; padding: .5rem .75rem; background: #f8fafc; flex-wrap: wrap; }
    .tr-lado-topo h3 { font-size: .95rem; font-weight: 600; margin: 0; }
    .tr-lado-lista { max-height: 320px; overflow-y: auto; flex: 1 1 auto; }
    .tr-lado-lista thead th { position: sticky; top: 0; background: #fff; z-index: 1; font-size: .78rem; color: #64748b; }
    .tr-lado-lista td { font-size: .85rem; vertical-align: middle; }
    .tr-lado-lista tr.tr-marcado td { background: #eef6ff; }
    .tr-check { width: 2rem; }
    .tr-lado-rodape { display: flex; justify-content: space-between; padding: .5rem .75rem; border-top: 1px solid #e5e9f0; background: #f8fafc; font-size: .9rem; }
    .tr-resumo { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: .75rem; }
    .tr-cartao { border: 1px solid #e5e9f0; border-radius: 12px; padding: .6rem .9rem; background: #fff; }
    .tr-cartao h4 { font-size: .75rem; text-transform: uppercase; letter-spacing: .03em; color: #64748b; margin: 0 0 .2rem; }
    .tr-cartao .tr-valor { font-size: 1.2rem; font-weight: 700; white-space: nowrap; }
    .tr-cartao small { color: #64748b; display: block; }
    .tr-cartao.tr-receber { border-left: 4px solid #16a34a; }
    .tr-cartao.tr-pagar { border-left: 4px solid #dc2626; }
    .tr-cartao.tr-dif { border-left: 4px solid #2563eb; }
    .tr-negativo { color: #b91c1c !important; }
    .tr-positivo { color: #166534 !important; }
    .tr-previa-lado h4 { font-size: .95rem; font-weight: 600; margin: .75rem 0 .35rem; }
    .tr-previa-lado tr.tr-parcial td { background: #fff7e6; }
    .tr-previa-lado tr.tr-fora td { color: #94a3b8; text-decoration: line-through; }
    @media (max-width: 767.98px) {
        .tr-lado-lista { max-height: 260px; }
    }
</style>
<?= $this->endSection() ?>
