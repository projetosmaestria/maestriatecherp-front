import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { api_get } from "../../../helpers/api/get.js";
import { janela } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, dataBr, dataHora, avisarErro, carregarConvenios, nomeConvenio, bancoDe, ehApi, BANCOS } from "./comum.js";

/*
 * Convênios de pagamento (consulta com 1024.01; gravar, excluir e feriados com 1024.06): conta movimento Sicredi + código do convênio + tipos de pagamento ligados
 * (ou a conta Sicoob + credenciais da API, sem código, número de arquivo nem layout; os títulos desses tipos vão ao banco), liberação do lote, horário de corte, canal, último número de arquivo (NSA),
 * finalidade da TED e versões do layout; e os feriados bancários locais (os nacionais a API calcula).
 * API: GET/POST/PUT/DELETE /pagamento_remessa/convenios e /pagamento_remessa/feriados. Erros 409/422 com a lista.
 */

const temHistorico = () => String($(".tela").data("historico")) === "1";
// Sem a 1024.06 o modal abre só para consulta: os botões de gravar continuam visíveis e o clique mostra o aviso
const semConfigurar = () => avisoPermissao("convenios");
const bloqueio = () => (semConfigurar() ? ` data-sem-permissao="${escapar(semConfigurar())}"` : "");

let contas = null;
let tipos = null;
let empresas = null;

