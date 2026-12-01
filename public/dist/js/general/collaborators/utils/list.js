import { api_get } from "../../../helpers/api/get.js";

async function get_collaborators_edit(){
    let permissoes = []
    if($('#id').val() != undefined){
        await api_get('/colaborador/'+$('#id').val(), []).then(response => {
            if(response != null){
                permissoes = response.permissoes
            }
        })
    }

    api_get('/permissoes_modulo/', []).then(response => {
        response.data.map(async modulo=>{
            
            let html = '<li class="list-group-item">'
            html += '   <a href="javascript:void(0)" data-toggle="collapse" data-target="#modulo_'+modulo.id+'">'+modulo.nome+'</a>'
            html += '   <ul id="modulo_'+modulo.id+'" class="list-group collapse">'
            

            await api_get('/permissoes_modulo/'+modulo.id, []).then(async response => {
                let menu = []
                let submenu = []
                
                await response.permissoes_items.map(item=>{
                    if(item.tipo == 'menu'){
                        menu.push(item)
                    }else{
                        submenu.push(item)
                    }
                })

                for(let i = 0; i < menu.length; i++){
                    html += '<li class="list-group-item">'
                    html += '   <a href="javascript:void(0)" data-toggle="collapse" data-target="#item_'+menu[i].id+'">'+menu[i].opcao+': '+menu[i].nome+'</a>'
                    html += '   <ul id="item_'+menu[i].id+'" class="list-group collapse">'
                    for(let x = 0; x < submenu.length; x++){
                        if(submenu[x].opcao.split('.')[0] == menu[i].opcao){
                            let checked = ''
                            for(let y = 0; y < permissoes.length; y++){
                                if(permissoes[y].operacoes == submenu[x].opcao){
                                    console.log(permissoes[y])
                                    checked = ' checked'
                                    break;
                                }
                            }
                            
                            html += '<li class="list-group-item">'
                            html += '<input type="checkbox" class="chk_opcoes" value="'+submenu[x].opcao+'"'+checked+'>&nbsp;'+submenu[x].opcao+': '+submenu[x].nome
                            html += '</li>'
                        }
                    }
                    html += '   </ul>'
                    html += '</li>'
                }
            })

            html += '   </ul>'
            html += '</li>'

            $('#modulo').append(html)
        })
    })
}

async function get_collaborators_view(){
    let permissoes = []
    await api_get('/colaborador/'+$('#id').val(), []).then(response => {
        permissoes = response.permissoes
    })

    api_get('/permissoes_modulo/', []).then(response => {
        response.data.map(async modulo=>{
            
            let html = '<li class="list-group-item">'
            html += '   <a href="javascript:void(0)" data-toggle="collapse" data-target="#modulo_'+modulo.id+'">'+modulo.nome+'</a>'
            html += '   <ul id="modulo_'+modulo.id+'" class="list-group collapse">'
            

            await api_get('/permissoes_modulo/'+modulo.id, []).then(async response => {
                let menu = []
                let submenu = []
                
                await response.permissoes_items.map(item=>{
                    if(item.tipo == 'menu'){
                        menu.push(item)
                    }else{
                        submenu.push(item)
                    }
                })

                for(let i = 0; i < menu.length; i++){
                    html += '<li class="list-group-item">'
                    html += '   <a href="javascript:void(0)" data-toggle="collapse" data-target="#item_'+menu[i].id+'">'+menu[i].opcao+': '+menu[i].nome+'</a>'
                    html += '   <ul id="item_'+menu[i].id+'" class="list-group collapse">'
                    for(let x = 0; x < submenu.length; x++){
                        if(submenu[x].opcao.split('.')[0] == menu[i].opcao){
                            let checked = ''
                            for(let y = 0; y < permissoes.length; y++){
                                if(permissoes[y].operacoes == submenu[x].opcao){
                                    html += '<li class="list-group-item">'
                                    html += submenu[x].opcao+': '+submenu[x].nome
                                    html += '</li>'
                                    break;
                                }
                            }
                        }
                    }
                    html += '   </ul>'
                    html += '</li>'
                }
            })

            html += '   </ul>'
            html += '</li>'

            $('#modulo').append(html)
        })
    })
}

export { get_collaborators_edit, get_collaborators_view };