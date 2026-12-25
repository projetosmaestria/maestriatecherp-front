import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { janela, consultar, falhou, listaPaginada, escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { criarFiltroAvancado } from "../../../helpers/filtro_avancado.js";
import { buscarColaborador, nomeColaborador } from "../../../helpers/buscas/colaborador.js";
import { desenharPeriodo, lerPeriodo, periodoIncompleto } from "./periodo.js";

/*
 * Envio por e-mail do relatório (Mais ações): lista dos agendamentos, formulário e histórico, na mesma janela. Cada
 * destinatário recebe só os dados que as próprias permissões liberam; a API confere e gera o arquivo.
 */

const API = "/relatorios_personalizados";
const COR = "#375265";
const DIAS = [[1, "Seg", "Segunda"], [2, "Ter", "Terça"], [3, "Qua", "Quarta"], [4, "Qui", "Quinta"], [5, "Sex", "Sexta"], [6, "Sáb", "Sábado"], [0, "Dom", "Domingo"]];
const SITUACOES = {
    PENDENTE: ["Na fila", "warning"], ENVIANDO: ["Enviando", "info"], ENVIADO: ["Enviado", "success"], VAZIO: ["Sem registros", "secondary"],
    SEM_ACESSO: ["Sem acesso", "warning"], ERRO: ["Não enviado", "danger"],
};
const lista = (itens) => `<ul class="text-left mb-0">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`;

/** Condições "perguntar ao usar", na ordem em que a API as numera. */
const perguntas = (g) => ((g && g.itens) || []).flatMap((i) => (Array.isArray(i.itens) ? perguntas(i) : i.perguntar ? [i] : []));

export async function abrirEnvios(relatorio) {
    const id = encodeURIComponent(relatorio.id);
    const $m = janela("Envio por e-mail", escapar(relatorio.nome), "modal-lg");
    // O campo de busca dos seletores fica fora da janela: sem isto o Bootstrap tira o foco dele
    $m.on("shown.bs.modal", () => $(document).off("focusin.bs.modal"));
    const $corpo = $m.find(".modal-body");
    const $rodape = $m.find(".modal-footer");
    const fechar = '<button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>';
    const voltar = '<button type="button" class="btn btn-light border env-voltar">Voltar</button>';
    let opcoes = null;
    let envios = [];

    const carregando = () => $corpo.html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>');

    /* ---------------- lista */

    function cartao(a) {
        const situacao = a.ativo === "S" ? '<span class="badge badge-success">Ativo</span>' : `<span class="badge badge-secondary">${a.motivo_suspensao ? "Suspenso" : "Pausado"}</span>`;
        const alerta = a.motivo_suspensao
            ? `<div class="alert alert-warning py-2 mt-2 mb-0">${escapar(a.motivo_suspensao)}</div>`
            : a.atrasado ? '<div class="alert alert-warning py-2 mt-2 mb-0">O horário passou e o envio não saiu. O envio automático pode estar desligado no servidor: avise o suporte.</div>' : "";
        const botao = (acao, icone, texto) => `<button type="button" class="btn btn-sm btn-light border" data-envio-acao="${acao}" data-id="${a.id}"><i class="fas ${icone} mr-1"></i>${texto}</button>`;
        return `
            <div class="cr-envio">
                <div class="cr-envio-topo"><b>${escapar(a.quando)}</b>${situacao}</div>
                <p class="cr-envio-dados">${escapar(a.formato)} para ${escapar(a.destinatarios.map((d) => d.nome).join(", ") || "ninguém")}</p>
                <p class="cr-envio-dados">${[a.proximo_envio ? `Próximo envio: ${dataBr(a.proximo_envio)}` : "", a.ultimo_envio ? `Último: ${dataBr(a.ultimo_envio)}` : "Ainda não enviado", `Agendado por ${escapar(a.usuario_nome || "")}`].filter(Boolean).join(" · ")}</p>
                ${alerta}
                <div class="cr-envio-botoes">
                    ${botao("editar", "fa-pen", "Editar")}${botao("agora", "fa-paper-plane", "Enviar agora")}
                    ${a.ativo === "S" ? botao("pausar", "fa-pause", "Pausar") : botao("ativar", "fa-play", "Ativar")}
                    ${botao("historico", "fa-history", "Histórico")}${botao("excluir", "fa-trash-alt", "Excluir")}
                </div>
            </div>`;
    }

    async function mostrarLista() {
        carregando();
        $rodape.html(fechar);
        try {
            if (!opcoes) opcoes = await consultar(`${API}/agendamentos/opcoes`);
            envios = (await consultar(`${API}/${id}/agendamentos`)).data;
        } catch (r) { falhou($m, r); return; }
        if (!envios.length) { formulario(null); return; }
        $corpo.html(`${avisoRotina()}${envios.map(cartao).join("")}`);
        $rodape.html(`${fechar}<button type="button" class="btn btn-primary env-novo"><i class="fas fa-plus mr-1"></i> Novo envio</button>`);
    }
    const avisoRotina = () => (opcoes.rotina_ligada ? "" : '<div class="alert alert-info py-2">O envio automático não está ligado neste servidor. Peça ao suporte para ligar. "Enviar agora" funciona normalmente.</div>');

    /* ---------------- formulário */

    async function formulario(a) {
        carregando();
        const def = relatorio.definicao || (await consultar(`${API}/${id}`).catch(() => ({}))).definicao;
        if (!def) { falhou($m, null); return; }
        const condicoes = perguntas(def.filtro);
        const perguntaPeriodo = def.periodo && def.periodo.perguntar === "S";
        let cat = null;
        if (condicoes.length || perguntaPeriodo) {
            try { cat = await consultar(`${API}/fontes/${encodeURIComponent(def.fonte)}`); } catch (r) { falhou($m, r); return; }
        }
        const salvo = a || { frequencia: "MENSAL", dia_mes: 1, hora: "07:00", formato: "XLSX", destinatarios: [], enviar_vazio: "N", respostas: {} };
        const pessoas = new Map(salvo.destinatarios.map((d) => [String(d.codigo), d.nome]));
        const comConta = opcoes.empresas.filter((e) => e.remetente);
        const selecionar = (obj, atual) => Object.entries(obj).map(([v, t]) => `<option value="${v}" ${v === String(atual) ? "selected" : ""}>${escapar(t)}</option>`).join("");
        const dias = String(salvo.dias_semana || "1").split(",");
        const diasMes = Object.fromEntries([...Array(31)].map((_, i) => [i + 1, i === 30 ? "Último dia do mês" : `Dia ${i + 1}`]));

        $corpo.html(`${avisoRotina()}
            ${comConta.length ? "" : `<div class="alert alert-warning py-2">Nenhuma empresa liberada para você tem conta de e-mail. Configure em ${escapar(opcoes.caminho_conta)}.</div>`}
            <form id="form-envio" novalidate>
                <div class="row">
                    <div class="col-12"><div class="form-group"><label for="env_frequencia" class="obrigatorio">Frequência</label>
                        <select id="env_frequencia" class="form-control" data-segmentos>${selecionar(opcoes.frequencias, salvo.frequencia)}</select></div></div>
                    <div class="col-12 env-semanal"><div class="form-group"><label class="obrigatorio" id="env_dias_rotulo">Dias da semana</label>
                        <div class="cr-dias" role="group" aria-labelledby="env_dias_rotulo">${DIAS.map(([v, t, nome]) => `<label title="${nome}"><input type="checkbox" value="${v}" aria-label="${nome}" ${dias.includes(String(v)) ? "checked" : ""}><span>${t}</span></label>`).join("")}</div></div></div>
                    <div class="col-7 col-sm-4 env-mensal"><div class="form-group"><label for="env_dia_mes" class="obrigatorio">Dia do mês</label>
                        <select id="env_dia_mes" class="form-control">${selecionar(diasMes, salvo.dia_mes || 1)}</select>
                        <small class="ajuda env-ajuda-dia">Mês mais curto usa o último dia.</small></div></div>
                    <div class="col-5 col-sm-3"><div class="form-group"><label for="env_hora" class="obrigatorio">Hora</label>
                        <input type="time" id="env_hora" class="form-control" value="${escapar(salvo.hora)}"></div></div>
                    <div class="col-12 col-sm-5"><div class="form-group"><label for="env_formato" class="obrigatorio">Formato</label>
                        <select id="env_formato" class="form-control">${selecionar(opcoes.formatos, salvo.formato)}</select></div></div>
                </div>
                <div class="form-group">
                    <label class="obrigatorio" id="env_pessoas_rotulo">Destinatários</label>
                    <div class="cr-pessoas" role="group" aria-labelledby="env_pessoas_rotulo"><span id="env_pessoas" class="cr-pessoas"></span>
                        <button type="button" class="btn btn-sm btn-light border" id="env_add_pessoa"><i class="fas fa-plus mr-1"></i>Adicionar colaborador</button></div>
                    <small class="ajuda">Cada pessoa recebe só os dados que as permissões dela liberam. É preciso ter e-mail no cadastro.</small>
                </div>
                ${cat ? `<div class="form-group mb-0"><label>O que o relatório pergunta ao abrir</label>
                    <div id="envio_periodo"></div><p class="ajuda d-none" id="env_aviso_datas">Com datas fixas, todo envio traz o mesmo período. Para acompanhar o calendário, escolha um período como "Mês anterior".</p>
                    <div id="envio_filtro" class="filtro-avancado mb-3"></div></div>` : ""}
                <div class="row">
                    <div class="col-12 col-sm-6"><div class="form-group"><label for="env_filial" class="obrigatorio">Empresa que envia</label>
                        <select id="env_filial" class="form-control">${comConta.map((e) => `<option value="${e.filial}" ${e.filial === salvo.filial ? "selected" : ""}>${escapar(e.nome)} (${escapar(e.remetente)})</option>`).join("")}</select></div></div>
                    <div class="col-12 col-sm-6"><div class="form-group"><label for="env_assunto">Assunto</label>
                        <input type="text" id="env_assunto" class="form-control" maxlength="150" placeholder="${escapar(relatorio.nome)}" value="${escapar(salvo.assunto || "")}"></div></div>
                </div>
                <div class="form-group"><label for="env_mensagem">Mensagem</label>
                    <textarea id="env_mensagem" class="form-control" rows="2" maxlength="2000">${escapar(salvo.mensagem || "")}</textarea></div>
                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="env_vazio" ${salvo.enviar_vazio === "S" ? "checked" : ""}>
                    <label class="custom-control-label" for="env_vazio">Enviar mesmo sem registros</label></div>
            </form>`);
        $rodape.html(`${envios.length ? voltar : fechar}<button type="submit" form="form-envio" class="btn btn-primary"><i class="fas fa-check mr-1"></i> Salvar</button>`);
        window.iniciarSegmentos($corpo.get(0));

        const mostrarFrequencia = () => {
            const f = $("#env_frequencia").val();
            $corpo.find(".env-semanal").toggleClass("d-none", f !== "SEMANAL");
            $corpo.find(".env-mensal").toggleClass("d-none", f !== "MENSAL");
        };
        const mostrarDia = () => $corpo.find(".env-ajuda-dia").toggleClass("d-none", ![29, 30].includes(Number($("#env_dia_mes").val())));
        $("#env_frequencia").on("change", mostrarFrequencia);
        $("#env_dia_mes").on("change", mostrarDia);
        mostrarFrequencia();
        mostrarDia();

        const desenharPessoas = () => {
            $("#env_pessoas").html([...pessoas].map(([c, n]) => `<span class="cr-pessoa"><span class="text-truncate">${escapar(n)}</span><button type="button" data-tirar="${escapar(c)}" title="Tirar ${escapar(n)}" aria-label="Tirar ${escapar(n)}"><i class="fas fa-times"></i></button></span>`).join(""));
            $("#env_add_pessoa").prop("disabled", pessoas.size >= opcoes.max_destinatarios);
        };
        desenharPessoas();
        $("#env_pessoas").on("click", "[data-tirar]", function () { pessoas.delete(String($(this).data("tirar"))); desenharPessoas(); });
        $("#env_add_pessoa").on("click", () => buscarColaborador({ titulo: "Adicionar destinatário", aoSelecionar: (c) => { pessoas.set(String(c.codigo), nomeColaborador(c)); desenharPessoas(); } }));

        const respostas = salvo.respostas || {};
        let filtro = null;
        if (perguntaPeriodo) {
            const avisar = () => $("#env_aviso_datas").toggleClass("d-none", lerPeriodo($("#envio_periodo")).tipo !== "personalizado");
            desenharPeriodo($("#envio_periodo"), { ...def.periodo, ...(respostas.periodo || {}) }, { periodos: cat.periodos, aoMudar: avisar, prefixo: "env_periodo" });
            avisar();
        }
        if (condicoes.length) {
            filtro = criarFiltroAvancado({ painel: "#envio_filtro", embutido: true, fixo: true, carregar: async () => ({ campos: cat.filtros }) });
            const valores = respostas.valores || [];
            await filtro.usar({ op: "E", itens: condicoes.map((c, i) => (valores[i] && valores[i].campo === c.campo && valores[i].operador === c.operador ? { ...c, valor: valores[i].valor, ...(valores[i].rotulos ? { rotulos: valores[i].rotulos } : {}) } : c)) });
        }

        $("#form-envio").on("submit", async (e) => {
            e.preventDefault();
            const corpo = {
                frequencia: $("#env_frequencia").val(), dias_semana: $corpo.find(".cr-dias input:checked").toArray().map((x) => x.value).join(","), dia_mes: Number($("#env_dia_mes").val()),
                hora: $("#env_hora").val(), formato: $("#env_formato").val(), filial: Number($("#env_filial").val()) || 0, destinatarios: [...pessoas.keys()].map(Number),
                assunto: $("#env_assunto").val().trim(), mensagem: $("#env_mensagem").val().trim(), enviar_vazio: $("#env_vazio").is(":checked") ? "S" : "N",
            };
            const falta = [];
            if (corpo.frequencia === "SEMANAL" && !corpo.dias_semana) falta.push("Escolha ao menos um dia da semana");
            if (!corpo.hora) falta.push("Informe a hora");
            if (!pessoas.size) falta.push("Adicione ao menos um destinatário");
            if (perguntaPeriodo) {
                corpo.periodo = lerPeriodo($("#envio_periodo"));
                if (periodoIncompleto(corpo.periodo)) falta.push("Informe as datas do período");
            }
            if (filtro) {
                falta.push(...filtro.pendencias(true, true));
                const itens = (filtro.rascunho() || { itens: [] }).itens;
                corpo.respostas = Object.fromEntries(itens.map((c, i) => [i, c.valor]));
                corpo.rotulos = Object.fromEntries(itens.map((c, i) => [i, c.rotulos]).filter(([, r]) => r));
                corpo.respostas_texto = filtro.descreverRascunho();
            }
            if (!corpo.filial) falta.push("Escolha a empresa que envia");
            if (falta.length) { Swal.fire({ icon: "warning", title: "Complete o envio", html: lista(falta) }); return; }
            const r = await (a ? api_requisicao("PUT", `${API}/agendamentos/${a.id}`, corpo) : api_requisicao("POST", `${API}/${id}/agendamentos`, corpo));
            if (!r.ok) {
                if (r.status === 422 && r.dados && r.dados.erros) Swal.fire({ icon: "warning", title: "Confira o envio", html: `<ul class="text-left mb-0">${r.dados.erros.map((t) => `<li>${t}</li>`).join("")}</ul>` });
                else avisarErroApi(r, "Não foi possível salvar o envio");
                return;
            }
            if (r.dados.avisos && r.dados.avisos.length) {
                await Swal.fire({ icon: "info", title: "Envio salvo, com avisos", html: `<p class="text-left">${escapar(r.mensagem)} Por enquanto, estas pessoas não vão receber:</p>${lista(r.dados.avisos)}`, confirmButtonText: "Entendi", confirmButtonColor: COR });
            } else toastr["success"](escapar(r.mensagem));
            mostrarLista();
        });
    }

    /* ---------------- histórico e ações */

    function historico(a) {
        carregando();
        $rodape.html(`${voltar}<button type="button" class="btn btn-light border env-atualizar" data-id="${a.id}"><i class="fas fa-sync-alt mr-1"></i> Atualizar</button>`);
        listaPaginada({
            $m, url: `${API}/agendamentos/${a.id}/envios`, vazio: "Nenhum envio nos últimos 90 dias.",
            desenhar: (e) => {
                const [texto, cor] = SITUACOES[e.situacao] || [e.situacao, "secondary"];
                const detalhe = [e.situacao === "ENVIADO" ? `${Number(e.linhas).toLocaleString("pt-BR")} ${Number(e.linhas) === 1 ? "linha" : "linhas"}` : "",
                    e.situacao === "PENDENTE" && e.tentativas ? `Nova tentativa às ${e.proxima_tentativa}` : "", e.erro].filter(Boolean).map(escapar).join(" · ");
                return `<div class="cr-envio"><div class="cr-envio-topo"><b>${escapar(e.nome || "")}</b><span class="badge badge-${cor}">${texto}</span></div>
                    <p class="cr-envio-dados">${dataBr(e.previsto)}${e.origem === "MANUAL" ? " (enviado na hora)" : ""}${detalhe ? ` · ${detalhe}` : ""}</p></div>`;
            },
        });
    }

    async function agir(metodo, caminho, corpo, titulo) {
        const r = await api_requisicao(metodo, `${API}/agendamentos/${caminho}`, corpo);
        if (!r.ok) { avisarErroApi(r, titulo); return false; }
        toastr["success"](escapar(r.mensagem));
        return true;
    }

    $m.on("click", ".env-voltar", mostrarLista);
    $m.on("click", ".env-novo", () => formulario(null));
    $m.on("click", ".env-atualizar", function () { $m.off("click", ".ac-mais"); historico({ id: $(this).data("id") }); });
    $m.on("click", "[data-envio-acao]", async function () {
        const acao = $(this).data("envio-acao");
        const a = envios.find((x) => x.id === Number($(this).data("id")));
        if (!a) return;
        if (acao === "editar") { formulario(a); return; }
        if (acao === "historico") { $m.off("click", ".ac-mais"); historico(a); return; }
        if (acao === "agora") {
            const d = await Swal.fire({
                icon: "question", title: "Enviar agora?", showCancelButton: true, confirmButtonText: "Enviar", cancelButtonText: "Voltar", confirmButtonColor: COR,
                html: `O relatório vai por e-mail para ${escapar(a.destinatarios.map((x) => x.nome).join(", "))}. O próximo envio não muda.`,
            });
            if (d.isConfirmed && await agir("POST", `${a.id}/enviar`, {}, "Não foi possível enviar")) { $m.off("click", ".ac-mais"); historico(a); }
            return;
        }
        if (acao === "excluir") {
            const d = await Swal.fire({
                icon: "warning", title: "Excluir o envio agendado?", text: "O histórico dele também é apagado. O relatório continua.", showCancelButton: true,
                confirmButtonText: "Excluir", confirmButtonColor: "#dc2626", cancelButtonText: "Voltar", focusCancel: true,
            });
            if (d.isConfirmed && await agir("DELETE", a.id, null, "Não foi possível excluir")) mostrarLista();
            return;
        }
        if (await agir("PUT", a.id, { ativo: acao === "ativar" ? "S" : "N" }, "Não foi possível alterar o envio")) mostrarLista();
    });

    mostrarLista();
}
