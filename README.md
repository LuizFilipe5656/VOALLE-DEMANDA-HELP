# Gerador de demanda Voalle (userscript) By: Luiz and NEAM GROUP

Painel que roda dentro da plataforma de atendimento e monta o texto padrão de demanda para colar no ERP Voalle:

```
Atendimento PipeRun
Demanda:
Protocolo:(WPP)
Contato: 
Contrato:
```

Arquivo: `demanda-voalle.user.js` (versão 0.1.0).

---

## O que ele faz

- Mostra um botão **Demanda** no canto inferior direito, só quando há um atendimento aberto.
- Lê da tela, sem digitação:
  - **Protocolo**, do cabeçalho do atendimento;
  - **CPF/CNPJ**, do cabeçalho (usado para lembrar o contrato e buscar no Voalle);
  - **Contato**, do campo "WhatsApp prioritário" no painel Informações, formatado como `(81) 97316-7159`;
  - **Nome do cliente**, exibido no topo do painel para conferência.
- **Demanda**: atalhos prontos (lentidão, sem conexão, troca de endereço, etc.) ou texto livre.
- **Plataforma**: WPP, Telefone, Instagram, Facebook, E-mail, Chat site. Sai entre parênteses depois do protocolo. A última escolhida fica salva.
- **Contrato**: digitado uma vez por cliente.
- Ao trocar de atendimento, relê a tela e limpa a demanda.
- Copia o texto com um clique ou **Ctrl+Enter** e avisa se algum campo ficou vazio.

---

## Instalação

1. Instale a extensão **Tampermonkey** no Chrome (ou Edge).
2. Abra `chrome://extensions` e ative o **Modo do desenvolvedor** (exigido pelo Chrome atual para userscripts). Se o Tampermonkey mostrar a opção **Permitir scripts de usuário** nos detalhes da extensão, ative também.
3. No ícone do Tampermonkey: **Criar novo script**, apague o conteúdo padrão, cole o conteúdo de `demanda-voalle.user.js` e salve com **Ctrl+S**.
4. Recarregue a página da plataforma de atendimento.

### Recomendado: limitar ao domínio da plataforma

O script vem com `@match *://*/*`, ou seja, carrega em qualquer site, mas só aparece onde existe o cabeçalho do atendimento. Para carregar só na plataforma, troque a linha por:

```
// @match        https://SEU-DOMINIO-DA-PLATAFORMA/*
```

---

## Uso no dia a dia

1. Abra o atendimento.
2. Clique em **Demanda**.
3. Escolha um atalho ou escreva a demanda.
4. Confira a plataforma e o contrato. Se o contrato estiver vazio, a dica ao lado mostra o CPF para buscar no Voalle.
5. Clique em **Copiar** (ou Ctrl+Enter) e cole no Voalle.

### Atalhos de demanda

| Ação | Como |
|---|---|
| Usar atalho | Clique no atalho |
| Criar atalho | Escreva a demanda e clique em **+ salvar atual** |
| Remover atalho | **Shift + clique** no atalho |

### Botão "Reler tela"

Força uma nova leitura da página. Use quando o contato vier vazio (o painel da direita às vezes carrega depois do cabeçalho).

---

## Onde os dados são lidos

| Campo | Origem na página | Situação |
|---|---|---|
| Protocolo | `.talk-customer-info-tracking-number` | Confirmado no DevTools |
| CPF/CNPJ | `.talk-customer-info-document-number` | Confirmado no DevTools |
| Nome | `.talk-customer-info-name` | Confirmado no DevTools |
| Contato | Texto ao lado do rótulo "WhatsApp prioritário" (depois "Telefone prioritário", "SMS prioritário") | Busca por texto, **não confirmado** |
| Contrato | Digitado e salvo por CPF | Manual (sem API do Voalle) |

Os seletores ficam no topo do script, no objeto `SEL`, e os rótulos do telefone em `LABEL_PHONE`. Se a plataforma mudar o layout, é só ajustar ali.

---

## Dados salvos

Ficam no armazenamento local do Tampermonkey, só neste navegador:

- `presets`: atalhos de demanda;
- `platform`: última plataforma escolhida;
- `contracts`:.

Os dados não saem do computador.**.

---

## Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Botão **Demanda** não aparece | Script desativado, modo do desenvolvedor desligado ou `@match` errado | Confira o ícone do Tampermonkey na página e o passo 2 da instalação |
| Protocolo ou CPF vazio | Plataforma mudou as classes do cabeçalho | Inspecione o cabeçalho e atualize `SEL` |
| Contato vazio | Painel Informações fechado ou rótulo diferente | Abra o painel, clique em **Reler tela**; se persistir, ajuste `LABEL_PHONE` |
| "Copiado" mas nada cola | Permissão `GM_setClipboard` bloqueada | Reinstale o script aceitando as permissões |
| Contrato errado lembrado | Contrato salvo antes para o mesmo CPF | Corrija o campo e copie de novo: o novo valor substitui o antigo |

---

## Limitações conhecidas

- O contrato não é buscado no Voalle automaticamente (não há acesso à API).
- O telefone depende do texto do rótulo no painel da direita.
- Cliente com mais de um contrato.

## Próximos passos possíveis

- Ler o contrato direto da ficha do cliente no Voalle (outra aba), sem API.
- Exibir o **ID externo** do painel, caso seja o código do cliente no Voalle.

---

## Histórico

- **0.1.0**: primeira versão. Leitura de protocolo, CPF, nome e contato; atalhos de demanda; contrato salvo; cópia com Ctrl+Enter.
