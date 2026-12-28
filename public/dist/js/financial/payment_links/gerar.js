import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, janela, consultar, falhou } from "../../helpers/acoes_registro.js";
import { atualizarLink, enviarLink, copiar } from "./utils/acoes.js";

/*
 * Janela "Gerar link de pagamento" (MaestriaTech Pagamentos, PIX Sicredi ou BB Pay), usada em Recebimentos/Cobranças (título, com a opção de
 * juntar outros títulos do cliente) e em Orçamentos/Pedidos (Mais ações).
 *
 *   linkDePagamentoAtivo()                      { ativa, titulos: [empresas], vendas: [empresas] } (GET /link_pagamento/ativa, uma vez por página)
 *   abrirGerarLink({ origem: "RECEBER" | "ORCAMENTO", codigo, subtitulo, aoAlterar })
 *
 * O BB Pay só cobra um título por link: não aparece em Orçamentos/Pedidos e esconde a opção de juntar títulos.
 * Com um link já aguardando (ou pago e ainda não efetivado), a janela mostra esse link. As contas (juros, parcelas, vencimentos)
 * são sempre da API: a tela só mostra o resultado de .../link_pagamento/simular. Permissão: 1027.07 (a API confere de novo).
 */

const RAIZ = { RECEBER: "/contas_receber/", ORCAMENTO: "/pedidos_venda/" };
const NOMES_STATUS = { WAITING: ["Aguardando pagamento", "warning"], SUCCESS: ["Pago", "success"], CANCELED: ["Cancelado", "secondary"] };

let situacao = null;
export function linkDePagamentoAtivo() {
    if (!situacao) {
        situacao = fetch(api_url + "/link_pagamento/ativa", { headers })
            .then((r) => (r.ok ? r.json() : null)).then((d) => d || { ativa: false, titulos: [], vendas: [] })
            .catch(() => ({ ativa: false, titulos: [], vendas: [] }));
    }
    return situacao;
}

/** "1.234,56" ou "1234.56" → número; vazio → null; texto inválido → NaN. */
function numero(v) {
    let t = String(v ?? "").trim();
    if (!t) return null;
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}
const br = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cent = (v) => Math.round((Number(v) || 0) * 100);
const campoValor = (id, rotulo, valor, extra = "") => `<label for="${id}">${rotulo}</label>
    <input type="text" id="${id}" class="form-control text-right gl-valor" inputmode="decimal" autocomplete="off" value="${escapar(valor)}" ${extra}>`;

// ------------------------------------------------------------------------------------------------ link pronto