async function carregarListas() {
    if (!contas) {
        const r = await api_get("/contas_movimento/", { tipo_conta: "B", ativa: "S", limit: -1 }).catch(() => null);
        contas = r && Array.isArray(r.data) ? r.data : [];
    }
    if (!tipos) {
        const r = await api_get("/tipo_recebimento/", { ativo: "S", limit: 500, offset: 0, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null);
        tipos = r && Array.isArray(r.data) ? r.data : [];
    }
    if (!empresas) {
        const r = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
        empresas = r && Array.isArray(r.data) ? r.data : [];
    }
}

const nomeConta = (c) => `${c.codigo} - ${c.nome}${c.banco ? ` · banco ${c.banco}` : ""}${c.agencia ? ` · ag. ${c.agencia}` : ""}${c.conta ? ` · conta ${c.conta}` : ""}`;
const atendido = (banco) => !!BANCOS[bancoDe(banco)];
/** Banco da conta escolhida no formulário (a do convênio aberto pode ter saído da lista de contas ativas). */
const bancoDaConta = (contaId, c) => {
    const conta = contas.find((x) => String(x.codigo) === String(contaId));
    return bancoDe(conta ? conta.banco : (c && String(c.conta_id) === String(contaId) ? c.banco : ""));
};

function linhasApi(c) {
    const a1 = { COBRANCA: "certificado da cobrança por boleto", EMPRESA: "certificado da empresa" }[c.a1_origem]
        || (c.a1_enviado ? `certificado de ${escapar(c.a1_titular || "")}${c.a1_validade ? `, válido até ${dataBr(c.a1_validade)}` : ""}` : "sem certificado");
    return `
        <div class="grid-subtitulo">API do ${escapar(c.banco_nome || "banco")} · coop. ${escapar(c.conta_agencia || "")} · conta ${escapar(c.conta_numero || "")}${c.ambiente === "TESTES" ? ' · <span class="badge badge-warning">Ambiente de testes</span>' : ""}</div>
        <div class="grid-subtitulo">${c.liberacao === "A" ? "Liberado ao gerar" : "O Financeiro libera o lote"} · corte ${escapar(c.horario_corte || "")} · ${a1}</div>
        ${c.ultima_mensagem ? `<div class="grid-subtitulo">Última conversa com o banco, ${dataHora(c.ultima_consulta)}: ${escapar(c.ultima_mensagem)}</div>` : ""}`;
}

// ---------- Lista ----------

function cartaoConvenio(c) {
    const tiposTexto = (c.tipos_nomes || []).map((t) => t.nome).join(", ") || "nenhum tipo ligado";
    return `
        <div class="border rounded p-2 mb-2 d-flex flex-wrap justify-content-between align-items-start" style="gap:.5rem">
            <div style="min-width:0;flex:1 1 260px">
                <div class="grid-titulo">${escapar(c.conta_nome || `Conta ${c.conta_id}`)} ${c.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'}</div>
                ${ehApi(c) ? linhasApi(c) : `
                <div class="grid-subtitulo">Convênio ${escapar(c.convenio)} · ag. ${escapar(c.conta_agencia || "")} · conta ${escapar(c.conta_numero || "")} · último arquivo nº ${escapar(c.nsa)}</div>
                <div class="grid-subtitulo">${c.liberacao === "A" ? "Liberado ao gerar" : "O Financeiro libera o lote"} · corte ${escapar(c.horario_corte || "")} · ${c.canal === "VAN" ? "VAN" : "Internet Banking"}</div>`}
                <div class="small mt-1"><i class="fas fa-tags text-muted mr-1"></i>${escapar(tiposTexto)}</div>
            </div>
            <div class="btn-group">
                ${ehApi(c) ? `<button type="button" class="btn btn-sm btn-light border"${bloqueio()} data-conv-testar="${escapar(c.id)}" title="Autentica nas APIs do banco, sem movimentar nada"><i class="fas fa-plug mr-1"></i>Testar</button>` : ""}
                <button type="button" class="btn btn-sm btn-light border" data-conv-editar="${escapar(c.id)}">${semConfigurar() ? '<i class="fas fa-eye mr-1"></i>Ver' : '<i class="fas fa-pen mr-1"></i>Editar'}</button>
                <button type="button" class="btn btn-sm btn-light border text-danger"${bloqueio()} data-conv-excluir="${escapar(c.id)}" title="Excluir (só convênio sem remessas)"><i class="fas fa-trash-alt"></i></button>
            </div>
        </div>`;
}

// ---------- Formulário ----------

function formulario(c) {
    const v = c || { liberacao: "M", horario_corte: "14:00", canal: "IB", versao_arquivo: "089", versao_lote: "045", finalidade_ted: "00005", ativo: "S", tipos: [], nsa: 0 };
    const contaOpcoes = contas.slice().sort((a, b) => Number(atendido(b.banco)) - Number(atendido(a.banco)) || String(a.nome).localeCompare(String(b.nome)))
        .map((x) => `<option value="${escapar(x.codigo)}">${escapar(nomeConta(x))}${atendido(x.banco) ? "" : " (banco não atendido)"}</option>`).join("");
    const contaAtual = c && !contas.some((x) => String(x.codigo) === String(c.conta_id)) ? `<option value="${escapar(c.conta_id)}">${escapar(`${c.conta_id} - ${c.conta_nome || ""}`)}</option>` : "";
    const tiposSel = new Set((v.tipos || []).map(String));
    const tipoOpcoes = tipos.map((t) => `<option value="${escapar(t.codigo)}" ${tiposSel.has(String(t.codigo)) ? "selected" : ""}>${escapar(`${t.codigo} - ${t.nome}`)}${t.filial ? escapar(` (empresa ${t.filial})`) : ""}</option>`).join("")
        + [...tiposSel].filter((x) => !tipos.some((t) => String(t.codigo) === x)).map((x) => `<option value="${escapar(x)}" selected>Tipo ${escapar(x)}</option>`).join("");
    return `
        <form id="form_convenio" novalidate onsubmit="return false">
            <input type="hidden" id="conv_id" value="${escapar(c ? c.id : "")}">
            <div class="row">
                <div class="col-12 col-md-8">
                    <div class="form-group">
                        <label for="conv_conta" class="obrigatorio">Conta movimento</label>
                        <select id="conv_conta" class="form-control"><option value="">Escolha a conta bancária</option>${contaAtual}${contaOpcoes}</select>
                        <div class="ajuda form-text text-muted small">Conta de onde saem os pagamentos: Sicredi (pelo arquivo) ou Sicoob (direto pela API), com agência e conta com o dígito depois do "-" em Contas movimento. Os títulos pagos são baixados nela.</div>
                    </div>
                </div>
                <div class="col-12 col-md-4 conv-arquivo">
                    <div class="form-group">
                        <label for="conv_codigo" class="obrigatorio">Código do convênio</label>
                        <input type="text" id="conv_codigo" class="form-control" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${escapar(v.convenio || "")}">
                        <div class="ajuda form-text text-muted small">3 ou 4 caracteres, com letras e números (ex.: 7SRH), informado pelo Sicredi ao contratar o pagamento a fornecedor.</div>
                    </div>
                </div>
                <div class="col-12 col-md-4 conv-api">
                    <div class="form-group">
                        <label for="conv_ambiente">Ambiente</label>
                        <select id="conv_ambiente" class="form-control">
                            <option value="PRODUCAO">Produção</option>
                            <option value="TESTES" ${v.ambiente === "TESTES" ? "selected" : ""}>Testes do Sicoob</option>
                        </select>
                    </div>
                </div>
                <div class="col-12 col-md-6 conv-api">
                    <div class="form-group">
                        <label for="conv_client_id" class="obrigatorio">client_id do aplicativo de pagamentos</label>
                        <input type="text" id="conv_client_id" class="form-control" autocomplete="off" spellcheck="false" maxlength="200" placeholder="${v.possui_client_id ? "Já informado: preencha só para trocar" : ""}">
                        <div class="ajuda form-text text-muted small">Do aplicativo criado no portal do Sicoob com as permissões de pagamento (não é o da cobrança). Fica cifrado e não aparece de novo.</div>
                    </div>
                </div>
                <div class="col-12 col-md-6 conv-api">
                    <div class="form-group">
                        <label for="conv_a1_origem">Certificado digital A1</label>
                        <select id="conv_a1_origem" class="form-control">
                            <option value="PROPRIO">Enviar aqui</option>
                            <option value="COBRANCA" ${v.a1_origem === "COBRANCA" ? "selected" : ""}>O mesmo da cobrança por boleto (Sicoob)</option>
                            <option value="EMPRESA" ${v.a1_origem === "EMPRESA" ? "selected" : ""}>O da empresa (Documentos recebidos)</option>
                        </select>
                        <div class="ajuda form-text text-muted small">O mesmo certificado cadastrado no aplicativo do portal do Sicoob.</div>
                    </div>
                </div>
                <div class="col-12 col-md-6 conv-api conv-a1">
                    <div class="form-group">
                        <label for="conv_a1_arquivo"${v.a1_enviado ? "" : ' class="obrigatorio"'}>Arquivo do certificado (.pfx ou .p12)</label>
                        <input type="file" id="conv_a1_arquivo" class="form-control-file" accept=".pfx,.p12">
                        <div class="ajuda form-text text-muted small">${v.a1_enviado ? `Gravado: ${escapar(v.a1_titular || "")}${v.a1_validade ? `, válido até ${dataBr(v.a1_validade)}` : ""}. Escolha um arquivo só para trocar.` : "Fica cifrado no servidor."}</div>
                    </div>
                </div>
                <div class="col-12 col-md-6 conv-api conv-a1">
                    <div class="form-group">
                        <label for="conv_a1_senha">Senha do certificado</label>
                        <input type="password" id="conv_a1_senha" class="form-control" autocomplete="new-password">
                    </div>
                </div>
                <div class="col-12">
                    <div class="form-group">
                        <label for="conv_tipos" class="obrigatorio">Tipos de pagamento</label>
                        <select id="conv_tipos" class="form-control" multiple>${tipoOpcoes}</select>
                        <div class="ajuda form-text text-muted small">Os títulos a pagar destes tipos vão ao banco por este convênio. Cada tipo fica em um convênio só.</div>
                    </div>
                </div>
                <div class="col-12 col-lg-7">
                    <div class="form-group">
                        <label for="conv_liberacao">Liberação do lote</label>
                        <select id="conv_liberacao" class="form-control" data-segmentos>
                            <option value="M" ${v.liberacao !== "A" ? "selected" : ""}>O Financeiro libera o lote</option>
                            <option value="A" ${v.liberacao === "A" ? "selected" : ""}>Liberar ao gerar</option>
                        </select>
                        <div class="ajuda form-text text-muted small">Com "O Financeiro libera", a remessa gerada espera alguém com a permissão de liberar conferir e liberar antes de ir ao banco. No Sicoob, os pagamentos ainda dependem da assinatura do responsável no aplicativo do banco.</div>
                    </div>
                </div>
                <div class="col-6 col-lg-2">
                    <div class="form-group">
                        <label for="conv_corte">Horário de corte</label>
                        <input type="time" id="conv_corte" class="form-control" value="${escapar(v.horario_corte || "14:00")}">
                    </div>
                </div>
                <div class="col-6 col-lg-3 conv-arquivo">
                    <div class="form-group">
                        <label for="conv_canal">Canal</label>
                        <select id="conv_canal" class="form-control">
                            <option value="IB" ${v.canal !== "VAN" ? "selected" : ""}>Internet Banking</option>
                            <option value="VAN" ${v.canal === "VAN" ? "selected" : ""}>VAN</option>
                        </select>
                    </div>
                </div>
                <div class="col-12"><p class="ajuda form-text text-muted small mt-n2">Depois do horário de corte, o título que vence no dia não vai mais com pagamento no mesmo dia.</p></div>
                <div class="col-6 col-md-4 conv-arquivo">
                    <div class="form-group">
                        <label for="conv_nsa">Último nº de arquivo (NSA)</label>
                        <input type="number" id="conv_nsa" class="form-control" min="0" max="999999" step="1" value="${escapar(v.nsa ?? 0)}">
                        <div class="ajuda form-text text-muted small">A próxima remessa usa este número + 1. Não pode ser menor que o da última remessa gerada.</div>
                    </div>
                </div>
                <div class="col-6 col-md-4">
                    <div class="form-group">
                        <label for="conv_finalidade">Finalidade da TED</label>
                        <input type="text" id="conv_finalidade" class="form-control" inputmode="numeric" maxlength="5" value="${escapar(v.finalidade_ted || "00005")}">
                        <div class="ajuda form-text text-muted small">Código de 5 dígitos (00005 = pagamento a fornecedor).</div>
                    </div>
                </div>
                <div class="col-12 col-md-4">
                    <div class="form-group">
                        <label for="conv_ativo">Situação</label>
                        <select id="conv_ativo" class="form-control" data-segmentos>
                            <option value="S" ${v.ativo !== "N" ? "selected" : ""}>Ativo</option>
                            <option value="N" ${v.ativo === "N" ? "selected" : ""}>Inativo</option>
                        </select>
                    </div>
                </div>
            </div>
            <div class="secoes-recolhiveis">
                <div class="card conv-arquivo">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#conv_avancado" role="button" aria-expanded="false" aria-controls="conv_avancado">
                            <span>Avançado <small class="d-none d-md-inline">· versões do layout do arquivo</small></span><i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="conv_avancado" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-6"><div class="form-group"><label for="conv_versao_arquivo">Versão do layout (arquivo)</label><input type="text" id="conv_versao_arquivo" class="form-control" inputmode="numeric" maxlength="3" value="${escapar(v.versao_arquivo || "089")}"></div></div>
                                <div class="col-6"><div class="form-group"><label for="conv_versao_lote">Versão do layout (lote)</label><input type="text" id="conv_versao_lote" class="form-control" inputmode="numeric" maxlength="3" value="${escapar(v.versao_lote || "045")}"></div></div>
                            </div>
                            <p class="ajuda form-text text-muted small mt-0">Só mude se o Sicredi pedir (padrão 089 e 045, do manual CNAB 240 de pagamentos).</p>
                        </div>
                    </div>
                </div>
                ${c && temHistorico() ? `
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#historico_convenio" role="button" aria-expanded="false" aria-controls="historico_convenio">
                            <span>Histórico de alterações <small class="d-none d-md-inline">· quem alterou, quando e o que mudou <span class="historico-total"></span></small></span><i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="historico_convenio" class="collapse"><div class="card-body">
                        <p class="historico-status text-muted mb-0">Carregando...</p><ul class="historico-lista"></ul>
                        <div class="text-center"><button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button></div>
                    </div></div>
                </div>` : ""}
            </div>
        </form>`;
}

/** O que muda com o banco da conta: arquivo (Sicredi) ou credenciais da API (Sicoob). */
function mostrarCamposDoBanco($m, c) {
    const api = bancoDaConta($m.find("#conv_conta").val(), c) === "756";
    $m.find(".conv-arquivo").toggleClass("d-none", api);
    $m.find(".conv-api").toggleClass("d-none", !api);
    if (api) $m.find(".conv-a1").toggleClass("d-none", $m.find("#conv_a1_origem").val() !== "PROPRIO");
}

const lerBase64 = (arquivo) => new Promise((ok, falha) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(String(leitor.result).split(",")[1] || "");
    leitor.onerror = () => falha(leitor.error);
    leitor.readAsDataURL(arquivo);
});

