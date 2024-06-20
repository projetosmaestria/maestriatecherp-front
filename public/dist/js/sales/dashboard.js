import { api_get } from "../helpers/api/get.js";

var offset = 0;
var limit = 10;

$(function () {
        var params_get = getParams1();
        var params_get2 = getParams2();
	get_result(params_get);
        get_result(params_get2);
});

$(window).scroll(function() {
        if ($(window).scrollTop() == $(document).height() - $(window).height()) {
                if (parseInt($(".pagenum:last").val()) <= parseInt($(".total-page").val())) {
                        var pagenum = parseInt($(".pagenum:last").val()) + 1;

                        var params_get = getParams1((pagenum - 1) * limit);
                        var params_get2 = getParams2((pagenum - 1) * limit);

                        $(".pagenum").val(pagenum);
                        get_result(params_get);
                        get_result(params_get2);
                }
        }
});

function getParams1(offset = 0) {
        var params = {
                tipo: 3,
                status: '9',
                tecnico_orcamento: $("#tecnico_id").val()+",0",
                offset: offset,
                limit: limit,
                ordem: JSON.stringify([{campo : 'codigo', ordem : 'desc'}])
        };
        return params;
}

function getParams2(offset = 0) {
        var params =  {
                tipo: 3,
                status: '6',
                tecnico_orcamento: $("#tecnico_id").val(),
                tecnico_execucao: $("#tecnico_id").val(),
                offset: offset,
                limit: limit,
                ordem: JSON.stringify([{campo : 'codigo', ordem : 'desc'}])
        }
        return params;
}

function get_result(params_get) {

        $('.overlay').show();

        api_get('/pedido/', params_get).then(response => {

                var objs = '';

                $.each(response.data, function (index, value) {
                        let obj = '';

                        let url = '';
                        if(params_get.status == '9')
                                url = 'details/';
                        else 
                                url = 'checklist/';

                        obj += '<summary class="card">'+
                                '<div class="card-body">'+
                                        '<a href="'+ url + value.codigo +'">'+
                                        '<h5 class="card-title"><b>'+value.codigo+'</b></h5>'+
                                        '<p class="card-text d-none d-sm-block">Cliente: '+value.cliente.apelido+'</p>'+
                                        '<p class="card-text d-none d-sm-block">Tipo: '+((value.tipo_pedido) ? value.tipo_pedido.tipo : '')+'</p>'+
                                        '</a>'+
                                '</div>'+
                        '</summary>';

                        objs += obj;
                });

                $('.total-page').val((response.total / limit));
                $('.overlay').hide();

                if(params_get.status == '9')
                        $('.kc-abertos').find('.content').append(objs);
                else
                        $('.kc-executar').find('.content').append(objs);

        })
}