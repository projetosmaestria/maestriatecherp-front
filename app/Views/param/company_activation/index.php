<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($pagetitle) ?></h1>
                <p>Atualiza o cadastro da empresa com os dados que a MaestriaTech tem do CNPJ, campo a campo.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-ativar-ou-atualizar-empresa', 'esta tela') ?>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $aviso_alterar ?>>
    <div class="container-fluid">
        <form id="form-empresa" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Empresa</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="form-group col-md-6">
                            <label for="filial" class="obrigatorio">Empresa</label>
                            <div class="input-group">
                                <select id="filial" class="form-control"><option value="">Escolha a empresa</option></select>
                                <div class="input-group-append">
                                    <button type="button" id="btnConsultar" class="btn btn-outline-primary" disabled><i class="fas fa-search mr-1"></i> Consultar</button>
                                </div>
                            </div>
                            <small class="ajuda">A consulta usa o CNPJ do cadastro. Para incluir uma empresa nova, fale com o suporte.</small>
                        </div>
                    </div>
                </div>
            </div>

            <div id="conteudo_empresa" class="d-none">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Comparação com o cadastro da MaestriaTech <small class="text-muted" id="resumo_campos" aria-live="polite"></small></h2></div>
                    <div class="card-body">
                        <p class="ajuda">Marque o que quer trazer. Campo vazio na MaestriaTech nunca apaga o da empresa, e o nome fantasia não é alterado.</p>
                        <div class="table-responsive">
                            <table class="table grid-padrao mb-0" id="tabela_campos">
                                <thead>
                                    <tr>
                                        <th style="width: 2.5rem"><input type="checkbox" id="marcar_todos" aria-label="Marcar todos os campos diferentes"></th>
                                        <th>Campo</th><th>No Maestria ERP</th><th>Na MaestriaTech</th>
                                    </tr>
                                </thead>
                                <tbody></tbody>
                            </table>
                        </div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            </div>

            <div class="barra-acoes">
                <button type="button" id="btn_salvar" class="btn btn-primary" disabled><i class="fas fa-save mr-1"></i> Atualizar empresa</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
