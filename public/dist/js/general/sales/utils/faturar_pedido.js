import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { api_get } from "../../../helpers/api/get.js";
import { escapar, moeda, dataBr, base, janela } from "../../../helpers/acoes_registro.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro } from "../../../helpers/buscas/financeiro.js";
import { buscarFornecedor, nomeFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { oferecerGnre } from "../../../financial/billings/utils/gnre.js";
import { abrirRastreabilidade, textoRastro } from "../../../financial/billings/utils/rastreabilidade_nfe.js";
import { abrirDadosVeiculo, textoVeiculo } from "../../../financial/billings/utils/dados_veiculo_nfe.js";

/*
 * Faturar o pedido de venda (etapa 1 do faturamento de saída, 05/12/2026; API GET/POST /pedidos_venda/:id/faturar,
 * permissão 019.16), como a janela "Dados adicionais para o faturamento" do SAX desktop: transação, série e número,
 * setor de estoque, plano financeiro, quantidade a faturar de cada item (faturamento parcial), parcelas do pedido e,
 * se a transação pedir, se a situação do pedido deve ser atualizada. A API grava tudo numa transação só e responde:
 *  - 422 com a lista do que corrigir;
 *  - 409 do número repetido ou do bloqueio de venda do cliente (quem tem 017.21 pode liberar e faturar);
 *  - 201 com a nota, os títulos e os avisos. Depois oferece "Transmitir agora" (033.20, pela API de faturamentos).
 * Usado pela listagem de pedidos (Mais ações e prévia) e pela visualização do pedido.
 * Etapa 3 (06/12/2026): com uma lista de pedidos (botão "Faturar (N)" da listagem), a mesma janela fatura vários
 * pedidos do mesmo cliente numa nota (?pedidos= na prévia e `pedidos` no POST): itens agrupados por pedido, o que impede
 * juntar (cliente, empresa, transação), os vendedores de todos e, com formas de pagamento diferentes, a escolha da forma
 * da nota (as parcelas são refeitas por ela). Também usada pelo "Finalizar e faturar" do formulário do pedido.
 * Previsão de viagem (chamado 51693, etapa 2): com previsão no pedido, um quadro mostra as viagens previstas e já
 * faturadas por tipo de veículo e o tipo do veículo da placa do pedido; a API responde 409 `confirmar` (acima das viagens
 * com a 031.11, FOB sem frete), que a janela pergunta e reenvia com `confirmacoes`, ou 409 `previsao_viagem` (sem a 031.11).
 * Etapa 3 (19/12/2026): com o parâmetro da empresa "Plano financeiro da conta a pagar do frete", o quadro "Conta a pagar
 * do frete" mostra o título que a nota vai gerar (fornecedor, valor da viagem do tipo e vencimento) ou por que não gera;
 * com a 1054.01 dá para trocar esses dados ou não gerar (vai em `frete_pagar` no POST); sem ela, o quadro fica só leitura
 * e o clique mostra "Acesso Negado".
 * Rastreabilidade da NF-e (24/12/2026), com o parâmetro "Informar rastreabilidade nas vendas": lote, quantidade, fabricação
 * e validade em cada produto ou em todos (vai em itens[].rastreabilidade); sem nada digitado, vale a dos lotes separados.
 * Dados do veículo novo (24/12/2026): o botão "Dados do veículo" mostra a ação em cada produto (vai em
 * itens[].dados_veiculo); fica recolhido para não ocupar a grid de quem não vende veículo.
 * Contratos da Editora (editora/contracts): a mesma janela fatura o contrato por outra rota da API, com o mesmo
 * formato de prévia e gravação (opção `variante`).
 */

const num = (v) => Number(v) || 0;
const qtdBr = (v) => num(v).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
/** Produto que vai com rastreabilidade (chave: pedido e sequência; continua ao trocar a transação). */
const chaveItem = (i) => `${num(i.pedido)}:${num(i.sequencia)}`;
const linhaRastro = (estado, i) => {
    const r = estado.rastros.get(chaveItem(i));
    return `${r ? `<span class="grid-subtitulo d-block">${escapar(textoRastro(r))}</span>` : ""}<button type="button" class="btn btn-link btn-sm p-0 text-left d-inline-block fp-rastro"><i class="fas fa-route mr-1"></i>${r ? "Alterar a rastreabilidade" : "Informar rastreabilidade"}</button>`;
};
const linhaVeiculo = (estado, i) => {
    const v = estado.veiculos.get(chaveItem(i));
    if (!v && !estado.mostrarVeiculos) return "";
    return `${v ? `<span class="grid-subtitulo d-block">${escapar(textoVeiculo(v))}</span>` : ""}<button type="button" class="btn btn-link btn-sm p-0 text-left d-inline-block fp-veiculo"><i class="fas fa-car mr-1"></i>${v ? "Alterar os dados do veículo" : "Informar dados do veículo"}</button>`;
};
const lerQtd = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t) || 0;
};
const MODELOS = { 55: "NF-e", 65: "NFC-e", 59: "SAT", "00": "Sem nota fiscal" };

let setoresCache = null;
async function setores(filial) {
    if (!setoresCache) {
        const r = await api_get("/setor/", { limit: 500, offset: 0, ativo: "S" }).catch(() => null);
        setoresCache = r && Array.isArray(r.data) ? r.data : [];
    }
    return setoresCache.filter((s) => !s.filial || num(s.filial.codigo ?? s.filial) === num(filial));
}

/**
 * Abre a janela de faturar; aoConcluir() roda depois de gravar a nota. `codigo` é o pedido ou, para faturar vários pedidos
 * numa nota só, a lista dos códigos. `variante` (opcional, um registro só) troca a rota e os textos:
 *   { rota, titulo, subtitulo, botao, concluido }
 */
export async function abrirFaturamento(codigo, aoConcluir = () => {}, variante = null) {
    const lista = (Array.isArray(codigo) ? codigo : [codigo]).map((c) => String(c)).filter(Boolean);
    const varios = lista.length > 1;
    const $m = variante ? janela(escapar(variante.titulo), escapar(variante.subtitulo || ""), "modal-xl") : janela(varios ? `Faturar ${lista.length} pedidos numa nota` : `Faturar pedido ${escapar(lista[0])}`,
        varios ? `Pedidos ${lista.map(escapar).join(", ")}: uma nota de saída com os itens que faltam faturar de todos` : "Gera a nota de saída com os itens que faltam faturar", "modal-xl");
    const estado = { codigo: lista[0], codigos: lista, varios, plano: null, enviando: false, rastros: new Map(), veiculos: new Map(), mostrarVeiculos: false, variante, rota: variante ? variante.rota : `/pedidos_venda/${lista[0]}/faturar` };
    await carregar($m, estado, 0, aoConcluir);
}

