# Objetivo

## Problema
Setores de usinagem costumam controlar insertos e ferramentas numa planilha solta, um arquivo por período:
- o estoque inicial vem de outro arquivo, no computador de alguém;
- há só totais do período, sem data, máquina ou motivo;
- a situação (ruim, razoável, boa) usa a mesma régua para todos os itens;
- o pedido de compra é difícil de justificar.

## Objetivo geral
Registrar entradas, usos e baixas de ferramentas e insumos e gerar relatórios que justifiquem as compras com base no consumo.

## Perguntas que o app responde
1. Quanto temos de cada item?
2. Em que máquina está uma ferramenta que não está no estoque?
3. O que está abaixo do mínimo?
4. Quanto consumimos, em qual máquina e por qual motivo?
5. Quanto pedir e por quê?
6. Quanto tempo levam a aprovação e a entrega?

## Para quem
Equipes pequenas, que usam o computador e às vezes o celular. Cada uma entra com o próprio e-mail, e uma delas é a administradora.

## O que o app cobre
- Cadastros de categorias, itens, máquinas, uso comum e usuários
- Entrada, Em uso, transferência, baixa, ajuste e estorno
- Consulta por categoria e busca, com a localização por máquina
- Estoque mínimo por item, com alerta na tela
- Pedidos com aprovação e entregas parciais, lista de compras e sugestão de quantidade (opcionais)
- Relatórios de ferramentas, de máquinas e de comparação entre anos, em PDF
- Histórico de quem fez o quê
- Backup diário e retrato de cada mês

## O que fica de fora
- Devolução ao estoque, afiação e rotação de ferramentas
- Duração de cada ferramenta e comparação por peças ou horas produzidas
- Registro da falta de uma ferramenta quando ela foi necessária
- Limite de tentativas de acesso
- Integração com ERP
- Registro de quebras por pessoa, de propósito (D16)

## Ideias para depois
- Gráficos do valor do estoque mês a mês e do giro, com os dados da aba `fechamentos` (D24)
- Prazo do "parado há 90 dias" configurável (D23)
- Botão de voltar do próprio celular (D39)
- Listas longas com "Mostrar mais" e em ordem numérica
- Alvos de toque de 44 px e contraste maior nos selos cinza
- O mesmo termo em todas as telas ("registro" no lugar de "movimento") e plural certo no lugar de "item(ns)"

## Critério de sucesso
Com a base de exemplo, alguém que nunca viu o app consegue registrar um uso pelo celular, descobrir onde está uma ferramenta e abrir o relatório que explica por que pedir 10 unidades, e não 5.
