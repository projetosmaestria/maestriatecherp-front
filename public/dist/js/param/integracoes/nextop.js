import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Parâmetros e Configurações > Integrações > Nextop — página única no padrão de formulário.
 * Empresas: as liberadas ao usuário com a Nextop ativada na Loja de integrações ou ligada no desktop (GET /integracoes/ativas).
 * Grava em PUT /empresa/:id/integracao_nextop. Mostra também os caixas do Maestria ERP PDV (número na Nextop de cada estação) e a
 * espécie da Nextop de cada tipo de recebimento. Antes ficava só no SAX desktop (uFrmParametroNextop.pas).
 */

let empresa = null;
let alterado = false;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const dataHora = (v) => (v ? new Date(String(v).replace(" ", "T")).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "");

function estado(c) {
    let selo;
    if (!c.configurado) selo = '<span class="badge badge-secondary">Não configurada</span>';
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligada</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada</span>';
    $("#nextop_estado").html(selo);
}

function atualizarPedido() {
    const ligado = $("#nextop_integrar_pedido").is(":checked");
    $("#nextop_caixa_pedido").prop("disabled", !ligado || $("#btn_nextop_salvar").is("[data-sem-permissao]"));
    $("label[for=nextop_caixa_pedido]").toggleClass("obrigatorio", ligado);
}

function desenharEstacoes(lista) {
    if (!lista.length) {
        $("#nextop_estacoes").html('<tr><td colspan="3" class="text-muted">Nenhum caixa do Maestria ERP PDV configurado nesta empresa.</td></tr>');
        return;
    }
    $("#nextop_estacoes").html(lista.map((e) => `<tr>
        <td><div class="grid-titulo">${escapar(e.descricao || e.nome)}</div><div class="grid-subtitulo">${escapar(e.nome)}${e.ativa ? "" : " · inativa"}</div></td>
        <td class="text-right grid-numero">${e.caixa ? e.caixa : '<span class="badge badge-warning">Sem caixa</span>'}</td>
        <td>${escapar(dataHora(e.ultimo_contato)) || '<span class="text-muted">—</span>'}</td>
    </tr>`).join(""));
}

function desenharEspecies(lista) {
    if (!lista.length) {
        $("#nextop_especies").html('<tr><td colspan="3" class="text-muted">Nenhum tipo de recebimento ativo.</td></tr>');
        return;
    }
    $("#nextop_especies").html(lista.map((t) => `<tr>
        <td><div class="grid-titulo">${escapar(t.nome)}</div><div class="grid-subtitulo">Código ${t.codigo}</div></td>
        <td>${t.especie === "99" ? `<span class="text-muted">${escapar(`${t.especie} - ${t.especie_nome}`)}</span>` : escapar(`${t.especie} - ${t.especie_nome}`)}</td>
        <td class="text-right"><a href="${base()}/financial/receipt_type/edit/${t.codigo}" class="btn btn-sm btn-outline-secondary">Alterar</a></td>
    </tr>`).join(""));
}

function preencher(c) {
    $("#nextop_ativo").prop("checked", c.ativo === "S");
    $("#nextop_servidor").val(c.servidor);
    $("#nextop_porta").val(c.porta);
    $("#nextop_integrar_pedido").prop("checked", c.integrar_pedido === "S");
    $("#nextop_caixa_pedido").val(c.caixa_pedido || "");
    desenharEstacoes(c.estacoes || []);
    desenharEspecies(c.tipos_recebimento || []);
    atualizarPedido();
    estado(c);
    alterado = false;
}

function dadosTela() {
    return {
        ativo: $("#nextop_ativo").is(":checked") ? "S" : "N",
        servidor: $("#nextop_servidor").val().trim(),
        porta: $("#nextop_porta").val().trim(),
        integrar_pedido: $("#nextop_integrar_pedido").is(":checked") ? "S" : "N",
        caixa_pedido: $("#nextop_caixa_pedido").val().trim() || "0",
    };
}

/** Mesmas regras da API, todas numa mensagem; foca o primeiro campo pendente. */
function validar(d) {
    const pendencias = [];
    if (!d.servidor) pendencias.push(["nextop_servidor", "Servidor: informe o IP ou o nome do computador da Nextop"]);
    else if (!/^[A-Za-z0-9.\-_]+$/.test(d.servidor)) pendencias.push(["nextop_servidor", "Servidor: só o IP ou o nome, sem http:// e sem a porta"]);
    const porta = Number(d.porta);
    if (!Number.isInteger(porta) || porta < 1 || porta > 65535) pendencias.push(["nextop_porta", "Porta: número de 1 a 65535 (a padrão é 8090)"]);
    const caixa = Number(d.caixa_pedido);
    if (d.integrar_pedido === "S" && (!Number.isInteger(caixa) || caixa < 1 || caixa > 999)) {
        pendencias.push(["nextop_caixa_pedido", "Caixa da Nextop dos pedidos: número de 1 a 999"]);
    }
    $("#form_nextop .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

async function salvar() {
    const d = dadosTela();
    if (!validar(d)) return;
    const $botao = $("#btn_nextop_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/empresa/${empresa}/integracao_nextop`, d);
    $botao.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a integração");
    preencher(r.dados.data);
    toastr.success("Integração com a Nextop salva.");
    // Ligar conta como ativada na loja: renova o menu Integrações
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

function semEmpresa(titulo, texto) {
    $("#form_nextop").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#nextop_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a Nextop ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "nextop");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) {
        return semEmpresa("A Nextop não está ativada", "Nenhuma empresa liberada para você tem a Nextop ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    }
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A Nextop não está ativada para esta empresa",
            `A empresa ${pedida} não tem a Nextop ativada ou não está liberada para você. Ative-a na Loja de integrações ou escolha outra empresa no menu.`);
    }
    empresa = escolhida.codigo;
    $("#empresa_nextop").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/nextop/${encodeURIComponent($(this).val())}`; });
    $("#link_loja, #btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    if (history.replaceState) history.replaceState(null, "", `${base()}/param/integracoes/nextop/${empresa}`);
    $("#form_nextop").removeClass("d-none");

    $("#form_nextop").on("input change", ".campo-nextop", () => { alterado = true; });
    $("#nextop_integrar_pedido").on("change", atualizarPedido);
    $("#nextop_porta, #nextop_caixa_pedido").on("input", function () { $(this).val($(this).val().replace(/\D/g, "")); });
    $("#btn_nextop_salvar").on("click", salvar);
    window.addEventListener("beforeunload", (e) => {
        if (alterado) { e.preventDefault(); e.returnValue = ""; }
    });

    const c = await api_requisicao("GET", `/empresa/${empresa}/integracao_nextop`);
    if (!c.ok) {
        $("#nextop_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
    iniciarHistorico({ tabela: "integracao_nextop", registroId: empresa });
}

$(iniciar);
