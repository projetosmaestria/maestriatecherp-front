<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$avisos = ['relatorio' => '379.03', 'produto' => '009.01', 'movimentacao' => '051.01'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
$usuario = session()->get('user_data') ?? [];
?>

<style>
    /* Prévia e diferenças: tabela rolável com o cabeçalho fixo */
    .corretor-tabela { max-height: 60vh; overflow: auto; }
    .corretor-tabela thead th { position: sticky; top: 0; background: var(--tn-cartao, #fff); z-index: 1; }
    .corretor-resumo { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin-bottom: .75rem; }
    .corretor-resumo b { font-size: 1.1rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $leitura ? 'Corretor de estoque <small class="text-muted">nº ' . esc($id) . '</small>' : 'Nova correção de estoque' ?></h1>
                <p id="corretor_subtitulo"><?= $leitura ? '' : 'Escolha o tipo, o setor e os filtros, veja as diferenças e confirme' ?></p>
            </div>
            <div class="tela-acoes" id="selos_corretor"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <form id="form-corretor" novalidate onsubmit="return false">
            <?php if ($leitura): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
                <div class="card card-body py-2 mb-3 d-none" id="aviso_situacao" role="status"></div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Dados da correção</h2></div>
                    <div class="card-body pb-1" id="dados_corretor">
                        <div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Diferenças apuradas <small class="text-muted" id="qtd_diferencas"></small></h2></div>
                    <div class="card-body pb-1" id="diferencas_corretor"></div>
                </div>
                <div class="secoes-recolhiveis">
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_movimentos" role="button" aria-expanded="false" aria-controls="secao_movimentos">
                                <span>Movimento gerado <small class="text-muted" id="qtd_movimentos"></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_movimentos" class="collapse">
                            <div class="card-body pb-1" id="movimentos_corretor"></div>
                        </div>
                    </div>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_produtos_filtro" role="button" aria-expanded="false" aria-controls="secao_produtos_filtro">
                                <span>Produtos escolhidos no filtro <small class="text-muted" id="qtd_produtos_filtro"></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_produtos_filtro" class="collapse">
                            <div class="card-body pb-1" id="produtos_filtro_corretor"></div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php else: ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Dados da correção</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-12">
                                <div class="form-group">
                                    <label for="tipo" class="obrigatorio">Tipo de correção</label>
                                    <select id="tipo" class="form-control" data-segmentos>
                                        <option value="E" data-rotulo="Estoque atual">Considerar o estoque atual</option>
                                        <option value="M" data-rotulo="Movimentação">Considerar a movimentação</option>
                                        <option value="B" data-rotulo="Balanço">Balanço (só supervisor)</option>
                                    </select>
                                    <div class="ajuda" id="ajuda_tipo"></div>
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-xl-4">
                                <div class="form-group">
                                    <label for="setor" class="obrigatorio">Setor</label>
                                    <select id="setor" class="form-control">
                                        <option value="">Selecione</option>
                                    </select>
                                    <div class="ajuda">Só aparecem os setores ativos das empresas liberadas para você.</div>
                                    <div class="campo-alerta d-none" id="setor_alerta"></div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-xl-2">
                                <div class="form-group">
                                    <label for="data">Data</label>
                                    <input type="text" id="data" class="form-control" disabled>
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-xl-2">
                                <div class="form-group">
                                    <label for="responsavel">Responsável</label>
                                    <input type="text" id="responsavel" class="form-control" value="<?= esc($usuario['nome'] ?? '') ?>" disabled>
                                </div>
                            </div>
                            <div class="col-12 col-xl-4">
                                <div class="form-group">
                                    <label for="observacao">Observação</label>
                                    <textarea id="observacao" class="form-control" rows="2" maxlength="500" placeholder="Ex.: conferência do inventário do mês"></textarea>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card" id="card_filtros">
                    <div class="card-header"><h2 class="card-title">Produtos a corrigir</h2></div>
                    <div class="card-body pb-1">
                        <div class="row" id="filtros_produtos">
                            <div class="col-12 col-md-6 col-xl-3">
                                <div class="form-group">
                                    <label for="grupo_texto">Grupo</label>
                                    <div class="input-group">
                                        <span id="grupo_texto" class="form-control text-truncate" tabindex="0" role="button"><span class="text-muted">Todos os grupos</span></span>
                                        <div class="input-group-append"><button type="button" class="btn btn-default" id="btn_grupo" title="Escolher o grupo"><i class="fa fa-search"></i></button></div>
                                    </div>
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-xl-3">
                                <div class="form-group">
                                    <label for="subgrupo">Subgrupo</label>
                                    <select id="subgrupo" class="form-control" disabled>
                                        <option value="">Todos os subgrupos</option>
                                    </select>
                                    <div class="ajuda">Escolha antes o grupo.</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-xl-3">
                                <div class="form-group">
                                    <label for="marca">Marca</label>
                                    <select id="marca" class="form-control">
                                        <option value="">Todas as marcas</option>
                                    </select>
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-xl-3">
                                <div class="form-group">
                                    <label>Produtos</label>
                                    <div><button type="button" class="btn btn-light border" id="btn_adicionar_produto"><i class="fas fa-plus mr-1"></i> Adicionar produto</button></div>
                                    <div class="ajuda">Sem produtos escolhidos, valem todos os do setor (com o grupo e a marca escolhidos).</div>
                                </div>
                            </div>
                            <div class="col-12">
                                <div id="lista_produtos" class="d-flex flex-wrap mb-2" style="gap:.35rem"></div>
                            </div>
                        </div>
                        <div id="info_balanco" class="d-none"></div>
                    </div>
                </div>

                <div class="card d-none" id="card_previa">
                    <div class="card-header"><h2 class="card-title">Diferenças encontradas</h2></div>
                    <div class="card-body pb-2" id="previa_corretor"></div>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('purchase/stock_corrector') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                    <a <?= bloqueio_permissao('379.03') ?> href="<?= base_url('purchase/stock_corrector/relatorio/' . (int) $id) ?>" target="_blank" rel="noopener" class="btn btn-primary"><i class="fas fa-file-pdf mr-1"></i> Relatório</a>
                <?php else: ?>
                    <a href="<?= base_url('purchase/stock_corrector') ?>" class="btn btn-outline-secondary" id="btn_cancelar">Cancelar</a>
                    <button type="button" id="btn_previa" class="btn btn-outline-primary"><i class="fas fa-search mr-1"></i> Ver diferenças</button>
                    <button type="button" id="btn_efetuar" class="btn btn-primary" disabled title="Veja as diferenças antes de confirmar"><i class="fas fa-check mr-1"></i> Efetuar correção</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
