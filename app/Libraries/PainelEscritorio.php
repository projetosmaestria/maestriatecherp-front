<?php

namespace App\Libraries;

/**
 * Painel do escritório (Contábil e Escrita > SPED e arquivos > Contador): a situação do mês de todos os clientes em que a conta
 * MaestriaTech é contadora. Fala com a API central (/contador_painel) e prepara cada célula uma vez só, para a grid e a exportação.
 *
 * A chave do painel (12 horas) fica na sessão do servidor, ligada à conta que entrou, e continua valendo na troca de empresa.
 * Ela é obtida com o e-mail e a senha que a troca de empresa já guarda cifrada (Empresa_troca_helper.php): nem a senha nem a
 * chave vão ao navegador.
 */
class PainelEscritorio
{
    /** Sair e a inatividade apagam (Auth::logout, Inatividade_helper.php) */
    public const SESSAO = 'painel_escritorio';

    /** Filtros rápidos: valor na API => texto */
    public const FILTROS = ['ESPERANDO' => 'Esperando você', 'PRAZO' => 'Prazo próximo', 'SPED' => 'SPED a gerar'];

    /** Telas que o clique num item abre no cliente (Auth::mudarEmpresa só aceita estas): destino => rota */
    public const DESTINOS = [
        'inicio' => 'accounting/home',
        'conferencia' => 'accounting/month_check',
        'sped_fiscal' => 'accounting/sped_fiscal',
        'sped_contribuicoes' => 'accounting/sped_contributions',
        'guias' => 'accounting/tax_guides',
        'pendencias' => 'accounting/accountant_requests',
        'documentos' => 'accounting/accountant_documents',
    ];

    /** Colunas da grid e da exportação: chave => [rótulo, padrão?, assunto] */
    public const COLUNAS = [
        'empresa' => ['Empresa', true, 'Empresa'],
        'pendencias' => ['Pendências', true, 'Contador'],
        'proximo_prazo' => ['Próximo prazo', true, 'Prazos'],
        'documentos' => ['Notas emitidas', true, 'Mês'],
        'sped_fiscal' => ['SPED Fiscal', true, 'Mês'],
        'sped_contribuicoes' => ['SPED PIS/COFINS', true, 'Mês'],
        'fechamento' => ['Fechamento', true, 'Mês'],
        'guias' => ['Guias do mês', true, 'Prazos'],
        'validades' => ['Documentos', true, 'Contador'],
        'motivos' => ['O que precisa de atenção', false, 'Empresa'],
        'cnpj' => ['CNPJ', false, 'Empresa'],
        'uf' => ['UF', false, 'Empresa'],
        'regime' => ['Simples Nacional', false, 'Empresa'],
        'acesso_ate' => ['Seu acesso até', false, 'Empresa'],
    ];

    private const BLOCOS = ['documentos' => 'conferencia', 'sped_fiscal' => 'sped_fiscal', 'sped_contribuicoes' => 'sped_contribuicoes', 'fechamento' => 'conferencia'];
    /** Ordem da coluna: primeiro o que pede ação */
    private const PESO = ['ATENCAO' => 0, 'PENDENTE' => 1, 'ANDAMENTO' => 2, 'NEUTRO' => 3, 'OK' => 4];
    private const SEM_LEITURA = ['ENTRAR' => 'Entre para ver', 'SEM_ACESSO' => 'Sem acesso', 'ERRO' => 'Não respondeu'];

    /** Entrou pela conta MaestriaTech, pode trocar de empresa e é contador em alguma delas? */
    public static function disponivel(): bool
    {
        $troca = session()->get(TROCA_SESSAO);
        return troca_empresa_pode() && ($troca['tipo'] ?? '') === 'xkey' && (bool) array_filter(array_column((array) $troca['empresas'], 'contador'));
    }

    /**
     * Leitura do painel: [status, corpo]. $nova pede outra chave antes (a anterior venceu ou um servidor não respondeu na
     * entrada). Solta a sessão antes de esperar a API: a leitura não trava as outras telas do usuário.
     */
    public function ler(array $query, bool $nova = false): array
    {
        [$status, $corpo] = $this->entrar($nova);
        $chave = (string) (session()->get(self::SESSAO)['chave'] ?? '');
        session_write_close();
        if ($status !== 200) {
            return [$status, $corpo];
        }
        return $this->chamar('GET', 'contador_painel', ['query' => array_filter($query, static fn ($v): bool => (string) $v !== ''), 'headers' => ['x-chave-painel' => $chave]]);
    }

