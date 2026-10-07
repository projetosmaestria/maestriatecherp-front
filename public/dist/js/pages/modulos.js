import { api_get } from "../helpers/api/get.js";

function GetEmpresa() {
    api_get('/empresa/', { situacao: 'A' }).then((response) => {
        if (response && response.data) {
            const select = document.getElementById('companyName');
            if (!select) return;
            
            // Limpa as opções existentes (exceto a primeira)
            while (select.options.length > 1) {
                select.remove(1);
            }
            
            // Adiciona as novas opções
            response.data.forEach(empresa => {
                const option = document.createElement('option');
                option.value = empresa.codigo;
                option.textContent = empresa.nome_fantasia;
                select.appendChild(option);
            });
        }
    }).catch(error => {
        console.error('Erro ao carregar empresas:', error);
    });
}

$(document).ready(function() {
    GetEmpresa();
});