# datasinth: base de dados fictícia

Dois anos de movimentos inventados, em CSV, para testar os relatórios e a sugestão de compra ou para estudar os dados fora do app. Nada aqui vem de uma empresa. O nome da pasta é uma abreviação de "dados sintéticos".

**Entra aqui:** só dados gerados pelo `gerar-csv.js`, com `origem` = SIMULADO ou CARGA_INICIAL. **Não entra:** nenhum dado real. É a única pasta onde o Git aceita `.csv` (veja `.gitignore` e `tests/repositorio.test.js`).

## O que tem
Gerada para "hoje" = 16/12/2026, cobrindo de 01/01/2025 a 15/12/2026:

| Aba | Conteúdo |
|---|---|
| `itens` | 21 itens, com fornecedor e valor unitário fictícios. Três são fluidos e óleos, e um está sem código. A "Broca exemplo da sugestao 6 mm" reproduz o [exemplo da sugestão de compra](../docs/regras.md#sugestão-de-compra) |
| `maquinas` | "Uso comum" e 7 máquinas (Torno, Torno CNC, Centro CNC, Fresas, Radiais) |
| `categorias` | As 7 categorias iniciais |
| `movimentos` | 2.714 registros. CARGA_INICIAL: 20 contagens e 45 Em uso em 01/01/2025. SIMULADO: 1.098 Em uso (137 por entrada direta), 1.281 baixas (820 desgaste, 237 quebra, 147 consumo, 77 extravio), 181 entradas, 48 transferências e 41 ajustes de contagem |
| `pedidos`, `pedido_itens`, `entregas` | 25 pedidos em grupo (um por mês e um recente), com 145 linhas (129 concluídas, 7 recusadas, 9 em aberto) e 180 entregas, algumas em partes |
| `config` | Valores padrão com `incluir_simulado` = sim |

Diferenças de propósito entre os anos, para o Comparar anos ter o que mostrar: menos quebra em 2026, preços 8% maiores a partir de janeiro de 2026, dezembro e janeiro mais fracos, e uma máquina (TC-102) que quebra mais.

A aba `usuarios` não vem junto: cada planilha já tem o seu dono (criado por `montarPlanilha`).

## Como usar
**Pelo app (mais fácil):** numa planilha vazia, abra **Cadastros > Itens** e clique em **Gerar base de exemplo (desde 2025)** e clique de novo para confirmar. O app cria uma base igual a esta, mas que vai até ontem.

**Importando os CSV:** depois de `montarPlanilha`, para cada arquivo de `csv/`: abra a aba de mesmo nome, **Arquivo > Importar > Upload**, escolha o arquivo e a opção que substitui **só a página (aba) atual**, e nunca o arquivo inteiro, e **desmarque "Converter texto em números, datas e fórmulas"** (senão o código `000101` vira `101`). Depois, selecione as colunas de data (as que têm `data` no nome) e aplique **Formatar > Número > Data**.

## Gerar de novo
```
node datasinth/gerar-csv.js 2026-12-16
```
A data é o "hoje" da base. O gerador usa o mesmo código do app (`src/Simulacao.js`) com a planilha falsa dos testes, então os CSV e o botão do app seguem as mesmas regras.
