import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, dataBr, base } from "../../../helpers/acoes_registro.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { buscarServico, textoServico } from "../../../helpers/buscas/servico.js";
import { buscarRetrabalho, textoRetrabalho } from "../../../helpers/buscas/retrabalho.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { buscarGrupoProduto, textoGrupo } from "../../../helpers/buscas/grupo.js";
import { SITUACOES, situacaoDe } from "../utils/listagem.js";
import { itensMenu, ligarAcoesSolicitacao, avisar, vincularCompra, desvincularCompra } from "../utils/acoes.js";
import { htmlCompra, htmlFaturamento } from "../utils/detalhe.js"; // também abre os anexos (.abrir-anexo-servico / .abrir-anexo-sc)

/*
 * Compras > Solicitações de compra: formulário único (create/edit/view) para produtos e serviços.
 *
 * Criar: empresa, solicitante (o próprio usuário; outro só com 343.07) e várias linhas, cada uma com o tipo do item
 * (seletor Produto/Serviço) — cada linha vira uma solicitação:
 *   - produto: quantidade, data esperada e observação (como a grade do desktop; tabela solic_compra);
 *   - serviço: serviço do cadastro (busca compartilhada helpers/buscas/servico.js) ou, sem achar, a descrição livre;
 *     quantidade (2 casas), unidade informativa, escopo (obrigatório, mínimo de 20 caracteres), local, setor e centro de
 *     custo (opcionais), data desejada, observação e anexos (até 5 de 5 MB; "enviar ao fornecedor" aparece no link da
 *     cotação). Tabela solic_servico, só da web.
 *   - produto sem cadastro ("Não achei o produto", tabela solic_compra_sem_cadastro, chave "N-12"): descrição, quantidade,
 *     unidade e observação obrigatórias; grupo (busca compartilhada helpers/buscas/grupo.js), especificação, link de
 *     referência e anexos (até 5 de 5 MB) opcionais. O comprador cota e, na cotação, cadastra ou associa o produto; fora
 *     de cotação, "Associar a um produto" (Mais ações) liga a um produto que já existe. Depois disso a tela abre a
 *     solicitação de produto criada no lugar (registro.convertida).
 * Data esperada dos produtos: vem preenchida com hoje + os dias para compra do produto, do grupo ou do parâmetro da empresa
 * (GET /solicitacoes_compra/previsao); a que o usuário digitou não é trocada. Antes da prevista é urgência: fica em vermelho
 * e pede a justificativa. Na alteração vale a prevista gravada, até trocar o produto (ou o grupo do sem cadastro).
 * Antes de gravar avisa (sem bloquear) se já há solicitação aguardando do mesmo produto ou serviço.
 * Editar: só aguardando e sem cotação; o tipo é fixo pela rota (purchase_requests/edit|view ou servico/edit|view).
 * Visualizar: andamento (situação, motivo, cotação, associação), Compra (orçamento/pedido, fornecedor, previsão de entrega,
 * recebido X de Y, com "Vincular a orçamento/pedido" e "Desvincular" — 343.03), Faturamento (notas de entrada do pedido),
 * Mais ações e o histórico. A situação mostrada é a calculada pela API (aguardando, em compra, atendida, rejeitada).
 */

const LIMITE_ANEXOS = 5;
const MAX_ANEXO = 5 * 1024 * 1024;
const MIN_ESCOPO = 20;
const MAX_JUSTIFICATIVA = 500;
const ACEITOS = ".pdf,.jpg,.jpeg,.png,.gif,.webp,.doc,.docx,.xls,.xlsx,.txt,.csv,.dwg,.zip";
// Produto sem cadastro: os tipos que a API aceita (PDF, imagem, Word, Excel e texto)
const ACEITOS_SC = ".pdf,.jpg,.jpeg,.png,.gif,.webp,.doc,.docx,.xls,.xlsx,.txt";

let modo = "create";
let tipoRegistro = "P";       // tipo fixo de edit/view (P, S ou N = produto sem cadastro)
let alterado = false;
let registro = null;          // GET /solicitacoes_compra/:id ou /solicitacoes_compra/servico/:id (edit/view)
let itens = [];
let casas = 3;
let empresas = [];
let setores = [];
let centros = [];
let hoje = "";
const previsoes = new Map();  // "empresa|P:produto" ou "empresa|G:grupo" -> { dias, texto, data } da API

const qtdTexto = (v, c = casas) => (parseFloat(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: c });
// "3.000" (milhar, como qtdTexto formata ao sair do campo) vale 3000; "3,5" e "3.5" valem 3,5.
function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    const milhar = !limpo.includes(",") && /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(limpo);
    return parseFloat(limpo.includes(",") || milhar ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}
const tamanho = (b) => (b >= 1048576 ? `${(b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

const itemVazio = (tipo = "P") => ({
    tipo, produto: 0, nome: "", unidade: "", referencia: "", quantidade: 0, data_expec_receb: "", observacao: "",
    // Data prevista (tempo de compra): previsao = { dias, texto, data }; data_manual = o usuário digitou ou apagou a data
    previsao: null, data_manual: false, justificativa_urgencia: "",
    servico: 0, servico_nome: "", livre: false, descricao_livre: "", escopo: "", local_execucao: "", setor: "", centro_custo: "",
    data_desejada: "", anexos: [], anexos_novos: [], anexos_remover: [], anexos_enviar: {},
    // Produto sem cadastro (tipo P com sem_cadastro = true)
    sem_cadastro: false, sc_descricao: "", grupo: 0, grupo_nome: "", especificacao: "", link_referencia: "",
});

// ---------- Solicitante ----------

function definirSolicitante(codigo, texto) {
    $("#solicitante_id").val(codigo || "");
    $("#solicitante-texto").text(texto || "").removeClass("is-invalid");
}

function escolherSolicitante() {
    if (modo === "view") return;
    const aviso = avisoPermissao("outro");
    if (aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        return;
    }
    buscarColaborador({
        titulo: "Solicitante",
        aoSelecionar: (r) => { definirSolicitante(r.codigo, textoColaborador(r)); alterado = true; },
    });
}

// ---------- Retrabalho (opcional) ----------

function definirRetrabalho(codigo, texto) {
    $("#retrabalho_id").val(codigo || "");
    $("#retrabalho-texto").text(texto || "").removeClass("is-invalid");
}

function escolherRetrabalho() {
    buscarRetrabalho({
        titulo: "Retrabalho",
        aoSelecionar: (r) => { definirRetrabalho(r.codigo, textoRetrabalho(r)); alterado = true; },
        aoLimpar: () => { definirRetrabalho("", ""); alterado = true; },
        temValor: () => !!$("#retrabalho_id").val(),
    });
}

// ---------- Data esperada e urgência ----------

/** O que define a previsão da linha: o produto ou, no sem cadastro, o grupo (0 = sem grupo). Serviço não tem. */
function chavePrevisao(i) {
    if (i.tipo !== "P") return "";
    if (i.sem_cadastro) return `G:${Number(i.grupo) || 0}`;
    return i.produto ? `P:${i.produto}` : "";
}

/** Chave e previsão gravadas na solicitação aberta (edit/view): mudar o cadastro depois não muda a previsão dela. */
let gravada = { chave: "", previsao: null };

const itemUrgente = (i) => !!(i.tipo === "P" && i.data_expec_receb && i.previsao && i.previsao.data && i.data_expec_receb < i.previsao.data);

function textoPrevisao(i) {
    const p = i.previsao;
    if (!p || !p.data) return "";
    if (itemUrgente(i)) return `<span class="text-danger font-weight-bold">Urgente:</span> <span class="text-danger">o prazo normal de compra é ${p.texto ? `${escapar(p.texto)} (${dataBr(p.data)})` : dataBr(p.data)}.</span>`;
    return p.texto ? `Prazo de compra: ${escapar(p.texto)}.` : `Prevista pelo prazo de compra: ${dataBr(p.data)}.`;
}

/** Atualiza a dica, o vermelho e a justificativa da linha sem redesenhar (o usuário pode estar digitando nela). */
function pintarPrevisao(i, n) {
    if (i.tipo !== "P") return;
    const urgente = itemUrgente(i);
    const usar = modo !== "view" && i.previsao && i.previsao.data && i.data_expec_receb !== i.previsao.data
        ? ` <a href="#" class="item-usar-prevista">Usar ${dataBr(i.previsao.data)}</a>` : "";
    $(`#item_data_${n}`).toggleClass("item-data-urgente", urgente);
    $(`#item_previsao_${n}`).html(`${textoPrevisao(i)}${usar}`);
    $(`#item_urgencia_${n}`).toggleClass("d-none", !urgente);
}

