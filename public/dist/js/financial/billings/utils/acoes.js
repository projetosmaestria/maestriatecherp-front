import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, itensMenu as montarItens, janela, tabela, abrirTelaFiltrada } from "../../../helpers/acoes_registro.js";
import { abrirGeracaoEtiquetas } from "../../../helpers/etiquetas.js";
import { abrirVendedores, abrirDados, abrirRastreamento, abrirAvaliacao, abrirChave, cancelarFaturamento } from "./alteracoes.js";
import { abrirTributos, imprimirFaturamento, imprimirDeclaracao, imprimirRemessa, imprimirDeclaracaoEnvio, enviarFaturamentoEmail } from "./documentos.js";

/*
 * Menu "Mais ações" do faturamento (linha da listagem e rodapé da prévia), com as ações do menu de contexto da
 * consulta de faturamentos do SAX desktop que fazem sentido na web: pedido de origem, títulos gerados, XML da NF-e
 * e envio por e-mail. Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela); a API
 * confere de novo (GET /faturamentos/:id/xml e POST /faturamentos/:id/email exigem 033.20).
 * O DANFE não tem gerador no Maestria ERP: continua sendo impresso pelo SAX desktop.
 * Alterações (./alteracoes.js): vendedores, outros dados, rastreamento, avaliação e chave da NF-e. Depois de gravar, o
 * evento "faturamento-alterado" (no document) avisa a tela para recarregar a grid ou a visualização.
 */

const notas = new Map();
export function lembrar(f) {
    if (!f || f.codigo === undefined) return;
    notas.set(String(f.codigo), { ...(notas.get(String(f.codigo)) || {}), ...f });
}

// Entrada ou saída: da prévia (tipo) ou da linha da grid (transacao_info.ent_sai)
const tipoDa = (f) => f.tipo || (f.transacao_info && f.transacao_info.ent_sai) || "";
const situacaoDa = (f) => (f.nfe ? f.nfe.situacao : f.situacao_nfe) || "N";

export function itensMenu(f) {
    lembrar(f);
    const entrada = tipoDa(f) === "E";
    const grupos = [
        ["Origem e financeiro", [
            ["pedido", "fa-shopping-cart", "Pedido de origem"],
            entrada ? ["pagar", "fa-file-invoice-dollar", "Títulos em Contas a pagar"] : ["titulos", "fa-file-invoice-dollar", "Títulos gerados (contas a receber)"],
        ]],
        ["NF-e", [
            ["xml", "fa-file-code", "Baixar o XML da NF-e"],
            ...(situacaoDa(f) === "C" ? [["xml-cancelamento", "fa-file-excel", "Baixar o XML do cancelamento"]] : []),
            ["email", "fa-envelope", "Enviar a NF-e por e-mail"],
            ...(entrada ? [] : [["whatsapp", "fab fa-whatsapp", "Enviar o XML pelo WhatsApp (MaestriaTech Chat)"]]),
        ]],
        // Impressos gerados pelo Maestria ERP (./documentos.js); o DANFE continua no SAX desktop
        ["Impressos", [
            ["imprimir", "fa-print", "Imprimir faturamento"],
            ["declaracao", "fa-file-signature", "Declaração de isenção de CSLL e PIS/Pasep"],
            ["remessa", "fa-dolly", "Formulário de remessa"],
            ["envio", "fa-box", "Declaração de conteúdo (envio)"],
            ["email-faturamento", "fa-paper-plane", "Enviar faturamento por e-mail"],
        ]],
        ["Tributos", [["tributos", "fa-percent", "Tributos do faturamento"], ["tributos-espelho", "fa-clone", "Tributos do faturamento espelho"]]],
        ["Alterar", [
            ["dados", "fa-edit", "Alterar outros dados"],
            ["vendedores", "fa-user-tie", "Vendedores / compradores"],
            ["rastreio", "fa-shipping-fast", "Código de rastreamento"],
            ["avaliacao", "fa-star-half-alt", "Avaliação da nota"],
            ...(situacaoDa(f) === "N" ? [["chave", "fa-key", "Chave da NF-e"]] : []),
        ]],
        // Etiquetas (Parâmetros > Configurações de etiquetas): DANFE simplificado, Correios...
        ["Etiquetas", [["etiquetas", "fa-tags", "Imprimir etiquetas"]]],
    ];
    // Cancelar o faturamento de saída (033.03), pelo mesmo serviço do Cancelar da ordem de faturamento
    if (!entrada) grupos.push(["Cancelar", [["cancelar", "fa-ban", "Cancelar o faturamento", { indisponivel: f.cancelada === "S" ? "O faturamento já está cancelado." : "" }]]]);
    return montarItens(grupos, { atributo: "acao-faturamento", codigo: f.codigo });
}

