<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$kit = $kit ?? ['tipo' => 'P', 'rota' => 'general/standard_kits', 'titulo' => 'Padronizados', 'tela_grid' => 'padronizados', 'ajuda' => 'saxweb-padronizados', 'item' => 'produto'];
$servico = $kit['tipo'] === 'S';
$sufixo = $servico ? ' de serviços' : '';
$titulo = ['create' => 'Novo padronizado' . $sufixo, 'edit' => 'Alterar padronizado' . $sufixo, 'view' => 'Padronizado' . $sufixo][$method] ?? '';

/** Seção recolhível (como no cadastro de produtos). */
$secao = function (string $id, string $tituloSecao, string $resumo, string $corpo, bool $aberta = false) {
    return '<div class="card"><div class="card-header">'
        . '<a data-toggle="collapse" href="#' . $id . '" role="button" aria-expanded="' . ($aberta ? 'true' : 'false') . '" aria-controls="' . $id . '">'
        . '<span>' . esc($tituloSecao) . ' <small class="d-none d-md-inline">· ' . esc($resumo) . '</small></span><i class="fas fa-angle-down"></i></a>'
        . '</div><div id="' . $id . '" class="collapse' . ($aberta ? ' show' : '') . '"><div class="card-body">' . $corpo . '</div></div></div>';
};
$campoBusca = fn(string $id, string $rotulo, string $placeholder = 'Clique para escolher') => '
    <div class="form-group">
        <label for="' . $id . '_texto">' . $rotulo . '</label>
        <div class="input-group">
            <input type="hidden" id="' . $id . '">
            <input type="text" id="' . $id . '_texto" class="form-control" readonly placeholder="' . ($leitura ? '' : $placeholder) . '" data-busca="' . $id . '" ' . $bloqueio . '>
            ' . ($leitura ? '' : '<div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="' . $id . '" aria-label="Buscar ' . esc($rotulo) . '"><i class="fas fa-search"></i></button></div>') . '
        </div>
    </div>';
?>

