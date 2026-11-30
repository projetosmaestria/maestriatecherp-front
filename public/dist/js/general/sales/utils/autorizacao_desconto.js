/*
 * Autorização do desconto acima do máximo do vendedor (Empresas > Parâmetros da empresa > Vendas), a mesma no
 * "Salvar e finalizar" do lançamento (pages/sales_modules/preco_venda.js) e no "Finalizar (virar pedido)" da grid e da
 * visualização (utils/acoes_vendas.js): a API responde 422 com codigo = 'autorizacao_desconto' e os itens; aqui se pede o
 * usuário e a senha de quem autoriza (supervisor ou permissão 017.14), a autorização (POST /pedidos_venda/autorizacao_desconto)
 * e devolve o código, que vai em autorizacao_desconto ao gravar de novo.
 * Devolve undefined quando a resposta não é esse caso e null quando o usuário cancelou.
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export async function pedirAutorizacaoDesconto(resposta, { filial = 0, orcamento = 0, botao = "Autorizar e finalizar" } = {}) {
    const d = resposta && resposta.dados;
    if (!resposta || resposta.status !== 422 || !d || d.codigo !== "autorizacao_desconto") return undefined;
    const info = d.autorizacao_desconto || {};
    // Cada item com a descrição (vem da API) e o código; o número do item no orçamento ajuda a achá-lo na lista
    const itens = (info.itens || []).map((i) => `<li><b>${esc(i.descricao || `${i.tipo === "servico" ? "Serviço" : "Produto"} ${i.codigo}`)}</b>`
        + ` <span class="text-muted">(${i.descricao ? `${i.tipo === "servico" ? "serviço" : "produto"} ${esc(i.codigo)}${i.sequencia ? ", " : ""}` : ""}${i.sequencia ? `item ${esc(i.sequencia)}` : ""})</span>`
        + `: ${pct(i.desconto_perc)}%</li>`).join("").replace(/ <span class="text-muted">\(\)<\/span>/g, "");
    const r = await Swal.fire({
        title: "Autorização do desconto",
        icon: "warning",
        html: `<p class="text-left small">O desconto passa do máximo do vendedor (${pct(info.limite)}%) em:</p><ul class="text-left small">${itens}</ul>`
            + `<p class="text-left small">Para finalizar, um supervisor ou um colaborador com a permissão <b>Preço abaixo do mínimo (017.14)</b> informa o usuário e a senha. `
            + "Ou cancele e reduza o desconto: o orçamento pode ser salvo sem finalizar.</p>"
            // Rótulos acima dos campos (o texto no placeholder ficava cortado no campo estreito do Swal)
            + '<div class="text-left mt-2"><label for="aut_usuario" class="small mb-1">Usuário de quem autoriza</label>'
            + '<input id="aut_usuario" class="swal2-input m-0 w-100" style="max-width:100%" placeholder="Usuário" autocomplete="off">'
            + '<label for="aut_senha" class="small mb-1 mt-2">Senha</label>'
            + '<input id="aut_senha" type="password" class="swal2-input m-0 w-100" style="max-width:100%" placeholder="Senha" autocomplete="new-password"></div>',
        showCancelButton: true, confirmButtonText: botao, cancelButtonText: "Cancelar", focusConfirm: false,
        didOpen: () => document.getElementById("aut_usuario").focus(),
        preConfirm: async () => {
            const usuario = document.getElementById("aut_usuario").value.trim();
            const senha = document.getElementById("aut_senha").value;
            if (!usuario || !senha) { Swal.showValidationMessage("Informe o usuário e a senha de quem autoriza."); return false; }
            // fetch direto (sem o spinner da tela inteira, que ficaria por cima desta janela); api_url e headers: api_config.js
            const resp = await fetch(api_url + "/pedidos_venda/autorizacao_desconto", {
                method: "POST", headers: headers,
                body: JSON.stringify({ usuario, senha, filial: filial || 0, orcamento: orcamento || 0, desconto_perc: info.maior }),
            });
            const dados = await resp.json().catch(() => null);
            if (!resp.ok) { Swal.showValidationMessage((dados && dados.message) || `Não foi possível autorizar (HTTP ${resp.status}).`); return false; }
            return dados;
        },
    });
    return r.isConfirmed && r.value ? r.value.autorizacao : null;
}
