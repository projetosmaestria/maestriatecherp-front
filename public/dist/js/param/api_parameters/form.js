import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, base, dataBr } from "../../helpers/acoes_registro.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { criarLista } from "./utils/listas.js";
import { criarFaturamento } from "./utils/faturamento.js";

/*
 * Parâmetros > Parâmetros da API: formulário (novo, editar e ver) de um token. Dois tipos:
 * - Integração: ligado a um usuário de integração (cad_vend.INTEGRACAO); o token pode fazer o que as permissões e as
 *   filiais desse usuário permitem. O token é gerado ao salvar; depois, só supervisor ou acesso restrito o vê de novo,
 *   com a senha (o banco guarda o hash e o token cifrado; base sem a coluna TOKEN_CIFRADO: aparece uma única vez).
 *   Segurança: validade, limite por minuto, IPs e até quando o token direto (sem a troca por JWT) é aceito.
 * - Aplicação: o Maestria ERP, o aplicativo e a fila; quem chama faz login de usuário. O token também só é mostrado a supervisor ou acesso restrito.
 * Token de aplicação antigo usado por integração vira de integração pelo botão "Converter". A API confere tudo de novo.
 */

const $tela = $(".tela");
const MODO = $tela.data("modo");
const ID = Number($tela.data("id")) || 0;
const LEITURA = MODO === "view";
const LISTAS_FILA = ["setores_fila", "tabelas_preco"];

let sujo = false;
let colaboradores = [];

/** Nome sugerido para o usuário de integração: "Integração <descrição>", sem repetir a palavra. */
const nomeSugerido = (descricao) => (/^integra/i.test(descricao.trim()) ? descricao.trim() : `Integração ${descricao.trim()}`.trim()).slice(0, 50);
const opcoesSelect = (lista, atual) => lista.map((o) => `<option value="${o.codigo}" ${o.codigo === atual ? "selected" : ""}>${escapar(o.nome)}</option>`).join("");
const tipoEscolhido = (p) => (ID ? p.tipo : $("input[name=tipo]:checked").val());
const negado = (acao) => {
    const aviso = avisoPermissao(acao);
    if (aviso) Swal.fire({ icon: "warning", title: "Acesso negado", html: aviso });
    return !!aviso;
};

function situacoes($alvo, prefixo, lista, marcadas) {
    $alvo.html(lista.map((s) => `<div class="custom-control custom-checkbox custom-control-inline mb-1" style="min-width:10rem">
        <input type="checkbox" class="custom-control-input" id="${prefixo}_${s.codigo}" value="${s.codigo}" ${marcadas.includes(s.codigo) ? "checked" : ""}>
        <label class="custom-control-label" for="${prefixo}_${s.codigo}">${escapar(s.nome)}</label></div>`).join(""));
}
const lerSituacoes = ($alvo) => $alvo.find("input:checked").map((_, el) => el.value).get();

function mostrarErros(r) {
    const erros = (r.dados && r.dados.erros) || [];
    if (!erros.length) { $("#erros_formulario").addClass("d-none"); return avisarErroApi(r, "Não foi possível salvar"); }
    $("#erros_formulario").html(`<b>Corrija antes de salvar:</b><ul class="mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>`).removeClass("d-none");
    $("html, body").animate({ scrollTop: $("#erros_formulario").offset().top - 80 }, 200);
    return null;
}

async function copiar(texto) {
    try {
        await navigator.clipboard.writeText(texto);
        toastr["success"]("Token copiado.");
        return true;
    } catch (e) {
        toastr["info"]("Selecione e copie o token (Ctrl+C).");
        return false;
    }
}

