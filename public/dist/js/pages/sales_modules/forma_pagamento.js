import { GetListSpan, DecimalToFloat } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";
import { configurarListagemModalMobile } from "./helper_modal_paginacao.js";

let semana = ['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado']
function PrazoParcela(data, id){
    let dia = data.getDay()+1<=6?data.getDay()+1:0
    $('#parcela_semana_'+id).text(semana[dia])

    let agora = new Date()
    agora.setDate(agora.getDate()-1)
    let prazo = Math.round((data - agora) / (1000 * 60 * 60 * 24))
    let valor = prazo < 0 ? 0 : prazo
    $('#parcela_span_'+id).text(valor)

    return valor
}

function FormatarData(data){
    const yyyy = data.getFullYear();
    let mm = data.getMonth() + 1; // Months start at 0!
    let dd = data.getDate()

    if (dd < 10) dd = '0' + dd;
    if (mm < 10) mm = '0' + mm;

    //return dd + '/' + mm + '/' + yyyy;
    return [yyyy,mm,dd].join('-')
}

const formaPagamentoModalController = configurarListagemModalMobile({
    modalId: '#modal-forma_pagamento',
    inputId: '#m_busca-forma_pagamento',
    listaId: '#lista-forma_pagamento',
    endpoint: '/forma_pagamento/',
    getExtraParams: () => ({ ativo: 'S' }),
    placeholder: 'Buscar por código ou descrição...',
    renderItem: (r) => `
        <li class="list-group-item list-group-item-action" style="cursor: pointer;">
            <b>Código:</b> <span>${r.codigo}</span><br>
            <b>Descrição:</b> <span>${r.descricao}</span><br>
            ${r.prazo_medio !== undefined ? `<b>Prazo médio:</b> <span>${r.prazo_medio}</span><br>` : ''}
            ${r.acrescimo !== undefined ? `<b>Acréscimo:</b> <span>${r.acrescimo}</span><br>` : ''}
            ${r.desconto !== undefined ? `<b>Desconto:</b> <span>${r.desconto}</span><br>` : ''}
            ${r.desc_maximo !== undefined ? `<b>Desc. máximo:</b> <span>${r.desc_maximo}</span><br>` : ''}
        </li>`,
    onSelectItem: (r) => {
        $("#forma_pagamento_id").val(r.codigo);
        $("#forma_pagamento").text(r.descricao);
        SetParcelas();
    }
});

function GetFormaPagamento() {
    formaPagamentoModalController.abrirModal();
}

function SetParcelas(){
    var tabName = $('#tb_parcelas').prop("tagName");
    
    $('#tb_parcelas').html('')
    let strct = $('#forma_pagamento').text().split(' ')[0].split('/')
    
    if(strct != 'DIAS'){
        for(let i = 0; i < strct.length; i++){
            
            let data = new Date()
            if(strct[i] != 'ENTRADA'){
                data = new Date(Date.now() + strct[i] * 24*60*60*1000)
            }

            let html = '<li class="list-group-item p-3 mb-2 shadow-sm rounded border parcelas_item" style="background: #fff;">';
            html += '<input type="hidden" class="parcelas_seq" value="' + (i + 1) + '">';

            html += '<div class="d-flex align-items-center justify-content-between mb-2">';
            html += '    <span class="badge badge-primary px-2 py-1" style="font-size: 0.82rem; font-weight: 600;">';
            html += '        <i class="fas fa-file-invoice-dollar mr-1"></i> Parcela ' + (i + 1);
            html += '    </span>';
            html += '    <span class="text-muted small">';
            html += '        <i class="far fa-clock mr-1 text-secondary"></i>Prazo: <b id="parcela_span_' + i + '" class="text-dark">' + PrazoParcela(data) + '</b> dias';
            html += '    </span>';
            html += '</div>';

            html += '<div class="form-row">';
            html += '    <div class="col-6">';
            html += '        <label class="small text-muted mb-1 font-weight-bold">Valor</label>';
            html += '        <div class="input-group input-group-sm">';
            html += '            <div class="input-group-prepend"><span class="input-group-text bg-light font-weight-bold">R$</span></div>';
            html += '            <input id="valor_parcela_' + i + '" class="form-control form-control-sm decimalUnitVendas parcelas_valor font-weight-bold text-dark">';
            html += '        </div>';
            html += '    </div>';
            html += '    <div class="col-6">';
            html += '        <label class="small text-muted mb-1 font-weight-bold">Vencimento</label>';
            html += '        <div class="input-group input-group-sm">';
            html += '            <div class="input-group-prepend"><span class="input-group-text bg-light"><i class="far fa-calendar-alt text-primary"></i></span></div>';
            html += '            <input id="parcela_vencimento_' + i + '" type="date" class="form-control form-control-sm parcelas_vencimento" value="' + FormatarData(data) + '">';
            html += '        </div>';
            html += '    </div>';
            html += '</div>';

            html += '<div class="form-row mt-2 align-items-end">';
            html += '    <div class="col-7">';
            html += '        <label class="small text-muted mb-1 font-weight-bold">Tipo de Recebimento</label>';
            html += '        <div class="input-group input-group-sm">';
            html += '            <div class="input-group-prepend"><span class="input-group-text bg-light"><i class="fas fa-money-check-alt text-secondary"></i></span></div>';
            html += '            <select id="parcela_tipo_recebimento_' + i + '" class="form-control form-control-sm parcelas_tipo_recebimento"></select>';
            html += '        </div>';
            html += '    </div>';
            html += '    <div class="col-5">';
            html += '        <div class="p-1 px-2 rounded bg-light border text-truncate" style="height: 31px; display: flex; align-items: center;">';
            html += '            <span class="small text-muted text-truncate" style="font-size: 0.78rem;">';
            html += '                <i class="far fa-calendar-check text-info mr-1"></i><span id="parcela_semana_' + i + '" class="font-weight-bold text-dark">' + semana[data.getDay()] + '</span>';
            html += '            </span>';
            html += '        </div>';
            html += '    </div>';
            html += '</div>';

            html += '</li>';

            $('#tb_parcelas').append(html);
        }
    }

    CalculaValorParcelas()
    ParcelasEventos()
}