/** Busca na API as previsões que faltam e aplica nas linhas; a data só muda onde o usuário não digitou. */
async function atualizarPrevisoes() {
    if (modo === "view") { itens.forEach(pintarPrevisao); return; }
    const filial = String($("#filial").val() || "");
    const daSolicitacao = (i) => !!registro && chavePrevisao(i) === gravada.chave;
    const faltam = [...new Set(itens.filter((i) => chavePrevisao(i) && !daSolicitacao(i)).map(chavePrevisao))].filter((c) => !previsoes.has(`${filial}|${c}`));
    if (faltam.length && filial) {
        const codigos = (tipo) => faltam.filter((c) => c.startsWith(tipo)).map((c) => c.slice(2)).join(",");
        const r = await api_get("/solicitacoes_compra/previsao", { filial, produtos: codigos("P:"), grupos: codigos("G:") }).catch(() => null);
        if (r && r.produtos && r.grupos) faltam.forEach((c) => previsoes.set(`${filial}|${c}`, (c.startsWith("P:") ? r.produtos : r.grupos)[c.slice(2)] || null));
        // A empresa mudou durante a consulta: vale a atualização disparada pela troca
        if (filial !== String($("#filial").val() || "")) return;
    }
    itens.forEach((i, n) => {
        const chave = chavePrevisao(i);
        i.previsao = daSolicitacao(i) ? gravada.previsao : ((chave && previsoes.get(`${filial}|${chave}`)) || null);
        if (i.tipo === "P" && !i.data_manual) {
            i.data_expec_receb = (i.previsao && i.previsao.data) || "";
            $(`#item_data_${n}`).val(i.data_expec_receb);
        }
        pintarPrevisao(i, n);
    });
}

/** Campo da justificativa: só aparece quando a data esperada é anterior à prevista. */
function campoUrgencia(i, n) {
    const leitura = modo === "view";
    return `<div class="col-12${itemUrgente(i) ? "" : " d-none"}" id="item_urgencia_${n}">
                    <div class="form-group">
                        <label for="item_justificativa_${n}" class="obrigatorio text-danger">Justificativa da urgência</label>
                        <textarea id="item_justificativa_${n}" class="form-control item-justificativa" rows="2" maxlength="${MAX_JUSTIFICATIVA}" ${leitura ? "disabled" : ""}
                            placeholder="${leitura ? "Não informada" : "Por que a compra não pode esperar o prazo normal"}">${escapar(i.justificativa_urgencia || "")}</textarea>
                        ${leitura ? "" : '<div class="ajuda">A data é anterior ao prazo normal de compra: o comprador recebe a solicitação como urgente, com esta justificativa.</div>'}
                    </div>
                </div>`;
}

// ---------- Linhas ----------

function cabecalhoLinha(i, n) {
    if (modo !== "create") return "";
    return `<div class="d-flex flex-wrap align-items-center justify-content-between item-tipo" style="gap:.5rem">
        <div class="form-group mb-0">
            <label class="sr-only" for="item_tipo_${n}">Tipo do item ${n + 1}</label>
            <select id="item_tipo_${n}" class="form-control item-tipo-select" data-segmentos>
                <option value="P"${i.tipo === "P" ? " selected" : ""}>Produto</option>
                <option value="S"${i.tipo === "S" ? " selected" : ""}>Serviço</option>
            </select>
        </div>
        ${itens.length > 1 ? '<button type="button" class="btn btn-sm btn-light border item-remover" title="Remover esta linha"><i class="fas fa-trash-alt text-danger mr-1"></i>Remover</button>' : ""}
    </div>`;
}

function linhaProduto(i, n) {
    if (i.sem_cadastro) return linhaSemCadastro(i, n);
    const leitura = modo === "view";
    const varios = modo === "create";
    return `
            <div class="row">
                <div class="col-12 col-lg-6">
                    <div class="form-group">
                        <label class="obrigatorio" for="item_produto_${n}">${varios ? `Produto ${n + 1}` : "Produto"}</label>
                        <div class="input-group">
                            <span id="item_produto_${n}" class="form-control text-truncate item-produto${leitura ? " bg-light" : ""}" tabindex="0" role="button"
                                title="${escapar(i.produto ? `${i.produto} - ${i.nome}` : "")}">${i.produto ? escapar(`${i.produto} - ${i.nome}`) : '<span class="text-muted">Escolher o produto</span>'}</span>
                            ${leitura ? "" : `<div class="input-group-append">
                                <button type="button" class="btn btn-default item-buscar" title="Escolher o produto"><i class="fa fa-search"></i></button>
                            </div>`}
                        </div>
                        ${i.referencia ? `<div class="ajuda">Ref. ${escapar(i.referencia)}</div>` : ""}
                        ${modo === "create" ? '<div class="ajuda"><a href="#" class="item-alternar-sc">Não achei o produto no cadastro</a></div>' : ""}
                    </div>
                </div>
                <div class="col-6 col-lg-3">
                    <div class="form-group">
                        <label for="item_quantidade_${n}" class="obrigatorio">Quantidade${i.unidade ? ` (${escapar(i.unidade)})` : ""}</label>
                        <input type="text" id="item_quantidade_${n}" class="form-control text-right item-quantidade" inputmode="decimal" value="${i.quantidade ? qtdTexto(i.quantidade) : ""}" ${leitura ? "disabled" : ""}>
                    </div>
                </div>
                <div class="col-6 col-lg-3">
                    <div class="form-group">
                        <label for="item_data_${n}">Data esperada</label>
                        <input type="date" id="item_data_${n}" class="form-control item-data" min="${escapar(hoje)}" value="${escapar(i.data_expec_receb || "")}" ${leitura ? "disabled" : ""}>
                        <div class="ajuda" id="item_previsao_${n}" aria-live="polite"></div>
                    </div>
                </div>
                ${campoUrgencia(i, n)}
                <div class="col-12">
                    <div class="form-group">
                        <label for="item_observacao_${n}" class="obrigatorio">Observação</label>
                        <textarea id="item_observacao_${n}" class="form-control item-observacao" rows="2" maxlength="2000" ${leitura ? "disabled" : ""}
                            placeholder="Para que é a compra (obra, setor, cliente, reposição...)">${escapar(i.observacao || "")}</textarea>
                    </div>
                </div>
            </div>`;
}

/** Produto que ainda não está no cadastro: o solicitante descreve o que precisa (o comprador cota e cadastra). */
function linhaSemCadastro(i, n) {
    const leitura = modo === "view";
    const rotulo = modo === "create" ? `Produto ${n + 1}` : "Produto";
    const link = String(i.link_referencia || "");
    const linkSeguro = /^https?:\/\//i.test(link) ? link : "";
    return `
            <div class="row">
                <div class="col-12 col-lg-6">
                    <div class="form-group">
                        <label class="obrigatorio" for="item_sc_descricao_${n}">${rotulo} <span class="badge badge-warning">sem cadastro</span></label>
                        <input type="text" id="item_sc_descricao_${n}" class="form-control item-sc-descricao" maxlength="255" value="${escapar(i.sc_descricao)}" ${leitura ? "disabled" : ""}
                            placeholder="O que precisa (ex.: TV 50 polegadas 4K)">
                        ${modo === "create" ? '<div class="ajuda"><a href="#" class="item-alternar-sc">Escolher um produto do cadastro</a></div>' : ""}
                    </div>
                </div>
                <div class="col-6 col-lg-2">
                    <div class="form-group">
                        <label for="item_quantidade_${n}" class="obrigatorio">Quantidade</label>
                        <input type="text" id="item_quantidade_${n}" class="form-control text-right item-quantidade" inputmode="decimal" value="${i.quantidade ? qtdTexto(i.quantidade) : ""}" ${leitura ? "disabled" : ""}>
                    </div>
                </div>
                <div class="col-6 col-lg-2">
                    <div class="form-group">
                        <label for="item_unidade_${n}" class="obrigatorio">Unidade</label>
                        <input type="text" id="item_unidade_${n}" class="form-control item-unidade" list="unidades_produto" maxlength="10" value="${escapar(i.unidade || "")}" ${leitura ? "disabled" : ""} placeholder="UN, CX, PC...">
                    </div>
                </div>
                <div class="col-12 col-lg-2">
                    <div class="form-group">
                        <label for="item_data_${n}">Data esperada</label>
                        <input type="date" id="item_data_${n}" class="form-control item-data" min="${escapar(hoje)}" value="${escapar(i.data_expec_receb || "")}" ${leitura ? "disabled" : ""}>
                        <div class="ajuda" id="item_previsao_${n}" aria-live="polite"></div>
                    </div>
                </div>
                ${campoUrgencia(i, n)}
                <div class="col-12 col-md-6">
                    <div class="form-group">
                        <label for="item_grupo_${n}">Grupo</label>
                        <div class="input-group">
                            <span id="item_grupo_${n}" class="form-control text-truncate item-grupo${leitura ? " bg-light" : ""}" tabindex="0" role="button" aria-label="Grupo do produto">${i.grupo ? escapar(i.grupo_nome || `Grupo ${i.grupo}`) : '<span class="text-muted">Não informado</span>'}</span>
                            ${leitura ? "" : '<div class="input-group-append"><button type="button" class="btn btn-default item-grupo-buscar" title="Escolher o grupo"><i class="fa fa-search"></i></button></div>'}
                        </div>
                        ${leitura ? "" : '<div class="ajuda">Opcional: ajuda o comprador a achar os fornecedores certos.</div>'}
                    </div>
                </div>
                <div class="col-12 col-md-6">
                    <div class="form-group">
                        <label for="item_link_${n}">Link de referência</label>
                        ${leitura && linkSeguro
                            ? `<div class="form-control bg-light text-truncate"><a href="${escapar(linkSeguro)}" target="_blank" rel="noopener noreferrer">${escapar(linkSeguro)}</a></div>`
                            : `<input type="url" id="item_link_${n}" class="form-control item-link" maxlength="500" value="${escapar(link)}" ${leitura ? "disabled" : ""} placeholder="Endereço de um produto parecido (opcional)">`}
                    </div>
                </div>
                <div class="col-12">
                    <div class="form-group">
                        <label for="item_especificacao_${n}">Especificação</label>
                        <textarea id="item_especificacao_${n}" class="form-control item-especificacao" rows="3" maxlength="5000" ${leitura ? "disabled" : ""}
                            placeholder="Características que o produto precisa ter: medidas, potência, conexões, cor...">${escapar(i.especificacao || "")}</textarea>
                        ${leitura ? "" : '<div class="ajuda">O fornecedor vê a descrição e a especificação no link da cotação.</div>'}
                    </div>
                </div>
                <div class="col-12">
                    <div class="form-group">
                        <label for="item_observacao_${n}" class="obrigatorio">Observação</label>
                        <textarea id="item_observacao_${n}" class="form-control item-observacao" rows="2" maxlength="2000" ${leitura ? "disabled" : ""}
                            placeholder="Para que é a compra (obra, setor, cliente, reposição...)">${escapar(i.observacao || "")}</textarea>
                    </div>
                </div>
                <div class="col-12">${anexosLinha(i, n)}</div>
            </div>`;
}

