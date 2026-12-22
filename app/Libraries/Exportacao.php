<?php

namespace App\Libraries;

use Dompdf\Dompdf;
use Dompdf\Options;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

/**
 * Exportação padrão das listagens (menu "Exportar": XLSX, CSV e relatório em PDF).
 *
 * $linhas é sempre uma lista de linhas com a primeira sendo o cabeçalho. O PDF usa
 * app/Views/includes/relatorio_pdf.php (cabeçalho com logo e dados da empresa, filtros,
 * tabela e numeração de páginas). Referência de uso: App\Controllers\General\Status::exportar().
 */
class Exportacao
{
    private $curl;
    // Caminho do arquivo quando a exportação é gravada em disco (relatórios gerados em segundo plano)
    private ?string $destino = null;
    // Exportação de listagem em segundo plano (Notificacoes::processarExportacao): o método exportar() da tela roda
    // como sempre e a próxima Exportacao criada grava o arquivo aqui em vez de responder ao navegador
    public static ?string $destinoPadrao = null;

    public function __construct($curl)
    {
        $this->curl = $curl;
        $this->destino = self::$destinoPadrao;
    }

    /** Grava o próximo csv()/xlsx()/pdf() em $caminho (em vez de responder ao navegador), que é devolvido. */
    public function gravarEm(string $caminho): self
    {
        $this->destino = $caminho;
        return $this;
    }

    private function entregar(string $nome, string $conteudo, string $tipo, bool $abrirNoNavegador = false)
    {
        if ($this->destino !== null) {
            file_put_contents($this->destino, $conteudo);
            return $this->destino;
        }
        if ($abrirNoNavegador) {
            return service('response')->setContentType($tipo)
                ->setHeader('Content-Disposition', 'inline; filename="' . $nome . '"')
                ->setBody($conteudo);
        }
        return service('response')->download($nome, $conteudo)->setContentType($tipo);
    }

    public function csv(string $arquivo, array $linhas)
    {
        $saida = fopen('php://temp', 'r+');
        fwrite($saida, "\xEF\xBB\xBF"); // BOM: o Excel abre os acentos corretamente
        // Separador ";" e decimal com vírgula, como o Excel em português espera
        $decimal = fn($v) => is_float($v) ? rtrim(rtrim(number_format($v, 7, ',', ''), '0'), ',') : $v;
        foreach ($linhas as $linha) {
            fputcsv($saida, array_map($decimal, $linha), ';');
        }
        rewind($saida);
        $conteudo = stream_get_contents($saida);
        fclose($saida);

        return $this->entregar($arquivo . '.csv', $conteudo, 'text/csv; charset=UTF-8');
    }

    /**
     * @param int[] $colunasTexto colunas (a partir de 1) gravadas como texto, para não perder zeros à esquerda
     */
    public function xlsx(string $arquivo, string $titulo, array $linhas, string $filtros = '', array $colunasTexto = [], string $congelar = 'B2')
    {
        return $this->xlsxAbas($arquivo, $titulo, [$titulo => ['linhas' => $linhas, 'texto' => $colunasTexto, 'congelar' => $congelar]], $filtros);
    }

    /**
     * Planilha com mais de uma aba no mesmo padrão do xlsx() (cabeçalho, filtro automático, painel congelado).
     * $abas: [título da aba => ['linhas' => [...], 'texto' => [colunas texto], 'congelar' => 'B2']], na ordem.
     */
    public function xlsxAbas(string $arquivo, string $titulo, array $abas, string $filtros = '')
    {
        $planilha = new Spreadsheet();
        $planilha->getProperties()->setTitle($titulo)->setDescription($filtros ? 'Filtros: ' . $filtros : '');
        $primeira = true;
        foreach ($abas as $nome => $dados) {
            $aba = $primeira ? $planilha->getActiveSheet() : $planilha->createSheet();
            $primeira = false;
            // O Excel não aceita * : / \ ? [ ] no nome da aba (ex.: "Resumo por cliente/fornecedor")
            $aba->setTitle(mb_substr(trim(preg_replace('/[*:\/\\\\?\[\]]/', '-', (string) $nome), "' "), 0, 31) ?: 'Planilha');
            $linhas = $dados['linhas'] ?? [];
            $colunasTexto = $dados['texto'] ?? [];
            foreach ($linhas as $i => $linha) {
                foreach (array_values($linha) as $j => $valor) {
                    $celula = [$j + 1, $i + 1];
                    if ($i > 0 && in_array($j + 1, $colunasTexto, true)) {
                        $aba->setCellValueExplicit($celula, (string) $valor, DataType::TYPE_STRING);
                    } else {
                        $aba->setCellValue($celula, $valor);
                    }
                }
            }
            $ultimaColuna = $aba->getHighestColumn();
            $aba->getStyle("A1:{$ultimaColuna}1")->getFont()->setBold(true)->getColor()->setRGB('FFFFFF');
            $aba->getStyle("A1:{$ultimaColuna}1")->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('3D5170');
            $aba->setAutoFilter("A1:{$ultimaColuna}" . max(count($linhas), 1));
            $aba->freezePane($dados['congelar'] ?? 'B2');
            foreach (range(1, count($linhas[0] ?? [1])) as $coluna) {
                $aba->getColumnDimensionByColumn($coluna)->setAutoSize(true);
            }
        }
        $planilha->setActiveSheetIndex(0);
        return $this->planilha($arquivo, $planilha);
    }

