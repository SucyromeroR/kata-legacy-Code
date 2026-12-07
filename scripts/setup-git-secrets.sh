#!/bin/sh
# Activa git-secrets en este clon: bloquea commits con llaves, tokens o credenciales.
# Requisito: brew install git-secrets
set -e
cd "$(git rev-parse --show-toplevel)"

add_pattern() {
  git config --get-all secrets.patterns | grep -qxF -- "$1" || git secrets --add -- "$1"
}

git secrets --install -f
git secrets --register-aws
add_pattern 'BEGIN[[:space:]A-Z]*PRIVATE[[:space:]]KE[Y]'
add_pattern 'eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}'
echo 'git-secrets activo en este repositorio.'
