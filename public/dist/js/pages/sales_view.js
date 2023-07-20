import { api_get } from "../helpers/api/get.js";

$(document).ready(async function() {
    let produtos = []
    const url = "https://loja.chavenco.com.br/index.php/rest/V1/products?searchCriteria[filterGroups][0][filters][0][field]=is_featured&searchCriteria[filterGroups][0][filters][0][value]=1&searchCriteria[filterGroups][0][filters][0][conditionType]=eq&searchCriteria[filterGroups][1][filters][0][field]=website_id&searchCriteria[filterGroups][1][filters][0][value]=2&searchCriteria[filterGroups][1][filters][0][conditionType]=eq"
    const headers = {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': 'Bearer y4wi49pehx5rpkpkvo1u4tef6vv80pmz',
        'Access-Control-Allow-Origin': '*',
        "Access-Control-Allow-Headers": "Origin, X-Request-Width, Content-Type, Accept"
    };
    const response = await fetch(url, {
        method: "get",
        headers: headers
    });

    if (response.ok) {
        produtos = await response.json();
    }

    console.log(produtos)
})