function desenharLink($m, l, { origem, codigo, xkeychat, cliente, aoAlterar, reabrir }) {
    const [nome, cor] = NOMES_STATUS[l.status] || [l.status, "secondary"];
    const aguardando = l.status === "WAITING";
    const r = { id: l.id, slug: l.slug, pix: l.pix, texto_link: l.texto, url: l.url, status: l.status, cliente_nome: cliente || "", ct_receb_id: origem === "RECEBER" ? codigo : 0 };
    const semPermissao = (funcao) => `data-sem-permissao="${escapar(`Você não tem permissão para esta ação.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Financeiro &gt; Recebimentos &gt; 1027 - Links de pagamento &gt; Marcar ${funcao}</small>`)}"`;
    const rotulo = l.pix ? "Pix Copia e Cola" : "Endereço do link";
    const qrDoPix = l.pix || !!l.copia_cola;
    // BB Pay: além do endereço, o Pix Copia e Cola e a linha digitável do boleto, quando o banco devolve
    const extras = [["pix", "Pix Copia e Cola", l.copia_cola], ["boleto", "Linha digitável do boleto", l.linha_digitavel]].filter(([, , t]) => t);
    $m.find(".modal-body").html(`
        <div class="d-flex flex-wrap align-items-center mb-3" style="gap:.5rem">
            <span class="badge badge-${cor}">${escapar(nome)}</span>
            <strong class="h5 mb-0">${moeda(l.valor_cobrado)}</strong>
            <span class="grid-subtitulo">${escapar(l.slug)}${l.criado_em ? ` · gerado em ${dataBr(l.criado_em)}` : ""}${l.expira_em ? ` · vale até ${dataBr(l.expira_em)}` : ""}</span>
        </div>
        ${aguardando ? `<div class="row">
            ${l.qr ? `<div class="col-md-4 text-center mb-3"><img src="${escapar(l.qr)}" alt="QR Code do ${qrDoPix ? "Pix" : "link de pagamento"}" class="img-fluid border rounded p-2 bg-white" style="max-width:210px">${extras.length && qrDoPix ? '<div class="ajuda mt-1">QR Code do Pix</div>' : ""}</div>` : ""}
            <div class="${l.qr ? "col-md-8" : "col-12"}">
                <label for="gl_texto">${rotulo}</label>
                <textarea id="gl_texto" class="form-control mb-2" rows="${l.pix ? 4 : 2}" readonly>${escapar(l.texto)}</textarea>
                <div class="d-flex flex-wrap" style="gap:.5rem">
                    <button type="button" class="btn btn-primary" id="gl_copiar"><i class="fas fa-copy mr-1"></i>Copiar</button>
                    ${l.pix ? "" : `<a class="btn btn-outline-secondary" href="${escapar(l.url)}" target="_blank" rel="noopener noreferrer"><i class="fas fa-external-link-alt mr-1"></i>Abrir</a>`}
                    <button type="button" class="btn btn-outline-secondary" id="gl_enviar" ${l.permissoes.enviar ? "" : semPermissao("Enviar ao cliente (1027.03)")}><i class="fab fa-whatsapp mr-1"></i>Enviar</button>
                    <button type="button" class="btn btn-outline-secondary" id="gl_atualizar" ${l.permissoes.atualizar ? "" : semPermissao("Atualizar situação e efetivar (1027.02)")}><i class="fas fa-sync-alt mr-1"></i>Atualizar situação</button>
                </div>
                ${extras.map(([id, nome2, t]) => `<div class="mt-3"><label for="gl_x_${id}">${nome2}</label><div class="input-group">
                    <input type="text" id="gl_x_${id}" class="form-control" readonly value="${escapar(t)}">
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary gl-copiar-extra" data-de="gl_x_${id}" title="Copiar" aria-label="Copiar: ${nome2}"><i class="fas fa-copy"></i></button></div></div></div>`).join("")}
                <p class="ajuda mt-2 mb-0">${xkeychat ? `O envio sai pelo MaestriaTech Chat para o celular do cadastro do cliente${l.celular ? ` (${escapar(l.celular)})` : ""}.` : "O MaestriaTech Chat não está ligado nesta empresa: o envio abre o WhatsApp Web com o texto."}</p>
            </div>
        </div>` : `<p>${l.status === "SUCCESS" ? "O pagamento foi confirmado. Atualize a situação para efetivar a baixa." : "Este link não vale mais."}</p>
            ${l.status === "SUCCESS" ? `<button type="button" class="btn btn-primary" id="gl_atualizar" ${l.permissoes.atualizar ? "" : semPermissao("Atualizar situação e efetivar (1027.02)")}><i class="fas fa-check-double mr-1"></i>Efetivar o pagamento</button>` : ""}`}
        ${l.agrupamento ? `<p class="ajuda mt-3 mb-0"><i class="fas fa-object-group mr-1"></i>Este link cobra vários títulos juntos. Depois do pagamento, os títulos são baixados ou desmembrados como foi definido ao gerar.</p>` : ""}`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>');
    $m.find("#gl_copiar").on("click", () => copiar(l.texto));
    $m.find(".gl-copiar-extra").on("click", function () { copiar($m.find(`#${$(this).data("de")}`).val()); });
    $m.find("#gl_enviar").on("click", function () {
        if (this.hasAttribute("data-sem-permissao")) return;
        if (!xkeychat) { window.open(`https://wa.me/${/^\d{10,11}$/.test(String(l.celular || "").replace(/\D/g, "")) ? `55${String(l.celular).replace(/\D/g, "")}` : ""}?text=${encodeURIComponent(l.texto)}`, "_blank", "noopener"); return; }
        enviarLink(r, () => {});
    });
    $m.find("#gl_atualizar").on("click", function () {
        if (this.hasAttribute("data-sem-permissao")) return;
        // A efetivação pode abrir outra janela (cartão, dados dos títulos novos): esta sai antes
        $m.one("hidden.bs.modal", async () => {
            const d = await atualizarLink(r, () => { if (aoAlterar) aoAlterar(); });
            if (d && d.situacao && d.situacao.status === "WAITING") reabrir();
        }).modal("hide");
    });
}

// ----------------------------------------------------------------------------------------------- formulário

/** Serviços ligados na empresa, na ordem em que aparecem: [chave, nome, dados do contexto]. */
const servicosDe = (c) => [["gateway", "MaestriaTech Pagamentos", c.gateway], ["pix", "PIX Sicredi", c.pix], ["bbpay", "BB Pay", c.bbpay]].filter(([, , s]) => s && s.ativo);
const validadeDe = (s) => `${s.tipo ? `Tipo de recebimento ${escapar(s.tipo.codigo)} - ${escapar(s.tipo.nome)}. ` : ""}O link vale por ${s.validade} ${s.unidade === "MINUTO" ? "minuto(s)" : "dia(s)"}.`;
const caixaMetodo = (classe, prefixo, m) => `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input ${classe}" id="${prefixo}${m.codigo}" value="${m.codigo}" checked>
                    <label class="custom-control-label" for="${prefixo}${m.codigo}">${escapar(m.nome)}</label></div>`;

function formulario(c, origem) {
    const orcamento = origem === "ORCAMENTO";
    const p = c.cliente || {};
    const g = c.gateway;
    const servicos = servicosDe(c);
    const prontos = servicos.filter(([, , s]) => s.disponivel);
    const bb = c.bbpay && c.bbpay.disponivel ? c.bbpay : null;
    const cartao = g.metodos.some((m) => m.codigo === "CREDITO");
    const avisos = servicos.filter(([, , s]) => !s.disponivel).map(([, nome, s]) => [nome, s.motivo]);
    return `
        ${avisos.map(([n, m]) => `<div class="alert alert-warning py-2 small"><b>${n}:</b> ${escapar(m)}</div>`).join("")}
        ${prontos.length > 1 ? `<div class="form-group"><label for="gl_forma">Gerar por</label>
            <select id="gl_forma" class="form-control" data-segmentos>${prontos.map(([chave, nome], i) => `<option value="${chave}" ${i ? "" : "selected"}>${nome}</option>`).join("")}</select></div>`
        : `<input type="hidden" id="gl_forma" value="${prontos[0][0]}">${servicos.length > 1 ? `<p class="mb-3">Gerar por <b>${prontos[0][1]}</b></p>` : ""}`}

        <h6 class="font-weight-bold">Cliente</h6>
        <div class="form-row">
            <div class="form-group col-md-7"><label for="gl_nome" class="obrigatorio">Nome</label><input type="text" id="gl_nome" class="form-control" maxlength="100" value="${escapar(p.nome)}"></div>
            <div class="form-group col-md-5"><label for="gl_documento" class="obrigatorio">CPF/CNPJ</label><input type="text" id="gl_documento" class="form-control" maxlength="18" inputmode="numeric" value="${escapar(p.documento)}"></div>
            <div class="form-group col-md-5 gl-contato"><label for="gl_email" class="obrigatorio">E-mail</label><input type="email" id="gl_email" class="form-control" maxlength="100" value="${escapar(p.email)}"></div>
            <div class="form-group col-6 col-md-4 gl-contato"><label for="gl_celular" class="obrigatorio">Celular</label><input type="tel" id="gl_celular" class="form-control" maxlength="16" value="${escapar(p.celular)}"></div>
            <div class="form-group col-6 col-md-3 gl-so-gateway" id="gl_grupo_nascimento"><label for="gl_nascimento" class="obrigatorio">Nascimento</label><input type="date" id="gl_nascimento" class="form-control" value="${escapar(p.nascimento)}"></div>
        </div>
        <p class="ajuda mt-0">Os dados digitados aqui valem só para este link; o cadastro do cliente não é alterado.</p>

        <div class="gl-so-gateway">
            <h6 class="font-weight-bold">Formas de pagamento</h6>
            <div class="d-flex flex-wrap align-items-end mb-2" style="gap:.5rem 1.25rem">
                ${g.metodos.map((m) => caixaMetodo("gl-metodo", "gl_m_", m)).join("")}
            </div>
            <div class="form-row">
                ${cartao ? `<div class="form-group col-6 col-md-4" id="gl_grupo_parcelas"><label for="gl_parcelas">Parcelas no cartão, até</label>
                    <select id="gl_parcelas" class="form-control">${Array.from({ length: Math.max(g.parcelas, 1) }, (_, i) => `<option value="${i + 1}" ${i + 1 === g.parcelas ? "selected" : ""}>${i + 1}x</option>`).join("")}</select></div>` : ""}
            </div>
            <p class="ajuda mt-0">${validadeDe(g)}</p>
        </div>
        ${bb ? `<div class="gl-so-bbpay">
            <h6 class="font-weight-bold">Formas de pagamento</h6>
            <div class="d-flex flex-wrap align-items-end mb-2" style="gap:.5rem 1.25rem">${bb.metodos.map((m) => caixaMetodo("gl-metodo-bb", "gl_b_", m)).join("")}</div>
            <p class="ajuda mt-0">${validadeDe(bb)}</p>
            ${bb.sem_endereco ? '<div class="alert alert-warning py-2 small">O cadastro do cliente está sem endereço. O banco pode recusar o boleto sem ele.</div>' : ""}
        </div>` : ""}

        <h6 class="font-weight-bold">Valor</h6>
        ${orcamento ? `<div class="form-row"><div class="form-group col-6 col-md-4">${campoValor("gl_total", "Valor a cobrar", br(c.valor))}</div></div>
            <p class="ajuda mt-0">${escapar(c.nome ? `Total ${c.nome.startsWith("OS") ? "da" : "do"} ${c.nome}` : `Total do ${c.documento.toLowerCase().replace("orcamento", "registro")}`)}: ${moeda(c.valor)}. Informe menos para cobrar só uma parte (sinal).</p>` : `
        <div class="custom-control custom-switch mb-2" id="gl_grupo_varios"><input type="checkbox" class="custom-control-input" id="gl_varios"><label class="custom-control-label" for="gl_varios">Juntar outros títulos deste cliente no mesmo link</label></div>
        <div id="gl_avulso"><div class="form-row">
            <div class="form-group col-6 col-md-3">${campoValor("gl_titulo", "Título", br(c.valor), "readonly tabindex='-1'")}</div>
            <div class="form-group col-6 col-md-3">${campoValor("gl_juros", "Juros", br(0))}</div>
            <div class="form-group col-6 col-md-3">${campoValor("gl_desconto", "Desconto", br(0))}</div>
            <div class="form-group col-6 col-md-3">${campoValor("gl_total", "Total a cobrar", br(c.valor))}</div>
        </div></div>
        <div id="gl_agrupar" class="d-none">
            <div id="gl_titulos" class="mb-3"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando os títulos…</div>
            <div class="form-group"><label for="gl_modo">Como cobrar</label><select id="gl_modo" class="form-control" data-segmentos>
                <option value="baixa_direta" data-rotulo="Todos pelo link">Todos os títulos pelo link</option>
                <option value="desmembrar" data-rotulo="Uma parte e parcelar o resto">Uma parte pelo link e parcelar o restante</option></select></div>
            <div class="form-row">
                <div class="form-group col-6 col-md-3 gl-direta">${campoValor("gl_cobrado", "Valor a cobrar", "")}</div>
                <div class="form-group col-6 col-md-3 gl-parte">${campoValor("gl_valor_link", "Valor do link", "")}</div>
                <div class="form-group col-6 col-md-3 gl-parte"><label for="gl_restante">Parcelas do restante</label><input type="number" id="gl_restante" class="form-control text-right" min="1" max="120" value="1"></div>
                <div class="form-group col-6 col-md-3 gl-parte"><label for="gl_dias">Dias até a 1ª</label><input type="number" id="gl_dias" class="form-control text-right" min="0" value="30"></div>
                <div class="form-group col-6 col-md-3 gl-parte"><label for="gl_intervalo">Intervalo (dias)</label><input type="number" id="gl_intervalo" class="form-control text-right" min="0" value="30"></div>
                <div class="form-group col-6 col-md-3">${campoValor("gl_juros_varios", "Juros", "")}</div>
                <div class="form-group col-6 col-md-3">${campoValor("gl_desconto_varios", "Desconto", "")}</div>
            </div>
            <div id="gl_conta" role="status" aria-live="polite"></div>
        </div>`}`;
}

function ligarFormulario($m, c, { origem, codigo, aoGerar }) {
    const url = `${RAIZ[origem]}${encodeURIComponent(codigo)}/link_pagamento`;
    const $ = window.$;
    const v = (id) => $m.find(`#${id}`).val();
    let titulos = null;
    let vencimentos = {};
    let cobradoMexido = false;
    let conta = null;
    let rodada = 0;
    let espera = null;

    const forma = () => v("gl_forma");
    const varios = () => $m.find("#gl_varios").is(":checked");
    const escolhidos = () => $m.find(".gl-item:checked").map((_, x) => Number(x.value)).get();
    const documentoCnpj = () => String(v("gl_documento") || "").replace(/\D/g, "").length === 14;

    function mostrar() {
        const gateway = forma() === "gateway";
        const bbpay = forma() === "bbpay";
        if (bbpay) $m.find("#gl_varios").prop("checked", false);
        $m.find("#gl_grupo_varios").toggleClass("d-none", bbpay);
        $m.find(".gl-so-bbpay").toggleClass("d-none", !bbpay);
        // O BB Pay aceita o link sem e-mail e celular; o MaestriaTech Pagamentos exige os dois
        $m.find(".gl-contato").toggleClass("d-none", !gateway && !bbpay).find("label").toggleClass("obrigatorio", gateway);
        $m.find(".gl-so-gateway").toggleClass("d-none", !gateway);
        // A API exige a data também para empresa (sem ela no cadastro, é preciso digitar aqui)
        $m.find("#gl_grupo_nascimento").toggleClass("d-none", !gateway).find("label").text(documentoCnpj() ? "Abertura da empresa" : "Nascimento");
        $m.find("#gl_grupo_parcelas").toggleClass("d-none", !$m.find("#gl_m_CREDITO").is(":checked"));
        $m.find("#gl_avulso").toggleClass("d-none", varios());
        $m.find("#gl_agrupar").toggleClass("d-none", !varios());
        const direta = v("gl_modo") === "baixa_direta";
        $m.find(".gl-direta").toggleClass("d-none", !direta);
        $m.find(".gl-parte").toggleClass("d-none", direta);
    }

    function agrupamento() {
        const modo = v("gl_modo");
        const a = { modo, titulos: escolhidos() };
        const juros = numero(v("gl_juros_varios"));
        const desconto = numero(v("gl_desconto_varios"));
        if (juros !== null) a.juros = juros;
        if (desconto !== null) a.desconto = desconto;
        if (modo === "baixa_direta") { if (cobradoMexido && numero(v("gl_cobrado")) !== null) a.valor_cobrado = numero(v("gl_cobrado")); return a; }
        a.valor_link = numero(v("gl_valor_link"));
        a.parcelas = v("gl_restante"); a.dias = v("gl_dias"); a.intervalo = v("gl_intervalo");
        const quantidade = Math.min(Number(a.parcelas) || 0, 120);
        a.vencimentos = Array.from({ length: quantidade }, (_, i) => vencimentos[i] || "");
        return a;
    }

    /** Pede as contas à API e mostra o resumo (a última resposta vale). */
    async function simular() {
        if (!varios() || !titulos) return;
        const esta = ++rodada;
        conta = null;
        const a = agrupamento();
        const $c = $m.find("#gl_conta");
        if (!a.titulos.length) return void $c.html('<div class="ajuda">Marque os títulos do link.</div>');
        if (a.modo === "desmembrar" && !a.valor_link) return void $c.html('<div class="ajuda">Informe o valor que será cobrado pelo link.</div>');
        const r = await api_requisicao("POST", `${url}/simular`, a);
        if (esta !== rodada || !$m.closest("body").length) return;
        if (!r.ok) return void $c.html(`<div class="alert alert-warning py-2 small mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem)}</div>`);
        conta = r.dados;
        if (a.modo === "baixa_direta" && !cobradoMexido) $m.find("#gl_cobrado").val(br(conta.valor_cobrado));
        const resumo = `<div class="pd-indicadores mb-2">
            <div class="pd-indicador"><small>${conta.quantidade} título(s)</small><strong>${moeda(conta.total)}</strong></div>
            <div class="pd-indicador"><small>Juros / desconto</small><strong>${moeda(conta.juros)} / ${moeda(conta.desconto)}</strong></div>
            <div class="pd-indicador"><small>Cobrado no link</small><strong>${moeda(conta.valor_cobrado)}</strong></div></div>`;
        $c.html(resumo + (conta.modo === "baixa_direta"
            ? `<p class="ajuda mt-0 mb-0">${conta.confere ? "Depois do pagamento, todos os títulos marcados são baixados." : `<span class="text-danger">O valor a cobrar não bate com títulos + juros − desconto (${moeda(conta.valor_esperado)}).</span>`}</p>`
            : `<div class="table-responsive"><table class="table grid-padrao mb-1"><thead><tr><th>Título novo</th><th>Vencimento</th><th class="text-right">Valor</th></tr></thead><tbody>
                ${conta.parcelas.map((p, i) => `<tr><td>${escapar(p.documento)}${p.tipo === "LINK" ? ' <span class="badge badge-info">link</span>' : ""}</td>
                    <td>${p.tipo === "LINK" ? dataBr(p.vencimento) : `<input type="date" class="form-control form-control-sm gl-vencimento" style="max-width:170px" data-parcela="${i - 1}" value="${escapar(p.vencimento)}" aria-label="Vencimento da parcela ${p.parcela}">`}</td>
                    <td class="text-right grid-numero">${moeda(p.valor)}</td></tr>`).join("")}</tbody></table></div>
                <p class="ajuda mt-0 mb-0">Os títulos novos são criados só depois do pagamento do link. Vencimento em fim de semana vai para o próximo dia útil.</p>`));
    }
    const simularLogo = () => { conta = null; clearTimeout(espera); espera = setTimeout(simular, 350); };

    async function carregarTitulos() {
        let d;
        try { d = await consultar(`${url}/titulos`); } catch (r) { $m.find("#gl_titulos").html(`<div class="alert alert-warning py-2 small mb-0">${escapar(r.mensagem || "Não foi possível carregar os títulos.")}</div>`); return; }
        // O título em que a janela foi aberta fica no topo
        titulos = [...d.titulos].sort((a, b) => (b.codigo === Number(codigo)) - (a.codigo === Number(codigo)));
        $m.find("#gl_titulos").html(`<label>Títulos em aberto do cliente</label><div class="border rounded" style="max-height:230px;overflow:auto">
            ${titulos.map((t) => {
                const este = t.codigo === Number(codigo);
                return `<label class="d-flex align-items-center mb-0 px-2 py-1 border-bottom font-weight-normal" style="gap:.6rem;cursor:pointer">
                    <input type="checkbox" class="gl-item" value="${t.codigo}" ${este ? "checked disabled" : ""} ${t.bloqueio ? "disabled" : ""}>
                    <span class="flex-grow-1"><span class="grid-titulo">${escapar(t.documento || `Título ${t.codigo}`)}${este ? ' <span class="badge badge-light border">este título</span>' : ""}</span>
                    <span class="grid-subtitulo d-block">vence em ${dataBr(t.vencimento)}${t.parcela ? ` · parcela ${t.parcela}` : ""}${t.bloqueio ? ` · <span class="text-danger">${escapar(t.bloqueio)}</span>` : ""}</span></span>
                    <span class="grid-numero">${moeda(t.valor)}</span></label>`;
            }).join("")}</div>${titulos.length < 2 ? '<p class="ajuda mb-0">O cliente não tem outro título em aberto nesta empresa.</p>' : ""}`);
        simular();
    }

    const avulso = (id) => {
        const total = numero(v("gl_total"));
        const juros = numero(v("gl_juros")) || 0;
        const desconto = numero(v("gl_desconto")) || 0;
        if (id === "gl_total") {
            if (total === null || Number.isNaN(total)) return;
            const dif = cent(total) - cent(c.valor);
            if (cent(total) === cent(c.valor) + cent(juros) - cent(desconto)) return;
            $m.find("#gl_juros").val(br(dif > 0 ? dif / 100 : 0));
            $m.find("#gl_desconto").val(br(dif < 0 ? -dif / 100 : 0));
        } else $m.find("#gl_total").val(br((cent(c.valor) + cent(juros) - cent(desconto)) / 100));
    };

    $m.on("change", "#gl_forma, #gl_modo, #gl_varios, .gl-metodo", mostrar);
    $m.on("input", "#gl_documento", mostrar);
    $m.on("change", "#gl_varios", () => { if (varios() && !titulos) carregarTitulos(); });
    $m.on("change", ".gl-item, #gl_modo", () => { vencimentos = {}; cobradoMexido = false; simularLogo(); });
    $m.on("input", "#gl_restante, #gl_dias, #gl_intervalo", () => { vencimentos = {}; simularLogo(); });
    $m.on("input", "#gl_valor_link, #gl_juros_varios, #gl_desconto_varios", simularLogo);
    $m.on("input", "#gl_cobrado", () => { cobradoMexido = String(v("gl_cobrado")).trim() !== ""; simularLogo(); });
    $m.on("change", ".gl-vencimento", function () { vencimentos[$(this).data("parcela")] = this.value; simularLogo(); });
    $m.on("change", "#gl_juros, #gl_desconto, #gl_total", function () { if (origem === "RECEBER") avulso(this.id); });
    $m.on("blur", ".gl-valor", function () { const x = numero(this.value); if (x !== null && !Number.isNaN(x)) this.value = br(x); });

    function validar() {
        const falta = [];
        const exigir = (ok, id, texto) => { if (!ok) falta.push([id, texto]); };
        const digitos = (id) => String(v(id) || "").replace(/\D/g, "");
        exigir(String(v("gl_nome")).trim(), "gl_nome", "Nome do cliente");
        exigir([11, 14].includes(digitos("gl_documento").length), "gl_documento", "CPF ou CNPJ completo");
        if (forma() === "gateway") {
            exigir(/^\S+@\S+\.\S+$/.test(String(v("gl_email")).trim()), "gl_email", "E-mail do cliente");
            exigir(digitos("gl_celular").length >= 10, "gl_celular", "Celular com DDD");
            exigir(v("gl_nascimento"), "gl_nascimento", documentoCnpj() ? "Data de abertura da empresa (ou de nascimento do responsável)" : "Data de nascimento");
            exigir($m.find(".gl-metodo:checked").length, "gl_m_" + (c.gateway.metodos[0] || {}).codigo, "Ao menos uma forma de pagamento");
        }
        if (forma() === "bbpay") {
            const email = String(v("gl_email")).trim();
            exigir(!email || /^\S+@\S+\.\S+$/.test(email), "gl_email", "E-mail válido, ou deixe em branco");
            exigir(!digitos("gl_celular") || digitos("gl_celular").length >= 10, "gl_celular", "Celular com DDD, ou deixe em branco");
            exigir($m.find(".gl-metodo-bb:checked").length, "gl_b_" + (c.bbpay.metodos[0] || {}).codigo, "Ao menos uma forma de pagamento");
        }
        if (varios()) exigir(conta, v("gl_modo") === "desmembrar" ? "gl_valor_link" : "gl_cobrado", "Confira os valores dos títulos (veja o aviso abaixo dos campos)");
        else {
            exigir(numero(v("gl_total")) > 0, "gl_total", "Valor a cobrar maior que zero");
            if (origem === "RECEBER") ["gl_juros", "gl_desconto"].forEach((id) => exigir(!(numero(v(id)) < 0) && !Number.isNaN(numero(v(id))), id, id === "gl_juros" ? "Juros" : "Desconto"));
        }
        $m.find(".is-invalid").removeClass("is-invalid");
        if (!falta.length) return true;
        falta.forEach(([id]) => $m.find(`#${id}`).addClass("is-invalid"));
        Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${falta.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` })
            .then(() => $m.find(`#${falta[0][0]}`).trigger("focus"));
        return false;
    }

    async function gerar(confirmar = false) {
        if (!validar()) return;
        const corpo = { forma: forma(), cliente: { nome: v("gl_nome").trim(), documento: v("gl_documento").trim(), email: v("gl_email").trim(), celular: v("gl_celular").trim(), nascimento: v("gl_nascimento") } };
        if (corpo.forma === "gateway") {
            corpo.metodos = $m.find(".gl-metodo:checked").map((_, x) => x.value).get();
            if (corpo.metodos.includes("CREDITO")) corpo.parcelas_cartao = Number(v("gl_parcelas"));
        }
        if (corpo.forma === "bbpay") corpo.metodos = $m.find(".gl-metodo-bb:checked").map((_, x) => x.value).get();
        if (varios()) corpo.agrupamento = agrupamento();
        else {
            corpo.valor = numero(v("gl_total"));
            if (origem === "RECEBER") { corpo.juros = numero(v("gl_juros")) || 0; corpo.desconto = numero(v("gl_desconto")) || 0; }
        }
        if (confirmar) corpo.confirmar_diferenca = true;
        const $b = $m.find("#gl_gerar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Gerando…');
        const r = await api_requisicao("POST", url, corpo);
        $b.prop("disabled", false).html('<i class="fas fa-link mr-1"></i>Gerar link');
        if (r.ok) { toastr["success"](r.dados.message); return aoGerar(r.dados.link, corpo.cliente.nome); }
        if (r.status === 409 && r.dados && r.dados.confirmar === "diferenca") {
            const s = await Swal.fire({ icon: "question", title: "O valor não confere", text: r.mensagem, showCancelButton: true, confirmButtonText: "Gerar assim mesmo", cancelButtonText: "Revisar", confirmButtonColor: "#1e1d3f" });
            if (s.isConfirmed) gerar(true);
            return;
        }
        if (r.dados && Array.isArray(r.dados.campos)) r.dados.campos.forEach((id) => $m.find(`#gl_${id}`).addClass("is-invalid"));
        avisarErroApi(r, "Não foi possível gerar o link");
    }
    $m.find("#gl_gerar").on("click", () => gerar());
    mostrar();
}

/** Abre a janela do link do título (RECEBER) ou do orçamento, OS ou pedido (ORCAMENTO). */
export async function abrirGerarLink({ origem, codigo, subtitulo, aoAlterar }) {
    const $m = janela("Link de pagamento", subtitulo || "", "modal-lg");
    let c;
    try { c = await consultar(`${RAIZ[origem]}${encodeURIComponent(codigo)}/link_pagamento`); } catch (r) { return falhou($m, r); }
    const doLink = { origem, codigo, xkeychat: c.xkeychat, aoAlterar, reabrir: () => abrirGerarLink({ origem, codigo, subtitulo, aoAlterar }) };
    if (c.link) return desenharLink($m, c.link, { ...doLink, cliente: c.cliente && c.cliente.nome });
    if (c.bloqueio) return $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${escapar(c.bloqueio)}</div>`);
    const ligados = servicosDe(c);
    if (!ligados.some(([, , s]) => s.disponivel)) {
        const motivos = ligados.length ? ligados.map(([, nome, s]) => `${nome}: ${s.motivo}`) : [c.gateway.motivo].filter(Boolean);
        return $m.find(".modal-body").html(`<div class="alert alert-warning mb-0"><b>O link não pode ser gerado agora.</b>${motivos.map((m) => `<div class="mt-1">${escapar(m)}</div>`).join("")}</div>`);
    }
    $m.find(".modal-body").html(formulario(c, origem));
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="gl_gerar"><i class="fas fa-link mr-1"></i>Gerar link</button>`);
    if (window.iniciarSegmentos) window.iniciarSegmentos($m[0]);
    ligarFormulario($m, c, {
        origem, codigo,
        aoGerar: (link, cliente) => { desenharLink($m, link, { ...doLink, cliente }); if (aoAlterar) aoAlterar(); },
    });
}
