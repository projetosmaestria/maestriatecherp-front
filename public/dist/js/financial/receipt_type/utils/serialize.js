function serializeForm(form) {
  var data = {};
  $(form).find("input, select, textarea").each(function () {
    var el = $(this);
    var name = el.attr("name");
    if (!name || name === "id") return;
    if (el.attr("type") === "checkbox") {
      data[name] = el.is(":checked") ? "S" : "N";
    } else {
      data[name] = el.val();
    }
  });
  if (data["filial_id"]) {
    data["filial"] = data["filial_id"];
  }
  return data;
}

function fillForm(data) {
  Object.keys(data).forEach(function (name) {
    var el = $('[name="' + name + '"]');
    if (!el.length) return;
    if (el.attr("type") === "checkbox") {
      var checked = data[name] === "S" || data[name] === true;
      el.prop("checked", checked);
      if (el.data("bootstrap-switch")) {
        el.bootstrapSwitch("state", checked);
      }
    } else {
      el.val(data[name]);
    }
  });
}

export { serializeForm, fillForm };
