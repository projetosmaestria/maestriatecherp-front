<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?= parcial('editora/cabecalho', [
    'titulo'    => 'Parâmetros gerais da Editora',
    'descricao' => 'Status que as rotinas da Editora aplicam aos contratos de cada empresa',
    'ajuda'     => 'saxweb-parametros-gerais-da-editora',
]) ?>
<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body">
                <div class="form-group" style="max-width:32rem">
                    <label for="empresa" class="obrigatorio">Empresa</label>
                    <select id="empresa" class="form-control"></select>
                    <div class="ajuda" id="situacao_parametros" aria-live="polite"></div>
                </div>
                <form id="form_parametros" novalidate>
                    <div class="form-row" id="campos"></div>
                    <p class="ajuda">A lista tem os status ativos marcados "Mostrar em contrato" no cadastro de status. Sem status escolhido, a rotina não muda o do contrato. O cadastro de contrato, o recebimento e os lotes de envio que usam estes status são os do SAX desktop.</p>
                    <button type="submit" class="btn btn-primary" id="btn_salvar" disabled><i class="fas fa-save mr-1"></i> Salvar</button>
                </form>
                <div class="secoes-recolhiveis mt-3" id="historico_parametros">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            </div>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