// Parcelas em centavos; a última absorve o arredondamento para a soma bater com o total (a API confere: ±0,05)
function CalculaValorParcelas(start = 0){
    let strct = $('#forma_pagamento').text().split(' ')[0].split('/')
    
    if(strct != 'DIAS'){
        const total = DecimalToFloat($('#total_geral').val()) || 0
        const arredonda = (v) => Math.round((v + Number.EPSILON) * 100) / 100
        const formata = (v) => v.toFixed(2).replace('.', ',')
        
        if(start < strct.length){
            let fixos = 0
            for(let i = 0; i < start; i++){
                fixos += DecimalToFloat($('#valor_parcela_'+i).val()) || 0
            }
            const restante = arredonda(total - fixos)
            const quantidade = strct.length - start
            const valor = arredonda(restante / quantidade)
            let acumulado = 0
            for(let i = start; i < strct.length; i++){
                const parcela = i === strct.length - 1 ? arredonda(restante - acumulado) : valor
                acumulado = arredonda(acumulado + parcela)
                $('#valor_parcela_'+i).val(formata(parcela))
            }
        }
    }
}

async function ParcelasEventos(){
    let tipo_recebimento = await api_get('/tipo_recebimento/', { ativo: 'S', filial: $('#filial_id').val() })
    
    if(tipo_recebimento != null){
        let parcelas = $('.parcelas_seq')
        // Parcela gravada: o tipo dela; parcela nova: o tipo de recebimento padrão do cliente (cliente.js)
        const padrao = $('#tb_parcelas').attr('data-tipo-recebimento-padrao') || ''
        for(let i = 0; i < parcelas.length; i++){
            let select = ''
            const escolhido = $('#parcela_tp_receb_'+(i+1)).val() || padrao
            for(let x = 0; x < tipo_recebimento.data.length; x++){
                let selected = ''
                if(tipo_recebimento.data[x].codigo == escolhido){
                    selected = ' selected'
                }
                select += "<option value='"+tipo_recebimento.data[x].codigo+"'"+selected+">"+tipo_recebimento.data[x].nome+"</option>"
            }
            $('#parcela_tipo_recebimento_'+i).html(select)


            $('#parcela_vencimento_'+i).on('change',(e)=>{
                PrazoParcela(new Date(e.currentTarget.value), i)
            })
            $('#valor_parcela_'+i).on('change',()=>{
                CalculaValorParcelas(i+1)
            })
        }
    }
}

export { GetFormaPagamento, CalculaValorParcelas }