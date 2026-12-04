import { avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, base, janela, consultar, falhou, tabela } from "../../../helpers/acoes_registro.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";

/*
 * Laudo técnico da ordem de serviço e janelas de produtos e serviços do registro ("Mais ações" e prévia de
 * Vendas > Ordens de serviço e Pedidos), como o menu da consulta de orçamentos/OS do SAX desktop (ORCAMENTOS.pas,
 * LaudoTecnico.pas, ProdOrca.pas e ItensPedido.pas), pela API /pedidos_venda/:id/laudo e /pedidos_venda/:id/itens.
 * As fotos gravam na hora (como as do produto); a API decide se ficam no banco ou na pasta de fotos (parâmetro do
 * sistema) e informa em situacao_fotos. As imagens exigem o token, então são lidas por fetch e mostradas como blob.
 */

const headersArquivo = () => ({ "token-api-sax": window.headers["token-api-sax"], "x-access-token": window.headers["x-access-token"], ...(window.headers["x-empresa"] ? { "x-empresa": window.headers["x-empresa"] } : {}) });

async function requisitar(metodo, caminho, corpo) {
    const json = corpo !== undefined && !(corpo instanceof FormData);
    try {
        const resposta = await fetch(window.api_url + caminho, {
            method: metodo, headers: json ? { ...headersArquivo(), "Content-Type": "application/json" } : headersArquivo(),
            body: corpo === undefined ? undefined : json ? JSON.stringify(corpo) : corpo,
        });
        const dados = await resposta.json().catch(() => null);
        return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && (dados.message || dados.erro)) || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "" };
    }
}

/** Mostra a imagem da foto (com o token) em cada <img data-foto-url>; libera os blobs ao fechar a janela. */
function carregarImagens($m) {
    const urls = $m.data("blobs") || [];
    $m.find("img[data-foto-url]").each(async function () {
        const img = this;
        const url = img.getAttribute("data-foto-url");
        img.removeAttribute("data-foto-url");
        try {
            const r = await fetch(window.api_url + url, { headers: headersArquivo() });
            if (!r.ok) throw new Error(String(r.status));
            const blob = URL.createObjectURL(await r.blob());
            urls.push(blob);
            img.src = blob;
            $(img).closest("a").attr("href", blob);
        } catch (e) {
            $(img).replaceWith('<div class="text-muted small py-4 text-center">Imagem não encontrada</div>');
        }
    });
    $m.data("blobs", urls);
}

const hoje = () => new Date().toISOString().slice(0, 10);
const agoraHora = () => new Date().toTimeString().slice(0, 5);