async function carregar($m, estado, transacao, aoConcluir) {
    $m.find(".modal-body").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>');
    const params = new URLSearchParams();
    if (transacao) params.set("transacao", transacao);
    if (estado.varios) params.set("pedidos", estado.codigos.slice(1).join(","));
    const r = await api_requisicao("GET", `${estado.rota}${params.toString() ? `?${params}` : ""}`);
    if (!r.ok) {
        $m.modal("hide");
        return avisarErroApi(r, "Não foi possível abrir o faturamento");
    }
    const d = r.dados;
    estado.dados = d;
    estado.plano = d.transacao && d.transacao.plano ? { codigo: d.transacao.plano.codigo, nome: d.transacao.plano.descricao } : estado.plano;
    // Conta a pagar do frete: o que o usuário escolheu continua ao trocar a transação
    if (d.frete_pagar && !estado.frete) {
        const f = d.frete_pagar;
        estado.frete = { gerar: !!f.gerar, fornecedor: f.fornecedor ? { ...f.fornecedor } : null, valor: num(f.valor), vencimento: f.vencimento || "" };
    }
    const listaSetores = d.itens.some((i) => i.movimenta_estoque) ? await setores(d.pedido.filial) : [];
    desenhar($m, estado, listaSetores);
    ligar($m, estado, aoConcluir);
}

function opcoesSeries(series) {
    return series.map((s) => `<option value="${s.codigo}">${escapar(s.nome)} - série ${escapar(s.serie)} (${escapar(MODELOS[s.modelo] || `modelo ${s.modelo}`)})</option>`).join("");
}

/** Cabeçalho do grupo de itens de um pedido (vários pedidos): código, forma de pagamento e vendedores. */
function linhaPedido(pd) {
    const vend = (pd.vendedores || []).map((v) => v.nome || `vendedor ${v.codigo}`).join(", ");
    return `<tr class="fp-grupo"><td colspan="5" class="bg-light">
        <div class="grid-titulo">Pedido ${escapar(pd.codigo)} · ${moeda(pd.total)}</div>
        <div class="grid-subtitulo">${pd.forma_pagamento ? escapar(pd.forma_pagamento.descricao || `forma ${pd.forma_pagamento.codigo}`) : "Sem forma de pagamento"}${vend ? ` · ${escapar(vend)}` : ""}</div></td></tr>`;
}

/** Bloco do financeiro com vários pedidos: forma da nota (obrigatória com formas diferentes) e as parcelas. */
function financeiroVarios(d, estado) {
    const formas = d.formas || [];
    const tipos = d.tipos_recebimento || [];
    const escolhida = estado.forma || "";
    const opcoesForma = formas.map((f) => `<option value="${f.codigo}" ${String(f.codigo) === String(escolhida) ? "selected" : ""}>${escapar(f.descricao)}</option>`).join("");
    const tipoPadrao = estado.tipo || d.tipo_recebimento_padrao || "";
    const juntas = (d.parcelas_nota || []).map((x) => `<tr><td>${escapar(x.parcela)}</td><td>${dataBr(x.vencimento)}</td><td class="text-right grid-numero">${moeda(x.valor)}</td></tr>`).join("");
    return `
        <h6>Forma de pagamento da nota</h6>
        ${d.formas_diferentes ? '<div class="alert alert-warning py-2 mb-2"><i class="fas fa-exclamation-triangle mr-1"></i>Os pedidos têm formas de pagamento diferentes: escolha a forma da nota. As parcelas são refeitas por ela, a partir de hoje.</div>' : ""}
        <div class="form-row">
            <div class="form-group col-md-6">
                <label class="${d.formas_diferentes ? "obrigatorio" : ""}" for="fp_forma">Forma de pagamento</label>
                <select id="fp_forma" class="form-control">
                    <option value="">${d.formas_diferentes ? "Escolha" : "Manter as parcelas dos pedidos"}</option>${opcoesForma}
                </select>
                <div class="ajuda">${d.formas_diferentes ? "Vencimentos contados a partir de hoje; valores pelo total da nota." : "Com a mesma forma, as parcelas dos pedidos são somadas pela posição (1ª com 1ª, 2ª com 2ª). Escolha uma forma só se quiser refazer as parcelas."}</div>
            </div>
            <div class="form-group col-md-6" id="fp_tipo_grupo" ${escolhida ? "" : 'style="display:none"'}>
                <label class="obrigatorio" for="fp_tipo">Tipo de recebimento das parcelas</label>
                <select id="fp_tipo" class="form-control"><option value="">Escolha</option>${tipos.map((t) => `<option value="${t.codigo}" ${String(t.codigo) === String(tipoPadrao) ? "selected" : ""}>${escapar(t.nome)}</option>`).join("")}</select>
            </div>
        </div>
        <div id="fp_parcelas_forma" class="mb-3"></div>
        ${!d.formas_diferentes ? `<div id="fp_parcelas_juntas"><div class="table-responsive"><table class="table table-sm grid-padrao mb-1"><thead><tr><th>Parcela</th><th>Vencimento</th><th class="text-right">Valor</th></tr></thead><tbody>${juntas || '<tr><td colspan="3" class="text-muted">Os pedidos não têm parcelas a faturar: escolha uma forma de pagamento.</td></tr>'}</tbody></table></div>
            <div class="ajuda mb-3">Vencimento de cada parcela: o mais distante entre os pedidos. Se o total da nota for diferente, os valores são refeitos nas mesmas parcelas.</div></div>` : ""}`;
}

/** Vencimentos da forma escolhida (prévia; os valores saem do total da nota na gravação). */
function previaForma($m, d) {
    const f = (d.formas || []).find((x) => String(x.codigo) === String($m.find("#fp_forma").val()));
    $m.find("#fp_tipo_grupo").toggle(!!f);
    $m.find("#fp_parcelas_juntas").toggle(!f);
    if (!f) return $m.find("#fp_parcelas_forma").html("");
    const hoje = new Date();
    const venc = Array.from({ length: f.parcelas }, (_, i) => {
        const x = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + f.entrada + f.intervalo * i);
        return x.toLocaleDateString("pt-BR");
    });
    $m.find("#fp_parcelas_forma").html(`<div class="small text-muted">${f.parcelas} parcela(s): ${venc.map(escapar).join(", ")}.</div>`);
}

