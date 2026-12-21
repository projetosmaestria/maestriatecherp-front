import { datafreteAtiva, cotarFrete, escolherOpcaoFrete, moedaDatafrete } from "../../../helpers/datafrete.js";
import { lerItens } from "../../../pages/sales_modules/impostos.js";
import { abrirCotacaoVolumes } from "./cotacao_volumes.js";

/*
 * "Cotar frete" do formulário de Vendas (sales/budget), como a cotação Datafrete do pedido no desktop:
 *   - o botão aparece ao lado da transportadora só com a integração ativa (Parâmetros > Integrações > Datafrete);
 *   - cota com a empresa, o cliente (CEP de destino) e os produtos da tela;
 *   - a opção escolhida preenche a transportadora, a previsão de entrega e, se o parâmetro do sistema
 *     "Valor do frete cotado vai para o frete do pedido" estiver ligado, o valor do frete;
 *   - o número da cotação e o valor cotado vão na gravação (cotacao_datafrete_id e valor_frete_api, em sales_new.js).
 * No pedido aprovado (só dados gerais) o valor do frete não muda: só transportadora, previsão e a cotação.
 * "Cotação por volumes" (registro já gravado): a cotação pelos volumes (cotacao_volumes.js) é gravada na hora pela API,
 * com transportadora, previsão e cotação no pedido; o formulário recebe esses dados e a versão nova do registro, e o valor
 * do frete (com o parâmetro ligado) fica para o usuário salvar, porque muda as parcelas.
 */

const soDadosGerais = () => $("#modo_edicao").val() === "dados_gerais";
let valorNoFrete = true;

function mostrarInfo() {
    const id = String($("#cotacao_datafrete_id").val() || "").trim();
    const valor = Number(String($("#valor_frete_api").val() || "0").replace(",", ".")) || 0;
    $("#cotacao_datafrete_info").text(id ? `Cotação Datafrete nº ${id} · frete cotado ${moedaDatafrete(valor)}` : "");
    $("#btnRemoverCotacao").toggleClass("d-none", !id);
}

function marcarAlterado() {
    // aviso de alterações não salvas de formulario_venda.js (ele só conta eventos do usuário)
    window.formularioVendaAlterado = true;
}

function corpoDaCotacao() {
    const itens = lerItens("produtos").map((p) => ({
        produto_id: Number(p.codigo),
        quantidade: p.quantidade,
        valor: p.quantidade > 0 ? Math.round(((p.bruto - p.desconto) / p.quantidade) * 100) / 100 : p.unitario,
    }));
    return {
        empresa: Number($("#filial_id").val()) || 0,
        cliente: Number($("#cliente_id").val()) || 0,
        itens,
    };
}

async function cotar() {
    const corpo = corpoDaCotacao();
    const faltam = [];
    if (!corpo.empresa) faltam.push("Empresa");
    if (!corpo.cliente) faltam.push("Cliente");
    if (!corpo.itens.length) faltam.push("Ao menos um produto");
    if (faltam.length) {
        await Swal.fire({
            icon: "warning",
            title: "Preencha antes de cotar o frete",
            html: `<ul class="text-left">${faltam.map((f) => `<li>${f}</li>`).join("")}</ul>`,
            confirmButtonColor: "#1e1d3f",
        });
        return;
    }
    const cotacao = await cotarFrete(corpo);
    if (!cotacao) return;
    const opcao = await escolherOpcaoFrete(cotacao);
    if (!opcao) return;

    $("#transportadora_id").val(opcao.transportadora.codigo);
    $("#transportadora").text(`${opcao.transportadora.codigo} - ${opcao.transportadora.nome}`);
    $("#transportadora_p").text("");
    if (opcao.previsao) $("#previsao_entrega").val(opcao.previsao).trigger("change");
    $("#cotacao_datafrete_id").val(cotacao.id_cotacao);
    $("#valor_frete_api").val(opcao.valor);
    if (valorNoFrete && !soDadosGerais() && !$("#valor_frete").prop("disabled")) {
        $("#valor_frete").val(Number(opcao.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })).trigger("change");
    }
    mostrarInfo();
    marcarAlterado();
    if (typeof toastr !== "undefined") toastr.success(`Frete de ${opcao.transportadora.nome} escolhido. Salve para gravar.`);
}

function cotarPorVolumes() {
    const codigo = String($("#codigo").val() || "").trim();
    if (!codigo) return;
    abrirCotacaoVolumes(codigo, {
        versao: String($("#versao").val() || ""),
        aoGravar: (r) => {
            const p = r.pedido || {};
            if (r.versao) $("#versao").val(r.versao);
            if (p.transportadora) {
                $("#transportadora_id").val(p.transportadora.codigo);
                $("#transportadora").text(`${p.transportadora.codigo} - ${p.transportadora.nome}`);
                $("#transportadora_p").text("");
            }
            if (p.previsao_entrega) $("#previsao_entrega").val(p.previsao_entrega).trigger("change");
            $("#cotacao_datafrete_id").val(p.cotacao_datafrete_id || "");
            $("#valor_frete_api").val(p.valor_frete_api || "");
            mostrarInfo();
            const valor = r.cotacao && r.cotacao.valor;
            if (valor > 0 && valorNoFrete && !soDadosGerais() && !$("#valor_frete").prop("disabled")) {
                const texto = Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                if ($("#valor_frete").val() !== texto) {
                    $("#valor_frete").val(texto).trigger("change");
                    marcarAlterado();
                    if (typeof toastr !== "undefined") toastr.info("O valor do frete foi preenchido com o valor cotado. Salve o pedido para gravar o frete e recalcular as parcelas.");
                }
            }
        },
    });
}

async function iniciar() {
    if (!document.getElementById("btnCotarFrete")) return;
    mostrarInfo();
    const s = await datafreteAtiva();
    if (!s || !s.ativa) return;
    valorNoFrete = s.valor_no_frete !== false;
    $("#grupo_cotar_frete").removeClass("d-none").addClass("d-flex");
    $("#btnCotarFrete").on("click", cotar);
    $("#btnCotacaoVolumes").on("click", cotarPorVolumes);
    $("#btnRemoverCotacao").on("click", () => {
        $("#cotacao_datafrete_id").val("");
        $("#valor_frete_api").val("");
        mostrarInfo();
        marcarAlterado();
    });
}

$(iniciar);
