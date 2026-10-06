import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { api_put } from "../../helpers/api/put.js";

$(document).ready(function () {
    const id = parseInt($("#id").val(), 10) || 0;

    carregarEmpresas().then(() => {
        if (id > 0) {
            carregarDadosCaixa(id);
        }
    });

    $("#formCaixa").on("submit", function (e) {
        e.preventDefault();
        salvarCaixa(id);
    });
});

function carregarEmpresas() {
    return api_get('/empresa', { limit: 100 })
        .then((response) => {
            const empresas = response && response.data ? response.data : (Array.isArray(response) ? response : []);
            const select = $("#empresa_id");
            select.empty();
            select.append('<option value="">Selecione a empresa...</option>');

            empresas.forEach((emp) => {
                const cod = emp.codigo;
                const nome = emp.razao_social || emp.nome_fantasia;
                select.append(`<option value="${cod}">${cod} - ${nome}</option>`);
            });

            if (empresas.length === 1) {
                select.val(empresas[0].codigo);
            }
        })
        .catch((error) => {
            console.error("Erro ao carregar empresas:", error);
            toastr.error("Não foi possível carregar a lista de empresas.");
        });
}

function carregarDadosCaixa(id) {
    api_get(`/caixa_carrinho/${id}`)
        .then((caixa) => {
            if (!caixa) return;

            $("#empresa_id").val(caixa.empresa_id);
            $("#codigo").val(caixa.codigo);
            $("#nome").val(caixa.nome);
            $("#situacao").val(caixa.situacao);
            $("#ativo").val(caixa.ativo);

            if (caixa.situacao === 'EM_USO') {
                const usuario = caixa.usuario_atual ? (caixa.usuario_atual.nome || caixa.usuario_atual.apelido) : `Usuário #${caixa.usuario_atual_id}`;
                const pedido = caixa.pedido_atual_id ? `#${caixa.pedido_atual_id}` : 'Sem pedido';
                const dataVinc = caixa.data_vinculo ? moment(caixa.data_vinculo).format("DD/MM/YYYY HH:mm") : '-';

                $("#textoInfoUso").html(`Este caixa está atualmente em uso por <b>${usuario}</b> vinculado ao pedido <b>${pedido}</b> desde <b>${dataVinc}</b>.`);
                $("#blocoInfoUso").removeClass("d-none");
            }
        })
        .catch((error) => {
            console.error("Erro ao carregar dados do caixa:", error);
            toastr.error("Erro ao carregar dados do caixa/carrinho.");
        });
}

function salvarCaixa(id) {
    const btn = $("#btnSalvarCaixa");
    const textoOriginal = btn.html();

    const dados = {
        empresa_id: $("#empresa_id").val(),
        codigo: $("#codigo").val().trim(),
        nome: $("#nome").val().trim(),
        situacao: $("#situacao").val(),
        ativo: $("#ativo").val()
    };

    if (!dados.empresa_id) {
        toastr.warning("Por favor, selecione uma empresa.");
        return;
    }
    if (!dados.codigo) {
        toastr.warning("Por favor, preencha o código/QR code do caixa.");
        return;
    }
    if (!dados.nome) {
        toastr.warning("Por favor, preencha a nomenclatura/nome do caixa.");
        return;
    }

    btn.prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Salvando...');

    const request = id > 0 
        ? api_put(`/caixa_carrinho/${id}`, JSON.stringify(dados))
        : api_post('/caixa_carrinho', JSON.stringify(dados));

    request
        .then((response) => {
            btn.prop("disabled", false).html(textoOriginal);
            toastr.success(response.message || "Caixa salvo com sucesso!");
            setTimeout(() => {
                window.location.href = `${base_url}/general/boxes`;
            }, 1000);
        })
        .catch((error) => {
            btn.prop("disabled", false).html(textoOriginal);
            console.error("Erro ao salvar caixa:", error);
            toastr.error(error.message || "Erro ao salvar caixa/carrinho.");
        });
}
