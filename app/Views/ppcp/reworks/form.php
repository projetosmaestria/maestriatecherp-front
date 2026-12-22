<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$titulo = ['create' => 'Novo retrabalho', 'edit' => 'Alterar retrabalho', 'view' => 'Retrabalho'][$method] ?? 'Retrabalho';
$avisos = [
    'novo' => '1048.02', 'alterar' => '1048.03', 'excluir' => '1048.04', 'relatorios' => '1048.05', 'gerar_op' => '1048.06', 'situacao' => '1048.08', 'termo' => '1048.09', 'despesas' => '1048.10', 'aprovar_despesas' => '1048.11',
    'ver_op' => '424.01', 'ver_pedido' => '019.01',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
// Sem 1048.08 a situação fica visível, mas travada (o retrabalho novo nasce Aberto; a API confere de novo)
$mudaSituacao = has_permission('1048.08');
?>

<style>
    /* Retrabalho: só o que é exclusivo da tela (dados do pedido em leitura e o aviso dos retrabalhos anteriores) */
    .rt-vinculo { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: .25rem 1rem; background: #f6f8fa; border: 1px solid #e2e7ee; border-radius: 10px; padding: .6rem .8rem; margin-bottom: 1rem; }
    .rt-vinculo div { min-width: 0; }
    .rt-vinculo span { display: block; font-size: .75rem; color: #6b7280; }
    .rt-vinculo b { display: block; font-weight: 600; overflow-wrap: anywhere; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1>
            </div>
            <div class="tela-acoes" id="selos_retrabalho"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?> data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Pedido e produto</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="pedido_texto" id="rotulo_pedido" class="obrigatorio">Pedido</label>
                                <div class="input-group">
                                    <input type="hidden" id="pedido">
                                    <input type="text" id="pedido_texto" class="form-control" autocomplete="off" maxlength="40" placeholder="Número do pedido (ex.: 042.26.001-01)">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" data-busca="pedido" title="Buscar pedido de venda"><i class="fas fa-search"></i><span class="sr-only">Buscar pedido</span></button>
                                    </div>
                                </div>
                                <div class="ajuda">Digite o número e tecle Enter, ou busque. Informe o pedido ou a OP.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="op_texto" id="rotulo_op">OP original</label>
                                <div class="input-group">
                                    <input type="hidden" id="op">
                                    <input type="text" id="op_texto" class="form-control" autocomplete="off" inputmode="numeric" placeholder="Opcional: número da ordem de produção">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" data-busca="op" title="Buscar ordem de produção"><i class="fas fa-search"></i><span class="sr-only">Buscar OP</span></button>
                                    </div>
                                </div>
                                <div class="ajuda">Com a OP, o pedido dela vem sozinho.</div>
                            </div>
                        </div>
                    </div>
                    <div class="alert alert-warning py-2 small d-none" id="aviso_pedido" role="status"></div>
                    <div class="rt-vinculo d-none" id="vinculo_info" aria-live="polite"></div>
                    <div class="form-group d-none" id="grupo_item">
                        <label for="item">Item / produto com problema</label>
                        <select id="item" class="form-control"></select>
                        <div class="ajuda">O produto entra na análise por produto. A OP de retrabalho pode ser dele ou só de um subproduto da engenharia dele.</div>
                    </div>
                    <div class="alert alert-info py-2 small d-none" id="aviso_anteriores" role="status"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Retrabalho</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_ocorrencia">Data da ocorrência</label>
                                <input type="date" id="data_ocorrencia" class="form-control">
                            </div>
                        </div>
                        <div class="col-6 col-lg-4">
                            <div class="form-group">
                                <label for="classificacao">Classificação</label>
                                <div class="input-group">
                                    <select id="classificacao" class="form-control"><option value="">Sem classificação</option></select>
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" id="btn_nova_classificacao" title="Cadastrar uma classificação"><i class="fas fa-plus"></i><span class="sr-only">Nova classificação</span></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-5">
                            <div class="form-group">
                                <label for="situacao" class="obrigatorio">Situação</label>
                                <select id="situacao" class="form-control" data-segmentos<?= $mudaSituacao ? '' : ' disabled data-sem-situacao' ?>>
                                    <?php foreach ($situacoes as $valor => $nome): ?>
                                        <option value="<?= $valor ?>" data-rotulo="<?= esc(['A' => 'Aberto', 'P' => 'Produção', 'E' => 'Enviado', 'R' => 'Resolvido'][$valor]) ?>"><?= esc($nome) ?></option>
                                    <?php endforeach ?>
                                </select>
                                <?php if (!$mudaSituacao && !$leitura): ?>
                                    <small class="ajuda d-block mt-1">
                                        <i class="fas fa-lock mr-1"></i><?= $novo ? 'O retrabalho é registrado como Aberto.' : 'A situação não pode ser mudada por você.' ?>
                                        Para mudar a situação, peça a liberação de <b>Aba PPCP &gt; Producao &gt; 1048 - Retrabalhos &gt; Alterar situação (1048.08)</b>.
                                    </small>
                                <?php endif ?>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="descricao" class="obrigatorio">Descrição do problema</label>
                        <textarea id="descricao" class="form-control" rows="4" maxlength="5000" placeholder="O que aconteceu, onde e o que precisa ser refeito"></textarea>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Fotos e arquivos <small class="text-muted" id="qtd_anexos"></small></h2>
                    <?php if (!$leitura): ?>
                        <label class="btn btn-outline-secondary btn-sm mb-0 ml-auto" for="arquivos" id="btn_arquivos"><i class="fas fa-camera mr-1"></i> Incluir fotos ou arquivos</label>
                        <input type="file" id="arquivos" class="d-none" multiple accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.txt">
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <div id="lista_anexos"></div>
                    <p class="ajuda mb-0" id="ajuda_anexos">Até 20 fotos, vídeos, PDF, Word, Excel ou texto por retrabalho, de até 5 MB cada.</p>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_custos" role="button" aria-expanded="false" aria-controls="secao_custos">
                            <span>Custos <small class="d-none d-md-inline">· OP de retrabalho, material, horas e despesas <span id="resumo_custos"></span></small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_custos" class="collapse">
                        <div class="card-body">
                            <div id="custos_calculados"><?php if ($novo): ?><p class="text-muted">Depois de gravar, gere a OP de retrabalho por aqui, do produto ou só de um subproduto dele (o material e as horas dela entram no custo) ou vincule uma OP que já existe.</p><?php endif ?></div>
                            <div class="d-flex flex-wrap mb-3" style="gap:.5rem" id="acoes_custos">
                                <?php if (!$novo): ?>
                                    <button type="button" class="btn btn-outline-primary" id="btn_gerar_op"><i class="fas fa-industry mr-1"></i> Gerar OP de retrabalho</button>
                                <?php endif ?>
                                <?php if (!$leitura): ?>
                                    <button type="button" class="btn btn-outline-secondary" id="btn_vincular_op"><i class="fas fa-link mr-1"></i> Vincular OP existente</button>
                                <?php endif ?>
                                <a href="#" class="btn btn-light border d-none" id="btn_abrir_op_retrabalho"><i class="fas fa-external-link-alt mr-1"></i> Abrir a OP de retrabalho</a>
                                <input type="hidden" id="op_retrabalho">
                                <span class="align-self-center grid-subtitulo" id="op_retrabalho_texto"></span>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="card" id="card_despesas">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_despesas" role="button" aria-expanded="false" aria-controls="secao_despesas">
                            <span>Despesas <span id="selo_despesas"></span> <small class="d-none d-md-inline">· frete, viagem, diárias e outros gastos, com o comprovante <span id="resumo_despesas"></span></small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_despesas" class="collapse">
                        <div class="card-body" id="despesas_corpo">
                            <?php if ($novo): ?>
                                <p class="text-muted mb-0">Grave o retrabalho antes: depois as despesas (frete, viagem, diárias...) são lançadas por aqui, com a foto do comprovante, e aprovadas para gerar o financeiro.</p>
                            <?php else: ?>
                                <div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>
                            <?php endif ?>
                        </div>
                    </div>
                </div>
                <?php if (!$novo): ?>
                    <div class="card" id="card_vinculados">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_vinculados" role="button" aria-expanded="false" aria-controls="secao_vinculados">
                                <span>Compras e pagamentos vinculados <small class="d-none d-md-inline">· solicitações, orçamentos, pedidos e contas a pagar <span id="resumo_vinculados"></span></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_vinculados" class="collapse">
                            <div class="card-body" id="vinculados_corpo">
                                <div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>
                            </div>
                        </div>
                    </div>
                <?php endif ?>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_registro" role="button" aria-expanded="false" aria-controls="secao_registro">
                            <span>Registro <small class="d-none d-md-inline">· abertura, resolução, origem e quem registrou</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_registro" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-6 col-lg-3">
                                    <div class="form-group">
                                        <label for="data_abertura">Data de abertura</label>
                                        <input type="date" id="data_abertura" class="form-control">
                                        <div class="ajuda">Em branco, a de hoje.</div>
                                    </div>
                                </div>
                                <div class="col-6 col-lg-3">
                                    <div class="form-group">
                                        <label for="data_resolucao">Data da resolução</label>
                                        <input type="date" id="data_resolucao" class="form-control" disabled>
                                        <div class="ajuda">Preenchida ao marcar como resolvido.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-lg-6">
                                    <div class="rt-vinculo mb-3" id="dados_registro"><div><span>Origem</span><b>Maestria ERP</b></div></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <?php if (!$novo): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('ppcp/reworks') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_retrabalho"></div>
                    </div>
                    <a href="#" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('ppcp/reworks' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