const MODALIDADE_TEXTO = { CIF: "CIF (frete junto com o produto)", FOB: "FOB (frete separado)", OUTRO: "Outro (CT-e)" };

/** Quadro da previsão de viagem: viagens previstas × faturadas por tipo e o que acontece com esta nota. */
function quadroPrevisao(d, estado) {
    const lista = Array.isArray(d.previsao_viagem) ? d.previsao_viagem : [];
    if (!lista.length) return "";
    const podeAcima = !!(d.permissoes && d.permissoes.faturar_acima_previsao);
    const blocos = lista.map((s) => {
        const v = s.veiculo;
        const linhas = s.viagens.map((x) => `<tr class="${v && v.tipo === x.tipo ? "font-weight-bold" : ""}"><td>${escapar(x.descricao)}</td><td class="text-right grid-numero">${qtdBr(x.previstas)}</td><td class="text-right grid-numero">${qtdBr(x.faturadas)}</td></tr>`).join("")
            || '<tr><td colspan="3" class="text-muted">Nenhuma viagem prevista.</td></tr>';
        const avisos = [];
        if (s.sem_tipo) {
            avisos.push(v && v.placa
                ? `O veículo ${escapar(v.placa)} do pedido não tem tipo de veículo no cadastro: as viagens não são conferidas nesta nota.`
                : "O pedido não tem a placa do veículo: as viagens não são conferidas nesta nota. Informe o veículo no pedido para conferir.");
        } else if (s.acima) {
            avisos.push(`Esta nota passa das viagens previstas para ${escapar(v.tipo_descricao || "o tipo do veículo")} (placa ${escapar(v.placa)}).
                ${podeAcima ? "Você pode faturar mesmo assim: será pedida a confirmação e ela fica no histórico do pedido." : "Sem a permissão de faturar acima do previsto, a nota não será gravada."}`);
        } else if (v) {
            avisos.push(`Veículo ${escapar(v.placa)} (${escapar(v.tipo_descricao)}): ${qtdBr(s.faturadas)} de ${qtdBr(s.previstas)} viagem(ns) já faturada(s).`);
        }
        if (s.modalidade === "FOB" && !(num(s.valor_frete) > 0)) avisos.push("Frete FOB com o valor zerado no pedido: será pedida a confirmação.");
        if (s.modalidade === "OUTRO") avisos.push("Frete do tipo Outro: depois de faturar, verifique o faturamento do CT-e.");
        const classe = s.acima && !podeAcima ? "alert-danger" : (s.acima || s.sem_tipo ? "alert-warning" : "alert-info");
        return `<div class="mb-3" data-previsao-pedido="${escapar(s.pedido)}">
            <div class="small mb-1">${estado.varios ? `<b>Pedido ${escapar(s.pedido)}</b> · ` : ""}Frete ${escapar(MODALIDADE_TEXTO[s.modalidade] || s.modalidade)} · ${qtdBr(s.km)} km${s.modalidade === "FOB" ? ` · frete do pedido ${moeda(s.valor_frete)}` : ""}</div>
            <div class="table-responsive"><table class="table table-sm grid-padrao mb-1"><thead><tr><th>Tipo de veículo</th><th class="text-right">Previstas</th><th class="text-right">Faturadas</th></tr></thead><tbody>${linhas}</tbody></table></div>
            ${avisos.map((a) => `<div class="alert ${classe} py-2 mb-1 small">${a}</div>`).join("")}
        </div>`;
    }).join("");
    return `<h6 class="mt-2"><i class="fas fa-truck mr-1"></i>Previsão de viagem</h6>${blocos}`;
}

const ORIGEM_FORNECEDOR = { proprietario: "proprietário do veículo", transportadora_veiculo: "transportadora do veículo", transportadora_pedido: "transportadora do pedido" };
const PERMISSAO_FRETE = { codigo: "1054.01", nome: "Alterar a conta a pagar do frete no faturamento",
    caminho: "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Faturamento &gt; 1054 - Conta a pagar do frete" };
