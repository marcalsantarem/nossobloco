# Banco de Dados — Neon PostgreSQL

## Como executar a migração inicial no Neon SQL Editor

1. Acesse o painel do [Neon](https://console.neon.tech) e abra o projeto criado para o **Nosso Bloco**.
2. No menu lateral, clique em **SQL Editor**.
3. Certifique-se de que o **Branch** (`main`) e o **Database** (`neondb` ou o banco escolhido) corretos estão selecionados.
4. Abra o arquivo [001_init.sql](./migrations/001_init.sql), copie todo o conteúdo e cole no Neon SQL Editor.
5. Clique em **Run**.
6. Verifique se as tabelas `shared_spaces`, `folders`, `notes` e `rate_limits` aparecem na aba **Tables**.

## String de conexão recomendada

Na Netlify (ambiente serverless), utilize a **Pooled connection string** fornecida pelo Neon (host contendo `-pooler`) na variável `DATABASE_URL`.
