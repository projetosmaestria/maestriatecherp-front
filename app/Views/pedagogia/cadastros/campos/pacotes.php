<?php /* Pacotes (pedagogico.pacote): campos do formulário de app/Views/pedagogia/cadastros/form.php */ ?>
<div class="card">
    <div class="card-header"><h2 class="card-title">Identificação</h2></div>
    <div class="card-body pb-1">
        <div class="form-group">
            <label for="descricao" class="obrigatorio">Descrição</label>
            <input type="text" class="form-control" id="descricao" maxlength="100" autocomplete="off" placeholder="Ex.: Informática essencial" <?= $bloqueio ?>>
            <div class="ajuda">Nome do pacote nos cursos modulares, nos contratos e nas turmas. Não pode repetir o de outro pacote.</div>
        </div>
    </div>
</div>
<?php if ($leitura): ?>
    <div class="card">
        <div class="card-header"><h2 class="card-title">Sub-pacotes <span class="badge badge-light border" id="subpacotes_qtd"></span></h2></div>
        <div class="card-body pb-1">
            <div id="lista_subpacotes"><p class="text-muted mb-0">Nenhum sub-pacote.</p></div>
            <p class="ajuda mt-2">Os sub-pacotes dividem o pacote em módulos ou níveis; o cadastro deles fica em Cursos &gt; Sub-pacotes.</p>
        </div>
    </div>
<?php endif ?>
