/*
 * Previsão de viagem do orçamento (chamado 51693; decisões de 18/12/2026). Card #card_previsao_viagem de sales/budget.
 *   - distância (km da cidade de entrega do cliente, editável), modalidade (CIF, FOB, Outro), com ou sem CT-e;
 *   - "Calcular pela rota": com a chave do Google Maps na empresa (parâmetro da empresa), a API consulta a distância de
 *     carro do endereço da empresa até o de entrega (GET /pedidos_venda/previsao_viagem/rota) e preenche o km;
 *   - produtos: viagens com casas decimais pela capacidade cadastrada no produto por tipo de veículo (o veículo de cada
 *     produto pode ser trocado); viagens por veículo: a soma arredondada para cima, editável só para mais;
 *   - pagamento do frete (forma de pagamento ou parcelas personalizadas) e observações.
 * O cálculo é da API (POST /pedidos_venda/previsao_viagem/calcular), refeito a cada mudança na previsão ou nos produtos
 * do orçamento. A gravação vai junto com o orçamento (window.previsaoViagem.corpo(), em pages/sales_new.js). No CIF o
 * frete entra no unitário dos produtos ao gravar (a tela mostra o unitário sem frete); no FOB e no Outro, o total vai
 * para o valor do frete. window.previsaoViagem.ajustarEntrada() põe o frete no cálculo dos impostos da tela, para o
 * total e as parcelas baterem com o que a API grava.
 * Sem a 017.80 o card aparece só para consulta (o clique avisa a permissão) e a previsão gravada continua valendo.
 */

const $card = $("#card_previsao_viagem");

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v) => {
    if (typeof v === "number") return Number.isFinite(v) ? v : 0;
    const s = String(v ?? "").trim();
    if (!s) return 0;
    const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
    return Number.isFinite(n) ? n : 0;
};
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtd = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas });
const dataBr = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const MODALIDADES = { CIF: "CIF (frete junto com o produto)", FOB: "FOB (frete separado)", OUTRO: "Outro" };
const FRETE_DA_MODALIDADE = { CIF: "C", FOB: "F", OUTRO: "T" };

if ($card.length) iniciar();

