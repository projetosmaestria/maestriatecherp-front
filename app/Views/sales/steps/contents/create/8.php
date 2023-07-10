<div id="revisao-part" class="bs-stepper-pane content" role="tabpanel" aria-labelledby="revisao-part-trigger">
  
  <div class="alert alert-warning" role="alert" id="divErrorMsgs">
    <h5 class="alert-heading"><i class="icon fas fa-exclamation-triangle"></i> Produto criado com código <b><span class="alert-heading-span"></span></b></h5>
    <p>Este produto foi criado como rascunho, preencha os campos abaixo necessários para finalizar o cadastro.</p>
    <hr>
    <span class="alert-heading-txt"></span>
  </div>

  <div class="alert alert-success" role="alert" id="divSuccessMsgs">
    <h5 class="alert-heading"><i class="icon fas fa-check"></i> Produto criado com código <b><span class="alert-heading-span"></span></b></h5>
    Todos os campos obrigatórios foram preenchidos.<br>
    O produto seguirá para aprovação no sistema.
  </div>

  <button class="btn btn-primary" onclick="stepper.previous()"><i class="fas fa-arrow-alt-circle-left"></i> Voltar</button>
  <button class="btn btn-primary btn-next-form" onclick="saveProduct(5)"><i class="fas fa-save"></i> Salvar</button>
</div>