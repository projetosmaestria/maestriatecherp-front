<?php

namespace App\Libraries;

use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Style\Style;
use PhpOffice\PhpSpreadsheet\Worksheet\PageSetup;

/**
 * PPCP > Previsão de carregamento > Exportar > "Planilha de carregamento (Excel)": a mesma planilha do "Baixar Excel"
 * do Controle de Obras usado pela cliente (funções carregamentoDados() e buildXlsx() de lá), gerada com o PhpSpreadsheet.
 *
 *   - uma aba "dd_mm_aa" (a data "a partir de"); todos os dias dessa data até o último programado, inclusive os vazios;
 *   - faixa preta do mês ("DEZEMBRO 2026") quando o mês muda e faixa preta do dia ("Segunda-feira - 16/11/2026"),
 *     Calibri 72 branco na coluna K, altura 92,25;
 *   - um bloco por pedido em cada dia: cabeçalho com as cores da rede (dealer) do cliente (A a G = rede, cliente, OPs,
 *     cidade, UF, região e data do pedido; H a R = títulos) e uma linha por item, pela sequência;
 *   - estilos (cellXfs) nos mesmos índices da planilha original: 0 a 19 fixos e 3 por par de cores a partir do 20.
 *
 * $itens: GET /previsao_carregamento?modo=itens&ordem=carregamento (por data programada, pedido e sequência).
 */
class PlanilhaCarregamento
{
    public const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
    public const MESES = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
    public const COLUNAS = ['Projeto', 'Tipo / Grupo', 'Item', 'Descrição', 'UN', 'Qtde', 'Etapa atual', 'Data Prog.', 'Data Final.', 'Status', 'Observação'];
    public const SITUACOES = ['carregado' => 'Carregado', 'concluido' => 'Concluído', 'aguardando' => 'Aguardando informações', 'pendente' => 'Pendente'];
    // Cor da marca sem cadastro na rede (COR_PADRAO do Controle de Obras)
    public const COR_PADRAO = ['fundo' => 'BFBFBF', 'texto' => '000000'];
    public const FALTA_PROJETO = 'FALTA PROJETO';

    // Larguras: o maior texto de cada coluna limitado a CAP, no mínimo MINW (e 3), x 3,2 (fonte 36) + 5
    private const CAP = [30, 30, 16, 26, 4, 12, 8, 22, 26, 6, 60, 5, 8, 22, 8, 8, 18, 50];
    private const MINW = [0, 0, 0, 0, 0, 0, 8, 0, 0, 0, 30, 0, 0, 0, 8, 8, 0, 0];

    private Spreadsheet $planilha;
    /** Pares de cores (fundo+texto) na ordem em que aparecem => índice do par */
    private array $pares = [];

    /** Nome do arquivo e da aba a partir da data "a partir de" (AAAA-MM-DD): dd_mm_aa. */
    public static function nome(string $desde): string
    {
        [$a, $m, $d] = explode('-', $desde);
        return $d . '_' . $m . '_' . substr($a, 2);
    }

