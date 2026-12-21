import { api_requisicao, avisarErroApi } from "./api/requisicao.js";
import { avisoPermissao } from "./permissao.js";
import { escapar, dataBr, base, janela, consultar, falhou, tabela, cartao } from "./acoes_registro.js";

/*
 * Assinatura eletrônica de contratos, orçamentos e pedidos de venda (menu "Assinatura Eletrônica" do SAX desktop:
 * u_consultacontrato.pas e ORCAMENTOS.pas → uRequestD4Sign.pas / MaestriaTech): situação, histórico, envio, reenvio do lembrete,
 * cancelamento, "Atualizar situação" e download do documento assinado (D4Sign).
 *
 *   abrirAssinatura({ codigo, aoConcluir })      janela do registro (o tipo vem da API: GET /pedidos_venda/:id/assinatura)
 *   assinaturaAtiva()                            alguma empresa liberada ao usuário tem MaestriaTech Assinatura ou D4Sign ligada
 *                                                (GET /pedidos_venda/assinatura/ativa, guardado na página)
 *
 * O PDF é gerado pelo front (Sales_contracts::assinatura, rota general/sales/assinatura/:id): o modelo de documento
 * escolhido ou, só no contrato, o contrato padrão do Maestria ERP. Na D4Sign, o cofre e a pasta começam pelos padrões da
 * empresa (Integrações > D4Sign) e podem ser trocados. Sem 017.86 os botões continuam e o clique mostra o aviso
 * (data-aviso-assinatura da .tela).
 */

let ativaGuardada = null;
let ativaValor = false;

/** true quando alguma empresa liberada ao usuário tem a assinatura eletrônica ligada (uma consulta por página). */
export function assinaturaAtiva() {
    if (!ativaGuardada) {
        ativaGuardada = api_requisicao("GET", "/pedidos_venda/assinatura/ativa")
            .then((r) => { ativaValor = !!(r.ok && r.dados && r.dados.ativa); return ativaValor; })
            .catch(() => false);
    }
    return ativaGuardada;
}

/** O valor já consultado (false até a resposta chegar), para menus montados sem esperar. */
export const assinaturaLigada = () => ativaValor;

const minusculo = (t) => String(t || "").toLowerCase();

