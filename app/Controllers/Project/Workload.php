<?php

namespace App\Controllers\Project;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;

/**
 * Projetos > Horas > Carga de trabalho: pessoa × semana (ou dia), somando todos os projetos, nas cores do cronograma
 * (verde até 80% da capacidade, amarelo de 80% a 100%, vermelho acima, cinza em ausência, férias ou feriado). A carga
 * são as horas que faltam das tarefas abertas (previstas − apontadas), de hoje até o prazo; a tarefa atrasada cai em
 * hoje. O clique na célula lista as tarefas da pessoa no período (as de projetos que o usuário não vê aparecem
 * somadas como "Outros projetos"). API /projeto_carga (1047.01). Decisões 10 a 12 da etapa 5 em
 * ../api/docs/projetos/gestao_projetos_decisoes.md. Exportação XLSX (grade pintada) e PDF com 1047.01.
 */
class Workload extends BaseController
{
    // Cadastros > Colaboradores > Configurar Permissões > Gerenciamento de Projeto > Cadastro > 1047 - Custo e capacidade da equipe
    private const PERMISSAO_CONSULTAR = '1047.01';
    // Cores da carga (as mesmas do cronograma, dist/css/gantt.css)
    private const CORES = ['livre' => 'C6ECD2', 'cheio' => 'FBE3A6', 'sobre' => 'F5B5B0', 'ausente' => 'D9DEE4', 'vazio' => 'F6F8FA'];
    private const NOMES_CORES = ['livre' => '#c6ecd2', 'cheio' => '#fbe3a6', 'sobre' => '#f5b5b0', 'ausente' => '#d9dee4', 'vazio' => '#f6f8fa'];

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
        $versao = fn($arquivo) => $arquivo . '?' . @filemtime(FCPATH . ltrim($arquivo, '/'));
        return view('project/workload/index', [
            'pagetitle' => 'Carga de trabalho',
            'controller' => '\App\Controllers\Project\Workload',
            'method' => 'index',
            'styles' => ['/plugins/toastr/toastr.min.css', $versao('/dist/css/carga_trabalho.css')],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => [$versao('/dist/js/project/workload/index.js')],
        ]);
    }

    /** Parâmetros da tela repassados à API (só os conhecidos). */
    private function consulta(): array
    {
        $q = [];
        foreach (['inicio', 'fim', 'escala', 'colaborador', 'empresa', 'projeto'] as $c) {
            $v = trim((string) $this->request->getGet($c));
            if ($v !== '') {
                $q[$c] = $v;
            }
        }
        return $q;
    }

    private static function horas($minutos): string
    {
        $m = (int) round((float) $minutos);
        $h = intdiv($m, 60);
        return $m % 60 ? sprintf('%dh%02d', $h, $m % 60) : $h . 'h';
    }

    /** Classe da cor da célula (mesma regra da tela e do cronograma). */
    private static function classe($c): string
    {
        if ((float) $c->capacidade <= 0) {
            return (float) $c->carga > 0 ? 'sobre' : (!empty($c->ausencia) ? 'ausente' : 'vazio');
        }
        $taxa = $c->carga / $c->capacidade;
        return $taxa > 1 ? 'sobre' : ($taxa > 0.8 ? 'cheio' : 'livre');
    }

    /**
     * GET project/workload/exportar/{xlsx|pdf}?inicio&fim&escala&colaborador&empresa&projeto — a grade pessoa ×
     * período com carga / capacidade e o %, pintada nas cores da tela, com os totais por pessoa e por período.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'project/workload')) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'projeto_carga', ['http_errors' => false, 'query' => $this->consulta()]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->pessoas)) {
            $texto = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.'));
            return $this->response->setStatusCode($resposta->getStatusCode() >= 400 ? $resposta->getStatusCode() : 502)->setBody($texto . ' Volte à carga de trabalho e tente novamente.');
        }

        $semanal = $dados->periodo->escala === 'semana';
        $br = fn($s) => date('d/m/Y', strtotime($s));
        $rotulo = fn($col) => $semanal ? date('d/m', strtotime($col->inicio)) . ' a ' . date('d/m', strtotime($col->fim)) : date('d/m', strtotime($col->inicio));
        $filtros = 'Período: ' . $br($dados->periodo->inicio) . ' a ' . $br($dados->periodo->fim) . ' · Escala: ' . ($semanal ? 'semana' : 'dia');
        $textoFiltros = trim((string) $this->request->getGet('filtros_texto'));
        if ($textoFiltros !== '') {
            $filtros .= ' · ' . mb_substr(strip_tags($textoFiltros), 0, 300);
        }
        $titulo = 'Carga de trabalho da equipe';
        $arquivo = 'carga-de-trabalho-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);
        $explicacao = 'Carga = horas que faltam das tarefas abertas de todos os projetos (previstas menos apontadas), de hoje até o prazo; tarefa atrasada conta em hoje. '
            . 'Capacidade = jornada menos ausências, férias e feriados, só de hoje em diante. Verde até 80% da capacidade, amarelo de 80% a 100%, vermelho acima, cinza em ausência, férias ou feriado.';

        if ($formato === 'pdf') {
            return $exportacao->pdf($arquivo, $titulo, [], [], $filtros, 'landscape', [
                'corpo' => $this->pdfCorpo($dados, $rotulo, $explicacao),
                'estilos' => '.cg{width:100%;border-collapse:collapse;font-size:7px}.cg th,.cg td{border:1px solid #e3e8ee;padding:2px 3px;text-align:center}'
                    . '.cg th{background:#f6f8fa;color:#1e1d3f}.cg td.nome{text-align:left;white-space:nowrap}.cg tr.tot td{font-weight:bold;background:#f6f8fa}'
                    . '.cg .p{display:block;color:#52606d;font-size:6px}p.lg{font-size:8px;color:#52606d}',
                'total' => count($dados->pessoas),
            ]);
        }

        $planilha = new Spreadsheet();
        $aba = $planilha->getActiveSheet();
        $aba->setTitle('Carga de trabalho');
        $aba->setCellValue('A1', $titulo);
        $aba->setCellValue('A2', $filtros . ' · Emitido em ' . date('d/m/Y H:i'));
        $aba->getStyle('A1')->getFont()->setBold(true)->setSize(13);
        $cab = ['Colaborador', 'Tarefas atrasadas'];
        foreach ($dados->colunas as $col) {
            $cab[] = $rotulo($col);
        }
        $cab[] = 'Total';
        $aba->fromArray($cab, null, 'A4');
        $ultima = Coordinate::stringFromColumnIndex(count($cab));
        $aba->getStyle("A4:{$ultima}4")->getFont()->setBold(true);
        $aba->getStyle("A4:{$ultima}4")->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('F6F8FA');
        $texto = function ($c) {
            $pct = $c->percentual === null ? '' : ' (' . $c->percentual . '%)';
            return self::horas($c->carga) . ' / ' . self::horas($c->capacidade) . $pct;
        };
        $linha = 5;
        foreach ($dados->pessoas as $p) {
            $aba->setCellValue("A{$linha}", $p->codigo . ' - ' . $p->nome);
            $aba->setCellValue("B{$linha}", (int) $p->atrasadas);
            foreach ($p->celulas as $i => $c) {
                $celula = Coordinate::stringFromColumnIndex(3 + $i) . $linha;
                $aba->setCellValue($celula, $texto($c) . (!empty($c->motivos) ? ' · ' . implode('; ', $c->motivos) : ''));
                $aba->getStyle($celula)->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB(self::CORES[self::classe($c)]);
            }
            $celula = Coordinate::stringFromColumnIndex(3 + count($p->celulas)) . $linha;
            $aba->setCellValue($celula, $texto((object) ['carga' => $p->total->carga, 'capacidade' => $p->total->capacidade, 'percentual' => $p->total->percentual]));
            $aba->getStyle($celula)->getFont()->setBold(true);
            $linha++;
        }
        $aba->setCellValue("A{$linha}", 'Total do período');
        $aba->setCellValue("B{$linha}", (int) $dados->total->atrasadas);
        foreach ($dados->totais as $i => $t) {
            $aba->setCellValue(Coordinate::stringFromColumnIndex(3 + $i) . $linha, $texto($t));
        }
        $aba->setCellValue(Coordinate::stringFromColumnIndex(3 + count($dados->totais)) . $linha, $texto($dados->total));
        $aba->getStyle("A{$linha}:{$ultima}{$linha}")->getFont()->setBold(true);
        $aba->getStyle("A{$linha}:{$ultima}{$linha}")->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('F6F8FA');
        $aba->getStyle("B5:{$ultima}{$linha}")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);
        $aba->getColumnDimension('A')->setWidth(34);
        $aba->getColumnDimension('B')->setWidth(10);
        for ($i = 3; $i <= count($cab); $i++) {
            $aba->getColumnDimensionByColumn($i)->setWidth($semanal ? 22 : 18);
        }
        $aba->getStyle('B4')->getAlignment()->setWrapText(true);
        $aba->freezePane('C5');
        $aba->setCellValue('A' . ($linha + 2), $explicacao);
        return $exportacao->planilha($arquivo, $planilha);
    }

    private function pdfCorpo($dados, callable $rotulo, string $explicacao): string
    {
        $e = fn($s) => esc((string) $s);
        // Até 16 colunas no papel; períodos maiores vão até o limite e o resto aparece na planilha
        $colunas = array_slice($dados->colunas, 0, 16);
        $celula = function ($c, string $cor = '') {
            $pct = $c->percentual === null ? '' : '<span class="p">' . (int) $c->percentual . '%</span>';
            return '<td' . ($cor ? " style=\"background:{$cor}\"" : '') . '>' . self::horas($c->carga) . ' / ' . self::horas($c->capacidade) . $pct . '</td>';
        };
        $html = '<table class="cg"><thead><tr><th>Colaborador</th><th>Atrasadas</th>';
        foreach ($colunas as $col) {
            $html .= '<th>' . $e($rotulo($col)) . '</th>';
        }
        $html .= '<th>Total</th></tr></thead><tbody>';
        foreach ($dados->pessoas as $p) {
            $html .= '<tr><td class="nome">' . $e($p->nome) . '</td><td>' . ((int) $p->atrasadas ?: '') . '</td>';
            foreach (array_slice($p->celulas, 0, count($colunas)) as $c) {
                $html .= $celula($c, self::NOMES_CORES[self::classe($c)]);
            }
            $html .= $celula((object) ['carga' => $p->total->carga, 'capacidade' => $p->total->capacidade, 'percentual' => $p->total->percentual]) . '</tr>';
        }
        $html .= '<tr class="tot"><td class="nome">Total do período</td><td>' . ((int) $dados->total->atrasadas ?: '') . '</td>';
        foreach (array_slice($dados->totais, 0, count($colunas)) as $t) {
            $html .= $celula($t);
        }
        $html .= $celula($dados->total) . '</tr></tbody></table><p class="lg">' . $e($explicacao)
            . (count($dados->colunas) > count($colunas) ? ' O período passa do espaço da página: a planilha XLSX traz todas as colunas (o total é do período inteiro).' : '') . '</p>';
        return $html;
    }
}
