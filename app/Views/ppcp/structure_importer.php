<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Importador de estruturas</h1>
                <p>Produtos, estrutura e roteiro de um produto do pedido, pela planilha da engenharia</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-importador-de-estruturas', 'o importador de estruturas') ?>
                <a href="<?= base_url('planilhas/modelo_estrutura.xlsx') ?>" class="btn btn-outline-secondary" download><i class="fas fa-file-excel mr-1"></i> Planilha modelo</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <?= view('ppcp/includes/etapas', ['etapas' => ['Pedido', 'Planilha', 'Revisão', 'Resultado']]) ?>

        <section data-etapa="1">
            <?= view('ppcp/includes/escolha_pedido', ['situacoes' => $situacoes]) ?>
        </section>

        <section data-etapa="2" class="d-none">
            <div class="card">
                <div class="card-body">
                    <div class="tn-escolhido">
                        <div class="grid-titulo pedido-escolhido"></div>
                        <button type="button" class="btn btn-sm btn-light border btn-trocar-pedido">Trocar pedido</button>
                    </div>
                    <fieldset>
                        <legend class="tn-legenda">Produto que vai receber a estrutura</legend>
                        <div id="produtos_pedido"></div>
                    </fieldset>
                    <label class="tn-area-arquivo" id="area_planilha">
                        <input type="file" id="arquivo_planilha" accept=".xlsx,.xls">
                        <i class="fas fa-file-excel" aria-hidden="true"></i>
                        <span id="texto_planilha"></span>
                    </label>
                    <div class="alert alert-danger mt-3 mb-0 d-none" id="erro_planilha" role="alert"></div>
                    <p class="ajuda mt-3 mb-0">1ª aba: POS. (1, 1.1, 1.1.2), QTD., BLANQUE em mm², MATERIAL, DESCRIÇÃO, CÓDIGO, COR, FACES, AS(M²), PESO e as colunas ETAPA. 2ª aba, opcional: posição, sequência, operação, tempo em horas e recurso. A linha 1 é sempre o produto escolhido acima. Nada é gravado antes da revisão.</p>
                </div>
            </div>
            <div class="barra-acoes">
                <button type="button" class="btn btn-light border btn-trocar-pedido">Voltar</button>
            </div>
        </section>

        <section data-etapa="3" class="d-none">
            <div class="card">
                <div class="card-body">
                    <div class="tn-escolhido mb-0">
                        <div>
                            <div class="grid-titulo pedido-escolhido"></div>
                            <div class="grid-subtitulo" id="nome_planilha"></div>
                        </div>
                        <button type="button" class="btn btn-sm btn-light border" id="btnConferirDeNovo" title="Confere a mesma planilha com o cadastro de agora">Conferir de novo</button>
                    </div>
                </div>
            </div>
            <div id="revisao"></div>
            <div class="barra-acoes">
                <button type="button" class="btn btn-light border" id="btnOutraPlanilha">Trocar planilha</button>
                <button type="button" class="btn btn-primary" id="btnImportar">Importar</button>
            </div>
        </section>

        <section data-etapa="4" class="d-none">
            <div class="card">
                <div class="card-body">
                    <h2 class="tn-resultado-titulo" id="titulo_resultado" tabindex="-1">Estrutura importada</h2>
                    <p class="grid-subtitulo" id="resumo_resultado"></p>
                    <p class="ajuda">O custo dos produtos não muda na importação. Para atualizar, use "Custo pela composição" no cadastro do produto.</p>
                    <ul class="tn-resultados" id="produtos_resultado"></ul>
                </div>
            </div>
            <div class="barra-acoes">
                <button type="button" class="btn btn-light border btn-trocar-pedido">Importar outra planilha</button>
                <a href="<?= base_url('ppcp/op_generator') ?>" class="btn btn-primary">Gerar ordens de produção</a>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
