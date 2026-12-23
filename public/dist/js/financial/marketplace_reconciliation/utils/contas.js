import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { api_get } from "../../../helpers/api/get.js";
import { janela } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { campo, ligarBuscas, textoCodigo, usarNomes } from "./acoes.js";
import { escapar, dataBr, avisarErro, plataforma, PLATAFORMAS } from "./comum.js";

/*
 * Conciliação marketplace: contas do Mercado Livre cadastradas à mão, lojas da Shopee conectadas pela Shopee Open
 * Platform (chamado 52493), contas do Pagar.me e do Mercado Pago ligadas pela chave da API e os parâmetros por tipo (plano, centro de custo, fornecedor e tipo de pagamento de cada
 * tarifa e dos lançamentos avulsos).
 * API: GET /conciliacao_marketplace/contas (?desconectadas=1), POST/PUT /contas[/:id], DELETE /contas/:id (inativa ou
 * desconecta), POST /contas/conectar { empresa, plataforma: SHOPEE, apelido, retorno } (devolve a URL de autorização),
 * GET /contas/credencial_desktop?empresa&plataforma ({ existe }), POST /contas/conectar_chave { plataforma, empresa,
 * apelido, token | usar_desktop, recebedor } (a chave é gravada criptografada e nunca volta), GET/PUT /contas/:id/parametros. Gravar exige 465.04 (Conectar conta).
 */

const TIPOS = [
    ["comissao", "Tarifa de venda (Mercado Livre / Mercado Pago)", "Título a pagar já pago, de cada venda baixada"],
    ["frete", "Custo de envio", "Frete cobrado do vendedor em cada venda"],
    ["parcelamento", "Parcelamento sem juros", "Tarifa por oferecer parcelamento sem juros"],
    ["impostos", "Impostos retidos", "Quando o relatório trouxer impostos"],
    ["cupom", "Custo de oferecer desconto", "Quando o título do pedido está pelo preço cheio: a parte do vendedor no desconto vira título a pagar já pago (sem plano, a venda fica em Diferença)"],
    ["venda", "Venda do Full sem título", "Plano e tipo de recebimento do título gerado ao baixar"],
    ["cobranca", "Cobrança do Mercado Livre (MELIPAYMENTS)", "Lançamento avulso de débito"],
    ["credito_avulso", "Crédito sem referência", "Lançamento avulso de crédito"],
    ["devolucao", "Devoluções", "Lançamento avulso do valor de devoluções"],
    ["outro", "Outros movimentos", "Demais lançamentos avulsos"],
];

