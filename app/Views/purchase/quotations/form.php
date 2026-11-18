<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova cotação de compra', 'edit' => 'Editar cotação de compra', 'view' => 'Cotação de compra'][$method] ?? 'Cotação de compra';

// Campo de seleção por busca (código oculto + texto + lupa), no padrão de Fornecedores
$busca = function (string $id, string $rotulo, bool $obrigatorio = false, string $ajuda = '') use ($leitura) {
    $botao = $leitura ? '' : '<div class="input-group-append"><button type="button" id="' . $id . '-buscar" class="btn btn-default" title="Buscar"><i class="fa fa-search"></i></button></div>';
    return '<div class="form-group">'
        . '<label for="' . $id . '-texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
        . '<div class="input-group"><input type="hidden" id="' . $id . '_id">'
        . '<span id="' . $id . '-texto" class="form-control' . ($leitura ? ' bg-light' : '') . '" tabindex="0" role="button" aria-label="' . $rotulo . '"></span>' . $botao . '</div>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '') . '</div>';
};
$avisos = [
    'alterar' => '029.03', 'respostas' => '029.03', 'vencedores' => '029.03', 'reabrir' => '029.03', 'cancelar' => '029.03', 'link' => '029.03', 'links' => '029.03',
    'gerar' => ['029.03', '027.02'], 'gerar-fornecedor' => ['029.03', '027.02'], 'duplicar' => '029.02', 'excluir' => '029.04', 'mapa' => '029.01',
    // Itens sem cadastro: cadastrar exige alterar a cotação e incluir produto/serviço; associar e anexos, só alterar a cotação
    'cadastrar-produto' => ['029.03', '009.02'], 'cadastrar-servico' => ['029.03', '013.02'], 'associar-item' => '029.03', 'anexos-item' => '029.03',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
?>

<style>
    /* Itens e fornecedores da cotação: uma linha por item no computador, um cartão no celular */
    .item-cotacao, .fornecedor-cotacao { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .75rem .75rem .25rem; margin-bottom: .75rem; background: var(--tn-cartao); }
    .item-cotacao .form-group { margin-bottom: .5rem; }
    .item-cotacao label { margin-bottom: .15rem; }
    .fornecedores-cotacao { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: .75rem; }
    .fornecedor-cotacao { margin-bottom: 0; padding-bottom: .75rem; display: flex; flex-direction: column; gap: .35rem; min-width: 0; }
    .fornecedor-cotacao .fc-contato { font-size: .85rem; color: var(--tn-texto-2); overflow-wrap: anywhere; }
    .fornecedor-cotacao .fc-acoes { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: auto; padding-top: .25rem; }
    /* Link do fornecedor: situação e botões (gerar, WhatsApp, e-mail, copiar, revogar) — form/link.js */
    .fornecedor-cotacao .cotacao-link-acoes:empty { display: none; }
    .fornecedor-cotacao .cotacao-link-acoes { border-top: 1px dashed var(--tn-borda); padding-top: .45rem; margin-top: .15rem; }
    .cotacao-link-acoes .cl-situacao { font-size: .8rem; color: var(--tn-texto-2); margin-bottom: .35rem; overflow-wrap: anywhere; }
    .cotacao-link-acoes .cl-botoes { display: flex; flex-wrap: wrap; gap: .35rem; }
    .cotacao-link-acoes .cl-botoes .btn { padding: .2rem .55rem; font-size: .8rem; }
    /* Mapa comparativo: matriz no computador, um cartão por item no celular */
    .mapa-cotacao th, .mapa-cotacao td { vertical-align: top; }
    .mapa-cotacao .mc-oferta { min-width: 9.5rem; }
    .mapa-cotacao .mc-menor { background: #e8f6ee; }
    .mapa-cotacao .mc-vencedor { box-shadow: inset 0 0 0 2px var(--tn-principal); }
    .mapa-cotacao .mc-preco { font-weight: 600; font-variant-numeric: tabular-nums; }
    .mapa-cotacao label.mc-escolha { display: flex; gap: .4rem; align-items: flex-start; margin: 0; cursor: pointer; font-weight: normal; }
    .mapa-cartao { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .6rem .75rem; margin-bottom: .6rem; }
    .mapa-cartao .mc-linha { display: flex; justify-content: space-between; gap: .5rem; padding: .35rem .4rem; border-radius: 8px; }
    .mapa-cartao .mc-linha.mc-menor { background: #e8f6ee; }
    .mapa-cartao .mc-linha.mc-vencedor { box-shadow: inset 0 0 0 2px var(--tn-principal); }
    /* Grade de digitação das respostas */
    .grade-respostas .gr-linha { display: grid; grid-template-columns: minmax(0, 2.4fr) 1fr .9fr .7fr .7fr 1fr 1fr auto; gap: .5rem; align-items: start; padding: .5rem 0; border-top: 1px solid var(--tn-borda-suave); }
    .grade-respostas .gr-cabecalho { font-size: .78rem; color: var(--tn-texto-3); font-weight: 600; border-top: 0; }
    .grade-respostas .gr-linha .form-control { height: 36px; }
    .grade-respostas .gr-rotulo { display: none; font-size: .75rem; color: var(--tn-texto-3); margin-bottom: .1rem; }
    .grade-respostas .gr-indisponivel .gr-valor { opacity: .4; }
    /* Serviços na grade: a observação ocupa o lugar de IPI, marca e código */
    .grade-respostas .gr-obs { grid-column: span 3; }
    .item-cotacao .sc-cabecalho { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; margin-bottom: .35rem; }
    .grade-respostas .gr-oferta { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr 2fr 1fr; gap: .5rem; }
    @media (max-width: 991.98px) { .grade-respostas .gr-oferta { grid-template-columns: 1fr 1fr; } .grade-respostas .gr-oferta .gr-largo { grid-column: 1 / -1; } }
    .mapa-bloco-titulo { font-size: .95rem; font-weight: 600; margin: 1rem 0 .4rem; }
    @media (max-width: 991.98px) {
        .grade-respostas .gr-cabecalho { display: none; }
        .grade-respostas .gr-linha { grid-template-columns: 1fr 1fr; }
        .grade-respostas .gr-linha > .gr-produto { grid-column: 1 / -1; }
        .grade-respostas .gr-rotulo { display: block; }
        .grade-respostas .gr-obs { grid-column: 1 / -1; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <p id="cotacao_subtitulo"><?= $method == 'create' ? 'Produtos, fornecedores e prazo para resposta' : '' ?></p>
            </div>
            <div class="tela-acoes" id="selos_cotacao"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <form id="form-cotacao" novalidate onsubmit="return false">
            <?php if (isset($id)): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="alert alert-light border d-none" id="aviso_situacao" role="status"></div>

            <!-- Dados da cotação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados da cotação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select id="filial" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                                <div class="ajuda">Os orçamentos gerados ficam nesta empresa.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-4">
                            <?= $busca('comprador', 'Comprador', true) ?>
                        </div>
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="prazo_resposta" class="obrigatorio">Prazo para resposta</label>
                                <input type="datetime-local" id="prazo_resposta" class="form-control" <?= $bloqueio ?>>
                                <div class="ajuda">Até quando os fornecedores podem responder.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="setor" class="obrigatorio">Setor de estoque</label>
                                <select id="setor" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                                <div class="ajuda">Setor que vai receber os produtos dos orçamentos gerados.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-4">
                            <?= $busca('centro_custo', 'Centro de custo') ?>
                        </div>
                        <div class="col-12 col-xl-8">
                            <div class="form-group">
                                <label for="mensagem_fornecedor">Mensagem aos fornecedores</label>
                                <textarea id="mensagem_fornecedor" class="form-control" rows="2" maxlength="2000" <?= $bloqueio ?>
                                    placeholder="Ex.: entrega no depósito central, de segunda a sexta, das 8h às 17h."></textarea>
                                <div class="ajuda">Os fornecedores veem este texto junto com os itens.</div>
                            </div>
                        </div>
                        <div class="col-12 col-xl-4">
                            <div class="form-group">
                                <label for="observacoes">Observação interna</label>
                                <textarea id="observacoes" class="form-control" rows="2" maxlength="255" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">Só para a equipe; não aparece para o fornecedor.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Produtos -->
            <div class="card">
                <div class="card-header d-flex align-items-center justify-content-between flex-wrap" style="gap:.5rem">
                    <h2 class="card-title">Produtos <small class="text-muted" id="resumo_itens"></small></h2>
                </div>
                <div class="card-body pb-2">
                    <div id="lista_itens"></div>
                    <p class="text-muted small mb-2 d-none" id="itens_vazio">Nenhum produto. Adicione os produtos que serão cotados ou traga as solicitações pendentes (a cotação pode ser só de serviços).</p>
                    <?php if (! $leitura): ?>
                        <div class="d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-light border" id="btn_adicionar_item"><i class="fas fa-plus mr-1"></i> Adicionar produto</button>
                            <button type="button" class="btn btn-light border" id="btn_solicitacoes"><i class="fas fa-clipboard-list mr-1"></i> Trazer solicitações pendentes (produtos e serviços)</button>
                        </div>
                    <?php endif ?>
                </div>
            </div>

            <!-- Serviços (ser_cota + escopo da web): um por serviço, como o desktop -->
            <div class="card" id="card_servicos">
                <div class="card-header"><h2 class="card-title">Serviços <small class="text-muted" id="resumo_servicos"></small></h2></div>
                <div class="card-body pb-2">
                    <div id="lista_servicos"></div>
                    <p class="text-muted small mb-2 d-none" id="servicos_vazio">Nenhum serviço. Adicione os serviços que serão cotados (com o escopo que o fornecedor vai ver) ou traga as solicitações de serviço pendentes.</p>
                    <?php if (! $leitura): ?>
                        <div class="d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-light border" id="btn_adicionar_servico"><i class="fas fa-plus mr-1"></i> Adicionar serviço</button>
                        </div>
                    <?php endif ?>
                </div>
            </div>

            <!-- Itens sem cadastro (produto ou serviço que ainda não existe no cadastro): só da web, cadastrados ou associados antes do orçamento -->
            <div class="card" id="card_sem_cadastro" data-tipos-produto="<?= esc(json_encode(\App\Controllers\General\Products::TIPOS, JSON_UNESCAPED_UNICODE), 'attr') ?>">
                <div class="card-header"><h2 class="card-title">Itens sem cadastro <small class="text-muted" id="resumo_sem_cadastro"></small></h2></div>
                <div class="card-body pb-2" id="itens_sem_cadastro">
                    <div id="lista_sem_cadastro"></div>
                    <p class="text-muted small mb-2 d-none" id="sem_cadastro_vazio">Nenhum item sem cadastro. Use quando o produto ou o serviço ainda não existe no cadastro (ex.: o modelo depende das ofertas): os fornecedores dizem o que oferecem e você cadastra a oferta escolhida antes de gerar o orçamento.</p>
                    <?php if (! $leitura): ?>
                        <div class="d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-light border" id="btn_adicionar_sc_produto"><i class="fas fa-plus mr-1"></i> Produto sem cadastro</button>
                            <button type="button" class="btn btn-light border" id="btn_adicionar_sc_servico"><i class="fas fa-plus mr-1"></i> Serviço sem cadastro</button>
                            <button type="button" class="btn btn-light border d-none" id="btn_juntar_sc"><i class="fas fa-object-group mr-1"></i> Juntar marcados</button>
                        </div>
                    <?php endif ?>
                </div>
            </div>

            <!-- Fornecedores -->
            <div class="card" id="fornecedores">
                <div class="card-header"><h2 class="card-title">Fornecedores <small class="text-muted" id="resumo_fornecedores"></small></h2></div>
                <div class="card-body pb-2">
                    <div id="lista_fornecedores" class="fornecedores-cotacao"></div>
                    <p class="text-muted small mb-2 d-none" id="fornecedores_vazio">Nenhum fornecedor. Adicione os fornecedores que vão receber a cotação.</p>
                    <?php if (! $leitura): ?>
                        <div class="d-flex flex-wrap mt-2" style="gap:.5rem">
                            <button type="button" class="btn btn-light border" id="btn_adicionar_fornecedor"><i class="fas fa-plus mr-1"></i> Adicionar fornecedor</button>
                            <button type="button" class="btn btn-light border" id="btn_sugerir_fornecedores"><i class="fas fa-lightbulb mr-1"></i> Sugerir quem já vendeu ou prestou estes itens</button>
                        </div>
                    <?php endif ?>
                </div>
            </div>

            <?php if ($leitura): ?>
                <!-- Mapa comparativo -->
                <div class="card" id="mapa">
                    <div class="card-header d-flex align-items-center justify-content-between flex-wrap" style="gap:.5rem">
                        <h2 class="card-title">Mapa comparativo <small class="text-muted" id="resumo_mapa"></small></h2>
                        <div class="d-flex flex-wrap" style="gap:.5rem" id="acoes_mapa">
                            <button type="button" class="btn btn-outline-primary btn-sm" id="btn_marcar_menores"><i class="fas fa-magic mr-1"></i> Marcar menores preços</button>
                            <button type="button" class="btn btn-primary btn-sm" id="btn_gerar_orcamentos"><i class="fas fa-file-invoice-dollar mr-1"></i> Gerar orçamentos</button>
                        </div>
                    </div>
                    <div class="card-body pb-2">
                        <p class="ajuda mb-2">Preço líquido por unidade (com desconto e IPI). Em verde, o menor preço do item; escolha o fornecedor de cada item tocando no preço. Os serviços ficam num bloco próprio, com o prazo de execução.</p>
                        <div id="mapa_conteudo"></div>
                    </div>
                </div>
            <?php endif ?>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('purchase/quotations') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                    <a <?= bloqueio_permissao('029.03') ?> href="<?= base_url('purchase/quotations/edit/' . $id) ?>" id="btn_editar" class="btn btn-primary d-none"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('purchase/quotations' . (isset($id) ? '/view/' . $id : '')) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
