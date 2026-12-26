import { escapar, inteiro, brl, dataBr, consultar } from "../../helpers/tela_inicial.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { selo, mesBr } from "../utils/mes.js";

/*
 * Fechamento do mês fiscal, no alto da Conferência do mês (GET /contabil_fechamento_fiscal, /alteracoes, POST /fechar e
 * /reabrir). Quem decide é a API, que confere o mês de novo ao fechar; aqui vão as pendências que o usuário leu e aceitou.
 */

const COR = "#1e1d3f";
const ABERTOS = 5; // até esta quantidade, a lista do que mudou já vem aberta
const TIPOS = { MUDOU: ["PENDENTE", "Mudou"], ENTROU: ["PENDENTE", "Entrou"], SAIU: ["ATENCAO", "Saiu"] };
const plural = (q, um, varios) => `${inteiro(q)} ${q === 1 ? um : varios}`;
const dataHora = (v) => (v ? `${dataBr(v)} às ${v.slice(11, 16)}` : "");
const aviso = (acao) => $(".tela-inicial").attr(`data-aviso-fechamento-${acao}`) || "";
const listar = (itens) => `<ul class="text-left pl-4 mb-2">${itens.map((i) => `<li><b>${escapar(i.titulo)}</b>: ${escapar(i.texto)}</li>`).join("")}</ul>`;

