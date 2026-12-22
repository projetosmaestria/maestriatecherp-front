<?php

namespace App\Controllers\Pedagogia;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Pedagogia > Turmas > Avaliações (1061 do Maestria ERP): relatório "Notas da turma" (PDF), com os alunos × avaliações de
 * cada disciplina, a média ponderada, a frequência e a situação (aprovado, reprovado por nota ou por frequência, em
 * andamento). Aberto pelo Mais ações de Avaliações e de Turmas. A listagem e o lançamento ficam em Cadastros (avaliacoes).
 * API: GET /avaliacao/turma/:turma/notas?disciplina= (controllers/pedagogia/avaliacao_acoes.js, 1061.05).
 *
 * Rota: pedagogia/avaliacoes/relatorio/notas/:turma (?disciplina=).
 */
class Avaliacoes extends BaseController
{
    protected $curl;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Notas da turma (PDF deitado): uma tabela por disciplina. */
    public function relatorioNotas($turma)
    {
        if (!has_permission('1061.05')) {
            session()->setFlashdata('error_permissao', aviso_permissao('1061.05'));
            $anterior = url_anterior();
            return redirect()->to($anterior ?: base_url('pedagogia/cadastros/avaliacoes'));
        }
        $query = [];
        if ((int) $this->request->getGet('disciplina') > 0) {
            $query['disciplina'] = (int) $this->request->getGet('disciplina');
        }
        $resposta = $this->curl->request('GET', 'avaliacao/turma/' . (int) $turma . '/notas', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 404 && empty($dados->message)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($resposta->getStatusCode() !== 200 || $dados === null) {
            $status = in_array($resposta->getStatusCode(), [403, 404, 422], true) ? $resposta->getStatusCode() : 502;
            return $this->response->setStatusCode($status)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar o relatório agora. Volte e tente novamente.')));
        }
        $t = $dados->turma;
        $partes = ['Turma ' . $t->nome . ' (' . $t->curso . ')'];
        if (!empty($t->inicio)) {
            $partes[] = self::data($t->inicio) . (!empty($t->termino) ? ' a ' . self::data($t->termino) : '');
        }
        if (!empty($query['disciplina']) && !empty($dados->disciplinas[0])) {
            $partes[] = 'Disciplina ' . $dados->disciplinas[0]->nome_disciplina;
        }
        $corpo = view('pedagogia/avaliacoes/pdf_notas', ['disciplinas' => $dados->disciplinas ?? [], 'situacoes' => (array) ($dados->situacoes ?? [])]);
        $nome = preg_replace('/[^a-z0-9]+/', '-', strtolower(iconv('UTF-8', 'ASCII//TRANSLIT', $t->nome) ?: 'turma'));
        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('notas-' . $nome . '-' . date('Ymd'), 'Notas da turma', [], [], implode(' · ', $partes), 'landscape', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS, 'total' => count($dados->disciplinas ?? []) === 1 ? count($dados->disciplinas[0]->alunos ?? []) : false,
        ]);
    }

    private static function data($valor): string
    {
        return $valor ? implode('/', array_reverse(explode('-', substr((string) $valor, 0, 10)))) : '';
    }

    private const ESTILOS = '
        .nt-disc { margin: 10px 0 2px; font-size: 11px; font-weight: bold; }
        .nt-info { font-size: 8px; color: #555; margin-bottom: 4px; }
        .nt-tab { width: 100%; border-collapse: collapse; font-size: 8px; margin-bottom: 8px; }
        .nt-tab th, .nt-tab td { border: 1px solid #c9ced6; padding: 2px 3px; }
        .nt-tab th { background: #eef1f4; }
        .nt-num { text-align: right; white-space: nowrap; }
        .nt-baixo { color: #b03a2e; font-weight: bold; }
        .nt-pend { color: #9a6b00; }
        .nt-APROVADO { color: #1e7d4f; font-weight: bold; }
        .nt-REPROVADO_NOTA, .nt-REPROVADO_FREQUENCIA { color: #b03a2e; font-weight: bold; }
        .nt-NOTAS_PENDENTES { color: #9a6b00; }
        .nt-sub { color: #666; font-size: 7px; }
        .nt-legenda { font-size: 8px; color: #555; margin-top: 4px; }
    ';
}
