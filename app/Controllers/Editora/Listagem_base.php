<?php

namespace App\Controllers\Editora;

use App\Libraries\Exportacao;

/**
 * Base das listagens da Editora (contratos, apurações e comissões): exportação em XLSX, CSV e PDF com os filtros, as
 * colunas e a ordem da grid (public/dist/js/editora/listagem.js).
 */
abstract class Listagem_base extends Editora_base
{
    /** Permissão da exportação e dos relatórios. */
    protected const PERMISSAO_RELATORIO = '';
    /** Rota da listagem na API e catálogo das colunas (/grid_preferencia/<GRADE>). */
    protected const ROTA = '';
    protected const GRADE = '';
    protected const COLUNAS = '';
    protected const FILTROS = [];
    protected const ARQUIVO = '';

    /** Tipos de coluna próprios da tela => fn($coluna) [[cabeçalho, fn($registro), texto?], ...] (Exportacao::linhasDasColunas). */
    abstract protected function desenhos(): array;

    abstract protected function pdf(Exportacao $exportacao, string $arquivo, object $dados, string $filtros);

    protected function contexto(): array
    {
        return ['aviso_exportar' => bloqueio_permissao(static::PERMISSAO_RELATORIO)];
    }

    /** GET editora/<PAGINA>/exportar/{csv|xlsx|pdf}?<filtros da API>&colunas=&ordem=&direcao=&filtros_texto= */
    public function exportar($formato = 'xlsx')
    {
        $formato = $this->prepararExportacao($formato);
        foreach ([static::PERMISSAO, static::PERMISSAO_RELATORIO] as $permissao) {
            if ($negado = sem_permissao($permissao)) {
                return $negado;
            }
        }
        [$dados, $recusa] = $this->consultarApi(static::ROTA . '/', $this->consulta());
        if ($recusa) {
            return $recusa;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = static::ARQUIVO . '-' . date('Ymd-Hi');
        $filtros = $this->textoDosFiltros();
        if ($formato === 'pdf') {
            return $this->recusarPdfGrande((int) $dados->total) ?? $this->pdf($exportacao, $arquivo, $dados, $filtros);
        }
        $linhas = $exportacao->linhasDasColunas(static::GRADE, explode(',', $this->colunas()), $dados->data, $colunasTexto, $this->desenhos());
        if (!$linhas) {
            return $this->recusar(502, self::TEXTO_FALHA);
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, static::TITULO, $linhas, $filtros, $colunasTexto);
    }

    /** Colunas pedidas pela tela (só letras minúsculas e "_") ou as padrão. */
    private function colunas(): string
    {
        $colunas = (string) $this->request->getGet('colunas');
        return preg_match('/^[a-z_]+(,[a-z_]+)*$/', $colunas) ? $colunas : static::COLUNAS;
    }

    private function consulta(): array
    {
        $consulta = $this->filtrosDaUrl(static::FILTROS);
        $ordem = (string) $this->request->getGet('ordem');
        if (preg_match('/^[a-z_]+$/', $ordem)) {
            $consulta['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc']]);
        }
        return $consulta + ['colunas' => $this->colunas(), 'offset' => 0, 'limit' => -1];
    }
}
