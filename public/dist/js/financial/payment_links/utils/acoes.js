import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, janela, escapar, moeda, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { api_get } from "../../../helpers/api/get.js";
import {
    configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto, configBuscaProjeto, textoProjeto,
    configBuscaAtividade, textoAtividade,
} from "../../../helpers/buscas/financeiro.js";

/*
 * Ações do link de pagamento (botões do desktop): atualizar a situação no MaestriaTech Pagamentos / PIX Sicredi / BB Pay (e efetivar o
 * pagamento quando pago), copiar o link, abrir no navegador, enviar ao cliente pelo WhatsApp, abrir o título e excluir.
 * A efetivação pode pedir uma escolha: o cartão do pagamento (quando o sistema não decide sozinho) ou os dados dos títulos
 * novos do agrupamento. Permissões: data-aviso-* da .tela (o clique sem permissão mostra o caminho) e a API confere de novo.
 */

const pago = (r) => r.status === "SUCCESS";
const pendente = (r) => pago(r) && ["pendente", "erro"].includes(r.liquidacao);
const aguardando = (r) => r.status === "WAITING";

/** Menu "Mais ações" da linha e da prévia. */
export function menuAcoes(r) {
    const link = [];
    if (aguardando(r)) link.push(["atualizar", "fa-sync-alt", "Atualizar situação"]);
    if (pendente(r)) link.push(["atualizar", "fa-check-double", "Efetivar o pagamento"]);
    if (aguardando(r) && r.texto_link) link.push(["copiar", "fa-copy", r.pix ? "Copiar o Pix Copia e Cola" : "Copiar o link"]);
    if (aguardando(r) && r.bbpay && r.texto_qrcode) link.push(["copiar_pix", "fa-qrcode", "Copiar o Pix Copia e Cola"]);
    if (aguardando(r) && r.bbpay && r.linha_digitavel) link.push(["copiar_boleto", "fa-barcode", "Copiar a linha digitável do boleto"]);
    if (aguardando(r) && !r.pix && r.texto_link) link.push(["abrir", "fa-external-link-alt", "Abrir no navegador"]);
    if (aguardando(r)) link.push(["enviar", "fab fa-whatsapp", "Enviar ao cliente pelo WhatsApp"]);
    const titulo = [];
    if (r.ct_receb_id) titulo.push(["titulo", "fa-file-invoice-dollar", "Abrir o título no contas a receber"]);
    const remover = pago(r) ? [] : [["excluir", "fa-trash-alt", "Excluir o link"]];
    return itensMenu([["Link", link], ["Título", titulo], ["Remover", remover]].filter(([, itens]) => itens.length), { atributo: "link-acao", codigo: r.id });
}

export async function copiar(texto) {
    try {
        await navigator.clipboard.writeText(texto);
    } catch (e) {
        const $t = $("<textarea>").val(texto).css({ position: "fixed", opacity: 0 }).appendTo("body");
        $t[0].select();
        document.execCommand("copy");
        $t.remove();
    }
    toastr["success"]("Copiado para a área de transferência.");
}

const listaAvisos = (avisos) => (avisos && avisos.length ? `<ul class="text-left small mb-0 mt-2">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` : "");

/** Resultado da efetivação: sucesso, nada a fazer, erro ou a escolha que falta. Devolve true quando algo mudou. */
async function tratarEfetivacao(r, efetivacao, aoConcluir) {
    if (!efetivacao) return false;
    if (efetivacao.pendencia === "cartao") return escolherCartao(r, efetivacao.cartao, aoConcluir);
    if (efetivacao.pendencia === "dados_novos") return informarDadosNovos(r, efetivacao.dados_novos, aoConcluir);
    if (efetivacao.efetivado) {
        await Swal.fire({ icon: "success", title: "Pagamento efetivado", html: escapar(efetivacao.mensagem) + listaAvisos(efetivacao.avisos), confirmButtonColor: "#1e1d3f" });
        return true;
    }
    if (efetivacao.erro) {
        await Swal.fire({ icon: "warning", title: "Efetivação não concluída", text: efetivacao.erro, confirmButtonColor: "#1e1d3f" });
        return true;
    }
    if (efetivacao.motivo) toastr["info"](efetivacao.motivo);
    return false;
}

