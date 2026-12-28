# Próxima etapa: backend e banco

Este documento registra o que a prévia do frontend já valida. Não é um contrato fechado de API nem um esquema definitivo de banco.

## Fluxos que precisam de transações

- Confirmar uma encomenda ou consignação: validar todos os saldos, registrar as baixas de filamentos e insumos por unidade, congelar o preço calculado e mudar a etapa como uma única operação. Se faltar qualquer insumo, nenhuma baixa pode ocorrer.
- Voltar uma encomenda confirmada a orçamento: permitido atualmente apenas sem recebimento e antes de iniciar a impressão. Repor exatamente as baixas registradas, sem recalcular pelo cadastro atual.
- Registrar uma falha de impressão em Encomendas ou Consignado, nas etapas Em impressão ou Prontas para entrega: guardar item, quantidade, data, motivo, modo de registro do material, gramas por filamento, horas e custo estimado calculado com preços e energia conhecidos naquele momento. Os modos são exclusivos. Em “Peça inteira”, a quantidade é positiva e as gramas são derivadas do consumo cadastrado no tamanho multiplicado por ela. No modo manual, a falha representa parte da peça, não soma unidade inteira perdida e o usuário informa filamento, gramas e horas. Preservar o material calculado ou informado no evento, mesmo que o cadastro do produto mude depois. Se uma encomenda pronta for cancelada com falha parcial pendente, não creditar o item afetado como produto pronto. A falha não muda a etapa, não é uma despesa paga e não muda o preço combinado.
- Iniciar nova tentativa: validar e baixar somente os filamentos adicionais informados, preservando a etapa atual. A falha e a tentativa precisam ser eventos distintos; enquanto a tentativa estiver pendente, o próximo avanço fica bloqueado.
- Registrar recebimento de encomenda ou repasse de consignação: criar um lançamento datado e atualizar o saldo recebido na mesma transação. Pagamento não avança etapa operacional.
- Registrar compra paga de filamento em uma ação própria: escolher o filamento já cadastrado, quantidade em kg e preço por kg; aumentar o saldo em gramas, atualizar o preço atual e criar uma despesa datada com valor total na mesma transação. Ajustes manuais de saldo não criam despesa.
- Cancelar encomenda em qualquer etapa anterior a Entregues: em Em orçamento não movimentar estoque; em Confirmadas devolver as baixas da confirmação; em Em impressão manter o consumo; em Prontas para entrega manter o consumo e lançar as peças prontas no saldo do produto e tamanho. Não permitir novos recebimentos nem cobrança do saldo restante. O recebimento anterior permanece no histórico financeiro.
- Registrar eventual devolução de entrada ao cliente como movimentação separada. Ainda definir vínculo, autorização, valores parciais, método, data e efeito no saldo antes de implementar.

## Cadastro público de empresa e primeiro acesso

- “Realizar cadastro” abre `/cadastro`. O formulário envia os dados da empresa e do primeiro administrador juntos a `POST /api/auth/register`. Nome da empresa e nome do responsável têm até 120 caracteres. O e-mail da empresa é obrigatório e serve também de login. O CNPJ é opcional e vai como `null` quando ausente. A API define o vínculo com a empresa. O login e `/api/auth/me` retornam `empresaId` no usuário, mantido em memória.
- O contrato de cadastro envia `{ companyName, cnpj, email, ownerName }`. A API cria empresa e administrador na mesma transação. A confirmação aparece em `201`. O erro `503 registration_unavailable` indica que o cadastro nem começou.
- Após o cadastro, “Reenviar e-mail de primeiro acesso” usa `POST /api/auth/resend-first-access`. O reenvio também está em `/primeiro-acesso`, acessível pelo login. Se o cadastro já foi salvo e o envio falhou (`503 first_access_pending`), solicitar reenvio sem repetir o cadastro. Para `409`, oferecer login e reenvio. Os demais erros mantêm o formulário.
- O reenvio público recebe `{ email }` e atende o administrador inicial sem senha. Convites de funcionários são reenviados pela gestão de usuários. O Angular não exibe links de definição de senha nas confirmações. O backend limita as quatro operações públicas de cadastro e senha em conjunto e o Angular trata `429`.
- A recuperação de contas com senha usa `POST /api/auth/forgot-password`. Reenvio e recuperação mostram respostas genéricas. O link de uso único chega por e-mail e abre `/redefinir-senha?token=...`. O primeiro acesso vale por 24 horas e a recuperação por uma hora. A tela exige senha de 12 a 1024 caracteres e confirmação. Somente após `POST /api/auth/reset-password` retornar 200, o Angular limpa a sessão local e volta ao login, sem autenticar automaticamente.

## Identificação e auditoria

- O administrador cadastra funcionário com nome, e-mail único e permissões Visualizar/Gerenciar por área. Gerenciar implica Visualizar; Dashboard é apenas consulta. Gestão de usuários é reservada ao administrador. O backend deve criar o usuário e enviar convite por e-mail com link para definir senha, sem expor senha provisória ao administrador ou ao frontend. Definir validade, uso único e reenvio do convite.
- No login, a API devolve o JWT, a validade e as permissões efetivas. O Angular aplica as permissões ao menu e às rotas. As ações de gestão nas telas de prévia ainda precisam ser integradas. A API deve autorizar cada requisição e conferir o vínculo com a empresa.

- Contatos cadastrados têm IDs locais na prévia. Novas encomendas e consignações guardam esse ID quando o contato existe; exemplos e nomes digitados livremente ainda dependem do nome. Na migração, definir como identificar e vincular esses registros sem associação incorreta.
- O backend será a autoridade de autenticação e permissões. Cada evento de negócio deve registrar data e hora, usuário e o que foi alterado. Em edições, identificar os campos e preservar os valores anterior e novo quando aplicável. Registrar o autor e a empresa a partir da identidade e do vínculo verificados pelo backend. A tabela central de eventos da empresa deverá guardar `empresa_id`, `autor_id`, data e a referência do registro (`tipo_referencia` e `id_referencia`). Para consultar um registro, o backend deve validar a associação do usuário à empresa e a permissão da área, e filtrar por empresa, tipo e ID antes de paginar. A consulta de Energia e impressora também exige validação por empresa. Em Precificação, a prévia já registra criação e edição por margem, com valores anteriores e novos nos campos alterados.
- A futura organização dos dados para SaaS ainda precisa definir isolamento por organização, acesso de usuários, migração e consultas. Não inferir que dois usuários compartilham todos os dados de todas as organizações.

## Decisões abertas antes do contrato definitivo

1. Correção após confirmação, impressão, entrega, venda e recebimento: quais operações compensatórias são permitidas, quem pode autorizá-las e como vincular a devolução financeira ao evento original.
2. Diferença entre consumo previsto e real, desperdícios fora de uma falha, insumos por unidade em novas tentativas e devolução de material ao estoque.
3. Compra ainda não paga, pagamento parcial da compra, contas a pagar e conciliação entre compra, entrada de estoque e despesa.
4. Identificação obrigatória ou opcional do contato em cada canal, deduplicação e alteração de nome sem perder vínculos.
5. Formato de eventos de auditoria, permissões por ação, token, sessão e associação de conta Google.

Os mocks de estoque, caixa e boa parte da auditoria reiniciam ao recarregar. As margens de Precificação e seus eventos são salvos no navegador. A prévia não deve ser usada como fonte durável de estoque, caixa ou auditoria.