const valorBr = (v) => num(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Quadro "Conta a pagar do frete": o título que a nota vai gerar; editável só com a 1054.01. */
function quadroFretePagar(d, estado) {
    const f = d.frete_pagar;
    if (!f || !estado.frete) return "";
    const e = estado.frete;
    const pode = !!(d.permissoes && d.permissoes.alterar_frete_pagar);
    const so = pode ? "" : 'readonly data-sem-permissao-frete="1"';
    const origem = f.fornecedor && e.fornecedor && e.fornecedor.codigo === f.fornecedor.codigo && ORIGEM_FORNECEDOR[f.origem] ? ` (${ORIGEM_FORNECEDOR[f.origem]})` : "";
    const motivo = !e.gerar && f.motivo && !pode ? f.motivo : (!e.gerar && f.motivo ? `${f.motivo} Você pode informar os dados e marcar "Gerar" para lançar mesmo assim.` : "");
    return `<div id="fp_frete_pagar" class="mb-3">
        <h6 class="mt-2"><i class="fas fa-file-invoice-dollar mr-1"></i>Conta a pagar do frete</h6>
        <div class="custom-control custom-checkbox mb-2">
            <input type="checkbox" class="custom-control-input" id="fp_frete_gerar" ${e.gerar ? "checked" : ""} ${pode ? "" : 'data-sem-permissao-frete="1"'}>
            <label class="custom-control-label" for="fp_frete_gerar">Gerar a conta a pagar do frete desta nota</label>
        </div>
        <div class="form-row" id="fp_frete_campos" ${e.gerar ? "" : 'style="opacity:.6"'}>
            <div class="form-group col-md-6">
                <label for="fp_frete_fornecedor">Fornecedor${escapar(origem)}</label>
                <div class="input-group">
                    <input type="text" class="form-control" id="fp_frete_fornecedor" readonly value="${escapar(e.fornecedor ? `${e.fornecedor.codigo} - ${e.fornecedor.nome}` : "")}" placeholder="Sem fornecedor" ${pode ? "" : 'data-sem-permissao-frete="1"'}>
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="fp_frete_fornecedor_buscar" ${pode ? "" : 'data-sem-permissao-frete="1"'}><i class="fas fa-search"></i><span class="sr-only">Buscar fornecedor</span></button></div>
                </div>
            </div>
            <div class="form-group col-6 col-md-3">
                <label for="fp_frete_valor">Valor (R$)</label>
                <input type="text" inputmode="decimal" class="form-control text-right" id="fp_frete_valor" value="${e.valor ? valorBr(e.valor) : ""}" ${so}>
            </div>
            <div class="form-group col-6 col-md-3">
                <label for="fp_frete_vencimento">Vencimento</label>
                <input type="date" class="form-control" id="fp_frete_vencimento" value="${escapar(e.vencimento)}" ${so}>
            </div>
        </div>
        <div class="ajuda">Plano financeiro ${escapar(f.plano ? `${f.plano.codigo} - ${f.plano.descricao || ""}` : "")} (parâmetro da empresa) · centro de custo do pedido · vencimento na emissão + ${escapar(f.dias)} dia(s).
            Histórico: ${escapar(f.historico || "")}.${f.tipo && f.valor ? ` Valor da viagem de ${escapar(f.tipo.descricao)} na previsão: ${moeda(f.valor)}.` : ""}
            ${pode ? "" : " Para trocar estes dados é preciso a permissão de alterar a conta a pagar do frete."}</div>
        ${motivo ? `<div class="alert alert-warning py-2 mt-2 mb-0 small">${escapar(motivo)}</div>` : ""}
    </div>`;
}

function desenhar($m, estado, listaSetores) {
    const d = estado.dados;
    const tr = d.transacao;
    const p = d.pedido;
    if (estado.varios && (d.pendencias || []).length) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0"><b>Estes pedidos não vão na mesma nota:</b><ul class="mb-0 mt-1">${d.pendencias.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>
            <p class="small mt-2 mb-0">Feche a janela, desmarque os pedidos indicados na grid e clique em Faturar de novo.</p></div>`);
        $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>');
        return;
    }
    if (!estado.varios && !p.pode_faturar) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${estado.variante ? "O contrato" : "O pedido"} está na situação ${escapar(p.situacao)}: só os aprovados (integral ou parcial) ou faturados em parte podem ser faturados.</div>`);
        return;
    }
    const setorPadrao = num(p.setor) || num(tr && tr.setor);
    let pedidoAtual = null;
    const linhas = d.itens.map((i, n) => `${estado.varios && i.pedido !== pedidoAtual ? linhaPedido((d.pedidos || []).find((x) => x.codigo === (pedidoAtual = i.pedido)) || { codigo: i.pedido }) : ""}
        <tr data-indice="${n}">
            <td><div class="grid-titulo">${escapar(i.descricao || `${i.tipo === "S" ? "Serviço" : "Produto"} ${i.codigo}`)}</div>
                <div class="grid-subtitulo">${i.tipo === "S" ? "Serviço" : "Produto"} ${escapar(i.codigo)} · item ${escapar(i.sequencia)}${i.unidade ? ` · ${escapar(i.unidade)}` : ""}</div>${d.rastreabilidade && i.tipo !== "S" ? `<div class="fp-rastro-item">${linhaRastro(estado, i)}</div>` : ""}${d.dados_veiculo && i.tipo !== "S" ? `<div class="fp-veiculo-item">${linhaVeiculo(estado, i)}</div>` : ""}</td>
            <td class="text-right grid-numero d-none d-md-table-cell">${qtdBr(i.quantidade)}</td>
            <td class="text-right grid-numero d-none d-md-table-cell">${qtdBr(i.faturada)}</td>
            <td class="text-right grid-numero">${qtdBr(i.saldo)}</td>
            <td class="text-right" style="min-width:90px">
                <input type="text" inputmode="decimal" class="form-control form-control-sm text-right fp-qtd" value="${qtdBr(i.maximo)}" data-maximo="${i.maximo}" aria-label="Quantidade a faturar do item ${escapar(i.sequencia)}">
                ${i.maximo < i.saldo ? `<div class="ajuda text-left">Separado: ${qtdBr(i.maximo)}</div>` : ""}
            </td>
        </tr>`).join("");
    const parcelas = d.parcelas.length
        ? d.parcelas.map((x) => `<tr><td>${escapar(x.parcela)}</td><td>${dataBr(x.vencimento)}</td><td class="text-right grid-numero">${moeda(x.valor)}</td></tr>`).join("")
        : `<tr><td colspan="3" class="text-muted">${estado.variante ? "O contrato" : "O pedido"} não tem parcelas a faturar.</td></tr>`;

    $m.find(".modal-body").html(`
        <form id="form_faturar" novalidate>
            ${p.responsavel_financeiro ? `<div class="alert alert-info py-2"><i class="fas fa-user-tie mr-1"></i>Os títulos também serão gerados para o responsável financeiro (cliente ${escapar(p.responsavel_financeiro)}).</div>` : ""}
            <div class="form-row">
                <div class="form-group col-md-4">
                    <label class="obrigatorio" for="fp_transacao">Transação</label>
                    <select id="fp_transacao" class="form-control">${d.transacoes.map((t) => `<option value="${t.codigo}" ${tr && t.codigo === tr.codigo ? "selected" : ""}>${escapar(t.codigo)} - ${escapar(t.nome)}</option>`).join("")}</select>
                    ${tr && tr.confere_separacao ? '<div class="ajuda">Esta transação fatura só o que já foi separado.</div>' : ""}
                </div>
                <div class="form-group col-md-4">
                    <label class="obrigatorio" for="fp_serie">Série</label>
                    <select id="fp_serie" class="form-control">${opcoesSeries(d.series)}</select>
                </div>
                <div class="form-group col-md-4">
                    <label for="fp_numero" id="fp_numero_rotulo">Número da nota</label>
                    <input type="text" inputmode="numeric" id="fp_numero" class="form-control" maxlength="9">
                    <div class="ajuda" id="fp_numero_ajuda"></div>
                </div>
            </div>
            <div class="form-row">
                ${listaSetores.length ? `
                <div class="form-group col-md-4">
                    <label class="obrigatorio" for="fp_setor">Setor de estoque</label>
                    <select id="fp_setor" class="form-control"><option value="">Escolha</option>${listaSetores.map((s) => `<option value="${s.codigo}" ${num(s.codigo) === setorPadrao ? "selected" : ""}>${escapar(s.codigo)} - ${escapar(s.nome)}</option>`).join("")}</select>
                </div>` : ""}
                ${tr && tr.gera_financeiro ? `
                <div class="form-group col-md-${listaSetores.length ? 8 : 12}">
                    <label class="obrigatorio" for="fp_plano">Plano financeiro dos títulos</label>
                    <div class="input-group">
                        <input type="text" id="fp_plano" class="form-control" readonly value="${estado.plano ? escapar(textoPlanoFinanceiro(estado.plano)) : ""}" placeholder="Escolha o plano financeiro">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="fp_plano_buscar"><i class="fas fa-search"></i><span class="sr-only">Buscar plano financeiro</span></button></div>
                    </div>
                </div>` : `<div class="form-group col-md-8"><div class="ajuda mt-md-4">Esta transação não gera títulos a receber.</div></div>`}
            </div>
            ${tr && tr.situacao_pedido === "P" ? `
            <div class="custom-control custom-checkbox mb-3">
                <input type="checkbox" class="custom-control-input" id="fp_atualizar_situacao" checked>
                <label class="custom-control-label" for="fp_atualizar_situacao">Atualizar a situação do ${estado.variante ? "contrato" : "pedido"} (faturado em parte ou faturado)</label>
            </div>` : ""}
            ${quadroPrevisao(d, estado)}
            ${quadroFretePagar(d, estado)}
            <div class="d-flex flex-wrap align-items-center justify-content-between mt-2 mb-2" style="gap:.5rem"><h6 class="mb-0">Itens a faturar</h6>
                <div class="d-flex flex-wrap" style="gap:.5rem">${d.dados_veiculo && d.itens.some((i) => i.tipo !== "S") ? `<button type="button" class="btn btn-sm btn-outline-secondary" id="fp_veiculos" aria-pressed="${estado.mostrarVeiculos}"><i class="fas fa-car mr-1"></i>Dados do veículo</button>` : ""}
                ${d.rastreabilidade && d.itens.filter((i) => i.tipo !== "S").length > 1 ? '<button type="button" class="btn btn-sm btn-outline-secondary" id="fp_rastro_todos"><i class="fas fa-route mr-1"></i>Rastreabilidade em todos os produtos</button>' : ""}</div></div>
            ${linhas ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-1">
                <thead><tr><th>Item</th><th class="text-right d-none d-md-table-cell">${estado.variante ? "Contrato" : "Pedido"}</th><th class="text-right d-none d-md-table-cell">Faturado</th><th class="text-right">Falta</th><th class="text-right">Faturar agora</th></tr></thead>
                <tbody>${linhas}</tbody></table></div>
                <div class="ajuda mb-3">Para faturar em parte, diminua a quantidade; com zero, o item fica para a próxima nota.</div>`
                : '<div class="alert alert-warning">Não há itens a faturar com esta transação.</div>'}
            ${estado.varios && (d.vendedores || []).length ? `<div class="ajuda mb-3" id="fp_vendedores"><i class="fas fa-user-tag mr-1"></i>Vendedores na nota: ${d.vendedores.map((v) => escapar(v.nome || v.codigo)).join(", ")}. A comissão de cada item segue o vendedor do pedido dele.</div>` : ""}
            ${tr && tr.gera_financeiro && estado.varios ? financeiroVarios(d, estado) : ""}
            ${tr && tr.gera_financeiro && !estado.varios ? `
            <h6>Parcelas do ${estado.variante ? "contrato" : "pedido"}</h6>
            <div class="table-responsive"><table class="table table-sm grid-padrao mb-1"><thead><tr><th>Parcela</th><th>Vencimento</th><th class="text-right">Valor</th></tr></thead><tbody>${parcelas}</tbody></table></div>
            <div class="ajuda mb-3">Se o total da nota for diferente (faturamento parcial ou impostos recalculados), os valores são refeitos nas mesmas parcelas e vencimentos.</div>` : ""}
            <div class="form-group mb-0">
                <label for="fp_observacoes">Observações da nota</label>
                <textarea id="fp_observacoes" class="form-control" rows="2" maxlength="2000"></textarea>
            </div>
        </form>`);

    $m.find(".modal-footer").html(`
        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="fp_faturar" ${linhas ? "" : "disabled"}><i class="fas fa-file-invoice mr-1"></i> ${rotuloBotao(estado)}</button>`);
    mostrarNumero($m, estado);
    if (estado.varios) previaForma($m, d);
}

const rotuloBotao = (estado) => (estado.variante ? estado.variante.botao || "Faturar" : estado.varios ? `Faturar ${estado.codigos.length} pedidos` : "Faturar");

function serieEscolhida($m, estado) {
    return estado.dados.series.find((s) => String(s.codigo) === String($m.find("#fp_serie").val())) || null;
}

function mostrarNumero($m, estado) {
    const s = serieEscolhida($m, estado);
    const $n = $m.find("#fp_numero");
    if (!s) return;
    // Vários pedidos: a série limita os vendedores da nota (como o desktop); avisa antes de gravar
    const vendedores = (estado.dados.vendedores || []).length;
    $m.find("#fp_vendedores").toggleClass("text-danger", estado.varios && s.max_vendedores > 0 && vendedores > s.max_vendedores)
        .attr("title", estado.varios && s.max_vendedores > 0 && vendedores > s.max_vendedores ? `A série aceita no máximo ${s.max_vendedores} vendedores por nota.` : "");
    $n.val(s.numero_obrigatorio ? "" : s.numero).prop("readonly", !s.numero_editavel);
    $m.find("#fp_numero_rotulo").toggleClass("obrigatorio", s.numero_obrigatorio);
    $m.find("#fp_numero_ajuda").text(s.numero_obrigatorio ? "Série de numeração digitada: informe o número."
        : s.numero_editavel ? "Número sugerido pela série: pode ser trocado."
            : "Número automático: confirmado na gravação.");
}

function ligar($m, estado, aoConcluir) {
    $m.off(".faturar");
    $m.on("change.faturar", "#fp_transacao", function () { carregar($m, estado, Number(this.value), aoConcluir); });
    $m.on("change.faturar", "#fp_serie", () => mostrarNumero($m, estado));
    $m.on("change.faturar", "#fp_forma", function () { estado.forma = this.value; previaForma($m, estado.dados); });
    $m.on("change.faturar", "#fp_tipo", function () { estado.tipo = this.value; });
    $m.on("click.faturar", "#fp_plano_buscar", () => abrirBusca({
        ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro dos títulos" }),
        aoSelecionar: (r) => { estado.plano = { codigo: r.codigo, nome: r.nome ?? r.titulo }; $m.find("#fp_plano").val(textoPlanoFinanceiro(estado.plano)); },
    }));
    const redesenharRastros = () => $m.find("tr[data-indice]").each(function () {
        $(this).find(".fp-rastro-item").html(linhaRastro(estado, estado.dados.itens[Number($(this).data("indice"))]));
    });
    $m.on("click.faturar", ".fp-rastro", function () {
        const $tr = $(this).closest("tr");
        const i = estado.dados.itens[Number($tr.data("indice"))];
        const atual = estado.rastros.get(chaveItem(i));
        abrirRastreabilidade({
            subtitulo: escapar(i.descricao || `Produto ${i.codigo}`), valor: atual, quantidade: lerQtd($tr.find(".fp-qtd").val()), unidade: i.unidade, remover: !!atual,
            aoAplicar: (v) => { if (v) estado.rastros.set(chaveItem(i), v); else estado.rastros.delete(chaveItem(i)); redesenharRastros(); },
        });
    });
    const redesenharVeiculos = () => $m.find("tr[data-indice]").each(function () {
        $(this).find(".fp-veiculo-item").html(linhaVeiculo(estado, estado.dados.itens[Number($(this).data("indice"))]));
    });
    $m.on("click.faturar", "#fp_veiculos", function () {
        estado.mostrarVeiculos = !estado.mostrarVeiculos;
        $(this).attr("aria-pressed", String(estado.mostrarVeiculos));
        redesenharVeiculos();
    });
    $m.on("click.faturar", ".fp-veiculo", function () {
        const $tr = $(this).closest("tr");
        const i = estado.dados.itens[Number($tr.data("indice"))];
        const atual = estado.veiculos.get(chaveItem(i));
        abrirDadosVeiculo({
            subtitulo: escapar(i.descricao || `Produto ${i.codigo}`), valor: atual, quantidade: lerQtd($tr.find(".fp-qtd").val()), remover: !!atual,
            aoAplicar: (v) => { if (v) estado.veiculos.set(chaveItem(i), v); else estado.veiculos.delete(chaveItem(i)); redesenharVeiculos(); },
        });
    });
    $m.on("click.faturar", "#fp_rastro_todos", () => {
        const produtos = estado.dados.itens.filter((i) => i.tipo !== "S");
        const com = produtos.map((i) => estado.rastros.get(chaveItem(i))).find(Boolean);
        abrirRastreabilidade({
            subtitulo: `Em todos os ${produtos.length} produtos`, valor: com, remover: !!com,
            aoAplicar: (v) => {
                produtos.forEach((i) => { if (v) estado.rastros.set(chaveItem(i), { lote: v.lote, fabricacao: v.fabricacao, validade: v.validade }); else estado.rastros.delete(chaveItem(i)); });
                redesenharRastros();
            },
        });
    });
    $m.on("click.faturar", "#fp_faturar", () => enviar($m, estado, aoConcluir, false));
    // Conta a pagar do frete: sem a 1054.01, qualquer clique no quadro mostra "Acesso Negado"
    $m.on("click.faturar", "[data-sem-permissao-frete]", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        acessoNegado({ erros: ["Sem permissão para alterar a conta a pagar do frete no faturamento."], permissao: PERMISSAO_FRETE }, "Para trocar a conta a pagar do frete");
    });
    $m.on("change.faturar", "#fp_frete_gerar", function () {
        if (!estado.frete) return;
        estado.frete.gerar = $(this).is(":checked");
        $m.find("#fp_frete_campos").css("opacity", estado.frete.gerar ? "" : ".6");
    });
    $m.on("change.faturar", "#fp_frete_valor", function () { if (estado.frete && !$(this).is("[readonly]")) estado.frete.valor = lerQtd(this.value); });
    $m.on("change.faturar", "#fp_frete_vencimento", function () { if (estado.frete && !$(this).is("[readonly]")) estado.frete.vencimento = this.value; });
    $m.on("click.faturar", "#fp_frete_fornecedor_buscar:not([data-sem-permissao-frete])", () => buscarFornecedor({
        titulo: "Fornecedor da conta a pagar do frete",
        aoSelecionar: (r) => {
            estado.frete.fornecedor = { codigo: num(r.codigo), nome: nomeFornecedor(r) };
            $m.find("#fp_frete_fornecedor").val(`${estado.frete.fornecedor.codigo} - ${estado.frete.fornecedor.nome}`);
        },
    }));
}

/** Lê a janela; devolve { corpo, pendencias }. */
function montarCorpo($m, estado) {
    const d = estado.dados;
    const pendencias = [];
    const s = serieEscolhida($m, estado);
    const numero = String($m.find("#fp_numero").val() || "").trim();
    if (!s) pendencias.push({ campo: "#fp_serie", texto: "Escolha a série." });
    else if (s.numero_obrigatorio && !(Number(numero) > 0)) pendencias.push({ campo: "#fp_numero", texto: "Informe o número da nota." });
    const $setor = $m.find("#fp_setor");
    if ($setor.length && !$setor.val()) pendencias.push({ campo: "#fp_setor", texto: "Escolha o setor de estoque." });
    if (d.transacao && d.transacao.gera_financeiro && !estado.plano) pendencias.push({ campo: "#fp_plano_buscar", texto: "Escolha o plano financeiro dos títulos." });
    const itens = [];
    $m.find("tr[data-indice]").each(function () {
        const i = d.itens[Number($(this).data("indice"))];
        const q = lerQtd($(this).find(".fp-qtd").val());
        const rotulo = estado.varios ? `Pedido ${i.pedido}, item ${i.sequencia}` : `Item ${i.sequencia}`;
        if (q < 0 || q > i.maximo + 1e-7) pendencias.push({ campo: $(this).find(".fp-qtd"), texto: `${rotulo}: a quantidade passa do que falta faturar (${qtdBr(i.maximo)}).` });
        const rastro = d.rastreabilidade && i.tipo !== "S" && q > 0 ? estado.rastros.get(chaveItem(i)) : null;
        const veiculo = d.dados_veiculo && i.tipo !== "S" && q > 0 ? estado.veiculos.get(chaveItem(i)) : null;
        itens.push({ ...(estado.varios ? { pedido: i.pedido } : {}), tipo: i.tipo, sequencia: i.sequencia, quantidade: q, ...(rastro ? { rastreabilidade: rastro } : {}), ...(veiculo ? { dados_veiculo: veiculo } : {}) });
    });
    const $forma = $m.find("#fp_forma");
    if (estado.varios && $forma.length) {
        if (d.formas_diferentes && !$forma.val()) pendencias.push({ campo: "#fp_forma", texto: "Os pedidos têm formas de pagamento diferentes: escolha a forma de pagamento da nota." });
        if ($forma.val() && !$m.find("#fp_tipo").val()) pendencias.push({ campo: "#fp_tipo", texto: "Escolha o tipo de recebimento das parcelas." });
    }
    const fp = d.frete_pagar;
    const ef = estado.frete;
    const podeFrete = !!(d.permissoes && d.permissoes.alterar_frete_pagar);
    if (fp && ef && podeFrete && ef.gerar) {
        if (!ef.fornecedor) pendencias.push({ campo: "#fp_frete_fornecedor_buscar", texto: "Conta a pagar do frete: escolha o fornecedor." });
        if (!(num(ef.valor) > 0)) pendencias.push({ campo: "#fp_frete_valor", texto: "Conta a pagar do frete: informe o valor." });
        if (!ef.vencimento) pendencias.push({ campo: "#fp_frete_vencimento", texto: "Conta a pagar do frete: informe o vencimento." });
    }
    if (!pendencias.length && !itens.some((i) => i.quantidade > 0)) pendencias.push({ campo: $m.find(".fp-qtd").first(), texto: "Informe a quantidade de pelo menos um item." });
    const corpo = {
        transacao: Number($m.find("#fp_transacao").val()) || 0,
        serie: s ? s.codigo : 0,
        itens,
        observacoes: String($m.find("#fp_observacoes").val() || "").trim(),
    };
    if (s && s.numero_editavel && numero) corpo.numero_nf = Number(numero);
    if ($setor.length) corpo.setor = Number($setor.val()) || 0;
    if (estado.plano) corpo.plano = estado.plano.codigo;
    const $sit = $m.find("#fp_atualizar_situacao");
    if ($sit.length) corpo.atualizar_situacao = $sit.is(":checked");
    // Só vai o que mudou em relação à proposta (e só quem tem a 1054.01 consegue mudar)
    if (fp && ef && podeFrete) {
        const igual = ef.gerar === !!fp.gerar && (!ef.gerar || (num(ef.fornecedor && ef.fornecedor.codigo) === num(fp.fornecedor && fp.fornecedor.codigo)
            && Math.abs(num(ef.valor) - num(fp.valor)) < 0.005 && ef.vencimento === fp.vencimento));
        if (!igual) corpo.frete_pagar = ef.gerar ? { gerar: true, fornecedor: num(ef.fornecedor && ef.fornecedor.codigo), valor: num(ef.valor), vencimento: ef.vencimento } : { gerar: false };
    }
    if (estado.varios) {
        corpo.pedidos = estado.codigos.map(Number);
        if ($forma.val()) {
            corpo.forma_pagamento = Number($forma.val());
            corpo.tipo_recebimento = Number($m.find("#fp_tipo").val()) || 0;
        }
    }
    return { corpo, pendencias };
}

async function enviar($m, estado, aoConcluir, liberarCredito) {
    if (estado.enviando) return;
    const { corpo, pendencias } = montarCorpo($m, estado);
    if (pendencias.length) {
        await Swal.fire({ icon: "warning", title: "Confira antes de faturar", html: `<ul class="text-left mb-0">${pendencias.map((x) => `<li>${escapar(x.texto)}</li>`).join("")}</ul>` });
        $(pendencias[0].campo).trigger("focus");
        return;
    }
    if (liberarCredito) corpo.liberar_credito = true;
    if (estado.confirmacoes && estado.confirmacoes.size) corpo.confirmacoes = [...estado.confirmacoes];
    estado.enviando = true;
    const $b = $m.find("#fp_faturar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Faturando…');
    const r = await api_requisicao("POST", estado.rota, corpo);
    estado.enviando = false;
    $b.prop("disabled", false).html(`<i class="fas fa-file-invoice mr-1"></i> ${rotuloBotao(estado)}`);
    if (r.ok) {
        // Primeiro o resumo da nota (e a transmissão); a tela de origem recarrega depois (a visualização recarrega a página)
        $m.modal("hide");
        const destino = await concluido(r.dados || {}, estado.variante);
        if (destino !== "navegou") aoConcluir();
        return;
    }
    const dados = r.dados || {};
    if (r.status === 409 && dados.codigo === "credito") return bloqueioCredito($m, estado, aoConcluir, dados);
    if (r.status === 409 && dados.codigo === "confirmar") return confirmar($m, estado, aoConcluir, dados, liberarCredito);
    if (r.status === 409 && dados.codigo === "previsao_viagem") return acessoNegado(dados, "Para faturar acima das viagens previstas");
    if (r.status === 403 && dados.permissao) return acessoNegado(dados, "Para trocar a conta a pagar do frete");
    const erros = Array.isArray(dados.erros) ? dados.erros : [];
    if ((r.status === 422 || r.status === 409) && erros.length) {
        return Swal.fire({ icon: "warning", title: r.status === 409 ? "Não foi possível faturar" : "Corrija antes de faturar", html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
    }
    return avisarErroApi(r, estado.variante ? "Não foi possível gravar a nota" : estado.varios ? "Não foi possível faturar os pedidos" : "Não foi possível faturar o pedido");
}

/** Confirmações pedidas pela API (viagens acima do previsto com a 031.11, FOB sem frete): pergunta e reenvia. */
async function confirmar($m, estado, aoConcluir, dados, liberarCredito) {
    const lista = Array.isArray(dados.confirmacoes) ? dados.confirmacoes : [];
    const resposta = await Swal.fire({
        icon: "question",
        title: lista.length === 1 ? escapar(lista[0].titulo || "Confirme o faturamento") : "Confirme o faturamento",
        html: lista.length === 1 ? `<p class="text-left mb-0">${escapar(lista[0].mensagem)}</p>` : `<ul class="text-left mb-0">${lista.map((x) => `<li>${escapar(x.mensagem)}</li>`).join("")}</ul>`,
        showCancelButton: true,
        confirmButtonText: "Faturar mesmo assim",
        cancelButtonText: "Voltar",
        confirmButtonColor: "#d97706",
        focusCancel: true,
    });
    if (!resposta.isConfirmed) return;
    estado.confirmacoes = new Set([...(estado.confirmacoes || []), ...lista.map((x) => x.chave)]);
    return enviar($m, estado, aoConcluir, liberarCredito);
}

/** Sem a permissão (viagens acima do previsto, conta a pagar do frete): "Acesso Negado" com o caminho para liberar. */
function acessoNegado(dados, para) {
    const erros = Array.isArray(dados.erros) && dados.erros.length ? dados.erros : [dados.message];
    const p = dados.permissao || {};
    return Swal.fire({
        icon: "warning",
        title: "Acesso Negado",
        html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>
            ${p.caminho ? `<p class="small text-left mt-3 mb-0"><b>${escapar(para)}, peça a um supervisor a permissão no caminho:</b><br>${p.caminho} &gt; Marcar ${escapar(p.nome || "")} (${escapar(p.codigo || "")})</p>` : ""}`,
        confirmButtonText: "Entendi",
    });
}

