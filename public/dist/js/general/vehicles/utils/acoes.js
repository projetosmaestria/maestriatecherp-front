import { escapar, dataBr, base, itensMenu as montarItens, listaPaginada, cartao, janela } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { buscarProduto, textoProduto } from "../../../helpers/buscas/produto.js";
import { buscarServico, textoServico } from "../../../helpers/buscas/servico.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";

/*
 * Menu "Mais ações" do veículo (linha da listagem e prévia), com as ações do menu de contexto da consulta de veículos
 * do SAX desktop (VEICULOS.pas):
 *   Histórico          leituras de quilometragem/horímetro com data, contrato e observação (HistoricoVeicular.pas)
 *                      API GET/POST/DELETE /veiculos/:id/observacoes e GET /veiculos/:id/contratos
 *   Ordens de serviço  lista, inclusão, alteração e impressão das ordens do veículo (ordemServico.pas)
 *                      API GET/POST /veiculos/:id/ordens_servico e GET/PUT /veiculos/:id/ordens_servico/:os
 * Permissões (avisos gravados na .tela pela view): historico 006.06, alterar 006.03 (registrar e lançar ordens),
 * excluir-historico 006.07, relatorios 006.05 (imprimir a ordem). A API confere de novo.
 */

const veiculos = new Map();
export function lembrar(v) {
    if (!v || v.codigo === undefined) return;
    veiculos.set(String(v.codigo), { ...(veiculos.get(String(v.codigo)) || {}), ...v });
}

const GRUPOS = [["Consultar", [
    ["historico", "fa-history", "Histórico (leituras e observações)"],
    ["ordens", "fa-tools", "Ordens de serviço"],
]]];

export function itensMenu(v) {
    lembrar(v);
    return montarItens(GRUPOS, { atributo: "acao-veiculo", codigo: v.codigo });
}