/** Mostra o token recém-gerado, com Copiar; só fecha pelo botão (para não perder o token sem querer). */
async function mostrarTokenUnico(token, { titulo, aviso = "", verDepois = false }) {
    await Swal.fire({
        icon: "success", title: titulo, width: 640, allowOutsideClick: false, allowEscapeKey: false,
        html: `<p>Copie o token agora e entregue à integração. <b>${verDepois ? "Depois, só um supervisor consegue vê-lo." : "Ele não aparece de novo."}</b></p>
            <div class="input-group"><input type="text" class="form-control text-monospace token-novo" id="token_unico" readonly value="${escapar(token)}">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_copiar_unico"><i class="fas fa-copy mr-1"></i> Copiar</button></div></div>
            ${aviso ? `<p class="small text-muted mt-2 mb-0">${aviso}</p>` : ""}`,
        confirmButtonText: "Já copiei",
        didOpen: () => {
            $("#btn_copiar_unico").on("click", () => copiar(token));
            $("#token_unico").on("focus", function () { this.select(); });
        },
    });
}

// Usuário de integração --------------------------------------------------------------------------------------------

async function carregarColaboradores(atual) {
    const r = await api_requisicao("GET", "/parametros_api/colaboradores_integracao");
    colaboradores = r.ok && r.dados && Array.isArray(r.dados.data) ? r.dados.data : [];
    // O usuário gravado pode ter deixado de ser de integração: entra na lista para não sumir da tela
    const lista = [...colaboradores];
    if (atual && atual.codigo && !lista.some((c) => c.codigo === atual.codigo)) lista.unshift({ ...atual, fora: true });
    $("#colaborador_id").html(`<option value="">Escolha o usuário de integração</option>${lista.map((c) => {
        const extras = [c.ativo === "N" && "inativo", c.bloqueado === "S" && "bloqueado", c.supervisor === "S" && "supervisor", c.fora && "não é mais de integração",
            c.tokens && `${c.tokens} token${c.tokens > 1 ? "s" : ""}`].filter(Boolean);
        return `<option value="${c.codigo}">${escapar(c.codigo)} - ${escapar(c.nome)}${extras.length ? ` (${extras.join(", ")})` : ""}</option>`;
    }).join("")}`);
    if (atual && atual.codigo) $("#colaborador_id").val(String(atual.codigo));
    atualizarColaborador(atual);
}

function atualizarColaborador(atual) {
    const codigo = Number($("#colaborador_id").val()) || 0;
    const c = colaboradores.find((x) => x.codigo === codigo) || (atual && atual.codigo === codigo ? { ...atual, fora: atual.integracao === "N" } : null);
    $("#link_permissoes").toggleClass("d-none", !codigo).attr("href", `${base()}/general/collaborators/permissions/${codigo}`);
    $("#link_colaborador").toggleClass("d-none", !codigo).attr("href", `${base()}/general/collaborators/view/${codigo}`);
    const avisos = [];
    if (c && c.ativo === "N") avisos.push("Este usuário está inativo: a API recusa o token até ele ser ativado.");
    if (c && c.bloqueado === "S") avisos.push("Este usuário está bloqueado: a API recusa o token até ele ser desbloqueado.");
    if (c && c.fora) avisos.push("Este colaborador não está marcado como usuário de integração: a API recusa o token. Escolha outro ou crie um.");
    if (c && c.supervisor === "S") avisos.push("Este usuário é supervisor: o token pode fazer tudo o que a API oferece para integrações, em todas as empresas.");
    $("#alerta_usuario_situacao").html(avisos.map(escapar).join("<br>")).toggleClass("d-none", !avisos.length);
}

async function criarColaborador(sugestao) {
    const r = await Swal.fire({
        title: "Criar usuário de integração", input: "text", inputValue: sugestao || "", inputAttributes: { maxlength: 50 },
        inputLabel: "Nome do usuário (ex.: Integração loja virtual)",
        html: '<p class="small text-muted mb-0">O usuário é criado sem permissões e sem empresas. Depois de salvar, defina o que ele pode fazer em Cadastros &gt; Colaboradores &gt; Configurar Permissões e as empresas em Liberação de filial.</p>',
        showCancelButton: true, confirmButtonText: "Criar", cancelButtonText: "Voltar",
        inputValidator: (v) => (!String(v || "").trim() ? "Informe o nome." : undefined),
    });
    if (!r.isConfirmed) return null;
    const resposta = await api_requisicao("POST", "/parametros_api/colaborador_integracao", { nome: r.value.trim() });
    if (!resposta.ok) { avisarErroApi(resposta, "Não foi possível criar o usuário"); return null; }
    toastr["success"](escapar(resposta.dados.message), "Usuário criado");
    return Number(resposta.dados.codigo);
}