/** Setores da empresa escolhida (e o já gravado, mesmo inativo). */
function opcoesSetor(atual) {
    const filial = String($("#filial").val() || "");
    const lista = setores.filter((s) => (s.ativo !== "N" && (!filial || !s.filial || String(s.filial) === filial)) || String(s.codigo) === String(atual));
    const html = lista.map((s) => `<option value="${escapar(s.codigo)}"${String(s.codigo) === String(atual) ? " selected" : ""}>${escapar(`${s.codigo} - ${s.nome}`)}</option>`).join("");
    const falta = atual && !lista.some((s) => String(s.codigo) === String(atual)) ? `<option value="${escapar(atual)}" selected>Setor ${escapar(atual)}</option>` : "";
    return `<option value="">Não informado</option>${html}${falta}`;
}
function opcoesCentro(atual) {
    const html = centros.map((c) => `<option value="${escapar(c.codigo)}"${String(c.codigo) === String(atual) ? " selected" : ""}>${escapar(`${c.codigo} - ${c.nome}`)}</option>`).join("");
    const falta = atual && !centros.some((c) => String(c.codigo) === String(atual)) ? `<option value="${escapar(atual)}" selected>Centro de custo ${escapar(atual)}</option>` : "";
    return `<option value="">Não informado</option>${html}${falta}`;
}

function anexosLinha(i, n) {
    const leitura = modo === "view";
    const existentes = (i.anexos || []).filter((a) => !i.anexos_remover.includes(a.id));
    const enviar = (a) => (i.anexos_enviar[a.id] !== undefined ? i.anexos_enviar[a.id] : a.enviar_fornecedor) === "S";
    const linhasExistentes = existentes.map((a) => `
        <li class="d-flex flex-wrap align-items-center justify-content-between py-1" style="gap:.5rem">
            <a href="#" class="${i.sem_cadastro ? "abrir-anexo-sc" : "abrir-anexo-servico"}" data-solicitacao="${escapar(registro ? registro.codigo : "")}" data-anexo="${escapar(a.id)}" data-nome="${escapar(a.nome)}"><i class="fas fa-paperclip mr-1"></i>${escapar(a.nome)}</a>
            <span class="d-flex align-items-center" style="gap:.75rem">
                <span class="grid-subtitulo">${tamanho(a.tamanho)}</span>
                <label class="mb-0 small"><input type="checkbox" class="anexo-enviar" data-anexo="${escapar(a.id)}" ${enviar(a) ? "checked" : ""} ${leitura ? "disabled" : ""}> enviar ao fornecedor</label>
                ${leitura ? "" : `<button type="button" class="btn btn-sm btn-link text-danger p-0 anexo-remover" data-anexo="${escapar(a.id)}" title="Remover o anexo"><i class="fas fa-times"></i></button>`}
            </span>
        </li>`).join("");
    const linhasNovas = i.anexos_novos.map((a, k) => `
        <li class="d-flex flex-wrap align-items-center justify-content-between py-1" style="gap:.5rem">
            <span><i class="fas fa-paperclip mr-1"></i>${escapar(a.nome)} <span class="badge badge-light border">novo</span></span>
            <span class="d-flex align-items-center" style="gap:.75rem">
                <span class="grid-subtitulo">${tamanho(a.tamanho)}</span>
                <label class="mb-0 small"><input type="checkbox" class="anexo-novo-enviar" data-indice="${k}" ${a.enviar_fornecedor ? "checked" : ""}> enviar ao fornecedor</label>
                <button type="button" class="btn btn-sm btn-link text-danger p-0 anexo-novo-remover" data-indice="${k}" title="Tirar o arquivo"><i class="fas fa-times"></i></button>
            </span>
        </li>`).join("");
    const total = existentes.length + i.anexos_novos.length;
    if (leitura && !total) return "";
    return `<div class="anexos-servico">
        <div class="d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
            <span class="font-weight-bold small">Anexos <span class="text-muted">(${total} de ${LIMITE_ANEXOS})</span></span>
            ${leitura ? "" : `<label class="btn btn-sm btn-light border mb-0${total >= LIMITE_ANEXOS ? " disabled" : ""}" for="item_anexos_${n}"><i class="fas fa-paperclip mr-1"></i>Incluir arquivos</label>
                <input type="file" id="item_anexos_${n}" class="d-none item-anexos" multiple accept="${i.sem_cadastro ? ACEITOS_SC : ACEITOS}" ${total >= LIMITE_ANEXOS ? "disabled" : ""}>`}
        </div>
        ${total ? `<ul class="list-unstyled mb-1">${linhasExistentes}${linhasNovas}</ul>` : ""}
        ${leitura ? "" : `<div class="ajuda">${i.sem_cadastro ? "Foto, ficha técnica ou catálogo" : "Projeto, foto, desenho ou memorial"} (até 5 arquivos de 5 MB). Marque "enviar ao fornecedor" para o arquivo aparecer no link da cotação.</div>`}
    </div>`;
}