/** Atualiza a situação (e efetiva quando pago). Devolve a resposta da API ({ situacao, efetivacao }) ou undefined no erro. */
async function atualizar(r, aoConcluir) {
    const resp = await api_requisicao("POST", `/link_pagamento/${r.id}/atualizar`, {});
    if (!resp.ok) { avisarErroApi(resp, "Atualizar situação"); return; }
    const { situacao, efetivacao } = resp.dados || {};
    if (situacao && situacao.aviso) toastr["warning"](situacao.aviso, "", { timeOut: 12000 });
    if (situacao && situacao.mudou) toastr["info"](`Situação atualizada: ${({ WAITING: "aguardando", SUCCESS: "pago", CANCELED: "cancelado" })[situacao.status] || situacao.status}.`);
    else if (situacao && !efetivacao) toastr["info"]("O link continua aguardando o pagamento.");
    await tratarEfetivacao(r, efetivacao, aoConcluir);
    aoConcluir();
    return resp.dados;
}

async function efetivar(r, corpo, aoConcluir) {
    const resp = await api_requisicao("POST", `/link_pagamento/${r.id}/efetivar`, corpo);
    if (!resp.ok) { avisarErroApi(resp, "Efetivar o pagamento"); return false; }
    await tratarEfetivacao(r, resp.dados && resp.dados.efetivacao, aoConcluir);
    aoConcluir();
    return true;
}

