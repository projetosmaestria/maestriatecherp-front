<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * PPCP > Ordens de produção > Nova ordem / Editar / Duplicar, nos moldes do cadastro de produção do desktop (CadProducao):
 * produto e quantidade, programação, componentes (empenho), operações e, recolhidos, pedidos de venda, características,
 * imagens, lote e observações e o histórico. JS em public/dist/js/ppcp/production_orders/form/ (principal.js e os módulos de cada bloco); grava pela API
 * (POST/PUT /ordens_producao), o mesmo serviço do Gerador de OPs.
 */
$titulo = ['create' => 'Nova ordem de produção', 'edit' => 'Editar ordem de produção', 'duplicate' => 'Duplicar ordem de produção'][$modo] ?? 'Ordem de produção';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, bool $obrigatorio = false, string $ajuda = '', bool $remover = false) {
    $botoes = '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . ($remover ? '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>' : '')
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '">' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda" id="ajuda_' . $campo . '">' . $ajuda . '</div>' : '')
        . '</div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= esc($titulo) ?><?= $modo === 'edit' ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <small class="text-muted" id="subtitulo_op"><?= $modo === 'duplicate' ? 'Cópia da ordem ' . esc($id) . ' (sem os pedidos de venda)' : '' ?></small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-ordens-de-producao', 'as ordens de produção') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($modo, 'attr') ?>" data-id="<?= esc($id, 'attr') ?>" <?= bloqueio_permissao('424.04', 'data-aviso-relatorio') ?> <?= bloqueio_permissao('400.12', 'data-aviso-responsavel') ?> <?= bloqueio_permissao('424.03', 'data-aviso-imagens') ?>>
    <div class="container-fluid">
        <form id="form-op" novalidate onsubmit="return false">
            <div id="aviso_travas" class="alert alert-warning d-none" role="status"></div>
            <div id="aviso_copia" class="alert alert-info d-none" role="status"></div>

            <!-- Produto e quantidade -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Produto e quantidade</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <?= $busca('produto', 'Produto', 'Selecione o produto a produzir', true, $modo === 'edit' ? 'O produto não muda depois de gravado (para outro produto, use "Duplicar").' : 'Produto fabricado: precisa ter roteiro de produção (dele ou do grupo dele) e estrutura.') ?>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="quantidade" class="obrigatorio">Quantidade a produzir</label>
                                <div class="input-group">
                                    <input type="text" class="form-control text-right" id="quantidade" name="quantidade" inputmode="decimal" autocomplete="off">
                                    <div class="input-group-append"><span class="input-group-text" id="unidade_produto">—</span></div>
                                </div>
                                <div class="ajuda" id="ajuda_quantidade">Os componentes acompanham a quantidade.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-4">
                            <div class="form-group">
                                <label for="roteiro_id" class="obrigatorio">Roteiro de produção</label>
                                <select id="roteiro_id" name="roteiro_id" class="form-control" disabled>
                                    <option value="">Escolha o produto</option>
                                </select>
                                <div class="ajuda" id="ajuda_roteiro">Do produto ou, sem roteiro próprio, do grupo do produto.</div>
                            </div>
                        </div>
                    </div>
                    <div id="aviso_roteiro" class="campo-alerta d-none mb-3"></div>
                    <div id="info_produto" class="ajuda mb-3 d-none"></div>
                </div>
            </div>

            <!-- Programação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Programação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select id="filial" name="filial" class="form-control"></select>
                                <div class="ajuda">Só as empresas liberadas para você. Com pedidos de venda, a empresa do pedido.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="inicio" class="obrigatorio">Início</label>
                                <input type="datetime-local" class="form-control" id="inicio" name="inicio">
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-3">
                            <div class="form-group">
                                <label for="previsao">Previsão de término</label>
                                <div class="input-group">
                                    <input type="datetime-local" class="form-control" id="previsao" name="previsao">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" id="btn_recalcular" title="Recalcular pelo início e pelos tempos das operações"><i class="fas fa-sync-alt"></i></button>
                                    </div>
                                </div>
                                <div class="ajuda">Início + tempo previsto e setup das operações.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="cod_producao">Código da produção</label>
                                <input type="text" class="form-control" id="cod_producao" name="cod_producao" maxlength="7" inputmode="numeric" placeholder="Automático">
                                <div class="ajuda" id="ajuda_cod_producao">Em branco, é o número da ordem.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <?= $busca('setor_acabado', 'Setor do produto acabado', 'Escolher no encerramento', false, 'Setor onde o produto fabricado dá entrada no encerramento.', true) ?>
                        </div>
                        <div class="col-12 col-md-6">
                            <?= $busca('responsavel', 'Responsável pela produção', 'Selecione o responsável', true, '', false) ?>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Componentes (empenho) -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Componentes (empenho) <small class="text-muted" id="resumo_componentes"></small></h2>
                    <div class="d-flex flex-wrap" style="gap:.5rem">
                        <button type="button" id="btn_setor_todos" class="btn btn-sm btn-outline-secondary" title="Aplica um setor a todos os componentes"><i class="fas fa-warehouse mr-1"></i> Setor para todos</button>
                        <button type="button" id="btn_incluir_componente" class="btn btn-sm btn-primary"><i class="fas fa-plus mr-1"></i> Incluir componente</button>
                    </div>
                </div>
                <div class="card-body">
                    <p class="ajuda mt-0">Vêm da estrutura do produto multiplicada pela quantidade. O setor é de onde o componente sai no encerramento (o do roteiro, por padrão). Criar a ordem não mexe no estoque; o saldo é só informação.</p>
                    <div id="lista_componentes"></div>
                    <div id="alerta_componentes" class="campo-alerta d-none"></div>
                </div>
            </div>

            <!-- Operações -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Operações <small class="text-muted" id="resumo_operacoes"></small></h2>
                    <button type="button" id="btn_incluir_etapa" class="btn btn-sm btn-primary"><i class="fas fa-plus mr-1"></i> Incluir etapa</button>
                </div>
                <div class="card-body">
                    <p class="ajuda mt-0">Cópia das etapas do roteiro, na ordem da lista (arraste pela alça <i class="fas fa-grip-vertical"></i> ou use as setas). O tempo previsto vale para a ordem inteira e o setup é o preparo; as datas de cada operação são calculadas a partir do início.</p>
                    <div id="lista_operacoes" class="etapas-roteiro"></div>
                    <p id="sem_operacoes" class="text-muted mb-0 d-none">Nenhuma operação. Escolha o produto e o roteiro ou use "Incluir etapa".</p>
                    <div id="alerta_operacoes" class="campo-alerta d-none"></div>
                </div>
            </div>

            <!-- Seções complementares -->
            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_pedidos" role="button" aria-expanded="false" aria-controls="secao_pedidos">
                            <span>Pedidos de venda <small class="d-none d-md-inline">· pedidos e ordens de serviço atendidos por esta ordem <span id="resumo_pedidos"></span></small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_pedidos" class="collapse">
                        <div class="card-body">
                            <div class="d-flex flex-wrap justify-content-between align-items-center mb-2" style="gap:.5rem">
                                <p class="ajuda m-0">Só pedidos aprovados, faturados ou com baixa manual (e ordens de serviço em andamento) da mesma empresa da ordem, que tenham o produto. A soma dos itens não passa da quantidade a produzir.</p>
                                <button type="button" id="btn_incluir_pedido" class="btn btn-sm btn-primary"><i class="fas fa-plus mr-1"></i> Incluir pedido</button>
                            </div>
                            <div id="lista_pedidos"></div>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_caracteristicas" role="button" aria-expanded="false" aria-controls="secao_caracteristicas">
                            <span>Características <small><span id="resumo_caracteristicas"></span></small> <small class="d-none d-md-inline">· medidas, cor, material e outros valores desta ordem</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_caracteristicas" class="collapse">
                        <div class="card-body">
                            <div class="d-flex flex-wrap justify-content-between align-items-center mb-2" style="gap:.5rem">
                                <p class="ajuda m-0">A ordem nova começa com as características do produto. O que mudar aqui vale só para esta ordem.</p>
                                <button type="button" id="btn_incluir_caracteristica" class="btn btn-sm btn-primary"><i class="fas fa-plus mr-1"></i> Incluir característica</button>
                            </div>
                            <div id="lista_caracteristicas"></div>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_imagens" role="button" aria-expanded="false" aria-controls="secao_imagens">
                            <span>Imagens <small><span id="resumo_imagens"></span></small> <small class="d-none d-md-inline">· desenhos, fotos e PDF para a produção</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_imagens" class="collapse">
                        <div class="card-body">
                            <p class="ajuda mb-2"><?= $modo === 'edit' ? 'Incluir, alterar ou remover imagens grava na hora, sem precisar do botão Salvar.' : 'As imagens são enviadas quando a ordem é salva.' ?></p>
                            <p class="ajuda mb-2 d-none" id="imagens_situacao"></p>
                            <div class="alert alert-warning py-2 small d-none" id="imagens_aviso"></div>
                            <div class="fotos-produto mb-3" id="lista_imagens"><p class="text-muted mb-0">Carregando...</p></div>
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_incluir_imagem"<?= $modo === 'edit' ? ' ' . bloqueio_permissao('424.03') : '' ?>><i class="fas fa-image mr-1"></i> Incluir imagem</button>
                            <input type="file" id="imagem_arquivo" accept="image/jpeg,image/png,application/pdf" class="d-none" aria-label="Arquivo da imagem">
                            <div class="ajuda mt-1">JPG, PNG ou PDF até 5 MB, no máximo 10 por ordem.</div>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_complementar" role="button" aria-expanded="false" aria-controls="secao_complementar">
                            <span>Lote, urgência e observações <small class="d-none d-md-inline">· informações para a produção</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_complementar" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="lote">Lote</label>
                                        <input type="text" class="form-control" id="lote" name="lote" maxlength="20" autocomplete="off">
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="urgente">Urgente</label>
                                        <select id="urgente" name="urgente" class="form-control" data-segmentos>
                                            <option value="N">Não</option>
                                            <option value="S">Sim</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-12">
                                    <div class="form-group">
                                        <label for="observacoes">Observações</label>
                                        <textarea class="form-control" id="observacoes" name="observacoes" rows="3"></textarea>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <?php if ($modo === 'edit'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url($modo === 'edit' ? 'ppcp/production_orders/view/' . $id : 'ppcp/production_orders') ?>" class="btn btn-outline-secondary" id="btn_cancelar">Cancelar</a>
                <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>

<style>
    /* Operações editáveis (cartão por etapa, como Roteiros de produção) e componentes em linhas que viram cartões no celular */
    .etapas-roteiro .etapa { display: flex; gap: .5rem; border: 1px solid var(--tn-borda, #e3e8ee); border-radius: var(--tn-raio-campo, 10px); padding: .6rem .6rem .1rem; margin-bottom: .6rem; background: #fff; }
    .etapas-roteiro .etapa.arrastando { opacity: .5; }
    .etapas-roteiro .etapa.alvo { border-color: var(--tn-principal, #375265); box-shadow: 0 0 0 2px rgba(55, 82, 101, .2); }
    .etapas-roteiro .etapa.travada { background: #f7f9fb; }
    .etapas-roteiro .etapa-ordem { display: flex; flex-direction: column; align-items: center; gap: .25rem; min-width: 2.2rem; }
    .etapas-roteiro .etapa-numero { font-weight: 600; color: var(--tn-escuro, #2b3a4a); }
    .etapas-roteiro .etapa-alca { cursor: grab; color: var(--tn-texto-3, #8796a5); padding: .2rem; }
    .etapas-roteiro .etapa-campos { flex: 1; min-width: 0; }
    .etapas-roteiro .etapa-campos .form-group { margin-bottom: .5rem; }
    .etapas-roteiro .etapa-botoes { display: flex; flex-direction: column; gap: .25rem; }
    .componentes-op .comp { display: grid; grid-template-columns: minmax(0, 3fr) 8rem minmax(0, 2fr) 7rem 2.75rem; gap: .5rem; align-items: center; padding: .5rem 0; border-bottom: 1px solid var(--tn-borda, #e3e8ee); }
    .componentes-op .comp.cabecalho { font-size: .8rem; color: var(--tn-texto-3, #6c7a89); padding-top: 0; }
    .componentes-op .comp.insuficiente { background: #fff8e6; }
    .componentes-op .comp .form-group { margin: 0; }
    @media (max-width: 767.98px) {
        .componentes-op .comp { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); border: 1px solid var(--tn-borda, #e3e8ee); border-radius: var(--tn-raio-campo, 10px); padding: .6rem; margin-bottom: .6rem; }
        .componentes-op .comp.cabecalho { display: none; }
        .componentes-op .comp > :first-child, .componentes-op .comp > .comp-setor { grid-column: 1 / -1; }
        .componentes-op .comp .btn { min-height: 2.5rem; }
    }
    @media (max-width: 575.98px) {
        .etapas-roteiro .etapa { flex-wrap: wrap; }
        .etapas-roteiro .etapa-ordem { flex-direction: row; min-width: 0; width: 100%; justify-content: space-between; }
        .etapas-roteiro .etapa-botoes { flex-direction: row; width: 100%; justify-content: flex-end; margin-bottom: .5rem; }
        .etapas-roteiro .etapa-botoes .btn { min-width: 2.75rem; min-height: 2.5rem; }
    }
</style>
<?= $this->endSection() ?>
