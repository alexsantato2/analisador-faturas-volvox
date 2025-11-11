# Deploy no Easypanel

## Variáveis de Ambiente Necessárias

Configure as seguintes variáveis de ambiente no Easypanel:

1. **GEMINI_API_KEY**: Sua chave da API do Google Gemini
2. **VITE_APP_USERNAME**: Usuário para login na aplicação
3. **VITE_APP_PASSWORD**: Senha para login na aplicação

## Passos para Deploy

1. Acesse o painel do Easypanel
2. Crie um novo projeto
3. Faça upload do arquivo .zip
4. Configure as variáveis de ambiente listadas acima
5. O Easypanel irá automaticamente construir e fazer deploy da aplicação

## Portas

A aplicação roda na porta 80 internamente. O Easypanel irá automaticamente fazer o mapeamento de porta apropriado.

## Autenticação

- A aplicação possui uma tela de login que requer usuário e senha
- As credenciais são definidas via variáveis de ambiente
- A sessão expira após 8 horas de inatividade

## Build

O build é feito automaticamente pelo Dockerfile multi-stage:
1. Stage 1: Build da aplicação React com Vite
2. Stage 2: Servir arquivos estáticos com Nginx