    /** Dias de $desde até o último dia programado, cada um com os blocos (um por pedido) e os itens do bloco. */
    public static function dias(array $itens, string $desde): array
    {
        $porDia = [];
        $ultimo = '';
        foreach ($itens as $i) {
            $data = substr((string) ($i->data_programada ?? ''), 0, 10);
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $data) || $data < $desde) {
                continue;
            }
            $porDia[$data][(string) $i->pedido][] = $i;
            $ultimo = max($ultimo, $data);
        }
        $dias = [];
        if ($ultimo === '') {
            return $dias;
        }
        for ($d = new \DateTimeImmutable($desde); $d->format('Y-m-d') <= $ultimo; $d = $d->modify('+1 day')) {
            $chave = $d->format('Y-m-d');
            $dias[] = ['data' => $d, 'blocos' => array_values($porDia[$chave] ?? [])];
        }
        return $dias;
    }

    /** Número de série da data no Excel (dias desde 30/12/1899); null quando vazia. */
    public static function serial($data): ?int
    {
        $data = substr((string) ($data ?? ''), 0, 10);
        if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $data, $m) || $data <= '1900-01-01') {
            return null;
        }
        return (int) round((gmmktime(0, 0, 0, (int) $m[2], (int) $m[3], (int) $m[1]) - gmmktime(0, 0, 0, 12, 30, 1899)) / 86400);
    }

    /** "Segunda-feira - 16/11/2026" */
    public static function tituloDia(\DateTimeInterface $d): string
    {
        return self::DIAS[(int) $d->format('w')] . ' - ' . $d->format('d/m/Y');
    }

    /** Coluna "Projeto": a data (número de série), "Entregue" ou "FALTA PROJETO" (projeto_planilha da API). */
    public static function projeto(object $i)
    {
        $valor = (string) ($i->projeto_planilha ?? '');
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $valor)) {
            return self::serial($valor);
        }
        return $valor !== '' ? $valor : self::FALTA_PROJETO;
    }

    /** Cor #RRGGBB da rede em RRGGBB (hx do Controle de Obras); vazia = a padrão. */
    private static function hex(?string $cor, string $padrao): string
    {
        $cor = strtoupper(str_replace('#', '', trim((string) $cor)));
        return $cor === '' ? $padrao : substr(str_pad($cor, 6, '0'), 0, 6);
    }

    private static function texto($v): string
    {
        return trim((string) ($v ?? ''));
    }

    /** Valores das colunas A a R de um item (n = posição no bloco). */
    private static function valoresItem(object $i, int $n): array
    {
        $descricao = self::texto($i->descricao ?? '');
        if (self::texto($i->complemento ?? '') !== '') {
            $descricao .= ' - ' . self::texto($i->complemento);
        }
        $item = self::texto($i->sequencia ?? '');
        return [
            self::texto($i->dealer ?? ''),
            self::texto(($i->cliente_apelido ?? '') ?: ($i->cliente_nome ?? '')),
            self::texto($i->ops_lista ?? ''),
            self::texto($i->cidade ?? ''),
            self::texto($i->uf ?? ''),
            self::texto($i->regiao ?? ''),
            self::serial($i->data_pedido ?? null),
            self::projeto($i),
            self::texto($i->tipo ?? ''),
            $item !== '' && is_numeric($item) ? $item + 0 : ($item !== '' ? $item : $n + 1),
            $descricao,
            self::texto($i->unidade ?? ''),
            is_numeric($i->quantidade ?? null) ? (float) $i->quantidade : self::texto($i->quantidade ?? ''),
            self::texto($i->etapa_atual ?? ''),
            self::serial($i->data_programada ?? null),
            self::serial($i->data_finalizada ?? null),
            self::SITUACOES[$i->situacao ?? ''] ?? self::texto($i->situacao ?? ''),
            self::texto($i->observacoes ?? ''),
        ];
    }

    /** Valores A a G do cabeçalho do bloco: rede, cliente, OPs do bloco, cidade, UF, região e data do pedido. */
    private static function valoresCabecalho(array $bloco): array
    {
        $f = $bloco[0];
        $ops = [];
        foreach ($bloco as $i) {
            foreach (preg_split('/\s*,\s*/', self::texto($i->ops_lista ?? ''), -1, PREG_SPLIT_NO_EMPTY) as $op) {
                $ops[$op] = true;
            }
        }
        return [
            self::texto($f->dealer ?? ''),
            self::texto(($f->cliente_apelido ?? '') ?: ($f->cliente_nome ?? '')),
            implode(', ', array_keys($ops)),
            self::texto($f->cidade ?? ''),
            self::texto($f->uf ?? ''),
            self::texto($f->regiao ?? ''),
            self::serial($f->data_pedido ?? null),
        ];
    }

    /** Número como o fmt(n, 2) do Controle de Obras (pt-BR, até 2 casas; zero vira "–"), para medir a largura. */
    private static function numeroTexto(float $n): string
    {
        if (abs($n) < 1e-9) {
            return '–';
        }
        return rtrim(rtrim(number_format($n, 2, ',', '.'), '0'), ',');
    }

    /** Larguras das 18 colunas (função buildXlsx). */
    public static function larguras(array $dias): array
    {
        $len = array_fill(0, 18, 0.0);
        $conta = function (int $k, $v) use (&$len) {
            if ($v === null || $v === '') {
                return;
            }
            $datas = [6, 7, 14, 15];
            $t = (is_int($v) || is_float($v)) ? (in_array($k, $datas, true) ? '00/00/00' : self::numeroTexto((float) $v)) : (string) $v;
            $len[$k] = max($len[$k], min(mb_strlen($t), self::CAP[$k]));
        };
        foreach ($dias as $dia) {
            foreach ($dia['blocos'] as $bloco) {
                $cab = self::valoresCabecalho($bloco);
                $cab[6] = '00/00/00';
                foreach ($cab as $k => $v) {
                    if ($v !== '' && $v !== null) {
                        $len[$k] = max($len[$k], mb_strlen((string) $v) * 1.1);
                    }
                }
                foreach (self::COLUNAS as $j => $t) {
                    $len[7 + $j] = max($len[7 + $j], mb_strlen($t));
                }
                foreach ($bloco as $n => $i) {
                    foreach (self::valoresItem($i, $n) as $k => $v) {
                        $conta($k, $v);
                    }
                }
            }
        }
        return array_map(fn($n, $k) => round((max($n, self::MINW[$k], 3) * 3.2 + 5) * 10) / 10, $len, array_keys($len));
    }

    /** Estilo de célula (um xf) a partir da fonte, do preenchimento, da borda, do formato e do alinhamento. */
    private static function estilo(array $fonte = [], ?string $fundo = null, bool $borda = false, ?string $formato = null, ?string $horizontal = null, bool $quebra = false): Style
    {
        $s = new Style();
        $f = $s->getFont();
        $f->setName('Calibri')->setSize($fonte['tamanho'] ?? 11)->setBold($fonte['negrito'] ?? false);
        $f->getColor()->setRGB($fonte['cor'] ?? '000000');
        if ($fundo !== null) {
            $s->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB($fundo);
        }
        if ($borda) {
            foreach (['getLeft', 'getRight', 'getTop', 'getBottom'] as $lado) {
                $s->getBorders()->$lado()->setBorderStyle(Border::BORDER_THIN);
            }
        }
        if ($formato !== null) {
            $s->getNumberFormat()->setFormatCode($formato);
        }
        if ($horizontal !== null) {
            $s->getAlignment()->setHorizontal($horizontal)->setVertical(Alignment::VERTICAL_CENTER)->setWrapText($quebra);
        }
        return $s;
    }

    /** Os 20 estilos fixos (cellXfs 0 a 19 do stylesXml): o 0 é o padrão da planilha (Calibri 11). */
    private function estilosFixos(): void
    {
        $C = Alignment::HORIZONTAL_CENTER;
        $E = Alignment::HORIZONTAL_LEFT;
        $n36 = ['tamanho' => 36, 'negrito' => true];
        $r36 = ['tamanho' => 36];
        $b36 = ['tamanho' => 36, 'negrito' => true, 'cor' => 'FFFFFF'];
        $data164 = 'dd/mm/yy;@';
        $data165 = 'dd/mm/yy';
        $lista = [
            1 => self::estilo(['tamanho' => 72, 'negrito' => true, 'cor' => 'FFFFFF'], '000000', false, '@', $C),  // faixa do dia/mês (texto)
            2 => self::estilo([], '000000'),                                    // fundo preto (resto da faixa)
            3 => self::estilo($n36, 'BFBFBF', true, null, $C),                  // cabeçalho
            4 => self::estilo($n36, 'BFBFBF', true, $data164, $C),              // cabeçalho data
            5 => self::estilo($n36, 'BFBFBF', true, null, $C, true),            // cabeçalho descrição
            6 => self::estilo($n36, null, true, null, $C),                      // item negrito
            7 => self::estilo($n36, null, true, $data164, $C),                  // item negrito data
            8 => self::estilo($r36, null, true, null, $C),                      // item normal (item, UN, qtde)
            9 => self::estilo($r36, null, true, null, $E, true),                // item texto longo (descrição)
            10 => self::estilo($n36, null, true, $data165, $C),                 // item negrito data
            11 => self::estilo($n36, 'B4C6E7', true, null, $C),                 // concluído com borda
            12 => self::estilo($b36, null, false, null, $C),                    // dados do bloco repetidos (letra branca)
            13 => self::estilo($b36, null, false, $data165, $C),                // data repetida (letra branca)
            14 => self::estilo($n36, null, false, null, $C, true),              // texto centralizado
            15 => self::estilo($n36, null, false, $data165, $C),                // data
            16 => self::estilo($n36, null, false, null, $E, true),              // observação
            17 => self::estilo($n36, 'B4C6E7', false, null, $C),                // status concluído
            18 => self::estilo(['tamanho' => 36, 'negrito' => true, 'cor' => 'E53935'], null, false, null, $C, true), // FALTA PROJETO
            19 => self::estilo($b36, '00B050', false, null, $C),                // status carregado
        ];
        foreach ($lista as $estilo) {
            $this->planilha->addCellXf($estilo);
        }
    }

    /** Índice do primeiro dos 3 estilos do par de cores da rede (cabeçalho, data, descrição), criando-os na 1ª vez. */
    private function estiloPar(object $item): int
    {
        $fundo = self::hex($item->dealer_cor_fundo ?? null, self::COR_PADRAO['fundo']);
        $texto = self::hex($item->dealer_cor_texto ?? null, self::COR_PADRAO['texto']);
        $chave = $fundo . $texto;
        if (!isset($this->pares[$chave])) {
            $this->pares[$chave] = count($this->pares);
            $fonte = ['tamanho' => 36, 'negrito' => true, 'cor' => $texto];
            $C = Alignment::HORIZONTAL_CENTER;
            $this->planilha->addCellXf(self::estilo($fonte, $fundo, true, null, $C));
            $this->planilha->addCellXf(self::estilo($fonte, $fundo, true, 'dd/mm/yy;@', $C));
            $this->planilha->addCellXf(self::estilo($fonte, $fundo, true, null, $C, true));
        }
        return 20 + 3 * $this->pares[$chave];
    }

    /**
     * Monta a planilha. Os pares de cores são criados na ordem em que os blocos aparecem (como no stylesXml), então os
     * índices dos estilos coincidem com os da planilha original.
     */
    public function montar(array $itens, string $desde): ?Spreadsheet
    {
        $dias = self::dias($itens, $desde);
        if (!$dias) {
            return null;
        }
        // Sem a limpeza de estilos sem uso do gravador (garbageCollect): os índices dos estilos ficam iguais aos da
        // planilha original mesmo quando a planilha não usa algum deles (ex.: cabeçalho cinza 3 a 5)
        $this->planilha = new class extends Spreadsheet {
            public function garbageCollect(): void
            {
                foreach ($this->getWorksheetIterator() as $aba) {
                    $aba->garbageCollect();
                }
            }
        };
        $this->planilha->getDefaultStyle()->getFont()->setName('Calibri')->setSize(11);
        $this->estilosFixos();
        $nome = self::nome($desde);
        $aba = $this->planilha->getActiveSheet()->setTitle($nome);
        $this->planilha->getProperties()->setTitle('Planilha de Carregamento ' . $nome);

        $linha = 0;
        $celula = function (int $coluna, $valor, int $xf) use ($aba, &$linha) {
            $c = $aba->getCell([$coluna, $linha]);
            if ($valor !== null && $valor !== '') {
                if (is_int($valor) || is_float($valor)) {
                    $c->setValueExplicit($valor, DataType::TYPE_NUMERIC);
                } else {
                    $c->setValueExplicit((string) $valor, DataType::TYPE_STRING);
                }
            }
            $c->setXfIndex($xf);
        };
        $faixa = function (string $texto) use ($aba, &$linha, $celula) {
            $linha++;
            for ($c = 1; $c <= 18; $c++) {
                $celula($c, $c === 11 ? $texto : '', $c === 11 ? 1 : 2);
            }
            $aba->getRowDimension($linha)->setRowHeight(92.25);
        };

        $mesAnterior = null;
        foreach ($dias as $dia) {
            $d = $dia['data'];
            $mes = $d->format('Y-m');
            if ($mesAnterior !== null && $mes !== $mesAnterior) {
                $faixa(self::MESES[(int) $d->format('n') - 1] . ' ' . $d->format('Y'));
            }
            $mesAnterior = $mes;
            $faixa(self::tituloDia($d));

            foreach ($dia['blocos'] as $bloco) {
                $linha++;
                $par = $this->estiloPar($bloco[0]);
                $cabecalho = array_merge(self::valoresCabecalho($bloco), self::COLUNAS);
                foreach ($cabecalho as $k => $v) {
                    $celula($k + 1, $v, $k === 6 ? $par + 1 : ($k === 10 ? $par + 2 : $par));
                }
                $aba->getRowDimension($linha)->setRowHeight(60);

                foreach ($bloco as $n => $i) {
                    $linha++;
                    $v = self::valoresItem($i, $n);
                    $projeto = $v[7];
                    $situacao = $i->situacao ?? '';
                    foreach ($v as $k => $valor) {
                        if ($k <= 5) $xf = 12;
                        elseif ($k === 6) $xf = 13;
                        elseif ($k === 7) $xf = $projeto === self::FALTA_PROJETO ? 18 : (is_int($projeto) ? 15 : 14);
                        elseif ($k === 8) $xf = 14;
                        elseif ($k === 9) $xf = 8;
                        elseif ($k === 10) $xf = 9;
                        elseif ($k <= 12) $xf = 8;
                        elseif ($k === 13) $xf = 14;
                        elseif ($k === 14) $xf = $n === 0 ? 15 : 13;
                        elseif ($k === 15) $xf = 15;
                        elseif ($k === 16) $xf = $situacao === 'carregado' ? 19 : ($situacao === 'concluido' ? 17 : 14);
                        else $xf = 16;
                        $celula($k + 1, $valor, $xf);
                    }
                }
            }
        }

        foreach (self::larguras($dias) as $k => $largura) {
            $aba->getColumnDimension(Coordinate::stringFromColumnIndex($k + 1))->setWidth($largura);
        }
        $aba->getDefaultRowDimension()->setRowHeight(15);
        $aba->getSheetView()->setZoomScale(30)->setZoomScaleNormal(30);
        $aba->getPageSetup()->setPaperSize(PageSetup::PAPERSIZE_A4)->setOrientation(PageSetup::ORIENTATION_LANDSCAPE)
            ->setFitToWidth(1)->setFitToHeight(0);
        $aba->getPageMargins()->setLeft(0.25)->setRight(0.25)->setTop(0.5)->setBottom(0.5)->setHeader(0.3)->setFooter(0.3);
        $aba->setSelectedCell('A1');
        return $this->planilha;
    }
}
