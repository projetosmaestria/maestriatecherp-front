#!/bin/sh
# Confere a sintaxe dos arquivos versionados: PHP (php -l) e/ou JS do front (módulos ES, node --check).
# Uso: tools/conferir_sintaxe.sh [php|js|tudo]   (padrão: tudo). Sai com erro se algum arquivo falhar.
alvo="${1:-tudo}"
falhas=0

if [ "$alvo" = "php" ] || [ "$alvo" = "tudo" ]; then
	for f in $(git ls-files 'app/*.php' 'tests/*.php' 'public/*.php'); do
		php -l "$f" > /dev/null 2>&1 || { echo "PHP com erro de sintaxe: $f"; php -l "$f"; falhas=$((falhas + 1)); }
	done
fi

if [ "$alvo" = "js" ] || [ "$alvo" = "tudo" ]; then
	for f in $(git ls-files 'public/dist/js/*.js' | grep -vE '\.min\.js$|/plugins/|/vendor/'); do
		node --input-type=module --check < "$f" > /dev/null 2>&1 || { echo "JS com erro de sintaxe: $f"; node --input-type=module --check < "$f"; falhas=$((falhas + 1)); }
	done
fi

[ "$falhas" -eq 0 ] && echo "Sintaxe conferida ($alvo): sem erros." || { echo "$falhas arquivo(s) com erro."; exit 1; }
