import { datatable_html_configurable, datatable_configurable } from "../utils/datatable_configurable.js";
import { filters } from "../../../helpers/filters.js";
import { api_get } from "../../../helpers/api/get.js";

var dataTable;

$(document).ready(function() {
    $("#datatable-list-products").html(datatable_html_configurable());
    dataTable = datatable_configurable();
    filters(dataTable, '/grade/');
});