function linhaServico(i, n) {
    const leitura = modo === "view";
    const varios = modo === "create";
    const rotulo = varios ? `Serviço ${n + 1}` : "Serviço";
    const escopo = String(i.escopo || "");
    const campoServico = i.livre
        ? `<input type="text" id="item_livre_${n}" class="form-control item-livre" maxlength="255" value="${escapar(i.descricao_livre)}" ${leitura ? "disabled" : ""}
                placeholder="Descreva o serviço (o comprador associa ao cadastro)">`
        : `<div class="input-group">
                <span id="item_servico_${n}" class="form-control text-truncate item-servico${leitura ? " bg-light" : ""}" tabindex="0" role="button"
                    title="${escapar(i.servico ? `${i.servico} - ${i.servico_nome}` : "")}">${i.servico ? escapar(`${i.servico} - ${i.servico_nome}`) : '<span class="text-muted">Escolher o serviço</span>'}</span>
                ${leitura ? "" : `<div class="input-group-append"><button type="button" class="btn btn-default item-buscar-servico" title="Escolher o serviço"><i class="fa fa-search"></i></button></div>`}
            </div>`;
    const alternar = leitura ? "" : `<div class="ajuda"><a href="#" class="item-alternar-livre">${i.livre ? "Escolher um serviço do cadastro" : "Não encontrei o serviço no cadastro"}</a></div>`;
    return `
            <div class="row">
                <div class="col-12 col-lg-6">
                    <div class="form-group">
                        <label class="obrigatorio" for="${i.livre ? `item_livre_${n}` : `item_servico_${n}`}">${rotulo}${i.livre ? ' <span class="badge badge-warning">não cadastrado</span>' : ""}</label>
                        ${campoServico}
                        ${alternar}
                        ${leitura && i.livre_original && i.servico ? `<div class="ajuda">Pedido original: ${escapar(i.livre_original)}</div>` : ""}
                    </div>
                </div>
                <div class="col-6 col-lg-3">
                    <div class="form-group">
                        <label for="item_quantidade_${n}" class="obrigatorio">Quantidade</label>
                        <input type="text" id="item_quantidade_${n}" class="form-control text-right item-quantidade" data-casas="2" inputmode="decimal" value="${i.quantidade ? qtdTexto(i.quantidade, 2) : ""}" ${leitura ? "disabled" : ""}>
                    </div>
                </div>
                <div class="col-6 col-lg-3">
                    <div class="form-group">
                        <label for="item_unidade_${n}">Unidade</label>
                        <input type="text" id="item_unidade_${n}" class="form-control item-unidade" list="unidades_servico" maxlength="10" value="${escapar(i.unidade || "")}" ${leitura ? "disabled" : ""} placeholder="UN, H, DIA...">
                    </div>
                </div>
                <div class="col-12">
                    <div class="form-group">
                        <label for="item_escopo_${n}" class="obrigatorio">Escopo</label>
                        <textarea id="item_escopo_${n}" class="form-control item-escopo" rows="3" maxlength="5000" ${leitura ? "disabled" : ""}
                            placeholder="O que deve ser feito: serviço, medidas, materiais, condições, horários...">${escapar(escopo)}</textarea>
                        ${leitura ? "" : `<div class="ajuda d-flex justify-content-between"><span>O fornecedor vê este texto na cotação. Mínimo de ${MIN_ESCOPO} caracteres.</span><span class="item-contador text-nowrap">${escopo.trim().length} caracteres</span></div>`}
                    </div>
                </div>
                <div class="col-12 col-md-6 col-lg-4">
                    <div class="form-group">
                        <label for="item_local_${n}">Local de execução</label>
                        <input type="text" id="item_local_${n}" class="form-control item-local" maxlength="255" value="${escapar(i.local_execucao || "")}" ${leitura ? "disabled" : ""} placeholder="Onde o serviço será feito">
                    </div>
                </div>
                <div class="col-6 col-md-3 col-lg-2">
                    <div class="form-group">
                        <label for="item_data_desejada_${n}">Data desejada</label>
                        <input type="date" id="item_data_desejada_${n}" class="form-control item-data-desejada" min="${escapar(hoje)}" value="${escapar(i.data_desejada || "")}" ${leitura ? "disabled" : ""}>
                    </div>
                </div>
                <div class="col-6 col-md-3 col-lg-3">
                    <div class="form-group">
                        <label for="item_setor_${n}">Setor</label>
                        <select id="item_setor_${n}" class="form-control item-setor" ${leitura ? "disabled" : ""}>${opcoesSetor(i.setor)}</select>
                    </div>
                </div>
                <div class="col-12 col-md-6 col-lg-3">
                    <div class="form-group">
                        <label for="item_centro_${n}">Centro de custo</label>
                        <select id="item_centro_${n}" class="form-control item-centro" ${leitura ? "disabled" : ""}>${opcoesCentro(i.centro_custo)}</select>
                    </div>
                </div>
                <div class="col-12">
                    <div class="form-group">
                        <label for="item_observacao_${n}">Observação interna</label>
                        <textarea id="item_observacao_${n}" class="form-control item-observacao" rows="2" maxlength="2000" ${leitura ? "disabled" : ""}
                            placeholder="Só para a equipe (não vai para o fornecedor)">${escapar(i.observacao || "")}</textarea>
                    </div>
                </div>
                <div class="col-12">${anexosLinha(i, n)}</div>
            </div>`;
}

function desenharItens() {
    const produtos = itens.filter((i) => i.tipo === "P").length;
    const servicos = itens.length - produtos;
    $("#resumo_itens").text(modo === "create" && itens.length > 1
        ? `· ${[produtos ? `${produtos} ${produtos === 1 ? "produto" : "produtos"}` : "", servicos ? `${servicos} ${servicos === 1 ? "serviço" : "serviços"}` : ""].filter(Boolean).join(" e ")}`
        : "");
    $("#lista_itens").html(itens.map((i, n) => `
        <div class="item-solicitacao" data-indice="${n}">
            ${cabecalhoLinha(i, n)}
            ${i.tipo === "S" ? linhaServico(i, n) : linhaProduto(i, n)}
            <div class="is-solicitacao-aviso text-warning d-none" id="item_aviso_${n}"></div>
        </div>`).join(""));
    if (window.iniciarSegmentos) window.iniciarSegmentos(document.getElementById("lista_itens"));
    itens.forEach(pintarPrevisao);
    atualizarPrevisoes();
}

const indiceDe = (el) => Number($(el).closest(".item-solicitacao").data("indice"));

function escolherProduto(n) {
    if (modo === "view") return;
    buscarProduto({
        titulo: "Produto a solicitar",
        detalhe: (p) => (itens.some((i, k) => k !== n && i.tipo === "P" && String(i.produto) === String(p.codigo)) ? "Já está nesta solicitação" : ""),
        aoSelecionar: (p) => {
            if (Number(p.grade) > 0) {
                Swal.fire({ icon: "info", title: "Produto com grade", text: "Produtos com grade (tamanho, cor...) ainda são solicitados pelo SAX desktop.", confirmButtonColor: "#06afa8" });
                return;
            }
            const outra = itens.findIndex((i, k) => k !== n && i.tipo === "P" && String(i.produto) === String(p.codigo));
            if (outra >= 0) {
                Swal.fire({ icon: "info", title: "Produto já incluído", text: `Este produto já está na linha ${outra + 1}: some a quantidade nela.`, confirmButtonColor: "#06afa8" });
                return;
            }
            lerItensDaTela();
            Object.assign(itens[n], { produto: Number(p.codigo), nome: String(p.descricao || "").trim(), unidade: p.unidade || "", referencia: p.num_original || "", sem_cadastro: false });
            alterado = true;
            desenharItens();
            $(`#item_quantidade_${n}`).trigger("focus");
        },
    });
}

function escolherServico(n) {
    if (modo === "view") return;
    buscarServico({
        titulo: "Serviço a solicitar",
        detalhe: (s) => (itens.some((i, k) => k !== n && i.tipo === "S" && String(i.servico) === String(s.codigo)) ? "Já está nesta solicitação" : ""),
        aoSelecionar: (s) => {
            lerItensDaTela();
            Object.assign(itens[n], { servico: Number(s.codigo), servico_nome: String(s.descricao || "").trim(), livre: false });
            alterado = true;
            desenharItens();
            $(`#item_quantidade_${n}`).trigger("focus");
        },
    });
}

function lerItensDaTela() {
    itens.forEach((i, n) => {
        if (!$(`#item_quantidade_${n}`).length) return;
        i.quantidade = numeroDigitado($(`#item_quantidade_${n}`).val());
        i.observacao = String($(`#item_observacao_${n}`).val() || "");
        if (i.tipo === "P") {
            i.data_expec_receb = $(`#item_data_${n}`).val() || "";
            i.justificativa_urgencia = String($(`#item_justificativa_${n}`).val() || "");
            if (i.sem_cadastro) {
                i.sc_descricao = String($(`#item_sc_descricao_${n}`).val() || "");
                i.unidade = String($(`#item_unidade_${n}`).val() || "").trim();
                i.especificacao = String($(`#item_especificacao_${n}`).val() || "");
                if ($(`#item_link_${n}`).length) i.link_referencia = String($(`#item_link_${n}`).val() || "").trim();
            }
        } else {
            if ($(`#item_livre_${n}`).length) i.descricao_livre = String($(`#item_livre_${n}`).val() || "");
            i.unidade = String($(`#item_unidade_${n}`).val() || "").trim();
            i.escopo = String($(`#item_escopo_${n}`).val() || "");
            i.local_execucao = String($(`#item_local_${n}`).val() || "");
            i.data_desejada = $(`#item_data_desejada_${n}`).val() || "";
            i.setor = $(`#item_setor_${n}`).val() || "";
            i.centro_custo = $(`#item_centro_${n}`).val() || "";
        }
    });
}

