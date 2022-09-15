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
function formatDate (input) {
  var datePart = input.match(/\d+/g),
  year = datePart[0];
  month = datePart[1], day = datePart[2];

  return day+'/'+month+'/'+year;
}