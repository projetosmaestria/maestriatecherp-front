import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { dataHora } from "../events/listagem.js";

/*
 * Parâmetros > Usuários logados (desktop: _Shared/uComputadoresLogados.pas): acessos do SAX desktop com o limite de cada
 * módulo (GET /usuarios_logados) e conexões do banco (GET /usuarios_logados/conexoes). Limpar os acessos e encerrar
 * conexões é só do supervisor: sem isso, o botão mostra o aviso e a API recusa.
 */

const SITUACOES = {
    ONLINE: '<span class="badge badge-success">On-line</span>',
    HOJE: '<span class="badge badge-info">Hoje</span>',
    ONTEM: '<span class="badge badge-light border">Ontem</span>',
    ANTES: '<span class="badge badge-light border">Mais antigo</span>',
};
let conexoes = [];

const tabela = (cabecalho, linhas, vazio) => (linhas.length
    ? `<div class="table-responsive"><table class="table grid-padrao mb-0"><thead><tr>${cabecalho.map((t) => `<th>${t}</th>`).join("")}</tr></thead><tbody>${linhas.join("")}</tbody></table></div>`
    : `<p class="text-muted px-3 mb-3">${vazio}</p>`);

function duracao(segundos) {
    if (segundos < 60) return `${segundos} s`;
    if (segundos < 3600) return `${Math.floor(segundos / 60)} min`;
    return `${Math.floor(segundos / 3600)} h ${Math.floor((segundos % 3600) / 60)} min`;
}

function desenharAcessos({ acessos, modulos, total, online }) {
    // Só os módulos em uso ou com limite liberado: os outros não dizem nada
    const usados = modulos.filter((m) => m.usuarios || m.limite);
    $("#modulos").toggleClass("d-none", !usados.length).html(usados.map((m) => {
        const cheio = m.limite && m.usuarios >= m.limite;
        return `<div class="kpi"><div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"><i class="fas fa-users"></i></span><span class="kpi-titulo">${escapar(m.nome)}</span></div>
            <div class="kpi-valor">${m.usuarios}${m.limite ? ` <small class="text-muted">de ${m.limite}</small>` : ""}</div>
            ${cheio ? '<div class="kpi-var kpi-desce">Limite atingido</div>' : ""}</div>`;
    }).join(""));
    $("#resumo_acessos").text(`· ${total} ${total === 1 ? "acesso" : "acessos"}, ${online} on-line`);
    $("#grid-acessos").html(tabela(["Usuário", "Módulo", "Situação", "Visto pela última vez", "IP"], acessos.map((a) => `
        <tr><td class="grid-titulo">${escapar(a.nome)}</td><td>${escapar(a.modulo_nome)}</td><td>${SITUACOES[a.situacao] || ""}</td>
        <td class="text-nowrap">${escapar(dataHora(a.visto))}</td><td class="text-nowrap">${escapar(a.ip || "")}</td></tr>`), "Nenhum acesso gravado."));
}

const marcadas = () => $("#grid-conexoes .marcar:checked").map((_, el) => Number(el.value)).get();

function atualizarBotaoEncerrar() {
    const $botao = $("#btnEncerrar");
    if ($botao.is("[data-sem-permissao]")) return; // sem ser supervisor, o clique mostra o aviso
    const total = marcadas().length;
    $botao.prop("disabled", !total).html(`<i class="fas fa-plug mr-1"></i> Encerrar marcadas${total ? ` (${total})` : ""}`);
}

