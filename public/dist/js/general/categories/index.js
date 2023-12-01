import { datatable_html_cats, datatable_cats } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-category").html(datatable_html_cats());
      dataTable = datatable_cats();
      filters(dataTable, '/categoria/');
      
});

