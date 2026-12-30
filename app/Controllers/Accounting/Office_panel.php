<?php

namespace App\Controllers\Accounting;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use App\Libraries\PainelEscritorio;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > SPED e arquivos > Contador > Painel do escritório: uma linha por empresa em que a conta MaestriaTech é contadora, com a
 * situação do mês. Só consulta. Sem permissão própria: vale para quem entrou pela conta MaestriaTech (PainelEscritorio::disponivel) e a API
 * confere o acesso e as permissões do contador em cada cliente.
 */
class Office_panel extends BaseController
{
    private const MSG_ACESSO = 'O painel do escritório é para o contador que entra pela conta MaestriaTech e atende mais de uma empresa. Saia e entre de novo com o seu e-mail e senha da MaestriaTech.';

    public function index()
    {
        $versao = static fn (string $arquivo): string => $arquivo . '?' . @filemtime(FCPATH . ltrim($arquivo, '/'));
        return view('accounting/office_panel/index', [
            'pagetitle' => 'Painel do escritório',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'disponivel' => PainelEscritorio::disponivel(),
            'mensagem' => self::MSG_ACESSO,
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => PainelEscritorio::disponivel() ? [$versao('/dist/js/accounting/office_panel/index.js')] : [],
        ]);
    }

    /** GET accounting/office_panel/dados?mes=&atualizar=1&nova=1: todas as linhas; a busca e os filtros rápidos são feitos na tela */
    public function dados()
    {
        if (!PainelEscritorio::disponivel()) {
            return $this->response->setStatusCode(403)->setJSON(['message' => self::MSG_ACESSO]);
        }
        $painel = new PainelEscritorio();
        [$status, $corpo] = $painel->ler(['mes' => $this->mes(), 'atualizar' => $this->parametro('atualizar') === '1' ? '1' : '', 'esperar' => '2'], $this->parametro('nova') === '1');
        if ($status !== 200) {
            return $this->response->setStatusCode($status)->setJSON(array_intersect_key($corpo, ['message' => 1, 'codigo' => 1]));
        }
        $corpo['empresas'] = array_map([$painel, 'linha'], $corpo['empresas'] ?? []);
        return $this->response->setJSON($corpo);
    }

    /** GET accounting/office_panel/exportar/{csv|xlsx|pdf}?mes=&texto=&filtro=&colunas=&ordem=&direcao= */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (!PainelEscritorio::disponivel()) {
            return $this->response->setStatusCode(403)->setBody(self::MSG_ACESSO);
        }
        $painel = new PainelEscritorio();
        $filtro = isset(PainelEscritorio::FILTROS[$this->parametro('filtro')]) ? $this->parametro('filtro') : '';
        $texto = mb_substr($this->parametro('texto'), 0, 100);
        [$status, $corpo] = $painel->ler(['mes' => $this->mes(), 'texto' => $texto, 'filtro' => $filtro, 'esperar' => '25']);
        if ($status !== 200) {
            return $this->response->setStatusCode($status)->setBody(esc($corpo['message'] ?? 'Não foi possível gerar a exportação agora.') . ' Volte ao painel e tente de novo.');
        }
        if (!empty($corpo['em_andamento'])) {
            return $this->response->setStatusCode(503)->setBody('O painel ainda está lendo as empresas. Volte, espere terminar e exporte de novo.');
        }

        $linhas = array_map([$painel, 'linha'], $corpo['empresas'] ?? []);
        $ordem = $this->parametro('ordem');
        if (isset(PainelEscritorio::COLUNAS[$ordem])) {
            $sentido = $this->parametro('direcao') === 'desc' ? -1 : 1;
            usort($linhas, static fn (array $a, array $b): int => $sentido * ($a['celulas'][$ordem]['o'] <=> $b['celulas'][$ordem]['o']));
        }
        $colunas = array_values(array_unique(array_filter(explode(',', $this->parametro('colunas')), static fn (string $c): bool => isset(PainelEscritorio::COLUNAS[$c]))));
        if (!in_array('empresa', $colunas, true)) {
            $colunas = array_keys(array_filter(PainelEscritorio::COLUNAS, static fn (array $c): bool => $c[1]));
        }

        $mes = implode('/', array_reverse(explode('-', (string) ($corpo['mes'] ?? ''))));
        $titulo = 'Painel do escritório';
        $arquivo = 'painel-do-escritorio-' . ($corpo['mes'] ?? '') . '-' . date('Ymd-Hi');
        $descricao = implode(' · ', array_filter(['Mês: ' . $mes, $texto !== '' ? 'Busca: "' . $texto . '"' : '', $filtro !== '' ? PainelEscritorio::FILTROS[$filtro] : '']));
        $exportacao = new Exportacao(\Config\Services::curlrequest(curl_opts()));

        if ($formato === 'pdf') {
            $cabecalho = array_map(static fn (string $c): array => ['titulo' => PainelEscritorio::COLUNAS[$c][0]] + ($c === 'empresa' ? ['largura' => '18%'] : []), $colunas);
            $corpoPdf = array_map(static fn (array $l): array => array_map(static function (string $c) use ($l) {
                $celula = $l['celulas'][$c];
                $sub = $celula['sub'] ?? '';
                return $sub !== '' ? ['texto' => $celula['t'], 'sub' => $sub] : $celula['t'];
            }, $colunas), $linhas);
            // O relatório é do escritório: sem os dados da empresa conectada no cabeçalho
            $escritorio = (object) ['codigo' => 0, 'nome_fantasia' => $titulo];
            return $exportacao->pdf($arquivo, $titulo, $cabecalho, $corpoPdf, $descricao, 'landscape', ['empresa' => $escritorio]);
        }

        // Planilha: o nome sem a segunda linha (o CNPJ vai em coluna própria) e os demais itens com o detalhe ao lado
        $cabecalho = [];
        foreach ($colunas as $c) {
            $cabecalho[] = PainelEscritorio::COLUNAS[$c][0];
            if ($c === 'empresa') {
                array_push($cabecalho, 'CNPJ', 'Leitura');
            }
        }
        $planilha = [$cabecalho];
        foreach ($linhas as $l) {
            $valores = [];
            foreach ($colunas as $c) {
                $celula = $l['celulas'][$c];
                if ($c === 'empresa') {
                    array_push($valores, $celula['t'], $l['celulas']['cnpj']['t'], $l['leitura'] === 'OK' ? 'Lida' : $celula['sub']);
                } else {
                    $separador = in_array($c, ['guias', 'validades'], true) ? ', ' : ': ';
                    $valores[] = $celula['t'] . (($celula['sub'] ?? '') !== '' ? $separador . $celula['sub'] : '');
                }
            }
            $planilha[] = $valores;
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $planilha)
            : $exportacao->xlsx($arquivo, $titulo, $planilha, $descricao, range(1, count($cabecalho)), 'B2');
    }

    private function mes(): string
    {
        $mes = $this->parametro('mes');
        return preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $mes) ? $mes : '';
    }

    private function parametro(string $nome): string
    {
        return trim((string) $this->request->getGet($nome));
    }
}
