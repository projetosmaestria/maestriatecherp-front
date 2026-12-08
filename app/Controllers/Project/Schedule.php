<?php

namespace App\Controllers\Project;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;

/**
 * Projetos > Cronograma: um projeto por vez, em Gantt (visão Tarefas, com dependências, caminho crítico e linha de
 * base) ou por pessoa (visão Equipe, com a carga de todos os projetos sobre a capacidade). Arrastar a barra muda o
 * prazo com prévia das sucessoras empurradas. API /projeto_cronograma (consulta 1045.01, prazos 1045.03, linha de
 * base 1023.07). Decisões da etapa 4 em ../api/docs/projetos/gestao_projetos_decisoes.md.
 * Exportação (1045.05): planilha XLSX com as tarefas e o Gantt pintado nas colunas e relatório em PDF.
 */
class Schedule extends BaseController
{
    // Cadastros > Colaboradores > Configurar Permissões > Gerenciamento de Projeto > 1045 - Tarefas de projeto
    private const PERMISSAO_CONSULTAR = '1045.01';
    private const PERMISSAO_RELATORIOS = '1045.05';

    private const SITUACOES = ['A' => 'A fazer', 'E' => 'Em andamento', 'I' => 'Impedida', 'R' => 'Em revisão', 'C' => 'Concluída', 'X' => 'Cancelada'];
    private const CORES = ['A' => 'C9D6E2', 'E' => '8FB8DE', 'I' => 'F5C26B', 'R' => 'C3B5E8', 'C' => 'A7DCB5', 'X' => 'E4E7EB'];