/** O sistema não decidiu o cartão sozinho: o usuário escolhe (TFrmEscolhaCartaoLink do desktop). */
function escolherCartao(r, dados, aoConcluir) {
    const aviso = avisoPermissao("cartao-link") || avisoPermissao("cartao");
    if (aviso) {
        Swal.fire({ icon: "info", title: "Informe o cartão do pagamento", html: `O link foi pago com cartão e o sistema não conseguiu definir sozinho qual cartão usar.<br><br>${aviso}`, confirmButtonColor: "#1e1d3f" });
        return false;
    }
    const d = dados || {};
    const $m = janela("Cartão do pagamento", `Link ${escapar(r.slug || r.id)}`, "modal-lg");
    const cartoes = d.cartoes || [];
    $m.find(".modal-body").html(`
        <div class="border rounded p-2 mb-3 bg-light">
            <div><b>${d.metodo === "DEBITO" ? "Cartão de débito" : "Cartão de crédito"}</b>${d.bandeira ? ` · bandeira ${escapar(d.bandeira)}` : ""} · ${d.parcelas || 1} parcela(s)${d.valor ? ` · ${moeda(d.valor)}` : ""}</div>
            <div class="grid-subtitulo">${d.nsu ? `NSU ${escapar(d.nsu)} · ` : ""}Nenhum ou mais de um cartão cadastrado atende a este pagamento: escolha qual cartão (e taxa) usar.</div>
        </div>
        ${cartoes.length ? `<div class="list-group">${cartoes.map((c, i) => `
            <label class="list-group-item list-group-item-action d-flex align-items-center mb-0" style="gap:.6rem;cursor:pointer">
                <input type="radio" name="lp_cartao" value="${i}" ${cartoes.length === 1 ? "checked" : ""}>
                <span class="flex-grow-1"><span class="grid-titulo">${escapar(c.nome)}</span><span class="grid-subtitulo d-block">${escapar(c.conta_nome)}${c.bandeira ? ` · ${escapar(c.bandeira)}` : ""}</span></span>
                <span class="grid-numero">taxa ${Number(c.taxa || 0).toLocaleString("pt-BR")}%</span>
            </label>`).join("")}</div>`
        : '<div class="alert alert-warning mb-0">Nenhum cartão ativo do tipo do pagamento nas contas da empresa. Cadastre o cartão em Contas movimento &gt; Cartões e tente de novo.</div>'}`);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="lp_confirmar" ${cartoes.length ? "" : "disabled"}><i class="fas fa-check mr-1"></i>Usar este cartão e efetivar</button>`);
    $m.find("#lp_confirmar").on("click", async () => {
        const i = $m.find("input[name=lp_cartao]:checked").val();
        if (i === undefined) { toastr["warning"]("Escolha o cartão."); return; }
        const c = cartoes[Number(i)];
        $m.modal("hide");
        await efetivar(r, { cartao: { conta: c.conta, item: c.item } }, aoConcluir);
    });
    return false;
}

/** Dados dos títulos novos do agrupamento (TFrmDadosNovosTitulosLink do desktop). */
async function informarDadosNovos(r, pend, aoConcluir) {
    const s = (pend && pend.sugestao) || {};
    const $m = janela("Dados dos novos títulos", `Link ${escapar(r.slug || r.id)}`, "modal-lg");
    const campo = (id, rotulo, texto, valor, obrigatorio = false) => `
        <div class="form-group col-md-6">
            <label class="${obrigatorio ? "obrigatorio" : ""}">${rotulo}</label>
            <div class="input-group">
                <input type="text" class="form-control" id="lp_${id}_texto" readonly value="${escapar(texto)}" placeholder="(do título de origem)">
                <input type="hidden" id="lp_${id}" value="${escapar(valor || "")}">
                <div class="input-group-append">
                    <button type="button" class="btn btn-outline-secondary" data-buscar="${id}" title="Escolher"><i class="fas fa-search"></i></button>
                    <button type="button" class="btn btn-outline-secondary" data-limpar="${id}" title="Limpar"><i class="fas fa-times"></i></button>
                </div>
            </div>
        </div>`;
    const txt = (cod, nome) => (cod ? `${cod}${nome ? ` - ${nome}` : ""}` : "");
    $m.find(".modal-body").html(`
        <p class="ajuda mt-0">O link agrupa ${pend.origens || ""} título(s) em ${pend.novos || ""} título(s) novo(s). Os dados abaixo vêm do título do link e dos parâmetros do MaestriaTech Pagamentos; o que ficar vazio segue o título de origem.</p>
        <div class="form-row">
            <div class="form-group col-md-6">
                <label for="lp_tipo_recebimento" class="obrigatorio">Tipo de recebimento</label>
                <select id="lp_tipo_recebimento" class="form-control"><option value="">Carregando…</option></select>
            </div>
            <div class="form-group col-md-6">
                <label for="lp_competencia" class="obrigatorio">Competência</label>
                <input type="text" id="lp_competencia" class="form-control" placeholder="mm/aaaa" maxlength="7" value="${escapar(s.competencia || "")}">
            </div>
            ${campo("plano", "Plano financeiro", txt(s.plano, s.plano_nome), s.plano)}
            ${campo("centro", "Centro de custo", txt(s.centro, s.centro_nome), s.centro)}
            ${campo("projeto", "Projeto", txt(s.projeto, s.projeto_nome), s.projeto)}
            ${campo("atividade", "Atividade", txt(s.atividade, s.atividade_nome), s.atividade)}
        </div>`);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="lp_confirmar"><i class="fas fa-check mr-1"></i>Confirmar e efetivar</button>`);
    const tipos = await api_get("/tipo_recebimento/", { ativo: "S", limit: 300, offset: 0, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null);
    const lista = tipos && Array.isArray(tipos.data) ? tipos.data : [];
    $m.find("#lp_tipo_recebimento").html('<option value="">Selecione</option>' + lista.map((t) => `<option value="${t.codigo}">${escapar(t.nome)}</option>`).join(""));
    if (s.tipo_recebimento) {
        if (!lista.some((t) => String(t.codigo) === String(s.tipo_recebimento))) $m.find("#lp_tipo_recebimento").append(`<option value="${s.tipo_recebimento}">${escapar(txt(s.tipo_recebimento, s.tipo_recebimento_nome))}</option>`);
        $m.find("#lp_tipo_recebimento").val(String(s.tipo_recebimento));
    }
    const definir = (id, valor, texto) => { $m.find(`#lp_${id}`).val(valor || ""); $m.find(`#lp_${id}_texto`).val(texto || ""); };
    const BUSCAS = {
        plano: () => ({ ...configBuscaPlanoFinanceiro(), aoSelecionar: (x) => definir("plano", x.codigo, textoPlanoFinanceiro(x)) }),
        centro: () => ({ ...configBuscaCentroCusto(), aoSelecionar: (x) => definir("centro", x.codigo, textoCentroCusto(x)) }),
        projeto: () => ({ ...configBuscaProjeto(), aoSelecionar: (x) => { definir("projeto", x.id_projeto, textoProjeto(x)); definir("atividade", "", ""); } }),
        atividade: () => {
            const projeto = $m.find("#lp_projeto").val();
            if (!projeto) { toastr["info"]("Escolha o projeto antes da atividade."); return null; }
            return { ...configBuscaAtividade(projeto), aoSelecionar: (x) => definir("atividade", x.id_atividade, textoAtividade(x)) };
        },
    };
    $m.on("click", "[data-buscar]", function () {
        const id = $(this).data("buscar");
        const config = BUSCAS[id]();
        if (config) abrirBusca({ ...config, aoLimpar: () => definir(id, "", ""), temValor: () => !!$m.find(`#lp_${id}`).val() });
    });
    $m.on("click", "[data-limpar]", function () {
        const id = $(this).data("limpar");
        definir(id, "", "");
        if (id === "projeto") definir("atividade", "", "");
    });
    $m.find("#lp_confirmar").on("click", async () => {
        const faltam = [];
        $m.find(".is-invalid").removeClass("is-invalid");
        if (!$m.find("#lp_tipo_recebimento").val()) { faltam.push("Tipo de recebimento"); $m.find("#lp_tipo_recebimento").addClass("is-invalid"); }
        if (!/^(0[1-9]|1[0-2])\/\d{4}$/.test($m.find("#lp_competencia").val().trim())) { faltam.push("Competência (mm/aaaa)"); $m.find("#lp_competencia").addClass("is-invalid"); }
        if (faltam.length) { toastr["warning"](`Preencha: ${faltam.join(", ")}.`); return; }
        const n = (id) => Number($m.find(`#lp_${id}`).val()) || 0;
        const dados = {
            tipo_recebimento: Number($m.find("#lp_tipo_recebimento").val()), competencia: $m.find("#lp_competencia").val().trim(),
            plano: n("plano"), centro: n("centro"), projeto: n("projeto"), atividade: n("atividade"),
        };
        $m.modal("hide");
        await efetivar(r, { dados_novos: dados }, aoConcluir);
    });
    return false;
}

