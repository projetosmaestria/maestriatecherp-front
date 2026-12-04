import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { avisarErroEtiquetas } from "../../../helpers/etiquetas.js";

/*
 * Exportar e importar a configuração dos modelos de etiqueta para outra base de cliente (arquivo .json).
 * API: GET /etiquetas/modelos/exportar (085.01) e POST /etiquetas/modelos/importar (085.02, simular = prévia);
 * formato do arquivo em api/docs/etiquetas/02_fase1_api.md (seção 3.1). Importar cria sempre modelos novos.
 */

export const MAX_BYTES = 2 * 1024 * 1024;
export const MAX_MODELOS = 50;

const slug = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "modelo";
const p2 = (n) => String(n).padStart(2, "0");

function nomeArquivo(env) {
    const lista = env.modelos || [];
    if (lista.length === 1) return `etiqueta-${slug(lista[0].nome)}.json`;
    const d = new Date();
    return `etiquetas-${lista.length}-modelos-${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.json`;
}

function baixar(conteudo, nome) {
    const url = URL.createObjectURL(new Blob([conteudo], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Baixa o arquivo com a configuração: `ids` (selecionados / um modelo) ou, sem ids, os modelos dos `filtros` da listagem.
 */
export async function exportarConfiguracao({ ids = [], filtros = null } = {}) {
    if (ids.length > MAX_MODELOS) {
        return Swal.fire({ icon: "warning", title: "Muitos modelos", text: `O arquivo leva no máximo ${MAX_MODELOS} modelos por vez (${ids.length} selecionados). Desmarque alguns e exporte em partes.`, confirmButtonColor: "#1e1d3f" });
    }
    const params = new URLSearchParams(ids.length ? { ids: ids.join(",") } : Object.fromEntries(Object.entries(filtros || {}).filter(([, v]) => v !== undefined && v !== null)));
    const r = await api_requisicao("GET", `/etiquetas/modelos/exportar?${params}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível exportar a configuração");
    const env = r.dados;
    // Legível (indentado); se passar do limite da importação, sai compacto
    let conteudo = JSON.stringify(env, null, 2);
    if (new Blob([conteudo]).size > MAX_BYTES) conteudo = JSON.stringify(env);
    if (new Blob([conteudo]).size > MAX_BYTES) {
        return Swal.fire({ icon: "warning", title: "Arquivo grande demais", text: `Estes modelos somam mais de 2 MB (imagens incluídas) e o arquivo não poderia ser importado. Exporte menos modelos por vez.`, confirmButtonColor: "#1e1d3f" });
    }
    baixar(conteudo, nomeArquivo(env));
    const qtd = (env.modelos || []).length;
    toastr["success"](`${qtd === 1 ? "Configuração do modelo exportada" : `Configuração de ${qtd} modelos exportada`}. Em outra base, use "Importar configuração" em Parâmetros > Configurações de etiquetas.`, "Arquivo gerado");
    return true;
}

// ------------------------------------------------------------------ importação

function escolherArquivo() {
    return new Promise((resolve) => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".json,application/json";
        input.addEventListener("change", () => resolve(input.files && input.files[0] ? input.files[0] : null));
        input.click();
    });
}

const lista = (itens, classe) => (itens && itens.length ? `<ul class="mb-0 pl-3 small ${classe}">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` : "");

function selo(m) {
    if (m.situacao !== "criar") return `<span class="badge badge-danger">Recusado</span>`;
    if (m.renomeado) return `<span class="badge badge-warning">Novo, com outro nome</span>`;
    return `<span class="badge badge-success">Novo</span>`;
}

function cartao(m, { link = false } = {}) {
    const nome = link && m.id
        ? `<a href="${base()}/param/label_models/view/${encodeURIComponent(m.id)}" target="_blank" rel="noopener">${escapar(m.nome)} <i class="fas fa-external-link-alt small"></i></a>`
        : escapar(m.nome || m.nome_original || `Modelo ${m.indice}`);
    const detalhes = [m.origem_rotulo, m.tamanho, m.gabarito_nome, m.elementos ? `${m.elementos} elemento${m.elementos === 1 ? "" : "s"}` : "", m.imagens ? `${m.imagens} imagem${m.imagens === 1 ? "" : "ns"} no arquivo` : ""].filter(Boolean).map(escapar).join(" · ");
    return `
        <div class="border rounded p-2 mb-2 text-left">
            <div class="d-flex justify-content-between align-items-start" style="gap:8px">
                <div style="min-width:0"><div class="grid-titulo" style="word-break:break-word">${nome}</div>
                ${m.renomeado && m.nome_original ? `<div class="grid-subtitulo">No arquivo: ${escapar(m.nome_original)}</div>` : ""}
                <div class="grid-subtitulo">${detalhes}</div></div>
                <div class="text-nowrap">${selo(m)}</div>
            </div>
            ${lista(m.problemas, "text-danger mt-1")}
            ${lista((m.avisos || []).filter((a) => !/^Já existe um modelo/.test(a)), "text-muted mt-1")}
        </div>`;
}

const dataHora = (t) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(t || "")) ? `${t.slice(8, 10)}/${t.slice(5, 7)}/${t.slice(0, 4)} ${t.slice(11, 16)}` : "");

/** Escolhe o arquivo, mostra a prévia do que será importado e, confirmada, cria os modelos. aoConcluir() recarrega a grid. */
export async function importarConfiguracao({ aoConcluir } = {}) {
    const arquivo = await escolherArquivo();
    if (!arquivo) return;
    const aviso = (texto) => Swal.fire({ icon: "warning", title: "Não foi possível importar", text: texto, confirmButtonColor: "#1e1d3f" });
    if (!/\.json$/i.test(arquivo.name)) return aviso("Escolha o arquivo .json gerado por \"Exportar configuração\" no Maestria ERP.");
    if (arquivo.size > MAX_BYTES) return aviso(`O arquivo tem ${(arquivo.size / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB; o limite é 2 MB. Exporte menos modelos por vez.`);
    let conteudo;
    try {
        conteudo = JSON.parse(await arquivo.text());
    } catch (e) {
        return aviso("O arquivo não é um JSON válido (ele pode ter sido alterado ou estar incompleto). Exporte de novo na base de origem.");
    }
    const corpo = { arquivo: conteudo, nome_arquivo: arquivo.name, bytes: arquivo.size };
    const previa = await api_requisicao("POST", "/etiquetas/modelos/importar", { ...corpo, simular: true });
    if (!previa.ok) return avisarErroEtiquetas(previa, "Não foi possível importar");

    const a = previa.dados;
    const exportado = dataHora(a.arquivo && a.arquivo.exportado_em);
    const resumo = [
        `${a.validos} ${a.validos === 1 ? "modelo será criado" : "modelos serão criados"}`,
        a.renomeados ? `${a.renomeados} com outro nome (já existe um com o mesmo nome)` : "",
        a.recusados ? `${a.recusados} ${a.recusados === 1 ? "recusado" : "recusados"} (veja o motivo)` : "",
    ].filter(Boolean).join(" · ");
    const confirmar = await Swal.fire({
        title: "Importar configuração",
        width: 720,
        html: `
            <p class="small text-muted text-left mb-2"><i class="fas fa-file-code mr-1"></i>${escapar(arquivo.name)}${exportado ? ` · exportado em ${escapar(exportado)}` : ""} · ${a.total} ${a.total === 1 ? "modelo" : "modelos"} no arquivo</p>
            <p class="text-left mb-2"><b>${escapar(resumo)}</b></p>
            <div style="max-height:50vh;overflow:auto">${a.modelos.map((m) => cartao(m)).join("")}</div>
            <p class="small text-muted text-left mt-2 mb-0">Os modelos entram como <b>novos</b>, ativos, sem ser padrão e para todas as empresas. Nenhum modelo existente é alterado.</p>`,
        showCancelButton: a.validos > 0,
        showConfirmButton: true,
        confirmButtonText: a.validos > 0 ? `Importar ${a.validos === 1 ? "1 modelo" : `${a.validos} modelos`}` : "Fechar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#1e1d3f",
        focusConfirm: false,
    });
    if (!confirmar.isConfirmed || !a.validos) return;

    const r = await api_requisicao("POST", "/etiquetas/modelos/importar", corpo);
    if (!r.ok) return avisarErroEtiquetas(r, "Não foi possível importar");
    const d = r.dados;
    const criados = d.modelos.filter((m) => m.situacao === "criar");
    const recusados = d.modelos.filter((m) => m.situacao !== "criar");
    if (aoConcluir) aoConcluir();
    await Swal.fire({
        icon: recusados.length ? "warning" : "success",
        title: "Importação concluída",
        width: 720,
        html: `
            <p class="text-left mb-2"><b>${d.criados} ${d.criados === 1 ? "modelo criado" : "modelos criados"}</b>${d.renomeados ? ` · ${d.renomeados} com outro nome` : ""}${recusados.length ? ` · ${recusados.length} ${recusados.length === 1 ? "recusado" : "recusados"}` : ""}</p>
            <div style="max-height:50vh;overflow:auto">${criados.map((m) => cartao(m, { link: true })).join("")}${recusados.map((m) => cartao(m)).join("")}</div>
            <p class="small text-muted text-left mt-2 mb-0">Confira cada modelo com "Pré-visualizar PDF" e a folha de calibração antes de imprimir: a impressora desta base pode precisar de outro ajuste X/Y.</p>`,
        confirmButtonText: "Fechar",
        confirmButtonColor: "#1e1d3f",
    });
}