/** Conta Sicoob: só os campos da API. */
async function coletarApi($m) {
    const arquivo = ($m.find("#conv_a1_arquivo")[0].files || [])[0];
    const origem = $m.find("#conv_a1_origem").val();
    const d = {
        conta_id: Number($m.find("#conv_conta").val()) || 0, canal: "API", tipos: ($m.find("#conv_tipos").val() || []).map(Number),
        liberacao: $m.find("#conv_liberacao").val(), horario_corte: $m.find("#conv_corte").val() || "14:00",
        finalidade_ted: String($m.find("#conv_finalidade").val() || "").replace(/\D/g, ""), ativo: $m.find("#conv_ativo").val(),
        ambiente: $m.find("#conv_ambiente").val(), a1_origem: origem,
    };
    const clientId = String($m.find("#conv_client_id").val() || "").trim();
    if (clientId) d.client_id = clientId;
    if (arquivo && origem === "PROPRIO") { d.a1_arquivo = await lerBase64(arquivo); d.a1_senha = $m.find("#conv_a1_senha").val(); }
    return d;
}

function coletar($m) {
    return {
        conta_id: Number($m.find("#conv_conta").val()) || 0,
        // Código do convênio do Sicredi: letras e números (X(4) no layout), gravado em maiúsculas
        convenio: String($m.find("#conv_codigo").val() || "").replace(/[^0-9a-z]/gi, "").toUpperCase(),
        tipos: ($m.find("#conv_tipos").val() || []).map(Number),
        liberacao: $m.find("#conv_liberacao").val(),
        horario_corte: $m.find("#conv_corte").val() || "14:00",
        canal: $m.find("#conv_canal").val(),
        nsa: $m.find("#conv_nsa").val() === "" ? "" : Number($m.find("#conv_nsa").val()),
        finalidade_ted: String($m.find("#conv_finalidade").val() || "").replace(/\D/g, ""),
        versao_arquivo: String($m.find("#conv_versao_arquivo").val() || "").replace(/\D/g, ""),
        versao_lote: String($m.find("#conv_versao_lote").val() || "").replace(/\D/g, ""),
        ativo: $m.find("#conv_ativo").val(),
    };
}

