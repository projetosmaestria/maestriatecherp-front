import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { api_get } from "../../../helpers/api/get.js";
import { janela } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { campo, ligarBuscas, textoCodigo, usarNomes } from "./acoes.js";
import { escapar, avisarErro } from "./comum.js";

/*
 * Conciliação marketplace: contas do Mercado Livre cadastradas à mão, lojas da Shopee conectadas pela Shopee Open
 * Platform (chamado 52493) e os parâmetros por tipo (plano, centro de custo, fornecedor e tipo de pagamento de cada
 * tarifa e dos lançamentos avulsos).
 * API: GET /conciliacao_marketplace/contas (?desconectadas=1), POST/PUT /contas[/:id], DELETE /contas/:id (inativa ou
 * desconecta), POST /contas/conectar { empresa, plataforma: SHOPEE, apelido, retorno } (devolve a URL de autorização),
 * GET/PUT /contas/:id/parametros. Gravar exige 465.04 (Conectar conta).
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
const tiposDa = (conta) => (conta && conta.plataforma === "SHOPEE" ? TIPOS_SHOPEE : TIPOS);
const ehShopee = (c) => !!c && c.plataforma === "SHOPEE";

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
        return Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoConectar, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    }
    const $m = janela("Contas do marketplace", "Mercado Livre: conta cadastrada à mão, com os movimentos do relatório importado. Shopee: loja conectada, com os repasses buscados na Shopee.", "modal-xl");
    const atributoBloqueio = avisoConectar ? `data-sem-permissao="${escapar(avisoConectar)}"` : "";

    async function lista() {
        const r = await api_requisicao("GET", "/conciliacao_marketplace/contas?desconectadas=1");
        if (!r.ok) return $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar.")}</div>`);
        const contas = r.dados.data;
        const shopeeDisponivel = !!r.dados.conexao_shopee;
        $m.find(".modal-body").html(`
            <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap" style="gap:.5rem">
                <span class="small text-muted">${contas.length} conta(s)</span>
                <span class="d-flex flex-wrap" style="gap:.5rem">
                    <button type="button" class="btn btn-outline-secondary btn-sm" id="btnConectarShopee" ${atributoBloqueio} ${shopeeDisponivel ? "" : 'disabled title="A conexão com a Shopee ainda não está configurada no servidor da API. Avise o suporte da MaestriaTech."'}><i class="fas fa-shopping-bag mr-1"></i>Conectar loja da Shopee</button>
                    <button type="button" class="btn btn-primary btn-sm" id="btnNovaConta" ${atributoBloqueio}><i class="fas fa-plus mr-1"></i>Nova conta do Mercado Livre</button>
                </span>
            </div>
            ${contas.length ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Conta</th><th>Número</th><th>Empresa</th><th>Situação</th><th></th></tr></thead><tbody>
            ${contas.map((c) => `<tr><td><div class="grid-titulo">${escapar(c.apelido || "—")}</div><div class="grid-subtitulo">${ehShopee(c) ? `Loja da Shopee${c.nome_externo ? ` · ${escapar(c.nome_externo)}` : ""}${c.ultima_sincronizacao ? ` · buscada em ${escapar(c.ultima_sincronizacao.slice(0, 16).split(" ")[0].split("-").reverse().join("/"))}` : ""}` : (c.manual === "S" ? "Mercado Livre · cadastrada à mão (arquivo)" : "Conectada pelo Mercado Livre")}</div>${c.ultimo_erro ? `<div class="grid-subtitulo text-danger">${escapar(c.ultimo_erro)}</div>` : ""}</td>
                <td class="grid-numero">${escapar(c.usuario_externo_id)}</td><td>${c.empresa_id}${(c.empresas_faturamento || []).length ? `<div class="grid-subtitulo">notas também de ${escapar(c.empresas_faturamento.join(", "))}</div>` : ""}</td>
                <td><span class="badge ${c.situacao === "D" ? "badge-secondary" : "badge-success"}">${escapar(c.situacao_texto)}</span></td>
                <td class="text-right text-nowrap"><button type="button" class="btn btn-sm btn-outline-secondary btn-editar-conta" data-id="${c.id}">${avisoConectar ? "Ver" : "Editar"}</button>
                ${c.situacao !== "D" ? ` <button type="button" class="btn btn-sm btn-outline-danger btn-inativar-conta" data-id="${c.id}" ${atributoBloqueio}>${ehShopee(c) ? "Desconectar" : "Inativar"}</button>` : ""}${ehShopee(c) && c.situacao !== "A" ? ` <button type="button" class="btn btn-sm btn-outline-primary btn-reconectar-shopee" data-empresa="${c.empresa_id}" data-apelido="${escapar(c.apelido || "")}" ${atributoBloqueio}>Conectar de novo</button>` : ""}</td></tr>`).join("")}
            </tbody></table></div>` : '<p class="text-muted mb-0">Nenhuma conta cadastrada. Use "Nova conta do Mercado Livre" ou "Conectar loja da Shopee".</p>'}`);
        $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>');
        $m.data("contas", contas);
        return null;
    }

    async function formulario(conta) {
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
        const carteira = shopee ? "carteira da Shopee" : "Mercado Pago";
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
                <div class="col-md-4"><div class="form-group"><label for="ct_numero" class="obrigatorio">${shopee ? "Loja na Shopee (shop_id)" : "Número da conta"}</label>
                    <input type="text" id="ct_numero" class="form-control" inputmode="numeric" maxlength="20" value="${escapar(conta ? conta.usuario_externo_id : "")}" ${shopee ? "readonly" : ""}>
                    <p class="ajuda mb-0">${shopee ? `Vem da autorização da loja${conta.nome_externo ? `: ${escapar(conta.nome_externo)}` : ""}.` : "O mesmo do nome do arquivo: reserve-release-<strong>número</strong>-..."}</p></div></div>
                <div class="col-md-4"><div class="form-group"><label for="ct_apelido" class="obrigatorio">Nome da conta</label>
                    <input type="text" id="ct_apelido" class="form-control" maxlength="60" value="${escapar(conta ? conta.apelido : "")}" placeholder="Ex.: Loja oficial"></div></div>
                <div class="col-md-6">${campo("ct_conta", `Conta movimento do ${carteira}`, true, textoCodigo("conta", conta && conta.conta_movimento_id), v(conta && conta.conta_movimento_id), "conta")}
                    <p class="ajuda mt-n2">Onde entram as baixas (crédito) e saem as tarifas (débito): fica o líquido ${shopee ? "repassado pela Shopee" : "do relatório"}.</p></div>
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
                empresa: $m.find("#ct_empresa").val(), numero: $m.find("#ct_numero").val().replace(/\D/g, ""), apelido: $m.find("#ct_apelido").val().trim(),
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
        if (avisoConectar) return Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoConectar, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        const listaEmpresas = await carregarEmpresas();
        const r0 = await Swal.fire({
            title: "Conectar loja da Shopee",
            html: `<div class="text-left small mb-2">Você vai para a Shopee: entre com a conta da loja (o dono ou um usuário com acesso) e autorize o aplicativo da MaestriaTech. Depois a Shopee volta para esta tela.</div>
                <div class="form-group text-left"><label for="sh_empresa" class="small mb-1">Empresa</label><select id="sh_empresa" class="form-control">${listaEmpresas.map((e) => `<option value="${e.codigo}" ${String(empresaInicial) === String(e.codigo) ? "selected" : ""}>${escapar(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)}</option>`).join("")}</select></div>
                <div class="form-group text-left mb-0"><label for="sh_apelido" class="small mb-1">Nome da loja no Maestria ERP</label><input type="text" id="sh_apelido" class="form-control" maxlength="60" value="${escapar(apelidoInicial)}" placeholder="Ex.: Loja Shopee"></div>`,
            showCancelButton: true, confirmButtonText: '<i class="fas fa-external-link-alt mr-1"></i>Ir para a Shopee', cancelButtonText: "Cancelar", confirmButtonColor: "#06afa8",
            preConfirm: () => ({ empresa: $("#sh_empresa").val(), apelido: $("#sh_apelido").val().trim() }),
        });
        if (!r0.isConfirmed) return null;
        const retorno = `${location.origin}${location.pathname}`;
        const r = await api_requisicao("POST", "/conciliacao_marketplace/contas/conectar", { ...r0.value, plataforma: "SHOPEE", retorno });
        if (!r.ok) return avisarErro(r, "Não foi possível conectar a loja");
        window.location.href = r.dados.url;
        return null;
    }

    ligarBuscas($m);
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
        const ok = await Swal.fire({ icon: "warning", title: `${ehShopee(c) ? "Desconectar a loja" : "Inativar a conta"} ${escapar(c.apelido || c.usuario_externo_id)}?`, text: ehShopee(c) ? "Os acessos da loja são apagados do Maestria ERP; os movimentos e lotes continuam. Para voltar a buscar, conecte a loja de novo." : "Os movimentos e lotes continuam; a conta deixa de aparecer na tela até ser reativada (editar e salvar).", showCancelButton: true, confirmButtonText: ehShopee(c) ? "Desconectar" : "Inativar", cancelButtonText: "Cancelar", confirmButtonColor: "#b42318" });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/conciliacao_marketplace/contas/${c.id}`);
        if (!r.ok) return avisarErro(r, "Não foi possível inativar");
        toastr.success(r.dados.message);
        await ctx.recarregarContas();
        ctx.recarregar(false);
        lista();
    });
    if (contaInicial) return formulario(contaInicial);
    if (!ctx.estado.contas.length && !avisoConectar) return formulario(null);
    return lista();
}
