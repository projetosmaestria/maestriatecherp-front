import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, itensMenu as montarItens, janela, tabela, abrirTelaFiltrada } from "../../../helpers/acoes_registro.js";
import { abrirGeracaoEtiquetas } from "../../../helpers/etiquetas.js";
import { abrirVendedores, abrirDados, abrirRastreamento, abrirAvaliacao, abrirChave, cancelarFaturamento } from "./alteracoes.js";
import { documentoDa, baixarXml, recuperarXml, enviarEmail, abrirEspelho } from "./nota_fiscal.js";
import { abrirSituacaoSefaz } from "./situacao_sefaz.js";
import { abrirDce } from "./dce.js";
import { abrirGnre } from "./gnre.js";
import { abrirCorreios, correiosNaEmpresa } from "./correios.js";
import { abrirPrecode, precodeNaEmpresa } from "./precode.js";
import { abrirTributos, imprimirFaturamento, imprimirDeclaracao, imprimirRemessa, imprimirDeclaracaoEnvio, enviarFaturamentoEmail } from "./documentos.js";

/*
 * Menu "Mais ações" do faturamento (linha da listagem e rodapé da prévia), com as ações do menu de contexto da
 * consulta de faturamentos do SAX desktop que fazem sentido na web: pedido de origem, títulos gerados, XML da nota
 * e envio por e-mail (./nota_fiscal.js, conforme o documento: NF-e, NFC-e ou NFS-e). Sem a permissão o item aparece e o
 * clique mostra o aviso (data-aviso-<ação> da .tela); a API confere de novo (as rotas do XML e do e-mail exigem 033.20).
 * O DANFE é impresso no card "Documento fiscal" da visualização, quando a empresa emite pelo SysNF; senão, no SAX desktop.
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
const indisponivelTerceiros = (f, nome) => (f.serie && f.serie.propria === false ? `Esta ${nome} é de série de terceiros: o XML e o e-mail ficam com quem a emitiu.` : "");

export function itensMenu(f) {
    lembrar(f);
    const entrada = tipoDa(f) === "E";
    const doc = documentoDa(f);
    const fora = { indisponivel: indisponivelTerceiros(f, doc.nome) };
    const grupos = [
        ["Origem e financeiro", [
            ["pedido", "fa-shopping-cart", "Pedido de origem"],
            entrada ? ["pagar", "fa-file-invoice-dollar", "Títulos em Contas a pagar"] : ["titulos", "fa-file-invoice-dollar", "Títulos gerados (contas a receber)"],
        ]],
        [doc.nome, [
            ["xml", "fa-file-code", `Baixar o XML da ${doc.nome}`, fora],
            ...(doc.situacao === "C" ? [["xml-cancelamento", "fa-file-excel", "Baixar o XML do cancelamento"]] : []),
            ["recuperar-xml", "fa-file-import", "Recuperar XML", { ...fora, permissao: "xml" }],
            ...(doc.tipo === "nfe" ? [
                ["espelho-pdf", "fa-search", "Imprimir espelho da NF-e", { ...fora, permissao: "xml" }],
                ["espelho-xml", "fa-file-alt", "Gerar espelho em XML", { ...fora, permissao: "xml" }],
            ] : []),
            ["email", "fa-envelope", `Enviar a ${doc.nome} por e-mail`, fora],
            ...(entrada || doc.tipo === "nfse" ? [] : [["whatsapp", "fab fa-whatsapp", "Enviar o XML pelo WhatsApp (MaestriaTech Chat)"]]),
            ...(doc.tipo === "nfse" ? [] : [["sefaz", "fa-satellite-dish", "Situação da SEFAZ", { permissao: "xml" }]]),
        ]],
        // Impressos gerados pelo Maestria ERP (./documentos.js); o DANFE continua no SAX desktop
        ["Impressos", [
            ["imprimir", "fa-print", "Imprimir faturamento"],
            ["declaracao", "fa-file-signature", "Declaração de isenção de CSLL e PIS/Pasep"],
            ["remessa", "fa-dolly", "Formulário de remessa"],
            ["envio", "fa-box", "Declaração de conteúdo (envio)"],
            // DC-e transmitida à SEFAZ (./dce.js): só na saída
            ...(!entrada ? [["dce", "fa-file-contract", "Declaração de conteúdo eletrônica (DC-e)", { permissao: "xml" }]] : []),
            ["email-faturamento", "fa-paper-plane", "Enviar faturamento por e-mail"],
        ]],
        ["Tributos", [["tributos", "fa-percent", "Tributos do faturamento"], ["alterar-tributos", "fa-edit", "Alterar tributos", { permissao: "tributos" }], ["tributos-espelho", "fa-clone", "Tributos do faturamento espelho"], ["alterar-tributos-espelho", "fa-edit", "Alterar tributos do espelho", { permissao: "tributos-espelho" }]]],
        // Guia GNRE (./gnre.js): só na saída, como no desktop
        ...(entrada ? [] : [["Guia GNRE", [["gnre-gerar", "fa-file-invoice", "Gerar guia GNRE", { indisponivel: f.cancelada === "S" ? "O faturamento está cancelado." : "" }], ["gnre-alterar", "fa-pen-square", "Alterar dados da GNRE"],
            ["gnre-transmitir", "fa-paper-plane", "Transmitir GNRE"], ["gnre-consultar", "fa-sync-alt", "Consultar situação da GNRE"], ["gnre-imprimir", "fa-print", "Imprimir GNRE"]]]]),
        ["Alterar", [
            ["dados", "fa-edit", "Alterar outros dados"],
            ["vendedores", "fa-user-tie", "Vendedores / compradores"],
            ["rastreio", "fa-shipping-fast", "Código de rastreamento"],
            ["avaliacao", "fa-star-half-alt", "Avaliação da nota"],
            ...(situacaoDa(f) === "N" ? [["chave", "fa-key", "Chave da NF-e"]] : []),
        ]],
        // Etiquetas (Parâmetros > Configurações de etiquetas): DANFE simplificado, Correios...
        ["Etiquetas", [["etiquetas", "fa-tags", "Imprimir etiquetas"],
            // Pré-postagem dos Correios (./correios.js): saída, com a integração ligada na empresa da nota
            ...(!entrada && correiosNaEmpresa(f.filial) ? [["correios", "fa-mail-bulk", "Etiqueta dos Correios"]] : []),
            ...(!entrada && precodeNaEmpresa(f.filial) ? [["precode", "fa-shipping-fast", "Etiqueta da Precode"]] : [])]],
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
            case "recuperar-xml": recuperarXml(codigo); break;
            case "espelho-pdf": abrirEspelho(codigo, "pdf"); break;
            case "espelho-xml": abrirEspelho(codigo, "xml"); break;
            case "email": enviarEmail(codigo); break;
            case "sefaz": abrirSituacaoSefaz((notas.get(String(codigo)) || {}).filial); break;
            case "whatsapp": enviarWhatsapp(codigo); break;
            case "etiquetas": abrirGeracaoEtiquetas({ origem: "FATURAMENTO", ids: [codigo] }); break;
            case "precode": abrirPrecode([codigo]); break;
            case "correios": abrirCorreios(codigo, tituloDe(codigo), () => avisarMudanca(codigo)); break;
            case "imprimir": imprimirFaturamento(codigo); break;
            case "declaracao": imprimirDeclaracao(codigo); break;
            case "remessa": imprimirRemessa(codigo); break;
            case "envio": imprimirDeclaracaoEnvio(codigo); break;
            case "dce": abrirDce(codigo, tituloDe(codigo), () => avisarMudanca(codigo)); break;
            case "email-faturamento": enviarFaturamentoEmail(codigo); break;
            case "tributos": abrirTributos(codigo, false); break;
            case "alterar-tributos": window.location.href = `${window.base_url}/financial/billings/taxes/${encodeURIComponent(codigo)}`; break;
            case "alterar-tributos-espelho": window.location.href = `${window.base_url}/financial/billings/mirror_taxes/${encodeURIComponent(codigo)}`; break;
            case "tributos-espelho": abrirTributos(codigo, true); break;
            // A mesma janela: cada guia da nota tem os próprios botões
            case "gnre-gerar":
            case "gnre-transmitir":
            case "gnre-consultar":
            case "gnre-imprimir":
            case "gnre-alterar": abrirGnre(codigo, tituloDe(codigo), () => avisarMudanca(codigo)); break;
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
