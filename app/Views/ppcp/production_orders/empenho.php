<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * PPCP > Ajuste de empenho (1038), tela de operação por ordem de produção (desktop PCP/AjustesEmpenho.pas): componentes
 * com utilizado, perdido, setor e lotes; incluir, trocar e excluir componente; perdas com motivo; histórico; custos.
 * Sem $id (menu), a tela só oferece a busca de OP. JS em public/dist/js/ppcp/production_orders/empenho/principal.js.
 */
$avisos = [
    'gravar' => '1038.02', 'componentes' => '1038.03', 'perdas' => '1038.04', 'ordem' => '424.01',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Ajuste de empenho<?= $id ? ' <small class="text-muted">OP <span class="grid-numero">' . esc($id) . '</span></small>' : '' ?></h1>
                <p class="text-muted mb-0" id="subtitulo_empenho"><?= $id ? 'Carregando a ordem de produção...' : 'Escolha a ordem de produção para informar o utilizado, o perdido e o setor de cada componente.' ?></p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-ajuste-de-empenho', 'o ajuste de empenho') ?>
                <button type="button" class="btn btn-outline-secondary" id="btn_trocar_op"><i class="fas fa-search mr-1"></i> <?= $id ? 'Outra ordem' : 'Buscar ordem' ?></button>
                <?php if ($id): ?>
                    <a class="btn btn-outline-secondary" id="btn_imprimir_empenho" target="_blank" rel="noopener" href="<?= base_url('ppcp/production_orders/empenho/relatorio/' . (int) $id) ?>" <?= bloqueio_permissao('1038.05') ?> title="Relatório em PDF do empenho desta ordem"><i class="fas fa-print mr-1"></i> Imprimir</a>
                <?php endif ?>
                <span id="selo_situacao"></span>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-id="<?= esc($id, 'attr') ?>" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <?php if (!$id): ?>
            <div class="card">
                <div class="card-body text-center py-5">
                    <p class="mb-3"><i class="fas fa-balance-scale fa-2x text-muted"></i></p>
                    <p class="mb-3">O ajuste de empenho é feito por ordem de produção. Busque a ordem pelo número, pelo código da produção, pelo produto, pelo pedido ou pelo cliente.</p>
                    <button type="button" class="btn btn-primary" id="btn_buscar_op"><i class="fas fa-search mr-1"></i> Buscar ordem de produção</button>
                    <p class="ajuda mt-3 mb-0">Também abre pelo "Mais ações" da ordem em PPCP &gt; Ordens de produção e pelo botão "Ajustar empenho" da janela Encerrar.</p>
                </div>
            </div>
        <?php else: ?>
        <div id="carregando_empenho" class="text-center text-muted py-5"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando o empenho da ordem...</div>
        <div id="erro_empenho" class="alert alert-warning d-none" role="alert"></div>

        <form id="form-empenho" class="d-none" novalidate onsubmit="return false">
            <div id="aviso_leitura" class="alert alert-info d-none" role="status"></div>
            <div id="avisos_empenho" class="alert alert-warning d-none" role="status"></div>

            <!-- Ordem de produção -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Ordem de produção</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6"><div class="form-group"><label>Produto acabado</label><div class="grid-titulo" id="op_produto"></div><div class="grid-subtitulo" id="op_produto_detalhe"></div></div></div>
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Quantidade</label><div class="grid-numero" id="op_quantidade"></div></div></div>
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Situação</label><div id="op_situacao"></div></div></div>
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Lote</label><div id="op_lote"></div></div></div>
                        <div class="col-6 col-lg-3"><div class="form-group"><label>Código da produção</label><div class="grid-numero" id="op_cod_producao"></div></div></div>
                        <div class="col-6 col-lg-3"><div class="form-group"><label>Início</label><div class="grid-numero" id="op_inicio"></div></div></div>
                        <div class="col-6 col-lg-3"><div class="form-group"><label>Término</label><div class="grid-numero" id="op_termino"></div></div></div>
                        <div class="col-6 col-lg-3"><div class="form-group"><label>Ordem</label><div><a <?= bloqueio_permissao('424.01') ?> href="<?= base_url('ppcp/production_orders/view/' . $id) ?>"><i class="fas fa-external-link-alt mr-1"></i>Abrir a ordem</a></div></div></div>
                    </div>
                </div>
            </div>

            <!-- Componentes (empenho) -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Componentes <small class="text-muted" id="resumo_componentes"></small></h2>
                    <div class="edicao-empenho"><div class="d-flex flex-wrap" style="gap:.5rem">
                        <button type="button" id="btn_utilizado_todos" class="btn btn-sm btn-outline-secondary" title="Copia a quantidade prevista para o utilizado de todos os componentes sem lote/série"><i class="fas fa-equals mr-1"></i> Utilizado = quantidade em todos</button>
                        <button type="button" id="btn_incluir_componente" class="btn btn-sm btn-primary" <?= bloqueio_permissao('1038.03') ?>><i class="fas fa-plus mr-1"></i> Incluir componente</button>
                    </div></div>
                </div>
                <div class="card-body">
                    <p class="ajuda mt-0">Informe por componente quanto foi <strong>utilizado</strong> e quanto foi <strong>perdido</strong> e de qual setor sai. Gravar o ajuste não mexe no estoque: o utilizado mais o perdido sai do estoque do setor no encerramento da ordem. A linha fica destacada quando passa do estoque do setor.</p>

                    <!-- Incluir componente (como o painel de inclusão do desktop) -->
                    <div id="painel_incluir" class="painel-incluir d-none">
                        <div class="row">
                            <div class="col-12 col-lg-5">
                                <div class="form-group">
                                    <label for="novo_produto_texto" class="obrigatorio">Produto</label>
                                    <input type="hidden" id="novo_produto">
                                    <div class="input-group">
                                        <input type="text" class="form-control campo-busca" id="novo_produto_texto" readonly placeholder="Selecione o produto">
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_buscar_novo_produto" title="Buscar"><i class="fas fa-search"></i></button></div>
                                    </div>
                                    <div class="campo-alerta" id="alerta_novo_produto"></div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-2">
                                <div class="form-group">
                                    <label for="novo_quantidade" class="obrigatorio">Quantidade prevista</label>
                                    <input type="number" min="0" step="any" class="form-control text-right" id="novo_quantidade" inputmode="decimal">
                                    <div class="campo-alerta" id="alerta_novo_quantidade"></div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label for="novo_setor" class="obrigatorio">Setor</label>
                                    <select class="form-control" id="novo_setor"></select>
                                    <div class="campo-alerta" id="alerta_novo_setor"></div>
                                </div>
                            </div>
                            <div class="col-12 col-lg-2 d-flex align-items-end">
                                <div class="form-group d-flex w-100" style="gap:.5rem">
                                    <button type="button" class="btn btn-outline-secondary flex-fill" id="btn_cancelar_incluir">Cancelar</button>
                                    <button type="button" class="btn btn-primary flex-fill" id="btn_confirmar_incluir">Incluir</button>
                                </div>
                            </div>
                        </div>
                        <p class="ajuda mb-0">O componente entra com o custo médio atual do produto. Ele passa a valer no encerramento desta ordem; a estrutura do produto não muda.</p>
                    </div>

                    <div id="lista_componentes" class="empenho-lista"></div>
                    <div id="alerta_componentes" class="campo-alerta d-none"></div>

                    <div class="empenho-totais">
                        <div><span>Custo previsto</span><strong class="grid-numero" id="custo_previsto"></strong></div>
                        <div><span>Custo real (utilizado + perdido)</span><strong class="grid-numero" id="custo_real"></strong></div>
                        <div><span>Diferença</span><strong class="grid-numero" id="custo_diferenca"></strong></div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <!-- Motivos de perda (aba "Motivos de Perda" do desktop) -->
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_perdas" role="button" aria-expanded="false" aria-controls="secao_perdas">
                            <span>Motivos de perda <small class="d-none d-md-inline">· perdas registradas por componente, com o motivo e o produto destino <span id="resumo_perdas"></span></small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_perdas" class="collapse">
                        <div class="card-body">
                            <p class="ajuda mt-0">Registra o motivo de cada perda, para os relatórios de perdas. Registrar não baixa o estoque. Com um produto destino diferente do componente, a quantidade entra no estoque desse produto ao encerrar a ordem. As perdas apontadas nas operações já baixaram o componente e só saem excluindo o apontamento.</p>
                            <div id="form_perda" class="painel-incluir edicao-empenho">
                                <div class="row">
                                    <div class="col-12 col-lg-4">
                                        <div class="form-group">
                                            <label for="perda_componente" class="obrigatorio">Componente de origem</label>
                                            <select class="form-control" id="perda_componente"></select>
                                            <div class="campo-alerta" id="alerta_perda_componente"></div>
                                        </div>
                                    </div>
                                    <div class="col-12 col-md-6 col-lg-4">
                                        <div class="form-group">
                                            <label for="perda_motivo" class="obrigatorio">Motivo</label>
                                            <select class="form-control" id="perda_motivo"></select>
                                            <div class="campo-alerta" id="alerta_perda_motivo"></div>
                                        </div>
                                    </div>
                                    <div class="col-6 col-md-3 col-lg-2">
                                        <div class="form-group">
                                            <label for="perda_quantidade" class="obrigatorio">Quantidade</label>
                                            <input type="number" min="0" step="any" class="form-control text-right" id="perda_quantidade" inputmode="decimal">
                                            <div class="campo-alerta" id="alerta_perda_quantidade"></div>
                                        </div>
                                    </div>
                                    <div class="col-6 col-md-3 col-lg-2">
                                        <div class="form-group">
                                            <label for="perda_lote">Lote</label>
                                            <input type="text" class="form-control" id="perda_lote" maxlength="255" autocomplete="off">
                                        </div>
                                    </div>
                                    <div class="col-12 col-lg-6">
                                        <div class="form-group">
                                            <label for="perda_destino_texto">Produto destino</label>
                                            <input type="hidden" id="perda_destino">
                                            <div class="input-group">
                                                <input type="text" class="form-control campo-busca" id="perda_destino_texto" readonly placeholder="O próprio componente">
                                                <div class="input-group-append">
                                                    <button type="button" class="btn btn-outline-secondary" id="btn_buscar_destino" title="Buscar"><i class="fas fa-search"></i></button>
                                                    <button type="button" class="btn btn-outline-secondary" id="btn_limpar_destino" title="Remover seleção"><i class="fas fa-times"></i></button>
                                                </div>
                                            </div>
                                            <div class="ajuda">Sucata, retalho ou o produto em que a perda se transformou: entra no estoque ao encerrar a ordem. Em branco, o próprio componente. Se o destino controla lote, informe o lote.</div>
                                        </div>
                                    </div>
                                    <div class="col-12 col-lg-6 d-flex flex-column justify-content-end">
                                        <div class="form-group">
                                            <div class="custom-control custom-checkbox mb-2">
                                                <input type="checkbox" class="custom-control-input" id="perda_somar">
                                                <label class="custom-control-label" for="perda_somar">Somar a quantidade ao perdido do componente</label>
                                            </div>
                                            <button type="button" class="btn btn-primary" id="btn_registrar_perda" <?= bloqueio_permissao('1038.04') ?>><i class="fas fa-plus mr-1"></i> Registrar perda</button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div id="lista_perdas"></div>
                        </div>
                    </div>
                </div>
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('ppcp/production_orders/view/' . $id) ?>" class="btn btn-outline-secondary" id="btn_voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" id="btn_salvar" class="btn btn-primary" <?= bloqueio_permissao('1038.02') ?>><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
        <?php endif ?>
    </div>
</div>

<style>
    /* Componentes do empenho: linhas em grade que viram cartões no celular (sem rolagem lateral) */
    .empenho-lista .emp { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr) 9rem 7.5rem 8.5rem; gap: .5rem; align-items: center; padding: .55rem .4rem; border-bottom: 1px solid var(--tn-borda, #e3e8ee); }
    .empenho-lista .emp.cabecalho { font-size: .8rem; color: var(--tn-texto-3, #6c7a89); padding-top: 0; }
    .empenho-lista .emp.acima { background: #fdecea; }
    .empenho-lista .emp.alterado { box-shadow: inset 3px 0 0 var(--tn-principal, #1e1d3f); }
    .empenho-lista .emp .form-group { margin: 0; }
    .empenho-lista .emp-rotulo { display: none; font-size: .75rem; color: var(--tn-texto-3, #6c7a89); margin-bottom: .15rem; }
    .empenho-lista .emp-info { display: flex; flex-wrap: wrap; gap: .35rem; margin-top: .25rem; font-size: .78rem; }
    .empenho-lista .emp-acoes { display: flex; justify-content: flex-end; gap: .25rem; }
    .empenho-lista .emp-util { display: flex; gap: .25rem; }
    .empenho-totais { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: .5rem 1.5rem; margin-top: .75rem; }
    .empenho-totais > div { display: flex; flex-direction: column; align-items: flex-end; }
    .empenho-totais span { font-size: .78rem; color: var(--tn-texto-3, #6c7a89); }
    .painel-incluir { border: 1px dashed var(--tn-borda, #cfd8e3); border-radius: var(--tn-raio-campo, 10px); padding: .75rem .75rem .25rem; margin-bottom: .75rem; background: #fafcfd; }
    .perdas-lista .perda { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr) 7rem 2.75rem; gap: .5rem; align-items: center; padding: .5rem .4rem; border-bottom: 1px solid var(--tn-borda, #e3e8ee); }
    /* Tablet: o componente em cima e setor, utilizado, perdido e ações numa linha */
    @media (max-width: 991.98px) {
        .empenho-lista .emp { grid-template-columns: minmax(0, 1fr) 9rem 7.5rem 8.5rem; align-items: end; border: 1px solid var(--tn-borda, #e3e8ee); border-radius: var(--tn-raio-campo, 10px); padding: .6rem; margin-bottom: .6rem; }
        .empenho-lista .emp.cabecalho { display: none; }
        .empenho-lista .emp > .emp-produto { grid-column: 1 / -1; }
        .empenho-lista .emp-rotulo { display: block; }
        .empenho-totais { justify-content: space-between; }
        .perdas-lista .perda { grid-template-columns: minmax(0, 1fr) auto; }
        .perdas-lista .perda > :nth-child(2), .perdas-lista .perda > :nth-child(3) { grid-column: 1 / 2; }
    }
    /* Celular: cartão com setor e ações na linha inteira e utilizado | perdido lado a lado */
    @media (max-width: 575.98px) {
        .empenho-lista .emp { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
        .empenho-lista .emp > .emp-setor, .empenho-lista .emp > .emp-acoes { grid-column: 1 / -1; }
        .empenho-lista .emp .btn { min-height: 2.5rem; }
    }
</style>
<?= $this->endSection() ?>