/** Venda bloqueada para o cliente: mostra os motivos; quem pode liberar (017.21 ou supervisor) libera e fatura. */
async function bloqueioCredito($m, estado, aoConcluir, dados) {
    const motivos = (dados.motivos || []).map((m) => `<li>${escapar(m)}</li>`).join("");
    const caminho = dados.permissao && dados.permissao.caminho
        ? `<p class="small text-left mt-3 mb-0"><b>Para liberar, peça a um supervisor a permissão no caminho:</b><br>${dados.permissao.caminho} &gt; Marcar ${escapar(dados.permissao.nome || "Liberar venda")} (${escapar(dados.permissao.codigo)})</p>` : "";
    const resposta = await Swal.fire({
        icon: "warning",
        title: "Venda bloqueada para este cliente",
        html: `<ul class="text-left mb-0">${motivos}</ul>${dados.pode_liberar ? `<p class="small text-left mt-3 mb-0">Você pode liberar a venda ${estado.varios ? "destes pedidos" : estado.variante ? "deste contrato" : "deste pedido"}: a liberação fica registrada no histórico.</p>` : caminho}`,
        showCancelButton: !!dados.pode_liberar,
        confirmButtonText: dados.pode_liberar ? "Liberar e faturar" : "Entendi",
        confirmButtonColor: dados.pode_liberar ? "#d97706" : "#06afa8",
        cancelButtonText: "Voltar",
        focusCancel: !!dados.pode_liberar,
    });
    if (resposta.isConfirmed && dados.pode_liberar) return enviar($m, estado, aoConcluir, true);
}

