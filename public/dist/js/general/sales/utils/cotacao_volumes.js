import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, janela, consultar, falhou } from "../../../helpers/acoes_registro.js";
import { cotarFrete, escolherOpcaoFrete } from "../../../helpers/datafrete.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";

/*
 * Cotação de frete por volumes do orçamento/pedido gravado ("Cotação DataFrete" do SAX desktop, uFrmCotacaoVolumes.pas),
 * aberta pelo menu "Mais ações" das listagens de Vendas e pelo botão "Cotação por volumes" do pedido gravado.
 *
 *   abrirCotacaoVolumes(codigo, { aoGravar(resposta), versao })
 *
 * O usuário informa os volumes (peso em kg e medidas na unidade da integração; 433.113) e cota o frete pela Datafrete
 * (escolhe uma das opções) ou à mão (transportadora, valor, número e observação; 433.114). A API grava, leva a cotação
 * para o pedido e troca o status (ver api/controllers/vendas/pedido_venda_cotacao_frete.js). Sem a permissão os botões
 * continuam visíveis e o clique mostra o aviso. Registro faturado, baixado, cancelado ou reprovado: só consulta.
 * `versao` (formulário aberto): a API confere se o registro mudou e devolve a versão nova para o formulário.
 */

const numero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};
const decimal = (v) => (Number(v) ? Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");
const CAMPOS = [["peso", "Peso (kg)"], ["comprimento", "Comprimento"], ["largura", "Largura"], ["altura", "Altura"]];

function resumoCotacao(c) {
    if (!c) return '<p class="text-muted mb-0">Nenhuma cotação gravada.</p>';
    const transp = c.transportadora ? `${c.transportadora.codigo} - ${c.transportadora.nome}` : (c.opcao && c.opcao.transportador) || "Sem transportadora";
    const detalhes = [
        c.tipo === "MANUAL" ? `Manual${c.numero ? ` nº ${c.numero}` : ""}` : `Datafrete${c.opcao && c.opcao.id_cotacao ? ` nº ${c.opcao.id_cotacao}` : ""}`,
        c.opcao && c.opcao.descricao ? c.opcao.descricao : "",
        c.previsao ? `Previsão ${dataBr(c.previsao)}` : "",
        c.data ? `Cotado em ${dataBr(c.data.slice(0, 10))} ${c.data.slice(11, 16)}` : "",
    ].filter(Boolean);
    return `<div class="d-flex justify-content-between align-items-start flex-wrap">
        <div><div class="grid-titulo">${escapar(transp)}</div><div class="grid-subtitulo">${detalhes.map(escapar).join(" · ")}</div>
        ${c.observacao ? `<div class="small text-muted">${escapar(c.observacao)}</div>` : ""}</div>
        <strong class="grid-numero" style="font-size:1.1rem">${escapar(moeda(c.valor))}</strong></div>`;
}

export async function abrirCotacaoVolumes(codigo, { aoGravar = null, versao = "" } = {}) {
    const $m = janela("Cotação de frete por volumes", `Registro ${escapar(codigo)}`, "modal-lg");
    let d;
    try { d = await consultar(`/pedidos_venda/${encodeURIComponent(codigo)}/cotacao_frete`); } catch (r) { return falhou($m, r); }

    const leitura = !!d.somente_leitura;
    const un = d.unidade || "cm";
    let volumes = (d.volumes || []).map((v) => ({ ...v }));
    let nova = null; // cotação escolhida agora (ainda não gravada)
    let alterado = false;
    const avisoVol = !leitura && !d.permissoes.volumes ? d.avisos.volumes : "";
    const avisoCot = !leitura && !d.permissoes.cotar ? d.avisos.cotar : "";
    const semPerm = (aviso) => (aviso ? `data-sem-permissao="${escapar(aviso)}"` : "");

    $m.find(".modal-title").text(`Cotação de frete por volumes · ${d.nome}`);
    $m.find(".grid-subtitulo").first().text(`${d.cliente.codigo} - ${d.cliente.nome} · produtos ${moeda(d.total_produtos)}`);

    const linhaVolume = (v, i) => `
        <div class="form-row align-items-end cv-volume border-bottom pb-2 mb-2" data-i="${i}">
            <div class="col-12 col-sm-auto pb-sm-2"><strong class="small">Volume ${i + 1}</strong></div>
            ${CAMPOS.map(([c, rotulo]) => `
                <div class="form-group col-6 col-sm mb-1">
                    <label class="small mb-0" for="cv_${c}_${i}">${rotulo}${c === "peso" ? "" : ` (${un})`}</label>
                    <input type="text" inputmode="decimal" class="form-control form-control-sm cv-campo" id="cv_${c}_${i}" data-campo="${c}"
                        value="${escapar(decimal(v[c]))}" ${leitura || avisoVol ? "readonly" : ""} autocomplete="off">
                </div>`).join("")}
            ${leitura ? "" : `<div class="col-12 col-sm-auto mb-1 text-right">
                <button type="button" class="btn btn-sm btn-outline-danger cv-remover" title="Remover o volume ${i + 1}" ${semPerm(avisoVol)}>
                    <i class="fas fa-trash-alt"></i><span class="d-sm-none ml-1">Remover</span></button></div>`}
        </div>`;

    const desenharVolumes = () => {
        const peso = volumes.reduce((s, v) => s + (Number(v.peso) || 0), 0);
        $m.find("#cv_volumes").html(volumes.length ? volumes.map(linhaVolume).join("")
            : '<p class="text-muted mb-2">Nenhum volume informado. Inclua cada caixa com o peso e as medidas.</p>');
        $m.find("#cv_total").text(`${volumes.length} volume(s) · ${decimal(peso) || "0,00"} kg`);
    };

    const desenharNova = () => {
        const $n = $m.find("#cv_nova_resumo");
        if (!nova) { $n.html(""); return; }
        const c = nova.tipo === "MANUAL"
            ? { tipo: "MANUAL", valor: nova.valor, numero: nova.numero, observacao: nova.observacao, previsao: nova.previsao, transportadora: nova.transportadora_obj }
            : { tipo: "INTEGRACAO", valor: nova.opcao.valor, previsao: nova.opcao.previsao, transportadora: nova.opcao.transportadora, opcao: { id_cotacao: nova.id_cotacao, descricao: nova.opcao.descricao, transportador: nova.opcao.transportador } };
        $n.html(`<div class="border border-success rounded p-2" style="border-width:2px!important"><div class="small font-weight-bold text-success mb-1"><i class="fas fa-check-circle mr-1"></i>Nova cotação (será gravada ao clicar em Gravar)</div>${resumoCotacao(c)}</div>`);
    };

    $m.find(".modal-body").html(`
        ${leitura ? `<div class="alert alert-info">${escapar(d.motivo_leitura)}</div>` : ""}
        ${!d.ativa ? '<div class="alert alert-warning">A integração Datafrete não está ligada em nenhuma empresa: só a cotação manual está disponível.</div>' : ""}
        <section class="mb-3">
            <div class="d-flex justify-content-between align-items-center flex-wrap mb-2">
                <h6 class="mb-0">Volumes</h6><small class="text-muted" id="cv_total"></small>
            </div>
            <p class="ajuda small mb-2">Peso em quilos; comprimento, largura e altura em ${un === "m" ? "metros" : "centímetros"} (unidade da integração Datafrete). O valor dos produtos é dividido entre os volumes na cotação.</p>
            <div id="cv_volumes"></div>
            ${leitura ? "" : `<button type="button" class="btn btn-sm btn-outline-secondary" id="cv_adicionar" ${semPerm(avisoVol)}><i class="fas fa-plus mr-1"></i>Adicionar volume</button>
                <button type="button" class="btn btn-sm btn-outline-secondary ml-1" id="cv_repetir" ${semPerm(avisoVol)}><i class="fas fa-clone mr-1"></i>Repetir o último</button>`}
        </section>
        <section class="mb-3">
            <h6>Cotação gravada</h6>
            <div class="border rounded p-2" id="cv_atual">${resumoCotacao(d.cotacao)}</div>
        </section>
        ${leitura ? "" : `
        <section>
            <h6>Nova cotação</h6>
            <div class="form-group mb-2">
                <select id="cv_tipo" class="form-control" data-segmentos aria-label="Como cotar">
                    <option value="INTEGRACAO" ${d.ativa ? "selected" : ""} ${d.ativa ? "" : "disabled"}>Pela Datafrete</option>
                    <option value="MANUAL" ${d.ativa ? "" : "selected"}>Manual</option>
                </select>
            </div>
            <div id="cv_painel_integracao" class="${d.ativa ? "" : "d-none"}">
                <button type="button" class="btn btn-outline-secondary" id="cv_cotar" ${semPerm(avisoCot)}><i class="fas fa-truck mr-1"></i>Cotar na Datafrete</button>
                <span class="ajuda small d-block mt-1">Envia os volumes acima (mesmo sem gravar) e mostra as opções das transportadoras para você escolher.</span>
            </div>
            <form id="cv_painel_manual" class="${d.ativa ? "d-none" : ""}" autocomplete="off">
                <div class="form-row">
                    <div class="form-group col-12 col-md-6">
                        <label class="obrigatorio" for="cv_transportadora">Transportadora</label>
                        <div class="input-group">
                            <input type="text" class="form-control" id="cv_transportadora" readonly placeholder="Escolha a transportadora">
                            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="cv_buscar_transp" ${semPerm(avisoCot)} aria-label="Buscar transportadora"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                    <div class="form-group col-6 col-md-3"><label class="obrigatorio" for="cv_valor">Valor (R$)</label><input type="text" inputmode="decimal" class="form-control" id="cv_valor"></div>
                    <div class="form-group col-6 col-md-3"><label for="cv_previsao">Previsão de entrega</label><input type="date" class="form-control" id="cv_previsao"></div>
                    <div class="form-group col-12 col-md-4"><label for="cv_numero">Número da cotação</label><input type="text" class="form-control" id="cv_numero" maxlength="50"></div>
                    <div class="form-group col-12 col-md-8"><label for="cv_observacao">Observação</label><input type="text" class="form-control" id="cv_observacao" maxlength="200"></div>
                </div>
                <button type="submit" class="btn btn-outline-secondary" ${semPerm(avisoCot)}><i class="fas fa-check mr-1"></i>Usar esta cotação manual</button>
            </form>
            <div id="cv_nova_resumo" class="mt-2"></div>
        </section>`}`);
    $m.find(".modal-footer").html(leitura
        ? '<button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>'
        : `<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
           <button type="button" class="btn btn-primary" id="cv_gravar"><i class="fas fa-save mr-1"></i>Gravar</button>`);
    if (window.iniciarSegmentos) window.iniciarSegmentos($m[0]);
    desenharVolumes();

    const lerVolumes = () => {
        $m.find(".cv-volume").each(function () {
            const i = Number($(this).data("i"));
            $(this).find(".cv-campo").each(function () { volumes[i][$(this).data("campo")] = numero($(this).val()); });
        });
    };
    const bloqueado = (el) => $(el).is("[data-sem-permissao]");

    $m.on("change", ".cv-campo", function () { lerVolumes(); alterado = true; $(this).val(decimal(numero($(this).val()))); desenharVolumesTotal(); });
    const desenharVolumesTotal = () => {
        const peso = volumes.reduce((s, v) => s + (Number(v.peso) || 0), 0);
        $m.find("#cv_total").text(`${volumes.length} volume(s) · ${decimal(peso) || "0,00"} kg`);
    };
    $m.on("click", "#cv_adicionar, #cv_repetir", function () {
        if (bloqueado(this)) return;
        lerVolumes();
        if (volumes.length >= (d.max_volumes || 200)) return toastr["warning"](`No máximo ${d.max_volumes || 200} volumes.`);
        const ultimo = volumes[volumes.length - 1];
        volumes.push(this.id === "cv_repetir" && ultimo ? { ...ultimo, caixa_padrao_id: null } : { peso: 0, largura: 0, altura: 0, comprimento: 0 });
        alterado = true;
        desenharVolumes();
        $m.find(`#cv_peso_${volumes.length - 1}`).trigger("focus");
    });
    $m.on("click", ".cv-remover", function () {
        if (bloqueado(this)) return;
        lerVolumes();
        volumes.splice(Number($(this).closest(".cv-volume").data("i")), 1);
        alterado = true;
        desenharVolumes();
    });
    $m.on("change", "#cv_tipo", function () {
        const manual = $(this).val() === "MANUAL";
        $m.find("#cv_painel_integracao").toggleClass("d-none", manual);
        $m.find("#cv_painel_manual").toggleClass("d-none", !manual);
    });

    const problemasVolumes = () => {
        lerVolumes();
        const p = [];
        volumes.forEach((v, i) => {
            const faltam = CAMPOS.filter(([c]) => !(v[c] > 0)).map(([, r]) => r.replace(" (kg)", "").toLowerCase());
            if (faltam.length) p.push(`Volume ${i + 1}: informe ${faltam.join(", ")}`);
        });
        return p;
    };
    const avisarProblemas = (titulo, lista) => Swal.fire({
        icon: "warning", title: titulo, html: `<ul class="text-left small">${lista.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>`, confirmButtonColor: "#375265",
    });

    $m.on("click", "#cv_cotar", async function () {
        if (bloqueado(this)) return;
        const p = problemasVolumes();
        if (!volumes.length) p.push("Inclua ao menos um volume");
        if (p.length) return avisarProblemas("Confira os volumes antes de cotar", p);
        const $b = $(this).prop("disabled", true);
        try {
            const cotacao = await cotarFrete({ volumes }, { url: `/pedidos_venda/${encodeURIComponent(codigo)}/cotacao_frete/cotar` });
            if (!cotacao) return;
            const opcao = await escolherOpcaoFrete(cotacao);
            if (!opcao) return;
            nova = { tipo: "INTEGRACAO", id_cotacao: cotacao.id_cotacao, opcao, requisicao_json: cotacao.requisicao_json || "", resposta_json: cotacao.resposta_json || "" };
            desenharNova();
        } finally { $b.prop("disabled", false); }
    });

    let transportadora = null;
    $m.on("click", "#cv_buscar_transp", function () {
        if (bloqueado(this)) return;
        buscarFornecedor({
            titulo: "Selecionar transportadora",
            aoSelecionar: (r) => { transportadora = { codigo: Number(r.codigo), nome: textoFornecedor(r).replace(/^\d+ - /, "") }; $m.find("#cv_transportadora").val(textoFornecedor(r)); },
            temValor: () => !!transportadora,
            aoLimpar: () => { transportadora = null; $m.find("#cv_transportadora").val(""); },
        });
    });
    $m.on("submit", "#cv_painel_manual", function (e) {
        e.preventDefault();
        if (avisoCot) return;
        const valor = numero($m.find("#cv_valor").val());
        const p = [];
        if (!transportadora) p.push("Transportadora");
        if (!(valor > 0)) p.push("Valor (maior que zero)");
        if (p.length) return avisarProblemas("Preencha a cotação manual", p);
        nova = {
            tipo: "MANUAL", transportadora: transportadora.codigo, transportadora_obj: transportadora, valor,
            numero: String($m.find("#cv_numero").val() || "").trim(), observacao: String($m.find("#cv_observacao").val() || "").trim(),
            previsao: $m.find("#cv_previsao").val() || null,
        };
        $m.find("#cv_valor").val(decimal(valor));
        desenharNova();
    });

    $m.on("click", "#cv_gravar", async function () {
        const corpo = {};
        if (alterado && !avisoVol) {
            const p = problemasVolumes();
            if (p.length) return avisarProblemas("Confira os volumes", p);
            corpo.volumes = volumes.map(({ peso, largura, altura, comprimento, caixa_padrao_id }) => ({ peso, largura, altura, comprimento, caixa_padrao_id: caixa_padrao_id || null }));
        }
        if (nova) {
            corpo.cotacao = nova.tipo === "MANUAL"
                ? { tipo: "MANUAL", transportadora: nova.transportadora, valor: nova.valor, numero: nova.numero, observacao: nova.observacao, previsao: nova.previsao }
                : { tipo: "INTEGRACAO", id_cotacao: nova.id_cotacao, opcao: nova.opcao, requisicao_json: nova.requisicao_json, resposta_json: nova.resposta_json };
        }
        if (!corpo.volumes && !corpo.cotacao) {
            if (alterado && avisoVol) return $m.find("#cv_adicionar").trigger("click");
            return toastr["info"]("Nada mudou: informe os volumes ou faça uma nova cotação.");
        }
        if (versao) corpo.versao = versao;
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao("PUT", `/pedidos_venda/${encodeURIComponent(codigo)}/cotacao_frete`, corpo);
        $b.prop("disabled", false);
        if (!r.ok) {
            if (r.status === 422 && r.dados && Array.isArray(r.dados.campos)) return avisarProblemas("Não foi possível gravar", r.dados.campos);
            return avisarErroApi(r, "Não foi possível gravar a cotação de frete");
        }
        toastr["success"](r.mensagem || "Cotação de frete gravada.", "Sucesso");
        alterado = false;
        nova = null;
        $m.modal("hide");
        if (aoGravar) aoGravar(r.dados || {});
    });

    // Fechar com alterações não gravadas pede confirmação
    $m.on("hide.bs.modal", function (e) {
        if (e.target !== this || leitura || (!alterado && !nova) || $m.data("confirmado")) return;
        e.preventDefault();
        Swal.fire({
            icon: "question", title: "Descartar as alterações?", text: "Os volumes ou a cotação escolhida ainda não foram gravados.",
            showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Voltar", confirmButtonColor: "#dc2626", focusCancel: true,
        }).then((x) => { if (x.isConfirmed) { $m.data("confirmado", true); $m.modal("hide"); } });
    });
}
