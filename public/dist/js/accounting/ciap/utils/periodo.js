import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { janela, falhou, tabela, escapar, moeda } from "../../../helpers/acoes_registro.js";

/*
 * CIAP do mês (GET /contabil_ciap/periodo): as parcelas de cada bem, o índice de participação das saídas e o crédito
 * que vai para a apuração do ICMS. Aberta pela tela do CIAP e pelo "Mais ações" do SPED Fiscal.
 *
 *   abrirPeriodo({ filial, ano, mes, empresas, gravarIndice })   sem filial/mês, a janela pede; gravarIndice mostra o
 *       botão que guarda o índice nas parcelas do mês ainda não usadas (399.03)
 */

const indiceBr = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 8, maximumFractionDigits: 8 });
const mesTexto = (a, m) => `${a}-${String(m).padStart(2, "0")}`;
const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const lista = (itens, cor, icone) => itens.map((t) => `<div class="alert alert-${cor} py-2 small mb-2"><i class="fas ${icone} mr-1"></i>${escapar(t.charAt(0).toUpperCase() + t.slice(1))}</div>`).join("");

function desenhar(d) {
    const i = d.indice;
    const c = i.classes;
    const foraDasTributadas = [["com ICMS retido por ST", c.st], ["diferidas ou suspensas", c.diferidas], ["isentas ou não tributadas", c.isentas], ["outras", c.outras]].filter(([, v]) => Number(v));
    return `
        ${lista(d.problemas || [], "danger", "fa-times-circle")}
        ${lista(d.avisos || [], "warning", "fa-exclamation-triangle")}
        <div class="row">
            <div class="col-12 col-lg-6"><section class="pd-secao"><h3>Índice de participação</h3>
                ${linha("Saídas tributadas", moeda(i.tributadas))}
                ${linha("Exportação", moeda(i.exportacao))}
                ${linha("Total das saídas, sem as devoluções", moeda(i.total))}
                ${linha("<b>Índice</b>", `<b>${indiceBr(i.indice)}</b>`)}
                ${foraDasTributadas.length ? `<div class="grid-subtitulo mt-2">Fora das tributadas: ${foraDasTributadas.map(([n, v]) => `${n} ${moeda(v)}`).join("; ")}.</div>` : ""}
            </section></div>
            <div class="col-12 col-lg-6"><section class="pd-secao"><h3>Crédito do mês</h3>
                ${linha("Soma das parcelas", moeda(d.total_parcelas))}
                ${linha("<b>Crédito a apropriar</b>", `<b>${moeda(d.apropriado)}</b>`)}
                ${linha("Código do ajuste na apuração", d.codigo_ajuste ? escapar(d.codigo_ajuste) : "Não informado")}
                <div class="grid-subtitulo mt-2">Soma das parcelas multiplicada pelo índice. O cálculo usa o espelho fiscal do mês.</div>
            </section></div>
        </div>
        ${tabela([["Bem"], ["Movimento"], ["Parcela"], ["Valor", true], ["Apropriado", true]], (d.parcelas || []).map((p) => `
            <tr><td><div class="grid-titulo">${escapar(p.produto_nome)}</div><div class="grid-subtitulo">${escapar(p.codigo_bem)} · NF ${escapar(p.numero_nf)}</div></td>
            <td>${escapar(p.tipo_nome)}${p.usada ? ' <span class="badge badge-success">Usada</span>' : ""}</td><td class="text-nowrap">${p.baixa ? "" : `${p.numero}/${p.total_parcelas}`}</td>
            <td class="text-right text-nowrap grid-numero">${p.baixa ? "" : moeda(p.valor)}</td><td class="text-right text-nowrap grid-numero">${p.baixa ? "" : moeda(p.apropriado)}</td></tr>`),
        "Nenhum bem com crédito tem parcela neste mês.")}`;
}

export function abrirPeriodo({ filial, ano, mes, empresas = [], gravarIndice = false, aoGravar = null }) {
    const hoje = new Date();
    const anterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
    const atual = { filial: filial || (empresas[0] && empresas[0].valor) || "", mes: ano ? mesTexto(ano, mes) : mesTexto(anterior.getFullYear(), anterior.getMonth() + 1) };
    const $m = janela("CIAP do mês", empresas.length ? "Parcelas, índice de participação e crédito" : "");
    const $corpo = $m.find(".modal-body");
    let pedido = 0;

    async function carregar() {
        const este = ++pedido;
        const $destino = $m.find(".ciap-periodo");
        $destino.html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Calculando…</div>');
        const q = new URLSearchParams({ filial: atual.filial, ano: atual.mes.slice(0, 4), mes: Number(atual.mes.slice(5, 7)) });
        const r = await api_requisicao("GET", `/contabil_ciap/periodo?${q}`);
        if (este !== pedido) return;
        if (!r.ok) { $destino.html('<div class="modal-body p-0"></div>'); falhou($destino, r); return; }
        $destino.html(desenhar(r.dados));
        $m.find(".ciap-gravar").prop("disabled", !(r.dados.parcelas || []).some((p) => !p.baixa && !p.usada));
    }

    if (empresas.length) {
        $corpo.html(`
            <div class="row">
                <div class="col-7 col-md-6"><div class="form-group"><label for="periodo_filial">Empresa</label><select id="periodo_filial" class="form-control">${empresas.map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join("")}</select></div></div>
                <div class="col-5 col-md-3"><div class="form-group"><label for="periodo_mes">Mês</label><input type="month" id="periodo_mes" class="form-control" min="2009-01" max="2099-12"></div></div>
            </div><div class="ciap-periodo"></div>`);
        $m.find("#periodo_filial").val(String(atual.filial)).on("change", function () { atual.filial = this.value; carregar(); });
        $m.find("#periodo_mes").val(atual.mes).on("change", function () { if (/^\d{4}-\d{2}$/.test(this.value)) { atual.mes = this.value; carregar(); } });
    } else {
        $m.find(".modal-title").text(`CIAP parcelas do período ${atual.mes.slice(5)}/${atual.mes.slice(0, 4)}`);
        $corpo.html('<div class="ciap-periodo"></div>');
    }

    if (gravarIndice) {
        const aviso = avisoPermissao("indice");
        $m.find(".modal-footer").append(`<button type="button" class="btn btn-primary ciap-gravar" disabled title="Guarda o índice e os totais nas parcelas do mês ainda não usadas em SPED" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""}>Gravar o índice nas parcelas</button>`);
        $m.find(".ciap-gravar").on("click", async function () {
            if (this.hasAttribute("data-sem-permissao")) return;
            const r = await api_requisicao("POST", "/contabil_ciap/indice", { filial: Number(atual.filial), ano: Number(atual.mes.slice(0, 4)), mes: Number(atual.mes.slice(5, 7)) });
            if (!r.ok) { avisarErroApi(r, "Não foi possível gravar o índice"); return; }
            toastr["success"](r.dados.message);
            if (aoGravar) aoGravar();
        });
    }
    carregar();
}