    /**
     * Planilha com layout próprio da tela, já montada (ex.: App\Libraries\PlanilhaCarregamento): entregue ao navegador
     * como $arquivo.xlsx ou gravada no destino em disco (exportação em segundo plano).
     */
    public function planilha(string $arquivo, Spreadsheet $planilha)
    {
        $saida = fopen('php://temp', 'r+');
        (new Xlsx($planilha))->save($saida);
        rewind($saida);
        $conteudo = stream_get_contents($saida);
        fclose($saida);

        return $this->entregar($arquivo . '.xlsx', $conteudo, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }

    /**
     * Linhas da planilha/CSV pelas colunas escolhidas na grid (catálogo em GET /grid_preferencia/<tela>), na ordem.
     * $desenhos: tipo próprio da tela => fn($coluna) devolvendo [[cabeçalho, fn($registro), texto?], ...] (uma
     * coluna da grid pode virar várias na planilha). Os demais tipos seguem o padrão (sn, data, moeda, número,
     * situação e texto). $colunasTexto recebe as colunas (a partir de 1) gravadas como texto. Vazio se o catálogo
     * não carregar.
     */
    public function linhasDasColunas(string $tela, array $chaves, array $registros, ?array &$colunasTexto, array $desenhos = []): array
    {
        $colunasTexto = [];
        $resposta = $this->curl->request('GET', 'grid_preferencia/' . $tela, ['http_errors' => false]);
        $catalogo = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || empty($catalogo->colunas)) {
            return [];
        }
        $porChave = [];
        foreach ($catalogo->colunas as $c) {
            $porChave[$c->coluna] = $c;
        }

        $saida = [];
        foreach ($chaves as $chave) {
            $c = $porChave[$chave] ?? null;
            if (!$c) continue;
            $campo = $c->dado;
            if (isset($desenhos[$c->tipo])) {
                array_push($saida, ...($desenhos[$c->tipo])($c));
                continue;
            }
            switch ($c->tipo) {
                case 'situacao':
                    $saida[] = [$c->rotulo, fn($r) => ($r->$campo ?? 'S') === 'N' ? 'Inativo' : 'Ativo', false];
                    break;
                case 'sn':
                    $saida[] = [$c->rotulo, fn($r) => ($r->$campo ?? '') === 'S' ? 'Sim' : 'Não', false];
                    break;
                case 'data':
                    $saida[] = [$c->rotulo, fn($r) => !empty($r->$campo) && substr($r->$campo, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr($r->$campo, 0, 10))) : '', false];
                    break;
                case 'moeda':
                case 'quantidade':
                case 'numero':
                    $saida[] = [$c->rotulo, fn($r) => isset($r->$campo) && $r->$campo !== '' ? (float) $r->$campo : '', false];
                    break;
                default:
                    // Documentos, telefones e códigos como texto, para não perder zeros nem virar notação científica
                    $saida[] = [$c->rotulo, fn($r) => trim((string) ($r->$campo ?? '')), true];
            }
        }
        if (!$saida) return [];