const SITUACOES = { ABERTO: ["Aberta", "warning"], "EM EXECUCAO": ["Em execução", "info"], FINALIZADO: ["Finalizada", "success"] };
const numero = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
const hoje = () => { const d = new Date(); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const nomeDe = (x) => (x && typeof x === "object" ? x.descricao || "" : x || "");
// Placa e marca/modelo: a listagem manda marca e modelo como objetos; a prévia, como texto
const descricaoVeiculo = (v) => [escapar(v.placa || ""), escapar([nomeDe(v.marca), nomeDe(v.modelo)].filter(Boolean).join(" "))].filter(Boolean).join(" · ");
const contadorTexto = (valor, un) => (Number(valor) ? `${numero(valor, un === "h" ? 2 : 0)} ${un}` : "");
const nomeContador = (un) => (un === "h" ? "Horímetro" : "Quilometragem");
/** Atributos de um botão que exige permissão: sem ela, mostra o aviso no clique. */
const botaoPermitido = (acao, atributos) => { const aviso = avisoPermissao(acao); return aviso ? `data-sem-permissao="${escapar(aviso)}"` : atributos; };
/** Número digitado ("1.234,5") para enviar à API. */
const numeroDigitado = (t) => { const s = String(t || "").trim(); return s.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s; };

/* ------------------------------------------------------------------ Histórico */

function historico(v) {
    const $m = janela("Histórico do veículo", descricaoVeiculo(v), "modal-lg");
    let info = { unidade: "km", ultima_leitura: {} };
    const topo = `
        <div class="d-flex flex-wrap align-items-center justify-content-between mb-2" style="gap:.5rem">
            <div class="grid-subtitulo hv-ultima"></div>
            <button type="button" class="btn btn-primary btn-sm" ${botaoPermitido("alterar", 'id="hv_novo"')}><i class="fas fa-plus mr-1"></i>Registrar leitura ou observação</button>
        </div>
        <form id="hv_form" class="border rounded p-2 mb-3 d-none" novalidate>
            <div class="form-row">
                <div class="form-group col-6 col-md-3"><label for="hv_data">Data da leitura</label><input type="date" class="form-control" id="hv_data" max="${hoje()}"></div>
                <div class="form-group col-6 col-md-3"><label for="hv_contador" class="hv-rotulo-contador">Quilometragem</label><input type="text" inputmode="decimal" class="form-control" id="hv_contador" autocomplete="off"></div>
                <div class="form-group col-12 col-md-6"><label for="hv_contrato">Contrato</label><select class="form-control" id="hv_contrato"><option value="">Não especificado</option></select>
                    <small class="ajuda">Contratos vigentes na data com produto vinculado a este veículo.</small></div>
                <div class="form-group col-12"><label for="hv_obs">Observação</label><textarea class="form-control" id="hv_obs" rows="2" maxlength="255"></textarea>
                    <small class="ajuda">Informe a data e a leitura, ou só a observação. Uma leitura maior que a do cadastro atualiza o último atendimento do veículo.</small></div>
            </div>
            <div class="d-flex justify-content-end" style="gap:.5rem">
                <button type="button" class="btn btn-light border" id="hv_cancelar">Cancelar</button>
                <button type="submit" class="btn btn-primary" id="hv_gravar"><i class="fas fa-check mr-1"></i>Gravar</button>
            </div>
        </form>`;
    const desenhar = (o) => {
        const leitura = o.data_dados && o.contador
            ? `<div><i class="fas fa-tachometer-alt text-muted mr-1"></i>${nomeContador(info.unidade)} em ${dataBr(o.data_dados)}: <strong class="grid-numero">${contadorTexto(o.contador, info.unidade)}</strong>${o.contador_anterior ? ` <span class="grid-subtitulo">(antes ${contadorTexto(o.contador_anterior, info.unidade)})</span>` : ""}</div>` : "";
        const excluir = `<button type="button" class="btn btn-sm btn-link text-danger p-0" title="Excluir do histórico" ${botaoPermitido("excluir-historico", `data-hv-excluir="${escapar(o.codigo)}"`)}><i class="fas fa-trash-alt"></i></button>`;
        return cartao(
            `<span><strong>${dataBr(o.data)} ${escapar(o.hora || "")}</strong>${o.usuario ? ` <span class="grid-subtitulo">· ${escapar(o.usuario)}</span>` : ""}</span>${excluir}`,
            `${leitura}${o.contrato ? `<div class="grid-subtitulo"><i class="fas fa-file-contract mr-1"></i>Contrato ${escapar(o.contrato)}</div>` : ""}${o.observacao ? `<div style="white-space:pre-line">${escapar(o.observacao)}</div>` : ""}`,
        );
    };
    const lista = listaPaginada({
        $m, url: `/veiculos/${encodeURIComponent(v.codigo)}/observacoes`, filtros: topo, desenhar,
        vazio: "Nenhum registro no histórico deste veículo.",
        resumo: (d) => {
            info = d.veiculo || info;
            const u = info.ultima_leitura || {};
            $m.find(".hv-ultima").html(u.contador ? `Último atendimento: <strong>${contadorTexto(u.contador, info.unidade)}</strong>${u.data ? ` em ${dataBr(u.data)}` : ""}` : "Sem leitura registrada no cadastro.");
            $m.find(".hv-rotulo-contador").text(nomeContador(info.unidade));
            return `${d.total.toLocaleString("pt-BR")} ${d.total === 1 ? "registro" : "registros"}`;
        },
    });

    async function carregarContratos() {
        const data = $m.find("#hv_data").val() || hoje();
        const r = await api_requisicao("GET", `/veiculos/${encodeURIComponent(v.codigo)}/contratos?data=${data}`);
        const $s = $m.find("#hv_contrato").html('<option value="">Não especificado</option>');
        if (!r.ok) return;
        (r.dados.data || []).forEach((c) => $s.append(new Option(`${c.codigo} - ${c.cliente}${c.fim ? ` (até ${dataBr(c.fim)})` : ""}`, c.codigo)));
        if ((r.dados.data || []).length) $s.prop("selectedIndex", 1);
    }
    $m.on("click", "#hv_novo", () => {
        $m.find("#hv_form").removeClass("d-none").trigger("reset");
        carregarContratos();
        $m.find("#hv_data").trigger("focus");
    });
    $m.on("click", "#hv_cancelar", () => $m.find("#hv_form").addClass("d-none"));
    $m.on("change", "#hv_data", carregarContratos);
    $m.on("submit", "#hv_form", async (e) => {
        e.preventDefault();
        const corpo = { data: $m.find("#hv_data").val(), contador: numeroDigitado($m.find("#hv_contador").val()), contrato_id: $m.find("#hv_contrato").val(), observacao: $m.find("#hv_obs").val().trim() };
        const pendentes = [];
        if (!corpo.observacao && !(corpo.data && Number(corpo.contador) > 0)) pendentes.push(`Data e ${nomeContador(info.unidade).toLowerCase()}, ou a observação`);
        if (corpo.data && !(Number(corpo.contador) > 0)) pendentes.push(nomeContador(info.unidade));
        if (Number(corpo.contador) > 0 && !corpo.data) pendentes.push("Data da leitura");
        if (pendentes.length) {
            Swal.fire({ icon: "warning", title: "Preencha os campos", html: pendentes.map(escapar).join("<br>") });
            return;
        }
        $m.find("#hv_gravar").prop("disabled", true);
        const r = await api_requisicao("POST", `/veiculos/${encodeURIComponent(v.codigo)}/observacoes`, corpo);
        $m.find("#hv_gravar").prop("disabled", false);
        if (!r.ok) { avisarErroApi(r, "Não foi possível gravar no histórico"); return; }
        toastr["success"](r.dados.atualizou ? "Registrado. O último atendimento do veículo foi atualizado." : "Registrado no histórico.");
        $m.find("#hv_form").addClass("d-none");
        lista.recarregar();
    });
    $m.on("click", "[data-hv-excluir]", async function () {
        const confirmacao = await Swal.fire({ icon: "question", title: "Excluir este registro do histórico?", text: "A leitura do cadastro do veículo não muda.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar" });
        if (!confirmacao.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/veiculos/${encodeURIComponent(v.codigo)}/observacoes/${$(this).data("hv-excluir")}`);
        if (!r.ok) { avisarErroApi(r, "Não foi possível excluir"); return; }
        toastr["success"]("Registro excluído do histórico.");
        lista.recarregar();
    });
}

/* ------------------------------------------------------------------ Ordens de serviço */

function linhaItem(tipo, item, casas) {
    const texto = tipo === "produto" ? (item.descricao ? `${item.codigo} - ${item.descricao}` : "") : (item.descricao ? `${item.codigo} - ${item.descricao}` : "");
    return `
        <div class="os-item border rounded p-2 mb-2" data-tipo="${tipo}" data-codigo="${escapar(item.codigo || "")}">
            <div class="form-row align-items-end">
                <div class="form-group col-12 col-md-${tipo === "servico" ? 5 : 8} mb-1">
                    <label class="obrigatorio">${tipo === "produto" ? "Produto" : "Serviço"}</label>
                    <div class="input-group">
                        <input type="text" class="form-control os-item-texto" readonly placeholder="Clique para escolher" value="${escapar(texto)}">
                        <div class="input-group-append"><button type="button" class="btn btn-light border os-item-buscar" title="Buscar"><i class="fas fa-search"></i></button></div>
                    </div>
                </div>
                <div class="form-group col-8 col-md-${tipo === "servico" ? 2 : 3} mb-1">
                    <label class="obrigatorio">Quantidade</label>
                    <input type="text" inputmode="decimal" class="form-control os-item-qtd text-right" value="${item.quantidade ? numero(item.quantidade, casas) : "1"}">
                </div>
                ${tipo === "servico" ? `<div class="form-group col-12 col-md-4 mb-1 order-md-0"><label>Observação do serviço</label><input type="text" class="form-control os-item-obs" maxlength="1000" value="${escapar(item.observacao || "")}"></div>` : ""}
                <div class="form-group col-4 col-md-1 mb-1 text-right"><button type="button" class="btn btn-outline-danger os-item-remover" title="Remover"><i class="fas fa-trash-alt"></i></button></div>
            </div>
        </div>`;
}

function formularioOS(os, info) {
    const un = info.unidade || "km";
    return `
        <form class="os-form" novalidate>
            <div class="d-flex flex-wrap align-items-center justify-content-between mb-2" style="gap:.5rem">
                <h6 class="mb-0">${os.id ? `Ordem de serviço ${escapar(os.id)}` : "Nova ordem de serviço"}</h6>
                <span class="grid-subtitulo">Última leitura do veículo: ${contadorTexto(info.ultima_leitura && info.ultima_leitura.contador, un) || "—"}</span>
            </div>
            <div class="form-row">
                <div class="form-group col-6 col-md-3"><label for="os_data" class="obrigatorio">Data da ordem</label><input type="date" class="form-control" id="os_data" value="${os.data || hoje()}"></div>
                <div class="form-group col-6 col-md-3"><label for="os_data_servico">Previsão do serviço</label><input type="date" class="form-control" id="os_data_servico" value="${os.data_servico || ""}"></div>
                <div class="form-group col-6 col-md-3"><label for="os_situacao">Situação</label>
                    <select class="form-control" id="os_situacao">${Object.entries(SITUACOES).map(([k, [t]]) => `<option value="${k}"${(os.situacao || "ABERTO") === k ? " selected" : ""}>${t}</option>`).join("")}</select></div>
                <div class="form-group col-6 col-md-3"><label for="os_data_execucao">Data de execução</label><input type="date" class="form-control" id="os_data_execucao" max="${hoje()}" value="${os.data_execucao || ""}">
                    <small class="ajuda">Obrigatória fora da situação Aberta.</small></div>
                <div class="form-group col-6 col-md-3"><label for="os_contador">${nomeContador(un)} atual (${un})</label><input type="text" inputmode="decimal" class="form-control" id="os_contador" value="${os.contador ? numero(os.contador, 2) : ""}">
                    <small class="ajuda">Obrigatório para finalizar; grava a última revisão do veículo.</small></div>
                <div class="form-group col-12 col-md-5"><label>Mecânico / responsável</label>
                    <div class="input-group"><input type="text" class="form-control" id="os_mecanico" readonly placeholder="Clique para escolher" data-codigo="${escapar(os.mecanico ? os.mecanico.codigo : "")}" value="${escapar(os.mecanico ? `${os.mecanico.codigo} - ${os.mecanico.nome}` : "")}">
                    <div class="input-group-append"><button type="button" class="btn btn-light border" id="os_buscar_mecanico"><i class="fas fa-search"></i></button></div></div></div>
                <div class="form-group col-12 col-md-4"><label>Fornecedor</label>
                    <div class="input-group"><input type="text" class="form-control" id="os_fornecedor" readonly placeholder="Clique para escolher" data-codigo="${escapar(os.fornecedor ? os.fornecedor.codigo : "")}" value="${escapar(os.fornecedor ? `${os.fornecedor.codigo} - ${os.fornecedor.nome}` : "")}">
                    <div class="input-group-append"><button type="button" class="btn btn-light border" id="os_buscar_fornecedor"><i class="fas fa-search"></i></button></div></div></div>
            </div>
            <div class="d-flex align-items-center justify-content-between mt-1 mb-1"><h6 class="mb-0">Produtos</h6><button type="button" class="btn btn-sm btn-light border os-adicionar" data-tipo="produto"><i class="fas fa-plus mr-1"></i>Produto</button></div>
            <div class="os-lista" data-tipo="produto">${(os.produtos || []).map((p) => linhaItem("produto", { codigo: p.produto_id, descricao: p.descricao, quantidade: p.quantidade }, info.decimais)).join("")}</div>
            <div class="d-flex align-items-center justify-content-between mt-2 mb-1"><h6 class="mb-0">Serviços</h6><button type="button" class="btn btn-sm btn-light border os-adicionar" data-tipo="servico"><i class="fas fa-plus mr-1"></i>Serviço</button></div>
            <div class="os-lista" data-tipo="servico">${(os.servicos || []).map((s) => linhaItem("servico", { codigo: s.servico_id, descricao: s.descricao, quantidade: s.quantidade, observacao: s.observacao }, info.decimais)).join("")}</div>
            <p class="ajuda os-sem-itens">Inclua ao menos um produto ou um serviço.</p>
            <div class="form-group mt-2"><label for="os_observacoes">Observações</label><textarea class="form-control" id="os_observacoes" rows="3" maxlength="5000">${escapar(os.observacoes || "")}</textarea></div>
            <div class="d-flex flex-wrap justify-content-end" style="gap:.5rem">
                <button type="button" class="btn btn-light border os-voltar">Voltar à lista</button>
                <button type="submit" class="btn btn-primary os-salvar"><i class="fas fa-check mr-1"></i>Salvar</button>
            </div>
        </form>`;
}

function ordens(v) {
    const $m = janela("Ordens de serviço do veículo", descricaoVeiculo(v));
    let info = { unidade: "km", decimais: 2, ultima_leitura: {} };
    // Envolvida num bloco simples: o d-none do formulário não vence o d-flex (os dois são !important)
    const filtros = `<div class="os-barra-bloco">
        <div class="d-flex flex-wrap align-items-end justify-content-between mb-2 os-barra" style="gap:.5rem">
            <div class="form-group mb-0"><label for="os_filtro_situacao" class="mb-0 small">Situação</label>
                <select class="form-control form-control-sm ac-filtro" id="os_filtro_situacao"><option value="">Todas</option>${Object.entries(SITUACOES).map(([k, [t]]) => `<option value="${k}">${t}</option>`).join("")}</select></div>
            <button type="button" class="btn btn-primary btn-sm" ${botaoPermitido("alterar", "data-os-nova")}><i class="fas fa-plus mr-1"></i>Nova ordem de serviço</button>
        </div></div>`;
    const desenhar = (o) => {
        const [rotulo, cor] = SITUACOES[o.situacao] || [o.situacao || "—", "secondary"];
        const contador = contadorTexto(o.contador, info.unidade);
        const imprimir = botaoPermitido("relatorios", `href="${base()}/general/vehicles/ordem_servico/${encodeURIComponent(v.codigo)}/${o.id}" target="_blank" rel="noopener"`);
        return cartao(
            `<span><strong>Ordem ${escapar(o.id)} · ${dataBr(o.data)}</strong> <span class="badge badge-${cor}">${rotulo}</span>${contador ? ` <span class="grid-subtitulo ml-1">${contador}</span>` : ""}</span>
             <span class="btn-group btn-group-sm">
                <button type="button" class="btn btn-light border" ${botaoPermitido("alterar", `data-os-alterar="${escapar(o.id)}"`)}><i class="fas fa-pen mr-1"></i>Alterar</button>
                <a class="btn btn-light border" ${imprimir}><i class="fas fa-print mr-1"></i>Imprimir</a>
             </span>`,
            `${o.itens ? `<div>${escapar(o.itens)}</div>` : ""}${o.mecanico ? `<div class="grid-subtitulo">Responsável: ${escapar(o.mecanico.nome)}</div>` : ""}${o.observacoes ? `<div class="grid-subtitulo" style="white-space:pre-line">${escapar(o.observacoes)}</div>` : ""}${o.data_execucao ? `<div class="grid-subtitulo">Executada em ${dataBr(o.data_execucao)}</div>` : ""}`,
        );
    };
    const lista = listaPaginada({
        $m, url: `/veiculos/${encodeURIComponent(v.codigo)}/ordens_servico`, filtros, desenhar,
        params: () => ({ situacao: $m.find("#os_filtro_situacao").val() || "" }),
        vazio: "Nenhuma ordem de serviço registrada para este veículo.",
        resumo: (d) => { info = { ...info, ...(d.veiculo || {}), decimais: d.decimais ?? info.decimais }; return `${d.total.toLocaleString("pt-BR")} ${d.total === 1 ? "ordem" : "ordens"} de serviço`; },
    });
    const $corpo = $m.find(".modal-body");

    const mostrarLista = () => { $corpo.find(".os-form").remove(); $corpo.children().removeClass("d-none"); lista.recarregar(); };
    const atualizarAviso = () => $corpo.find(".os-sem-itens").toggleClass("d-none", $corpo.find(".os-item").length > 0);
    function abrirFormulario(os) {
        $corpo.children().addClass("d-none");
        $corpo.append(formularioOS(os, info));
        $corpo.find(".os-form").data("id", os.id || "");
        atualizarAviso();
        $corpo.scrollTop(0);
        $corpo.find("#os_data").trigger("focus");
    }

    $m.on("click", "[data-os-nova]", () => abrirFormulario({}));
    $m.on("click", "[data-os-alterar]", async function () {
        const r = await api_requisicao("GET", `/veiculos/${encodeURIComponent(v.codigo)}/ordens_servico/${$(this).data("os-alterar")}`);
        if (!r.ok) { avisarErroApi(r, "Não foi possível abrir a ordem"); return; }
        info = { ...info, ...(r.dados.veiculo || {}), decimais: r.dados.decimais ?? info.decimais };
        abrirFormulario(r.dados);
    });
    $m.on("click", ".os-voltar", mostrarLista);
    $m.on("click", ".os-adicionar", function () {
        const tipo = $(this).data("tipo");
        $corpo.find(`.os-lista[data-tipo="${tipo}"]`).append(linhaItem(tipo, {}, info.decimais));
        atualizarAviso();
        $corpo.find(`.os-lista[data-tipo="${tipo}"] .os-item:last .os-item-buscar`).trigger("click");
    });
    $m.on("click", ".os-item-remover", function () { $(this).closest(".os-item").remove(); atualizarAviso(); });
    $m.on("click", ".os-item-buscar, .os-item-texto", function () {
        const $item = $(this).closest(".os-item");
        const aoSelecionar = (x) => { $item.attr("data-codigo", x.codigo); $item.find(".os-item-texto").val($item.data("tipo") === "produto" ? textoProduto(x) : textoServico(x)); $item.find(".os-item-qtd").trigger("focus").trigger("select"); };
        if ($item.data("tipo") === "produto") buscarProduto({ titulo: "Produto da ordem de serviço", aoSelecionar });
        else buscarServico({ titulo: "Serviço da ordem de serviço", aoSelecionar });
    });
    const campoBusca = (seletor, abrir, texto, titulo) => $m.on("click", `${seletor}, ${seletor.replace("os_buscar_", "os_")}`, () => {
        const $c = $corpo.find(seletor.replace("os_buscar_", "os_"));
        abrir({
            titulo,
            aoSelecionar: (x) => $c.attr("data-codigo", x.codigo).val(texto(x)),
            aoLimpar: () => $c.attr("data-codigo", "").val(""),
            temValor: () => !!$c.attr("data-codigo"),
        });
    });
    campoBusca("#os_buscar_mecanico", buscarColaborador, textoColaborador, "Mecânico / responsável");
    campoBusca("#os_buscar_fornecedor", buscarFornecedor, textoFornecedor, "Fornecedor da ordem de serviço");

    $m.on("submit", ".os-form", async function (e) {
        e.preventDefault();
        const $f = $(this);
        const itens = (tipo) => $f.find(`.os-item[data-tipo="${tipo}"]`).toArray().map((el) => ({
            [`${tipo}_id`]: $(el).attr("data-codigo"), quantidade: numeroDigitado($(el).find(".os-item-qtd").val()),
            ...(tipo === "servico" ? { observacao: $(el).find(".os-item-obs").val().trim() } : {}),
        }));
        const corpo = {
            data_ordem: $f.find("#os_data").val(), data_servico: $f.find("#os_data_servico").val(), situacao: $f.find("#os_situacao").val(),
            data_execucao: $f.find("#os_data_execucao").val(), contador: numeroDigitado($f.find("#os_contador").val()),
            mecanico_id: $f.find("#os_mecanico").attr("data-codigo") || 0, fornecedor_id: $f.find("#os_fornecedor").attr("data-codigo") || 0,
            observacoes: $f.find("#os_observacoes").val().trim(), produtos: itens("produto"), servicos: itens("servico"),
        };
        // Todos os pendentes numa mensagem só; foco no primeiro
        const pendentes = [];
        if (!corpo.data_ordem) pendentes.push(["Data da ordem", "#os_data"]);
        if (corpo.situacao !== "ABERTO" && !corpo.data_execucao) pendentes.push(["Data de execução (a ordem não está aberta)", "#os_data_execucao"]);
        if (corpo.situacao === "FINALIZADO" && !(Number(corpo.contador) > 0)) pendentes.push([`${nomeContador(info.unidade)} atual (para finalizar)`, "#os_contador"]);
        if (!corpo.produtos.length && !corpo.servicos.length) pendentes.push(["Ao menos um produto ou serviço", ".os-adicionar"]);
        [...corpo.produtos, ...corpo.servicos].forEach((i, n) => {
            if (!(i.produto_id || i.servico_id)) pendentes.push([`Escolha o item da linha ${n + 1}`, ".os-item-texto"]);
            if (!(Number(i.quantidade) > 0)) pendentes.push([`Quantidade da linha ${n + 1}`, ".os-item-qtd"]);
        });
        if (pendentes.length) {
            await Swal.fire({ icon: "warning", title: "Preencha os campos", html: pendentes.map(([t]) => escapar(t)).join("<br>") });
            $f.find(pendentes[0][1]).first().trigger("focus");
            return;
        }
        const id = $f.data("id");
        $f.find(".os-salvar").prop("disabled", true);
        const r = await api_requisicao(id ? "PUT" : "POST", `/veiculos/${encodeURIComponent(v.codigo)}/ordens_servico${id ? `/${id}` : ""}`, corpo);
        $f.find(".os-salvar").prop("disabled", false);
        if (!r.ok) { avisarErroApi(r, "Não foi possível salvar a ordem de serviço"); return; }
        toastr["success"](r.dados.message || "Ordem de serviço salva.");
        mostrarLista();
    });
}

export function ligarAcoesVeiculo() {
    $(document).on("click", "[data-acao-veiculo]", function (e) {
        e.preventDefault();
        const v = veiculos.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        const acao = $(this).data("acao-veiculo");
        if (acao === "ordens") ordens(v);
        if (acao === "historico") historico(v);
    });
}