/** conferencia() → { pronto, itens } da tela; recarregar() busca tudo de novo. */
export function criarFechamento({ mes, filial, conferencia, recarregar }) {
    let dados = null;
    let mudancas = null;
    let pedido = 0;
    const alvo = () => ({ filial: Number(filial()), mes: mes() });

    function botao(acao, texto, icone) {
        const bloqueio = aviso(acao);
        return `<button type="button" class="ti-botao-criar" ${bloqueio ? `data-sem-permissao="${escapar(bloqueio)}"` : `data-fechamento="${acao}"`}><i class="fas ${bloqueio ? "fa-lock" : icone}" aria-hidden="true"></i> ${texto}</button>`;
    }

    function historico() {
        if (!dados.eventos.length) return "";
        const linha = (e) => {
            const partes = [e.motivo && `Motivo: ${e.motivo}`, e.documentos !== undefined && plural(e.documentos, "nota ou CT-e no mês", "notas e CT-e no mês"),
                (e.transmitidos || []).length && `Já transmitido: ${e.transmitidos.join(" e ")}`].filter(Boolean);
            const pendencias = (e.pendencias || []).length ? `<ul class="pl-3 mb-0">${e.pendencias.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` : "";
            return `<li class="mb-2"><b>${e.tipo === "FECHAMENTO" ? "Fechado" : "Reaberto"}</b> em ${dataHora(e.data)}${e.usuario ? ` por ${escapar(e.usuario)}` : ""}${partes.length ? `<br>${escapar(partes.join(". "))}` : ""}
                ${pendencias ? `<br>Pendências confirmadas:${pendencias}` : ""}</li>`;
        };
        return `<details class="ti-sub cm-historico mt-2" data-lista="historico"><summary>Histórico do fechamento</summary><ul class="pl-3 mb-0 mt-2">${dados.eventos.map(linha).join("")}</ul></details>`;
    }

    function tabelaMudancas() {
        if (!dados.fechado) return "";
        if (!mudancas) return '<p class="ti-sub mt-2 mb-0">Comparando as notas com o fechamento…</p>';
        if (mudancas.erro) return `<p class="ti-sub mt-2 mb-0">${escapar(mudancas.erro)}</p>`;
        if (!mudancas.total) return '<p class="ti-sub mt-2 mb-0">As notas e os CT-e do mês continuam iguais aos do fechamento.</p>';
        const linhas = mudancas.data.map((d) => `<tr><td>${d.origem === "CTE" ? "CT-e" : "Nota"} ${d.numero} · série ${escapar(d.serie)}<span class="ti-sub">${dataBr(d.data)} · ${brl(d.total)}</span><span class="ti-sub">${escapar(d.mudancas.join(". "))}</span></td>
            <td>${selo(...TIPOS[d.tipo])}</td></tr>`).join("");
        const sobra = mudancas.total - mudancas.data.length;
        return `<div class="alert alert-warning ti-aviso mt-3 mb-2" role="alert"><b>${plural(mudancas.total, "documento mudou", "documentos mudaram")} depois do fechamento.</b> O que já foi entregue pode estar diferente do faturamento.</div>
            <details data-lista="mudancas"${mudancas.total <= ABERTOS ? " open" : ""}><summary>${mudancas.total === 1 ? "Ver o documento" : "Ver os documentos"}</summary><table class="table table-sm ti-tabela mb-0"><thead><tr><th>Documento</th><th>Situação</th></tr></thead><tbody>${linhas}</tbody></table>
            ${sobra > 0 ? `<p class="ti-sub mb-0">e mais ${inteiro(sobra)}</p>` : ""}</details>`;
    }

    function estado() {
        if (dados.fechado) {
            const enviados = dados.transmitidos.length ? ` Já transmitido: ${dados.transmitidos.join(" e ")}.` : "";
            return [selo("OK", "Fechado"), `Fechado em ${dataHora(dados.data)}${dados.usuario ? ` por ${dados.usuario}` : ""}. As notas e os CT-e do mês, o espelho fiscal, o CIAP, as apurações e a geração dos SPEDs estão travados no Maestria ERP.${enviados}`, botao("reabrir", "Reabrir o mês", "fa-lock-open")];
        }
        if (!dados.terminado) return [selo("NEUTRO", "Em andamento"), "O mês só pode ser fechado depois que terminar.", ""];
        const { pronto, itens } = conferencia();
        const graves = itens.filter((i) => i.situacao === "GRAVE").length;
        const texto = !pronto ? "Aguarde a conferência terminar para fechar." : graves ? `${plural(graves, "item precisa ser resolvido", "itens precisam ser resolvidos")} antes de fechar.` : "Nada impede o fechamento. Gere os SPEDs antes de fechar.";
        return [selo("PENDENTE", "Aberto"), texto, botao("fechar", "Fechar o mês", "fa-lock")];
    }

    function desenhar() {
        const caixa = $("#cm_fechamento");
        const cartao = (situacao, texto, acao, extra = "") => `<section class="ti-card mb-3" aria-label="Fechamento do mês fiscal"><div class="ti-card-cabecalho"><h2>Fechamento do mês fiscal <small>· ${mesBr(mes())}</small></h2></div>
            <div class="cm-corpo"><div class="cm-fechamento"><div>${situacao}<p class="mb-0 mt-2">${escapar(texto)}</p></div>${acao}</div>${extra}</div></section>`;
        const bloqueio = aviso("consultar");
        if (bloqueio) {
            caixa.html(cartao(selo("BLOQUEADO", "Sem permissão"), "Você não tem permissão para ver o fechamento do mês.", `<a href="#" class="ti-link-acao" data-sem-permissao="${escapar(bloqueio)}"><i class="fas fa-lock mr-1" aria-hidden="true"></i>Ver como liberar</a>`));
        } else if (!dados) {
            caixa.html(cartao(selo("ANDAMENTO", "Carregando"), "Consultando o fechamento…", ""));
        } else if (dados.erro) {
            caixa.html(cartao(selo("ATENCAO", "Não consultado"), dados.erro, '<button type="button" class="ti-link-acao" data-fechamento="repetir">Tentar de novo</button>'));
        } else {
            // Os itens da conferência chegam aos poucos: mantém abertas as listas que o usuário abriu
            const abertas = caixa.find("details[open]").map((i, d) => $(d).data("lista")).get();
            caixa.html(cartao(...estado(), tabelaMudancas() + historico()));
            abertas.forEach((l) => caixa.find(`details[data-lista="${l}"]`).prop("open", true));
        }
    }

    async function carregar() {
        const meu = ++pedido;
        dados = null;
        mudancas = null;
        $("#cm_fechamento").empty().removeClass("d-none");
        desenhar();
        if (aviso("consultar")) return;
        const filtro = new URLSearchParams(alvo());
        const r = await consultar(`/contabil_fechamento_fiscal?${filtro}`);
        if (meu !== pedido) return;
        dados = r.ok ? r.dados.data : { erro: r.mensagem || "Não foi possível consultar o fechamento." };
        desenhar();
        if (!dados.fechado) return;
        const m = await consultar(`/contabil_fechamento_fiscal/alteracoes?${filtro}`);
        if (meu !== pedido) return;
        mudancas = m.ok ? m.dados : { erro: m.mensagem || "Não foi possível comparar as notas com o fechamento." };
        desenhar();
    }

    const informar = (titulo, html, icone = "warning") => Swal.fire({ icon: icone, title: titulo, html, confirmButtonColor: COR, confirmButtonText: "Entendi" });

    async function fechar() {
        const { pronto, itens } = conferencia();
        if (!pronto) { informar("Conferência em andamento", "Aguarde todos os itens serem conferidos. Se algum não foi conferido, use \"Tentar de novo\"."); return; }
        const graves = itens.filter((i) => i.situacao === "GRAVE");
        if (graves.length) { informar("Resolva antes de fechar", listar(graves)); return; }
        const avisos = itens.filter((i) => i.situacao === "AVISO");
        const escolha = await Swal.fire({
            icon: "question", title: `Fechar ${mesBr(mes())}?`,
            html: `${avisos.length ? `<p class="text-left mb-2">Estas pendências não impedem o fechamento e ficam registradas:</p>${listar(avisos)}` : ""}<p class="text-left mb-0">Com o mês fechado, não é possível incluir, alterar, cancelar ou excluir notas e CT-e do mês no Maestria ERP, mexer no espelho fiscal, no CIAP e nas apurações, nem gerar os SPEDs. Para isso, será preciso reabrir.</p>`,
            ...(avisos.length ? { input: "checkbox", inputPlaceholder: "Conferi as pendências e quero fechar assim", inputValidator: (v) => (v ? null : "Marque que conferiu as pendências.") } : {}),
            showCancelButton: true, confirmButtonColor: COR, confirmButtonText: "Fechar o mês", cancelButtonText: "Cancelar",
        });
        if (!escolha.isConfirmed) return;
        const r = await api_requisicao("POST", "/contabil_fechamento_fiscal/fechar", { ...alvo(), confirmadas: avisos.map((i) => `${i.chave}:${i.quantidade || 0}`) });
        const pendencias = (r.dados && r.dados.pendencias) || [];
        if (r.ok) await informar("Mês fechado", escapar(r.mensagem), "success");
        else if (pendencias.length) await informar(r.dados.tipo === "confirmar" ? "A conferência mudou" : "O mês não foi fechado", `<p class="text-left mb-2">${r.dados.tipo === "confirmar" ? "Há pendências diferentes das que você confirmou. Confira e feche de novo." : "Confira os itens abaixo."}</p>${listar(pendencias)}`);
        else await avisarErroApi(r, "Não foi possível fechar o mês");
        recarregar();
    }

    async function reabrir() {
        const enviados = dados.transmitidos;
        const retificar = enviados.length ? `<p class="text-left mb-2"><b>${escapar(enviados.join(" e "))} já ${enviados.length > 1 ? "foram transmitidos" : "foi transmitido"}.</b> Se algo mudar, será preciso gerar e enviar o arquivo retificador.</p>` : "";
        const escolha = await Swal.fire({
            icon: "warning", title: `Reabrir ${mesBr(mes())}?`, html: `${retificar}<p class="text-left mb-0">Informe o motivo. Quem fechou o mês recebe um aviso.</p>`,
            input: "textarea", inputAttributes: { maxlength: 500, "aria-label": "Motivo da reabertura" }, inputPlaceholder: "Motivo da reabertura",
            inputValidator: (v) => (String(v || "").trim().length >= 5 ? null : "Informe o motivo da reabertura."),
            showCancelButton: true, confirmButtonColor: COR, confirmButtonText: "Reabrir o mês", cancelButtonText: "Cancelar",
        });
        if (!escolha.isConfirmed) return;
        const r = await api_requisicao("POST", "/contabil_fechamento_fiscal/reabrir", { ...alvo(), motivo: String(escolha.value).trim() });
        if (r.ok) await informar("Mês reaberto", escapar(r.mensagem), "success");
        else await avisarErroApi(r, "Não foi possível reabrir o mês");
        recarregar();
    }

    $("#cm_fechamento").on("click", "[data-fechamento]", function () { ({ fechar, reabrir, repetir: carregar })[$(this).data("fechamento")](); });
    return { carregar, desenhar, esconder: () => { pedido++; $("#cm_fechamento").addClass("d-none"); } };
}
