import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_get } from "../../helpers/api/get.js";
import { api_put } from "../../helpers/api/put.js";
import { api_post } from "../../helpers/api/post.js";
import { BoxShow, BoxStart, ConverteData } from "../../helpers/box.js"

var dataTable;

function Box(id){
    api_get('/cliente/'+id, {}).then(response => {
        console.log(response)
        $('#box_codigo').text(response.codigo)
        $('#box_nome').text(response.nome)
        $('#box_tipo').text(response.tipo=='J'?'CNPJ: ':'CPF: ')
        $('#box_doc').text(response.doc)
        $('#box_telefone').text(response.telefone)
        $('#box_endereco').text(response.endereco)
        $('#box_numero').text(response.numero)
        $('#box_complemento').text(response.complemento)
        $('#box_cep').text(response.cep)
        $('#box_bairro').text(response.bairro)
        $('#box_cidade').text(response.cidade + ' - ' + response.estado)
        $('#box_rede_grupo').text(response.rede_grupo?response.rede_grupo.codigo + ' - ' + response.rede_grupo.nome:'')
        $('#box_vendedor').text(response.vendedor?response.vendedor.codigo + ' - ' + response.vendedor.nome:'')
        $('#box_data_cadastro').text(ConverteData(response.data_cadastro))
        $('#box_ativo').text(response.ativo=='S'?'Sim':'Não')

        BoxShow()
    })
}

function transferirParaEmpresa() {
    // Verifica se o campo id_empresa_dest já está preenchido
    if (dadosCliente.id_empresa_dest) {
        toastr.error(
            "O Cliente #" + dadosCliente.codigo + " já possui um cadastro de Empresa",
            "Erro"
        );
        return;
    }

    var body = JSON.stringify({
        razao_social: $("#nome").val(),
        nome_fantasia: $("#apelido").val(),
        cnpj: $("#doc").val(),
        inscricao: $("#rg").val(),
        telefone: $("#telefone").val(),
        email: $("#email").val(),
        endereco: $("#logradouro").val(),
        numero: $("#numero").val(),
        complemento: $("#complemento").val(),
        cep: $("#cep").val(),
        bairro: $("#bairro").val(),
        cidade: $("#cidade").val(),
        estado: $("#estado").val(),
        pais: dadosCliente.pais,
        ativo: dadosCliente.ativo,
        id_cliente_origem: dadosCliente.codigo,
        indicador_presenca: 0,
        decimal_prod_unit_compras: 1,
        decimal_prod_qtde_compras: 2,
        decimal_prod_unit_vendas: 1,
        decimal_prod_qtde_vendas: 2,
        config_recibo: '',
        config_holerite: '',
        config_cabec: '',
        assinatura_email: '',
        local_arq_fin: '',
        local_remessa_tef: '',
        local_retorno_tef: '',
        host_email_finan: '',
        usuario_email_finan: '',
        senha_email_finan: '',
        correio_numero_contrato: '',
        correio_numero_cartao_postagem: '',
        correio_codigo_adm: '',
        correio_senha: '',
        correio_login: '',
        ASSINATURA_EMAIL_BOLETO: ''
    });

    api_post('/empresa/', body).then(response => {

        atualizarCadClie(response.codigo, response.id_cliente_origem);
        
    }).catch(error => {
        if (error.response && error.response.status === 400) {
            toastr.error(
                "O Cliente #" + dadosCliente.codigo + " já possui um cadastro de Empresa",
                "Erro"
            );
        } else {
            toastr.error(
                "Erro ao criar empresa: " + error.message,
                "Erro"
            );
        }
    });
}

function atualizarCadClie(codigoEmpresa, codigoClie) {
    
    var data =  JSON.stringify({
        codigo: codigoClie,
        id_empresa_dest: codigoEmpresa
    });

    api_put(`/cliente/`, codigoClie, data).then(() => {
        toastr["success"](
            "Cliente #" + codigoClie + " transferido para empresa com sucesso.",
            "Sucesso"
        );
    })
    .catch((error) => {
        alert('Erro ao atualizar cadastro do cliente: ', error);
    });
}

let dadosCliente = {};

$(document).ready(function() {

    $("#datatable-list-client").html(datatable_html());
    dataTable = datatable();
    filters(dataTable, '/cliente/');

    $("#datatable tbody").on("click", "tr td:nth-child(4)", function () {
        let codigo = $(this).closest("tr").find("td:nth-child(2)").text();
        Box(codigo);
      });
  
    BoxStart()
    
    
    $(document).on("click", "[data-target='#modal-transfCliente']", function() {
        let codigo = $(this).data('id');
        $("#modal-transfCliente").data("cliente-id", codigo);
        api_get('/cliente/' + codigo, {}).then(response => {
            $("#transf-codigo").val(response.codigo);
            if (response.tipo === "F") {
                $("#tipo_f").prop("checked", true);
            } else if (response.tipo === "J") {
                $("#tipo_j").prop("checked", true);
            }
            $("#doc").val(response.doc);
            $("#nome").val(response.nome);
            $("#apelido").val(response.apelido);
            $("#telefone").val(response.telefone);
            $("#email").val(response.email.split(';')[0]);
            $("#rg").val(response.rg);
            $("#cep").val(response.cep);
            $("#logradouro").val(response.endereco);
            $("#numero").val(response.numero);
            $("#complemento").val(response.complemento);
            $("#bairro").val(response.bairro);
            $("#cidade").val(response.cidade);
            $("#estado").val(response.estado);
            $("#cod_cidade_ibge").val(response.codigo_ibge);

            dadosCliente = {
                codigo: response.codigo,
                tipo: response.tipo,
                doc: response.doc,
                nome: response.nome,
                apelido: response.apelido,
                telefone: response.telefone,
                email: response.email,
                rg: response.rg,
                cep: response.cep,
                endereco: response.endereco,
                numero: response.numero,
                complemento: response.complemento,
                bairro: response.bairro,
                cidade: response.cidade,
                estado: response.estado,
                codigo_ibge: response.codigo_ibge,
                id_empresa_dest: response.id_empresa_dest, // Certifique-se de que isso vem da API
                pais: response.pais, // Certifique-se de que isso vem da API
                ativo: response.ativo // Certifique-se de que isso vem da API
            };
        }).catch(error => {
            alert('Erro ao buscar dados do cliente: ' + error);
        });
    });

    $("#transfclie_btn").on("click", () => {
        transferirParaEmpresa();
        $('#modal-transfCliente').modal('hide');
    });
});