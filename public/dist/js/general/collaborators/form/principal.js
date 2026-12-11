import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaCliente } from "../../../helpers/buscas/cliente.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { iniciarCampoProjuris, preencherProjuris, valorProjuris, problemaProjuris } from "../../../helpers/projuris_campo.js";
import { iniciarCamposXkeychat, preencherXkeychat, valoresXkeychat } from "../../../helpers/xkeychat_campos.js";
import { iniciarContaEmail, salvarContaEmail, pendenciasContaEmail } from "./conta_email.js";

let colaboradorXkeychat = null; // atendente e carteira no MaestriaTech Chat (preenchidos quando a lista do MaestriaTech Chat chega)

/*
 * Cadastro de colaborador (criar, editar e visualizar) em página única. As regras valem na API: campos só de
 * supervisor, data de ativação (003.07), dados de RH (1011), obrigatórios do desktop e apelido/CPF repetidos.
 */

let alterado = false;
let integracao = false; // usuário de integração da API (Parâmetros > Parâmetros da API)
const base = () => window.base_url || "";
const digitos = (v) => String(v || "").replace(/\D/g, "");

const TEXTOS = [
    "tipo", "nome", "apelido", "cpf", "rg", "data_nasc", "funcao", "telefone", "celular", "email", "data_ativacao", "idioma_sistema", "observacoes",
    "cep", "endereco", "numero", "complemento", "bairro", "cidade", "estado", "cod_cidade_ibge", "cod_barras",
    "limite_conta_corrente_negativo", "prazo_meses_conta_corrente",
];
const LISTAS = ["grupo_usuario_id", "departamento_id", "centro_custo", "setor", "tipo_pedido", "celula_trab_id", "comissao_centro_custo_id", "comissao_plano_contas_id"];
const BUSCAS = ["cliente_id", "colaborador_supervisor_id", "comissao_fornecedor_id"];
const CHAVES = [
    "ativo", "comissionado", "mobile", "acesso", "supervisor", "bloqueado", "gerar_pagamento", "gestor_equipe", "gerar_ranque_vendas",
    "atualizar_clientes_vendedor_aut", "avisar_vencimento_ultimo_contato", "avisar_solicitacao_ultimo_custo", "avisar_vencimento_ferias",
    "avisar_vencimento_recebimento", "avisar_cotacao_faturamento", "calculo_conta_corrente_ativa", "gravar_orcamento_saldo_negativo",
];
const RH = ["data_contrat", "data_demissao", "num_registro", "numero_cnh", "ctps_num", "ctps_serie", "remuneracao1", "remuneracao2", "ult_sal_valor",
    "ult_sal_data", "ult_ferias_inicio", "ult_ferias_fim", "banco", "agencia", "conta_corrente", "titular", "chave_pix", "obs_contrat"];

// Valores iniciais do colaborador novo (como o desktop)
const PADRAO_NOVO = { ativo: true, comissionado: true, atualizar_clientes_vendedor_aut: true, calculo_conta_corrente_ativa: true, gravar_orcamento_saldo_negativo: true };

function cpfValido(c) {
    if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
    const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
    return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}
function cnpjValido(c) {
    if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
    const dv = (n) => { const p = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const s = p.reduce((t, x, i) => t + Number(c[i]) * x, 0); const r = s % 11; return r < 2 ? 0 : 11 - r; };
    return dv(12) === Number(c[12]) && dv(13) === Number(c[13]);
}

// ---------- listas e buscas ----------