/** Lê os arquivos escolhidos (base64), respeitando o limite de quantidade e de tamanho. */
async function incluirArquivos(n, arquivos) {
    lerItensDaTela();
    const i = itens[n];
    const existentes = (i.anexos || []).filter((a) => !i.anexos_remover.includes(a.id)).length;
    const problemas = [];
    for (const f of arquivos) {
        if (existentes + i.anexos_novos.length >= LIMITE_ANEXOS) { problemas.push(`${f.name}: limite de ${LIMITE_ANEXOS} arquivos por solicitação.`); continue; }
        if (f.size > MAX_ANEXO) { problemas.push(`${f.name}: passa de 5 MB.`); continue; }
        if (!f.size) { problemas.push(`${f.name}: arquivo vazio.`); continue; }
        const conteudo = await new Promise((ok) => {
            const leitor = new FileReader();
            leitor.onload = () => ok(String(leitor.result || "").replace(/^data:[^,]*,/, ""));
            leitor.onerror = () => ok("");
            leitor.readAsDataURL(f);
        });
        if (!conteudo) { problemas.push(`${f.name}: não foi possível ler o arquivo.`); continue; }
        i.anexos_novos.push({ nome: f.name, tamanho: f.size, conteudo, enviar_fornecedor: false });
        alterado = true;
    }
    desenharItens();
    if (problemas.length) Swal.fire({ icon: "warning", title: "Alguns arquivos ficaram de fora", html: `<ul class="text-left mb-0">${problemas.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>`, confirmButtonColor: "#06afa8" });
}

// ---------- Gravação ----------

/** Pedaço da rota do registro pelo tipo: serviço (servico/), produto sem cadastro (sem_cadastro/) ou produto. */
const prefixoRota = (tipo) => ({ S: "servico/", N: "sem_cadastro/" }[String(tipo).toUpperCase()] || "");

