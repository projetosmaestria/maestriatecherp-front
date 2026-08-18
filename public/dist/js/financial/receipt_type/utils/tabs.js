function updateCobrancaTabVisibility() {
  var enabled = $("#emissao_cobranca").is(":checked");
  var $navItem = $("#tab-cobranca-link").closest("li");
  $navItem.toggle(enabled);

  if (!enabled && $("#tab-cobranca-link").hasClass("active")) {
    $("#tab-juros-link").tab("show");
  }
}

function initCobrancaTabVisibility() {
  updateCobrancaTabVisibility();
  $("#emissao_cobranca").on("switchChange.bootstrapSwitch", updateCobrancaTabVisibility);
}

export { initCobrancaTabVisibility, updateCobrancaTabVisibility };