    private function entrar(bool $nova): array
    {
        $troca = session()->get(TROCA_SESSAO);
        $conta = mb_strtolower((string) ($troca['usuario'] ?? ''));
        $guardada = session()->get(self::SESSAO);
        if (!$nova && is_array($guardada) && $guardada['conta'] === $conta && $guardada['expira'] > time()) {
            return [200, []];
        }
        session()->remove(self::SESSAO);
        $senha = senha_decifrar((string) ($troca['senha'] ?? ''), TROCA_COOKIE);
        if ($senha === null) {
            return [403, ['message' => 'Por segurança, saia e entre de novo pela conta MaestriaTech para abrir o painel.']];
        }
        [$status, $corpo] = $this->chamar('POST', 'contador_painel/entrar', ['json' => ['email' => $troca['usuario'], 'senha' => $senha]]);
        if ($status === 200 && !empty($corpo['chave'])) {
            session()->set(self::SESSAO, ['conta' => $conta, 'chave' => $corpo['chave'], 'expira' => time() + (int) ($corpo['validade'] ?? 0) - 60]);
            return [200, []];
        }
        if ($status === 401) {
            return [403, ['message' => 'A sua senha da MaestriaTech mudou depois que você entrou. Saia e entre de novo para abrir o painel.']];
        }
        return [$status === 200 ? 502 : $status, ['message' => $corpo['message'] ?? 'Não foi possível abrir o painel agora. Tente novamente em instantes.']];
    }

    /** API central (API_URL), a mesma do login: o painel é da conta, não da empresa conectada */
    private function chamar(string $metodo, string $rota, array $opcoes): array
    {
        try {
            $client = \Config\Services::curlrequest(['baseURI' => rtrim((string) getenv('API_URL'), '/') . '/', 'timeout' => 60, 'connect_timeout' => 5, 'verify' => false], null, null, false);
            $opcoes['headers'] = ($opcoes['headers'] ?? []) + ['Accept' => 'application/json'];
            $resposta = $client->request($metodo, $rota, $opcoes + ['http_errors' => false]);
            $corpo = json_decode((string) $resposta->getBody(), true);
            $status = $resposta->getStatusCode();
            if (!is_array($corpo)) {
                return [502, ['message' => 'O painel do escritório não está disponível agora. Tente novamente em instantes.']];
            }
            return [$status, $corpo];
        } catch (\Exception $e) {
            log_message('error', 'Painel do escritório: falha ao chamar a API: ' . $e->getMessage());
            return [503, ['message' => 'Não foi possível conectar à API. Tente novamente em instantes.']];
        }
    }

    /**
     * Linha pronta para a tela e a exportação. Cada célula: t (texto), s (situação do selo, opcional), sub (segunda linha),
     * o (valor da ordenação), d (destino do clique), f (filtro do destino) e aviso (sem permissão no cliente).
     */
    public function linha(array $l): array
    {
        $lida = ($l['leitura'] ?? '') === 'OK';
        $nome = (string) ($l['nome'] ?? '');
        $documento = empresa_formatar_cnpj(empresa_normalizar_cnpj((string) (($l['cnpj_empresa'] ?? '') ?: ($l['cnpj'] ?? ''))));
        $celulas = [
            'empresa' => ['t' => $nome, 'sub' => $lida ? $documento : (string) ($l['mensagem'] ?? ''), 'o' => mb_strtolower($nome), 'd' => $lida ? 'inicio' : (($l['leitura'] ?? '') === 'ENTRAR' ? 'entrar' : null)],
            'cnpj' => ['t' => $documento, 'o' => $documento],
            'motivos' => ['t' => implode('; ', (array) ($l['motivos'] ?? [])), 'o' => empty($l['motivos']) ? 1 : 0],
        ];
        if (!$lida) {
            $celulas['empresa'] += ['s' => 'NEUTRO', 'selo' => self::SEM_LEITURA[$l['leitura'] ?? ''] ?? self::SEM_LEITURA['ERRO']];
            foreach (array_keys(self::COLUNAS) as $coluna) {
                $celulas[$coluna] ??= ['t' => '', 'o' => $coluna === 'proximo_prazo' || $coluna === 'acesso_ate' ? '9999' : 9];
            }
        } else {
            $celulas += $this->celulasLidas($l);
        }
        return [
            'cnpj' => (string) ($l['cnpj'] ?? ''), 'cliente' => (string) (($l['cliente'] ?? '') ?: $nome), 'filial' => $l['filial'] ?? null, 'nome' => $nome,
            'leitura' => (string) ($l['leitura'] ?? 'ERRO'), 'atencao' => !empty($l['atencao']), 'marcas' => $l['marcas'] ?? [],
            'busca' => $nome . ' ' . ($l['cliente'] ?? '') . ' ' . $documento . ' ' . ($l['cnpj'] ?? ''), 'celulas' => $celulas,
        ];
    }

