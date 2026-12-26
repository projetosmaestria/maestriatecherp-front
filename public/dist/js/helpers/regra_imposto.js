import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { janela, falhou, escapar, moeda, dataBr, tabela, base } from "./acoes_registro.js";

/*
 * Regras de imposto com segurança, para todas as telas de regra (API /regra_imposto):
 *   - simulação antes de salvar (obrigatória para o contador): recalcula as notas (ou os CT-e) recentes com a regra atual e com a nova;
 *   - data de início: hoje ou futura (a alteração fica programada e a API a aplica no dia);
 *   - "Alterações programadas": lista, aprovação, recusa e cancelamento.
 *
 * Formulário: const seguranca = await iniciarRegraImposto({ imposto, codigo, coletar, validar, salvar });
 *   `documento()` ('NF' ou 'CTE') só na tela em que o documento depende da regra; nas outras, a API diz
 *   seguranca.extras()       campos a mandar junto da regra ao salvar
 *   seguranca.podeSalvar()   false quando falta simular (já abre a simulação)
 *   seguranca.concluir(r)    true quando a alteração ficou para depois (avisa e volta à listagem)
 * Listagem: iniciarAlteracoes({ imposto, botao }) mostra a quantidade no botão e abre a lista (também com ?alteracoes=1).
 */

const plural = (n, um, varios) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
const COR_SITUACAO = { AGUARDANDO_APROVACAO: "warning", PROGRAMADA: "info", APLICADA: "success", RECUSADA: "danger", CANCELADA: "secondary", ERRO: "danger" };
const diferenca = (v) => (v ? `<span class="${v > 0 ? "text-danger" : "text-success"}">${v > 0 ? "+" : "−"} ${moeda(Math.abs(v))}</span>` : '<span class="text-muted">sem diferença</span>');

/* ------------------------------------------------------------------ simulação */

/** Textos da simulação conforme o documento que a regra recalcula. */
const TEXTOS = {
    NF: {
        nome: "Nota", descricao: "Recalcula as notas recentes com a regra atual e com a nova. Nada é gravado, e as notas emitidas não mudam.", recalculando: "Recalculando as notas",
        nenhuma: "Nenhuma nota encontrada com estes filtros. A regra pode ser salva, mas não há nota para comparar.", muda: ["nota muda", "notas mudam"], recalculada: ["recalculada", "recalculadas"],
        falhou: ["nota não pôde ser recalculada e ficou", "notas não puderam ser recalculadas e ficaram"], parcial: ["nota ficou", "notas ficaram"], soma: "Soma das notas recalculadas", mudam: "Notas que mudam",
    },
    CTE: {
        nome: "CT-e", descricao: "Recalcula os CT-e recentes com a regra atual e com a nova. Nada é gravado, e os CT-e emitidos não mudam.", recalculando: "Recalculando os CT-e",
        nenhuma: "Nenhum CT-e encontrado com estes filtros. A regra pode ser salva, mas não há CT-e para comparar.", muda: ["CT-e muda", "CT-e mudam"], recalculada: ["recalculado", "recalculados"],
        falhou: ["CT-e não pôde ser recalculado e ficou", "CT-e não puderam ser recalculados e ficaram"], parcial: ["CT-e ficou", "CT-e ficaram"], soma: "Soma dos CT-e recalculados", mudam: "CT-e que mudam",
    },
};
const textosDe = (documento) => TEXTOS[documento] || TEXTOS.NF;