// Token -------------------------------------------------------------------------------------------------------------

async function sortearToken() {
    const r = await api_requisicao("GET", "/parametros_api/token");
    if (!r.ok) return avisarErroApi(r, "Não foi possível gerar o token");
    $("#token").val(r.dados.token);
}

/** Mostra o token gravado, com a senha de quem está usando. Senha errada: avisa e deixa tentar de novo na mesma janela. */
async function mostrarToken() {
    let resposta = null;
    await Swal.fire({
        title: "Mostrar o token", input: "password", inputLabel: "Digite a senha que você usou para entrar no sistema",
        inputAttributes: { autocomplete: "current-password", maxlength: 100 },
        html: '<p class="small text-muted mb-0">A visualização fica no histórico e os supervisores são avisados.</p>',
        showCancelButton: true, confirmButtonText: "Mostrar", cancelButtonText: "Voltar",
        showLoaderOnConfirm: true, allowOutsideClick: () => !Swal.isLoading(),
        inputValidator: (v) => (!v ? "Digite a sua senha." : undefined),
        preConfirm: async (senha) => {
            const r = await api_requisicao("POST", `/parametros_api/${ID}/token`, { senha }, { silencioso: true });
            if (!r.ok && r.dados && r.dados.campo === "senha") { Swal.showValidationMessage(escapar(r.mensagem)); return false; }
            resposta = r;
            return true;
        },
    });
    if (!resposta) return;
    if (!resposta.ok) return avisarErroApi(resposta, "Não foi possível mostrar o token");
    $("#token_mascarado").val(resposta.dados.token);
    $("#btn_copiar_token").removeClass("d-none");
    $("#btn_mostrar_token").addClass("d-none");
}