/** Nota gravada: resumo, avisos, "Transmitir agora" (automático quando a transação manda) e a oferta da guia GNRE. Também em financial/receipts/utils/faturar.js. */
export async function concluido(d, variante) {
    const nota = d.nota;
    const titulos = Array.isArray(d.titulos) ? d.titulos : [];
    const avisos = Array.isArray(d.avisos) ? d.avisos : [];
    const fiscal = d.serie && d.serie.modelo && d.serie.modelo !== "00";
    const varios = Array.isArray(d.pedidos) && d.pedidos.length > 1;
    // Antecipação do pedido ainda sem a nota de débito (Reforma Tributária): a API avisa e a tela leva às notas de débito
    const antecipacaoSemNota = avisos.some((a) => /sem a nota de débito/i.test(String(a)));
    const titulo = variante ? variante.concluido : varios ? `${d.pedidos.length} pedidos faturados` : "Pedido faturado";
    const html = `
        <p class="mb-2">Nota <b>${escapar(d.serie ? d.serie.nome : "")}-${escapar(d.numero)}</b> gravada, total <b>${moeda(d.total)}</b>.</p>
        ${varios ? `<p class="small text-left mb-2">Pedidos: ${d.pedidos.map((x) => `${escapar(x.pedido)} (${x.situacao === "FI" ? "faturado" : x.situacao === "FP" ? "faturado em parte" : escapar(x.situacao)})`).join(", ")}.</p>` : ""}
        ${d.frete_pagar ? `<p class="small text-left mb-2">Conta a pagar do frete: título ${escapar(d.frete_pagar.titulo)}, ${moeda(d.frete_pagar.valor)}, vencimento ${dataBr(d.frete_pagar.vencimento)}.</p>` : ""}
        ${titulos.length ? `<p class="small text-left mb-2">${titulos.length} título(s) a receber: ${titulos.map((t) => `${escapar(t.documento)} ${moeda(t.valor)}${t.responsavel ? " (responsável)" : ""}`).join("; ")}.</p>` : ""}
        ${avisos.length ? `<div class="text-left small"><b>Confira:</b><ul class="mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul></div>` : ""}
        ${antecipacaoSemNota ? `<p class="small text-left mt-2 mb-0"><a href="${base()}/sales/nota_debito_antecipacao" target="_blank" rel="noopener"><i class="fas fa-file-invoice-dollar mr-1"></i>Abrir as notas de débito de antecipações</a></p>` : ""}`;
    if (fiscal && d.transmitir_automatico) {
        await Swal.fire({ icon: "success", title: titulo, html, confirmButtonText: "Transmitir" });
        return await transmitir(nota);
    }
    const r = await Swal.fire({
        icon: avisos.length ? "warning" : "success",
        title: titulo,
        html,
        showDenyButton: true,
        showCancelButton: !!fiscal,
        confirmButtonText: fiscal ? "Transmitir agora" : "Abrir a nota",
        denyButtonText: fiscal ? "Abrir a nota" : "Fechar",
        cancelButtonText: "Depois",
        confirmButtonColor: "#1e1d3f",
        denyButtonColor: "#6c757d",
    });
    if (r.isConfirmed && fiscal) return await transmitir(nota);
    await oferecerGnre([nota]);
    if ((r.isConfirmed && !fiscal) || (r.isDenied && fiscal)) return abrirNota(nota);
}

function abrirNota(nota) {
    window.location.href = `${base()}/financial/billings/view/${encodeURIComponent(nota)}`;
    return "navegou";
}

/** Transmite pelo mesmo caminho do Gerenciador de faturamentos (POST /faturamentos/transmitir, 033.20). */
async function transmitir(nota) {
    Swal.fire({ title: "Transmitindo a nota…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const r = await api_requisicao("POST", "/faturamentos/transmitir", { nota_fiscal_id: nota, xml: false, pdf: false, email: false });
    if (!r.ok) return await avisarErroApi(r, "Não foi possível transmitir a nota");
    const resposta = r.dados || {};
    if (resposta.erro) {
        return await Swal.fire({ icon: "error", title: "A nota não foi autorizada", html: `${escapar(resposta.mensagem || "")}<p class="small mt-2 mb-0">A nota continua gravada: corrija e transmita de novo pelo Gerenciador de faturamentos.</p>`, confirmButtonText: "Abrir a nota" })
            .then((x) => (x.isConfirmed ? abrirNota(nota) : undefined));
    }
    Swal.close();
    toastr["success"](`Nota ${nota} transmitida.`, "Sucesso");
    await oferecerGnre([nota]);
}
