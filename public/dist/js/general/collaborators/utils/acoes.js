import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { buscarFornecedor, nomeFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { escapar, moeda, dataBr, base, janela, consultar, falhou, tabela, listaPaginada, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";
import { abrirVinculoColaboradorMercos, marcarItemMercos } from "../../../helpers/mercos_vinculo.js";
import { configurarIa } from "../../../helpers/configurar_ia.js";

/*
 * Menu "Mais ações" do colaborador (linha da listagem e prévia), com as ações do menu de contexto da consulta de
 * colaboradores do SAX desktop (Vendedores.pas). As que o desktop deixa só para supervisor mostram o aviso para os
 * demais (data-aviso-supervisor da .tela); as outras usam a permissão do desktop (data-aviso-<ação>). A API confere
 * de novo (controllers/vendas/colaborador_acoes.js).
 */

const colaboradores = new Map();
export function lembrar(c) {
    if (!c || c.codigo === undefined) return;
    colaboradores.set(String(c.codigo), { ...(colaboradores.get(String(c.codigo)) || {}), ...c });
}

// [ação, ícone, texto, aviso (chave do data-aviso-*)]
const GRUPOS = [
    ["Acesso", [
        ["senha", "fa-key", "Alterar senha", "supervisor"],
        ["permissoes", "fa-user-lock", "Permissões de acesso", "supervisor"],
        ["filiais", "fa-building", "Liberação de filial", "supervisor"],
        ["impressao", "fa-print", "Configurações de impressão", "supervisor"],
        ["bloquear", "fa-ban", "Bloquear / desbloquear", "supervisor"],
        ["desbloquear-senha", "fa-unlock", "Desbloquear senha incorreta", "supervisor"],
        ["usuario-xkey", "fa-envelope", "Usuário MaestriaTech (login com e-mail)", "supervisor"],
        ["acesso-contador", "fa-calculator", "Acesso do contador", "supervisor"],
        // O próprio usuário configura a dele; a de outro colaborador exige a 1073.03
        ["configurar-ia", "fa-robot", "Configurar IA", "configurar-ia"],
    ]],
    ["Vendas e financeiro", [
        ["setores", "fa-warehouse", "Setores", "supervisor"],
        ["transacoes", "fa-exchange-alt", "Transações", "supervisor"],
        ["contas", "fa-university", "Contas movimento", "supervisor"],
        ["tabelas", "fa-tags", "Tabelas de preço", "tabelas"],
        ["aprovacao", "fa-user-check", "Vendedores com pedido aguardando aprovação", "aprovacao"],
        ["fornecedores", "fa-truck-loading", "Lista de fornecedores", "fornecedores"],
        ["copiar", "fa-copy", "Copiar para o cadastro de fornecedores", "copiar"],
        ["mercos", "fa-handshake", "Mercos", ""],
    ]],
    ["Ver deste colaborador", [
        ["pedidos", "fa-file-invoice", "Pedidos de venda", ""],
        ["notas", "fa-file-alt", "Notas fiscais (faturamentos)", ""],
        ["conta-corrente", "fa-wallet", "Conta corrente", "conta-corrente"],
        ["historicos", "fa-history", "Históricos", "historicos"],
    ]],
];

export function itensMenu(c) {
    lembrar(c);
    const $tela = $(".tela");
    const podeAcessarComo = Number($tela.data("acessar-como")) === 1;
    const restrito = Number($tela.data("restrito")) === 1;
    const usuarioAtual = String($tela.data("usuario-atual") || "");
    const mostrarAcessarComo = podeAcessarComo && (restrito || String(c.codigo) !== usuarioAtual);

    // "Mercos" só aparece com a integração ligada (helpers/mercos_vinculo.js)
    return marcarItemMercos(GRUPOS.map(([titulo, itens], g) => {
        const lista = titulo === "Acesso" && mostrarAcessarComo
            ? [["acessar-como", "fa-user-secret", "Acessar como este colaborador", ""], ...itens]
            : itens;
        return `${g ? '<div class="dropdown-divider"></div>' : ""}<h6 class="dropdown-header">${titulo}</h6>${lista.map(([acao, icone, texto, aviso]) => {
            const dele = acao === "configurar-ia" && String(c.codigo) === usuarioAtual;
            const msg = aviso && !dele ? avisoPermissao(aviso) : "";
            const atributos = msg ? `data-sem-permissao="${escapar(msg)}"` : `data-acao-colaborador="${acao}" data-codigo="${escapar(c.codigo)}"`;
            return `<a class="dropdown-item" href="#" ${atributos}><i class="fas ${icone} fa-fw mr-2 text-muted"></i>${texto}</a>`;
        }).join("")}`;
    }).join(""));
}

const nome = (c) => `${escapar(c.codigo)} · ${escapar(c.nome || "")}${c.apelido ? ` (${escapar(c.apelido)})` : ""}`;
const gravar = async (metodo, url, corpo, titulo) => {
    const r = await api_requisicao(metodo, url, corpo);
    if (!r.ok) { avisarErroApi(r, titulo); return null; }
    return r.dados;
};

// ---------- Acessar como colaborador (somente Supervisor=S e Acesso restrito) ----------

async function acessarComo(c) {
    const r = await Swal.fire({
        icon: "question",
        title: "Acessar como este colaborador?",
        html: `${nome(c)}<br><small class="text-muted">Você será deslogado da sua conta atual e entrará com as permissões, filiais e telas deste colaborador. Qualquer alteração feita será registrada no log em seu nome utilizando a conta dele.</small>`,
        showCancelButton: true,
        confirmButtonText: "Acessar como colaborador",
        cancelButtonText: "Cancelar",
    });
    if (!r.isConfirmed) return;

    Swal.fire({ title: "Entrando...", text: "Carregando as permissões do colaborador.", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    try {
        const resp = await fetch(`${base()}/auth/acessar_como`, {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({ colaborador_id: c.codigo }),
        });
        const dados = await resp.json().catch(() => ({}));
        if (!resp.ok || !dados.ok) {
            Swal.fire({ icon: "error", title: "Não foi possível acessar", text: dados.message || "Tente novamente." });
            return;
        }
        if (dados.token) {
            try { localStorage.setItem("x-access-token", dados.token); } catch (e) {}
        }
        window.location.href = dados.redirect || `${base()}/modulos`;
    } catch (e) {
        Swal.fire({ icon: "error", title: "Não foi possível acessar", text: "Falha de comunicação com o servidor. Tente novamente." });
    }
}

// ---------- Senha, bloqueios ----------

async function alterarSenha(c) {
    const r = await Swal.fire({
        title: "Alterar senha",
        html: `<p class="mb-2">${nome(c)}</p><p class="small text-muted mb-2">A senha nova vale no Maestria ERP, no aplicativo e no SAX desktop. Com "Exigir senhas fortes" ligado em Parâmetros do sistema, use 8 ou mais caracteres, com número e caractere especial.</p>
            <input type="password" id="swal_senha" class="swal2-input" placeholder="Senha nova" autocomplete="new-password">
            <input type="password" id="swal_confirma" class="swal2-input" placeholder="Repita a senha nova" autocomplete="new-password">
            <div class="form-check text-left mt-3">
                <input type="checkbox" class="form-check-input" id="swal_trocar" checked>
                <label class="form-check-label" for="swal_trocar">Trocar a senha no próximo acesso</label>
                <p class="small text-muted mb-0">Ao entrar no Maestria ERP, o colaborador informa a senha recebida e cria a própria senha antes de usar o sistema.</p>
            </div>`,
        showCancelButton: true, confirmButtonText: "Gravar senha", cancelButtonText: "Cancelar", focusConfirm: false,
        preConfirm: () => {
            const s = $("#swal_senha").val(); const d = $("#swal_confirma").val();
            if (!s) return Swal.showValidationMessage("Informe a senha nova.");
            if (s !== d) return Swal.showValidationMessage("A confirmação não confere com a senha nova.");
            return { senha: s, trocar_proximo_acesso: $("#swal_trocar").is(":checked") };
        },
    });
    if (!r.isConfirmed) return;
    const ok = await gravar("POST", `/colaborador/${encodeURIComponent(c.codigo)}/senha`, r.value, "Não foi possível alterar a senha");
    if (ok) toastr["success"](ok.message, "Senha alterada");
}

async function bloquear(c, aoAlterar) {
    const d = await consultar(`/colaborador/${encodeURIComponent(c.codigo)}`).catch(() => null);
    const bloqueado = String((d && d.bloqueado) || c.bloqueado || "N").toUpperCase() === "S";
    const r = await Swal.fire({
        icon: "question", title: bloqueado ? "Desbloquear o colaborador?" : "Bloquear o colaborador?",
        html: `${nome(c)}<br><small class="text-muted">${bloqueado ? "Ele volta a entrar no sistema (se tiver acesso)." : "Ele deixa de entrar no Maestria ERP e no aplicativo, e a sessão aberta é encerrada. O cadastro continua ativo."}</small>`,
        showCancelButton: true, confirmButtonText: bloqueado ? "Desbloquear" : "Bloquear", cancelButtonText: "Cancelar",
    });
    if (!r.isConfirmed) return;
    const ok = await gravar("POST", `/colaborador/${encodeURIComponent(c.codigo)}/bloquear`, { bloqueado: bloqueado ? "N" : "S" }, "Não foi possível alterar o bloqueio");
    if (ok) { toastr["success"](ok.message); if (aoAlterar) aoAlterar(c.codigo); }
}

async function desbloquearSenha(c, aoAlterar) {
    const r = await Swal.fire({ icon: "question", title: "Desbloquear senha incorreta?", html: `${nome(c)}<br><small class="text-muted">Zera as tentativas de senha errada; o colaborador pode tentar entrar de novo na hora.</small>`, showCancelButton: true, confirmButtonText: "Desbloquear", cancelButtonText: "Cancelar" });
    if (!r.isConfirmed) return;
    const ok = await gravar("POST", `/colaborador/${encodeURIComponent(c.codigo)}/desbloquear_senha`, {}, "Não foi possível desbloquear");
    if (ok) { toastr["success"](ok.message); if (aoAlterar) aoAlterar(c.codigo); }
}

// ---------- Usuário MaestriaTech (login pelo e-mail e senha da MaestriaTech) ----------

/*
 * Vínculo do colaborador com o usuário da MaestriaTech (GET/PUT /colaborador/:id/xkey_usuario): com ele, o colaborador entra no
 * Maestria ERP e no aplicativo pelo e-mail e senha da MaestriaTech. A lista vem da MaestriaTech (usuários ligados ao CNPJ da empresa); o
 * usuário já vinculado a outro colaborador aparece desabilitado. Só supervisor ou acesso restrito altera (a API recusa: 403).
 */
async function usuarioXkey(c, aoAlterar) {
    const r = await api_requisicao("GET", `/colaborador/${encodeURIComponent(c.codigo)}/xkey_usuario`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível consultar os usuários da MaestriaTech"); return; }
    const d = r.dados || {};
    if (!d.disponivel) { Swal.fire({ icon: "info", title: "Usuário MaestriaTech", text: d.message || "O vínculo com a MaestriaTech ainda não está disponível nesta base." }); return; }
    const atual = d.vinculo ? Number(d.vinculo.id) : 0;
    const rotulo = (u) => `${u.nome || "(sem nome)"}${u.email ? ` <${u.email}>` : ""}`;
    const opcoes = (d.usuarios || []).map((u) => {
        const outro = u.colaborador && Number(u.colaborador.codigo) !== Number(c.codigo);
        return `<option value="${escapar(u.id)}"${Number(u.id) === atual ? " selected" : ""}${outro ? " disabled" : ""}>${escapar(rotulo(u))}${outro ? ` (já é do colaborador ${escapar(u.colaborador.apelido)})` : ""}</option>`;
    }).join("");
    const foraDaLista = d.vinculo && d.vinculo.fora_do_cnpj ? `<option value="${atual}" selected>Usuário id ${atual} (não está mais ligado a esta empresa na MaestriaTech)</option>` : "";
    const res = await Swal.fire({
        title: "Usuário MaestriaTech",
        html: `<div class="text-left">${nome(c)}
            <p class="small text-muted mt-2 mb-2">Com o vínculo, o colaborador entra no Maestria ERP e no aplicativo com o e-mail e a senha da conta MaestriaTech dele. A lista mostra os usuários da MaestriaTech ligados a esta empresa; para incluir alguém, cadastre-o na MaestriaTech.</p>
            <select id="ac_xkey" class="form-control"><option value="0">Sem vínculo</option>${foraDaLista}${opcoes}</select>
            ${(d.usuarios || []).length ? "" : '<p class="small text-warning mt-2 mb-0">Nenhum usuário da MaestriaTech está ligado a esta empresa.</p>'}</div>`,
        showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar", focusConfirm: false,
        // Busca por nome ou e-mail (select2 dentro da janela, senão a busca dela não recebe o foco)
        didOpen: (popup) => {
            if ($.fn.select2) $("#ac_xkey").select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", dropdownParent: $(popup) });
        },
        preConfirm: () => Number(document.getElementById("ac_xkey").value) || 0,
    });
    if (!res.isConfirmed || res.value === atual) return;
    const ok = await gravar("PUT", `/colaborador/${encodeURIComponent(c.codigo)}/xkey_usuario`, { xkey_usuario_id: res.value || null }, "Não foi possível gravar o vínculo");
    if (ok) { toastr["success"](ok.message); if (aoAlterar) aoAlterar(c.codigo); }
}

/*
 * Acesso do contador (GET/PUT /colaborador/:id/acesso_contador): marca o colaborador como contador, alguém de fora da
 * empresa que entra só pela conta MaestriaTech e usa só as telas fiscais e contábeis, até a data informada. A API confere as
 * condições (usuário MaestriaTech vinculado, não supervisor) e responde 422 com a lista do que falta.
 */
async function acessoContador(c, aoAlterar) {
    const url = `/colaborador/${encodeURIComponent(c.codigo)}/acesso_contador`;
    const r = await api_requisicao("GET", url);
    if (!r.ok) { avisarErroApi(r, "Não foi possível consultar o acesso do contador"); return; }
    const d = r.dados || {};
    if (!d.disponivel) { Swal.fire({ icon: "info", title: "Acesso do contador", text: d.message || "O acesso do contador ainda não está disponível nesta base." }); return; }
    if (!d.contador && d.supervisor) {
        Swal.fire({ icon: "info", title: "Acesso do contador", text: "Este colaborador é supervisor e o contador não pode ser. Desmarque \"Supervisor\" no cadastro antes de continuar." });
        return;
    }
    if (!d.contador && !d.xkey_vinculado) {
        const v = await Swal.fire({
            icon: "info", title: "Vincule o usuário MaestriaTech antes",
            html: `${nome(c)}<p class="mt-2 mb-0">O contador entra no Maestria ERP com o e-mail e a senha da conta MaestriaTech dele. Vincule essa conta ao colaborador e depois volte em "Acesso do contador".</p>`,
            showCancelButton: true, confirmButtonText: "Vincular usuário MaestriaTech", cancelButtonText: "Cancelar",
        });
        if (v.isConfirmed) usuarioXkey(c, aoAlterar);
        return;
    }
    const res = await Swal.fire({
        title: "Acesso do contador",
        html: `<div class="text-left">${nome(c)}
            <div class="custom-control custom-switch mt-3">
                <input type="checkbox" class="custom-control-input" id="ac_contador"${d.contador ? " checked" : ""}>
                <label class="custom-control-label" for="ac_contador">Este colaborador é o contador da empresa</label>
            </div>
            <div class="form-group mt-3 mb-2" id="ac_contador_prazo">
                <label for="ac_valido_ate">Acesso até</label>
                <input type="date" id="ac_valido_ate" class="form-control" value="${escapar(d.valido_ate || "")}">
                <small class="ajuda">Último dia em que ele entra. Em branco, o acesso não vence. Os supervisores são avisados 15 dias antes.</small>
                ${d.vencido ? '<p class="small text-danger mb-0 mt-1">O prazo venceu: informe uma nova data para liberar a entrada.</p>' : ""}
            </div>
            <ul class="small text-muted pl-3 mb-0">
                <li>Entra só com a conta MaestriaTech: a senha do Maestria ERP é desativada, inclusive no SAX desktop.</li>
                <li>Usa só as telas fiscais e contábeis que as permissões dele liberarem.</li>
                <li>Vê só as empresas marcadas em Liberação de filial.</li>
            </ul></div>`,
        showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar", focusConfirm: false,
        didOpen: () => {
            const mostrar = () => $("#ac_contador_prazo").toggle($("#ac_contador").is(":checked"));
            $("#ac_contador").on("change", mostrar);
            mostrar();
        },
        preConfirm: () => {
            const data = document.getElementById("ac_valido_ate");
            const contador = $("#ac_contador").is(":checked");
            if (contador && data.validity.badInput) { Swal.showValidationMessage("Informe uma data válida em Acesso até."); return false; }
            return { contador: contador ? "S" : "N", valido_ate: contador ? data.value || null : null };
        },
    });
    if (!res.isConfirmed) return;
    if ((res.value.contador === "S") === !!d.contador && (res.value.valido_ate || null) === (d.valido_ate || null)) return;
    const ok = await gravar("PUT", url, res.value, "Não foi possível gravar o acesso do contador");
    if (!ok) return;
    if (aoAlterar) aoAlterar(c.codigo);
    if (!ok.contador || d.contador) { toastr["success"](ok.message); return; }
    const proximo = await Swal.fire({
        icon: "success", title: "Acesso do contador gravado",
        html: 'Agora libere as <b>permissões</b> dele, em "Aplicar permissões de um grupo": <b>Contador (consulta)</b> ou <b>Contador (fiscal)</b>, que também altera regras de tributação e gera o SPED.<br>Confira também as empresas em <b>Liberação de filial</b>.',
        showCancelButton: true, confirmButtonText: "Abrir permissões", cancelButtonText: "Depois",
    });
    if (proximo.isConfirmed) location.href = `${base()}/general/collaborators/permissions/${encodeURIComponent(c.codigo)}`;
}

// ---------- Listas com marcar e padrão ----------

const AJUDA = {
    filiais: "Empresas cujos movimentos (vendas, compras, notas, financeiro, estoque) o colaborador pode ver. Sem nenhuma marcada, ele não vê movimento de nenhuma empresa. A ordem define a prioridade (a primeira é a empresa padrão do desktop). Supervisores veem todas.",
    setores: "Setores de estoque que o colaborador pode usar nos orçamentos e pedidos. O padrão já vem preenchido.",
    contas: "Contas movimento (caixa e bancos) que o colaborador pode usar. A padrão já vem preenchida nos lançamentos.",
    tabelas: "Tabelas de preço que o colaborador pode usar nas vendas. A padrão já vem preenchida.",
    aprovacao: "Vendedores cujos pedidos aguardando aprovação este colaborador recebe para aprovar.",
    impressao: "Modelos de impressão de vendas, orçamentos e pedidos que o colaborador pode usar no SAX desktop. Sem nenhum marcado, ele não imprime por esses modelos. Supervisores usam todos. No Maestria ERP, a impressão usa os Modelos de documentos, que têm liberação própria.",
};

async function lista(c, tipo) {
    const url = `/colaborador/${encodeURIComponent(c.codigo)}/${tipo}`;
    let d;
    try { d = await consultar(url); } catch (r) { return avisarErroApi(r, "Não foi possível abrir"); }
    const $m = janela(d.titulo, nome(c), "modal-lg");
    const ordenavel = tipo === "filiais";
    // Filiais: marcadas primeiro, na ordem de prioridade
    const itens = ordenavel ? [...d.itens.filter((i) => i.marcado).sort((a, b) => a.ordem - b.ordem), ...d.itens.filter((i) => !i.marcado)] : d.itens;
    const linha = (i) => `
        <li class="list-group-item d-flex align-items-center flex-wrap" data-valor="${i.valor}" style="gap:.5rem">
            <div class="custom-control custom-checkbox flex-grow-1">
                <input type="checkbox" class="custom-control-input ac-marca" id="ac_m_${i.valor}" ${i.marcado ? "checked" : ""}>
                <label class="custom-control-label" for="ac_m_${i.valor}">${escapar(i.texto)}${i.inativo ? ' <span class="badge badge-secondary">inativo</span>' : ""}</label>
            </div>
            ${d.padrao ? `<div class="custom-control custom-radio"><input type="radio" name="ac_padrao" class="custom-control-input ac-padrao" id="ac_p_${i.valor}" ${i.padrao ? "checked" : ""}><label class="custom-control-label small" for="ac_p_${i.valor}">Padrão</label></div>` : ""}
            ${ordenavel ? `<div class="btn-group btn-group-sm"><button type="button" class="btn btn-light border ac-subir" title="Subir"><i class="fas fa-arrow-up"></i></button><button type="button" class="btn btn-light border ac-descer" title="Descer"><i class="fas fa-arrow-down"></i></button></div>` : ""}
        </li>`;
    const ORFAOS = { filiais: "empresa(s)", impressao: "configuração(ões) de impressão" };
    const orfaos = d.orfaos && d.orfaos.length ? `<div class="alert alert-warning small mb-2">Este colaborador também está liberado para ${ORFAOS[tipo] || "item(ns)"} que não existem mais no cadastro (código ${d.orfaos.join(", ")}). Não aparecem na lista e são mantidos.</div>` : "";
    const busca = itens.length > 12 ? '<input type="search" class="form-control mb-2 ac-busca" placeholder="Filtrar a lista" autocomplete="off">' : "";
    const todos = itens.length > 1 ? '<div class="mb-2"><button type="button" class="btn btn-sm btn-light border ac-todos"><i class="far fa-check-square mr-1"></i>Marcar todos</button> <button type="button" class="btn btn-sm btn-light border ac-nenhum"><i class="far fa-square mr-1"></i>Desmarcar todos</button></div>' : "";
    $m.find(".modal-body").html(`<p class="ajuda mb-2">${AJUDA[tipo] || ""}</p>${orfaos}${busca}${todos}<ul class="list-group ac-lista">${itens.map(linha).join("")}</ul>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary ac-gravar"><i class="fas fa-save mr-1"></i>Gravar</button>');
    $m.on("input", ".ac-busca", function () {
        const t = this.value.trim().toLowerCase();
        $m.find(".ac-lista li").each(function () { $(this).toggleClass("d-none", !!t && !$(this).text().toLowerCase().includes(t)); });
    });
    // Marcar/Desmarcar todos valem para os itens visíveis (respeitam o filtro); desmarcar também tira o padrão.
    $m.on("click", ".ac-todos", () => $m.find(".ac-lista li:not(.d-none) .ac-marca").prop("checked", true));
    $m.on("click", ".ac-nenhum", () => $m.find(".ac-lista li:not(.d-none)").find(".ac-marca, .ac-padrao").prop("checked", false));
    $m.on("change", ".ac-padrao", function () { $(this).closest("li").find(".ac-marca").prop("checked", true); });
    $m.on("change", ".ac-marca", function () { if (!this.checked) $(this).closest("li").find(".ac-padrao").prop("checked", false); });
    $m.on("click", ".ac-subir", function () { const $li = $(this).closest("li"); $li.prev().before($li); });
    $m.on("click", ".ac-descer", function () { const $li = $(this).closest("li"); $li.next().after($li); });
    $m.on("click", ".ac-gravar", async function () {
        const escolhidos = $m.find(".ac-lista li").toArray().filter((li) => $(li).find(".ac-marca").is(":checked"))
            .map((li) => ({ valor: Number($(li).data("valor")), padrao: $(li).find(".ac-padrao").is(":checked") }));
        if (tipo === "filiais" && !escolhidos.length) {
            const conf = await Swal.fire({ icon: "warning", title: "Nenhuma empresa marcada", text: "Sem empresa liberada o colaborador não vê movimento de nenhuma empresa. Gravar assim mesmo?", showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar" });
            if (!conf.isConfirmed) return;
        }
        $(this).prop("disabled", true);
        const ok = await gravar("PUT", url, { itens: escolhidos }, "Não foi possível gravar");
        $(this).prop("disabled", false);
        if (ok) { toastr["success"](ok.message); $m.modal("hide"); }
    });
}

async function transacoes(c) {
    const $m = janela("Transações liberadas", nome(c), "modal-lg");
    let empresa = null;
    async function carregar() {
        let d;
        try { d = await consultar(`/colaborador/${encodeURIComponent(c.codigo)}/transacoes${empresa ? `?empresa=${empresa}` : ""}`); } catch (r) { return falhou($m, r); }
        empresa = d.empresa;
        $m.find(".modal-body").html(`
            <p class="ajuda mb-2">Transações (tipos de operação das notas e pedidos) que o colaborador pode usar em cada empresa.</p>
            <div class="form-group"><label for="ac_empresa">Empresa</label><select id="ac_empresa" class="form-control">${d.empresas.map((e) => `<option value="${e.valor}" ${Number(e.valor) === Number(empresa) ? "selected" : ""}>${escapar(e.texto)}</option>`).join("")}</select></div>
            <div class="mb-2"><button type="button" class="btn btn-sm btn-light border ac-todas">Marcar todas</button> <button type="button" class="btn btn-sm btn-light border ac-nenhuma">Desmarcar todas</button></div>
            <ul class="list-group">${d.itens.map((i) => `<li class="list-group-item"><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input ac-marca" id="ac_t_${i.valor}" value="${i.valor}" ${i.marcado ? "checked" : ""}><label class="custom-control-label" for="ac_t_${i.valor}">${escapar(i.texto)}</label></div></li>`).join("") || '<li class="list-group-item text-muted">Nenhuma transação nesta empresa.</li>'}</ul>`);
    }
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary ac-gravar"><i class="fas fa-save mr-1"></i>Gravar</button>');
    $m.on("change", "#ac_empresa", function () { empresa = this.value; carregar(); });
    $m.on("click", ".ac-todas", () => $m.find(".ac-marca").prop("checked", true));
    $m.on("click", ".ac-nenhuma", () => $m.find(".ac-marca").prop("checked", false));
    $m.on("click", ".ac-gravar", async () => {
        const itens = $m.find(".ac-marca:checked").toArray().map((e) => Number(e.value));
        const ok = await gravar("PUT", `/colaborador/${encodeURIComponent(c.codigo)}/transacoes`, { empresa: Number(empresa), itens }, "Não foi possível gravar as transações");
        if (ok) toastr["success"](ok.message);
    });
    carregar();
}

// ---------- Fornecedores do colaborador ----------

async function fornecedores(c) {
    let d;
    try { d = await consultar(`/colaborador/${encodeURIComponent(c.codigo)}/fornecedores`); } catch (r) { return avisarErroApi(r, "Não foi possível abrir"); }
    const $m = janela(d.titulo, nome(c), "modal-lg");
    let lista = d.data.map((f) => ({ codigo: Number(f.codigo), nome: f.nome, detalhe: [f.cnpj, [f.cidade, f.estado].filter(Boolean).join(" - ")].filter(Boolean).join(" · ") }));
    const explicacao = d.modo === "L"
        ? "O parâmetro do sistema \"Lista de fornecedores do colaborador\" está em <b>Liberar</b>: o colaborador só vê os fornecedores desta lista (supervisores veem todos)."
        : "O parâmetro do sistema \"Lista de fornecedores do colaborador\" está em <b>Bloquear</b>: o colaborador não vê os fornecedores desta lista (supervisores veem todos).";
    const desenhar = () => $m.find(".ac-forn").html(lista.length
        ? lista.map((f) => `<li class="list-group-item d-flex align-items-center" data-codigo="${f.codigo}"><div class="flex-grow-1"><div class="grid-titulo">${escapar(f.nome)}</div><div class="grid-subtitulo">Cód. ${f.codigo}${f.detalhe ? ` · ${escapar(f.detalhe)}` : ""}</div></div><button type="button" class="btn btn-sm btn-link text-danger ac-tirar" title="Tirar da lista"><i class="fas fa-times"></i></button></li>`).join("")
        : '<li class="list-group-item text-muted">Lista vazia.</li>');
    $m.find(".modal-body").html(`<p class="ajuda mb-2">${explicacao}</p><button type="button" class="btn btn-sm btn-outline-primary mb-2 ac-incluir"><i class="fas fa-plus mr-1"></i>Incluir fornecedor</button><ul class="list-group ac-forn"></ul>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary ac-gravar"><i class="fas fa-save mr-1"></i>Gravar</button>');
    desenhar();
    $m.on("click", ".ac-tirar", function () { const cod = Number($(this).closest("li").data("codigo")); lista = lista.filter((f) => f.codigo !== cod); desenhar(); });
    // Busca de fornecedor única do projeto (helpers/buscas/fornecedor.js)
    $m.on("click", ".ac-incluir", () => buscarFornecedor({
        titulo: "Incluir fornecedor na lista",
        aoSelecionar: (f) => {
            if (!lista.some((x) => x.codigo === Number(f.codigo))) lista.push({ codigo: Number(f.codigo), nome: nomeFornecedor(f), detalhe: [f.cnpj, [f.cidade, f.estado].filter(Boolean).join(" - ")].filter(Boolean).join(" · ") });
            desenhar();
            setTimeout(() => $("body").addClass("modal-open"), 400);
        },
    }));
    $m.on("click", ".ac-gravar", async () => {
        const ok = await gravar("PUT", `/colaborador/${encodeURIComponent(c.codigo)}/fornecedores`, { fornecedores: lista.map((f) => f.codigo) }, "Não foi possível gravar a lista");
        if (ok) { toastr["success"](ok.message); $m.modal("hide"); }
    });
}

async function copiarFornecedor(c) {
    const r = await Swal.fire({ icon: "question", title: "Copiar para o cadastro de fornecedores?", html: `${nome(c)}<br><small class="text-muted">Cria um fornecedor com o nome, documento, endereço e contato do colaborador (por exemplo, para pagar comissões ou reembolsos).</small>`, showCancelButton: true, confirmButtonText: "Criar fornecedor", cancelButtonText: "Cancelar" });
    if (!r.isConfirmed) return;
    const res = await api_requisicao("POST", `/colaborador/${encodeURIComponent(c.codigo)}/copiar_fornecedor`, {});
    if (!res.ok) {
        if (res.status === 409 && res.dados && res.dados.fornecedor) {
            const v = await Swal.fire({ icon: "info", title: "Fornecedor já cadastrado", html: res.mensagem, showCancelButton: true, confirmButtonText: "Abrir o fornecedor", cancelButtonText: "Fechar" });
            if (v.isConfirmed) location.href = `${base()}/general/providers/view/${res.dados.fornecedor}`;
            return;
        }
        return avisarErroApi(res, "Não foi possível copiar");
    }
    const v = await Swal.fire({ icon: "success", title: "Fornecedor cadastrado", text: res.dados.message, showCancelButton: true, confirmButtonText: "Abrir o fornecedor", cancelButtonText: "Fechar" });
    if (v.isConfirmed) location.href = `${base()}/general/providers/view/${res.dados.fornecedor}`;
}

// ---------- Consultas e atalhos ----------

const DOCUMENTOS = { FATURAMENTO: "Nota fiscal", FRETE: "Frete", CONHECIMENTO_FRETE: "Conhecimento de frete", BRINDE: "Brinde", LANCAMENTO_DIRETO: "Lançamento direto", DESCONTO: "Desconto", SALDO_ANTERIOR: "Saldo anterior" };
function contaCorrente(c) {
    let saldo = null;
    listaPaginada({
        titulo: "Conta corrente do vendedor", subtitulo: nome(c), url: `/colaborador/${encodeURIComponent(c.codigo)}/conta_corrente`,
        vazio: "Nenhum lançamento na conta corrente (nas empresas liberadas para você).",
        cabecalho: [["Data"], ["Documento"], ["Descrição"], ["Valor", 1]],
        resumo: (d) => { saldo = d; return `Saldo atual: <b class="${d.saldo < 0 ? "text-danger" : ""}">${moeda(d.saldo)}</b>${d.limite ? ` · limite negativo ${moeda(d.limite)}` : ""} · ${d.total.toLocaleString("pt-BR")} lançamento(s)`; },
        desenhar: (l) => `<tr><td class="text-nowrap">${dataBr(l.data)}</td><td>${escapar(DOCUMENTOS[l.documento] || l.documento || "")}${l.nota ? ` <span class="grid-subtitulo">nº ${escapar(l.nota)}</span>` : ""}</td><td>${escapar(l.descricao || "")}</td><td class="text-right grid-numero ${l.movimento === "DEBITO" ? "text-danger" : ""}">${l.movimento === "DEBITO" ? "-" : ""}${moeda(l.valor)}</td></tr>`,
    });
    return saldo;
}

// ---------- Históricos (observações sobre o colaborador, como o "Históricos" do desktop) ----------

function historicos(c) {
    const url = `/colaborador/${encodeURIComponent(c.codigo)}/historicos`;
    // Sem a permissão os botões continuam visíveis e o clique mostra o aviso (data-sem-permissao)
    const avisoIncluir = avisoPermissao("historico-incluir");
    const avisoExcluir = avisoPermissao("historico-excluir");
    const $m = janela("Históricos", nome(c), "modal-lg");
    // Formulário dentro da janela: o modal do Bootstrap prende o foco e não deixa digitar numa caixa do SweetAlert
    const formulario = `
        <form class="ac-hist-form mb-3" novalidate>
            <label for="ac_hist_texto" class="mb-1">Novo histórico</label>
            <textarea id="ac_hist_texto" class="form-control" rows="3" maxlength="4000" placeholder="Observação sobre o colaborador"></textarea>
            <div class="d-flex justify-content-end mt-2">
                <button type="submit" class="btn btn-primary" ${avisoIncluir ? `data-sem-permissao="${escapar(avisoIncluir)}"` : ""}><i class="fas fa-plus mr-1"></i> Gravar histórico</button>
            </div>
        </form>`;
    const desenhar = (h) => `
        <div class="card mb-2" data-id="${escapar(h.id)}">
            <div class="card-body py-2">
                <div class="d-flex justify-content-between align-items-start" style="gap:.5rem">
                    <div class="grid-subtitulo"><i class="far fa-clock mr-1"></i>${dataBr(h.data)}${h.hora ? ` às ${escapar(h.hora)}` : ""}${h.usuario ? ` · ${escapar(h.usuario)}` : ""}</div>
                    <button type="button" class="btn btn-sm btn-light border ${avisoExcluir ? "" : "ac-hist-excluir"}" title="Excluir histórico" aria-label="Excluir histórico"
                        ${avisoExcluir ? `data-sem-permissao="${escapar(avisoExcluir)}"` : ""}><i class="fas fa-trash-alt"></i></button>
                </div>
                <div class="mt-1" style="white-space:pre-wrap;overflow-wrap:anywhere">${escapar(h.mensagem || "")}</div>
            </div>
        </div>`;
    const { recarregar } = listaPaginada({
        $m, url, desenhar, filtros: formulario, vazio: "Nenhum histórico registrado para este colaborador.",
        resumo: (d) => `${d.total.toLocaleString("pt-BR")} histórico(s), do mais recente para o mais antigo`,
    });
    $m.on("shown.bs.modal", () => $m.find("#ac_hist_texto").trigger("focus"));

    $m.on("submit", ".ac-hist-form", async (e) => {
        e.preventDefault();
        if (avisoIncluir) return;
        const $texto = $m.find("#ac_hist_texto");
        const mensagem = String($texto.val() || "").trim();
        if (!mensagem) { toastr["warning"]("Escreva o histórico."); $texto.trigger("focus"); return; }
        const ok = await gravar("POST", url, { mensagem }, "Não foi possível incluir o histórico");
        if (ok) { toastr["success"](ok.message); $texto.val(""); recarregar(); }
    });
    $m.on("click", ".ac-hist-excluir", async function () {
        const id = $(this).closest("[data-id]").data("id");
        const r = await Swal.fire({ icon: "question", title: "Excluir o histórico?", text: "A exclusão é definitiva.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar" });
        if (!r.isConfirmed) return;
        const ok = await gravar("DELETE", `${url}/${encodeURIComponent(id)}`, null, "Não foi possível excluir o histórico");
        if (ok) { toastr["success"](ok.message); recarregar(); }
    });
}

function atalho(c, destino) {
    const rotulo = `${c.codigo} - ${c.nome || c.apelido || ""}`;
    if (destino === "pedidos") {
        abrirTelaFiltrada({ chave: "vendas_pedidos", rota: "general/sales", condicao: condicaoEm("vendedor", c.codigo, rotulo),
            filtros: { texto: "", situacao: "todas", status: "", origem: "", filial: "", data_tipo: "cadastro", data_inicio: "", data_fim: "" } });
    } else {
        abrirTelaFiltrada({ chave: "faturamentos", rota: "financial/billings", condicao: condicaoEm("vendedor", c.codigo, rotulo) });
    }
}

/** Liga o clique nos itens do menu (uma vez por página). `aoAlterar(codigo)` atualiza a prévia/grid. */
export function ligarAcoesColaborador({ aoAlterar } = {}) {
    $(document).on("click", "[data-acao-colaborador]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-colaborador");
        const c = colaboradores.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        switch (acao) {
            case "acessar-como": acessarComo(c); break;
            case "senha": alterarSenha(c); break;
            case "permissoes": location.href = `${base()}/general/collaborators/permissions/${encodeURIComponent(c.codigo)}`; break;
            case "filiais": case "setores": case "contas": case "tabelas": case "aprovacao": case "impressao": lista(c, acao); break;
            case "bloquear": bloquear(c, aoAlterar); break;
            case "desbloquear-senha": desbloquearSenha(c, aoAlterar); break;
            case "usuario-xkey": usuarioXkey(c, aoAlterar); break;
            case "acesso-contador": acessoContador(c, aoAlterar); break;
            case "configurar-ia": configurarIa(c.codigo); break;
            case "transacoes": transacoes(c); break;
            case "fornecedores": fornecedores(c); break;
            case "copiar": copiarFornecedor(c); break;
            case "mercos": abrirVinculoColaboradorMercos(c.codigo, c.apelido || c.nome || ""); break;
            case "conta-corrente": contaCorrente(c); break;
            case "historicos": historicos(c); break;
            case "pedidos": case "notas": atalho(c, acao); break;
            default: break;
        }
    });
}

export { tabela };