    private function celulasLidas(array $l): array
    {
        $celulas = [];
        foreach (self::BLOCOS as $bloco => $destino) {
            $b = $l['blocos'][$bloco] ?? null;
            $celulas[$bloco] = $this->bloqueada($b) ?? ($b
                ? ['t' => (string) $b['situacao_nome'], 's' => $b['situacao'], 'sub' => (string) $b['texto'], 'o' => self::PESO[$b['situacao']] ?? 3, 'd' => $destino]
                : ['t' => '', 'o' => 9]);
        }

        $p = $l['proximo_prazo'] ?? null;
        $faltam = (int) ($p['faltam'] ?? 0);
        $celulas['proximo_prazo'] = $p
            ? ['t' => (string) $p['titulo'], 'sub' => $this->data($p['data']) . ' · ' . ($faltam === 0 ? 'vence hoje' : ($faltam === 1 ? 'vence amanhã' : 'em ' . $faltam . ' dias')),
                'o' => $p['data'], 'd' => 'inicio', 'destaque' => !empty($l['marcas']['prazo'])]
            : ['t' => 'Nenhum', 'o' => '9999'];

        $g = $l['guias'] ?? null;
        $partes = [];
        if ($g && empty($g['bloqueado'])) {
            $naoPagas = (int) $g['nao_pagas'];
            $vencidas = (int) $g['vencidas'];
            if ($vencidas) $partes[] = $vencidas . ($vencidas === 1 ? ' vencida' : ' vencidas');
            if ($naoPagas - $vencidas > 0) $partes[] = ($naoPagas - $vencidas) . ' a pagar';
            if ((int) $g['nao_enviadas']) $partes[] = (int) $g['nao_enviadas'] . ' a enviar';
        }
        $celulas['guias'] = $this->bloqueada($g) ?? ($partes
            ? ['t' => array_shift($partes), 'sub' => implode(', ', $partes), 's' => (int) $g['vencidas'] ? 'ATENCAO' : 'PENDENTE', 'o' => (int) $g['vencidas'] ? 0 : 1, 'd' => 'guias']
            : ['t' => 'Em dia', 's' => 'OK', 'o' => 4, 'd' => 'guias']);

        $q = (int) ($l['pendencias']['esperando'] ?? 0);
        $celulas['pendencias'] = $this->bloqueada($l['pendencias'] ?? null) ?? ($q
            ? ['t' => $q . ' com você', 's' => 'ATENCAO', 'o' => -$q, 'd' => 'pendencias', 'f' => 'MINHA_VEZ']
            : ['t' => 'Nenhuma', 's' => 'OK', 'o' => 0, 'd' => 'pendencias', 'f' => 'PENDENTES']);

        $vencidos = (int) ($l['validades']['vencidos'] ?? 0);
        $aVencer = (int) ($l['validades']['a_vencer'] ?? 0);
        $partes = array_filter([$vencidos ? $vencidos . ($vencidos === 1 ? ' vencido' : ' vencidos') : '', $aVencer ? $aVencer . ' a vencer' : '']);
        $celulas['validades'] = $this->bloqueada($l['validades'] ?? null) ?? ($partes
            ? ['t' => array_shift($partes), 'sub' => implode(', ', $partes), 's' => $vencidos ? 'ATENCAO' : 'PENDENTE', 'o' => $vencidos ? 0 : 1, 'd' => 'documentos', 'f' => $vencidos ? 'VENCIDO' : 'A_VENCER']
            : ['t' => 'Em dia', 's' => 'OK', 'o' => 4, 'd' => 'documentos', 'f' => '']);

        $ate = (string) ($l['acesso_ate'] ?? '');
        return $celulas + [
            'uf' => ['t' => (string) ($l['uf'] ?? ''), 'o' => (string) ($l['uf'] ?? '')],
            'regime' => ['t' => !empty($l['simples']) ? 'Sim' : 'Não', 'o' => !empty($l['simples']) ? 0 : 1],
            'acesso_ate' => ['t' => $ate !== '' ? $this->data($ate) : 'Sem prazo', 'o' => $ate !== '' ? $ate : '9999'],
        ];
    }

    private function bloqueada(?array $b): ?array
    {
        return !empty($b['bloqueado']) ? ['t' => 'Sem permissão', 's' => 'BLOQUEADO', 'o' => 8, 'aviso' => aviso_permissao((string) ($b['codigo'] ?? ''))] : null;
    }

    private function data(string $iso): string
    {
        return implode('/', array_reverse(explode('-', substr($iso, 0, 10))));
    }
}
