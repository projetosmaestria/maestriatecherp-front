import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { moeda } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, dataBr } from "../utils/listagem.js";
import { avisarErro, carregarOpcoes, opcoesHtml } from "./comum.js";

/*
 * Conferência da fatura com o arquivo do banco (OFX — inclusive o de cartão — ou CSV): importa (POST /conferencia),
 * mostra o resumo (total do arquivo × do sistema) e três listas — conferidos, só no arquivo (lançar direto como compra,
 * encargo, tarifa/anuidade ou estorno, ou ignorar) e só no sistema. O cruzamento é refeito pela API a cada consulta.
 */

const OPCOES_LANCAR = [["compra", "Compra"], ["encargo:juros", "Juros do rotativo"], ["encargo:iof", "IOF"], ["encargo:multa", "Multa"], ["tarifa", "Tarifa/anuidade"], ["estorno", "Estorno/crédito"]];

/** Tipo sugerido pelo texto da linha. */
function sugerido(l) {
    const t = String(l.descricao || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
    if (l.valor < 0) return "estorno";
    if (/\bIOF\b/.test(t)) return "encargo:iof";
    if (/JUROS|ROTATIVO|ENCARGO/.test(t)) return "encargo:juros";
    if (/MULTA/.test(t)) return "encargo:multa";
    if (/ANUIDADE|TARIFA|SEGURO CARTAO/.test(t)) return "tarifa";
    return "compra";
}

const valorLinha = (v) => `<span class="grid-numero text-nowrap${v < 0 ? " text-success" : ""}">${moeda(v)}</span>`;
const lista = (itens, vazio) => (itens.length ? `<div class="conf-lista">${itens.join("")}</div>` : `<p class="text-muted small mb-0">${vazio}</p>`);
const linhaHtml = (esq, dir, extra = "") => `<div class="border rounded p-2 mb-2"><div class="d-flex flex-wrap justify-content-between align-items-start" style="gap:.5rem"><div class="flex-grow-1" style="min-width:0">${esq}</div><div class="text-right">${dir}</div></div>${extra}</div>`;

function resumoHtml(c) {
    const r = c.resumo;
    const caixa = (rotulo, v, cls = "") => `<div class="col-6 col-md-4 col-xl-2"><div class="border rounded p-2 mb-2"><div class="grid-subtitulo">${rotulo}</div><div class="grid-titulo ${cls}">${v}</div></div></div>`;
    return `<p class="small text-muted mb-2">Arquivo <b>${escapar(c.conferencia.arquivo || "")}</b> (${escapar(c.conferencia.formato)}, ${c.conferencia.linhas} linhas), importado em ${escapar(dataBr(c.conferencia.criado_em))} ${escapar(String(c.conferencia.criado_em || "").slice(11, 16))}.</p>
        <div class="row">
            ${caixa("Total do arquivo", moeda(r.total_arquivo))}
            ${caixa("Total no sistema", moeda(r.total_sistema))}
            ${caixa("Diferença", moeda(r.diferenca), Math.abs(r.diferenca) >= 0.005 ? "text-danger" : "text-success")}
            ${caixa("Conferidos", r.conferidas, "text-success")}
            ${caixa("Só no arquivo", r.so_arquivo, r.so_arquivo ? "text-warning" : "")}
            ${caixa("Só no sistema", r.so_sistema, r.so_sistema ? "text-warning" : "")}
        </div>`;
}

export function criarConferencia({ getFatura, aoLancar }) {
    const $c = $("#conferencia");
    let dados = null;

    async function carregar() {
        const f = getFatura();
        const r = await api_requisicao("GET", `/cartao_corporativo/faturas/${f.id}/conferencia`);
        if (!r.ok) {
            $c.html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar a conferência.")}</div>`);
            return;
        }
        dados = r.dados;
        await desenhar();
    }

    async function desenhar() {
        const f = getFatura();
        if (!dados || !dados.conferencia) {
            $c.html(`<p class="mb-1">Ainda não conferida. Baixe no site ou aplicativo do banco o arquivo da fatura (OFX ou CSV com data, descrição e valor) e importe aqui:
                o Maestria ERP mostra o que bate, o que veio só no arquivo (anuidade, tarifa, IOF, estorno, compra que ninguém lançou) e o que está só no sistema.</p>
                <p class="ajuda mb-0">O pagamento da fatura anterior que vem no arquivo é ignorado sozinho.</p>`);
            return;
        }
        const aberta = f.situacao === "aberta";
        const { planos } = await carregarOpcoes();
        const avisoLancar = avisoPermissao("conferir") || avisoPermissao("fechar");
        const conferidos = dados.pares.map((p) => linhaHtml(
            `<div class="grid-titulo">${escapar(p.linha.descricao)}</div><div class="grid-subtitulo">${dataBr(p.linha.data)} · no sistema: ${escapar(p.item.tipo_nome || p.item.tipo)} — ${escapar(p.item.descricao)}${p.item.parcelas > 1 ? ` (${p.item.parcela}/${p.item.parcelas})` : ""}${p.linha.situacao === "L" ? ' · <span class="badge badge-light border">lançado pela conferência</span>' : ""}</div>`,
            `${valorLinha(p.linha.valor)} <i class="fas fa-check-circle text-success ml-1" title="Conferido"></i>`));
        const soArquivo = dados.so_arquivo.map((l) => linhaHtml(
            `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input conf-marcar" id="conf_l${l.id}" value="${l.id}" ${aberta ? "" : "disabled"}>
                <label class="custom-control-label" for="conf_l${l.id}"><span class="grid-titulo">${escapar(l.descricao)}</span></label></div>
             <div class="grid-subtitulo">${dataBr(l.data)}</div>`,
            valorLinha(l.valor),
            `<div class="d-flex flex-wrap mt-2" style="gap:.5rem">
                <select class="form-control form-control-sm conf-tipo" data-linha="${l.id}" style="max-width:12rem" title="Lançar como" ${aberta ? "" : "disabled"}>
                    ${OPCOES_LANCAR.map(([v, t]) => `<option value="${v}"${v === sugerido(l) ? " selected" : ""}>${t}</option>`).join("")}
                </select>
                <select class="form-control form-control-sm conf-plano" data-linha="${l.id}" style="max-width:16rem" title="Plano financeiro" ${aberta ? "" : "disabled"}>${opcoesHtml(planos, "", "Plano padrão do cartão")}</select>
                <button type="button" class="btn btn-sm btn-outline-primary conf-lancar" data-linha="${l.id}" ${avisoLancar ? `data-sem-permissao="${escapar(avisoLancar)}"` : ""} ${aberta ? "" : "disabled"}><i class="fas fa-plus mr-1"></i>Lançar</button>
                <button type="button" class="btn btn-sm btn-light border conf-ignorar" data-linha="${l.id}" ${avisoPermissao("conferir") ? `data-sem-permissao="${escapar(avisoPermissao("conferir"))}"` : ""}><i class="fas fa-eye-slash mr-1"></i>Ignorar</button>
             </div>`));
        const soSistema = dados.so_sistema.map((i) => linhaHtml(
            `<div class="grid-titulo">${escapar(i.descricao)}</div><div class="grid-subtitulo">${dataBr(i.data)} · ${escapar(i.tipo_nome || i.tipo)}${i.loja ? ` · ${escapar(i.loja)}` : ""}${i.portador_nome ? ` · ${escapar(i.portador_nome)}` : ""}</div>`,
            valorLinha(i.valor)));
        const ignoradas = dados.ignoradas.map((l) => linhaHtml(
            `<div class="grid-titulo text-muted">${escapar(l.descricao)}</div><div class="grid-subtitulo">${dataBr(l.data)}</div>`,
            `${valorLinha(l.valor)} <button type="button" class="btn btn-sm btn-light border ml-1 conf-voltar" data-linha="${l.id}" ${avisoPermissao("conferir") ? `data-sem-permissao="${escapar(avisoPermissao("conferir"))}"` : ""}>Voltar</button>`));
        $c.html(`${resumoHtml(dados)}
            ${aberta ? "" : '<div class="alert alert-light border py-2">A fatura está fechada: para lançar o que veio só no arquivo, reabra-a (sem pagamento) ou lance na fatura seguinte.</div>'}
            <div class="row">
                <div class="col-12 col-xl-6">
                    <h3 class="h6 mt-2">Só no arquivo <span class="badge badge-warning">${dados.so_arquivo.length}</span></h3>
                    ${dados.so_arquivo.length && aberta ? `<div class="d-flex flex-wrap mb-2" style="gap:.5rem">
                        <button type="button" class="btn btn-sm btn-primary" id="conf_lancar_marcados" ${avisoLancar ? `data-sem-permissao="${escapar(avisoLancar)}"` : ""}><i class="fas fa-plus mr-1"></i>Lançar marcados</button>
                        <button type="button" class="btn btn-sm btn-light border" id="conf_marcar_todos">Marcar todos</button></div>` : ""}
                    ${lista(soArquivo, "Nada: tudo o que está no arquivo foi encontrado no sistema.")}
                    <h3 class="h6 mt-3">Só no sistema <span class="badge badge-warning">${dados.so_sistema.length}</span></h3>
                    ${lista(soSistema, "Nada: tudo o que está na fatura do sistema veio no arquivo.")}
                </div>
                <div class="col-12 col-xl-6">
                    <h3 class="h6 mt-2">Conferidos <span class="badge badge-success">${dados.pares.length}</span></h3>
                    ${lista(conferidos, "Nenhum lançamento conferido.")}
                    ${ignoradas.length ? `<h3 class="h6 mt-3">Ignorados <span class="badge badge-light border">${ignoradas.length}</span></h3>${lista(ignoradas, "")}` : ""}
                </div>
            </div>`);
    }

    async function lancar(linhas) {
        const f = getFatura();
        const lancamentos = linhas.map((id) => {
            const [tipo, encargo] = String($c.find(`.conf-tipo[data-linha="${id}"]`).val() || "compra").split(":");
            const plano = $c.find(`.conf-plano[data-linha="${id}"]`).val();
            return { linha: Number(id), tipo, ...(encargo ? { encargo } : {}), ...(plano ? { plano: Number(plano) } : {}) };
        });
        const r = await api_requisicao("POST", `/cartao_corporativo/faturas/${f.id}/conferencia/lancar`, { lancamentos });
        const erros = (r.dados && r.dados.erros) || [];
        if (!r.ok && !(r.dados && r.dados.feitos)) return avisarErro(r, "Não foi possível lançar");
        const feitos = (r.dados && r.dados.feitos) || [];
        if (feitos.length) toastr["success"](`${feitos.length} lançamento(s) incluído(s) na fatura.`, "Sucesso");
        if (erros.length) {
            Swal.fire({ icon: "warning", title: feitos.length ? "Alguns não foram lançados" : "Nada foi lançado", html: `<ul class="text-left small mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
        }
        if (feitos.length && aoLancar) await aoLancar();
        await carregar();
    }

    async function ignorar(linhas, sim = true) {
        const f = getFatura();
        const r = await api_requisicao("POST", `/cartao_corporativo/faturas/${f.id}/conferencia/ignorar`, { linhas: linhas.map(Number), ignorar: sim });
        if (!r.ok) return avisarErro(r, "Não foi possível atualizar a linha");
        await carregar();
    }

    $c.on("click", ".conf-lancar", function () { lancar([$(this).data("linha")]); });
    $c.on("click", ".conf-ignorar", function () { ignorar([$(this).data("linha")], true); });
    $c.on("click", ".conf-voltar", function () { ignorar([$(this).data("linha")], false); });
    $c.on("click", "#conf_marcar_todos", () => $c.find(".conf-marcar:not(:disabled)").prop("checked", true));
    $c.on("click", "#conf_lancar_marcados", () => {
        const ids = $c.find(".conf-marcar:checked").map((_, el) => el.value).get();
        if (!ids.length) return Swal.fire({ icon: "info", title: "Marque as linhas", text: "Marque as linhas do arquivo que quer lançar na fatura." });
        return lancar(ids);
    });

    // Importar o arquivo: OFX ou CSV, lido no navegador e enviado em base64
    $("#btnImportarArquivo").on("click", () => $("#conf_arquivo").val("").trigger("click"));
    $("#conf_arquivo").on("change", function () {
        const arquivo = this.files && this.files[0];
        if (!arquivo) return;
        if (arquivo.size > 5 * 1024 * 1024) return Swal.fire({ icon: "warning", title: "Arquivo grande demais", text: "O arquivo da fatura pode ter até 5 MB." });
        const leitor = new FileReader();
        leitor.onload = async () => {
            const conteudo = String(leitor.result || "").replace(/^data:[^,]*,/, "");
            const f = getFatura();
            const r = await api_requisicao("POST", `/cartao_corporativo/faturas/${f.id}/conferencia`, { nome: arquivo.name, conteudo, inverter: $("#conf_inverter").is(":checked") });
            if (!r.ok) return avisarErro(r, "Não foi possível ler o arquivo");
            toastr["success"](`Arquivo importado: ${r.dados.conferencia.linhas} linhas.`, "Sucesso");
            dados = r.dados;
            await desenhar();
            document.getElementById("secao_conferencia").scrollIntoView({ behavior: "smooth", block: "start" });
        };
        leitor.readAsDataURL(arquivo);
    });

    return { carregar, desenhar };
}