async function enviar(r, aoConcluir) {
    const ok = await Swal.fire({
        icon: "question", title: "Enviar ao cliente", confirmButtonColor: "#1e1d3f", showCancelButton: true, confirmButtonText: "Enviar", cancelButtonText: "Cancelar",
        html: `Enviar ${r.pix ? "o Pix Copia e Cola" : "o link de pagamento"} para o celular de <b>${escapar(r.cliente_nome || "cliente")}</b> pelo WhatsApp (MaestriaTech Chat)?`,
    });
    if (!ok.isConfirmed) return;
    const resp = await api_requisicao("POST", `/link_pagamento/${r.id}/enviar`, {});
    if (!resp.ok) {
        if (resp.status === 422 || resp.status === 409 || resp.status === 502) {
            // Sem MaestriaTech Chat ou sem celular: oferece abrir o WhatsApp Web com o texto
            const r2 = await Swal.fire({
                icon: "warning", title: "Envio não realizado", text: resp.mensagem, confirmButtonColor: "#1e1d3f", showCancelButton: true,
                confirmButtonText: '<i class="fab fa-whatsapp mr-1"></i> Abrir no WhatsApp Web', cancelButtonText: "Fechar",
            });
            if (r2.isConfirmed) window.open(`https://wa.me/?text=${encodeURIComponent(r.texto_link || "")}`, "_blank", "noopener");
        } else avisarErroApi(resp, "Enviar ao cliente");
        return;
    }
    toastr["success"](`Envio realizado com sucesso para ${resp.dados.telefone}.`);
    aoConcluir(false);
}

/** Exclui um ou vários links (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(ids, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir link de pagamento", confirmButtonColor: "#dc3545", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar",
        html: `Deseja excluir ${escapar(descricao)}?<br><br><span class="small">O registro é removido do sistema para que um novo link possa ser gerado.<br><b>Atenção:</b> o link continua existindo no gateway; se o cliente pagar um link excluído, o pagamento não será identificado pelo sistema.</span>`,
    });
    if (!ok.isConfirmed) return false;
    const resp = await api_requisicao("DELETE", `/link_pagamento/${ids.join(",")}`);
    if (!resp.ok) {
        const impedem = resp.dados && resp.dados.impedem;
        if (resp.status === 409 && impedem && impedem.length && ids.length > 1) {
            Swal.fire({ icon: "warning", title: "Nenhum link foi excluído", confirmButtonColor: "#1e1d3f", html: `${escapar(resp.mensagem)}${listaAvisos(impedem.map((x) => `${x.slug || x.id}: ${x.motivo}`))}` });
        } else avisarErroApi(resp, "Excluir link de pagamento");
        return false;
    }
    toastr["success"](resp.dados.message);
    return true;
}

// Usadas também pela janela "Gerar link de pagamento" (../gerar.js)
export { atualizar as atualizarLink, enviar as enviarLink };

/** Liga o menu "Mais ações" (linha, prévia e botões do QR code). `registro(id)` devolve a linha; aoConcluir(recarregar = true). */
export function ligarAcoes({ registro, aoConcluir }) {
    $(document).on("click", "[data-link-acao]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("link-acao");
        const r = registro($(this).data("codigo"));
        if (!r) return;
        if (acao === "copiar") return copiar(r.texto_link);
        if (acao === "copiar_pix") return copiar(r.texto_qrcode);
        if (acao === "copiar_boleto") return copiar(r.linha_digitavel);
        if (acao === "abrir") return window.open(r.url || r.texto_link, "_blank", "noopener");
        if (acao === "titulo") { location.href = `${base()}/financial/receipts/view/${r.ct_receb_id}`; return; }
        if (acao === "atualizar") return atualizar(r, aoConcluir);
        if (acao === "enviar") return enviar(r, aoConcluir);
        if (acao === "excluir" && (await excluir([r.id], `o link ${r.slug || r.id}`))) aoConcluir();
    });
}