/** Resumo da nota (o mesmo da prévia), guardado para as próximas ações. */
async function resumo(codigo) {
    const atual = notas.get(String(codigo));
    if (atual && atual.titulos && atual.pedidos) return atual;
    const r = await api_requisicao("GET", `/faturamentos/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível abrir o faturamento");
        return null;
    }
    lembrar(r.dados);
    return notas.get(String(codigo));
}

const titulo = (f) => `NF ${escapar(f.numero)} · ${escapar((f.participante && f.participante.nome) || "")}`;
const urlPedido = (p) => (p.tipo === "C" ? `${base()}/purchase/purchase_orders/view/${p.pedido}` : `${base()}/sales/details_view/${p.pedido}`);

async function pedidoDeOrigem(codigo, escolhido) {
    if (escolhido) return (location.href = urlPedido(escolhido));
    const f = await resumo(codigo);
    if (!f) return;
    if (!f.pedidos.length) return toastr["info"]("Esta nota não tem pedido de origem vinculado.");
    if (f.pedidos.length === 1) return (location.href = urlPedido(f.pedidos[0]));
    const $m = janela("Pedidos de origem", `${titulo(f)} · ${f.pedidos.length} pedidos`, "modal-lg");
    $m.find(".modal-body").html(tabela([["Pedido"], ["Data"], ["Situação"], ["Valor", 1]], f.pedidos.map((p) => `<tr>
        <td><a href="${urlPedido(p)}"><span class="grid-titulo">${escapar(p.descricao)} ${p.pedido}</span></a>${p.id_interna ? `<div class="grid-subtitulo">${escapar(p.id_interna)}</div>` : ""}</td>
        <td class="text-nowrap">${dataBr(p.data)}</td><td>${escapar(p.situacao || (p.existe ? "" : "não encontrado"))}</td>
        <td class="text-right grid-numero">${p.valor === null ? "" : moeda(p.valor)}</td></tr>`), ""));
}

const SELO = { pago: ["success", "Pago"], parcial: ["info", "Pago em parte"], vencido: ["danger", "Vencido"], aberto: ["warning", "Em aberto"] };

/** Saída: títulos de contas a receber numa janela (o Maestria ERP ainda não tem a tela de Contas a receber). */
async function titulosGerados(codigo) {
    const f = await resumo(codigo);
    if (!f) return;
    const t = f.titulos;
    const $m = janela("Títulos gerados", `${titulo(f)} · ${t.tipo === "R" ? "contas a receber" : "contas a pagar"}`, "modal-lg");
    $m.find(".modal-body").html(`<div class="tela-resumo mb-2">Total ${moeda(t.total)} · em aberto ${moeda(t.em_aberto)} · ${t.lista.length} parcela${t.lista.length === 1 ? "" : "s"}</div>`
        + tabela([["Parcela"], ["Documento"], ["Vencimento"], ["Valor", 1], ["Pago", 1], ["Situação"]], t.lista.map((x) => {
            const [cor, texto] = SELO[x.situacao];
            return `<tr><td>${escapar(x.parcela)}</td><td class="grid-numero">${escapar(x.documento)}</td><td class="text-nowrap">${dataBr(x.vencimento)}</td>
                <td class="text-right grid-numero">${moeda(x.valor)}</td><td class="text-right grid-numero">${x.valor_pago ? moeda(x.valor_pago) : ""}${x.data_pagamento ? `<div class="grid-subtitulo">${dataBr(x.data_pagamento)}</div>` : ""}</td>
                <td><span class="badge badge-${cor}">${texto}</span></td></tr>`;
        }), "A nota não gerou títulos."));
}

/** Entrada: abre Contas a pagar já filtrada pelos títulos da nota (pagos e a pagar). */
async function contasPagar(codigo) {
    const f = await resumo(codigo);
    if (!f) return;
    const lista = f.titulos.lista;
    if (!lista.length) return toastr["info"]("Esta nota não gerou títulos em contas a pagar.");
    const condicao = { op: "OU", itens: lista.map((t) => ({ campo: "codigo", operador: "igual", valor: String(t.codigo) })) };
    abrirTelaFiltrada({ chave: "pagamentos", rota: "financial/payments", condicao, filtros: { texto: "", situacao: "todos", aprovado: "", filial: "", data_inicial: "", data_final: "" } });
}

// Headers da API para download (sem o Content-Type)
function headersDownload() {
    const h = { ...window.headers };
    delete h["Content-Type"];
    delete h["Access-Control-Allow-Origin"];
    delete h["Access-Control-Allow-Headers"];
    return h;
}

async function baixarXml(codigo, cancelamento) {
    try {
        const resposta = await fetch(`${window.api_url}/faturamentos/${encodeURIComponent(codigo)}/xml${cancelamento ? "?tipo=cancelamento" : ""}`, { headers: headersDownload() });
        if (!resposta.ok) {
            const dados = await resposta.json().catch(() => null);
            const mensagem = (dados && dados.message) || "";
            return avisarErroApi({ ok: false, status: resposta.status, dados, mensagem }, "Não foi possível baixar o XML");
        }
        const nome = ((resposta.headers.get("Content-Disposition") || "").match(/filename="([^"]+)"/) || [])[1] || `nfe-${codigo}.xml`;
        const url = URL.createObjectURL(await resposta.blob());
        const link = document.createElement("a");
        link.href = url;
        link.download = nome;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
        toastr["error"]("Não foi possível baixar o XML agora. Tente novamente.");
    }
}

/** Envio do XML da NF-e autorizada por e-mail (destinatário sugerido: e-mail fiscal do cliente ou e-mail do fornecedor). */
async function enviarEmail(codigo) {
    const f = await resumo(codigo);
    if (!f) return;
    if (!f.email.pode) {
        return Swal.fire({ icon: "info", title: "Envio por e-mail indisponível", text: f.email.motivo, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    }
    const $m = janela("Enviar a NF-e por e-mail", titulo(f), "");
    $m.find(".modal-body").html(`
        <div class="form-group">
            <label for="email_para" class="obrigatorio">Para</label>
            <input type="text" id="email_para" class="form-control" autocomplete="off" value="${escapar(f.email.destinatario)}" placeholder="email@empresa.com.br">
            <div class="ajuda">${f.email.destinatario ? `Sugerido: ${f.participante.tipo === "C" ? "e-mail fiscal" : "e-mail"} do cadastro. ` : `O ${f.participante.tipo === "C" ? "cliente não tem e-mail fiscal" : "fornecedor não tem e-mail"} no cadastro. `}Separe vários e-mails com ponto e vírgula.</div>
        </div>
        <div class="form-group mb-0">
            <label for="email_mensagem">Mensagem (opcional)</label>
            <textarea id="email_mensagem" class="form-control" rows="3" maxlength="2000"></textarea>
            <div class="ajuda">Vai junto com o XML da NF-e em anexo, enviado pelo e-mail da empresa da nota. O DANFE em PDF continua sendo enviado pelo SAX desktop.</div>
        </div>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="btn_enviar_email"><i class="fas fa-paper-plane mr-1"></i>Enviar</button>');
    $m.on("shown.bs.modal", () => $m.find("#email_para").trigger("focus"));
    $m.on("click", "#btn_enviar_email", async function () {
        const para = String($m.find("#email_para").val() || "").trim();
        if (!para) {
            toastr["warning"]("Informe o e-mail do destinatário.");
            return $m.find("#email_para").trigger("focus");
        }
        $(this).prop("disabled", true);
        const r = await api_requisicao("POST", `/faturamentos/${encodeURIComponent(codigo)}/email`, { para, mensagem: $m.find("#email_mensagem").val() || "" });
        $(this).prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível enviar o e-mail");
        f.nfe.envio_email = r.dados && r.dados.data_envio;
        $m.modal("hide");
        toastr["success"](r.mensagem || "E-mail enviado.", "Sucesso");
    });
}

/** XML da NF-e autorizada para o celular do cliente pelo MaestriaTech Chat (fila de envios). */
async function enviarWhatsapp(codigo) {
    const { value, isConfirmed } = await Swal.fire({
        title: "Enviar o XML pelo WhatsApp", input: "textarea", inputLabel: "Mensagem (opcional)", inputAttributes: { maxlength: 2000 },
        html: '<p class="small text-muted mb-0">Vai para o celular do cliente pelo MaestriaTech Chat da empresa da nota. O DANFE em PDF continua sendo enviado pelo SAX desktop.</p>',
        showCancelButton: true, confirmButtonText: '<i class="fab fa-whatsapp mr-1"></i> Enviar', cancelButtonText: "Cancelar",
    });
    if (!isConfirmed) return;
    const r = await api_requisicao("POST", `/faturamentos/${encodeURIComponent(codigo)}/whatsapp`, { mensagem: value || "" });
    if (!r.ok) return avisarErroApi(r, "Não foi possível enviar pelo WhatsApp");
    toastr["success"](r.mensagem || r.dados.message || "Na fila de envio do MaestriaTech Chat.");
}

const tituloDe = (codigo) => {
    const f = notas.get(String(codigo)) || {};
    return `NF ${escapar(f.numero || f.numero_nf || codigo)}`;
};
const avisarMudanca = (codigo) => document.dispatchEvent(new CustomEvent("faturamento-alterado", { detail: { codigo } }));

export function ligarAcoesFaturamento() {
    $(document).on("click", "[data-acao-faturamento]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-faturamento");
        const codigo = $(this).data("codigo");
        switch (acao) {
            case "pedido": pedidoDeOrigem(codigo, $(this).data("pedido") ? { pedido: $(this).data("pedido"), tipo: $(this).data("tipo") } : null); break;
            case "titulos": titulosGerados(codigo); break;
            case "pagar": contasPagar(codigo); break;
            case "xml": baixarXml(codigo, false); break;
            case "xml-cancelamento": baixarXml(codigo, true); break;
            case "email": enviarEmail(codigo); break;
            case "whatsapp": enviarWhatsapp(codigo); break;
            case "etiquetas": abrirGeracaoEtiquetas({ origem: "FATURAMENTO", ids: [codigo] }); break;
            case "imprimir": imprimirFaturamento(codigo); break;
            case "declaracao": imprimirDeclaracao(codigo); break;
            case "remessa": imprimirRemessa(codigo); break;
            case "envio": imprimirDeclaracaoEnvio(codigo); break;
            case "email-faturamento": enviarFaturamentoEmail(codigo); break;
            case "tributos": abrirTributos(codigo, false); break;
            case "tributos-espelho": abrirTributos(codigo, true); break;
            case "dados": abrirDados(codigo, tituloDe(codigo), () => avisarMudanca(codigo)); break;
            case "vendedores": abrirVendedores(codigo, tituloDe(codigo), () => avisarMudanca(codigo)); break;
            case "rastreio": abrirRastreamento(codigo, tituloDe(codigo), () => avisarMudanca(codigo)); break;
            case "avaliacao": abrirAvaliacao(codigo, tituloDe(codigo)); break;
            case "cancelar": cancelarFaturamento(codigo, () => avisarMudanca(codigo)); break;
            case "chave": abrirChave(codigo, tituloDe(codigo), (notas.get(String(codigo)) || {}).chave_nfe || "", () => avisarMudanca(codigo)); break;
            default: break;
        }
    });
}
