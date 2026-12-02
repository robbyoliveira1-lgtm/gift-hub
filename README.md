# Gift Hub

Marketplace de produtos digitais com foco em assets criativos, arte com IA, recursos 3D e itens para Roblox.

## Estado atual

Esta é a primeira versão visual e funcional do storefront. Inclui:

- Página inicial responsiva em português (Brasil).
- Catálogo demonstrativo com filtros por categoria e busca.
- Cards de produtos, visualização de detalhes e sacola local.
- Preços de demonstração em reais.
- Identidade visual escura com detalhes em roxo.

**Ainda não estão integrados:** autenticação, banco de dados, painel administrativo, checkout, gateway de pagamento, emissão de pedidos e entrega automática de arquivos. Os produtos exibidos são exemplos e não devem ser tratados como ofertas reais.

## Requisitos

- Node.js 20 ou superior (recomendado).
- npm.

## Rodar localmente

```bash
npm install
npm run dev
```

Abra o endereço local informado pelo Vite.

## Gerar build

```bash
npm run build
npm run preview
```

## Estrutura

```text
gift-hub/
├── index.html
├── package.json
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── styles.css
    └── data/
        └── products.js
```

## Próximas etapas sugeridas

1. Definir a operação comercial: produtos próprios, produtos de terceiros ou ambos.
2. Criar backend e banco para produtos, usuários, pedidos e permissões de download.
3. Implementar painel administrativo para cadastrar imagens, arquivos, versões e preços.
4. Integrar um provedor de pagamentos adequado ao Brasil e validar notificações de pagamento no servidor.
5. Liberar downloads protegidos somente após confirmação do pagamento.
6. Criar páginas de termos, privacidade, reembolso e suporte.
7. Substituir os itens demonstrativos por produtos reais, com direitos de uso e licenças documentados.

## Princípios importantes

- Nunca colocar chaves secretas no frontend ou no repositório.
- Não liberar arquivos pagos com base apenas em uma confirmação feita pelo navegador.
- Validar pagamentos e permissões no backend.
- Informar claramente formatos, compatibilidade, licença e condições de cada produto.

## Licença

Uso e distribuição do código deste repositório ainda precisam de uma licença definida pelo proprietário.