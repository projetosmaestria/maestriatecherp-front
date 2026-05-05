import { datatable_html, datatable } from "./utils/datatable.js";

$(function () {
      $("#datatable-list-addressing").append(datatable_html());
      datatable();
});