function textoResultado(s) {
    const t = textosDe(s.documento);
    const periodo = s.periodo ? ` (de ${dataBr(s.periodo.inicio)} a ${dataBr(s.periodo.fim)})` : "";
    const aviso = s.aviso ? `<div class="mt-1">${escapar(s.aviso)}</div>` : "";
    if (!s.notas) return `<div class="alert alert-warning py-2">${t.nenhuma}${aviso}</div>`;
    const partes = [`<strong>${plural(s.mudaram, ...t.muda)}</strong> de ${plural(s.notas, ...t.recalculada)}${periodo}.`];
    if (!s.mudaram && (!s.aviso || s.documento === "CTE")) partes.push("Se você esperava diferença, confira as condições da regra ou escolha outro período ou transação.");
    if (s.so_dados) partes.push(`${plural(s.so_dados, "muda", "mudam")} só o CFOP, o CST ou outros dados, sem diferença de valor.`);
    if (s.nao_calculadas) partes.push(`${plural(s.nao_calculadas, ...t.falhou)} de fora.`);
    if (s.parciais) partes.push(`${plural(s.parciais, ...t.parcial)} de fora pelo limite de tempo.`);
    return `<div class="alert ${s.mudaram ? "alert-info" : "alert-secondary"} py-2">${partes.join(" ")}${aviso}</div>`;
}

function desenharResultado(s) {
    const t = textosDe(s.documento);
    // No celular não cabem quatro colunas: a diferença vai embaixo do nome do imposto
    const totais = tabela([["Imposto"], ["Regra atual", 1], ["Regra nova", 1], ["Diferença", 1, "d-none d-sm-table-cell"]], s.totais.map((i) => `<tr>
        <td class="text-wrap">${escapar(i.rotulo)}<div class="d-sm-none small text-nowrap">${diferenca(i.diferenca)}</div></td><td class="text-right grid-numero">${moeda(i.antes)}</td><td class="text-right grid-numero">${moeda(i.depois)}</td><td class="text-right grid-numero d-none d-sm-table-cell">${diferenca(i.diferenca)}</td></tr>`), "Nenhum imposto para comparar.");
    const notas = tabela([[t.nome], ["O que muda"]], s.lista.map((n) => `<tr>
        <td><div class="grid-titulo">${escapar(n.numero || n.codigo)}</div><div class="grid-subtitulo">${dataBr(n.data)} · empresa ${escapar(n.filial)} · transação ${escapar(n.transacao)}</div>
            <div class="grid-subtitulo">${escapar(n.nome)}</div><div class="grid-subtitulo">Total: ${moeda(n.total_depois)}</div></td>
        <td>${(n.sem_regra || []).map((x) => `<div class="text-danger">Fica sem regra de ${escapar(x)}</div>`).join("")}${n.cfops.map((c) => `<div>CFOP: ${escapar(c.antes || "nenhum")} → ${escapar(c.depois || "nenhum")}</div>`).join("")}
            ${n.so_dados ? `<span class="text-muted">${n.cfops.length ? "Sem" : "CST ou outros dados, sem"} diferença de valor</span>`
        : n.diferencas.map((d) => `<div>${escapar(d.rotulo)}: ${moeda(d.antes)} → ${moeda(d.depois)}</div>`).join("")}</td></tr>`), "");
    return `${textoResultado(s)}${s.notas ? `<h6>${t.soma}</h6>${totais}` : ""}${s.lista.length ? `<h6 class="mt-3">${t.mudam}</h6>${notas}` : ""}`;
}

