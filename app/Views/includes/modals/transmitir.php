<!-- Modal Transmitir nota -->
<div class="modal fade" id="modal-transmitir" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title" id="exampleModalLabel">Transmitir nota?</h5>
          <button type="button" class="close" data-dismiss="modal" aria-label="Close">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <div class="modal-body">
            <input type="hidden" id="nota_id" name="nota_id" value="">
            <label class="d-block">Deseja enviar por e-mail?</label>
            <div class="form-check">
                <input class="form-check-input" type="radio" name="email_option" id="email_sim" value="true">
                <label class="form-check-label" for="email_sim">Sim</label>
            </div>
            <div class="form-check">
                <input class="form-check-input" type="radio" name="email_option" id="email_nao" value="false" checked>
                <label class="form-check-label" for="email_nao">Não</label>
            </div>
        </div>
        <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-dismiss="modal">Fechar</button>
            <button type="submit" class="btn btn-primary" id="transmitirButton">Transmitir</button>
        </div>
        <div class="overlay d-none">
            <i class="fas fa-2x fa-sync fa-spin"></i>
        </div>
      </div>
    </div>
</div>