// Shopee: as mesmas chaves da API (services/marketplace/mercado_livre/conciliacao.js, TIPOS_PARAMETRO_SHOPEE)
const TIPOS_SHOPEE = [
    ["comissao", "Comissão da Shopee", "Título a pagar já pago, de cada venda baixada (comissão líquida)"],
    ["taxa_servico", "Taxa de serviço da Shopee", "Título a pagar já pago, de cada venda baixada (taxa líquida)"],
    ["taxa_transacao", "Taxa de transação da Shopee", "Quando a Shopee cobrar a taxa de transação"],
    ["afiliados", "Comissão de afiliados (Shopee)", "Quando a venda veio pelo programa de afiliados"],
    ["frete", "Frete cobrado do vendedor (Shopee)", "Frete e frete de devolução pagos pelo vendedor"],
    ["impostos", "Impostos retidos pela Shopee", "Quando o repasse trouxer imposto retido"],
    ["cupom", "Desconto Pix (abatido nas taxas da Shopee)", "Quando o título do pedido está pelo Valor Total: o desconto Pix vira título a pagar já pago (sem plano, a venda fica em Diferença)"],
    ["venda", "Venda (repasse do pedido)", "Plano do crédito da venda na conciliação da devolução"],
    ["ajuste", "Ajuste da Shopee na carteira", "Lançamento avulso dos ajustes da carteira"],
    ["devolucao", "Devoluções", "Lançamento avulso do valor de devoluções"],
    ["outro", "Outros movimentos", "Demais lançamentos avulsos"],
];
// Pagar.me: só a tarifa e a antecipação (TIPOS_PARAMETRO_PAGARME da API)
const TIPOS_PAGARME = [
    ["comissao", "Tarifa do Pagar.me", "Título a pagar já pago, de cada recebimento baixado"],
    ["parcelamento", "Taxa de antecipação do Pagar.me", "Quando o recebimento foi antecipado"],
    ["venda", "Venda (recebimento)", "Plano do crédito da venda na conciliação da devolução"],
    ["devolucao", "Estornos e chargebacks", "Lançamento avulso do valor devolvido ao comprador"],
    ["outro", "Outros movimentos", "Demais lançamentos avulsos"],
];
// Mercado Pago: o mesmo relatório do Mercado Livre, sem o Full
const ROTULOS_MERCADO_PAGO = {
    comissao: ["Tarifa do Mercado Pago", "Título a pagar já pago, de cada venda baixada"],
    venda: ["Venda (recebimento)", "Plano do crédito da venda na conciliação da devolução"],
    cobranca: ["Cobrança do Mercado Pago", "Lançamento avulso de débito"],
};
const TIPOS_MERCADO_PAGO = TIPOS.map(([tipo, rotulo, dica]) => [tipo, ...(ROTULOS_MERCADO_PAGO[tipo] || [rotulo, dica])]);
const tiposDa = (conta) => ({ SHOPEE: TIPOS_SHOPEE, "PAGAR.ME": TIPOS_PAGARME, MERCADO_PAGO: TIPOS_MERCADO_PAGO }[conta && conta.plataforma] || TIPOS);
// Onde a empresa pega a chave de cada serviço
const CHAVES = {
    "PAGAR.ME": { rotulo: "Chave secreta", dica: "No painel do Pagar.me, em Configurações &gt; Chaves. Começa com <code>sk_</code>.", exemplo: "sk_..." },
    MERCADO_PAGO: { rotulo: "Access token", dica: "No Mercado Pago, em Seu negócio &gt; Configurações &gt; Credenciais de produção. Começa com <code>APP_USR-</code>.", exemplo: "APP_USR-..." },
};
const ehShopee = (c) => !!c && c.plataforma === "SHOPEE";
/** Conta com acesso próprio (Shopee, Pagar.me e Mercado Pago pela chave): "Desconectar" apaga o acesso. */
const conectada = (c) => ehShopee(c) || (!!plataforma(c).chave && c.manual !== "S");

let empresas = null;
async function carregarEmpresas() {
    if (empresas) return empresas;
    const r = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    empresas = (r && Array.isArray(r.data) ? r.data : []).sort((a, b) => Number(a.codigo) - Number(b.codigo));
    return empresas;
}