<style>
    .itens-padronizado td { vertical-align: middle; }
    .itens-padronizado input.form-control, .itens-padronizado select.form-control { min-width: 5.5rem; }
    .itens-padronizado .item-produto { min-width: 14rem; }
    .itens-padronizado tfoot td { font-weight: 600; background: #f6f8fa; }
    .item-aviso { font-size: .75rem; }
    .foto-padronizado { margin: 0; border: 1px solid #e3e6ea; border-radius: .5rem; padding: .5rem; background: #fff; }
    .foto-padronizado img { width: 100%; height: 120px; object-fit: contain; }
    .fotos-padronizado { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: .75rem; }
    /* Celular: cada item vira um cartão com os rótulos das colunas */
    @media (max-width: 767.98px) {
        .itens-padronizado thead { display: none; }
        .itens-padronizado tbody tr { display: block; border-bottom: 1px solid #e3e6ea; padding: .5rem 0; }
        .itens-padronizado tbody td { display: flex; justify-content: space-between; align-items: center; border: 0; padding: .2rem 0; }
        .itens-padronizado tbody td[data-rotulo]::before { content: attr(data-rotulo); font-size: .8rem; color: #6b7280; margin-right: .75rem; }
        .itens-padronizado tbody td input.form-control, .itens-padronizado tbody td select.form-control { max-width: 60%; }
        .itens-padronizado .item-produto { display: block !important; min-width: 0; }
        .itens-padronizado tfoot tr { display: flex; justify-content: space-between; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_padronizado"></div>
        </div>
    </div>
</div>

<div class="content tela" data-tipo="<?= esc($kit['tipo']) ?>" data-rota="<?= esc($kit['rota']) ?>" data-item="<?= esc($kit['item']) ?>" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>" data-copiar="<?= (int) ($copiar ?? 0) ?>"
    <?= bloqueio_permissao('015.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('015.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('015.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Padronizado</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Não se repete entre os padronizados.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-3">
                            <div class="form-group">
                                <label for="identificacao" class="obrigatorio">Identificação</label>
                                <input type="text" id="identificacao" class="form-control" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="ativo">Situação</label>
                                <select id="ativo" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="S" selected>Ativo</option>
                                    <option value="N">Inativo</option>
                                </select>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="custom-control custom-switch mb-3">
                                <input type="checkbox" class="custom-control-input" id="permitir_venda_sax" checked <?= $bloqueio ?>>
                                <label class="custom-control-label" for="permitir_venda_sax">Permitir vender no Maestria ERP (orçamentos, pedidos e notas)</label>
                            </div>
                        </div>
                        <div class="col-6 col-md-3"><div class="form-group"><label>Cadastro</label><input type="text" id="cadastro" class="form-control" disabled></div></div>
                        <div class="col-6 col-md-3"><div class="form-group"><label>Valor total</label><input type="text" id="valor_total" class="form-control text-right font-weight-bold" disabled></div></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0"><?= $servico ? 'Serviços' : 'Produtos' ?> do padronizado <small class="text-muted" id="resumo_itens"></small></h2>
                    <?php if (!$leitura): ?>
                        <div class="d-flex flex-wrap align-items-center" style="gap:.5rem">
                            <?php if (!$servico): ?>
                                <label for="tabela_padrao" class="mb-0 small text-muted">Tabela de preço</label>
                                <select id="tabela_padrao" class="form-control form-control-sm" style="width:auto"></select>
                            <?php endif ?>
                            <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_copiar_itens"><i class="fas fa-copy mr-1"></i> Copiar de outro padronizado</button>
                            <button type="button" class="btn btn-sm btn-primary" id="btn_adicionar_item"><i class="fas fa-plus mr-1"></i> Adicionar <?= esc($kit['item']) ?></button>
                        </div>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao itens-padronizado mb-1">
                            <thead>
                                <tr>
                                    <th>Item</th><th><?= $servico ? 'Serviço' : 'Produto' ?></th><?php if (!$servico): ?><th>Unidade</th><th>Tabela</th><?php endif ?>
                                    <th class="text-right">Quantidade</th><th class="text-right">Unitário</th><th class="text-right">Desc. %</th><th class="text-right">Desc. R$</th>
                                    <th class="text-right">Total</th><th></th>
                                </tr>
                            </thead>
                            <tbody id="lista_itens"></tbody>
                            <tfoot><tr><td colspan="<?= $servico ? 6 : 8 ?>">Total do padronizado</td><td class="text-right" id="total_itens">0,00</td><td></td></tr></tfoot>
                        </table>
                    </div>
                    <?php if ($servico): ?>
                    <p class="ajuda mb-0" id="ajuda_itens">O valor unitário vem do preço de venda do serviço e pode ser ajustado. O desconto vai em % ou em R$.</p>
                    <?php else: ?>
                    <p class="ajuda mb-0" id="ajuda_itens">O valor vem da tabela de preço escolhida. Itens novos ou alterados não podem ficar abaixo do preço mínimo sem a permissão 017.14; usar outra tabela que não a sua padrão exige a 017.36.</p>
                    <?php endif ?>
                </div>
            </div>

            <?= $secao('secao_codigos', 'Códigos e classificação', 'códigos alternativos, marca, grupo, NCM, origem, peso e garantia', '
                <div class="row">
                    <div class="col-12 col-md-4"><div class="form-group"><label for="codigo_barras">Código de barras</label><input type="text" id="codigo_barras" class="form-control" maxlength="80" ' . $bloqueio . '></div></div>
                    <div class="col-12 col-md-4"><div class="form-group"><label for="numero_original">Nº original</label><input type="text" id="numero_original" class="form-control" maxlength="80" ' . $bloqueio . '></div></div>
                    <div class="col-12 col-md-4"><div class="form-group"><label for="outro_codigo">Outro código</label><input type="text" id="outro_codigo" class="form-control" maxlength="150" ' . $bloqueio . '></div></div>
                </div>
                <div class="row">
                    <div class="col-12 col-md-4">' . $campoBusca('marca', 'Marca', 'Opcional') . '</div>
                    <div class="col-12 col-md-4">' . $campoBusca('grupo', 'Grupo', 'Opcional') . '</div>
                    <div class="col-12 col-md-4"><div class="form-group"><label for="subgrupo">Subgrupo</label><select id="subgrupo" class="form-control" ' . $bloqueio . '><option value="0">Sem subgrupo</option></select></div></div>
                </div>
                <div class="row">
                    <div class="col-12 col-md-6">' . $campoBusca('classificacao_fiscal', 'Classificação fiscal (NCM)', 'Opcional') . '</div>
                    <div class="col-12 col-md-6"><div class="form-group"><label for="origem">Origem da mercadoria</label><select id="origem" class="form-control" ' . $bloqueio . '></select></div></div>
                </div>
                <div class="row">
                    <div class="col-6 col-md-3"><div class="form-group"><label for="peso">Peso (kg)</label><input type="text" id="peso" class="form-control text-right" inputmode="decimal" placeholder="0,0000" ' . $bloqueio . '></div></div>
                    <div class="col-6 col-md-3"><div class="form-group"><label for="garantia">Garantia (meses)</label><input type="number" id="garantia" class="form-control text-right" min="0" max="9999" ' . $bloqueio . '></div></div>
                </div>', true) ?>

            <?= $secao('secao_ecommerce', 'E-commerce e observações', 'descrição, informação HTML, destaque e observações', '
                <div class="row">
                    <div class="col-12 col-md-6"><div class="custom-control custom-switch mb-3"><input type="checkbox" class="custom-control-input" id="destacar" ' . $bloqueio . '><label class="custom-control-label" for="destacar">Destacar no site</label></div></div>
                    <div class="col-12 col-md-6"><div class="custom-control custom-switch mb-3"><input type="checkbox" class="custom-control-input" id="integrar_wapstore" ' . $bloqueio . '><label class="custom-control-label" for="integrar_wapstore">Integrar com a Wapstore</label></div></div>
                </div>
                <div class="form-group"><label for="descricao_ecommerce">Descrição para o e-commerce</label><textarea id="descricao_ecommerce" class="form-control" rows="3" ' . $bloqueio . '></textarea></div>
                <div class="form-group">
                    <label for="informacao_html">Informação (HTML)</label>
                    <textarea id="informacao_html" class="form-control" rows="5" ' . $bloqueio . '></textarea>
                    <div class="ajuda">Aceita marcação HTML simples e é enviada às integrações. Ao alterar aqui, o SAX desktop refaz o texto formatado do editor a partir deste HTML.</div>
                </div>
                <div class="form-group"><label for="aplicacao">Aplicação / informação</label><textarea id="aplicacao" class="form-control" rows="2" ' . $bloqueio . '></textarea></div>
                <div class="row">
                    <div class="col-12 col-md-4"><div class="form-group"><label for="observacao1">Observação 1</label><textarea id="observacao1" class="form-control" rows="2" ' . $bloqueio . '></textarea></div></div>
                    <div class="col-12 col-md-4"><div class="form-group"><label for="observacao2">Observação 2</label><textarea id="observacao2" class="form-control" rows="2" ' . $bloqueio . '></textarea></div></div>
                    <div class="col-12 col-md-4"><div class="form-group"><label for="observacao3">Observação 3</label><textarea id="observacao3" class="form-control" rows="2" ' . $bloqueio . '></textarea></div></div>
                </div>') ?>

            <?= $secao('secao_caracteristicas', 'Características', 'medidas e valores usados no cálculo de peso e volume', '<div id="lista_caracteristicas"><p class="text-muted mb-0">Carregando…</p></div>') ?>

            <?php if (!$novo): ?>
                <?= $secao('secao_fotos', 'Fotos', 'a primeira é a principal; marque para onde cada uma vai', '
                    <p class="ajuda mt-0" id="fotos_situacao"></p>
                    <div class="campo-alerta d-none mb-2" id="fotos_aviso"></div>
                    <div id="lista_fotos" class="fotos-padronizado"></div>
                    ' . ($leitura ? '' : '<div class="mt-2">
                        <input type="file" id="foto_arquivo" accept="image/jpeg,image/png" class="d-none" multiple>
                        <button type="button" id="btn_adicionar_foto" class="btn btn-sm btn-outline-primary" ' . bloqueio_permissao('015.03') . '><i class="fas fa-camera mr-1"></i> Adicionar fotos</button>
                        <span class="ajuda ml-2"><span id="fotos_formatos">JPG ou PNG</span> de até 5 MB. As fotos são gravadas na hora, sem precisar salvar.</span>
                    </div>')) ?>
                <?= $secao('secao_integracoes', 'Integrações e uso', 'onde o padronizado está ligado e se já foi vendido', '<div id="integracoes_uso">—</div>') ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url($kit['rota']) ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_padronizado"></div>
                    </div>
                    <a <?= bloqueio_permissao('015.03') ?> href="<?= base_url($kit['rota'] . '/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <a href="<?= base_url($kit['rota'] . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