function desenharConexoes() {
    const daWeb = conexoes.filter((c) => c.da_api).length;
    const visiveis = $("#ocultar_web").is(":checked") ? conexoes.filter((c) => !c.da_api) : conexoes;
    $("#resumo_conexoes").text(`· ${conexoes.length} abertas, ${daWeb} do Maestria ERP`);
    $("#grid-conexoes").html(tabela(["", "Computador", "Banco", "Usuário do banco", "Situação", "Tempo"], visiveis.map((c) => `
        <tr>
            <td>${c.da_api ? "" : `<input type="checkbox" class="marcar" value="${c.id}" aria-label="Marcar a conexão ${c.id}">`}</td>
            <td><div class="grid-titulo">${escapar(c.computador)}</div><div class="grid-subtitulo">Conexão ${c.id}${c.da_api ? " · Maestria ERP" : ""}</div></td>
            <td>${escapar(c.banco)}</td><td>${escapar(c.usuario)}</td>
            <td>${c.comando === "Sleep" ? "Parada" : `Executando${c.estado ? ` · ${escapar(c.estado)}` : ""}`}${c.info ? `<div class="grid-subtitulo text-break">${escapar(c.info)}</div>` : ""}</td>
            <td class="text-nowrap">${duracao(c.tempo)}</td>
        </tr>`), daWeb && conexoes.length === daWeb ? "Só o Maestria ERP está conectado agora." : "Nenhuma conexão aberta."));
    atualizarBotaoEncerrar();
}

async function carregarAcessos() {
    const r = await api_requisicao("GET", "/usuarios_logados");
    if (r.ok) desenharAcessos(r.dados);
    else avisarErroApi(r, "Não foi possível carregar os usuários logados");
}

async function carregarConexoes() {
    const r = await api_requisicao("GET", "/usuarios_logados/conexoes");
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível carregar as conexões");
        return;
    }
    conexoes = r.dados.conexoes;
    desenharConexoes();
}

const carregar = () => Promise.all([carregarAcessos(), carregarConexoes()]);

const confirmar = (titulo, html, acao) => Swal.fire({
    icon: "warning", title: titulo, html, showCancelButton: true, confirmButtonText: acao, cancelButtonText: "Cancelar", confirmButtonColor: "#b91c1c",
}).then((r) => r.isConfirmed);

async function limparAcessos() {
    const html = "Todos os acessos gravados e a última liberação de licença de cada empresa serão apagados. No próximo login, o SAX desktop registra o acesso e confere a licença de novo.<br><br>Quem está usando o sistema não é desconectado.";
    if (!(await confirmar("Limpar os acessos?", html, "Limpar"))) return;
    const r = await api_requisicao("DELETE", "/usuarios_logados");
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível limpar os acessos");
        return;
    }
    toastr["success"](r.dados.message, "Sucesso");
    carregarAcessos();
}

async function encerrarMarcadas() {
    const ids = marcadas();
    if (!ids.length) return;
    const computadores = [...new Set(conexoes.filter((c) => ids.includes(c.id)).map((c) => escapar(c.computador)))].join(", ");
    const html = `${ids.length} ${ids.length === 1 ? "conexão será encerrada" : "conexões serão encerradas"} em: <b>${computadores}</b>.<br><br>O que estiver sendo gravado por elas é desfeito, e o usuário pode ver um erro na tela.`;
    if (!(await confirmar("Encerrar as conexões?", html, "Encerrar"))) return;
    const r = await api_requisicao("DELETE", "/usuarios_logados/conexoes", { ids });
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível encerrar as conexões");
        return;
    }
    const { encerradas, ignoradas } = r.dados;
    toastr[encerradas ? "success" : "info"](`${encerradas} ${encerradas === 1 ? "conexão encerrada" : "conexões encerradas"}.${ignoradas ? ` ${ignoradas} já não estavam abertas.` : ""}`);
    carregarConexoes();
}

$(function () {
    carregar();
    $("#btnAtualizar").on("click", carregar);
    $("#ocultar_web").on("change", desenharConexoes);
    $("#grid-conexoes").on("change", ".marcar", atualizarBotaoEncerrar);
    $("#btnLimparAcessos:not([data-sem-permissao])").on("click", limparAcessos);
    $("#btnEncerrar:not([data-sem-permissao])").on("click", encerrarMarcadas);
});