function validar($m, d, c) {
    const pendentes = [];
    $m.find(".is-invalid").removeClass("is-invalid");
    if (!d.conta_id) pendentes.push(["#conv_conta", "Conta movimento"]);
    if (ehApi(d) && d.ativo !== "N") {
        if (!d.client_id && !(c && c.possui_client_id)) pendentes.push(["#conv_client_id", "client_id do aplicativo de pagamentos"]);
        if (d.a1_origem === "PROPRIO" && !d.a1_arquivo && !(c && c.a1_enviado)) pendentes.push(["#conv_a1_arquivo", "Arquivo do certificado A1"]);
    }
    if (!ehApi(d) && !/^[0-9A-Z]{3,4}$/.test(d.convenio)) pendentes.push(["#conv_codigo", "Código do convênio (3 ou 4 letras ou números)"]);
    if (!d.tipos.length) pendentes.push(["#conv_tipos", "Tipos de pagamento"]);
    if (!/^\d{5}$/.test(d.finalidade_ted)) pendentes.push(["#conv_finalidade", "Finalidade da TED (5 dígitos)"]);
    if (!ehApi(d) && d.nsa !== "" && !(Number.isInteger(d.nsa) && d.nsa >= 0)) pendentes.push(["#conv_nsa", "Último nº de arquivo (número inteiro)"]);
    if (!ehApi(d) && (!/^\d{3}$/.test(d.versao_arquivo) || !/^\d{3}$/.test(d.versao_lote))) {
        $m.find("#conv_avancado").collapse("show");
        pendentes.push([/^\d{3}$/.test(d.versao_arquivo) ? "#conv_versao_lote" : "#conv_versao_arquivo", "Versões do layout (3 dígitos)"]);
    }
    if (!pendentes.length) return true;
    pendentes.forEach(([s]) => $m.find(s).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map(([, t]) => `<li>${t}</li>`).join("")}</ul>` })
        .then(() => $m.find(pendentes[0][0]).trigger("focus"));
    return false;
}

// ---------- Feriados ----------

function abaFeriados() {
    const filiais = `<option value="0">Todas as empresas</option>${empresas.map((e) => `<option value="${escapar(e.codigo)}">${escapar(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)}</option>`).join("")}`;
    return `
        <p class="ajuda form-text text-muted small mt-0">Os feriados nacionais são calculados pelo sistema. Inclua aqui os feriados bancários locais (municipais, estaduais) em que o banco não processa pagamentos: o pagamento que cairia nesses dias vai para o próximo dia útil.</p>
        <form id="form_feriado" class="row align-items-end" novalidate onsubmit="return false">
            <div class="col-6 col-md-3"><div class="form-group"><label for="fer_data" class="obrigatorio">Data</label><input type="date" id="fer_data" class="form-control"></div></div>
            <div class="col-6 col-md-3"><div class="form-group"><label for="fer_filial">Empresa</label><select id="fer_filial" class="form-control">${filiais}</select></div></div>
            <div class="col-12 col-md-4"><div class="form-group"><label for="fer_descricao" class="obrigatorio">Descrição</label><input type="text" id="fer_descricao" class="form-control" maxlength="100" autocomplete="off"></div></div>
            <div class="col-12 col-md-2"><div class="form-group"><button type="button" class="btn btn-primary w-100"${bloqueio()} id="btn_incluir_feriado"><i class="fas fa-plus mr-1"></i>Incluir</button></div></div>
        </form>
        <div id="lista_feriados"><div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>`;
}

async function listarFeriados($m) {
    const r = await api_requisicao("GET", "/pagamento_remessa/feriados");
    if (!r.ok) return $m.find("#lista_feriados").html(`<div class="alert alert-warning mb-0">${escapar(r.mensagem || "Não foi possível carregar os feriados.")}</div>`);
    const nomeFilial = (f) => (Number(f) ? (empresas.find((e) => String(e.codigo) === String(f)) || {}).nome_fantasia || `Empresa ${f}` : "Todas as empresas");
    const lista = Array.isArray(r.dados) ? r.dados : [];
    $m.find("#lista_feriados").html(lista.length ? lista.map((f) => `
        <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center" style="gap:.5rem">
            <div style="min-width:0"><div class="grid-titulo">${dataBr(f.data)} · ${escapar(f.descricao)}</div><div class="grid-subtitulo">${escapar(nomeFilial(f.filial))}</div></div>
            <button type="button" class="btn btn-sm btn-light border text-danger"${bloqueio()} data-feriado-excluir="${escapar(f.id)}" title="Excluir o feriado"><i class="fas fa-trash-alt"></i></button>
        </div>`).join("") : '<p class="text-muted mb-0">Nenhum feriado local cadastrado.</p>');
}

// ---------- Modal ----------

/**
 * Abre o modal dos convênios. aba: "convenios" | "feriados"; editar: id do convênio a abrir no formulário.
 * aoAlterar(): depois de gravar/excluir (recarrega os filtros de convênio e as grids).
 */
export async function abrirConvenios({ aba = "convenios", editar = null, aoAlterar } = {}) {
    const $m = janela("Convênios de pagamento", `Contas do Sicredi (arquivo) e do Sicoob (API) e os tipos de pagamento que vão ao banco${semConfigurar() ? " · somente consulta" : ""}`, "modal-lg");
    await carregarListas();
    $m.find(".modal-body").html(`
        <div class="form-group">
            <label for="conv_aba" class="sr-only">Seção</label>
            <select id="conv_aba" class="form-control" data-segmentos>
                <option value="convenios">Convênios</option>
                <option value="feriados">Feriados bancários</option>
            </select>
        </div>
        <div id="conv_conteudo"></div>`);
    const $rodape = $m.find(".modal-footer");
    $rodape.html('<button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>');
    let lista = [];
    let aberto = null;

    async function mostrarLista() {
        $rodape.html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button><button type="button" class="btn btn-primary"${bloqueio()} id="btn_novo_convenio"><i class="fas fa-plus mr-1"></i>Novo convênio</button>`);
        $m.find("#conv_conteudo").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>');
        lista = await carregarConvenios(true);
        $m.find("#conv_conteudo").html(lista.length ? lista.map(cartaoConvenio).join("")
            : '<p class="text-muted mb-0">Nenhum convênio cadastrado. Cadastre a conta do Sicredi (com o código do convênio) ou do Sicoob (com o client_id e o certificado) para começar a enviar pagamentos.</p>');
    }

    function mostrarFormulario(c) {
        aberto = c;
        $m.find("#conv_conteudo").html(formulario(c));
        $rodape.html(`<button type="button" class="btn btn-outline-secondary" id="btn_voltar_convenios">Voltar</button><button type="button" class="btn btn-primary"${bloqueio()} id="btn_salvar_convenio"><i class="fas fa-save mr-1"></i>Salvar</button>`);
        if (c) $m.find("#conv_conta").val(String(c.conta_id));
        $m.find("#conv_tipos").select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", dropdownParent: $m, placeholder: "Escolha os tipos de pagamento" });
        if (window.iniciarSegmentos) window.iniciarSegmentos($m.find("#form_convenio")[0]);
        mostrarCamposDoBanco($m, c);
        if (semConfigurar()) {
            $m.find("#form_convenio").find("input, select").prop("disabled", true);
            $m.find("#form_convenio").prepend('<div class="alert alert-info py-2 small">Somente consulta: para alterar os convênios é preciso a permissão Configurar convênios (1024.06).</div>');
        }
        if (c && temHistorico()) iniciarHistorico({ tabela: "pagamento_convenio", registroId: c.id, secao: "#historico_convenio" });
        $m.find(c && !ehApi(c) ? "#conv_codigo" : "#conv_conta").trigger("focus");
    }

    async function mostrarAba(qual) {
        $m.find("#conv_aba").val(qual);
        if (qual === "feriados") {
            $rodape.html('<button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>');
            $m.find("#conv_conteudo").html(abaFeriados());
            listarFeriados($m);
        } else {
            await mostrarLista();
        }
    }

    $m.on("change", "#conv_aba", function () { mostrarAba($(this).val()); });
    $m.on("change", "#conv_conta, #conv_a1_origem", () => mostrarCamposDoBanco($m, aberto));
    $m.on("click", "[data-conv-testar]", async function () {
        const $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Testando…');
        const r = await api_requisicao("POST", `/pagamento_remessa/convenios/${encodeURIComponent($(this).data("conv-testar"))}/testar`, {});
        $b.prop("disabled", false).html('<i class="fas fa-plug mr-1"></i>Testar');
        if (!r.ok) return avisarErro(r, "Não foi possível testar a conexão");
        await Swal.fire({
            icon: r.dados.ok ? "success" : "error", title: r.dados.ok ? "Conexão com o banco certa" : "O banco recusou a conexão",
            html: `<ul class="text-left mb-0">${(r.dados.apis || []).map((a) => `<li><i class="fas ${a.ok ? "fa-check text-success" : "fa-times text-danger"} mr-1"></i>${escapar(a.nome)}${a.ok ? "" : `: ${escapar(a.mensagem || "")}`}</li>`).join("")}</ul>`,
            confirmButtonColor: "#375265",
        });
        mostrarLista();
    });
    $m.on("click", "#btn_novo_convenio", () => mostrarFormulario(null));
    $m.on("click", "#btn_voltar_convenios", () => mostrarLista());
    $m.on("click", "[data-conv-editar]", function () {
        const c = lista.find((x) => String(x.id) === String($(this).data("conv-editar")));
        if (c) mostrarFormulario(c);
    });
    $m.on("click", "#btn_salvar_convenio", async function () {
        const banco = bancoDaConta($m.find("#conv_conta").val(), aberto);
        const d = banco === "756" ? await coletarApi($m) : coletar($m);
        if (!validar($m, d, aberto)) return;
        const id = $m.find("#conv_id").val();
        const conta = contas.find((x) => String(x.codigo) === String(d.conta_id));
        if (conta && !atendido(conta.banco)) {
            return Swal.fire({ icon: "warning", title: "Banco não atendido", text: `A conta ${conta.nome} não é do Sicredi (748) nem do Sicoob (756): por enquanto os pagamentos ao banco atendem só esses dois.` });
        }
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao(id ? "PUT" : "POST", `/pagamento_remessa/convenios${id ? `/${encodeURIComponent(id)}` : ""}`, d);
        $b.prop("disabled", false);
        if (!r.ok) return avisarErro(r, "Não foi possível salvar o convênio");
        toastr["success"](id ? "Convênio atualizado." : "Convênio cadastrado.");
        await mostrarLista();
        if (aoAlterar) aoAlterar();
    });
    $m.on("click", "[data-conv-excluir]", async function () {
        const c = lista.find((x) => String(x.id) === String($(this).data("conv-excluir")));
        if (!c) return;
        const ok = await Swal.fire({
            icon: "warning", title: "Excluir o convênio?", text: `${nomeConvenio(c)}. Convênio que já gerou remessas não pode ser excluído: inative-o.`,
            showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
        });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/pagamento_remessa/convenios/${encodeURIComponent(c.id)}`);
        if (!r.ok) return avisarErro(r, "Não foi possível excluir o convênio");
        toastr["success"]("Convênio excluído.");
        await mostrarLista();
        if (aoAlterar) aoAlterar();
    });
    $m.on("click", "#btn_incluir_feriado", async () => {
        const dados = { data: $m.find("#fer_data").val(), descricao: String($m.find("#fer_descricao").val() || "").trim(), filial: Number($m.find("#fer_filial").val()) || 0 };
        const faltam = [];
        $m.find(".is-invalid").removeClass("is-invalid");
        if (!dados.data) faltam.push(["#fer_data", "Data"]);
        if (!dados.descricao) faltam.push(["#fer_descricao", "Descrição"]);
        if (faltam.length) {
            faltam.forEach(([s]) => $m.find(s).addClass("is-invalid"));
            return Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltam.map(([, t]) => `<li>${t}</li>`).join("")}</ul>` }).then(() => $m.find(faltam[0][0]).trigger("focus"));
        }
        const r = await api_requisicao("POST", "/pagamento_remessa/feriados", dados);
        if (!r.ok) return avisarErro(r, "Não foi possível incluir o feriado");
        toastr["success"]("Feriado incluído.");
        $m.find("#fer_data, #fer_descricao").val("");
        listarFeriados($m);
    });
    $m.on("click", "[data-feriado-excluir]", async function () {
        const ok = await Swal.fire({ icon: "question", title: "Excluir o feriado?", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#d33" });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/pagamento_remessa/feriados/${encodeURIComponent($(this).data("feriado-excluir"))}`);
        if (!r.ok) return avisarErro(r, "Não foi possível excluir o feriado");
        toastr["success"]("Feriado excluído.");
        listarFeriados($m);
    });

    if (window.iniciarSegmentos) window.iniciarSegmentos($m.find(".modal-body")[0]);
    await mostrarAba(aba);
    if (editar) {
        const c = lista.find((x) => String(x.id) === String(editar));
        if (c) mostrarFormulario(c);
        else toastr["info"](`Convênio ${editar} não encontrado.`);
    }
    return $m;
}