export async function abrirContas(ctx, contaInicial = null) {
    const avisoConectar = avisoPermissao("conectar");
    if (avisoConectar && !ctx.estado.contas.length) {
        return Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoConectar, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    }
    const $m = janela("Contas do marketplace", "Mercado Livre: movimentos do relatório importado. Shopee, Pagar.me e Mercado Pago: conta conectada, com os recebimentos buscados pela API.", "modal-xl");
    const atributoBloqueio = avisoConectar ? `data-sem-permissao="${escapar(avisoConectar)}"` : "";

    async function lista() {
        const r = await api_requisicao("GET", "/conciliacao_marketplace/contas?desconectadas=1");
        if (!r.ok) return $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar.")}</div>`);
        const contas = r.dados.data;
        const itemConectar = (id, icone, texto, disponivel, nome, atributos = "") => `<button type="button" class="dropdown-item ${disponivel ? "" : "disabled"}" id="${id}" ${atributos} ${atributoBloqueio}
            ${disponivel ? "" : `disabled title="A conexão com ${nome} ainda não está liberada no servidor da API. Avise o suporte da Xkey."`}><i class="fas ${icone} mr-2"></i>${texto}${disponivel ? "" : ' <small class="text-muted">(não liberada)</small>'}</button>`;
        const textoPlataforma = (c) => {
            const p = plataforma(c);
            const buscada = c.ultima_sincronizacao ? ` · buscada em ${dataBr(c.ultima_sincronizacao)}` : "";
            if (ehShopee(c)) return `Loja da Shopee${c.nome_externo ? ` · ${escapar(c.nome_externo)}` : ""}${buscada}`;
            if (c.manual === "S") return `${p.nome} · cadastrada à mão (arquivo)`;
            return p.chave ? `${p.nome}${c.nome_externo ? ` · ${escapar(c.nome_externo)}` : ""}${buscada}` : "Conectada pelo Mercado Livre";
        };
        const botaoReconectar = (c) => {
            if (ehShopee(c) && c.situacao !== "A") return ` <button type="button" class="btn btn-sm btn-outline-primary btn-reconectar-shopee" data-empresa="${c.empresa_id}" data-apelido="${escapar(c.apelido || "")}" ${atributoBloqueio}>Conectar de novo</button>`;
            if (!plataforma(c).chave) return "";
            return ` <button type="button" class="btn btn-sm btn-outline-primary btn-trocar-chave" data-id="${c.id}" ${atributoBloqueio}>${c.manual === "S" ? "Conectar" : c.situacao === "A" ? "Trocar credencial" : "Informar outra credencial"}</button>`;
        };
        $m.find(".modal-body").html(`
            <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap" style="gap:.5rem">
                <span class="small text-muted">${contas.length} conta(s)</span>
                <span class="d-flex flex-wrap" style="gap:.5rem">
                    <span class="btn-group">
                        <button type="button" class="btn btn-outline-secondary btn-sm dropdown-toggle" id="btnConectar" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-plug mr-1"></i>Conectar conta</button>
                        <span class="dropdown-menu dropdown-menu-right">
                            ${itemConectar("btnConectarShopee", "fa-shopping-bag", "Loja da Shopee", r.dados.conexao_shopee, "a Shopee")}
                            ${itemConectar("btnConectarPagarme", "fa-credit-card", "Pagar.me", r.dados.conexao_pagarme, "o Pagar.me", 'data-plataforma="PAGAR.ME"')}
                            ${itemConectar("btnConectarMercadoPago", "fa-wallet", "Mercado Pago", r.dados.conexao_mercado_pago, "o Mercado Pago", 'data-plataforma="MERCADO_PAGO"')}
                            <span class="dropdown-divider d-block"></span>
                            <button type="button" class="dropdown-item" id="btnNovaContaMp" ${atributoBloqueio}><i class="fas fa-file-upload mr-2"></i>Mercado Pago só com o arquivo</button>
                        </span>
                    </span>
                    <button type="button" class="btn btn-primary btn-sm" id="btnNovaConta" ${atributoBloqueio}><i class="fas fa-plus mr-1"></i>Nova conta do Mercado Livre</button>
                </span>
            </div>
            ${contas.length ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Conta</th><th>Número</th><th>Empresa</th><th>Situação</th><th></th></tr></thead><tbody>
            ${contas.map((c) => `<tr><td><div class="grid-titulo">${escapar(c.apelido || "—")}</div><div class="grid-subtitulo">${textoPlataforma(c)}</div>${c.ultimo_erro ? `<div class="grid-subtitulo text-danger">${escapar(c.ultimo_erro)}</div>` : ""}</td>
                <td class="grid-numero">${escapar(c.usuario_externo_id)}</td><td>${c.empresa_id}${(c.empresas_faturamento || []).length ? `<div class="grid-subtitulo">notas também de ${escapar(c.empresas_faturamento.join(", "))}</div>` : ""}</td>
                <td><span class="badge ${c.situacao === "D" ? "badge-secondary" : "badge-success"}">${escapar(c.situacao_texto)}</span></td>
                <td class="text-right text-nowrap"><button type="button" class="btn btn-sm btn-outline-secondary btn-editar-conta" data-id="${c.id}">${avisoConectar ? "Ver" : "Editar"}</button>
                ${c.situacao !== "D" ? ` <button type="button" class="btn btn-sm btn-outline-danger btn-inativar-conta" data-id="${c.id}" ${atributoBloqueio}>${conectada(c) ? "Desconectar" : "Inativar"}</button>` : ""}${botaoReconectar(c)}</td></tr>`).join("")}
            </tbody></table></div>` : '<p class="text-muted mb-0">Nenhuma conta cadastrada. Use "Conectar conta" (Shopee, Pagar.me ou Mercado Pago) ou "Nova conta do Mercado Livre".</p>'}`);
        $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>');
        $m.data("contas", contas);
        return null;
    }

    async function formulario(conta, novaPlataforma = "MERCADO_LIVRE") {
        const listaEmpresas = await carregarEmpresas();
        let params = {};
        let nomes = {};
        if (conta) {
            const r = await api_requisicao("GET", `/conciliacao_marketplace/contas/${conta.id}/parametros`);
            if (r.ok) { params = r.dados.data; nomes = r.dados.nomes || {}; }
        }
        usarNomes(nomes);
        const v = (x) => (x === null || x === undefined ? "" : x);
        const somenteLeitura = !!avisoConectar;
        const shopee = ehShopee(conta);
        const p0 = plataforma(conta || { plataforma: novaPlataforma });
        const fixa = !!conta && (shopee || conta.manual !== "S"); // o número da conta conectada vem do marketplace
        const carteira = p0.carteira;
        const rotuloNumero = shopee ? "Loja na Shopee (shop_id)" : conta && conta.plataforma === "PAGAR.ME" ? "Recebedor no Pagar.me" : "Número da conta";
        const linhaParam = ([tipo, rotulo, dica]) => {
            const p = params[tipo] || {};
            const cel = (qual, cod, tipoBusca) => `<td>${campo(`p_${tipo}_${qual}`, "", false, textoCodigo(qual, cod), cod || "", tipoBusca).replace('<label for', '<label class="sr-only" for')}</td>`;
            return `<tr><th><div>${rotulo}</div><div class="grid-subtitulo font-weight-normal">${dica}</div></th>
                ${cel("plano", p.plano, "plano")}${cel("centro", p.centro, "centro")}${cel("fornecedor", p.fornecedor_proprio, "fornecedor")}${cel("tipo_pagamento", p.tipo_pagamento_proprio, "tipo_pagamento")}</tr>`;
        };
        $m.find(".modal-body").html(`<form onsubmit="return false" id="form_conta_mkt">
            <div class="card"><div class="card-body">
            <div class="row">
                <div class="col-md-4"><div class="form-group"><label for="ct_empresa" class="obrigatorio">Empresa</label>
                    <select id="ct_empresa" class="form-control">${listaEmpresas.map((e) => `<option value="${e.codigo}" ${conta && String(conta.empresa_id) === String(e.codigo) ? "selected" : ""}>${escapar(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)}</option>`).join("")}</select></div></div>
                <div class="col-md-4"><div class="form-group"><label for="ct_numero" class="obrigatorio">${rotuloNumero}</label>
                    <input type="text" id="ct_numero" class="form-control" inputmode="${fixa ? "text" : "numeric"}" maxlength="${fixa ? 30 : 20}" value="${escapar(conta ? conta.usuario_externo_id : "")}" ${fixa ? "readonly" : ""}>
                    <p class="ajuda mb-0">${fixa ? `Vem da ${shopee ? "autorização da loja" : "conta conectada"}${conta.nome_externo ? `: ${escapar(conta.nome_externo)}` : ""}.` : "O mesmo do nome do arquivo: reserve-release-<strong>número</strong>-..."}</p></div></div>
                <div class="col-md-4"><div class="form-group"><label for="ct_apelido" class="obrigatorio">Nome da conta</label>
                    <input type="text" id="ct_apelido" class="form-control" maxlength="60" value="${escapar(conta ? conta.apelido : "")}" placeholder="Ex.: Loja oficial"></div></div>
                <div class="col-md-6">${campo("ct_conta", `Conta movimento do ${carteira}`, true, textoCodigo("conta", conta && conta.conta_movimento_id), v(conta && conta.conta_movimento_id), "conta")}
                    <p class="ajuda mt-n2">Onde entram as baixas (crédito) e saem as tarifas (débito): fica o líquido ${shopee ? "repassado pela Shopee" : p0.arquivo ? "do relatório" : `recebido ${p0.no}`}.</p></div>
                <div class="col-md-6">${campo("ct_saque", "Conta do banco que recebe os saques", false, textoCodigo("conta", conta && conta.conta_saque_id), v(conta && conta.conta_saque_id), "conta")}</div>
                <div class="col-md-5">${campo("ct_fornecedor", "Fornecedor das tarifas (padrão)", false, textoCodigo("fornecedor", conta && conta.fornecedor_id), v(conta && conta.fornecedor_id), "fornecedor")}</div>
                <div class="col-md-4">${campo("ct_tipo_pagamento", "Tipo de pagamento (padrão)", false, textoCodigo("tipo_pagamento", conta && conta.tipo_pagamento_id), v(conta && conta.tipo_pagamento_id), "tipo_pagamento")}</div>
                <div class="col-md-3"><div class="form-group"><label for="ct_tolerancia">Tolerância (R$)</label>
                    <input type="text" id="ct_tolerancia" class="form-control" inputmode="decimal" value="${escapar(conta && conta.tolerancia !== null && conta.tolerancia !== undefined ? String(conta.tolerancia).replace(".", ",") : "")}" placeholder="a da empresa">
                    <p class="ajuda mb-0">Diferença aceita sem perguntar (vira desconto ou acréscimo).</p></div></div>
                <div class="col-12"><fieldset class="form-group mb-0"><legend class="col-form-label pt-0">Empresas que faturam por esta conta</legend>
                    <div id="ct_empresas_faturamento" class="d-flex flex-wrap" style="gap:.25rem 1.25rem">${listaEmpresas.map((e) => `
                        <div class="custom-control custom-checkbox" data-empresa="${e.codigo}">
                            <input type="checkbox" class="custom-control-input ct-empresa-fat" id="ct_emp_fat_${e.codigo}" value="${e.codigo}" ${conta && (conta.empresas_faturamento || []).map(String).includes(String(e.codigo)) ? "checked" : ""}>
                            <label class="custom-control-label" for="ct_emp_fat_${e.codigo}">${escapar(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)}</label>
                        </div>`).join("")}</div>
                    <p class="ajuda mb-0">Marque as outras empresas (filiais) que emitem as notas das vendas desta conta. Os pedidos e títulos delas entram na conciliação e são baixados na conta movimento acima; as tarifas da venda ficam na empresa do pedido.</p>
                </fieldset></div>
            </div></div></div>
            ${conta ? `<div class="card"><div class="card-header"><strong>Parâmetros por tipo</strong> <span class="grid-subtitulo">fornecedor e tipo de pagamento vazios = os padrões da conta</span></div><div class="card-body p-0">
                <div class="table-responsive"><table class="table table-sm mkt-parametros mb-0"><thead><tr><th>Tipo</th><th>Plano financeiro</th><th>Centro de custo</th><th>Fornecedor</th><th>Tipo de pagamento</th></tr></thead>
                <tbody>${tiposDa(conta).map(linhaParam).join("")}</tbody></table></div></div></div>` : '<p class="ajuda">Depois de gravar a conta, defina o plano e o centro de custo de cada tarifa (parâmetros por tipo).</p>'}
            <div id="historico_conta"></div>
        </form>`);
        if (conta) {
            const modelo = document.getElementById("modelo_historico_conta");
            if (modelo) {
                $m.find("#historico_conta").html(modelo.innerHTML);
                iniciarHistorico({ tabela: "marketplace_conta", registroId: conta.id, secao: "#historico_conta #secao_historico" });
            }
        }
        // A empresa da conta não aparece entre as "outras" empresas que faturam por ela
        const ajustarEmpresasFaturamento = () => {
            const principal = String($m.find("#ct_empresa").val() || "");
            $m.find("#ct_empresas_faturamento [data-empresa]").each(function () {
                const propria = String($(this).data("empresa")) === principal;
                $(this).toggleClass("d-none", propria);
                if (propria) $(this).find("input").prop("checked", false);
            });
        };
        ajustarEmpresasFaturamento();
        $m.find("#ct_empresa").on("change", ajustarEmpresasFaturamento);
        if (somenteLeitura) $m.find("input, select").prop("disabled", true);
        $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" id="btnVoltarContas">Voltar</button>
            <button type="button" class="btn btn-primary" id="btnSalvarConta" ${atributoBloqueio}><i class="fas fa-save mr-1"></i>Salvar</button>`);
        $m.off("click", "#btnSalvarConta").on("click", "#btnSalvarConta", async () => {
            const corpo = {
                empresa: $m.find("#ct_empresa").val(), plataforma: conta ? conta.plataforma : novaPlataforma,
                numero: fixa ? $m.find("#ct_numero").val().trim() : $m.find("#ct_numero").val().replace(/\D/g, ""), apelido: $m.find("#ct_apelido").val().trim(),
                conta_movimento: $m.find("#ct_conta").val(), conta_saque: $m.find("#ct_saque").val(), fornecedor: $m.find("#ct_fornecedor").val(),
                tipo_pagamento: $m.find("#ct_tipo_pagamento").val(), tolerancia: $m.find("#ct_tolerancia").val().trim().replace(",", "."),
                empresas_faturamento: $m.find(".ct-empresa-fat").filter((_, el) => $(el).is(":checked")).map((_, el) => Number(el.value)).get(),
            };
            const faltam = [];
            if (!corpo.empresa) faltam.push("empresa");
            if (!corpo.numero) faltam.push("número da conta");
            if (!corpo.apelido) faltam.push("nome da conta");
            if (!corpo.conta_movimento) faltam.push(`conta movimento do ${carteira}`);
            if (faltam.length) {
                Swal.fire({ icon: "warning", title: "Preencha os campos", text: `Falta: ${faltam.join(", ")}.` });
                $m.find(`#ct_${{ empresa: "empresa", "número da conta": "numero", "nome da conta": "apelido" }[faltam[0]] || "conta_texto"}`).trigger("focus");
                return;
            }
            const r = await api_requisicao(conta ? "PUT" : "POST", `/conciliacao_marketplace/contas${conta ? `/${conta.id}` : ""}`, corpo);
            if (!r.ok) return avisarErro(r, "Não foi possível gravar a conta");
            const gravada = r.dados.data;
            if (conta) {
                const tipos = {};
                for (const [tipo] of tiposDa(conta)) {
                    tipos[tipo] = Object.fromEntries(["plano", "centro", "fornecedor", "tipo_pagamento"].map((q) => [q, $m.find(`#p_${tipo}_${q}`).val() || ""]));
                }
                const rp = await api_requisicao("PUT", `/conciliacao_marketplace/contas/${conta.id}/parametros`, { tipos });
                if (!rp.ok) return avisarErro(rp, "A conta foi gravada, mas os parâmetros não");
            }
            toastr.success(conta ? "Conta e parâmetros gravados." : "Conta cadastrada. Agora defina os parâmetros por tipo.");
            await ctx.recarregarContas();
            if (!conta) {
                $("#filtro_conta").val(gravada.id);
                return formulario(gravada);
            }
            ctx.recarregar();
            return lista();
        });
        return null;
    }

    /** Loja da Shopee: escolhe a empresa e o nome e abre a autorização na Shopee (volta para esta tela). */
    async function conectarShopee(empresaInicial = "", apelidoInicial = "") {
        if (avisoConectar) return Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoConectar, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
        const listaEmpresas = await carregarEmpresas();
        const r0 = await Swal.fire({
            title: "Conectar loja da Shopee",
            html: `<div class="text-left small mb-2">Você vai para a Shopee: entre com a conta da loja (o dono ou um usuário com acesso) e autorize o aplicativo da Xkey. Depois a Shopee volta para esta tela.</div>
                <div class="form-group text-left"><label for="sh_empresa" class="small mb-1">Empresa</label><select id="sh_empresa" class="form-control">${listaEmpresas.map((e) => `<option value="${e.codigo}" ${String(empresaInicial) === String(e.codigo) ? "selected" : ""}>${escapar(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)}</option>`).join("")}</select></div>
                <div class="form-group text-left mb-0"><label for="sh_apelido" class="small mb-1">Nome da loja no SAX</label><input type="text" id="sh_apelido" class="form-control" maxlength="60" value="${escapar(apelidoInicial)}" placeholder="Ex.: Loja Shopee"></div>`,
            showCancelButton: true, confirmButtonText: '<i class="fas fa-external-link-alt mr-1"></i>Ir para a Shopee', cancelButtonText: "Cancelar", confirmButtonColor: "#758da6",
            preConfirm: () => ({ empresa: $("#sh_empresa").val(), apelido: $("#sh_apelido").val().trim() }),
        });
        if (!r0.isConfirmed) return null;
        const retorno = `${location.origin}${location.pathname}`;
        const r = await api_requisicao("POST", "/conciliacao_marketplace/contas/conectar", { ...r0.value, plataforma: "SHOPEE", retorno });
        if (!r.ok) return avisarErro(r, "Não foi possível conectar a loja");
        window.location.href = r.dados.url;
        return null;
    }

    /**
     * Pagar.me e Mercado Pago: conecta pela chave da API (ou pela que o SAX desktop já tem). A chave só é enviada: a API
     * confere no serviço, grava criptografada e nunca a devolve. atual: conta que vai receber outra credencial.
     */
    async function conectarChave(qual, atual = null) {
        if (avisoConectar) return Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoConectar, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
        const p = PLATAFORMAS[qual];
        const chave = CHAVES[qual];
        const listaEmpresas = await carregarEmpresas();
        $m.find(".modal-body").html(`<form onsubmit="return false" id="form_chave" autocomplete="off">
            <div class="card"><div class="card-header"><strong>${atual ? `Credencial da conta ${escapar(atual.apelido || atual.usuario_externo_id)}` : `Conectar ${p.nome}`}</strong></div><div class="card-body">
            <div class="row">
                <div class="col-md-6"><div class="form-group"><label for="ch_empresa" class="obrigatorio">Empresa</label>
                    <select id="ch_empresa" class="form-control" ${atual ? "disabled" : ""}>${listaEmpresas.map((e) => `<option value="${e.codigo}" ${atual && String(atual.empresa_id) === String(e.codigo) ? "selected" : ""}>${escapar(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)}</option>`).join("")}</select></div></div>
                <div class="col-md-6"><div class="form-group"><label for="ch_apelido" class="obrigatorio">Nome da conta</label>
                    <input type="text" id="ch_apelido" class="form-control" maxlength="60" value="${escapar(atual ? atual.apelido : "")}" placeholder="Ex.: Loja virtual"></div></div>
                <div class="col-12 d-none" id="ch_bloco_desktop"><div class="custom-control custom-checkbox mb-3"><input type="checkbox" class="custom-control-input" id="ch_desktop">
                    <label class="custom-control-label" for="ch_desktop">Usar a credencial do desktop <span class="text-muted">(esta empresa já tem uma gravada no SAX desktop)</span></label></div></div>
                <div class="col-12" id="ch_bloco_token"><div class="form-group"><label for="ch_token" class="obrigatorio">${chave.rotulo}</label>
                    <input type="password" id="ch_token" class="form-control" maxlength="300" autocomplete="new-password" spellcheck="false" placeholder="${chave.exemplo}">
                    <p class="ajuda mb-0">${chave.dica} Fica gravada criptografada e não aparece de novo: para trocar, informe outra.</p></div></div>
                <div class="col-12 d-none" id="ch_bloco_recebedor"><div class="form-group"><label for="ch_recebedor" class="obrigatorio">Recebedor</label>
                    <select id="ch_recebedor" class="form-control"></select>
                    <p class="ajuda mb-0">Esta conta do Pagar.me tem mais de um recebedor. Escolha o da empresa.</p></div></div>
            </div>
            <div class="alert alert-light border small py-2 mb-0">${qual === "MERCADO_PAGO"
        ? "Ao conectar, o SAX Web ajusta as colunas do <strong>relatório de liberações</strong> no Mercado Pago desta conta, para ele trazer o número do pedido e as tarifas. Se a conta já está cadastrada como Mercado Livre, use só uma das duas: a carteira é a mesma."
        : "O SAX Web só consulta os recebimentos: não cria, cancela nem estorna cobranças no Pagar.me."}</div>
            </div></div></form>`);
        $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" id="btnVoltarContas">Voltar</button>
            <button type="button" class="btn btn-primary" id="btnConfirmarChave"><i class="fas fa-plug mr-1"></i>Conectar</button>`);
        const limparRecebedor = () => $m.find("#ch_bloco_recebedor").addClass("d-none").find("select").html("");
        const usarDesktop = () => {
            const usa = $m.find("#ch_desktop").is(":checked");
            $m.find("#ch_bloco_token").toggleClass("d-none", usa);
            if (usa) $m.find("#ch_token").val("");
            limparRecebedor();
        };
        const verDesktop = async () => {
            const empresa = $m.find("#ch_empresa").val();
            $m.find("#ch_desktop").prop("checked", false);
            $m.find("#ch_bloco_desktop").addClass("d-none");
            usarDesktop();
            const r = await api_requisicao("GET", `/conciliacao_marketplace/contas/credencial_desktop?empresa=${empresa}&plataforma=${encodeURIComponent(qual)}`);
            if (r.ok && r.dados.existe && $m.find("#ch_empresa").val() === empresa) $m.find("#ch_bloco_desktop").removeClass("d-none");
        };
        $m.find("#ch_empresa").on("change", verDesktop);
        $m.find("#ch_desktop").on("change", usarDesktop);
        $m.find("#ch_token").on("input", limparRecebedor);
        verDesktop();
        $m.off("click", "#btnConfirmarChave").on("click", "#btnConfirmarChave", async function () {
            const escolheRecebedor = !$m.find("#ch_bloco_recebedor").hasClass("d-none");
            const corpo = {
                plataforma: qual, empresa: $m.find("#ch_empresa").val(), apelido: $m.find("#ch_apelido").val().trim(),
                token: $m.find("#ch_token").val().trim(), usar_desktop: $m.find("#ch_desktop").is(":checked"), recebedor: escolheRecebedor ? $m.find("#ch_recebedor").val() : "",
            };
            const faltam = [];
            if (!corpo.empresa) faltam.push(["empresa", "ch_empresa"]);
            if (!corpo.apelido) faltam.push(["nome da conta", "ch_apelido"]);
            if (!corpo.usar_desktop && !corpo.token) faltam.push([chave.rotulo.toLowerCase(), "ch_token"]);
            if (escolheRecebedor && !corpo.recebedor) faltam.push(["recebedor", "ch_recebedor"]);
            if (faltam.length) {
                await Swal.fire({ icon: "warning", title: "Preencha os campos", text: `Falta: ${faltam.map((x) => x[0]).join(", ")}.` });
                $m.find(`#${faltam[0][1]}`).trigger("focus");
                return null;
            }
            const $b = $(this).prop("disabled", true);
            const r = await api_requisicao("POST", "/conciliacao_marketplace/contas/conectar_chave", corpo);
            $b.prop("disabled", false);
            const detalhes = (r.dados && r.dados.detalhes) || {};
            if (r.status === 409 && detalhes.codigo === "recebedores") {
                $m.find("#ch_recebedor").html(`<option value="">Escolha…</option>${detalhes.recebedores.map((x) => `<option value="${escapar(x.id)}">${escapar([x.nome, x.documento, x.id].filter(Boolean).join(" · "))}</option>`).join("")}`);
                $m.find("#ch_bloco_recebedor").removeClass("d-none");
                $m.find("#ch_recebedor").trigger("focus");
                return null;
            }
            if (!r.ok) return avisarErro(r, `Não foi possível conectar ${p.nome}`);
            const avisos = r.dados.avisos || [];
            if (avisos.length) await Swal.fire({ icon: "warning", title: "Conta conectada com avisos", html: `<ul class="text-left small mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>`, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
            else toastr.success(r.dados.message);
            await ctx.recarregarContas();
            $("#filtro_conta").val(r.dados.data.id).trigger("change");
            return r.dados.data.conta_movimento_id ? lista() : formulario(r.dados.data);
        });
        return null;
    }

    ligarBuscas($m);
    $m.on("click", "#btnConectarPagarme, #btnConectarMercadoPago", function () { conectarChave(String($(this).data("plataforma"))); });
    $m.on("click", "#btnNovaContaMp", () => formulario(null, "MERCADO_PAGO"));
    $m.on("click", ".btn-trocar-chave", function () {
        const c = ($m.data("contas") || []).find((x) => String(x.id) === String($(this).data("id")));
        if (c) conectarChave(c.plataforma, c);
    });
    $m.on("click", "#btnNovaConta", () => formulario(null));
    $m.on("click", "#btnConectarShopee", () => conectarShopee());
    $m.on("click", ".btn-reconectar-shopee", function () { conectarShopee($(this).data("empresa"), $(this).data("apelido")); });
    $m.on("click", "#btnVoltarContas", () => lista());
    $m.on("click", ".btn-editar-conta", function () {
        const c = ($m.data("contas") || []).find((x) => String(x.id) === String($(this).data("id")));
        if (c) formulario(c);
    });
    $m.on("click", ".btn-inativar-conta", async function () {
        const c = ($m.data("contas") || []).find((x) => String(x.id) === String($(this).data("id")));
        if (!c) return;
        const ok = await Swal.fire({ icon: "warning", title: `${ehShopee(c) ? "Desconectar a loja" : conectada(c) ? "Desconectar a conta" : "Inativar a conta"} ${escapar(c.apelido || c.usuario_externo_id)}?`, text: ehShopee(c) ? "Os acessos da loja são apagados do SAX; os movimentos e lotes continuam. Para voltar a buscar, conecte a loja de novo." : conectada(c) ? `A credencial é apagada do SAX Web; os movimentos e lotes continuam. Para voltar a buscar, informe a credencial de novo.` : "Os movimentos e lotes continuam; a conta deixa de aparecer na tela até ser reativada (editar e salvar).", showCancelButton: true, confirmButtonText: conectada(c) ? "Desconectar" : "Inativar", cancelButtonText: "Cancelar", confirmButtonColor: "#b42318" });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/conciliacao_marketplace/contas/${c.id}`);
        if (!r.ok) return avisarErro(r, "Não foi possível inativar");
        toastr.success(r.dados.message);
        await ctx.recarregarContas();
        ctx.recarregar(false);
        lista();
    });
    if (contaInicial) return formulario(contaInicial);
    return lista();
}
