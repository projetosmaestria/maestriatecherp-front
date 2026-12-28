import { escapar } from "./acoes_registro.js";

/*
 * Como conectar o assistente de IA (Claude, ChatGPT) ao Maestria ERP: o endereço para copiar e os passos. Usado em
 * Assistentes conectados ("Como conectar") e em Empresas > Parâmetros da empresa ("Permitir assistentes de IA").
 *
 *   passosConectar(endereco)   HTML; o botão Copiar já funciona em qualquer tela que importe este arquivo
 */
export function passosConectar(endereco) {
    return `<ol class="pl-3 mb-3">
        <li class="mb-2">Copie o endereço do Maestria ERP:
            <div class="input-group mt-1"><input type="text" class="form-control assistente-endereco" readonly value="${escapar(endereco)}" aria-label="Endereço do Maestria ERP para o assistente">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary assistente-copiar"><i class="far fa-copy mr-1"></i>Copiar</button></div></div></li>
        <li class="mb-2">No Claude, abra os <a href="https://claude.ai/customize/connectors" target="_blank" rel="noopener">conectores</a>, escolha <strong>Add custom connector</strong> (adicionar conector personalizado), cole o endereço e clique em <strong>Connect</strong> (conectar). No ChatGPT, o caminho é <strong>Plugins</strong> &gt; <strong>Add custom MCP server</strong>.</li>
        <li class="mb-2">O assistente abre o Maestria ERP: entre com o seu usuário, confira o nome e clique em <strong>Autorizar</strong>.</li>
    </ol>
    <p class="ajuda mb-0">Conecta quem é supervisor ou tem a permissão "Conectar assistente" (1073.01). O Acesso restrito vê o endereço, mas não conecta: use um supervisor ou colaborador.</p>`;
}

$(document).on("click", ".assistente-copiar", async function () {
    const $endereco = $(this).closest(".input-group").find(".assistente-endereco");
    try {
        await navigator.clipboard.writeText($endereco.val());
        toastr["success"]("Endereço copiado.");
    } catch (e) {
        // Navegador sem acesso à área de transferência (ex.: http): deixa selecionado para copiar com Ctrl+C
        $endereco.trigger("focus").trigger("select");
    }
});
