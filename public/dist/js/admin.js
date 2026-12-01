import { api_post } from "./helpers/api/post.js"

function ChangePassword(){
    const old_pass = $('#old_password').val()
    const new_pass = $('#new_password').val()
    const repeat_pass = $('#repeat_password').val()

    let error = false
    if(old_pass.length == 0){
        $('#old_password').addClass('is-invalid')
        $('#oldp').text('Informe a senha antiga')
        error = true
    }else{
        $('#old_password').removeClass('is-invalid')
        $('#oldp').text('')
    }
    
    if(new_pass.length == 0){
        $('#new_password').addClass('is-invalid')
        $('#newp').text('Informe a nova senha')
        error = true
    }else{
        $('#new_password').removeClass('is-invalid')
        $('#newp').text('')
    }
    
    if(new_pass != repeat_pass){
        $('#repeat_password').addClass('is-invalid')
        $('#repeatp').text('Repita a nova senha')
        error = true
    }else{
        $('#repeat_password').removeClass('is-invalid')
        $('#repeatp').text('')
    }

    if(!error){
        var body = JSON.stringify({senha:new_pass, senha_antiga:old_pass})
        api_post('/auth/alt_senha/', body).then(response => {
            if(response.success){
                $('#modalAltSenha').modal('hide')

                $('#old_password').val('')
                $('#new_password').val('')
                $('#repeat_password').val('')

                $('#modalAltSenhaSuccess').modal('show')
            }else{
                if(response.field == 'a'){
                    $('#old_password').addClass('is-invalid')
                    $('#oldp').text(response.message)
                }else{
                    $('#new_password').addClass('is-invalid')
                    $('#newp').text(response.message)
                }
            }
        });
    }
}

document.addEventListener('DOMContentLoaded',()=>{
    $('#btnAltSenhaSalvar').click(()=>{
        ChangePassword()
    })
})