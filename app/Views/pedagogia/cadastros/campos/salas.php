<?php
/* Salas de aula (pedagogico.sala): campos do formulário de app/Views/pedagogia/cadastros/form.php.
 * A empresa vem de GET /sala/opcoes (só as liberadas ao usuário); regras em public/dist/js/pedagogia/cadastros/sala.js. */
?>
<div class="card">
    <div class="card-header"><h2 class="card-title">Dados da sala</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-7">
                <div class="form-group">
                    <label for="descricao" class="obrigatorio">Nome da sala</label>
                    <input type="text" class="form-control" id="descricao" maxlength="100" autocomplete="off" placeholder="Ex.: Laboratório de informática 1" <?= $bloqueio ?>>
                    <div class="ajuda">Como a sala aparece nos horários das turmas. Não pode repetir o nome de outra sala da mesma empresa.</div>
                </div>
            </div>
            <div class="col-12 col-md-5">
                <div class="form-group">
                    <label for="empresa" class="obrigatorio">Empresa</label>
                    <select id="empresa" class="form-control" <?= $bloqueio ?>><option value="">Escolha</option></select>
                    <div class="ajuda">Unidade onde fica a sala. Aparecem só as empresas liberadas para você.</div>
                </div>
            </div>
            <div class="col-12">
                <div class="form-group">
                    <label for="obs">Observações</label>
                    <textarea id="obs" class="form-control" rows="3" maxlength="5000" placeholder="Ex.: capacidade, equipamentos, andar" <?= $bloqueio ?>></textarea>
                </div>
            </div>
        </div>
    </div>
</div>
