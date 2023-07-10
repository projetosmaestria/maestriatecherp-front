function showSpinner() {
    var btnSave = $(".btnSave");
    btnSave.attr('disabled',true);
    btnSave.html('<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...');
}
function hideSpinner() {
    var btnSave = $(".btnSave");
    btnSave.attr('disabled',false);
    btnSave.html('Salvar');
}

export { showSpinner, hideSpinner }