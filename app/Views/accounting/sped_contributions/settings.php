<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Contas, naturezas e saldo do PIS/COFINS</h1>
                <p>O que o SPED PIS/COFINS usa em todos os meses. Vale para todas as empresas do mesmo CNPJ.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-gerar-sped-pis-cofins', 'as contas, as naturezas e o saldo do PIS/COFINS') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-log="<?= has_permission('065.01') ? 'S' : 'N' ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-1">
                <div class="row">
                    <div class="col-12 col-md-7 col-xl-5">
                        <div class="form-group">
                            <label for="empresa">Empresa</label>
                            <select id="empresa" class="form-control"></select>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div id="cadastros" class="d-none">
            <div class="card" id="cartao_contas">
                <div class="card-header"><h2 class="card-title">Contas contábeis</h2></div>
                <div class="card-body">
                    <p class="ajuda mt-0">O arquivo leva a conta de cada receita, compra e despesa. Informe a conta geral de cada grupo e, se precisar, a conta de um CFOP. A conta do CFOP vale antes da geral.</p>
                    <div id="lista_contas"></div>
                    <div class="d-flex flex-wrap justify-content-between" style="gap:.5rem">
                        <button type="button" class="btn btn-outline-secondary" id="incluir_conta"><i class="fas fa-plus mr-1"></i> Incluir conta de um CFOP</button>
                        <button type="button" class="btn btn-primary" id="salvar_contas"><i class="fas fa-save mr-1"></i> Salvar contas</button>
                    </div>
                </div>
            </div>

            <div class="card" id="cartao_naturezas">
                <div class="card-header"><h2 class="card-title">Naturezas das receitas sem tributação</h2></div>
                <div class="card-body">
                    <p class="ajuda mt-0">Venda com CST 04, 06, 07, 08 ou 09 precisa da natureza da receita, um código de 3 algarismos das tabelas 4.3.10 a 4.3.16 da Receita Federal. O contador informa qual usar. O NCM pode ser só o começo; vazio vale para todos.</p>
                    <div id="lista_naturezas"></div>
                    <div class="d-flex flex-wrap justify-content-between" style="gap:.5rem">
                        <button type="button" class="btn btn-outline-secondary" id="incluir_natureza"><i class="fas fa-plus mr-1"></i> Incluir natureza</button>
                        <button type="button" class="btn btn-primary" id="salvar_naturezas"><i class="fas fa-save mr-1"></i> Salvar naturezas</button>
                    </div>
                </div>
            </div>

            <div class="card" id="cartao_saldo">
                <div class="card-header"><h2 class="card-title">Saldo dos créditos</h2></div>
                <div class="card-body" id="corpo_saldo"></div>
            </div>

            <div id="historico_cadastros"></div>
        </div>
        <div id="aviso_empresa" aria-live="polite"></div>

        <div class="barra-acoes">
            <a href="<?= base_url('accounting/sped_contributions') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