function iniciar() {
    const somenteVer = $card.data("ver") === 1 || $card.data("ver") === "1";
    const permitido = $card.data("permitido") === 1 || $card.data("permitido") === "1";
    const avisoPermissao = $card.data("aviso-previsao") || "";
    const gravada = $card.data("previsao") || null;
    const comCte = $card.data("com-cte") !== 0 && $card.data("com-cte") !== "0";
    const podeEditar = !somenteVer && permitido && $("#modo_edicao").val() !== "dados_gerais";

    const estado = {
        ligada: !!(gravada && gravada.viagens && gravada.viagens.length),
        existia: !!(gravada && gravada.viagens && gravada.viagens.length),
        km: gravada ? num(gravada.km) : 0,
        kmCidade: null,
        // Rota do Google Maps: empresas já conferidas (filial → tem a chave?) e a última rota calculada
        rotaFiliais: new Map(),
        rota: null,
        modalidade: gravada ? gravada.modalidade : "CIF",
        com_cte: gravada ? gravada.com_cte : "N",
        veiculo_menor: true,
        escolhas: {},
        // Viagens corrigidas pela tela (tipo → quantidade); null = a sugestão
        viagens: gravada && gravada.viagens && gravada.viagens.length ? Object.fromEntries(gravada.viagens.map((v) => [v.tipo, num(v.quantidade)])) : null,
        dados: {
            forma_pagamento_id: gravada && gravada.forma_pagamento ? gravada.forma_pagamento.codigo : "",
            forma_pagamento_nome: gravada && gravada.forma_pagamento ? gravada.forma_pagamento.descricao : "",
            data_base: gravada ? gravada.data_base : "DATA_CADASTRO",
            quantidade_parcelas: gravada ? gravada.quantidade_parcelas : 1,
            dias_primeira: gravada ? gravada.dias_primeira : 0,
            formato: gravada ? gravada.formato : "INTERVALO_PARCELAS",
            dia_intervalo: gravada ? gravada.dia_intervalo : 0,
            tipo_recebimento_id: gravada && gravada.parcelas && gravada.parcelas[0] ? gravada.parcelas[0].tipo_recebimento : "",
        },
        observacoes: gravada ? gravada.observacoes : "",
        resultado: null,
        // Total do frete que vale enquanto o cálculo não volta (e sempre, para quem só consulta): o gravado
        valorTotal: gravada ? num(gravada.valor_total) : 0,
        erros: [],
        formas: [],
        recebimentos: [],
        primeiraCarga: true,
    };

    // ---------- Montagem ----------

    $card.find(".card-body").html(`
        <div class="d-flex flex-wrap align-items-center justify-content-between mb-2" style="gap: .5rem">
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="pv_ligada" ${estado.ligada ? "checked" : ""} ${podeEditar ? "" : "disabled"}>
                <label class="custom-control-label" for="pv_ligada">Calcular o frete pela previsão de viagem</label>
            </div>
            <span class="text-muted small" id="pv_resumo"></span>
        </div>
        <div id="pv_conteudo" ${estado.ligada ? "" : "hidden"}>
            <div class="row">
                <div class="col-6 col-md-3">
                    <div class="form-group">
                        <label for="pv_km" class="obrigatorio">Distância (km)</label>
                        <input type="text" inputmode="decimal" class="form-control" id="pv_km" value="${estado.km ? qtd(estado.km) : ""}" ${podeEditar ? "" : "disabled"}>
                        <small class="ajuda" id="pv_km_cidade"></small>
                        <div id="pv_rota_area" hidden>
                            <button type="button" class="btn btn-sm btn-outline-secondary mt-1" id="pv_calcular_rota" title="Distância de carro do endereço da empresa até o de entrega, pelo Google Maps">
                                <i class="fas fa-route mr-1" aria-hidden="true"></i>Calcular pela rota
                            </button>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-md-5">
                    <div class="form-group">
                        <label for="pv_modalidade">Modalidade do frete</label>
                        <select class="form-control" id="pv_modalidade" data-segmentos ${podeEditar ? "" : "disabled"}>
                            ${Object.entries(MODALIDADES).map(([k, t]) => `<option value="${k}" data-rotulo="${k === "OUTRO" ? "Outro" : k}" ${estado.modalidade === k ? "selected" : ""}>${t}</option>`).join("")}
                        </select>
                        <small class="ajuda d-block mt-1" id="pv_modalidade_ajuda"></small>
                    </div>
                </div>
                <div class="col-6 col-md-4 ${comCte ? "" : "d-none"}">
                    <div class="form-group">
                        <label for="pv_cte">CT-e</label>
                        <select class="form-control" id="pv_cte" data-segmentos ${podeEditar ? "" : "disabled"}>
                            <option value="N" data-rotulo="Sem CT-e" ${estado.com_cte !== "S" ? "selected" : ""}>Sem CT-e</option>
                            <option value="S" data-rotulo="Com CT-e" ${estado.com_cte === "S" ? "selected" : ""}>Com CT-e</option>
                        </select>
                    </div>
                </div>
            </div>

            <h3 class="h6 mt-2">Produtos</h3>
            <div class="table-responsive">
                <table class="table table-sm grid-padrao mb-1">
                    <thead><tr><th style="min-width: 160px">Produto</th><th class="text-right">Quantidade</th><th>Veículo</th><th class="text-right">Por viagem</th><th class="text-right">Viagens</th></tr></thead>
                    <tbody id="pv_produtos"></tbody>
                </table>
            </div>
            <div id="pv_sem_capacidade"></div>

            <div class="d-flex flex-wrap align-items-center justify-content-between mt-3" style="gap: .5rem">
                <h3 class="h6 mb-0">Viagens por veículo</h3>
                <div class="custom-control custom-checkbox">
                    <input type="checkbox" class="custom-control-input" id="pv_veiculo_menor" checked ${podeEditar ? "" : "disabled"}>
                    <label class="custom-control-label" for="pv_veiculo_menor">Levar a sobra num veículo menor quando couber</label>
                </div>
            </div>
            <div class="table-responsive mt-1">
                <table class="table table-sm grid-padrao mb-1">
                    <thead><tr><th>Veículo</th><th class="text-right">Calculado</th><th class="text-right" style="width: 120px">Viagens</th><th class="text-right">Valor da viagem</th><th class="text-right">Total</th></tr></thead>
                    <tbody id="pv_viagens"></tbody>
                    <tfoot><tr><th colspan="2">Total</th><th class="text-right" id="pv_total_viagens"></th><th></th><th class="text-right" id="pv_total_valor"></th></tr></tfoot>
                </table>
            </div>
            <div class="d-flex flex-wrap justify-content-between align-items-start" style="gap: .5rem">
                <small class="ajuda">A quantidade de viagens pode ser corrigida só para mais. Valor da viagem = distância × valor por km do tipo de veículo.</small>
                <button type="button" class="btn btn-sm btn-outline-secondary" id="pv_restaurar" ${podeEditar ? "" : "disabled"}><i class="fas fa-undo"></i> Usar a sugestão</button>
            </div>
            <div id="pv_erros" class="mt-2"></div>

            <h3 class="h6 mt-3">Pagamento do frete</h3>
            <div class="row">
                <div class="col-12 col-md-6">
                    <div class="form-group">
                        <label for="pv_forma">Forma de pagamento</label>
                        <select class="form-control" id="pv_forma" ${podeEditar ? "" : "disabled"}><option value="">Personalizada</option></select>
                    </div>
                </div>
                <div class="col-12 col-md-6">
                    <div class="form-group">
                        <label for="pv_recebimento">Tipo de recebimento</label>
                        <select class="form-control" id="pv_recebimento" ${podeEditar ? "" : "disabled"}><option value="">Padrão da empresa</option></select>
                    </div>
                </div>
                <div class="col-12 col-md-6">
                    <div class="form-group">
                        <label for="pv_data_base">Contar a partir</label>
                        <select class="form-control" id="pv_data_base" data-segmentos ${podeEditar ? "" : "disabled"}>
                            <option value="DATA_CADASTRO" data-rotulo="Da data do orçamento">Da data do orçamento</option>
                            <option value="DATA_PREVISAO_ENTREGA" data-rotulo="Da previsão de entrega">Da previsão de entrega</option>
                        </select>
                    </div>
                </div>
            </div>
            <div class="row" id="pv_personalizada">
                <div class="col-6 col-md-3"><div class="form-group"><label for="pv_parcelas">Parcelas</label><input type="number" min="1" max="120" class="form-control" id="pv_parcelas" ${podeEditar ? "" : "disabled"}></div></div>
                <div class="col-6 col-md-3"><div class="form-group"><label for="pv_dias">1ª parcela em</label><input type="number" min="0" class="form-control" id="pv_dias" ${podeEditar ? "" : "disabled"}><small class="ajuda" id="pv_dias_ajuda">dias</small></div></div>
                <div class="col-12 col-md-3"><div class="form-group"><label for="pv_formato">Vencimentos</label>
                    <select class="form-control" id="pv_formato" ${podeEditar ? "" : "disabled"}>
                        <option value="INTERVALO_PARCELAS">A cada X dias</option>
                        <option value="DIA_VENCIMENTO">Todo dia X do mês</option>
                    </select></div></div>
                <div class="col-6 col-md-3"><div class="form-group"><label for="pv_intervalo" id="pv_intervalo_rotulo">Intervalo (dias)</label><input type="number" min="0" class="form-control" id="pv_intervalo" ${podeEditar ? "" : "disabled"}></div></div>
            </div>
            <div class="table-responsive">
                <table class="table table-sm grid-padrao mb-1">
                    <thead><tr><th>Parcela</th><th>Vencimento</th><th>Tipo de recebimento</th><th class="text-right">Valor</th></tr></thead>
                    <tbody id="pv_parcelas_lista"></tbody>
                </table>
            </div>
            <div id="pv_avisos_parcelas"></div>

            <div class="form-group mt-3">
                <label for="pv_obs">Observações do frete</label>
                <textarea class="form-control" id="pv_obs" rows="2" ${podeEditar ? "" : "disabled"}>${esc(estado.observacoes)}</textarea>
            </div>
        </div>`);

    $("#pv_data_base").val(estado.dados.data_base || "DATA_CADASTRO");
    $("#pv_parcelas").val(estado.dados.quantidade_parcelas || 1);
    $("#pv_dias").val(estado.dados.dias_primeira || 0);
    $("#pv_formato").val(estado.dados.formato || "INTERVALO_PARCELAS");
    $("#pv_intervalo").val(estado.dados.dia_intervalo || 0);
    if (typeof window.iniciarSegmentos === "function") window.iniciarSegmentos($card[0]);

    // Sem a 017.80: o card fica visível, o clique avisa o caminho da permissão (a previsão gravada continua valendo)
    if (!somenteVer && !permitido && avisoPermissao) {
        $card.find(".card-body").addClass("bloqueio-permissao-clique").on("click", (e) => {
            if ($(e.target).closest("a.card-header-link").length) return;
            Swal.fire({ icon: "warning", title: "Acesso Negado", html: avisoPermissao });
        });
    }

    // ---------- Listas (formas de pagamento e tipos de recebimento) ----------

    const lista = (r) => (Array.isArray(r) ? r : (r && Array.isArray(r.data) ? r.data : []));
    const obter = (url) => fetch(api_url + url, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    Promise.all([obter("/forma_pagamento/?ativo=S&limit=-1&ordem=" + encodeURIComponent('[{"campo":"descricao","ordem":"asc"}]')), obter("/tipo_recebimento/?ativo=S&limit=-1")]).then(([formas, recebimentos]) => {
        estado.formas = lista(formas);
        estado.recebimentos = lista(recebimentos);
        const $f = $("#pv_forma");
        estado.formas.forEach((f) => $f.append(`<option value="${esc(f.codigo)}">${esc(f.codigo)} - ${esc(f.descricao)}</option>`));
        if (estado.dados.forma_pagamento_id && !estado.formas.some((f) => String(f.codigo) === String(estado.dados.forma_pagamento_id))) {
            $f.append(`<option value="${esc(estado.dados.forma_pagamento_id)}">${esc(estado.dados.forma_pagamento_id)} - ${esc(estado.dados.forma_pagamento_nome)} (inativa)</option>`);
        }
        $f.val(String(estado.dados.forma_pagamento_id || ""));
        const $r = $("#pv_recebimento");
        estado.recebimentos.forEach((r) => $r.append(`<option value="${esc(r.codigo)}">${esc(r.codigo)} - ${esc(r.nome || r.descricao || "")}</option>`));
        $r.val(String(estado.dados.tipo_recebimento_id || ""));
        mostrarPersonalizada();
    });

    function mostrarPersonalizada() {
        const personalizada = !$("#pv_forma").val();
        $("#pv_personalizada").prop("hidden", !personalizada);
        const diaFixo = $("#pv_formato").val() === "DIA_VENCIMENTO";
        $("#pv_intervalo_rotulo").text(diaFixo ? "Dia do vencimento" : "Intervalo (dias)");
        $("#pv_dias_ajuda").text(diaFixo ? "meses depois" : "dias depois");
    }

    // ---------- Leitura da tela ----------

    const produtosDoOrcamento = () => {
        const ids = $(".produtos_id");
        const qtds = $(".produtos_qtd");
        const itens = [];
        for (let i = 0; i < ids.length; i++) {
            if (!ids[i].value) continue;
            itens.push({ produto: ids[i].value, quantidade: num(qtds[i] && qtds[i].innerText) });
        }
        return itens;
    };

    function lerCampos() {
        estado.km = num($("#pv_km").val());
        estado.modalidade = $("#pv_modalidade").val() || "CIF";
        estado.com_cte = $("#pv_cte").val() === "S" ? "S" : "N";
        estado.veiculo_menor = $("#pv_veiculo_menor").is(":checked");
        estado.dados = {
            ...estado.dados,
            forma_pagamento_id: $("#pv_forma").val() || "",
            tipo_recebimento_id: $("#pv_recebimento").val() || "",
            data_base: $("#pv_data_base").val() || "DATA_CADASTRO",
            quantidade_parcelas: parseInt($("#pv_parcelas").val(), 10) || 1,
            dias_primeira: parseInt($("#pv_dias").val(), 10) || 0,
            formato: $("#pv_formato").val() || "INTERVALO_PARCELAS",
            dia_intervalo: parseInt($("#pv_intervalo").val(), 10) || 0,
        };
        estado.observacoes = $("#pv_obs").val() || "";
    }

    const ligada = () => estado.ligada;

    // ---------- Cálculo (API) ----------

    let agendado = null;
    let pedido = 0;
    function agendar() {
        if (!ligada()) return atualizarFrete();
        clearTimeout(agendado);
        agendado = setTimeout(calcular, 400);
    }

    async function calcular() {
        const produtos = produtosDoOrcamento();
        const meu = ++pedido;
        const corpo = {
            produtos, km: estado.km, escolhas: estado.escolhas, veiculo_menor: estado.veiculo_menor ? "S" : "N",
            viagens: estado.viagens ? Object.entries(estado.viagens).map(([tipo, quantidade]) => ({ tipo: Number(tipo), quantidade })) : null,
            dados: estado.dados, filial: $("#filial_id").val() || 0, data_cadastro: $("#data_cadastro").val() || "", previsao_entrega: $("#previsao_entrega").val() || "",
        };
        try {
            const r = await fetch(api_url + "/pedidos_venda/previsao_viagem/calcular", { method: "POST", headers, body: JSON.stringify(corpo) });
            const dados = await r.json().catch(() => null);
            if (meu !== pedido) return;
            if (!r.ok || !dados) {
                estado.resultado = null;
                estado.erros = [(dados && dados.message) || "Não foi possível calcular a previsão de viagem agora."];
            } else {
                // Ao abrir: o veículo de cada produto segue a previsão gravada (o tipo gravado que o produto aceita)
                if (estado.primeiraCarga && estado.viagens) {
                    let mudou = false;
                    for (const item of dados.sugestao.itens) {
                        if (estado.viagens[item.tipo]) continue;
                        const gravado = item.opcoes.find((o) => estado.viagens[o.tipo]);
                        if (gravado) { estado.escolhas[item.produto] = gravado.tipo; mudou = true; }
                    }
                    estado.primeiraCarga = false;
                    if (mudou) return calcular();
                }
                estado.primeiraCarga = false;
                estado.resultado = dados;
                estado.erros = dados.erros || [];
                estado.valorTotal = num(dados.valor_total);
            }
        } catch (e) {
            if (meu !== pedido) return;
            estado.resultado = null;
            estado.erros = ["Não foi possível calcular a previsão de viagem agora."];
        }
        desenhar();
        atualizarFrete();
    }

    // ---------- Desenho ----------

    function desenhar() {
        const r = estado.resultado;
        const $p = $("#pv_produtos").empty();
        const $v = $("#pv_viagens").empty();
        if (!r) {
            $p.html('<tr><td colspan="5" class="text-muted">Inclua os produtos e informe a distância para calcular.</td></tr>');
        } else {
            if (!r.sugestao.itens.length) $p.html('<tr><td colspan="5" class="text-muted">Nenhum produto com capacidade por tipo de veículo cadastrada.</td></tr>');
            for (const i of r.sugestao.itens) {
                const opcoes = i.opcoes.map((o) => `<option value="${o.tipo}" ${o.tipo === i.tipo ? "selected" : ""}>${esc(o.descricao)}</option>`).join("");
                $p.append(`<tr>
                    <td><span class="grid-titulo">${esc(i.descricao || "Produto " + i.produto)}</span><span class="grid-subtitulo">Cód. ${esc(i.produto)}</span></td>
                    <td class="text-right grid-numero">${qtd(i.quantidade, 3)}</td>
                    <td style="min-width: 140px"><select class="form-control form-control-sm pv-escolha" data-produto="${i.produto}" aria-label="Veículo do produto ${esc(i.produto)}" ${podeEditar && i.opcoes.length > 1 ? "" : "disabled"}>${opcoes}</select></td>
                    <td class="text-right grid-numero">${qtd(i.capacidade, 3)}</td>
                    <td class="text-right grid-numero"><strong>${qtd(i.viagens)}</strong></td>
                </tr>`);
            }
            const calculado = new Map(r.sugestao.tipos.map((t) => [t.tipo, t]));
            for (const v of r.viagens) {
                const s = calculado.get(v.tipo);
                const minimo = s ? s.minimo : 0;
                $v.append(`<tr>
                    <td>${esc(v.descricao)}${s && s.sobra_de ? ' <span class="badge badge-light border">sobra</span>' : ""}</td>
                    <td class="text-right grid-numero">${s ? qtd(s.viagens_calculadas) : "—"}</td>
                    <td class="text-right"><input type="number" class="form-control form-control-sm text-right pv-viagens" data-tipo="${v.tipo}" min="${minimo}" step="1" value="${v.quantidade}" aria-label="Viagens de ${esc(v.descricao)}" ${podeEditar ? "" : "disabled"}></td>
                    <td class="text-right grid-numero">R$ ${moeda(v.valor_viagem)}</td>
                    <td class="text-right grid-numero">R$ ${moeda(v.valor_total)}</td>
                </tr>`);
            }
            if (!r.viagens.length) $v.html('<tr><td colspan="5" class="text-muted">Sem viagens.</td></tr>');
        }
        $("#pv_total_viagens").text(r ? qtd(r.total_viagens) : "");
        $("#pv_total_valor").text(r ? "R$ " + moeda(r.valor_total) : "");

        const sem = r ? r.sugestao.sem_capacidade : [];
        $("#pv_sem_capacidade").html(sem.length ? `<div class="campo-alerta">Sem capacidade por tipo de veículo cadastrada (ficam fora das viagens; o frete CIF é rateado em todos os produtos): ${sem.map((s) => esc(s.descricao || "Produto " + s.produto)).join(", ")}. Cadastre em Cadastros &gt; Produtos &gt; Capacidade por tipo de veículo.</div>` : "");
        $("#pv_erros").html(estado.erros.length ? `<div class="campo-alerta">${estado.erros.map(esc).join("<br>")}</div>` : "");

        const parcelas = r ? r.parcelas : [];
        const nomeRec = (c) => { const x = estado.recebimentos.find((t) => String(t.codigo) === String(c)); return x ? `${x.codigo} - ${x.nome || x.descricao || ""}` : (c ? String(c) : ""); };
        $("#pv_parcelas_lista").html(parcelas.length ? parcelas.map((p) => `<tr><td>${p.parcela}</td><td>${dataBr(p.vencimento)}</td><td>${esc(nomeRec(p.tipo_recebimento))}</td><td class="text-right grid-numero">R$ ${moeda(p.valor)}</td></tr>`).join("")
            : '<tr><td colspan="4" class="text-muted">Sem parcelas (frete sem valor).</td></tr>');
        $("#pv_avisos_parcelas").html(r && r.avisos_parcelas && r.avisos_parcelas.length ? `<div class="campo-alerta">${r.avisos_parcelas.map(esc).join("<br>")}</div>` : "");
        resumo();
    }

    function resumo() {
        const r = estado.resultado;
        if (!ligada()) { $("#pv_resumo").text(estado.existia ? "A previsão será removida ao salvar." : ""); return; }
        const viagens = r ? r.total_viagens : (gravada ? gravada.total_viagens : 0);
        $("#pv_resumo").text(`${qtd(viagens)} viage${viagens === 1 ? "m" : "ns"} · R$ ${moeda(estado.valorTotal)} · ${estado.modalidade === "OUTRO" ? "Outro" : estado.modalidade}`);
        const ajuda = { CIF: "O frete é rateado no unitário dos produtos ao salvar (a impressão CIF mostra o produto com o frete).", FOB: "O total vai para o valor do frete do orçamento, separado dos produtos.", OUTRO: "O total vai para o valor do frete; a modalidade fica por conta de terceiros." };
        $("#pv_modalidade_ajuda").text(ajuda[estado.modalidade] || "");
    }

    // ---------- Frete do orçamento (FOB/Outro no valor do frete; CIF nos impostos) ----------

    function atualizarFrete() {
        const $frete = $("#frete");
        const $valor = $("#valor_frete");
        if (ligada() && !somenteVer) {
            $frete.val(FRETE_DA_MODALIDADE[estado.modalidade] || "C").prop("disabled", true);
            $valor.val(moeda(estado.modalidade === "CIF" ? 0 : estado.valorTotal)).prop("readonly", true);
        } else if (!somenteVer && $frete.prop("disabled")) {
            $frete.prop("disabled", false);
            $valor.prop("readonly", false);
        }
        resumo();
        // Total geral e impostos da tela de novo (o change do valor do frete chama SomaFreteSeguro → TotalGeral; o
        // cálculo dos impostos usa ajustarEntrada)
        if (!somenteVer) $valor.trigger("change");
    }

    // ---------- Eventos ----------

    $("#pv_ligada").on("change", function () {
        estado.ligada = $(this).is(":checked");
        $("#pv_conteudo").prop("hidden", !estado.ligada);
        if (estado.ligada) {
            if (!estado.km && estado.kmCidade) $("#pv_km").val(qtd(estado.kmCidade.km));
            lerCampos();
            agendar();
        } else {
            atualizarFrete();
        }
    });
    $card.on("change", "#pv_km, #pv_modalidade, #pv_cte, #pv_veiculo_menor, #pv_forma, #pv_recebimento, #pv_data_base, #pv_parcelas, #pv_dias, #pv_formato, #pv_intervalo", () => {
        mostrarPersonalizada();
        lerCampos();
        agendar();
    });
    $card.on("input", "#pv_obs", () => lerCampos());
    $card.on("change", ".pv-escolha", function () {
        estado.escolhas[$(this).data("produto")] = Number($(this).val());
        estado.viagens = null; // outra composição: volta para a sugestão
        agendar();
    });
    $card.on("change", ".pv-viagens", function () {
        const minimo = Number($(this).attr("min")) || 0;
        let v = Math.floor(num($(this).val()));
        if (v < minimo) {
            v = minimo;
            toastr["warning"](`O mínimo é ${minimo} viage${minimo === 1 ? "m" : "ns"}: a quantidade só pode ser corrigida para mais.`);
        }
        $(this).val(v);
        estado.viagens = Object.fromEntries($(".pv-viagens").map(function () { return [[$(this).data("tipo"), Math.floor(num($(this).val()))]]; }).get());
        agendar();
    });
    $("#pv_restaurar").on("click", () => { estado.viagens = null; estado.escolhas = {}; agendar(); });

    // Produtos do orçamento mudaram (incluir, editar, excluir): refaz a previsão (era o defeito do desktop no chamado)
    const tbody = document.getElementById("datatable-produtos");
    if (tbody && !somenteVer) {
        let ultimo = JSON.stringify(produtosDoOrcamento());
        new MutationObserver(() => {
            const agora = JSON.stringify(produtosDoOrcamento());
            if (agora === ultimo) return;
            ultimo = agora;
            if (ligada()) agendar(); else atualizarFrete();
        }).observe(tbody, { childList: true, subtree: true, characterData: true });
    }

    // Distância da cidade de entrega do cliente (preenche o km vazio, como o desktop)
    async function carregarKmCidade() {
        const cliente = $("#cliente_id").val();
        if (!cliente) return;
        const r = await fetch(api_url + "/pedidos_venda/previsao_viagem/km?cliente=" + encodeURIComponent(cliente), { headers }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
        estado.kmCidade = r && r.cidade ? r : null;
        $("#pv_km_cidade").html(estado.kmCidade
            ? `${esc(estado.kmCidade.cidade)}/${esc(estado.kmCidade.uf)}: ${qtd(estado.kmCidade.km)} km no cadastro da cidade${podeEditar ? ` · <a href="javascript:void(0)" id="pv_usar_km">usar</a>` : ""}`
            : "Cidade de entrega sem distância cadastrada (Cadastros &gt; Localidades).");
        if (podeEditar && ligada() && !estado.km && estado.kmCidade && estado.kmCidade.km > 0) {
            $("#pv_km").val(qtd(estado.kmCidade.km));
            lerCampos();
            agendar();
        }
    }
    $card.on("click", "#pv_usar_km", () => { if (estado.kmCidade) { $("#pv_km").val(qtd(estado.kmCidade.km)).trigger("change"); } });
    $("#cliente_id").on("change", carregarKmCidade);
    carregarKmCidade();

    // ---------- Distância pela rota (Google Maps) ----------
    // A rota usada fica numa linha inteira abaixo da distância (a coluna do km é estreita)
    $("#pv_conteudo > .row").first().after('<small class="ajuda d-block mb-3" id="pv_rota_info" aria-live="polite"></small>');
    // O botão só aparece quando a empresa do orçamento tem a chave do Google Maps (integração desligada = some).
    // Sem a 017.80 ele continua visível e o clique avisa a permissão (pelo bloqueio do card).
    const filialAtual = () => String($("#filial_id").val() || "");
    async function conferirRota() {
        const filial = filialAtual();
        if (somenteVer || (!podeEditar && permitido)) { $("#pv_rota_area").prop("hidden", true); return; }
        if (!filial) { $("#pv_rota_area").prop("hidden", true); return; }
        if (!estado.rotaFiliais.has(filial)) {
            estado.rotaFiliais.set(filial, null);
            const r = await fetch(api_url + "/pedidos_venda/previsao_viagem/situacao?filial=" + encodeURIComponent(filial), { headers })
                .then((x) => (x.ok ? x.json() : null)).catch(() => null);
            estado.rotaFiliais.set(filial, !!(r && r.rota));
        }
        if (filial !== filialAtual()) return;
        $("#pv_rota_area").prop("hidden", !estado.rotaFiliais.get(filial));
    }
    function mostrarRota() {
        const r = estado.rota;
        if (!r) { $("#pv_rota_info").html(""); return; }
        const fontes = { orcamento: "entrega do orçamento", entrega: "endereço de entrega do cliente", principal: "endereço do cliente" };
        const horas = r.duracao_min >= 60 ? `${Math.floor(r.duracao_min / 60)} h ${String(r.duracao_min % 60).padStart(2, "0")} min` : `${r.duracao_min} min`;
        $("#pv_rota_info").html(`Rota: ${qtd(r.km, 1)} km (só ida, cerca de ${horas}) de ${esc(r.origem.texto)} até ${esc(r.destino.texto)} (${fontes[r.destino.fonte] || "entrega"})`
            + ` · <a href="${esc(r.link)}" target="_blank" rel="noopener">ver no mapa</a>`);
    }
    $card.on("click", "#pv_calcular_rota", async function () {
        if (!podeEditar) return; // sem a 017.80 o bloqueio do card mostra o aviso
        const cliente = $("#cliente_id").val();
        if (!cliente) { Swal.fire({ icon: "info", title: "Escolha o cliente", text: "A rota vai do endereço da empresa até o de entrega do cliente." }); return; }
        const $b = $(this).prop("disabled", true);
        $("#pv_rota_info").text("Consultando o Google Maps...");
        try {
            const q = new URLSearchParams({ filial: filialAtual(), cliente, orcamento: $("#codigo").val() || "" });
            const resp = await fetch(api_url + "/pedidos_venda/previsao_viagem/rota?" + q.toString(), { headers });
            const r = await resp.json().catch(() => ({}));
            if (!resp.ok) {
                estado.rota = null;
                $("#pv_rota_info").html("");
                Swal.fire({ icon: resp.status === 403 ? "warning" : "error", title: resp.status === 403 ? "Acesso Negado" : "Não foi possível calcular a rota", text: r.message || "Tente de novo ou informe o km." });
                return;
            }
            estado.rota = r;
            mostrarRota();
            $("#pv_km").val(qtd(r.km, 1)).trigger("change");
        } finally {
            $b.prop("disabled", false);
        }
    });
    $("#filial_id").on("change", conferirRota);
    // A empresa é trocada pela busca sem disparar "change": confere de novo ao chegar no card
    $card.on("mouseenter focusin", () => { if ($("#pv_rota_area").data("filial") !== filialAtual()) { $("#pv_rota_area").data("filial", filialAtual()); conferirRota(); } });
    conferirRota();

    // ---------- Interface com o restante do formulário ----------

    window.previsaoViagem = {
        /** Campos do corpo da gravação: { previsao_viagem } (null apaga) ou {} quando a tela não muda a previsão. */
        corpo() {
            if (!podeEditar) return {};
            if (!ligada()) return estado.existia ? { previsao_viagem: null } : {};
            lerCampos();
            const r = estado.resultado;
            return {
                previsao_viagem: {
                    km: estado.km, modalidade: estado.modalidade, com_cte: estado.com_cte, veiculo_menor: estado.veiculo_menor ? "S" : "N",
                    escolhas: estado.escolhas,
                    viagens: (r ? r.viagens : []).map((v) => ({ tipo: v.tipo, quantidade: v.quantidade })),
                    ...estado.dados, observacoes: estado.observacoes,
                },
            };
        },
        /** Pendências que impedem salvar (mostradas antes de mandar; a API confere de novo). */
        pendencias() {
            if (!podeEditar || !ligada()) return [];
            const p = [];
            if (!(estado.km > 0)) p.push("Informe a distância (km) da previsão de viagem.");
            if (estado.resultado && !estado.resultado.viagens.length) p.push("A previsão de viagem não tem viagens: cadastre a capacidade dos produtos por tipo de veículo.");
            return p.concat(estado.erros);
        },
        /** Frete CIF que entra nos produtos (para o total sem impostos da tela). */
        freteCif: () => (ligada() && estado.modalidade === "CIF" ? estado.valorTotal : 0),
        /**
         * Entrada do POST /fiscal/impostos com o frete como a API grava: no CIF, rateado no unitário dos produtos
         * (proporcional ao total bruto; o último leva a diferença).
         */
        ajustarEntrada(entrada) {
            const total = this.freteCif();
            if (!entrada || !total || !entrada.produtos || !entrada.produtos.length) return entrada;
            const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
            const r7 = (v) => Math.round(v * 1e7) / 1e7;
            const brutos = entrada.produtos.map((p) => r2(num(p.quantidade) * num(p.valor_unitario)));
            const base = brutos.reduce((s, b) => s + b, 0);
            let rateado = 0;
            entrada.produtos.forEach((p, n) => {
                let parte;
                if (n === entrada.produtos.length - 1) parte = r2(total - rateado);
                else { parte = base > 0 ? r2(total * (brutos[n] / base)) : r2(total / entrada.produtos.length); rateado = r2(rateado + parte); }
                if (num(p.quantidade) > 0) p.valor_unitario = r7(num(p.valor_unitario) + r7(parte / num(p.quantidade)));
            });
            return entrada;
        },
    };

    // Primeira carga
    if (somenteVer || !podeEditar) {
        // Só consulta: mostra o gravado sem recalcular viagens (o cálculo mostraria a sugestão de hoje)
        if (estado.ligada) mostrarGravada();
        atualizarFrete();
    } else if (estado.ligada) {
        lerCampos();
        calcular();
    } else {
        resumo();
    }

    function mostrarGravada() {
        const g = gravada;
        $("#pv_produtos").html('<tr><td colspan="5" class="text-muted">As viagens por produto aparecem na edição do orçamento.</td></tr>');
        $("#pv_viagens").html(g.viagens.map((v) => `<tr><td>${esc(v.descricao)}</td><td class="text-right">—</td><td class="text-right grid-numero">${qtd(v.quantidade)}</td><td class="text-right grid-numero">R$ ${moeda(v.valor_viagem)}</td><td class="text-right grid-numero">R$ ${moeda(v.valor_total)}</td></tr>`).join(""));
        $("#pv_total_viagens").text(qtd(g.total_viagens));
        $("#pv_total_valor").text("R$ " + moeda(g.valor_total));
        $("#pv_parcelas_lista").html(g.parcelas.length ? g.parcelas.map((p) => `<tr><td>${p.parcela}</td><td>${dataBr(p.vencimento)}</td><td>${esc(p.tipo_recebimento_nome || p.tipo_recebimento || "")}</td><td class="text-right grid-numero">R$ ${moeda(p.valor)}</td></tr>`).join("")
            : '<tr><td colspan="4" class="text-muted">Sem parcelas.</td></tr>');
        $("#pv_restaurar").closest("div").addClass("d-none");
        resumo();
    }
}
