import { datatable_html, datatable } from "./utils/datatable.js";

$(function () {
      $("#datatable-list-addressing-area").append(datatable_html());
      datatable();
});