async function carregarListas() {
    const [catalogo, tipos, planos, celulas] = await Promise.all([
        api_get("/colaborador/filtros", {}).catch(() => null),
        api_get("/tipo_pedido/", { limit: -1, ordem: JSON.stringify([{ campo: "codigo", ordem: "asc" }]) }).catch(() => null),
        api_get("/plano_financeiro/", { limit: -1, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null),
        api_get("/celula_trabalho/", { limit: -1, ativo: "S" }).catch(() => null),
    ]);
    const opcoes = (campo) => ((catalogo && catalogo.campos) || []).find((c) => c.campo === campo)?.opcoes || [];
    const encher = (id, lista) => lista.forEach((o) => $("#" + id).append(new Option(o.texto, o.valor)));
    encher("grupo_usuario_id", opcoes("grupo_usuario"));
    encher("departamento_id", opcoes("departamento"));
    encher("centro_custo", opcoes("centro_custo"));
    encher("comissao_centro_custo_id", opcoes("centro_custo"));
    encher("setor", opcoes("setor"));
    encher("tipo_pedido", ((tipos && tipos.data) || []).map((t) => ({ valor: t.codigo, texto: `${t.codigo} - ${t.descricao || t.tipo}` })));
    encher("celula_trab_id", ((celulas && celulas.data) || []).map((c) => ({ valor: c.codigo, texto: `${c.codigo} - ${c.nome}` })));
    encher("comissao_plano_contas_id",((planos && planos.data) || []).filter((p) => p.tipo_conta !== "S").map((p) => ({ valor: p.codigo, texto: `${p.cod_contabil ? p.cod_contabil + " " : ""}${p.nome}` })));
}

// Valor gravado que não está na lista (inativo ou de outra tela) continua visível
function definirLista(id, valor) {
    const v = Number(valor) ? String(valor) : "";
    if (v && !$(`#${id} option[value="${v}"]`).length) $("#" + id).append(new Option(`Código ${v}`, v));
    $("#" + id).val(v);
}

function definirBusca(campo, valor, texto) {
    $("#" + campo).val(Number(valor) ? valor : "");
    $(`#${campo}_texto`).val(Number(valor) ? texto : "");
}

const BUSCA_CONFIG = {
    // Busca de cliente única do projeto (helpers/buscas/cliente.js)
    cliente_id: () => ({ ...configBuscaCliente({ titulo: "Selecionar cliente vinculado" }), texto: (r) => `${r.codigo} - ${r.nome}` }),
    colaborador_supervisor_id: () => ({
        titulo: "Selecionar colaborador supervisor", endpoint: "/colaborador/", params: { ativo: "S" }, placeholder: "Nome, apelido ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.apelido, detalhes: [{ icone: "fa-phone", texto: r.celular || r.telefone }] }),
        texto: (r) => `${r.codigo} - ${r.nome}`,
    }),
    // Busca de fornecedor única do projeto (helpers/buscas/fornecedor.js)
    comissao_fornecedor_id: () => ({ ...configBuscaFornecedor({ titulo: "Selecionar fornecedor da comissão" }), texto: textoFornecedor }),
};

function abrirBuscaCampo(campo) {
    const cfg = BUSCA_CONFIG[campo]();
    abrirBusca({
        ...cfg,
        aoSelecionar: (r) => { definirBusca(campo, r.codigo, cfg.texto(r)); alterado = true; },
        aoLimpar: () => { definirBusca(campo, "", ""); alterado = true; },
        temValor: () => !!$("#" + campo).val(),
    });
}

// ---------- usuário MaestriaTech (só no cadastro novo; depois, em Mais ações > Usuário MaestriaTech) ----------

let xkeyDisponivel = false;

// Usuários da MaestriaTech ligados ao CNPJ (GET /colaborador/xkey_usuarios); o já vinculado a outro colaborador fica desabilitado.
// Sem a coluna na base, sem o CNPJ no login ou sem permissão o campo não aparece (a API também não exige).
async function carregarUsuariosXkey() {
    const r = await api_requisicao("GET", "/colaborador/xkey_usuarios").catch(() => null);
    const d = r && r.ok ? r.dados || {} : null;
    if (!d || !d.disponivel) return;
    const rotulo = (u) => `${u.nome || "(sem nome)"}${u.email ? ` <${u.email}>` : ""}`;
    (d.usuarios || []).forEach((u) => {
        const opcao = new Option(u.colaborador ? `${rotulo(u)} (já é do colaborador ${u.colaborador.apelido})` : rotulo(u), u.id);
        opcao.disabled = !!u.colaborador;
        $("#xkey_usuario_id").append(opcao);
    });
    if (!(d.usuarios || []).length) $("#ajuda_xkey_usuario").append('<br><span class="text-warning">Nenhum usuário da MaestriaTech está ligado a esta empresa.</span>');
    xkeyDisponivel = true;
    $("#linha_xkey_usuario").removeClass("d-none");
    atualizarXkeyObrigatorio();
}

const xkeyObrigatorio = () => xkeyDisponivel && $("#acesso").is(":checked");
const atualizarXkeyObrigatorio = () => $("#rotulo_xkey_usuario").toggleClass("obrigatorio", xkeyObrigatorio());

// ---------- preencher / coletar ----------

function preencher(c) {
    TEXTOS.forEach((k) => { if (c[k] !== undefined && c[k] !== null) $("#" + k).val(String(c[k])); });
    if (!c.idioma_sistema) $("#idioma_sistema").val("PORTUGUES_BRASIL");
    CHAVES.forEach((k) => $("#" + k).prop("checked", String(c[k] || "").toUpperCase() === "S"));
    LISTAS.forEach((k) => definirLista(k, c[k]));
    if (c.cliente_id) definirBusca("cliente_id", c.cliente_id, `${c.cliente_id}`);
    if (c.colaborador_supervisor_id) definirBusca("colaborador_supervisor_id", c.colaborador_supervisor_id, `${c.colaborador_supervisor_id}`);
    if (c.comissao_fornecedor_id) definirBusca("comissao_fornecedor_id", c.comissao_fornecedor_id, `${c.comissao_fornecedor_id}`);
    nomesDasBuscas(c);
    preencherProjuris(c.projuris_id);
    colaboradorXkeychat = c;
    preencherXkeychat(c);
    if (!c.rh_bloqueado) RH.forEach((k) => { if (c[k] !== undefined && c[k] !== null) $("#" + k).val(String(c[k])); });
    $("#info_saldo").text(c.saldo_conta_corrente !== null && c.saldo_conta_corrente !== undefined
        ? Number(c.saldo_conta_corrente).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—");

    // XKEYSTI: campos travados como no desktop
    if (String(c.apelido || "").trim().toUpperCase() === "XKEYSTI") {
        $("#alerta_xkeysti").removeClass("d-none");
        $("#apelido, #tipo, #ativo, #acesso, #gerar_pagamento, #bloqueado").prop("disabled", true);
    }
    // Usuário de integração da API: não faz login (o acesso fica desligado) e dispensa documentos e endereço, como na API
    integracao = String(c.integracao || "").toUpperCase() === "S";
    if (integracao) {
        $("#alerta_integracao").removeClass("d-none");
        $("#acesso").prop("checked", false).prop("disabled", true);
    }
    // O próprio usuário não se inativa nem se bloqueia
    if (String(c.codigo) === String($(".tela").data("usuario"))) $("#ativo, #acesso, #bloqueado").prop("disabled", true);
    atualizarIndicacao();
}

// Nomes de cliente, supervisor e fornecedor vinculados (o cadastro guarda só o código)
async function nomesDasBuscas(c) {
    const pedidos = [];
    if (Number(c.cliente_id)) pedidos.push(api_get(`/cliente/${c.cliente_id}`, {}).then((r) => r && r.nome && definirBusca("cliente_id", c.cliente_id, `${c.cliente_id} - ${r.nome}`)).catch(() => {}));
    if (Number(c.colaborador_supervisor_id)) pedidos.push(api_get(`/colaborador/${c.colaborador_supervisor_id}`, {}).then((r) => r && r.nome && definirBusca("colaborador_supervisor_id", c.colaborador_supervisor_id, `${c.colaborador_supervisor_id} - ${r.nome}`)).catch(() => {}));
    if (Number(c.comissao_fornecedor_id)) pedidos.push(api_get(`/fornecedor/${c.comissao_fornecedor_id}`, {}).then((r) => r && definirBusca("comissao_fornecedor_id", c.comissao_fornecedor_id, `${c.comissao_fornecedor_id} - ${r.nome_fantasia || r.razao_social}`)).catch(() => {}));
    await Promise.all(pedidos);
}

// Indicação não tem acesso ao sistema (regra do desktop)
function atualizarIndicacao() {
    if ($("#tipo").val() === "I" && $(".tela").data("supervisor") === 1 && !$("#acesso").prop("disabled")) {
        $("#acesso").prop("checked", false);
    }
}

function coletar() {
    const d = {};
    TEXTOS.forEach((k) => { const $c = $("#" + k); if ($c.length && !$c.prop("disabled")) d[k] = $c.val(); });
    CHAVES.forEach((k) => { const $c = $("#" + k); if ($c.length && !$c.prop("disabled")) d[k] = $c.is(":checked") ? "S" : "N"; });
    LISTAS.forEach((k) => { const $c = $("#" + k); if ($c.length && !$c.prop("disabled")) d[k] = $c.val() || 0; });
    BUSCAS.forEach((k) => (d[k] = $("#" + k).val() || 0));
    RH.forEach((k) => { const $c = $("#" + k); if ($c.length && !$c.prop("disabled")) d[k] = $c.val(); });
    if (d.estado) d.estado = d.estado.toUpperCase();
    // Usuário do ProJuris: só com a integração ligada (campo visível)
    const projuris = valorProjuris();
    if (projuris !== undefined) d.projuris_id = projuris;
    // Atendente e carteira no MaestriaTech Chat: só com o MaestriaTech Chat ativo (card visível)
    Object.assign(d, valoresXkeychat());
    // Usuário MaestriaTech: só no cadastro novo, com o campo disponível
    if (xkeyDisponivel) d.xkey_usuario_id = Number($("#xkey_usuario_id").val()) || null;
    return d;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = [];
    const doc = digitos(d.cpf ?? $("#cpf").val());
    if (!doc && !integracao) pendentes.push(["#cpf", "CPF / CNPJ"]);
    else if (doc && !(doc.length === 11 ? cpfValido(doc) : cnpjValido(doc))) pendentes.push(["#cpf", "CPF / CNPJ inválido"]);
    if (!String($("#rg").val()).trim() && !integracao) pendentes.push(["#rg", "RG / inscrição estadual"]);
    if (!String($("#nome").val()).trim()) pendentes.push(["#nome", "Nome / razão social"]);
    if (!String($("#apelido").val()).trim()) pendentes.push(["#apelido", "Apelido (usuário)"]);
    if (!integracao) {
        const tel = digitos($("#telefone").val()).length;
        if (tel < 10 || tel > 11) pendentes.push(["#telefone", "Telefone (com DDD)"]);
        if (digitos($("#cep").val()).length !== 8) pendentes.push(["#cep", "CEP (8 dígitos)"]);
        if (!String($("#cidade").val()).trim()) pendentes.push(["#cidade", "Cidade"]);
        if (!$("#estado").val()) pendentes.push(["#estado", "UF"]);
    }
    const email = String($("#email").val()).trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) pendentes.push(["#email", "E-mail inválido"]);
    if (problemaProjuris()) pendentes.push(["#projuris_id", problemaProjuris()]);
    if (xkeyObrigatorio() && !Number($("#xkey_usuario_id").val())) pendentes.push(["#xkey_usuario_id", "Usuário MaestriaTech (obrigatório com acesso ao sistema)"]);
    const contaEmail = pendenciasContaEmail();
    contaEmail.forEach((p) => pendentes.push([p.campo, p.texto]));
    if (contaEmail.length) $("#secao_conta_email").collapse("show");
    if (!pendentes.length) return true;
    pendentes.forEach(([campo]) => $(campo).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map(([, t]) => `<li>${t}</li>`).join("")}</ul>` })
        .then(() => $(pendentes[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar();
    const r = modo === "edit"
        ? await api_requisicao("PUT", "/colaborador/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/colaborador/", dados);
    if (!r.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        if (r.status === 422 && r.dados && Array.isArray(r.dados.erros) && r.dados.erros.length) {
            Swal.fire({ icon: "warning", title: "Não foi possível salvar o colaborador", html: `<ul class="text-left mb-0">${r.dados.erros.map((e) => `<li>${$("<span>").text(e).html()}</li>`).join("")}</ul>` });
            return;
        }
        avisarErroApi(r, "Não foi possível salvar o colaborador");
        return;
    }
    // Conta de e-mail (seção própria, PUT /colaborador/:id/conta_email): só depois do cadastro gravado
    if (modo === "edit" && !(await salvarContaEmail())) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        return;
    }
    alterado = false;
    if (modo === "create") {
        await Swal.fire({ icon: "success", title: "Colaborador cadastrado", html: "A senha começa em branco e já vencida: no primeiro acesso ele cria a própria senha.<br>Lembre de liberar as <b>empresas</b> e as <b>permissões</b> em Mais ações (supervisor)." });
    } else {
        toastr["success"]("Colaborador atualizado.", "Sucesso");
    }
    setTimeout(() => (location.href = base() + "/general/collaborators"), 400);
}

function consultarCep() {
    const cep = digitos($("#cep").val());
    if (cep.length !== 8) return;
    $.getJSON(`https://viacep.com.br/ws/${cep}/json/`).done((r) => {
        if (r.erro) { toastr["warning"]("CEP não encontrado. Preencha o endereço manualmente."); return; }
        // Só completa os campos vazios
        const preencher = (id, valor) => { if (valor && !String($(id).val() || "").trim()) $(id).val(valor); };
        preencher("#endereco", r.logradouro); preencher("#bairro", r.bairro); preencher("#cidade", r.localidade);
        preencher("#estado", r.uf); preencher("#complemento", r.complemento);
        if (r.ibge) $("#cod_cidade_ibge").val(r.ibge);
        if (!$("#numero").val()) $("#numero").trigger("focus");
    });
}

