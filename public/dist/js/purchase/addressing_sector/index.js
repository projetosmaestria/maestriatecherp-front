import { datatable_html, datatable } from "./utils/datatable.js";

$(function () {
      $("#datatable-list-addressing-sector").append(datatable_html());
      datatable();
});
