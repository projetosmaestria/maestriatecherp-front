import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";
import { CarregaOutrosDados, SalvarOutrosDados, PrazoEntregaEstadoAdd, ModalAtividades, ModalClientes, ModalTransportadoras, ModalRedeGrupos, ModalDeparts, ModalCentrosCusto, ModalProjetos, ModalProjetoAtividades, ModalFormaPgtoCA, ModalTipoPgtoCA } from "./form/outros_dados.js";
import { CarregaBancos, SalvarBancos, ModalBancos } from "./form/banco.js";
import { ModalMarketplace, ModalTipoPgtoInt, ModalPlanoFinanceiroInt, ModalCentrosCustoInt, ModalProjetoInt, ModalAtividadeInt, CarregaIntegracao, SalvarIntegracao, ModalFilial, TransportadoraMercosAdd, MarketplaceAdd } from "./form/integracoes.js"

$(function () {
    api_get_id('/fornecedor/', $("#id").val()).then(async response => {
        if(response.ativo == 'S') {
            $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
        } else {
            $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
        }
        $("input[name=razao_social]").val(response.razao_social);
        $("input[name=nome_fantasia]").val(response.nome_fantasia);
        $("select[name=regime_tribut]").val(response.regime_tribut);
        $("select[name=ativ_empr]").val(response.ativ_empr);
        $("select[name=fis_jur]").val(response.fis_jur);
        $("input[name=cnpj]").val(response.cnpj);
        $("input[name=contrib]").val(response.contrib);
        $("input[name=para_consumo]").val(response.para_consumo);
        $("input[name=inscricao]").val(response.inscricao);
        $("input[name=cod_cidade_ibge]").val(response.cod_cidade_ibge);
        $("input[name=telefone]").val(response.telefone);
        $("input[name=email]").val(response.email);
        $("input[name=cep]").val(response.cep);
        $("input[name=logradouro]").val(response.endereco);
        $("input[name=numero]").val(response.numero);
        $("input[name=bairro]").val(response.bairro);
        $("input[name=complemento]").val(response.complemento);
        $("input[name=cidade]").val(response.cidade);
        $("select[name=estado]").val(response.estado);
        $("select[name=pais]").val(response.pais);

        // CT-e
        $('#taf').val(response.taf)
        $('#regestadual').val(response.regestadual)
        
        await CarregaOutrosDados(response)
        await CarregaBancos(response)
        await CarregaIntegracao(response)
    })
    
    $('form').on('submit', function(e){
        e.preventDefault();
        var form = $(this)[0];
        var fornecedor = {
            codigo: $('#id').val(),
            razao_social: $('input[name="razao_social"]').val(),
            nome_fantasia: $('input[name="nome_fantasia"]').val(),
            fis_jur: $('select[name="fis_jur"]').val(),
            regime_tribut: $('select[name="regime_tribut"]').val(),
            ativ_empr: $('select[name="ativ_empr"]').val(),
            cnpj: $('input[name="cnpj"]').val(),
            contrib: $('input[name="contrib"]').val(),
            para_consumo: $('input[name="para_consumo"]').val(),
            inscricao: $('input[name="inscricao"]').val(),
            cod_cidade_ibge: $('input[name="cod_cidade_ibge"]').val(),
            ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N',
            telefone: $('input[name="telefone"]').val(),
            email: $('input[name="email"]').val(),
            cep: $('input[name="cep"]').val(),
            endereco: $('input[name="logradouro"]').val(),
            numero: $('input[name="numero"]').val(),
            bairro: $('input[name="bairro"]').val(),
            complemento: $('input[name="complemento"]').val(),
            cidade: $('input[name="cidade"]').val(),
            estado: $('select[name="estado"]').val(),
            suframa: $('input[name="suframa"]').val(),
            pais: '1058',

            // CT-e
            taf: $('#taf').val(),
            regestadual: $('#regestadual').val(),
        }

        fornecedor = SalvarOutrosDados(fornecedor)
        fornecedor = SalvarBancos(fornecedor)
        fornecedor = SalvarIntegracao(fornecedor)
        console.log(fornecedor)
        api_put('/fornecedor/', $("#id").val(), JSON.stringify(fornecedor)).then(response => {
            // toastr["success"]("Fornecedor #"+$("#id").val()+" editado.", "Sucesso");
            // window.history.back();
            location.href = '/general/providers'
        });
    });
    
    $('#prazo_estado_btn').on('click', ()=>{
        PrazoEntregaEstadoAdd()
    })
    
    $('#cnae-texto').on('click', ()=>{ ModalAtividades() })
    $('#cnae-buscar').on('click', ()=>{ ModalAtividades() })

    $('#cliente_copia-texto').on('click', ()=>{ ModalClientes() })
    $('#cliente_copia-buscar').on('click', ()=>{ ModalClientes() })

    $('#transportadora-texto').on('click', ()=>{ ModalTransportadoras() })
    $('#transportadora-buscar').on('click', ()=>{ ModalTransportadoras() })

    $('#rede_grupo-texto').on('click', ()=>{ ModalRedeGrupos() })
    $('#rede_grupo-buscar').on('click', ()=>{ ModalRedeGrupos() })

    $('#depart-texto').on('click', ()=>{ ModalDeparts() })
    $('#depart-buscar').on('click', ()=>{ ModalDeparts() })

    $('#centro_custo-texto').on('click', ()=>{ ModalCentrosCusto() })
    $('#centro_custo-buscar').on('click', ()=>{ ModalCentrosCusto() })

    $('#projeto-texto').on('click', ()=>{ ModalProjetos() })
    $('#projeto-buscar').on('click', ()=>{ ModalProjetos() })

    $('#modal-listagem-datatable-projeto_id tbody').on('click', 'tr', ()=>{
        $("#atividade_id").val('');
        $("#atividade-texto").text('');
    });

    $('#atividade-texto').on('click', ()=>{ ModalProjetoAtividades() })
    $('#atividade-buscar').on('click', ()=>{ ModalProjetoAtividades() })

    $('#forma_pgto_compra_automatica-texto').on('click', ()=>{ ModalFormaPgtoCA() })
    $('#forma_pgto_compra_automatica-buscar').on('click', ()=>{ ModalFormaPgtoCA() })

    $('#tipo_pgto_compra_automatica-texto').on('click', ()=>{ ModalTipoPgtoCA() })
    $('#tipo_pgto_compra_automatica-buscar').on('click', ()=>{ ModalTipoPgtoCA() })

    $('#banco-texto').on('click', ()=>{ ModalBancos() })
    $('#banco-buscar').on('click', ()=>{ ModalBancos() })

    // Integração - Banco do Brasil
    $('#projetoatividade_ct_receb_split').on('click', e=>{
        if (e.target.checked)
        {
            $('#projeto_split-texto').removeAttr('style')
            $('#projeto_split-buscar').show()
            
            $('#atividade_split-texto').removeAttr('style')
            $('#atividade_split-buscar').show()
        }
        else
        {
            $('#projeto_split-texto').attr('style','background:#eee')
            $('#projeto_split-buscar').hide()

            $('#atividade_split-texto').attr('style','background:#eee')
            $('#atividade_split-buscar').hide()
        }
    })

    $('#marketplace_id-texto').on('click', ()=>{ ModalMarketplace() })
    $('#marketplace_id-buscar').on('click', ()=>{ ModalMarketplace() })

    $('#marketplace-btn').on('click', ()=>{ MarketplaceAdd() })

    $('#transportadora_mercos_filial-texto').on('click', ()=>{ ModalFilial() })
    $('#transportadora_mercos_filial-buscar').on('click', ()=>{ ModalFilial() })

    $('#transportadora_mercos_filial-btn').on('click', ()=>{ TransportadoraMercosAdd() })
    

    $('#tipo_pagamento_split-texto').on('click', ()=>{ ModalTipoPgtoInt() })
    $('#tipo_pagamento_split-buscar').on('click', ()=>{ ModalTipoPgtoInt() })

    $('#plano_financeiro_split-texto').on('click', ()=>{ ModalPlanoFinanceiroInt() })
    $('#plano_financeiro_split-buscar').on('click', ()=>{ ModalPlanoFinanceiroInt() })

    $('#centro_custo_split-texto').on('click', ()=>{ ModalCentrosCustoInt() })
    $('#centro_custo_split-buscar').on('click', ()=>{ ModalCentrosCustoInt() })

    $('#projeto_split-texto').on('click', ()=>{ ModalProjetoInt() })
    $('#projeto_split-buscar').on('click', ()=>{ ModalProjetoInt() })

    $('#modal-listagem-datatable-projeto_split_id tbody').on('click', 'tr', ()=>{
        $("#atividade_split_id").val('');
        $("#atividade_split-texto").text('');
    });

    $('#atividade_split-texto').on('click', ()=>{ ModalAtividadeInt() })
    $('#atividade_split-buscar').on('click', ()=>{ ModalAtividadeInt() })

});