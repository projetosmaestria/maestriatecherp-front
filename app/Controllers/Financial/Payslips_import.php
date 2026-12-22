<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Importar holerites ("Importação Planilha Holerite" do desktop, FINANCEIRO/PlanilhaVencDesc.pas): lê o
 * arquivo da folha (Domínio, Pholha ou Questor), mostra a prévia e grava os holerites. A tela lê e grava pela API
 * (/holerite/importacao); este controller também exporta a prévia. Permissão 138.02 (Holerites > Novo).
 */
class Payslips_import extends BaseController
{
    private const PERMISSAO = '138.02';
    private const ESTADOS = ['importa' => 'Importa', 'substitui' => 'Substitui o importado antes', 'desmarcado' => 'Desmarcado', 'fora' => 'Fica de fora'];
    protected $curl;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO, 'financial/home')) {
            return $negado;
        }
        return view('financial/payslips_import/index', [
            'pagetitle' => 'Importar holerites',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => [
                '/plugins/toastr/toastr.min.js',
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            ],
            'scripts_m' => ['/dist/js/financial/payslips_import/index.js'],
        ]);
    }

    /**
     * Exporta a prévia. POST financial/payslips_import/exportar/{csv|xlsx|pdf} com o mesmo corpo da prévia: o arquivo da
     * folha não fica guardado no servidor, então vai de novo e a API o lê outra vez.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (!has_permission(self::PERMISSAO)) {
            return $this->erro(403, aviso_permissao(self::PERMISSAO));
        }
        $corpo = json_decode((string) $this->request->getBody(), true);
        $resposta = $this->curl->request('POST', 'holerite/importacao/previa', [
            'http_errors' => false,
            'timeout' => 300,
            'json' => is_array($corpo) ? $corpo : [],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->pessoas)) {
            $status = in_array($resposta->getStatusCode(), [403, 409, 422], true) ? $resposta->getStatusCode() : 502;
            return $this->erro($status, $status === 502 ? 'Não foi possível gerar a prévia agora. Tente novamente.' : ($dados->message ?? 'Não foi possível exportar.'));
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'importar-holerites-' . str_replace('/', '-', $dados->competencia) . '-' . date('Ymd-Hi');
        $titulo = 'Importar holerites - prévia';
        $descricao = 'Arquivo: ' . $dados->arquivo . ' | Sistema: ' . $dados->sistema->descricao . ' | Competência: ' . $dados->competencia . ($dados->decimo ? ' (13º salário)' : '');
        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $titulo, $dados, $descricao);
        }

        // Uma linha por vencimento/desconto, para conferir com a folha; o funcionário sem itens também aparece
        $linhas = [['Linha', 'Nome no arquivo', 'CPF', 'Registro', 'Colaborador', 'Situação', 'Motivo', 'Código na folha', 'Descrição na folha', 'Vencimento/desconto no Maestria ERP', 'Vencimento', 'Desconto', 'Líquido do funcionário']];
        foreach ($dados->pessoas as $p) {
            $base = [(int) $p->linha, (string) $p->nome, self::cpf($p->cpf), (string) $p->registro, self::colaborador($p), self::ESTADOS[$p->estado] ?? '', (string) ($p->motivo ?? '')];
            foreach ($p->itens ?: [null] as $i) {
                $linhas[] = array_merge($base, $i
                    ? [(string) $i->codigo, (string) $i->descricao, $i->evento ? $i->evento . ' - ' . $i->evento_nome : 'Sem ligação', (float) $i->vencimento, (float) $i->desconto]
                    : ['', '', '', 0.0, 0.0], [(float) $p->liquido]);
            }
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [1, 2, 3, 4, 5, 6, 7, 8, 9], 'C2');
    }

    private function erro(int $status, string $mensagem)
    {
        return $this->response->setStatusCode($status)->setJSON(['message' => $mensagem]);
    }

    private static function cpf($cpf): string
    {
        return preg_match('/^(\d{3})(\d{3})(\d{3})(\d{2})$/', (string) $cpf, $m) ? "$m[1].$m[2].$m[3]-$m[4]" : (string) $cpf;
    }

    private static function colaborador($p): string
    {
        return empty($p->funcionario) ? '' : $p->funcionario->numero . ' - ' . $p->funcionario->nome;
    }

    private static function numero($valor): string
    {
        return number_format((float) $valor, 2, ',', '.');
    }

    /** PDF: um funcionário por linha, com o motivo dos que ficam de fora, os códigos sem ligação e o total do que entra. */
    private function pdf(Exportacao $exportacao, string $arquivo, string $titulo, object $dados, string $descricao)
    {
        $e = fn($t) => esc((string) $t);
        $partes = [];
        if ($dados->codigos) {
            $partes[] = '<p class="ih-codigos"><b>Códigos da folha a corrigir:</b> ' . implode('; ', array_map(fn($c) => $e(trim($c->codigo . ' ' . $c->descricao)), $dados->codigos)) . '</p>';
        }
        $thead = '<thead><tr><th style="width:27%">Funcionário no arquivo</th><th style="width:23%">Colaborador</th><th style="width:11%" class="num direita">Vencimentos</th>'
            . '<th style="width:11%" class="num direita">Descontos</th><th style="width:11%" class="num direita">Líquido</th><th style="width:17%">Situação</th></tr></thead>';
        // Tabelas de até ~100 linhas: o Dompdf consome muita memória numa tabela única com milhares de linhas
        foreach (array_chunk($dados->pessoas, 100) as $bloco) {
            $partes[] = '<table class="lista">' . $thead . '<tbody>';
            foreach ($bloco as $p) {
                $doc = $p->cpf ? 'CPF ' . self::cpf($p->cpf) : ($p->registro !== '' ? 'Registro ' . $p->registro : '');
                $partes[] = '<tr><td>' . $e($p->nome) . '<br><span class="sub">' . $e($doc) . '</span></td><td>' . $e(self::colaborador($p)) . '</td><td class="num direita">' . self::numero($p->vencimentos)
                    . '</td><td class="num direita">' . self::numero($p->descontos) . '</td><td class="num direita">' . self::numero($p->liquido) . '</td><td>' . $e(self::ESTADOS[$p->estado] ?? '')
                    . (!empty($p->motivo) ? '<br><span class="sub">' . $e($p->motivo) . '</span>' : '') . '</td></tr>';
            }
            $partes[] = '</tbody></table>';
        }
        $r = $dados->resumo;
        $partes[] = '<p class="ih-total">Entram ' . number_format($r->entram, 0, ',', '.') . ' de ' . number_format($r->total, 0, ',', '.') . ' funcionários: vencimentos ' . self::numero($r->vencimentos)
            . ', descontos ' . self::numero($r->descontos) . ', líquido ' . self::numero($r->liquido) . '</p>';
        $estilos = '.sub { color: #555; } .ih-total { font-weight: bold; margin: 6px 0; } .ih-codigos { border: 1px solid #d9a441; padding: 5px 7px; margin: 0 0 8px; }';
        return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', ['corpo' => implode('', $partes), 'estilos' => $estilos, 'total' => count($dados->pessoas)]);
    }
}