/** Janela do laudo técnico (017.44 ver; gravar 017.45 e relatório 017.46 conforme as permissões que a API devolve). */
export async function laudoTecnico(codigo, aoConcluir = () => {}) {
    const $m = janela("Laudo técnico", `Registro ${escapar(codigo)}`, "modal-lg");
    $m.on("hidden.bs.modal", () => ($m.data("blobs") || []).forEach((u) => URL.revokeObjectURL(u)));
    let d;
    try { d = await consultar(`/pedidos_venda/${encodeURIComponent(codigo)}/laudo`); } catch (r) { return falhou($m, r); }

    const reg = d.registro;
    const gravar = d.permissoes.gravar;
    const l = d.laudo || {
        tecnico: reg.tecnico_execucao, tecnico_nome: reg.tecnico_execucao_nome || "", data: hoje(), hora: agoraHora(), descricao: "",
    };
    let tecnico = l.tecnico ? { codigo: l.tecnico, nome: l.tecnico_nome } : null;
    let fotos = d.fotos;
    let salvo = !!d.laudo;
    const desabilitar = gravar ? "" : "disabled";

    $m.find(".modal-title").text(`Laudo técnico · ${reg.entidade} ${reg.codigo}`);
    $m.find(".grid-subtitulo").first().text([reg.cliente_nome, reg.empresa].filter(Boolean).join(" · "));
    $m.find(".modal-body").html(`
        ${gravar ? "" : `<div class="alert alert-light border small"><a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(d.avisos.gravar)}"><i class="fas fa-lock mr-1"></i>Somente consulta: sem permissão para gravar o laudo</a></div>`}
        ${d.laudo ? "" : '<p class="text-muted small laudo-sem">Esta OS ainda não tem laudo. Preencha e grave para incluir as fotos.</p>'}
        <form class="laudo-form" novalidate>
            <div class="form-row">
                <div class="form-group col-md-6">
                    <label for="laudo_tecnico" class="obrigatorio">Técnico</label>
                    <div class="input-group">
                        <input type="text" id="laudo_tecnico" class="form-control" readonly value="${tecnico ? escapar(textoColaborador(tecnico)) : ""}" placeholder="Escolha o técnico">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary laudo-buscar-tecnico" ${desabilitar} aria-label="Buscar técnico"><i class="fas fa-search"></i></button></div>
                    </div>
                </div>
                <div class="form-group col-6 col-md-3">
                    <label for="laudo_data" class="obrigatorio">Data</label>
                    <input type="date" id="laudo_data" class="form-control" value="${escapar(l.data || "")}" ${desabilitar}>
                </div>
                <div class="form-group col-6 col-md-3">
                    <label for="laudo_hora" class="obrigatorio">Hora</label>
                    <input type="time" id="laudo_hora" class="form-control" value="${escapar(l.hora || "")}" ${desabilitar}>
                </div>
            </div>
            <div class="form-group">
                <label for="laudo_descricao">Laudo</label>
                <textarea id="laudo_descricao" class="form-control" rows="8" ${desabilitar} placeholder="Diagnóstico, defeitos encontrados, testes feitos e recomendações">${escapar(l.descricao || "")}</textarea>
            </div>
        </form>
        <div class="d-flex flex-wrap justify-content-between align-items-center mt-3" style="gap:.5rem">
            <h6 class="text-muted text-uppercase small mb-0">Fotos do laudo <span class="laudo-qtde-fotos"></span></h6>
            ${gravar ? `<div><input type="file" class="d-none laudo-arquivo" multiple accept="${escapar(d.situacao_fotos.accept || "image/jpeg")}">
                <button type="button" class="btn btn-outline-secondary btn-sm laudo-incluir-foto"><i class="fas fa-camera mr-1"></i>Adicionar fotos</button></div>` : ""}
        </div>
        <p class="ajuda small text-muted mb-1">${escapar(d.situacao_fotos.texto || "")} Formatos: ${escapar(d.situacao_fotos.formatos || "JPG")}, até 5 MB cada.</p>
        ${d.situacao_fotos.aviso ? `<div class="alert alert-warning small py-2">${escapar(d.situacao_fotos.aviso)}</div>` : ""}
        <div class="laudo-fotos d-flex flex-wrap mt-2" style="gap:.75rem"></div>`);

    const rodape = [];
    rodape.push(d.permissoes.imprimir
        ? `<a class="btn btn-outline-secondary mr-auto laudo-imprimir" href="${base()}/general/sales/laudo/pdf/${encodeURIComponent(codigo)}" target="_blank" rel="noopener"><i class="fas fa-file-pdf mr-1"></i>Relatório (PDF)</a>`
        : `<a class="btn btn-outline-secondary mr-auto" href="#" data-sem-permissao="${escapar(d.avisos.imprimir)}"><i class="fas fa-file-pdf mr-1"></i>Relatório (PDF)</a>`);
    rodape.push(gravar
        ? '<button type="button" class="btn btn-primary laudo-gravar"><i class="fas fa-save mr-1"></i>Gravar laudo</button>'
        : `<button type="button" class="btn btn-primary" data-sem-permissao="${escapar(d.avisos.gravar)}"><i class="fas fa-lock mr-1"></i>Gravar laudo</button>`);
    $m.find(".modal-footer").prepend(rodape.join(""));

    function desenharFotos() {
        $m.find(".laudo-qtde-fotos").text(fotos.length ? `(${fotos.length})` : "");
        const urlBase = `/pedidos_venda/${encodeURIComponent(codigo)}/laudo/fotos`;
        $m.find(".laudo-fotos").html(fotos.length ? fotos.map((f, i) => `
            <figure class="laudo-foto border rounded p-2 mb-0" data-codigo="${f.codigo}" style="width:180px">
                <a href="#" target="_blank" rel="noopener"${f.arquivo ? ` title="Arquivo na pasta de fotos: ${escapar(f.arquivo)}"` : ""}>
                    <img data-foto-url="${urlBase}/${f.codigo}/imagem?largura=360" alt="${escapar(f.descricao || "Foto do laudo")}" class="img-fluid rounded" style="height:120px;width:100%;object-fit:cover;background:#f1f4f8">
                </a>
                <figcaption class="mt-1">
                    <input type="text" class="form-control form-control-sm laudo-foto-descricao" maxlength="${d.descricao_foto_max}" value="${escapar(f.descricao)}" ${desabilitar} aria-label="Descrição da foto ${i + 1}">
                    ${gravar ? `<div class="d-flex justify-content-between mt-1">
                        <span>${i ? '<button type="button" class="btn btn-link btn-sm p-0 laudo-foto-subir" title="Mover para antes"><i class="fas fa-arrow-left"></i></button>' : ""}
                        ${i < fotos.length - 1 ? '<button type="button" class="btn btn-link btn-sm p-0 ml-2 laudo-foto-descer" title="Mover para depois"><i class="fas fa-arrow-right"></i></button>' : ""}</span>
                        <button type="button" class="btn btn-link btn-sm text-danger p-0 laudo-foto-remover" title="Remover foto"><i class="fas fa-trash-alt"></i></button>
                    </div>` : ""}
                </figcaption>
            </figure>`).join("") : '<p class="text-muted mb-0">Nenhuma foto.</p>');
        carregarImagens($m);
    }
    desenharFotos();

    const aplicar = async (r, titulo) => {
        if (!r.ok) { await avisarErroApi(r, titulo); return false; }
        fotos = (r.dados && r.dados.data) || fotos;
        desenharFotos();
        return true;
    };

    $m.on("click", ".laudo-buscar-tecnico", () => buscarColaborador({
        titulo: "Técnico do laudo",
        aoSelecionar: (r) => { tecnico = r; $m.find("#laudo_tecnico").val(textoColaborador(r)); },
    }));

    $m.on("click", ".laudo-gravar", async function () {
        const corpo = {
            tecnico: tecnico ? tecnico.codigo : 0,
            data: $m.find("#laudo_data").val(),
            hora: $m.find("#laudo_hora").val(),
            descricao: $m.find("#laudo_descricao").val(),
        };
        const pendentes = [];
        if (!corpo.tecnico) pendentes.push(["#laudo_tecnico", "Técnico"]);
        if (!corpo.data) pendentes.push(["#laudo_data", "Data"]);
        if (!corpo.hora) pendentes.push(["#laudo_hora", "Hora"]);
        if (pendentes.length) {
            await Swal.fire({ icon: "warning", title: "Preencha os campos obrigatórios", html: pendentes.map(([, n]) => escapar(n)).join("<br>"), confirmButtonColor: "#1e1d3f" });
            $m.find(pendentes[0][0]).trigger("focus");
            return;
        }
        $(this).prop("disabled", true);
        const r = await requisitar("PUT", `/pedidos_venda/${encodeURIComponent(codigo)}/laudo`, corpo);
        $(this).prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível gravar o laudo");
        salvo = true;
        toastr["success"](r.mensagem || "Laudo gravado.", "Sucesso");
        $m.find(".laudo-sem").remove();
        aoConcluir();
    });

    $m.on("click", ".laudo-incluir-foto", () => {
        if (!salvo) return Swal.fire({ icon: "info", title: "Grave o laudo primeiro", text: "As fotos entram depois que o laudo estiver gravado.", confirmButtonColor: "#1e1d3f" });
        $m.find(".laudo-arquivo").trigger("click");
    });
    $m.on("change", ".laudo-arquivo", async function () {
        const $b = $m.find(".laudo-incluir-foto");
        for (const arquivo of Array.from(this.files || [])) {
            if (arquivo.size > 5 * 1024 * 1024) { toastr["warning"](`${arquivo.name}: a foto deve ter até 5 MB.`); continue; }
            const form = new FormData();
            form.append("foto", arquivo);
            $b.prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Enviando...');
            await aplicar(await requisitar("POST", `/pedidos_venda/${encodeURIComponent(codigo)}/laudo/fotos`, form), "Não foi possível incluir a foto");
        }
        $b.prop("disabled", false).html('<i class="fas fa-camera mr-1"></i>Adicionar fotos');
        this.value = "";
        aoConcluir();
    });

    const fotoDe = (el) => Number($(el).closest(".laudo-foto").data("codigo"));
    $m.on("change", ".laudo-foto-descricao", async function () {
        if (await aplicar(await requisitar("PUT", `/pedidos_venda/${encodeURIComponent(codigo)}/laudo/fotos/${fotoDe(this)}`, { descricao: $(this).val() }), "Não foi possível alterar a foto")) {
            toastr["success"]("Descrição da foto gravada.");
        }
    });
    const mover = async (el, passo) => {
        const ordem = fotos.map((f) => f.codigo);
        const i = ordem.indexOf(fotoDe(el));
        const j = i + passo;
        if (i < 0 || j < 0 || j >= ordem.length) return;
        [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
        await aplicar(await requisitar("PUT", `/pedidos_venda/${encodeURIComponent(codigo)}/laudo/fotos/ordem`, { ordem }), "Não foi possível mudar a ordem das fotos");
    };
    $m.on("click", ".laudo-foto-subir", function () { mover(this, -1); });
    $m.on("click", ".laudo-foto-descer", function () { mover(this, 1); });
    $m.on("click", ".laudo-foto-remover", async function () {
        const id = fotoDe(this);
        const ok = await Swal.fire({ icon: "question", title: "Remover a foto do laudo?", showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#d33" });
        if (ok.isConfirmed && await aplicar(await requisitar("DELETE", `/pedidos_venda/${encodeURIComponent(codigo)}/laudo/fotos/${id}`), "Não foi possível remover a foto")) aoConcluir();
    });
}

const qtd = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });

/** Janela "Produtos" ou "Serviços" do registro (todos os itens, como no desktop). */
export async function itensVenda(codigo, tipo) {
    const servicos = tipo === "servicos";
    const $m = janela(servicos ? "Serviços" : "Produtos", `Registro ${escapar(codigo)}`, "modal-xl");
    let d;
    try { d = await consultar(`/pedidos_venda/${encodeURIComponent(codigo)}/itens?tipo=${servicos ? "servicos" : "produtos"}`); } catch (r) { return falhou($m, r); }
    $m.find(".modal-title").text(`${servicos ? "Serviços" : "Produtos"} · ${d.registro.entidade} ${d.registro.codigo}`);
    $m.find(".grid-subtitulo").first().text(`${d.itens.length} ${servicos ? "serviço(s)" : "produto(s)"} · total ${moeda(d.total)}`);
    const nome = (i) => `<div class="grid-titulo">${escapar(i.descricao || `Item ${i.codigo}`)}</div><div class="grid-subtitulo">Código ${escapar(i.codigo)}${i.complemento ? ` · ${escapar(i.complemento)}` : ""}</div>`;
    let cab;
    let linhas;
    if (servicos) {
        cab = [["#"], ["Serviço"], ["Qtde", 1], ["Unitário", 1], ["Desconto", 1], ["Total", 1], ["Executado", 1], ["Faturado", 1]];
        linhas = d.itens.map((i) => `<tr><td class="grid-numero">${i.sequencia}</td><td>${nome(i)}</td><td class="text-right grid-numero">${qtd(i.quantidade)}</td>
            <td class="text-right grid-numero">${moeda(i.unitario)}</td><td class="text-right grid-numero">${moeda(i.desconto)}</td><td class="text-right grid-numero">${moeda(i.total)}</td>
            <td class="text-right grid-numero">${qtd(i.executado)}</td><td class="text-right grid-numero">${qtd(i.faturado)}</td></tr>`);
    } else {
        cab = [["#"], ["Produto"], ["Un."], ["Qtde", 1], ["Unitário", 1], ["Total", 1], ["Separado", 1], ["Faturado", 1], ["Pendente", 1],
            ...(d.com_estoque ? [["Estoque", 1], ["Disponível", 1]] : [])];
        linhas = d.itens.map((i) => {
            const falta = d.com_estoque && i.disponivel < i.pendente;
            return `<tr><td class="grid-numero">${i.sequencia}</td><td>${nome(i)}</td><td>${escapar(i.unidade || "")}</td><td class="text-right grid-numero">${qtd(i.quantidade)}</td>
            <td class="text-right grid-numero">${moeda(i.unitario)}</td><td class="text-right grid-numero">${moeda(i.total)}</td><td class="text-right grid-numero">${qtd(i.separado)}</td>
            <td class="text-right grid-numero">${qtd(i.faturado)}</td><td class="text-right grid-numero">${qtd(i.pendente)}</td>
            ${d.com_estoque ? `<td class="text-right grid-numero">${qtd(i.estoque_atual)}</td><td class="text-right grid-numero ${falta ? "text-danger font-weight-bold" : ""}"${falta ? ' title="Disponível menor que o pendente"' : ""}>${qtd(i.disponivel)}</td>` : ""}</tr>`;
        });
    }
    $m.find(".modal-body").html(`${tabela(cab, linhas, servicos ? "Nenhum serviço neste registro." : "Nenhum produto neste registro.")}
        ${d.com_estoque ? '<p class="small text-muted mt-2 mb-0">Estoque e disponível no setor de cada item, pela fórmula do estoque real dos parâmetros do sistema (na OS, o já separado volta ao disponível).</p>' : ""}`);
}