export async function abrirAssinatura({ codigo, aoConcluir = () => {} }) {
    const url = `/pedidos_venda/${encodeURIComponent(codigo)}/assinatura`;
    const $m = janela("Assinatura eletrônica", `Registro ${escapar(codigo)}`, "modal-lg");
    let d;
    try { d = await consultar(url); } catch (r) { return falhou($m, r); }
    const contrato = d.registro && d.registro.tipo === "4";
    const nome = (d.registro && d.registro.nome) || "Registro";
    $m.find(".modal-header .grid-subtitulo").text(`${nome} ${codigo}`);
    // Modelos de documentos liberados ao usuário para este registro (o padrão vem primeiro)
    let modelos = [];
    try {
        const r = await api_requisicao("GET", `/documento_modelo/disponiveis?registro=${encodeURIComponent(codigo)}`);
        if (r.ok && r.dados && Array.isArray(r.dados.data)) modelos = r.dados.data;
    } catch (e) { modelos = []; }
    // D4Sign: cofres e pastas da conta (lidos ao abrir o formulário de envio)
    let cofres = null;

    const escolhaModelo = () => {
        if (!modelos.length && contrato) return "";
        if (!modelos.length) {
            return `<div class="alert alert-warning small mt-2 mb-0">Nenhum modelo de documento de ${escapar(minusculo(nome))} ativo e liberado para você nesta empresa.
                Cadastre em <b>Parâmetros &gt; Modelos de documentos</b> (ou importe o do SAX desktop) para enviar este registro.</div>`;
        }
        return `<div class="form-group col-md-6 mb-2">
            <label for="ass_modelo" class="small font-weight-bold">Documento enviado</label>
            <select id="ass_modelo" class="form-control">${modelos.map((m, i) => `<option value="${escapar(m.codigo)}"${i === 0 ? " selected" : ""}>${escapar(m.descricao)}${m.padrao ? " (padrão)" : ""}</option>`).join("")}
                ${contrato ? '<option value="">Contrato padrão do Maestria ERP</option>' : ""}</select></div>`;
    };
    const escolhaCofre = () => (d.plataforma.escolhe_cofre ? `
        <div class="form-group col-md-3 col-sm-6 col-12 mb-2"><label for="ass_cofre" class="small font-weight-bold">Cofre na D4Sign</label>
            <select id="ass_cofre" class="form-control"><option value="">Carregando…</option></select></div>
        <div class="form-group col-md-3 col-sm-6 col-12 mb-2"><label for="ass_pasta" class="small font-weight-bold">Pasta</label>
            <select id="ass_pasta" class="form-control"><option value="">Carregando…</option></select></div>` : "");
    const linhaSignatario = (s, i) => `<div class="form-row ass-linha">
        <div class="form-group col-sm-4 mb-2"><input class="form-control ass-nome" placeholder="Nome" value="${escapar(s.nome || "")}" aria-label="Nome do signatário ${i + 1}"></div>
        <div class="form-group col-sm-5 col-12 mb-2"><input type="email" class="form-control ass-email" placeholder="E-mail" value="${escapar(s.email || "")}" aria-label="E-mail do signatário ${i + 1}"></div>
        <div class="form-group col-sm-3 col-12 mb-2"><input class="form-control ass-celular" placeholder="Celular" value="${escapar(s.celular || "")}" aria-label="Celular do signatário ${i + 1}"></div></div>`;

    const desenhar = () => {
        const p = d.plataforma;
        const atual = d.atual;
        const cab = p.ativa
            ? `<div class="alert alert-light border small">Plataforma: <b>${escapar(p.nome)}</b>${p.simulador ? ' <span class="badge badge-info">simulador</span>' : ""}${!p.liberada ? ' <span class="badge badge-warning">envio desligado neste servidor</span>' : ""}</div>`
            : '<div class="alert alert-warning small">Nenhuma plataforma de assinatura eletrônica ativa para a empresa deste registro (D4Sign em Parâmetros &gt; Integrações, ou MaestriaTech Assinatura no SAX desktop).</div>';
        const desktop = d.desktop && !atual
            ? `<div class="alert alert-info small"><i class="fas fa-desktop mr-1"></i>Enviado pelo SAX desktop em ${dataBr(d.desktop.data)} ${escapar(d.desktop.hora)}${d.desktop.email ? ` para ${escapar(d.desktop.email)}` : ""}${d.desktop.usuario ? ` por ${escapar(d.desktop.usuario)}` : ""} (${escapar(d.desktop.plataforma)}). Esse envio é acompanhado pelo SAX desktop.</div>` : "";
        const situacao = atual
            ? cartao(`<strong>${escapar(atual.situacao_nome)}</strong><span class="grid-subtitulo">${escapar(atual.plataforma)} · enviado em ${dataBr(atual.enviado_em)}${atual.atualizado_em ? ` · atualizado em ${dataBr(atual.atualizado_em)}` : ""}</span>`,
                `<div class="small">${escapar((atual.signatarios || []).map((s) => `${s.nome || ""} <${s.email}>`).join(", "))}</div>${atual.mensagem ? `<div class="grid-subtitulo">${escapar(atual.mensagem)}</div>` : ""}`)
            : `<p class="text-muted">${contrato ? "O contrato" : `O ${escapar(minusculo(nome))}`} ainda não foi enviado para assinatura pelo Maestria ERP.</p>`;
        const aguardando = atual && atual.situacao === "ENVIADO";
        const baixar = p.ativa && p.baixa_assinado && atual && atual.situacao === "ASSINADO" && atual.plataforma === p.plataforma
            ? '<button class="btn btn-outline-primary btn-sm" data-ass="baixar"><i class="fas fa-file-download mr-1"></i>Baixar o documento assinado</button>' : "";
        const botoes = !p.ativa ? "" : aguardando
            ? `<button class="btn btn-outline-secondary btn-sm mr-1 mb-1" data-ass="atualizar"><i class="fas fa-sync mr-1"></i>Atualizar situação</button>
               <button class="btn btn-outline-primary btn-sm mr-1 mb-1" data-ass="reenviar"><i class="fas fa-paper-plane mr-1"></i>Reenviar lembrete</button>
               <button class="btn btn-outline-danger btn-sm mb-1" data-ass="cancelar"><i class="fas fa-ban mr-1"></i>Cancelar solicitação</button>`
            : baixar;
        const semModelo = !contrato && !modelos.length;
        const aviso = d.pode_enviar ? "" : `data-sem-permissao="${escapar(avisoPermissao("assinatura"))}"`;
        const form = p.ativa && !aguardando ? `
            <h6 class="mt-3">Enviar para assinatura</h6>
            <div id="ass_signatarios">${(d.sugeridos.length ? d.sugeridos : [{}]).map((s, i) => linhaSignatario(s, i)).join("")}</div>
            <button type="button" class="btn btn-link btn-sm px-0" data-ass="mais"><i class="fas fa-plus mr-1"></i>Outro signatário</button>
            <div class="form-row mt-1">${escolhaModelo()}${semModelo ? "" : escolhaCofre()}</div>
            <div class="mt-2"><button class="btn btn-primary" data-ass="enviar" ${semModelo ? "disabled" : aviso}><i class="fas fa-signature mr-1"></i>Enviar para assinatura (PDF)</button></div>` : "";
        const hist = d.historico.length > 1 ? `<h6 class="mt-3 text-muted small text-uppercase">Envios anteriores</h6>${tabela([["Enviado"], ["Plataforma"], ["Situação"]], d.historico.slice(1).map((h) => `<tr><td>${dataBr(h.enviado_em)}</td><td>${escapar(h.plataforma)}</td><td>${escapar(h.situacao_nome)}</td></tr>`), "")}` : "";
        $m.find(".modal-body").html(`${cab}${desktop}${situacao}<div class="mt-2">${botoes}</div>${form}${hist}`);
        if (form && p.escolhe_cofre && !semModelo) carregarCofres();
    };

    const opcoes = (lista, escolhido, vazio) => `<option value="">${vazio}</option>${lista.map((x) => `<option value="${escapar(x.uuid)}"${x.uuid === escolhido ? " selected" : ""}>${escapar(x.nome || x.uuid)}</option>`).join("")}`;
    async function carregarCofres(cofre = "") {
        if (!d.pode_enviar) {
            $("#ass_cofre").html('<option value="">Padrão da empresa</option>');
            $("#ass_pasta").html('<option value="">Padrão da empresa</option>');
            return;
        }
        const r = await api_requisicao("GET", `${url}/cofres${cofre ? `?cofre=${encodeURIComponent(cofre)}` : ""}`);
        if (!r.ok) {
            $("#ass_cofre").html('<option value="">Padrão da empresa</option>');
            $("#ass_pasta").html('<option value="">Padrão da empresa</option>');
            return toastr["warning"](r.mensagem || "Não foi possível listar os cofres da D4Sign: o envio usa o cofre padrão da empresa.");
        }
        cofres = r.dados;
        $("#ass_cofre").html(opcoes(cofres.cofres, cofres.cofre, "Padrão da empresa"));
        $("#ass_pasta").html(opcoes(cofres.pastas, cofres.pasta, "Sem pasta"));
    }

    desenhar();
    const recarregar = async () => { d = await consultar(url); desenhar(); aoConcluir(); };
    $m.on("change", "#ass_cofre", function () { carregarCofres($(this).val()).catch(() => null); });
    $m.on("click", "[data-ass]", async function (e) {
        e.preventDefault();
        if ($(this).is("[data-sem-permissao]")) return;
        const acao = $(this).data("ass");
        if (acao === "mais") return $("#ass_signatarios").append(linhaSignatario({}, $(".ass-linha").length));
        const $b = $(this).prop("disabled", true);
        let r;
        if (acao === "baixar") {
            r = await api_requisicao("GET", `${url}/documento`);
            $b.prop("disabled", false);
            if (!r.ok || !r.dados || !r.dados.pdf) return avisarErroApi(r, "Não foi possível baixar o documento assinado");
            const bytes = Uint8Array.from(atob(r.dados.pdf), (c) => c.charCodeAt(0));
            const link = document.createElement("a");
            link.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
            link.download = r.dados.nome || `${codigo}-assinado.pdf`;
            document.body.appendChild(link);
            link.click();
            setTimeout(() => { URL.revokeObjectURL(link.href); link.remove(); }, 1000);
            return;
        }
        if (acao === "cancelar") {
            const ok = await Swal.fire({
                icon: "warning", title: "Cancelar a solicitação?", text: "Os signatários não poderão mais assinar este documento na plataforma.",
                showCancelButton: true, confirmButtonText: "Cancelar a solicitação", confirmButtonColor: "#dc2626", cancelButtonText: "Voltar", focusCancel: true,
            });
            if (!ok.isConfirmed) { $b.prop("disabled", false); return; }
        }
        if (acao === "enviar") {
            const signatarios = $(".ass-linha").map(function () { return { nome: $(this).find(".ass-nome").val().trim(), email: $(this).find(".ass-email").val().trim(), celular: $(this).find(".ass-celular").val().trim() }; }).get().filter((s) => s.email || s.nome);
            const pendencias = [];
            if (!signatarios.length) pendencias.push("Informe ao menos um signatário com e-mail.");
            signatarios.forEach((s, i) => { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)) pendencias.push(`E-mail inválido no signatário ${i + 1}${s.nome ? ` (${s.nome})` : ""}.`); });
            if (pendencias.length) {
                $b.prop("disabled", false);
                await Swal.fire({ icon: "warning", title: "Revise os signatários", html: `<ul class="text-left mb-0">${pendencias.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
                return $m.find(".ass-email").filter(function () { return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.value.trim()); }).first().trigger("focus");
            }
            // O PDF é gerado pelo front (Sales_contracts::assinatura), que repassa para a API
            const resposta = await fetch(`${base()}/general/sales/assinatura/${encodeURIComponent(codigo)}`, {
                method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
                body: JSON.stringify({ signatarios, modelo: $("#ass_modelo").length ? $("#ass_modelo").val() : "", cofre: $("#ass_cofre").val() || "", pasta: $("#ass_pasta").val() || "" }),
            }).catch(() => null);
            const dados = resposta ? await resposta.json().catch(() => ({})) : {};
            r = { ok: !!resposta && resposta.ok, status: resposta ? resposta.status : 0, mensagem: dados.message, dados };
        } else {
            r = await api_requisicao("POST", `${url}/${acao}`, {});
        }
        $b.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível concluir");
        toastr["success"](r.mensagem || "Feito.", "Sucesso");
        recarregar().catch(() => null);
    });
}
