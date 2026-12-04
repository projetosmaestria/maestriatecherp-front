/*
 * Alteração simultânea do orçamento/pedido de venda (decisões de 16/11/2026). O formulário guarda a `versao` que veio
 * do GET /pedidos_venda/:id (campo oculto #versao) e a manda no PUT; se outra pessoa (Maestria ERP, aplicativo, SAX desktop
 * ou alguém aprovando) mudou o registro nesse meio tempo, a API responde 409 com `codigo` 'alterado' ou 'situacao' e
 * não grava nada. Aqui fica a janela com as duas saídas:
 *   - "Recarregar": descarta o que foi digitado e abre de novo (sem o aviso de alterações não salvas);
 *   - "Revisar minhas alterações": mantém a tela, com o salvar bloqueado até recarregar.
 */

const BOTOES_SALVAR = "#salvar_btn, #salvar_finalizar_btn, #salvar_os_btn";

/** Versão guardada no formulário ('' em registro novo ou na API anterior). */
export function versaoDoFormulario() {
    return String($("#versao").val() || "");
}

/** Bloqueia o salvar até recarregar (chamado também depois de "Revisar minhas alterações"). */
function bloquearSalvar() {
    window.formularioVendaConflito = true;
    $(BOTOES_SALVAR).prop("disabled", true).attr("title", "Recarregue a página para salvar: o registro foi alterado por outra pessoa.");
    if (!$("#aviso_conflito_venda").length) {
        const $aviso = $(`<div id="aviso_conflito_venda" class="alert alert-warning d-flex flex-wrap align-items-center mb-2" role="alert">
            <span class="mr-2"><i class="fas fa-exclamation-triangle mr-1"></i> Este registro foi alterado por outra pessoa. Para salvar, recarregue
            (o que você digitou será descartado).</span>
            <button type="button" class="btn btn-sm btn-outline-secondary ml-auto" id="recarregar_conflito_venda">Recarregar</button></div>`);
        const $barra = $(".barra-acoes").first();
        if ($barra.length) $barra.prepend($aviso); else $("#desc-form").prepend($aviso);
        $aviso.on("click", "#recarregar_conflito_venda", recarregar);
    }
}

function recarregar() {
    // Descarta: sem o aviso de alterações não salvas
    window.formularioVendaSalvo = true;
    location.reload();
}

/**
 * Trata a resposta do PUT. Devolve true quando era um 409 de alteração simultânea (e já mostrou a janela);
 * false para os demais erros, que seguem o tratamento da tela.
 */
export async function tratarConflitoVenda(resposta) {
    const codigo = resposta && resposta.dados && resposta.dados.codigo;
    if (!resposta || resposta.status !== 409 || !["alterado", "situacao"].includes(codigo)) return false;
    const r = await Swal.fire({
        icon: "warning",
        title: codigo === "situacao" ? "O registro mudou de situação" : "Alterado por outra pessoa",
        text: resposta.mensagem || "Este registro foi alterado enquanto você editava. Suas alterações não foram gravadas.",
        showCancelButton: true,
        confirmButtonText: "Recarregar",
        cancelButtonText: "Revisar minhas alterações",
        confirmButtonColor: "#1e1d3f",
        reverseButtons: true,
        allowOutsideClick: false,
    });
    if (r.isConfirmed) recarregar();
    else bloquearSalvar();
    return true;
}

/** Depois de salvar e continuar na tela, guarda a versão nova devolvida pela API. */
export function guardarVersao(dados) {
    if (dados && dados.versao) $("#versao").val(dados.versao);
}