function validar() {
    const pendentes = [];
    let foco = null;
    const marcar = (seletor, texto) => { pendentes.push(texto); $(seletor).addClass("is-invalid"); if (!foco) foco = seletor; };
    $(".is-invalid").removeClass("is-invalid");
    const conferirUrgencia = (i, n, r) => { if (itemUrgente(i) && !i.justificativa_urgencia.trim()) marcar(`#item_justificativa_${n}`, `${r}justificativa da urgência (data anterior a ${dataBr(i.previsao.data)})`); };
    if (!$("#filial").val()) marcar("#filial", "Empresa");
    if (!$("#solicitante_id").val()) marcar("#solicitante-texto", "Solicitante");
    itens.forEach((i, n) => {
        const r = itens.length > 1 ? `${i.tipo === "S" ? "Serviço" : "Produto"} da linha ${n + 1}: ` : "";
        if (i.tipo === "P" && i.sem_cadastro) {
            if (!String(i.sc_descricao || "").trim()) marcar(`#item_sc_descricao_${n}`, `${r}descrição do produto`);
            if (!(i.quantidade > 0)) marcar(`#item_quantidade_${n}`, `${r}quantidade maior que zero`);
            if (!String(i.unidade || "").trim()) marcar(`#item_unidade_${n}`, `${r}unidade`);
            if (i.data_expec_receb && hoje && i.data_expec_receb < hoje && !(registro && registro.data_expec_receb === i.data_expec_receb)) marcar(`#item_data_${n}`, `${r}data esperada a partir de hoje`);
            conferirUrgencia(i, n, r);
            if (i.link_referencia && !/^(https?:\/\/)?[^\s/]+\.[^\s]+$/i.test(i.link_referencia)) marcar(`#item_link_${n}`, `${r}link de referência válido (ex.: https://loja.com.br/produto)`);
            if (!String(i.observacao || "").trim()) marcar(`#item_observacao_${n}`, `${r}observação`);
            return;
        }
        if (i.tipo === "P") {
            if (!i.produto) marcar(`#item_produto_${n}`, `${r}produto (ou "Não achei o produto no cadastro")`);
            if (!(i.quantidade > 0)) marcar(`#item_quantidade_${n}`, `${r}quantidade maior que zero`);
            if (i.data_expec_receb && hoje && i.data_expec_receb < hoje && !(registro && registro.data_expec_receb === i.data_expec_receb)) marcar(`#item_data_${n}`, `${r}data esperada a partir de hoje`);
            conferirUrgencia(i, n, r);
            if (!String(i.observacao || "").trim()) marcar(`#item_observacao_${n}`, `${r}observação`);
            return;
        }
        if (i.livre && !String(i.descricao_livre || "").trim()) marcar(`#item_livre_${n}`, `${r}descrição do serviço`);
        if (!i.livre && !i.servico) marcar(`#item_servico_${n}`, `${r}serviço (ou "Não encontrei o serviço no cadastro")`);
        if (!(i.quantidade > 0)) marcar(`#item_quantidade_${n}`, `${r}quantidade maior que zero`);
        else if (Math.abs(i.quantidade * 100 - Math.round(i.quantidade * 100)) > 1e-6) marcar(`#item_quantidade_${n}`, `${r}quantidade com até 2 casas decimais`);
        if (String(i.escopo || "").trim().length < MIN_ESCOPO) marcar(`#item_escopo_${n}`, `${r}escopo com pelo menos ${MIN_ESCOPO} caracteres`);
        if (i.data_desejada && hoje && i.data_desejada < hoje && !(registro && registro.data_desejada === i.data_desejada)) marcar(`#item_data_desejada_${n}`, `${r}data desejada a partir de hoje`);
    });
    if (pendentes.length) {
        Swal.fire({ icon: "warning", title: "Preencha os campos", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>`, confirmButtonColor: "#06afa8" })
            .then(() => $(foco).trigger("focus"));
        return false;
    }
    return true;
}

/** Aviso do desktop: já existe solicitação aguardando do mesmo produto ou serviço (pergunta se continua). */
async function confirmarRepetidas() {
    const produtos = [...new Set(itens.filter((i) => i.tipo === "P" && !i.sem_cadastro).map((i) => i.produto).filter(Boolean))];
    const servicos = [...new Set(itens.filter((i) => i.tipo === "S" && !i.livre).map((i) => i.servico).filter(Boolean))];
    if (!produtos.length && !servicos.length) return true;
    const r = await api_get("/solicitacoes_compra/aguardando", {
        produtos: produtos.join(","), servicos: servicos.join(","),
        excluir: registro && tipoRegistro === "P" ? registro.codigo : 0, excluir_servico: registro && tipoRegistro === "S" ? registro.codigo : 0,
    }).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : [];
    const listaS = r && Array.isArray(r.servicos) ? r.servicos : [];
    if (!lista.length && !listaS.length) return true;
    const resp = await Swal.fire({
        icon: "question", title: "Já existe solicitação aguardando",
        html: `<p class="text-left">Já há solicitação aguardando atendimento para:</p>
            <ul class="text-left small mb-0">${lista.map((s) => `<li><b>${escapar(`${s.produto} - ${s.descricao}`)}</b>: solicitação ${s.codigo} de ${dataBr(s.data)}, ${qtdTexto(s.quantidade)} ${escapar(s.unidade || "")}, ${escapar(s.solicitante_nome || "")} (empresa ${s.filial})${s.cotacao ? `, na cotação ${s.cotacao}` : ""}</li>`).join("")}
            ${listaS.map((s) => `<li><b>${escapar(`${s.servico} - ${s.descricao}`)}</b>: solicitação ${escapar(s.numero)} de ${dataBr(s.data)}, ${qtdTexto(s.quantidade, 2)} ${escapar(s.unidade || "")}, ${escapar(s.solicitante_nome || "")} (empresa ${s.filial})${s.cotacao ? `, na cotação ${s.cotacao}` : ""}${s.escopo ? `<div class="text-muted">${escapar(s.escopo)}</div>` : ""}</li>`).join("")}</ul>
            ${listaS.length ? '<p class="text-left small text-muted mt-2 mb-0">Serviços iguais podem ser pedidos distintos (ex.: manutenção de duas máquinas): confira o escopo.</p>' : ""}`,
        showCancelButton: true, confirmButtonText: "Gravar assim mesmo", cancelButtonText: "Voltar e revisar", confirmButtonColor: "#1e1d3f",
    });
    return resp.isConfirmed;
}

// data_automatica: sem a previsão na tela (consulta falhou), a API preenche a data que o usuário não mexeu
const corpoData = (i) => ({
    data_expec_receb: i.data_expec_receb || "", justificativa_urgencia: itemUrgente(i) ? i.justificativa_urgencia.trim() : "",
    data_automatica: !i.data_manual && !i.data_expec_receb,
});
const corpoProduto = (i) => ({ tipo: "P", produto: i.produto, quantidade: i.quantidade, ...corpoData(i), observacao: i.observacao });
const corpoSemCadastro = (i) => ({
    tipo: "N",
    sem_cadastro: { descricao: String(i.sc_descricao || "").trim(), unidade: String(i.unidade || "").trim(), grupo: Number(i.grupo) || 0, especificacao: i.especificacao || "", link_referencia: i.link_referencia || "" },
    quantidade: i.quantidade, ...corpoData(i), observacao: i.observacao,
    anexos_novos: i.anexos_novos.map((a) => ({ nome: a.nome, conteudo: a.conteudo, enviar_fornecedor: a.enviar_fornecedor })),
});
const corpoServico = (i) => ({
    tipo: "S", servico: i.livre ? 0 : i.servico, descricao_livre: i.livre ? String(i.descricao_livre || "").trim() : (i.descricao_livre || ""),
    quantidade: i.quantidade, unidade: i.unidade, escopo: i.escopo, local_execucao: i.local_execucao, setor: Number(i.setor) || 0,
    centro_custo: Number(i.centro_custo) || 0, data_desejada: i.data_desejada || "", observacao: i.observacao,
    anexos_novos: i.anexos_novos.map((a) => ({ nome: a.nome, conteudo: a.conteudo, enviar_fornecedor: a.enviar_fornecedor })),
});

async function salvar() {
    lerItensDaTela();
    await atualizarPrevisoes();
    if (!validar()) return;
    if (!(await confirmarRepetidas())) return;
    const cabecalho = { filial: Number($("#filial").val()), solicitante: Number($("#solicitante_id").val()), retrabalho_id: Number($("#retrabalho_id").val()) || null };
    let r;
    if (modo === "create") {
        r = await api_requisicao("POST", "/solicitacoes_compra/", { ...cabecalho, itens: itens.map((i) => (i.tipo === "S" ? corpoServico(i) : (i.sem_cadastro ? corpoSemCadastro(i) : corpoProduto(i)))) });
    } else if (tipoRegistro === "N") {
        const i = itens[0];
        const { tipo, ...dados } = corpoSemCadastro(i);
        r = await api_requisicao("PUT", `/solicitacoes_compra/sem_cadastro/${registro.codigo}`, { ...cabecalho, ...dados, anexos_remover: i.anexos_remover, anexos_enviar: i.anexos_enviar });
    } else if (tipoRegistro === "S") {
        const i = itens[0];
        const { tipo, ...dados } = corpoServico(i);
        r = await api_requisicao("PUT", `/solicitacoes_compra/servico/${registro.codigo}`, { ...cabecalho, ...dados, anexos_remover: i.anexos_remover, anexos_enviar: i.anexos_enviar });
    } else {
        const { tipo, ...dados } = corpoProduto(itens[0]);
        r = await api_requisicao("PUT", `/solicitacoes_compra/${registro.codigo}`, { ...cabecalho, ...dados });
    }
    if (!r.ok) { await avisar(r, "Não foi possível salvar"); return; }
    alterado = false;
    toastr["success"](r.mensagem || "Solicitação gravada.", "Sucesso");
    const chaves = (r.dados && r.dados.chaves) || [];
    let destino;
    if (modo === "create") {
        if (chaves.length === 1) destino = `${prefixoRota(chaves[0].charAt(0))}view/${chaves[0].slice(2)}`;
        else destino = "";
    } else {
        destino = `${prefixoRota(tipoRegistro)}view/${registro.codigo}`;
    }
    setTimeout(() => { location.href = `${base()}/purchase/purchase_requests${destino ? `/${destino}` : ""}`; }, 600);
}

// ---------- Visualização ----------

/** Aviso no topo: em compra no pedido X (fornecedor), entrega prevista; atendida pela nota; voltou a aguardar. */
function textoAviso(s) {
    const c = s.compra;
    const sc = situacaoDe(s);
    if (sc === "C" && c) {
        const rotulo = c.tipo === "P" ? "pedido" : "orçamento";
        return `<i class="fas fa-shopping-cart mr-1"></i>Em compra no ${rotulo} <b>${escapar(c.numero)}</b>${c.fornecedor_nome ? ` (${escapar(c.fornecedor_nome)})` : ""}${c.comprador_nome ? `, comprador <b>${escapar(c.comprador_nome)}</b>` : ""}${c.tipo === "O" && c.situacao === "EA" ? ", aguardando aprovação" : ""}${c.previsao_entrega ? `, entrega prevista para <b>${dataBr(c.previsao_entrega)}</b>${c.previsao_vencida ? ' <span class="badge badge-danger">vencida</span>' : ""}` : ""}${c.quantidade_recebida > 0 ? `; ${escapar(s.recebido_texto || "")}` : ""}.`;
    }
    if (sc === "A" && s.atendimento && s.atendimento.por_nota) return `<i class="fas fa-check-circle text-success mr-1"></i>Atendida em <b>${dataBr(s.atendimento.data)}</b> pela nota de entrada ${escapar(s.atendimento.nota || "")}${c ? ` do ${c.tipo === "P" ? "pedido" : "orçamento"} ${escapar(c.numero)}` : ""}.`;
    if (sc === "W" && s.aviso_compra) return `<i class="fas fa-exclamation-triangle text-warning mr-1"></i>Voltou a aguardar: ${escapar(s.aviso_compra)}. Use <b>Mais ações &gt; Voltar para aguardando</b> para soltá-la e levar a outra cotação ou orçamento.`;
    return "";
}

/** Cards Compra e Faturamento (visualização) e os botões Vincular/Desvincular. */
function desenharCompra() {
    const s = registro;
    const c = s.compra;
    const casasQtd = s.tipo === "S" ? 2 : casas;
    const sc = situacaoDe(s);
    const podeVincular = sc === "W" && s.situacao !== "R" && !s.em_cotacao && !(s.tipo === "S" && s.nao_cadastrado) && s.tipo !== "N";
    const podeDesvincular = !!(c && c.origem === "vinculo" && sc === "C");
    const html = c ? htmlCompra(s, { casas: casasQtd, titulo: false })
        : s.tipo === "N" ? ""
        : podeVincular ? '<p class="text-muted mb-2">Ainda não está em orçamento nem em pedido de compra. Leve a uma cotação ou use <b>Vincular a orçamento/pedido</b> quando a compra já foi feita sem cotação.</p>' : "";
    $("#compra").html(html);
    $("#card_compra").toggleClass("d-none", !html);
    $("#btn_vincular").toggleClass("d-none", !podeVincular);
    $("#btn_desvincular").toggleClass("d-none", !podeDesvincular);
    const fat = htmlFaturamento(s, { casas: casasQtd, titulo: false });
    $("#faturamento").html(fat);
    $("#card_faturamento").toggleClass("d-none", !fat);
    const aviso = textoAviso(s);
    $("#aviso_situacao").html(aviso).toggleClass("d-none", !aviso);
}

function desenharAndamento() {
    const s = registro;
    const [nome, cor] = SITUACOES[situacaoDe(s)] || [s.situacao_nome, "secondary"];
    const selos = [`<span class="badge badge-${cor} p-2">${escapar(nome)}</span>`];
    if (s.tipo === "S") selos.unshift('<span class="badge badge-info p-2">Serviço</span>');
    if (s.tipo === "N") selos.unshift('<span class="badge badge-warning p-2">Sem cadastro</span>');
    if (s.tipo === "S" && s.nao_cadastrado) selos.push('<span class="badge badge-warning p-2">Serviço não cadastrado</span>');
    if (s.urgente) selos.push('<span class="badge badge-danger p-2">Urgente</span>');
    if (s.geracao === "A") selos.push('<span class="badge badge-info p-2">Automática</span>');
    $("#selos_solicitacao").html(selos.join(" "));
    $("#solicitacao_subtitulo").text(`${s.descricao || ""} · solicitada em ${dataBr(s.data)}${s.solicitante_nome ? ` por ${s.solicitante_nome}` : ""}`);
    const nomesCotacao = { EA: "em aberto", AP: "aprovada", RE: "cancelada" };
    const linhas = [
        `<div class="col-12 col-md-4"><div class="form-group"><label>Situação</label><div><span class="badge badge-${cor}">${escapar(nome)}</span></div></div></div>`,
        `<div class="col-12 col-md-4"><div class="form-group"><label>Origem</label><div>${s.geracao === "A" ? "Automática (gerada no faturamento do SAX desktop)" : "Manual"}</div></div></div>`,
        `<div class="col-12 col-md-4"><div class="form-group"><label>Cotação</label><div>${s.cotacao ? `<a href="${base()}/purchase/quotations/view/${s.cotacao}">Cotação ${escapar(s.cotacao)}</a>${s.cotacao_situacao ? ` · ${nomesCotacao[s.cotacao_situacao] || ""}` : ""}` : '<span class="text-muted">Ainda não entrou em cotação</span>'}${s.orcamento ? `<div><a href="${base()}/purchase/purchase_quotes/view/${s.orcamento}">Orçamento ${escapar(s.orcamento)}</a></div>` : ""}</div></div></div>`,
    ];
    if (s.cotacao_perdida) linhas.push('<div class="col-12"><div class="alert alert-warning py-2 small"><i class="fas fa-exclamation-triangle mr-1"></i>O serviço saiu da cotação em que estava (alterada pelo SAX desktop ou cancelada): a solicitação está livre para outra cotação.</div></div>');
    if (s.tipo === "S" && s.associado_em) linhas.push(`<div class="col-12 col-md-8"><div class="form-group"><label>Associação ao cadastro</label><div>${escapar(s.associado_por_nome || "")} em ${dataBr(s.associado_em)}${s.descricao_livre ? ` · pedido original: ${escapar(s.descricao_livre)}` : ""}</div></div></div>`);
    if (s.tipo === "N" && s.situacao === "W") {
        linhas.push(s.em_cotacao
            ? `<div class="col-12"><div class="alert alert-warning py-2 small mb-2"><i class="fas fa-info-circle mr-1"></i>O produto ainda não está no cadastro. Ele está na <a href="${base()}/purchase/quotations/view/${s.cotacao}">cotação ${escapar(s.cotacao)}</a>: o comprador cadastra ou associa o produto lá, com a oferta escolhida.</div></div>`
            : '<div class="col-12"><div class="alert alert-warning py-2 small mb-2"><i class="fas fa-info-circle mr-1"></i>O produto ainda não está no cadastro. O comprador leva o pedido para uma cotação e cadastra o produto com a oferta escolhida. Se o produto já existe no cadastro, use <b>Mais ações &gt; Associar a um produto do cadastro</b>.</div></div>');
    }
    if (s.tipo === "S" && s.nao_cadastrado && s.situacao === "W") linhas.push('<div class="col-12"><div class="alert alert-warning py-2 small mb-2"><i class="fas fa-link mr-1"></i>O serviço não está no cadastro. Use <b>Mais ações &gt; Associar ao cadastro de serviços</b> ou leve-o para uma cotação: lá o comprador cadastra ou associa o serviço com a oferta escolhida.</div></div>');
    if (s.situacao === "R" && s.motivo_rejeicao) linhas.push(`<div class="col-12"><div class="form-group"><label>Motivo da rejeição</label><div class="text-danger" style="white-space:pre-line">${escapar(s.motivo_rejeicao)}</div></div></div>`);
    $("#andamento").html(`<div class="row">${linhas.join("")}</div>`);
    $("#card_andamento").removeClass("d-none");
    if (s.situacao_gravada && s.situacao_gravada !== situacaoDe(s)) {
        linhas.push(`<div class="col-12"><p class="ajuda mb-2">No SAX desktop esta solicitação aparece como <b>${escapar(String(s.situacao_gravada_nome || "").toLowerCase())}</b>: lá a situação não acompanha o pedido e a nota de entrada.</p></div>`);
        $("#andamento").html(`<div class="row">${linhas.join("")}</div>`);
    }
    $("#menu_mais_acoes").html(itensMenu(s));
    $("#btn_editar").toggleClass("d-none", !!s.bloqueio_alteracao);
    desenharCompra();
}

async function carregarRegistro() {
    const codigo = encodeURIComponent($("#id").val());
    const r = await api_requisicao("GET", tipoRegistro === "S" ? `/solicitacoes_compra/servico/${codigo}`
        : (tipoRegistro === "N" ? `/solicitacoes_compra/sem_cadastro/${codigo}` : `/solicitacoes_compra/${codigo}`));
    if (!r.ok) {
        await avisar(r, "Não foi possível abrir a solicitação");
        location.href = `${base()}/purchase/purchase_requests`;
        return false;
    }
    registro = r.dados;
    // Produto sem cadastro que já virou produto: abre a solicitação criada no lugar (a original não muda mais)
    if (tipoRegistro === "N" && registro.convertida && registro.solicitacao_compra) {
        const p = registro.produto_cadastrado;
        await Swal.fire({
            icon: "info", title: `Agora é a solicitação ${registro.solicitacao_compra}`, confirmButtonColor: "#1e1d3f", confirmButtonText: "Abrir a solicitação",
            text: `O pedido "${registro.descricao}" (${registro.numero}) foi ${p ? `ligado ao produto ${p.codigo} - ${p.descricao}` : "ligado a um produto do cadastro"}: o pedido seguiu como a solicitação de produto ${registro.solicitacao_compra}.`,
        });
        location.href = `${base()}/purchase/purchase_requests/view/${registro.solicitacao_compra}`;
        return false;
    }
    if (tipoRegistro !== "S") casas = registro.decimais_quantidade ?? casas;
    if (!$("#filial option").filter((_, o) => o.value === String(registro.filial)).length) {
        $("#filial").append($("<option>").val(registro.filial).text(`${registro.filial} - ${registro.empresa || ""}`));
    }
    $("#filial").val(registro.filial);
    definirRetrabalho(registro.retrabalho_id, registro.retrabalho_texto);
    definirSolicitante(registro.solicitante, `${registro.solicitante} - ${registro.solicitante_nome || ""}`);
    $("#data").val(registro.data);
    const prevista = registro.data_prevista || "";
    const daData = {
        data_expec_receb: registro.data_expec_receb || "", justificativa_urgencia: registro.justificativa_urgencia || "",
        previsao: prevista ? { data: prevista, texto: "" } : null, data_manual: !prevista || registro.data_expec_receb !== prevista,
    };
    if (tipoRegistro === "S") {
        itens = [{
            ...itemVazio("S"), servico: Number(registro.servico) || 0, servico_nome: registro.servico_descricao || "",
            livre: !Number(registro.servico), descricao_livre: registro.descricao_livre || "", livre_original: registro.descricao_livre || "",
            quantidade: registro.quantidade, unidade: registro.unidade || "", escopo: registro.escopo || "", local_execucao: registro.local_execucao || "",
            setor: registro.setor || "", centro_custo: registro.centro_custo || "", data_desejada: registro.data_desejada || "",
            observacao: registro.observacao || "", anexos: registro.anexos || [],
        }];
    } else if (tipoRegistro === "N") {
        itens = [{
            ...itemVazio("P"), sem_cadastro: true, sc_descricao: registro.descricao || "", unidade: registro.unidade || "", grupo: Number(registro.grupo) || 0,
            grupo_nome: registro.grupo ? `${registro.grupo} - ${registro.grupo_nome || ""}` : "", especificacao: registro.especificacao || "",
            link_referencia: registro.link_referencia || "", quantidade: registro.quantidade, ...daData,
            observacao: registro.observacao || "", anexos: registro.anexos || [],
        }];
    } else {
        itens = [{
            ...itemVazio("P"), produto: registro.produto, nome: registro.descricao || "", unidade: registro.unidade, referencia: registro.referencia || "",
            quantidade: registro.quantidade, ...daData, observacao: registro.observacao || "",
        }];
    }
    gravada = { chave: chavePrevisao(itens[0]), previsao: itens[0].previsao };
    return true;
}

async function lista(endpoint, params) {
    const resposta = await api_get(endpoint, { limit: -1, offset: 0, ...params }).catch(() => null);
    return resposta && Array.isArray(resposta.data) ? resposta.data : [];
}

// ---------- Início ----------

export async function iniciarFormulario(modoTela) {
    modo = modoTela;
    const lerTipo = () => (["S", "N"].includes($("#tipo_registro").val()) ? $("#tipo_registro").val() : "P");
    tipoRegistro = lerTipo();
    $(async function () {
        tipoRegistro = lerTipo();
        const [padroes, listaSetores, listaCentros] = await Promise.all([
            api_get("/solicitacoes_compra/padroes", {}).catch(() => null),
            modo === "create" || tipoRegistro === "S" ? lista("/setor/", {}) : [],
            modo === "create" || tipoRegistro === "S" ? lista("/centro_custo/", { ativo: "S" }) : [],
        ]);
        setores = listaSetores;
        centros = listaCentros;
        empresas = padroes && Array.isArray(padroes.empresas) ? padroes.empresas : [];
        hoje = (padroes && padroes.hoje) || new Date().toISOString().slice(0, 10);
        $("#filial").append(empresas.map((e) => $("<option>").val(e.codigo).text(`${e.codigo} - ${e.nome}`)));
        // Unidades do cadastro (siglas) para o produto sem cadastro, além das comuns já na lista
        if (modo !== "view" && (modo === "create" || tipoRegistro === "N")) {
            lista("/unidade_medida/", { ativo: "S" }).then((unidades) => {
                const ja = new Set($("#unidades_produto option").map((_, o) => String(o.value).toUpperCase()).get());
                $("#unidades_produto").append(unidades.filter((u) => u.sigla && !ja.has(String(u.sigla).trim().toUpperCase()))
                    .map((u) => $("<option>").val(String(u.sigla).trim()).text(u.descricao || "")));
            });
        }

        if (modo === "create") {
            if (padroes && padroes.filial) $("#filial").val(padroes.filial);
            const e = empresas.find((x) => String(x.codigo) === String($("#filial").val()));
            if (e) casas = e.decimais_quantidade;
            if (padroes && padroes.solicitante) definirSolicitante(padroes.solicitante.codigo, `${padroes.solicitante.codigo} - ${padroes.solicitante.nome}`);
            $("#data").val(hoje);
            itens = [itemVazio("P")];
        } else {
            if (!(await carregarRegistro())) return;
            if (modo === "edit" && registro.bloqueio_alteracao) {
                await Swal.fire({ icon: "info", title: "Solicitação não pode ser alterada", text: registro.bloqueio_alteracao, confirmButtonColor: "#06afa8" });
                location.href = `${base()}/purchase/purchase_requests/${prefixoRota(tipoRegistro)}view/${registro.codigo}`;
                return;
            }
            if ($("#secao_historico").length) iniciarHistorico({ tabela: { S: "solic_servico", N: "solic_compra_sem_cadastro" }[tipoRegistro] || "solic_compra", registroId: registro.codigo });
        }
        desenharItens();

        if (modo === "view") {
            desenharAndamento();
            const recarregar = async () => { if (await carregarRegistro()) { desenharItens(); desenharAndamento(); } };
            ligarAcoesSolicitacao({
                alterou: recarregar,
                excluiu: () => { location.href = `${base()}/purchase/purchase_requests`; },
            });
            $("#btn_vincular").on("click", async function () {
                if ($(this).is("[data-sem-permissao]")) return;
                if (await vincularCompra(registro)) recarregar();
            });
            $("#btn_desvincular").on("click", async function () {
                if ($(this).is("[data-sem-permissao]")) return;
                if (await desvincularCompra(registro)) recarregar();
            });
            return;
        }

        $("#filial").on("change", () => {
            alterado = true;
            lerItensDaTela();
            const e = empresas.find((x) => String(x.codigo) === String($("#filial").val()));
            if (e) casas = e.decimais_quantidade;
            desenharItens();
        });
        $("#solicitante-buscar, #solicitante-texto").on("click", escolherSolicitante);
        $("#retrabalho-buscar, #retrabalho-texto").on("click", escolherRetrabalho);
        $("#retrabalho-texto").on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolherRetrabalho(); } });
        $("#solicitante-texto").on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolherSolicitante(); } });
        const $l = $("#lista_itens");
        $l.on("click", ".item-buscar, .item-produto", function () { escolherProduto(indiceDe(this)); });
        $l.on("click", ".item-buscar-servico, .item-servico", function () { escolherServico(indiceDe(this)); });
        $l.on("keydown", ".item-produto, .item-servico", function (e) {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            if ($(this).hasClass("item-servico")) escolherServico(indiceDe(this)); else escolherProduto(indiceDe(this));
        });
        $l.on("click", ".item-alternar-livre", function (e) {
            e.preventDefault();
            const n = indiceDe(this);
            lerItensDaTela();
            itens[n].livre = !itens[n].livre;
            if (itens[n].livre) { itens[n].servico = 0; itens[n].servico_nome = ""; }
            alterado = true;
            desenharItens();
            if (itens[n].livre) $(`#item_livre_${n}`).trigger("focus"); else escolherServico(n);
        });
        $l.on("click", ".item-alternar-sc", function (e) {
            e.preventDefault();
            const n = indiceDe(this);
            lerItensDaTela();
            const atual = itens[n];
            const sem = !atual.sem_cadastro;
            itens[n] = { ...itemVazio("P"), sem_cadastro: sem, quantidade: atual.quantidade, observacao: atual.observacao };
            if (atual.data_manual) Object.assign(itens[n], { data_manual: true, data_expec_receb: atual.data_expec_receb, justificativa_urgencia: atual.justificativa_urgencia });
            alterado = true;
            desenharItens();
            if (sem) $(`#item_sc_descricao_${n}`).trigger("focus"); else escolherProduto(n);
        });
        const escolherGrupo = (n) => buscarGrupoProduto({
            titulo: "Grupo do produto",
            aoSelecionar: (g) => { lerItensDaTela(); Object.assign(itens[n], { grupo: Number(g.codigo), grupo_nome: textoGrupo(g) }); alterado = true; desenharItens(); },
            aoLimpar: () => { lerItensDaTela(); Object.assign(itens[n], { grupo: 0, grupo_nome: "" }); alterado = true; desenharItens(); },
            temValor: () => !!itens[n].grupo,
        });
        $l.on("click", ".item-grupo-buscar, .item-grupo", function () { escolherGrupo(indiceDe(this)); });
        $l.on("keydown", ".item-grupo", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolherGrupo(indiceDe(this)); } });
        $l.on("change", ".item-tipo-select", function () {
            const n = indiceDe(this);
            lerItensDaTela();
            const atual = itens[n];
            const tipo = $(this).val() === "S" ? "S" : "P";
            if (tipo === atual.tipo) return;
            itens[n] = { ...itemVazio(tipo), quantidade: atual.quantidade, observacao: atual.observacao };
            alterado = true;
            desenharItens();
            if (tipo === "S") escolherServico(n); else escolherProduto(n);
        });
        $l.on("click", ".item-remover", function () {
            lerItensDaTela();
            itens.splice(indiceDe(this), 1);
            alterado = true;
            desenharItens();
        });
        $l.on("input change", ".item-data", function () {
            const n = indiceDe(this);
            itens[n].data_expec_receb = $(this).val() || "";
            itens[n].data_manual = true;
            pintarPrevisao(itens[n], n);
        });
        $l.on("click", ".item-usar-prevista", function (e) {
            e.preventDefault();
            const n = indiceDe(this);
            itens[n].data_manual = false;
            alterado = true;
            atualizarPrevisoes();
            $(`#item_data_${n}`).removeClass("is-invalid").trigger("focus");
        });
        $l.on("change", ".item-quantidade", function () {
            const c = Number($(this).data("casas")) || casas;
            const v = numeroDigitado($(this).val());
            $(this).val(v ? qtdTexto(v, c) : "");
        });
        $l.on("input", ".item-escopo", function () {
            const n = String($(this).val() || "").trim().length;
            $(this).closest(".form-group").find(".item-contador").text(`${n} caracteres`).toggleClass("text-danger", n < MIN_ESCOPO);
        });
        $l.on("change", ".item-anexos", function () {
            const arquivos = Array.from(this.files || []);
            this.value = "";
            if (arquivos.length) incluirArquivos(indiceDe(this), arquivos);
        });
        $l.on("change", ".anexo-enviar", function () {
            itens[indiceDe(this)].anexos_enviar[$(this).data("anexo")] = $(this).is(":checked") ? "S" : "N";
            alterado = true;
        });
        $l.on("change", ".anexo-novo-enviar", function () {
            itens[indiceDe(this)].anexos_novos[Number($(this).data("indice"))].enviar_fornecedor = $(this).is(":checked");
            alterado = true;
        });
        $l.on("click", ".anexo-remover", function () {
            lerItensDaTela();
            itens[indiceDe(this)].anexos_remover.push(Number($(this).data("anexo")));
            alterado = true;
            desenharItens();
        });
        $l.on("click", ".anexo-novo-remover", function () {
            lerItensDaTela();
            itens[indiceDe(this)].anexos_novos.splice(Number($(this).data("indice")), 1);
            desenharItens();
        });
        $l.on("input change", "input, textarea, select", () => { alterado = true; });
        const adicionar = (tipo) => {
            lerItensDaTela();
            // A nova linha já vem com a observação da anterior do mesmo tipo (o mais comum é a mesma finalidade); a data é a do prazo de cada produto
            const ultimo = [...itens].reverse().find((i) => i.tipo === tipo);
            const novo = itemVazio(tipo);
            if (ultimo && tipo === "P") Object.assign(novo, { observacao: ultimo.observacao });
            if (ultimo && tipo === "S") Object.assign(novo, { local_execucao: ultimo.local_execucao, data_desejada: ultimo.data_desejada, setor: ultimo.setor, centro_custo: ultimo.centro_custo });
            itens.push(novo);
            desenharItens();
            if (tipo === "S") escolherServico(itens.length - 1); else escolherProduto(itens.length - 1);
        };
        $("#btn_adicionar_item").on("click", () => adicionar("P"));
        $("#btn_adicionar_servico").on("click", () => adicionar("S"));
        $("#btn_salvar").on("click", salvar);
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        if (modo === "create") escolherProduto(0);
        else $("#item_quantidade_0").trigger("focus");
    });
}
