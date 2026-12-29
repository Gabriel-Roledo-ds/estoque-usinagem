# datasinth: base sintética de 2025 e 2026

Dados 100% fictícios para testar os relatórios e a justificativa de compra. Nada aqui vem de uma empresa.

**Entra aqui:** só dados gerados pelo `gerar-csv.js`, com `origem` = SIMULADO ou CARGA_INICIAL. **Não entra:** nenhum dado real, nem a planilha atual do setor. É a única pasta onde o Git aceita `.csv` (veja `.gitignore` e `tests/repositorio.test.js`).

## O que tem
Gerada para "hoje" = 16/12/2026, cobrindo de 01/01/2025 a 15/12/2026:

| Aba | Conteúdo |
|---|---|
| `itens` | 21 itens (3 de fluidos e óleos, que são consumíveis) com fornecedor e valor unitário fictícios (um sem código, e o "Broca exemplo da sugestao 6 mm", que reproduz o exemplo da seção 8: estoque total 4, sugerido 10) |
| `maquinas` | "Uso comum" e 7 máquinas (Torno, Torno CNC, Centro CNC, Fresas, Radiais) |
| `categorias` | As 7 categorias iniciais |
| `movimentos` | 2.714 registros. CARGA_INICIAL: 20 contagens e 45 Em uso em 01/01/2025. SIMULADO: 1.098 Em uso (137 por entrada direta), 1.281 baixas (820 desgaste, 237 quebra, 147 consumo, 77 extravio), 181 entradas, 48 transferências e 41 ajustes de contagem |
| `pedidos`, `pedido_itens`, `entregas` | 25 pedidos em grupo (um por mês e um recente), com 145 linhas (129 concluídas, 7 recusadas, 9 em aberto) e 180 entregas, algumas em partes |
| `config` | Valores padrão com `incluir_simulado` = sim |

Diferenças de propósito entre os anos, para o Comparar anos ter o que mostrar: menos quebra em 2026, preços 8% maiores a partir de janeiro de 2026, dezembro e janeiro mais fracos, e uma máquina (TC-102) que quebra mais (D37).

A aba `usuarios` não vem junto: cada planilha já tem o seu dono (criado por `montarPlanilha`).

## Como usar
**Pelo celular (mais fácil):** na planilha de teste vazia, abra o app e toque em **Cadastros > Itens > Gerar base de exemplo (desde 2025)** (dois toques). O app gera a mesma base, com as datas contadas a partir do dia em que você tocar.

**Importando os CSV (no computador):** depois de `montarPlanilha`, para cada arquivo de `csv/`: abra a aba de mesmo nome, **Arquivo > Importar > Upload**, escolha o arquivo, "Substituir a planilha atual" e **desmarque "Converter texto em números, datas e fórmulas"** (senão o código `000101` vira `101`). Depois, ajuste as colunas de data para o formato de data.

## Gerar de novo
```
node datasinth/gerar-csv.js 2026-12-16
```
A data é o "hoje" da base. O gerador usa o mesmo código do app (`src/Simulacao.js`) com a planilha falsa dos testes, então os CSV e o botão do app sempre seguem a especificação.
