import { datatable_html_tax_class, datatable_tax_class } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

$(document).ready(function() {

      $("#datatable-list-tax_class").html(datatable_html_tax_class());
      dataTable = datatable_tax_class();
      filters(dataTable, '/class_fiscal/');
      
});