async function gerarNovoToken(p) {
    if (negado("token")) return;
    const integracao = p.tipo === "INTEGRACAO";
    const ok = await Swal.fire({
        icon: "warning", title: "Gerar um novo token?",
        html: integracao
            ? "O token novo vale na hora. O atual continua aceito por <b>7 dias</b>, para dar tempo de trocar na integração; depois disso, só o novo."
            : "O token novo vale na hora e o atual <b>para de funcionar imediatamente</b>: os programas que o usam deixam de acessar a API até receberem o novo.",
        showCancelButton: true, confirmButtonText: "Gerar novo", cancelButtonText: "Voltar", confirmButtonColor: "#c4183c",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("POST", `/parametros_api/${ID}/novo_token`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível gerar o token");
    await mostrarTokenUnico(r.dados.token, {
        titulo: "Token novo gerado", verDepois: r.dados.ver_depois,
        aviso: r.dados.anterior_ate ? `O token anterior continua aceito até ${escapar(dataBr(r.dados.anterior_ate))}.` : "",
    });
    location.reload();
}

function desenharTokenExistente(p) {
    $("#token_existente").removeClass("d-none");
    $("#token_mascarado").val(p.mascarado || "");
    $("#btn_mostrar_token").toggleClass("d-none", !p.pode_mostrar || !p.pode_ver);
    let ajuda = "Este token não pode ser mostrado de novo. Se ele se perdeu, gere um novo e atualize a integração.";
    if (p.pode_mostrar) {
        ajuda = p.pode_ver
            ? "Para mostrar o token é preciso digitar a sua senha. A visualização fica no histórico e os supervisores são avisados."
            : "Só um supervisor ou o acesso restrito pode ver o token inteiro. Se ele se perdeu, peça a um supervisor.";
    }
    $("#ajuda_token_existente").text(ajuda);
    if (p.anterior_ate && new Date(String(p.anterior_ate).replace(" ", "T")) > new Date()) {
        $("#aviso_anterior").text(`O token anterior ainda é aceito até ${dataBr(p.anterior_ate)}. Atualize a integração antes disso.`).removeClass("d-none");
    }
    if (p.ultimo_uso) {
        const forma = p.ultima_forma === "DIRETO" ? "com o token direto (sem a troca pelo acesso de 1 hora)" : "com o acesso de 1 hora";
        $("#ultimo_uso").text(`Último uso: ${dataBr(p.ultimo_uso)}${p.ultimo_ip ? `, do endereço ${p.ultimo_ip}` : ""}, ${forma}.`);
    } else {
        $("#ultimo_uso").text("Ainda não foi usado (o uso é registrado a partir desta versão).");
    }
}

// Conversão ---------------------------------------------------------------------------------------------------------

async function converter(p) {
    if (negado("alterar") || negado("token")) return;
    if (sujo) {
        await Swal.fire({ icon: "info", title: "Salve antes", text: "Há alterações não salvas. Salve (ou cancele) antes de converter o token." });
        return;
    }
    const opcoes = colaboradores.filter((c) => c.ativo === "S" && c.bloqueado !== "S")
        .map((c) => `<option value="${c.codigo}">${escapar(c.codigo)} - ${escapar(c.nome)}</option>`).join("");
    const r = await Swal.fire({
        title: "Converter em token de integração", width: 680, showCancelButton: true, confirmButtonText: "Converter", cancelButtonText: "Voltar",
        html: `<div class="text-left">
            <p>O token passa a entrar como um <b>usuário de integração</b> e a poder fazer só o que as permissões e as filiais desse usuário permitem. O token continua o mesmo.</p>
            <div class="form-group"><label for="conv_colaborador">Usuário de integração</label>
                <select id="conv_colaborador" class="form-control"><option value="">Criar um novo usuário com as permissões deste token</option>${opcoes}</select></div>
            <div class="form-group" id="conv_grupo_nome"><label for="conv_nome">Nome do novo usuário</label>
                <input type="text" id="conv_nome" class="form-control" maxlength="50" value="${escapar(nomeSugerido(p.descricao))}"></div>
            <p class="small text-muted mb-0">Usuário novo: recebe as permissões equivalentes às que estavam marcadas no token (consultar, incluir, alterar e excluir de cada recurso) e as empresas da lista do token, limitadas às que você pode liberar. Confira depois em Cadastros &gt; Colaboradores.<br>
            Para não parar a integração, o token enviado direto em cada chamada continua aceito por 90 dias; até lá, a integração deve passar a trocar o token pelo acesso de 1 hora.</p></div>`,
        didOpen: () => $("#conv_colaborador").on("change", function () { $("#conv_grupo_nome").toggleClass("d-none", !!this.value); }),
        preConfirm: () => {
            const colaborador = Number($("#conv_colaborador").val()) || 0;
            const nome = $("#conv_nome").val().trim();
            if (!colaborador && !nome) { Swal.showValidationMessage("Informe o nome do novo usuário."); return false; }
            return { colaborador_id: colaborador || undefined, nome };
        },
    });
    if (!r.isConfirmed) return;
    const resposta = await api_requisicao("POST", `/parametros_api/${ID}/converter`, r.value);
    if (!resposta.ok) return avisarErroApi(resposta, "Não foi possível converter");
    const d = resposta.dados;
    const linhas = [`Usuário de integração: <b>${escapar(d.colaborador)}</b>${d.criado ? " (criado agora)" : ""}.`];
    if (d.criado && d.supervisor) linhas.push("O token tinha todos os recursos liberados: o usuário foi criado como supervisor.");
    else if (d.criado) linhas.push(`${d.concedidas.length} permissões concedidas${d.nao_concedidas.length ? `; ${d.nao_concedidas.length} não concedidas porque você não as tem (${escapar(d.nao_concedidas.join(", "))}) — peça a um supervisor` : ""}.`);
    if (d.criado) linhas.push(d.filiais.length ? `Empresas liberadas: ${escapar(d.filiais.join(", "))}.` : "Nenhuma empresa liberada: libere em Cadastros &gt; Colaboradores &gt; Liberação de filial.");
    linhas.push(`Token direto aceito até ${escapar(dataBr(d.direto_ate))}.`);
    await Swal.fire({ icon: "success", title: "Token convertido", html: linhas.join("<br>") });
    location.reload();
}

// Rotas liberadas ---------------------------------------------------------------------------------------------------

function desenharRotas(rotas) {
    const celula = (v) => (!v ? '<span class="text-muted">—</span>' : v === "livre" ? '<span class="badge badge-light border">livre</span>' : `<span class="grid-numero">${escapar(v)}</span>`);
    const desenhar = (filtro) => {
        const f = filtro.trim().toLowerCase();
        const lista = rotas.filter((r) => !f || `${r.recurso} ${r.prefixo}`.toLowerCase().includes(f));
        $("#tabela_rotas").html(`<table class="table table-sm grid-padrao mb-0"><thead><tr><th>Recurso</th><th>Endereço</th><th>Consultar</th><th>Incluir</th><th>Alterar</th><th>Excluir</th></tr></thead>
            <tbody>${lista.map((r) => `<tr><td>${escapar(r.recurso)}</td><td><code>${escapar(r.prefixo)}</code></td>
                <td>${celula(r.metodos.GET)}</td><td>${celula(r.metodos.POST)}</td><td>${celula(r.metodos.PUT)}</td><td>${celula(r.metodos.DELETE)}</td></tr>`).join("")
                || '<tr><td colspan="6" class="text-center text-muted">Nenhum recurso encontrado.</td></tr>'}</tbody></table>
            <p class="ajuda mt-2 mb-0">O número é a permissão que o usuário de integração precisa ter; "livre" não pede permissão.</p>`);
    };
    $("#busca_rotas").on("input", function () { desenhar(this.value); });
    desenhar("");
}

// Tela --------------------------------------------------------------------------------------------------------------

function aplicarTipo(p) {
    const tipo = tipoEscolhido(p);
    const integracao = tipo === "INTEGRACAO";
    $("#card_integracao, #card_seguranca, #card_rotas").toggleClass("d-none", !integracao);
    if (!ID) {
        $("#token_aplicacao_novo").toggleClass("d-none", integracao);
        $("#token_integracao_novo").toggleClass("d-none", !integracao);
        if (!integracao && !$("#token").val()) sortearToken();
    }
}

function validar(p) {
    const pendentes = [];
    const descricao = $("#descricao").val().trim();
    $("#alerta_descricao").toggleClass("d-none", !!descricao);
    $("#descricao").toggleClass("is-invalid", !descricao);
    if (!descricao) pendentes.push(["Descrição", "#descricao"]);
    const semUsuario = tipoEscolhido(p) === "INTEGRACAO" && !$("#colaborador_id").val();
    $("#alerta_colaborador").toggleClass("d-none", !semUsuario);
    $("#colaborador_id").toggleClass("is-invalid", semUsuario);
    if (semUsuario) pendentes.push(["Usuário de integração", "#colaborador_id"]);
    const limite = $("#limite_minuto").val();
    if (limite && (!Number.isInteger(Number(limite)) || Number(limite) < 1 || Number(limite) > 10000)) pendentes.push(["Limite de chamadas por minuto (de 1 a 10.000)", "#limite_minuto"]);
    if (!pendentes.length) return true;
    Swal.fire({ icon: "warning", title: "Preencha os campos", html: `<ul class="text-left mb-0">${pendentes.map(([t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` })
        .then(() => $(pendentes[0][1]).trigger("focus"));
    return false;
}

$(async function () {
    const [ro, rp] = await Promise.all([
        api_requisicao("GET", "/parametros_api/opcoes"),
        ID ? api_requisicao("GET", `/parametros_api/${ID}`) : Promise.resolve({ ok: true, dados: null }),
    ]);
    if (!ro.ok) return avisarErroApi(ro, "Não foi possível abrir a tela");
    if (!rp.ok) {
        await avisarErroApi(rp, "Não foi possível carregar o token");
        location.href = `${base()}/param/api_parameters`;
        return;
    }
    const op = ro.dados;
    const p = rp.dados || {
        descricao: "", tipo: "INTEGRACAO", usuario: "", possui_senha: false, ativo: "S", fila_ativa: "N", pedido_fila: "TODOS", produto_fila: "DESTACADO",
        atualizar_cliente: "S", identificacao: "CODIGO", situacoes_compra: ["AI"], situacoes_venda: ["AI"], itens: {}, faturamento: [],
        colaborador_id: null, validade: "", direto_ate: "", limite_minuto: null, ips_permitidos: "",
    };

    // Identificação e tipo
    $("#descricao").val(p.descricao);
    $("#ativo").prop("checked", p.ativo === "S");
    $("#aviso_fila").toggleClass("d-none", !p.fila_integracao);
    if (ID) {
        const integracao = p.tipo === "INTEGRACAO";
        $("#grupo_tipo_novo").addClass("d-none");
        $("#grupo_tipo_atual").removeClass("d-none");
        $("#selo_tipo").html(integracao ? '<span class="badge badge-info">Integração</span>' : '<span class="badge badge-light border">Aplicação</span>');
        $("#ajuda_tipo").text(integracao
            ? "Entra como o usuário de integração abaixo e pode fazer o que as permissões e as filiais dele permitem."
            : "Quem usa este token também faz login com um usuário (Maestria ERP, aplicativo). Se ele é usado por uma integração sem login, converta.");
        $("#btn_converter").toggleClass("d-none", integracao || !!p.fila_integracao);
        desenharTokenExistente(p);
    }
    $("input[name=tipo]").on("change", () => aplicarTipo(p));
    aplicarTipo(p);

    // Usuário de integração
    await carregarColaboradores(p.colaborador || (p.colaborador_id ? { codigo: p.colaborador_id, nome: "" } : null));
    $("#colaborador_id").on("change", () => atualizarColaborador(p.colaborador));
    $("#btn_novo_colaborador").on("click", async () => {
        const codigo = await criarColaborador(nomeSugerido($("#descricao").val()));
        if (!codigo) return;
        await carregarColaboradores({ codigo });
        $("#colaborador_id").val(String(codigo)).trigger("change");
        sujo = true;
    });

    // Segurança
    $("#validade").val(p.validade || "");
    $("#direto_ate").val(p.direto_ate || "");
    $("#limite_minuto").val(p.limite_minuto || "").attr("placeholder", `${(op.limites && op.limites.limite_padrao) || 120} (padrão)`);
    $("#ips_permitidos").val(p.ips_permitidos || "");

    // Basic Auth
    $("#usuario").val(p.usuario);
    $("#grupo_limpar_senha").toggleClass("d-none", !p.possui_senha);
    $("#ajuda_senha").text(p.possui_senha ? "Há uma senha gravada (não é exibida). Deixe em branco para manter." : "Nenhuma senha gravada.");

    // Pedidos e produtos
    situacoes($("#situacoes_venda"), "sv", op.situacoes, p.situacoes_venda);
    situacoes($("#situacoes_compra"), "sc", op.situacoes, p.situacoes_compra);
    $("#identificacao").html(opcoesSelect(op.identificacoes, p.identificacao));
    $("#atualizar_cliente").prop("checked", p.atualizar_cliente === "S");

    // Fila
    $("#fila_ativa").prop("checked", p.fila_ativa === "S");
    $("#produto_fila").html(opcoesSelect(op.produto_fila, p.produto_fila));
    $("#pedido_fila").html(opcoesSelect(op.pedido_fila, p.pedido_fila));
    const listas = {};
    for (const nome of LISTAS_FILA) listas[nome] = criarLista($("#listas_fila"), nome, op.listas[nome], { itens: (p.itens || {})[nome] || [] });

    // Faturamento
    const faturamento = criarFaturamento($("#tabela_faturamento"), { empresas: op.empresas, linhas: p.faturamento, editavel: !LEITURA, aoMudar: () => {} });
    $("#btn_novo_faturamento").on("click", () => { faturamento.adicionar(); sujo = true; });

    // Rotas que o token de integração pode acessar
    desenharRotas(op.rotas || []);

    // Token
    $("#ajuda_token_depois").text(op.ver_depois
        ? "Depois, só um supervisor ou o acesso restrito consegue vê-lo de novo."
        : "O Maestria ERP guarda só uma assinatura dele: depois ninguém consegue vê-lo de novo (se ele se perder, gere um novo).");
    $("#btn_copiar_token_novo").on("click", () => copiar($("#token").val()));
    $("#btn_sortear_token").on("click", sortearToken);
    $("#btn_mostrar_token").on("click", mostrarToken);
    $("#btn_copiar_token").on("click", () => copiar($("#token_mascarado").val()));
    $("#btn_novo_token").on("click", () => gerarNovoToken(p));
    $("#btn_converter").on("click", () => converter(p));

    if (LEITURA) {
        $("#form-parametro-api").find("input, select, textarea").not("#token_mascarado, #busca_rotas").prop("disabled", true);
        $(".acao-edicao").addClass("d-none");
        $("#grupo_senha").addClass("d-none");
    }
    if (ID) iniciarHistorico({ tabela: "parametro_api_sax", registroId: ID });

    // A marcação da validação sai assim que o campo é preenchido
    $("#descricao").on("input", function () { if (this.value.trim()) { $(this).removeClass("is-invalid"); $("#alerta_descricao").addClass("d-none"); } });
    $("#colaborador_id").on("change", function () { if (this.value) { $(this).removeClass("is-invalid"); $("#alerta_colaborador").addClass("d-none"); } });

    // Aviso de alterações não salvas
    $("#form-parametro-api").on("input change", "input, select, textarea", function () { if (this.id !== "busca_rotas") sujo = true; });
    $("#listas_fila").on("lista:mudou", () => { sujo = true; });
    window.addEventListener("beforeunload", (e) => { if (sujo && !LEITURA) { e.preventDefault(); e.returnValue = ""; } });
    sujo = false;

    $("#btn_salvar").on("click", async function () {
        $("#erros_formulario").addClass("d-none");
        if (!validar(p)) return;
        const tipo = tipoEscolhido(p);
        const integracao = tipo === "INTEGRACAO";
        const dados = {
            descricao: $("#descricao").val().trim(), ativo: $("#ativo").is(":checked") ? "S" : "N", tipo,
            usuario: $("#usuario").val().trim(), senha: $("#senha").val(), limpar_senha: $("#limpar_senha").is(":checked") ? "S" : "N",
            fila_ativa: $("#fila_ativa").is(":checked") ? "S" : "N", pedido_fila: $("#pedido_fila").val(), produto_fila: $("#produto_fila").val(),
            atualizar_cliente: $("#atualizar_cliente").is(":checked") ? "S" : "N", identificacao: $("#identificacao").val(),
            situacoes_compra: lerSituacoes($("#situacoes_compra")), situacoes_venda: lerSituacoes($("#situacoes_venda")),
            listas: Object.fromEntries(Object.entries(listas).map(([n, l]) => [n, l.codigos()])),
            faturamento: faturamento.ler(),
        };
        if (!ID && !integracao) dados.token = $("#token").val();
        if (integracao) {
            Object.assign(dados, {
                colaborador_id: Number($("#colaborador_id").val()) || null, validade: $("#validade").val(), direto_ate: $("#direto_ate").val(),
                limite_minuto: $("#limite_minuto").val(), ips_permitidos: $("#ips_permitidos").val().trim(),
            });
        }
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao(ID ? "PUT" : "POST", ID ? `/parametros_api/${ID}` : "/parametros_api/", dados);
        $b.prop("disabled", false);
        if (!r.ok) return mostrarErros(r);
        sujo = false;
        if (r.dados.token) {
            await mostrarTokenUnico(r.dados.token, {
                titulo: "Token de integração criado", verDepois: r.dados.ver_depois,
                aviso: "A integração troca este token por um acesso de 1 hora em <code>POST /auth/integracao</code> (cabeçalho <code>token-api-sax</code>) e usa esse acesso nas chamadas.",
            });
        } else {
            toastr["success"](escapar(r.dados.message), "Sucesso");
        }
        setTimeout(() => { location.href = `${base()}/param/api_parameters/view/${r.dados.id}`; }, r.dados.token ? 0 : 600);
    });
});