    protected $curl;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'project/home')) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $versao = fn($arquivo) => $arquivo . '?' . @filemtime(FCPATH . ltrim($arquivo, '/'));
        return view('project/schedule/index', [
            'pagetitle' => 'Cronograma do projeto',
            'controller' => '\App\Controllers\Project\Schedule',
            'method' => 'index',
            'inicial' => [
                'projeto' => ctype_digit($g('projeto')) ? (int) $g('projeto') : null,
                'visao' => $g('visao') === 'equipe' ? 'equipe' : 'tarefas',
                'tarefa' => ctype_digit($g('tarefa')) ? (int) $g('tarefa') : null,
            ],
            'styles' => ['/plugins/toastr/toastr.min.css', $versao('/dist/css/gantt.css')],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => [$versao('/dist/js/project/schedule/index.js')],
        ]);
    }

    /**
     * GET project/schedule/exportar/{xlsx|pdf}?projeto=ID&linha_base=N — tarefas na ordem da árvore com prazos,
     * linha de base, desvio e folga, mais o Gantt (dias ou semanas pintados).
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO_RELATORIOS, 'project/schedule')) {
            return $negado;
        }
        $projeto = trim((string) $this->request->getGet('projeto'));
        if (!ctype_digit($projeto)) {
            return $this->response->setStatusCode(422)->setBody('Escolha o projeto no cronograma antes de exportar.');
        }
        $linhaBase = trim((string) $this->request->getGet('linha_base'));
        $resposta = $this->curl->request('GET', 'projeto_cronograma/' . $projeto, [
            'http_errors' => false,
            'query' => ctype_digit($linhaBase) ? ['linha_base' => $linhaBase] : [],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->tarefas)) {
            $texto = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.'));
            return $this->response->setStatusCode($resposta->getStatusCode() >= 400 ? $resposta->getStatusCode() : 502)->setBody($texto . ' Volte ao cronograma e tente novamente.');
        }

        $p = $dados->projeto;
        $titulo = 'Cronograma - ' . $p->id . ' ' . $p->nome;
        $filtros = 'Projeto: ' . $p->id . ' - ' . $p->nome . ($p->nome_gerente ? ' · Gerente: ' . trim($p->nome_gerente) : '')
            . ' · Linha de base: ' . ($dados->linha_base ? 'nº ' . $dados->linha_base : 'nenhuma');
        $arquivo = 'cronograma-projeto-' . $p->id . '-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);

        // Período do Gantt e unidade (dia até 90 dias; senão semana, começando na segunda)
        $inicio = strtotime($dados->periodo->inicio);
        $fim = strtotime($dados->periodo->fim);
        $semanal = ($fim - $inicio) / 86400 > 90;
        if ($semanal) {
            $inicio = strtotime('monday this week', $inicio);
        }
        $passo = $semanal ? 7 : 1;
        $colunasTempo = [];
        for ($d = $inicio; $d <= $fim; $d = strtotime("+{$passo} day", $d)) {
            $colunasTempo[] = $d;
            if (count($colunasTempo) >= 160) {
                break;
            }
        }
        $pinta = function ($t, $coluna) use ($passo) {
            if (!$t->inicio_previsto || !$t->fim_previsto) {
                return false;
            }
            $a = strtotime($t->inicio_previsto);
            $z = strtotime($t->fim_previsto);
            return $a <= strtotime('+' . ($passo - 1) . ' day', $coluna) && $z >= $coluna;
        };
        $nivel = fn($t) => max(0, (int) $t->nivel - 1);
        $tipo = fn($t) => $t->tipo === 'M' ? 'Marco' : ((int) $t->qtd_subtarefas ? 'Tarefa-mãe' : ((int) $t->pai_id ? 'Subtarefa' : 'Tarefa'));

        if ($formato === 'pdf') {
            return $exportacao->pdf($arquivo, $titulo, [], [], $filtros, 'landscape', [
                'corpo' => $this->pdfCorpo($dados, $colunasTempo, $semanal, $pinta, $nivel),
                'estilos' => '.gt{width:100%;border-collapse:collapse;font-size:7px}.gt th,.gt td{border:1px solid #e3e8ee;padding:2px 3px}'
                    . '.gt th{background:#f6f8fa;color:#375265}.gt td.d{padding:0;width:' . ($semanal ? 5 : 4) . 'px;border-left:0;border-right:0}.gt th.d{border-left:0;border-right:0}.gt .crit{color:#b42318;font-weight:bold}'
                    . '.gt .num{text-align:right}.gt .lg,p.lg{font-size:8px;color:#52606d}',
                'total' => count($dados->tarefas),
            ]);
        }

        $planilha = new Spreadsheet();
        $aba = $planilha->getActiveSheet();
        $aba->setTitle('Cronograma');
        $aba->setCellValue('A1', $titulo);
        $aba->setCellValue('A2', $filtros . ' · Emitido em ' . date('d/m/Y H:i'));
        $aba->getStyle('A1')->getFont()->setBold(true)->setSize(13);
        $cab = ['Código', 'Tarefa', 'Tipo', 'Atividade', 'Responsável', 'Situação', 'Início', 'Fim', 'Horas', '% concluído', 'Base: início', 'Base: fim', 'Desvio (dias)', 'Folga (dias)', 'Caminho crítico'];
        $fixas = count($cab);
        foreach ($colunasTempo as $c) {
            $cab[] = date('d/m', $c);
        }
        $aba->fromArray($cab, null, 'A4');
        $ultima = Coordinate::stringFromColumnIndex(count($cab));
        $aba->getStyle("A4:{$ultima}4")->getFont()->setBold(true);
        $aba->getStyle("A4:{$ultima}4")->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('F6F8FA');
        $linha = 5;
        $data = fn($s) => $s ? \PhpOffice\PhpSpreadsheet\Shared\Date::PHPToExcel(strtotime($s)) : null;
        foreach ($dados->tarefas as $t) {
            $aba->fromArray([
                $t->id, str_repeat('   ', $nivel($t)) . $t->titulo, $tipo($t), (string) ($t->nome_atividade ?? ''), trim((string) ($t->nome_responsavel ?? '')),
                self::SITUACOES[$t->situacao] ?? $t->situacao, $data($t->inicio_previsto), $data($t->fim_previsto), $t->horas_previstas, $t->percentual / 100,
                $t->base ? $data($t->base->inicio) : null, $t->base ? $data($t->base->fim) : null, $t->desvio_dias, $t->folga, $t->critica ? 'Sim' : 'Não',
            ], null, "A{$linha}");
            foreach ($colunasTempo as $i => $c) {
                if ($pinta($t, $c)) {
                    $celula = Coordinate::stringFromColumnIndex($fixas + 1 + $i) . $linha;
                    $cor = $t->critica ? 'F5B5B0' : (self::CORES[$t->situacao] ?? 'C9D6E2');
                    $aba->getStyle($celula)->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB($t->tipo === 'M' ? '375265' : $cor);
                }
            }
            if ((int) $t->qtd_subtarefas) {
                $aba->getStyle("A{$linha}:B{$linha}")->getFont()->setBold(true);
            }
            $linha++;
        }
        $fimTabela = max(5, $linha - 1);
        foreach (['G', 'H', 'K', 'L'] as $col) {
            $aba->getStyle("{$col}5:{$col}{$fimTabela}")->getNumberFormat()->setFormatCode('dd/mm/yyyy');
        }
        $aba->getStyle("J5:J{$fimTabela}")->getNumberFormat()->setFormatCode('0%');
        foreach (range(1, $fixas) as $i) {
            $aba->getColumnDimensionByColumn($i)->setAutoSize(true);
        }
        $aba->getColumnDimension('B')->setAutoSize(false)->setWidth(42);
        for ($i = $fixas + 1; $i <= count($cab); $i++) {
            $aba->getColumnDimensionByColumn($i)->setWidth(4.2);
            $aba->getStyle(Coordinate::stringFromColumnIndex($i) . '4')->getAlignment()->setTextRotation(90);
        }
        $aba->freezePane('C5');
        $aba->setCellValue('A' . ($linha + 1), 'Cores: situação da tarefa; vermelho claro = caminho crítico; azul escuro = marco. ' . ($semanal ? 'Cada coluna é uma semana (começando na segunda).' : 'Cada coluna é um dia.'));
        return $exportacao->planilha($arquivo, $planilha);
    }

    private function pdfCorpo($dados, array $colunasTempo, bool $semanal, callable $pinta, callable $nivel): string
    {
        $e = fn($s) => esc((string) $s);
        $br = fn($s) => $s ? date('d/m/y', strtotime($s)) : '';
        // Até 70 colunas de tempo no papel; períodos maiores vão até o limite e o resto aparece na planilha
        $tempo = array_slice($colunasTempo, 0, 70);
        $html = '<table class="gt"><thead><tr><th>Tarefa</th><th>Responsável</th><th>Início</th><th>Fim</th><th>%</th><th>Base fim</th><th>Desvio</th>';
        foreach ($tempo as $i => $c) {
            $html .= '<th class="d" style="font-size:5px">' . ($semanal || $i % 7 === 0 ? date('d/m', $c) : '') . '</th>';
        }
        $html .= '</tr></thead><tbody>';
        foreach ($dados->tarefas as $t) {
            $nome = str_repeat('&nbsp;&nbsp;&nbsp;', $nivel($t)) . ($t->tipo === 'M' ? '◆ ' : '') . $e($t->titulo);
            $classe = $t->critica ? ' class="crit"' : ((int) $t->qtd_subtarefas ? ' style="font-weight:bold"' : '');
            $html .= "<tr><td{$classe}>{$nome}</td><td>" . $e(trim((string) ($t->nome_responsavel ?? ''))) . '</td><td>' . $br($t->inicio_previsto) . '</td><td>' . $br($t->fim_previsto)
                . '</td><td class="num">' . (int) $t->percentual . '</td><td>' . ($t->base ? $br($t->base->fim) : '') . '</td><td class="num">'
                . ($t->desvio_dias === null ? '' : ($t->desvio_dias > 0 ? '+' : '') . (int) $t->desvio_dias) . '</td>';
            foreach ($tempo as $c) {
                $cor = $pinta($t, $c) ? ($t->tipo === 'M' ? '#375265' : ($t->critica ? '#F5B5B0' : '#' . (self::CORES[$t->situacao] ?? 'C9D6E2'))) : '';
                $html .= '<td class="d"' . ($cor ? " style=\"background:{$cor}\"" : '') . '></td>';
            }
            $html .= '</tr>';
        }
        $html .= '</tbody></table><p class="lg">Cores pela situação da tarefa; vermelho claro = caminho crítico (em vermelho no nome); azul escuro = marco. '
            . ($semanal ? 'Cada coluna é uma semana.' : 'Cada coluna é um dia.')
            . (count($colunasTempo) > count($tempo) ? ' O período passa do espaço da página: a planilha XLSX traz o cronograma inteiro.' : '') . '</p>';
        return $html;
    }
}