async function carregar() {
    const r = await api_requisicao("GET", "/colaborador/" + $("#id").val());
    if (!r.ok || !r.dados || !r.dados.codigo) {
        Swal.fire({ icon: "error", title: "Colaborador não encontrado" }).then(() => (location.href = base() + "/general/collaborators"));
        return;
    }
    preencher(r.dados);
}

export function iniciarFormulario(modo) {
    $(async function () {
        await carregarListas();
        if (modo !== "create") {
            await carregar();
            iniciarHistorico({ tabela: "cad_vend", registroId: $("#id").val() });
            iniciarContaEmail(modo);
        } else {
            Object.entries(PADRAO_NOVO).forEach(([k, v]) => $("#" + k).prop("checked", v));
            $("#tipo").val("V");
            $("#idioma_sistema").val("PORTUGUES_BRASIL");
            $("#data_ativacao").val(new Date().toLocaleDateString("sv-SE"));
            await carregarUsuariosXkey();
        }
        iniciarCampoProjuris({ lista: "usuarios", modo });
        iniciarCamposXkeychat().then((ok) => { if (ok) preencherXkeychat(colaboradorXkeychat); });
        if (modo === "view") return;

        if ($.fn.inputmask) {
            $("#cep").inputmask("99999-999", { clearIncomplete: false });
            $("#telefone, #celular").inputmask(["(99) 9999-9999", "(99) 99999-9999"], { keepStatic: true });
            $("#cpf").inputmask(["999.999.999-99", "99.999.999/9999-99"], { keepStatic: true });
        }
        $("#form-colaborador").on("click", ".btn-buscar, .campo-busca", function () { abrirBuscaCampo($(this).data("campo")); });
        $("#form-colaborador").on("click", ".btn-limpar", function () { definirBusca($(this).data("campo"), "", ""); alterado = true; });
        $("#cep").on("change blur", consultarCep);
        $("#tipo").on("change", () => { atualizarIndicacao(); atualizarXkeyObrigatorio(); });
        $("#acesso").on("change", atualizarXkeyObrigatorio);
        $("#form-colaborador").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-colaborador").on("keydown", "input", (e) => {
            if (e.key === "Enter") { e.preventDefault(); salvar(modo); }
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#nome").trigger("focus");
    });
}