function abrirSimulacao({ imposto, codigo, documento, coletar, aoSimular, salvar }) {
    const t = textosDe(documento);
    const $m = janela("Simular a regra", t.descricao);
    $m.find(".modal-body").html(`
        <div class="tela-filtros mb-3">
            <div class="form-group"><label for="sim_inicio">De</label><input type="date" id="sim_inicio" class="form-control"></div>
            <div class="form-group"><label for="sim_fim">Até</label><input type="date" id="sim_fim" class="form-control"></div>
            <div class="form-group"><label for="sim_transacao">Transação</label><input type="text" id="sim_transacao" class="form-control" inputmode="numeric" maxlength="9" placeholder="Código, vazio = todas"></div>
            <div class="form-group filtro-botoes"><button type="button" class="btn btn-outline-primary" id="btn_refazer_simulacao"><i class="fas fa-sync-alt mr-1"></i> Simular de novo</button></div>
        </div>
        <div id="resultado_simulacao" aria-live="polite"></div>`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Voltar à regra</button><button type="button" class="btn btn-primary" id="btn_salvar_simulada" disabled><i class="fas fa-save mr-1"></i> Salvar regra</button>');
    const regra = coletar();
    const rodar = async () => {
        const $botoes = $m.find("#btn_refazer_simulacao, #btn_salvar_simulada").prop("disabled", true);
        $m.find("#resultado_simulacao").html(`<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>${t.recalculando}. Pode levar alguns segundos…</div>`);
        const filtros = { inicio: $m.find("#sim_inicio").val(), fim: $m.find("#sim_fim").val(), transacao: $m.find("#sim_transacao").val().replace(/\D/g, "") };
        const r = await api_requisicao("POST", `/regra_imposto/${imposto}/simular`, { codigo: codigo || null, regra, filtros }, { silencioso: true });
        if (!document.body.contains($m[0])) return;
        $m.find("#btn_refazer_simulacao").prop("disabled", false);
        if (!r.ok) {
            $m.find("#resultado_simulacao").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível simular agora. Tente novamente.")}</div>`);
            return;
        }
        $m.find("#resultado_simulacao").html(desenharResultado(r.dados));
        aoSimular(r.dados.comprovante, regra);
        $botoes.prop("disabled", false);
    };
    $m.on("click", "#btn_refazer_simulacao", rodar);
    $m.on("click", "#btn_salvar_simulada", () => { $m.one("hidden.bs.modal", () => salvar()).modal("hide"); });
    rodar();
}

/* ------------------------------------------------------------------ alterações programadas */

function cartaoAlteracao(a) {
    const quando = a.situacao === "APLICADA" ? `Valendo desde ${dataBr(a.data_aplicacao)}` : `Início em ${dataBr(a.vigencia_inicio)}`;
    const quem = [`Por ${escapar(a.usuario)} em ${dataBr(a.data)}`];
    if (a.aprovador) quem.push(`${a.situacao === "RECUSADA" ? "recusada" : "aprovada"} por ${escapar(a.aprovador)} em ${dataBr(a.data_aprovacao)}`);
    const botoes = [
        a.pode.aprovar ? `<button type="button" class="btn btn-sm btn-primary" data-alteracao="aprovar" data-id="${a.id}"><i class="fas fa-check mr-1"></i> Aprovar</button>
            <button type="button" class="btn btn-sm btn-outline-danger" data-alteracao="recusar" data-id="${a.id}">Recusar</button>` : "",
        a.pode.cancelar && !a.pode.aprovar ? `<button type="button" class="btn btn-sm btn-outline-secondary" data-alteracao="cancelar" data-id="${a.id}">Cancelar alteração</button>` : "",
    ].join(" ");
    const mudancas = a.alteracoes.map((c) => `<tr><td class="text-nowrap">${escapar(c.rotulo)}</td><td>${a.nova ? "" : `<div class="text-muted">${escapar(c.de || "(vazio)")}</div>`}<div>${escapar(c.para || "(vazio)")}</div></td></tr>`).join("");
    return `<div class="border rounded p-3 mb-2">
        <div class="d-flex flex-wrap justify-content-between" style="gap:.5rem">
            <div><div class="grid-titulo">${a.regra_id ? `${escapar(a.regra_id)} - ` : ""}${escapar(a.descricao)}</div><div class="grid-subtitulo">${a.nova ? "Regra nova · " : ""}${quando}</div></div>
            <div><span class="badge badge-${COR_SITUACAO[a.situacao] || "secondary"}">${escapar(a.situacao_texto)}</span></div>
        </div>
        <div class="small text-muted mt-1">${quem.join("; ")}</div>
        ${a.motivo ? `<div class="small mt-1"><strong>Motivo:</strong> ${escapar(a.motivo)}</div>` : ""}
        ${mudancas ? `<details class="mt-2"${a.pode.aprovar ? " open" : ""}><summary class="small">${a.nova ? "Dados da regra" : "O que muda (antes e depois)"}</summary><div class="table-responsive"><table class="table table-sm mb-0 mt-1 small"><tbody>${mudancas}</tbody></table></div></details>` : ""}
        ${botoes.trim() ? `<div class="mt-2">${botoes}</div>` : ""}
    </div>`;
}

const PERGUNTAS = {
    aprovar: { icon: "question", title: "Aprovar a alteração", confirmButtonText: "Aprovar" },
    recusar: { icon: "warning", title: "Recusar a alteração", text: "Continua valendo a regra atual. Quem pediu recebe o motivo.", confirmButtonText: "Recusar", input: "textarea", inputPlaceholder: "Motivo da recusa", inputValidator: (v) => (v.trim() ? undefined : "Informe o motivo.") },
    cancelar: { icon: "warning", title: "Cancelar a alteração", text: "A alteração não será aplicada e continua valendo a regra atual.", confirmButtonText: "Cancelar alteração" },
};

/** Janela com as alterações pendentes e as últimas concluídas. `aoMudar` roda depois de aprovar, recusar ou cancelar. */
export function abrirAlteracoes({ imposto, regra = "", aoMudar = () => {} }) {
    const $m = janela("Alterações programadas", "Regras que ainda vão valer, as que esperam aprovação e as últimas concluídas.", "modal-lg");
    const alteracoes = new Map();
    const carregar = async () => {
        const r = await api_requisicao("GET", `/regra_imposto/${imposto}/alteracoes${regra ? `?regra=${encodeURIComponent(regra)}` : ""}`, null, { silencioso: true });
        if (!r.ok) return falhou($m, r);
        const d = r.dados;
        d.data.forEach((a) => alteracoes.set(String(a.id), a));
        $m.find(".modal-body").html(!d.disponivel ? '<div class="alert alert-warning mb-0">Este banco ainda não permite programar nem aprovar alterações. Peça ao suporte da MaestriaTech para atualizar o banco de dados.</div>'
            : d.data.map(cartaoAlteracao).join("") || '<p class="text-muted mb-0">Nenhuma alteração programada. Para programar, altere a regra e informe uma data de início futura.</p>');
    };
    $m.on("click", "[data-alteracao]", async function () {
        const acao = $(this).data("alteracao");
        const a = alteracoes.get(String($(this).data("id")));
        const pergunta = { ...PERGUNTAS[acao] };
        if (acao === "aprovar") pergunta.text = a.vigencia_inicio > hojeLocal() ? `A regra nova vai valer a partir de ${dataBr(a.vigencia_inicio)}.` : "A regra nova passa a valer agora, também no SAX desktop.";
        // O foco da janela do Bootstrap impediria digitar o motivo no aviso
        const ok = await Swal.fire({ target: $m[0], showCancelButton: true, cancelButtonText: "Voltar", confirmButtonColor: acao === "aprovar" ? "#1e1d3f" : "#d33", ...pergunta });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("POST", `/regra_imposto/alteracao/${a.id}/${acao}`, { motivo: acao === "recusar" ? ok.value : "" });
        if (r.ok) toastr["success"](r.dados.message, "Sucesso");
        else await avisarErroApi(r, `Não foi possível ${acao}`);
        await carregar();
        aoMudar();
    });
    carregar();
}

const hojeLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** Botão "Alterações programadas" da listagem, com a quantidade de pendentes. */
export async function iniciarAlteracoes({ imposto, botao, aoMudar = () => {} }) {
    const contar = async () => {
        const r = await api_requisicao("GET", `/regra_imposto/${imposto}/alteracoes?limit=1`, null, { silencioso: true });
        const n = r.ok ? r.dados.pendentes : 0;
        $(botao).find(".badge").text(n).toggleClass("d-none", !n);
    };
    const abrir = () => abrirAlteracoes({ imposto, aoMudar: () => { contar(); aoMudar(); } });
    $(botao).on("click", abrir);
    if (new URLSearchParams(location.search).get("alteracoes")) abrir();
    await contar();
}

/** Aviso, no alto da regra, da alteração que ainda vai valer. */
export async function avisarPendente({ imposto, regra, antesDe }) {
    const r = await api_requisicao("GET", `/regra_imposto/${imposto}/alteracoes?regra=${encodeURIComponent(regra)}&limit=1`, null, { silencioso: true });
    if (!r.ok || !r.dados.pendentes) return false;
    const a = r.dados.data[0];
    $(`<div class="alert alert-info py-2 d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
        <span>${a.situacao === "PROGRAMADA" ? `Esta regra tem uma alteração programada para ${dataBr(a.vigencia_inicio)}.` : "Esta regra tem uma alteração aguardando a aprovação de um supervisor."} Abaixo está a regra que vale hoje.</span>
        <button type="button" class="btn btn-sm btn-light border">Ver a alteração</button></div>`)
        .insertBefore(antesDe).find("button").on("click", () => abrirAlteracoes({ imposto, regra, aoMudar: () => location.reload() }));
    return true;
}

/* ------------------------------------------------------------------ formulário */

/** Liga a data de início e a simulação do formulário (view includes/regra_imposto_vigencia.php e #btn_simular_regra). */
export async function iniciarRegraImposto({ imposto, codigo = null, tela, documento = null, coletar, validar, salvar }) {
    const r = await api_requisicao("GET", `/regra_imposto/${imposto}/alteracoes?limit=1`, null, { silencioso: true });
    const config = r.ok ? r.dados : { disponivel: false, simula: false, hoje: hojeLocal() };
    let simulada = null;
    const assinatura = (d) => JSON.stringify(d);
    const atual = () => (simulada && simulada.regra === assinatura(coletar()) ? simulada.comprovante : "");

    const $data = $("#vigencia_inicio").val(config.hoje).attr("min", config.hoje).prop("disabled", !config.disponivel);
    const explicar = () => {
        const futura = $data.val() && $data.val() > config.hoje;
        const texto = [futura ? `Até ${dataBr($data.val())}, continua valendo a regra atual. No dia, o Maestria ERP aplica a alteração sozinho, também no SAX desktop.` : "Com a data de hoje, a regra vale assim que for salva, também no SAX desktop."];
        if (config.exige_aprovacao) texto.push("A alteração só passa a valer depois que um supervisor aprovar.");
        if (!config.disponivel) texto.push("Para programar uma data futura, peça ao suporte da MaestriaTech para atualizar o banco de dados.");
        $("#ajuda_vigencia").text(texto.join(" "));
    };
    $data.on("input change", explicar);
    explicar();
    $("#ajuda_alcance").text(`${config.alcance ? `${config.alcance} ` : ""}${config.emitidos || "As notas já emitidas não mudam."}${config.simulacao_obrigatoria ? " Simule a regra antes de salvar." : ""}`);

    const simular = () => {
        if (!validar(coletar())) return;
        abrirSimulacao({ imposto, codigo, documento: documento ? documento() : config.documento, coletar, salvar, aoSimular: (comprovante, regra) => { simulada = { comprovante, regra: assinatura(regra) }; } });
    };
    $("#btn_simular_regra").toggleClass("d-none", !config.simula).on("click", simular);

    return {
        extras: () => ({ vigencia_inicio: config.disponivel ? $data.val() : "", simulacao: atual() }),
        podeSalvar: () => {
            if (!config.simulacao_obrigatoria || atual()) return true;
            simular();
            return false;
        },
        concluir: async (resposta) => {
            if (!["PROGRAMADA", "AGUARDANDO_APROVACAO"].includes(resposta.dados && resposta.dados.situacao)) return false;
            await Swal.fire({ icon: "success", title: resposta.dados.situacao === "PROGRAMADA" ? "Alteração programada" : "Enviada para aprovação", text: resposta.dados.message, confirmButtonColor: "#1e1d3f", confirmButtonText: "Entendi" });
            location.href = `${base()}/${tela}`;
            return true;
        },
    };
}
