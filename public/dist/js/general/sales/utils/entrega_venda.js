import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, qtd, dataBr, janela, consultar, falhou, tabela } from "../../../helpers/acoes_registro.js";
import { lembrar, itensDe, gerarLote } from "../../../purchase/assembly_needs/utils/lote.js";

/*
 * "Mais ações" do pedido de venda depois de aprovado, do menu de contexto de VENDAS/ORCAMENTOS.pas (API
 * controllers/vendas/pedido_venda_reabertura.js):
 *   informarEntrega   "Entregue" (019.17): data, hora e quem recebeu; sem o nome, desfaz a entrega
 *   reabrirPedido     "Reabrir pedido" (019.14)
 *   lotesSeries       "Lotes/Séries" separados e movimentados
 *   gerarLoteMontagem "Efetuar montagem" (063.02): abre o lote de montagem novo com os itens do pedido que faltam montar,
 *                     para revisar, salvar e finalizar (o desktop criava e finalizava o lote sem mostrar)
 */

const url = (codigo, rota) => `/pedidos_venda/${encodeURIComponent(codigo)}/${rota}`;
const doisDigitos = (v) => String(v).padStart(2, "0");

export async function informarEntrega(codigo, aoConcluir) {
    let atual;
    try { atual = await consultar(url(codigo, "entrega")); } catch (r) { return avisarErroApi(r, "Não foi possível abrir a entrega"); }
    const agora = new Date();
    const hoje = `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`;
    const hora = `${doisDigitos(agora.getHours())}:${doisDigitos(agora.getMinutes())}`;
    const escolha = await Swal.fire({
        title: `Entrega do pedido ${escapar(codigo)}`,
        html: `<div class="text-left">
            <div class="form-row">
                <div class="form-group col-7"><label for="entrega_data">Data</label><input type="date" id="entrega_data" class="form-control" max="${hoje}" value="${escapar(atual.data || hoje)}"></div>
                <div class="form-group col-5"><label for="entrega_hora">Hora</label><input type="time" id="entrega_hora" class="form-control" value="${escapar(atual.hora || hora)}"></div>
            </div>
            <div class="form-group mb-0"><label for="entrega_receptor">Recebido por</label><input type="text" id="entrega_receptor" class="form-control" maxlength="100" autocomplete="off" value="${escapar(atual.receptor)}"></div>
        </div>`,
        showCancelButton: true, showDenyButton: !!atual.data, focusConfirm: false,
        confirmButtonText: "Gravar entrega", denyButtonText: "Desfazer entrega", cancelButtonText: "Voltar",
        preConfirm: () => {
            const dados = { data: $("#entrega_data").val(), hora: $("#entrega_hora").val(), receptor: String($("#entrega_receptor").val() || "").trim() };
            if (!dados.receptor) { Swal.showValidationMessage("Informe quem recebeu."); return false; }
            if (!dados.data || !dados.hora) { Swal.showValidationMessage("Informe a data e a hora."); return false; }
            return dados;
        },
    });
    if (!escolha.isConfirmed && !escolha.isDenied) return;
    const r = await api_requisicao("PUT", url(codigo, "entrega"), escolha.isDenied ? { receptor: "" } : escolha.value);
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar a entrega");
    toastr["success"](r.mensagem || "Entrega gravada.", "Sucesso");
    aoConcluir();
}

export async function reabrirPedido(codigo, aoConcluir) {
    const confirmar = await Swal.fire({
        icon: "warning", title: "Reabrir pedido",
        html: `Reabrir o pedido <b>${escapar(codigo)}</b>? Ele volta para "A faturar" sem separação e sem a data de entrega.
            <p class="small text-muted mt-2 mb-0">Com nota fiscal válida, o pedido faturado não reabre, e o baixado volta como faturado em parte.</p>`,
        showCancelButton: true, confirmButtonText: "Reabrir", confirmButtonColor: "#d97706", cancelButtonText: "Voltar", focusCancel: true,
    });
    if (!confirmar.isConfirmed) return;
    const r = await api_requisicao("POST", url(codigo, "reabrir"), {});
    if (!r.ok) return avisarErroApi(r, "Não foi possível reabrir o pedido");
    toastr["success"](r.mensagem || "Pedido reaberto.", "Sucesso");
    aoConcluir();
}

export async function lotesSeries(codigo) {
    const $m = janela("Lotes e séries", `Registro ${escapar(codigo)} · separados e movimentados`, "modal-lg");
    let d;
    try { d = await consultar(url(codigo, "lotes_series")); } catch (r) { return falhou($m, r); }
    const linhas = d.data.map((l) => `<tr>
        <td class="grid-numero">${escapar(l.sequencia)}</td>
        <td><div class="grid-titulo">${escapar(l.descricao)}</div><div class="grid-subtitulo">Cód. ${escapar(l.produto)}</div></td>
        <td>${escapar([l.lote, l.serie].filter(Boolean).join(" / ") || "—")}${l.validade ? `<div class="grid-subtitulo">Validade ${dataBr(l.validade)}</div>` : ""}</td>
        <td class="text-right grid-numero">${qtd(l.separada, 4)}</td><td class="text-right grid-numero">${qtd(l.movimentada, 4)}</td></tr>`);
    $m.find(".modal-body").html(tabela([["Item"], ["Produto"], ["Lote / série"], ["Separada", 1], ["Movimentada", 1]], linhas, "Nenhum lote ou série separado neste registro."));
}

export async function gerarLoteMontagem(codigo) {
    // O lote é de um setor só: o do pedido
    let setor;
    try { ({ setor } = await consultar(url(codigo, "entrega"))); } catch (e) { return avisarErroApi(e, "Não foi possível abrir o pedido"); }
    if (!setor) return Swal.fire({ icon: "info", title: "Pedido sem setor", text: "Informe o setor no pedido para gerar o lote de montagem.", confirmButtonColor: "#375265" });
    const r = await api_requisicao("GET", `/necessidade_montagem/?setor=${encodeURIComponent(setor)}&texto=${encodeURIComponent(codigo)}&limit=-1`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível consultar o que falta montar");
    const itens = ((r.dados && r.dados.data) || []).filter((l) => Number(l.pedido) === Number(codigo) && Number(l.montar) > 0);
    if (!itens.length) {
        return Swal.fire({ icon: "info", title: "Nada a montar", text: "Os produtos deste pedido não têm composição, já estão em lote ou o estoque atende.", confirmButtonColor: "#375265" });
    }
    itens.forEach(lembrar);
    return gerarLote(itensDe(itens.map((l) => l.chave)), setor);
}