        foreach ($saida as $i => $s) {
            if (!empty($s[2])) $colunasTexto[] = $i + 1;
        }
        $linhas = [array_column($saida, 0)];
        foreach ($registros as $r) {
            $linhas[] = array_map(fn($s) => ($s[1])($r), $saida);
        }
        return $linhas;
    }

    /**
     * Relatório em PDF no modelo padrão.
     *
     * $colunas: [['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'], ...]
     * $linhas: valores de cada linha na ordem das colunas. Texto é escapado; uma célula pode ser
     *          ['texto' => ..., 'cor' => '#rrggbb'] para virar um selo colorido, ou ['texto' => ..., 'sub' => ...]
     *          para uma segunda linha menor.
     * $extra: layout próprio no lugar da tabela, mantendo cabeçalho, filtros e rodapé do modelo:
     *          ['corpo' => html já escapado, 'estilos' => css, 'total' => quantidade de registros]
     *          e 'empresa' => objeto da empresa do cabeçalho (codigo, razao_social, nome_fantasia, cnpj...) quando o
     *          relatório é de um registro de outra empresa (ex.: a empresa da ordem de repasse); sem ele, a primeira ativa.
     */
    public function pdf(string $arquivo, string $titulo, array $colunas, array $linhas, string $filtros, string $orientacao = 'portrait', array $extra = [])
    {
        $empresa = $extra['empresa'] ?? $this->empresa();
        $html = view('includes/relatorio_pdf', [
            'titulo'   => $titulo,
            'empresa'  => $empresa,
            'logo'     => $empresa ? $this->logo($empresa->codigo) : null,
            'colunas'  => $colunas,
            'linhas'   => $linhas,
            'filtros'  => $filtros,
            'usuario'  => session()->get('user_data')['nome'] ?? '',
            'emissao'  => date('d/m/Y H:i'),
            'corpo'    => $extra['corpo'] ?? null,
            'estilos'  => $extra['estilos'] ?? '',
            'totalRegistros' => array_key_exists('total', $extra) ? $extra['total'] : null,
        ]);

        $opcoes = new Options();
        $opcoes->set('defaultFont', 'DejaVu Sans');
        $opcoes->set('isRemoteEnabled', false);
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper('A4', $orientacao);
        $pdf->render();

        $canvas = $pdf->getCanvas();
        $fonte = $pdf->getFontMetrics()->getFont('DejaVu Sans');
        $canvas->page_text($canvas->get_width() - 120, $canvas->get_height() - 24, 'Página {PAGE_NUM} de {PAGE_COUNT}', $fonte, 7, [0.42, 0.45, 0.5]);

        return $this->entregar($arquivo . '.pdf', $pdf->output(), 'application/pdf', true);
    }

    /**
     * PDF com HTML próprio (documentos com layout que não é o de listagem, ex.: recibos), com a numeração de páginas
     * do modelo padrão (texto à esquerda em $rodape, opcional; $numerar = false tira a numeração, ex.: certificados). Respeita gravarEm().
     */
    public function pdfHtml(string $arquivo, string $html, string $orientacao = 'portrait', string $rodape = '', bool $numerar = true)
    {
        $opcoes = new Options();
        $opcoes->set('defaultFont', 'DejaVu Sans');
        $opcoes->set('isRemoteEnabled', false);
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper('A4', $orientacao);
        $pdf->render();

        $canvas = $pdf->getCanvas();
        $fonte = $pdf->getFontMetrics()->getFont('DejaVu Sans');
        $cor = [0.42, 0.45, 0.5];
        if ($rodape !== '') {
            $canvas->page_text(28, $canvas->get_height() - 24, $rodape, $fonte, 7, $cor);
        }
        if ($numerar) {
            $canvas->page_text($canvas->get_width() - 120, $canvas->get_height() - 24, 'Página {PAGE_NUM} de {PAGE_COUNT}', $fonte, 7, $cor);
        }

        return $this->entregar($arquivo . '.pdf', $pdf->output(), 'application/pdf', true);
    }

    /** Logo da empresa (código = filial) pronta para o <img> do Dompdf, ou null. */
    public function logoDaEmpresa($codigo): ?string
    {
        return $this->logo($codigo);
    }

    // Empresa do cabeçalho: a primeira empresa ativa do usuário (matriz para supervisores)
    private function empresa()
    {
        $resposta = $this->curl->request('GET', 'empresa/', [
            'http_errors' => false,
            'query' => ['situacao' => 'A', 'limit' => 1, 'offset' => 0, 'ordem' => json_encode([['campo' => 'codigo', 'ordem' => 'asc']])],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        return $dados->data[0] ?? null;
    }

    // Logo gravada pelo SAX desktop; BMP é convertido para PNG porque o Dompdf não exibe BMP
    private function logo($codigo): ?string
    {
        $resposta = $this->curl->request('GET', 'empresa/' . $codigo . '/logo', ['http_errors' => false]);
        if ($resposta->getStatusCode() !== 200) {
            return null;
        }
        $logo = json_decode((string) $resposta->getBody());
        return self::logoDataUri($logo->mime ?? '', $logo->base64 ?? '');
    }

    /** Logo em base64 (como a API devolve) para o <img> do Dompdf; BMP vira PNG. Null se o formato não servir. */
    public static function logoDataUri(string $mime, string $base64): ?string
    {
        $logo = (object) ['mime' => $mime, 'base64' => $base64];
        if (empty($logo->base64) || empty($logo->mime)) {
            return null;
        }

        if ($logo->mime === 'image/bmp' && function_exists('imagecreatefrombmp')) {
            $arquivoTemp = tempnam(sys_get_temp_dir(), 'logo');
            file_put_contents($arquivoTemp, base64_decode($logo->base64));
            $imagem = @imagecreatefrombmp($arquivoTemp);
            unlink($arquivoTemp);
            if (!$imagem) {
                return null;
            }
            ob_start();
            imagepng($imagem);
            $png = ob_get_clean();
            imagedestroy($imagem);
            return 'data:image/png;base64,' . base64_encode($png);
        }

        return in_array($logo->mime, ['image/jpeg', 'image/png', 'image/gif'], true)
            ? 'data:' . $logo->mime . ';base64,' . $logo->base64
            : null;
    }
}
